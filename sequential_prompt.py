"""Sequential Prompt node: output one line at a time from a text block."""

_STATE = {"index": 0, "text": None, "start_line": None}


class SequentialPrompt:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "prompts": ("STRING", {"multiline": True, "default": ""}),
                "reset": ("BOOLEAN", {"default": False}),
                "loop": ("BOOLEAN", {"default": True}),
                # Appended last so saved workflows keep their widget values.
                # 1-based line number where the sequence starts.
                "start_line": ("INT", {"default": 1, "min": 1,
                                       "max": 100000, "step": 1}),
            }
        }

    RETURN_TYPES = ("STRING", "INT")
    RETURN_NAMES = ("prompt", "index")
    FUNCTION = "next_prompt"
    CATEGORY = "GRTec/prompt"

    @classmethod
    def IS_CHANGED(cls, prompts, reset, loop, start_line):
        return float("nan")

    def next_prompt(self, prompts, reset, loop, start_line):
        lines = [line.strip() for line in prompts.splitlines()
                 if line.strip()]
        if not lines:
            return ("", 0)
        start_index = min(max(int(start_line) - 1, 0), len(lines) - 1)
        # Restart at start_line on reset, on text change, or when the
        # start_line value itself changes, so editing it jumps straight
        # to that line on the next run.
        if (reset or _STATE["text"] != prompts
                or _STATE["start_line"] != start_line):
            _STATE["index"] = start_index
            _STATE["text"] = prompts
            _STATE["start_line"] = start_line
        index = _STATE["index"]
        if index >= len(lines):
            if loop:
                index = start_index
            else:
                index = len(lines) - 1
        _STATE["index"] = index + 1
        print(f"[GRTec Sequential Prompt] {index + 1}/{len(lines)}: "
              f"{lines[index]}")
        return (lines[index], index)


NODE_CLASS_MAPPINGS = {"SequentialPrompt": SequentialPrompt}
NODE_DISPLAY_NAME_MAPPINGS = {"SequentialPrompt": "Sequential Prompt"}
