"""Text Join node: join several text blocks into one prompt."""

_SEPARATORS = {
    "comma": ", ",
    "newline": "\n",
    "space": " ",
    "none": "",
}

_TEXT_COUNT = 5


class GRTecTextJoin:
    @classmethod
    def INPUT_TYPES(cls):
        required = {}
        for i in range(1, _TEXT_COUNT + 1):
            required[f"text_{i}"] = ("STRING", {"multiline": True,
                                                "default": ""})
        required["separator"] = (list(_SEPARATORS), {"default": "newline"})
        return {"required": required}

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("prompt",)
    FUNCTION = "join_text"
    CATEGORY = "GRTec/prompt"
    DESCRIPTION = ("Join multiple text blocks into a single prompt. "
                   "Empty blocks are skipped.")

    def join_text(self, separator, **kwargs):
        blocks = []
        for i in range(1, _TEXT_COUNT + 1):
            text = (kwargs.get(f"text_{i}") or "").strip()
            if text:
                blocks.append(text)
        prompt = _SEPARATORS.get(separator, "\n").join(blocks)
        print(f"[GRTec Text Join] {len(blocks)} block(s): {prompt}")
        return (prompt,)


# The internal name carries the GRTec prefix so it cannot collide
# with another pack's plain TextJoin; the display name stays simple.
NODE_CLASS_MAPPINGS = {"GRTecTextJoin": GRTecTextJoin}
NODE_DISPLAY_NAME_MAPPINGS = {"GRTecTextJoin": "Text Join"}
