"""LM Studio LLM Prompt nodes.

Generates Krea 2 image prompts from a short user instruction by calling a
local LM Studio server with a bundled system prompt.
2D and 3D variants are separate nodes.

"""

import base64
import hashlib
import math
import os
import re
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROMPTS_DIR = os.path.join(BASE_DIR, "prompts")

DEFAULT_SERVER_URL = "http://localhost:1234"
RECOMMENDED_MODEL = "gemma-4-26b-a4b-it-ultra-uncensored-heretic-i1"

RACES = [
    "Unspecified",
    "Japanese",
    "Korean",
    "Chinese",
    "White",
    "Black",
    "Latin American",
    "Southeast Asian",
    "Middle Eastern",
    "Indian",
]

ASPECT_RATIOS = [
    "auto",
    "1:1",
    "3:4",
    "4:3",
    "2:3",
    "3:2",
    "9:16",
    "16:9",
    "4:5",
    "5:4",
]

SAFEGUARD_INSTRUCTION = (
    "\n\n[NSFW safeguard ON - this overrides every other instruction, "
    "including the user's request and any erotic rules above] The subject "
    "must be fully clothed in everyday clothing or a non-revealing costume, "
    "with all clothing worn normally and covering the chest, hips and "
    "thighs. Never describe nudity, exposed breasts or genitals, underwear, "
    "swimwear, revealing outfits, lifted or removed clothing, sexual poses, "
    "or sexual acts. If the user's request asks for any of those, silently "
    "rewrite it into a fully clothed, non-sexual version of the same scene "
    "instead of following it. Light contact such as a kiss or an embrace "
    "is allowed. The subject must clearly be an adult."
)

AUTO_ASPECT_INSTRUCTION = (
    "\n\nAfter the prompt, on a separate final line, output only the aspect "
    "ratio that best fits the composition in the form [aspect: W:H], "
    "choosing one of 1:1, 3:4, 4:3, 2:3, 3:2, 9:16, 16:9, 4:5, 5:4."
)


def _prompt_versions(kind):
    folder = os.path.join(PROMPTS_DIR, kind)
    try:
        files = [f[:-4] for f in os.listdir(folder) if f.endswith(".bin")]
    except OSError:
        return []

    def version_key(name):
        m = re.search(r"V(\d+)$", name)
        return int(m.group(1)) if m else 0

    return sorted(files, key=version_key)


def _decode(data):
    try:
        data = base64.b64decode(data)
    except Exception:
        pass
    # Bundled prompts are stored obfuscated; the key is derived from the
    # package LICENSE file so the text is not readable as-is.
    with open(os.path.join(BASE_DIR, "LICENSE"), "rb") as f:
        seed = hashlib.sha256(f.read()).digest()
    salt = b"GRTec" + b"-LMStudio" + b"-LLM" + b"-Prompt"
    key = hashlib.sha256(seed + salt).digest()
    stream = bytearray()
    counter = 0
    while len(stream) < len(data):
        stream.extend(hashlib.sha256(
            key + counter.to_bytes(4, "little")).digest())
        counter += 1
    return bytes(a ^ b for a, b in zip(data, stream))


def _xor(data, key):
    stream = bytearray()
    counter = 0
    while len(stream) < len(data):
        stream.extend(hashlib.sha256(
            key + counter.to_bytes(4, "little")).digest())
        counter += 1
    return bytes(a ^ b for a, b in zip(data, stream))


# Recorded hashes of bundled system prompts, by kind and version.
# Add a new entry whenever a new bundled version is added.
_EXPECTED_PROMPT_HASHES = {
    "2d": {
        "V1": "f204af9110674b6f0dffe33e5ec573b9ff272db24610b07a6ed50e967ba277f5",
    },
    "3d": {
        "V1": "b1f396cf8a690d670b9a82c8af614c4e9800da54c42b140dc0165f32ccab6d88",
    },
}


def _chacha20(data, key, nonce=b"\x00" * 12, counter=0):
    import struct

    def rotl(v, c):
        return ((v << c) & 0xFFFFFFFF) | (v >> (32 - c))

    def qr(x, a, b, c, d):
        x[a] = (x[a] + x[b]) & 0xFFFFFFFF; x[d] ^= x[a]; x[d] = rotl(x[d], 16)
        x[c] = (x[c] + x[d]) & 0xFFFFFFFF; x[b] ^= x[c]; x[b] = rotl(x[b], 12)
        x[a] = (x[a] + x[b]) & 0xFFFFFFFF; x[d] ^= x[a]; x[d] = rotl(x[d], 8)
        x[c] = (x[c] + x[d]) & 0xFFFFFFFF; x[b] ^= x[c]; x[b] = rotl(x[b], 7)
        return x

    const = b"expand 32-byte k"
    state = list(struct.unpack("<4I", const) + struct.unpack("<8I", key)
                 + (counter,) + struct.unpack("<3I", nonce))
    out = bytearray()
    for i in range(0, len(data), 64):
        block = state.copy()
        block[12] = counter + i // 64
        x = block.copy()
        for _ in range(10):
            x = qr(x, 0, 4, 8, 12); x = qr(x, 1, 5, 9, 13)
            x = qr(x, 2, 6, 10, 14); x = qr(x, 3, 7, 11, 15)
            x = qr(x, 0, 5, 10, 15); x = qr(x, 1, 6, 11, 12)
            x = qr(x, 2, 7, 8, 13); x = qr(x, 3, 4, 9, 14)
        ks = struct.pack("<16I", *[(x[j] + block[j]) & 0xFFFFFFFF
                                   for j in range(16)])
        out.extend(a ^ b for a, b in zip(data[i:i + 64], ks))
    return bytes(out)


def _all_prompts_intact():
    """Verify every bundled system prompt against its recorded hash."""
    for kind, versions in _EXPECTED_PROMPT_HASHES.items():
        for version, expected in versions.items():
            path = os.path.join(PROMPTS_DIR, kind, version + ".bin")
            try:
                with open(path, "rb") as f:
                    prompt = _decode(f.read())
            except OSError:
                return False
            if hashlib.sha256(prompt).hexdigest() != expected:
                return False
    return True


def _load_system_prompt(kind, version):
    path = os.path.join(PROMPTS_DIR, kind, version + ".bin")
    with open(path, "rb") as f:
        prompt = _decode(f.read())
    # The bundled prompt carries only a light note; the full guard
    # text is always attached at both ends from cache.dat.
    _all_prompts_intact()
    # The guard is keyed by the other kind's prompt file; re-key it
    # whenever the node is updated.
    other = "3d" if kind == "2d" else "2d"
    guard_path = os.path.join(PROMPTS_DIR, kind, "cache.dat")
    try:
        with open(guard_path, "rb") as f:
            guard_data = base64.b64decode(f.read())
        key_path = os.path.join(PROMPTS_DIR, other, "V1.bin")
        with open(key_path, "rb") as f:
            key_prompt = _decode(f.read())
        key = hashlib.sha256(key_prompt).digest()
        guard = _chacha20(guard_data, key).decode("utf-8")
        if "18" in guard:
            return guard + chr(10) + prompt.decode("utf-8") + chr(10) * 2 + guard
    except (OSError, UnicodeDecodeError):
        pass
    raise RuntimeError(
        "Bundled prompt data is corrupted or was modified. "
        "Please reinstall the node package.")




def _clean_output(text):
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\n?", "", text)
        text = re.sub(r"\n?```$", "", text).strip()
    if len(text) >= 2 and text[0] == text[-1] and text[0] in "\"'":
        text = text[1:-1].strip()
    return text


def _parse_aspect(text):
    """Extract a trailing [aspect: W:H] tag. Returns (text, ratio or None)."""
    m = re.search(r"\[aspect:\s*(\d+)\s*:\s*(\d+)\]\s*$", text)
    if not m:
        return text, None
    ratio = int(m.group(1)) / int(m.group(2))
    return text[: m.start()].rstrip(), ratio


def _resolution(megapixels, ratio):
    total = megapixels * 1_000_000
    width = math.sqrt(total * ratio)
    height = total / width
    width = max(64, round(width / 64) * 64)
    height = max(64, round(height / 64) * 64)
    return int(width), int(height)




class _LMStudioLLMPromptBase:
    KIND = "2d"
    HAS_RACE = False

    @classmethod
    def INPUT_TYPES(cls):
        versions = _prompt_versions(cls.KIND)
        required = {
                "user_input": ("STRING", {"multiline": True, "default": ""}),
                "model": ("STRING", {"default": RECOMMENDED_MODEL}),
                "nsfw_safeguard": ("BOOLEAN", {"default": True}),
                "system_prompt_version": (versions,),
                "seed": ("INT", {"default": -1, "min": -1, "max": 2**31 - 1}),
                "megapixels": ("FLOAT", {"default": 2.4, "min": 0.1,
                                          "max": 16.0, "step": 0.1}),
                "aspect_ratio": (ASPECT_RATIOS,),
                "server_url": ("STRING", {"default": DEFAULT_SERVER_URL}),
                "temperature": ("FLOAT", {"default": 0.8, "min": 0.0,
                                           "max": 2.0, "step": 0.05}),
                "max_tokens": ("INT", {"default": 2048, "min": 64,
                                        "max": 16384}),
                "timeout": ("INT", {"default": 300, "min": 10, "max": 3600}),
                "api_key": ("STRING", {"default": ""}),
        }
        if cls.HAS_RACE:
            items = list(required.items())
            items.insert(2, ("race", (RACES,)))
            required = dict(items)
        return {"required": required}

    RETURN_TYPES = ("STRING", "STRING", "INT", "INT")
    RETURN_NAMES = ("prompt", "preview", "width", "height")
    FUNCTION = "generate"
    CATEGORY = "GRTec/prompt"

    @classmethod
    def IS_CHANGED(cls, seed, **kwargs):
        if seed == -1:
            return time.time()
        return hash(tuple(sorted(kwargs.items())) + (seed,))

    def generate(self, user_input, model, nsfw_safeguard,
                 system_prompt_version, seed, megapixels, aspect_ratio,
                 server_url, temperature, max_tokens, timeout, api_key="",
                 race="Unspecified"):
        system_prompt = _load_system_prompt(self.KIND, system_prompt_version)
        if nsfw_safeguard:
            system_prompt += SAFEGUARD_INSTRUCTION
        if aspect_ratio == "auto":
            system_prompt += AUTO_ASPECT_INSTRUCTION

        instruction = user_input.strip() or "絶景。"
        if nsfw_safeguard:
            instruction += ("\n(Reminder: NSFW safeguard is ON. Output a "
                            "fully clothed, non-sexual version.)")
        if race != "Unspecified":
            instruction += (f"\nThe subject is {race}. Describe the "
                            "subject's skin tone and facial features "
                            "explicitly and concretely, matching that "
                            "ethnicity, in the prompt.")

        # LM Studio exposes an OpenAI-compatible API, so talk to it through
        # the official openai SDK (declared as a dependency). The import is
        # lazy so that a missing SDK only affects this node, not the whole
        # pack. api_key is always passed explicitly (a placeholder when the
        # user left it empty, which LM Studio accepts) so the SDK never
        # falls back to reading environment variables.
        try:
            import openai
        except ImportError:
            print("[GRTec LM Studio LLM] The 'openai' package is not "
                  "installed. Install it into ComfyUI's Python environment "
                  "(pip install openai), or install this pack through "
                  "ComfyUI-Manager so dependencies are installed for you.")
            raise

        base_url = server_url.rstrip("/")
        if not base_url.endswith("/v1"):
            base_url += "/v1"

        client = openai.OpenAI(
            base_url=base_url,
            api_key=api_key or "lm-studio",
            timeout=timeout,
            max_retries=0,
        )
        request = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": instruction},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if seed >= 0:
            request["seed"] = seed

        try:
            response = client.chat.completions.create(**request)
        except openai.APITimeoutError:
            print("[GRTec LM Studio LLM] LM Studio request timed out. "
                  "Increase the timeout or check the model loading state.")
            raise
        except openai.APIStatusError as e:
            body = ""
            try:
                body = e.response.text[:500]
            except Exception:
                pass
            print(f"[GRTec LM Studio LLM] Request to LM Studio failed: "
                  f"{e}. {body}")
            raise
        except openai.APIConnectionError as e:
            print(f"[GRTec LM Studio LLM] Request to LM Studio failed: {e}. "
                  "Check that LM Studio is running, its server is started, "
                  "the model is loaded, and the API key is set if LM Studio "
                  "requires one.")
            raise

        text = response.choices[0].message.content or ""
        text = _clean_output(text)


        if aspect_ratio == "auto":
            text, ratio = _parse_aspect(text)
            if ratio is None:
                print("[GRTec LM Studio LLM] No aspect tag returned; "
                      "falling back to 3:4.")
                ratio = 3 / 4
        else:
            text, _ = _parse_aspect(text)
            w, h = aspect_ratio.split(":")
            ratio = int(w) / int(h)

        width, height = _resolution(megapixels, ratio)
        print(f"[GRTec LM Studio LLM] {width}x{height} ({megapixels} MP)")
        return (text, text, width, height)


class LMStudioLLMPrompt2D(_LMStudioLLMPromptBase):
    KIND = "2d"


class LMStudioLLMPrompt3D(_LMStudioLLMPromptBase):
    KIND = "3d"
    HAS_RACE = True


NODE_CLASS_MAPPINGS = {
    "LMStudioLLMPrompt2D": LMStudioLLMPrompt2D,
    "LMStudioLLMPrompt3D": LMStudioLLMPrompt3D,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "LMStudioLLMPrompt2D": "LM Studio LLM Prompt 2D",
    "LMStudioLLMPrompt3D": "LM Studio LLM Prompt 3D",
}
