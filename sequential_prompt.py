"""Sequential Prompt node: output one line at a time from a text block."""

# State is kept per node instance (keyed by the node's unique id), so
# several Sequential Prompt nodes in one workflow advance independently.
_STATES = {}


def _state_for(unique_id):
    key = str(unique_id) if unique_id is not None else "default"
    if key not in _STATES:
        if len(_STATES) >= 256:
            _STATES.clear()
        _STATES[key] = {"index": 0, "text": None,
                        "start_line": None, "reset": False}
    return _STATES[key]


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
            },
            "hidden": {
                "unique_id": "UNIQUE_ID",
            },
        }

    RETURN_TYPES = ("STRING", "INT")
    RETURN_NAMES = ("prompt", "index")
    FUNCTION = "next_prompt"
    CATEGORY = "GRTec/prompt"

    @classmethod
    def IS_CHANGED(cls, prompts, reset, loop, start_line, unique_id=None):
        return float("nan")

    def next_prompt(self, prompts, reset, loop, start_line, unique_id=None):
        lines = [line.strip() for line in prompts.splitlines()
                 if line.strip()]
        if not lines:
            return ("", 0)
        state = _state_for(unique_id)
        start_index = min(max(int(start_line) - 1, 0), len(lines) - 1)
        # Jump to start_line on text change, on start_line change, or
        # when reset is switched on. Reset is an edge trigger: leaving
        # it on does not hold the sequence at start_line.
        if (state["text"] != prompts
                or state["start_line"] != start_line
                or (reset and not state["reset"])):
            state["index"] = start_index
            state["text"] = prompts
            state["start_line"] = start_line
        state["reset"] = bool(reset)
        index = state["index"]
        if index >= len(lines):
            # Loop repeats the whole list from the first line, not
            # from start_line.
            index = 0 if loop else len(lines) - 1
        state["index"] = index + 1
        print(f"[GRTec Sequential Prompt] {index + 1}/{len(lines)}: "
              f"{lines[index]}")
        return (lines[index], index)


NODE_CLASS_MAPPINGS = {"SequentialPrompt": SequentialPrompt}
NODE_DISPLAY_NAME_MAPPINGS = {"SequentialPrompt": "Sequential Prompt"}
