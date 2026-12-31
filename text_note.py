"""Text Note node: a note rendered as text, Markdown, or HTML."""


class GRTecTextNote:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "format": (["auto", "text", "markdown", "html"],
                           {"default": "auto"}),
                "text": ("STRING", {
                    "multiline": True,
                    "default": "# Note\n\nDouble-click to edit. "
                               "Plain text, **Markdown**, and HTML "
                               "are supported.",
                }),
            }
        }

    RETURN_TYPES = ()
    FUNCTION = "noop"
    CATEGORY = "GRTec/prompt"
    DESCRIPTION = ("A note for the workflow, shown as a rendered preview. "
                   "Double-click to edit. Plain text, Markdown, and HTML "
                   "are supported; auto detects the format from the "
                   "content.")

    def noop(self, format, text):
        return ()


NODE_CLASS_MAPPINGS = {"GRTecTextNote": GRTecTextNote}
NODE_DISPLAY_NAME_MAPPINGS = {"GRTecTextNote": "Text Note"}
