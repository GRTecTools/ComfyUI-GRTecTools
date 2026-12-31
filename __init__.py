from .genital_mosaic import NODE_CLASS_MAPPINGS as _mosaic_classes
from .genital_mosaic import NODE_DISPLAY_NAME_MAPPINGS as _mosaic_names
from .lmstudio_llm_prompt import NODE_CLASS_MAPPINGS as _lm_classes
from .lmstudio_llm_prompt import NODE_DISPLAY_NAME_MAPPINGS as _lm_names
from .sequential_prompt import NODE_CLASS_MAPPINGS as _seq_classes
from .sequential_prompt import NODE_DISPLAY_NAME_MAPPINGS as _seq_names
from .text_display import NODE_CLASS_MAPPINGS as _display_classes
from .text_display import NODE_DISPLAY_NAME_MAPPINGS as _display_names
from .text_input import NODE_CLASS_MAPPINGS as _input_classes
from .text_input import NODE_DISPLAY_NAME_MAPPINGS as _input_names
from .text_join import NODE_CLASS_MAPPINGS as _join_classes
from .text_join import NODE_DISPLAY_NAME_MAPPINGS as _join_names
from .text_note import NODE_CLASS_MAPPINGS as _note_classes
from .text_note import NODE_DISPLAY_NAME_MAPPINGS as _note_names

NODE_CLASS_MAPPINGS = {**_mosaic_classes, **_lm_classes, **_seq_classes,
                       **_join_classes, **_input_classes, **_display_classes,
                       **_note_classes}
NODE_DISPLAY_NAME_MAPPINGS = {**_mosaic_names, **_lm_names, **_seq_names,
                              **_join_names, **_input_names, **_display_names,
                              **_note_names}

WEB_DIRECTORY = "./web"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
