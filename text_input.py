"""Text Input node: output the typed text as-is."""


class GRTecTextInput:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "text": ("STRING", {"multiline": True, "default": ""}),
            }
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("text",)
    FUNCTION = "get_text"
    CATEGORY = "GRTec/prompt"
    DESCRIPTION = "Type text and output it unchanged as a STRING."

    def get_text(self, text):
        return (text,)


# The internal name carries the GRTec prefix so it cannot collide
# with another pack's plain TextInput; the display name stays simple.
NODE_CLASS_MAPPINGS = {"GRTecTextInput": GRTecTextInput}
NODE_DISPLAY_NAME_MAPPINGS = {"GRTecTextInput": "Text Input"}
