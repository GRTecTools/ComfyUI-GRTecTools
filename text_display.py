"""Text Display node: show STRING/TEXT input on the node."""


class GRTecTextDisplay:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                # Union type: one pin accepts both STRING and TEXT outputs.
                "text": ("STRING,TEXT", {
                    "forceInput": True,
                    "tooltip": "Accepts STRING and TEXT outputs.",
                }),
            }
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("text",)
    FUNCTION = "display_text"
    CATEGORY = "GRTec/prompt"
    DESCRIPTION = ("Display text from a STRING or TEXT output on the node, "
                   "and pass it through as STRING.")
    OUTPUT_NODE = True

    @classmethod
    def VALIDATE_INPUTS(cls, input_types):
        text_type = input_types.get("text")
        if text_type not in ("STRING", "TEXT", "*"):
            return f"Text Display accepts STRING or TEXT, got {text_type}."
        return True

    def display_text(self, text):
        if text is None:
            value = ""
        elif isinstance(text, (list, tuple)):
            value = "\n".join(str(item) for item in text)
        else:
            value = str(text)
        return {"ui": {"text": [value]}, "result": (value,)}


NODE_CLASS_MAPPINGS = {"GRTecTextDisplay": GRTecTextDisplay}
NODE_DISPLAY_NAME_MAPPINGS = {"GRTecTextDisplay": "Text Display"}
