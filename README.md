# GRTecTools

GRTec nodes for ComfyUI.

- **Genital Mosaic 2D / 3D** — automatic mosaic with any YOLO model
- **LM Studio LLM Prompt 2D / 3D** — Krea 2 prompts from a short instruction via local LM Studio
- **Sequential Prompt** — output prompts one line at a time
- **Text Join** — join five text blocks into one prompt
- **Text Input** — type text and output it as STRING
- **Text Display** — display STRING/TEXT input on the node
- **Text Note** — a note rendered as text, Markdown, or HTML

## Mosaic

ComfyUI nodes for automatic mosaic on large images, using any
YOLO detection model you supply. It was built for genital mosaic,
but it is not limited to that: with a face or hand detection model
and the matching `target_classes`, the same nodes mosaic faces,
hands, or anything else a YOLO model can detect.

Detection runs on the whole image first, then on original-resolution
tiles only when nothing was found, so small subjects in high-res
output are still caught without slowing down every image.

Two nodes are included, with defaults tuned for genital mosaic
in each style:

- **Genital Mosaic 2D**
- **Genital Mosaic 3D**

## Installation

Install via ComfyUI Manager, or clone into `custom_nodes`:

```
cd ComfyUI/custom_nodes
git clone https://github.com/GRTecTools/ComfyUI-GRTecTools
```

## Detection models (not included)

Place YOLO models yourself in `ComfyUI/models/ultralytics/`.
Any YOLO detection model works: pick it in `model_name_1`
(and optionally a second one in `model_name_2`), then list the
class names you want mosaicked in `target_classes`.
For example, a face detection model with `target_classes: face`
mosaics faces, and a hand model does the same for hands.

The two genital-mosaic configurations below were verified on
fixed 24-image test sets:

### Download

- `640m.pt` (NudeNet, AGPL-3.0):
  https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/640m.pt
- `model.pt` (deepghs anime_censor_detection, MIT):
  https://huggingface.co/deepghs/anime_censor_detection/resolve/main/censor_detect_v1.0_s/model.pt

Download both, and put them in `ComfyUI/models/ultralytics/`.

### 3D (photoreal)

- `640m.pt` (NudeNet, AGPL-3.0)
- `model_name_1`: `640m.pt`, `model_name_2`: `None`
- `target_classes`: `female_genitalia_exposed,male_genitalia_exposed`
- `confidence_1`: `0.40`, `mosaic_type`: `pixelate`,
  `mosaic_strength`: `manual`, `pixel_size`: `10`, `coverage`: `0`
- Result: 0 false positives, 1 insufficient, 1 leak / 24

### 2D (anime)

- `640m.pt` (NudeNet, AGPL-3.0) + `model.pt` (deepghs anime_censor_detection, MIT)
- `model_name_1`: `640m.pt`, `model_name_2`: `model.pt`
- `target_classes`: `female_genitalia_exposed,male_genitalia_exposed,pussy,penis`
- `confidence_1`: `0.25`, `mosaic_type`: `black_lines`,
  `mosaic_strength`: `manual`, `pixel_size`: `30`, `line_count`: `3`,
  `coverage`: `0`
- Result: no false positives, leaks on about 5/24.

Models are not bundled; download and use them under their licences.

## Inputs

1. `model_name_1` — first detection model
2. `model_name_2` — second model, or `None`
3. `target_classes` — comma-separated class names to mosaic
4. `confidence_1` — confidence threshold for model 1
5. `confidence_2` — for model 2; `0` means same as `confidence_1`
6. `mosaic_type` — `pixelate`, `gaussian_blur`, `median_blur`,
   `black_fill`, `white_fill`, `noise`, `dots`, `hexagon`,
   `black_lines`, `white_lines`, `censor_bar`
7. `mosaic_strength` — `manual` uses `pixel_size` directly;
   other values derive it from the image's long side
8. `pixel_size` — mosaic block size; line thickness for line types
9. `line_count` — number of lines for `black_lines` / `white_lines`
10. `mask_shape` — `rectangle`, `ellipse`, `circle`,
    `rounded_rectangle`
11. `coverage` — mask range. `0` is exactly the detected box,
    positive widens it, negative (down to `-1`) shrinks inside it
12. `mask_feather` — softens the mask edge
13. `detect_max_size` — detection resize size; larger is more
    accurate and slower
14. `use_tiles` — tile detection for small subjects
15. `tiles_only_if_needed` — tiles only when whole-image
    detection found nothing
16. `use_tiles_2` — tile detection for the second model
17. `device` — `cpu`, `cuda`, or `auto`. Use `cpu` alongside
    generation; `cuda` is fine for batch processing

Anus is only mosaicked if you include it in `target_classes`.

## License

AGPL-3.0-or-later (this node only; detection models keep their
own licences)

## Changelog

### 0.4.5 (2027-01-01)

- Sequential Prompt: multiple nodes in one workflow now advance independently (state is kept per node)

### 0.4.4 (2027-01-01)

- Text Note: editor UI text is now in English (Preview button, shortcut hint, and hover title)

### 0.4.3 (2027-01-01)

- LM Studio LLM Prompt: the bundled guard text is now attached once instead of at both ends of the system prompt, so short inputs such as "boy" no longer collapse into scenery with the NSFW safeguard on

### 0.4.2 (2026-12-31)

- Text Note: links now open in a new tab without navigating the ComfyUI tab (no "leave this page?" dialog)

### 0.4.1 (2026-12-31)

- Text Note: `<https://...>` autolinks and bare URLs in Markdown now render as links, including next to Japanese text
- Text Note: underscores inside words (e.g. file names) are no longer treated as italic markers
- Text Note: Markdown rendering fixes from a full audit — nested/task/loose lists with start numbers, link titles and reference links, linked images, raw HTML and entities in Markdown, tables without outer pipes with alignment, tilde/longer code fences, setext headings, and auto-detection of list-only or link-only notes

### 0.4.0 (2026-12-31)

- Added Text Input: a multiline text box that outputs its text unchanged as STRING
- Added Text Display: one input pin accepting both STRING and TEXT, shown on the node and passed through as STRING
- Added Text Note: a workflow note with a rendered preview (double-click to edit); plain text, Markdown, and HTML are supported, with auto format detection and HTML sanitization

### 0.3.2 (2026-12-30)

- Removed the `api_key` input from LM Studio LLM Prompt; LM Studio's
  local server does not need one

### 0.3.1 (2026-12-30)

- LM Studio LLM Prompt now talks to LM Studio through the official
  `openai` SDK (LM Studio's API is OpenAI-compatible) instead of raw
  HTTP calls; node inputs, outputs, and behavior are unchanged.
  `openai` is declared as a dependency

### 0.3.0 (2026-12-30)

- Added Text Join: five text blocks joined into one prompt, with a
  selectable separator (comma / newline / space / none); empty
  blocks are skipped

### 0.2.1 (2026-12-30)

- Sequential Prompt: `loop` now repeats from the first line instead of
  `start_line`, and `reset` only triggers when switched on

### 0.2.0 (2026-12-30)

- Sequential Prompt: added `start_line` (INT, 1-based) to choose
  which line the sequence starts from

### 0.1.2 (2026-12-30)

- Fixed the Installation clone URL to point to this repository
  (it previously pointed to the old mosaic-only repository)

### 0.1.1 (2026-12-30)

- Mosaic node display names are now Genital Mosaic 2D / 3D

### 0.1.0 (2026-12-30)

- First release as the unified GRTecTools pack: Genital Mosaic 2D / 3D,
  LM Studio LLM Prompt 2D / 3D, and Sequential Prompt in one pack.
  This replaces the separate GRTec Mosaic and LM Studio LLM Prompt packs;
  install this pack instead of those.

The entries below are the pre-unification history of the mosaic nodes
(formerly the GRTec Mosaic pack, versions 0.1.0–0.2.4).

### 0.2.4 (2026-12-29)

- Node display names no longer carry the (GRTec) suffix

### 0.2.3 (2026-12-29)

- Re-release of 0.2.2 with no functional changes

### 0.2.2 (2026-12-28)

- Fixed node defaults: Anime now defaults to `640m.pt` + `model.pt`,
  Photoreal to `640m.pt` (previously no model default was set)
- `detect_max_size` can now be `0` for unlimited (original-size)
  detection

### 0.2.1 (2026-12-27)

- README generalised: any YOLO model works (faces, hands, etc.),
  not only genitals

### 0.2.0 (2026-12-27)

- Split into two nodes: Anime and Photoreal, each with tuned defaults
- `coverage` alone controls mask range (down to `-1.0` to shrink
  inside the detected box); removed `mask_expand` / `box_expand`
- Renamed inputs to `model_name_1` / `confidence_1`
- Removed the debug input from the node
- Line censoring: `black_lines`, `white_lines`, `censor_bar`
  with `line_count` and thickness via `pixel_size`

### 0.1.0 (2026-12-26)

- First upload: single Genital Mosaic node with whole-image and
  tile detection

## LM Studio LLM Prompt

ComfyUI nodes that turn a short instruction (Japanese or English) into a
Krea 2 image prompt, using a local [LM Studio](https://lmstudio.ai/) model
and bundled system prompts.

- **LM Studio LLM Prompt 2D** — anime / illustration prompts
- **LM Studio LLM Prompt 3D** — photoreal prompts

## Requirements

- LM Studio with its local server started (default `http://localhost:1234`)
- Recommended model: `gemma-4-26b-a4b-it-ultra-uncensored-heretic-i1`.
  Other models are not guaranteed to work.

Network use: these nodes send the system prompt and your instruction to
the LM Studio server you configure in `server_url` (default
`http://localhost:1234`), through the official `openai` SDK, and receive
the generated prompt. The pack downloads no code or models and contacts
no other host.

## Inputs

- `user_input` — your instruction
- `model` — model name served by LM Studio (type it in)
- `race` — subject ethnicity, or Unspecified (3D node only)
- `nsfw_safeguard` — when ON, the model is instructed to keep output
  fully clothed and non-sexual. This is a best-effort instruction to the
  LLM, not a guarantee: the generated prompt, and especially the final
  image, may still turn out revealing depending on the model and your
  workflow. Always check the result yourself.
- `system_prompt_version` — bundled system prompt version
- `seed` — -1 for random, fixed value for reproducibility
- `megapixels` / `aspect_ratio` — target resolution; `auto` lets the model
  choose the aspect ratio from the composition
- `server_url`, `temperature`, `max_tokens`, `timeout`

## Outputs

- `prompt` — generated English prompt
- `preview` — same text, for display nodes
- `width` / `height` — resolution from megapixels and aspect ratio,
  rounded to multiples of 64

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).

Sample workflows and models: see the GRTec page on Civitai.

## Sequential Prompt

Type one prompt per line. Each run outputs the next line, with its index.
`start_line` (1-based) sets which line the sequence starts from; changing
it jumps to that line on the next run. Enable `loop` to repeat from
the first line after the last one. Switch `reset` on to jump back to
`start_line`.

## Text Join

Write a prompt in up to five separate text blocks (`text_1` to
`text_5`) and join them into a single `prompt` output. Empty blocks
are skipped. `separator` chooses how blocks are joined: `comma`,
`newline` (default), `space`, or `none`.

## Text Input

Type text in the multiline box and output it unchanged as a STRING
`text`. Nothing is trimmed: leading/trailing spaces and newlines are
kept exactly as typed.

## Text Display

Connect a STRING or TEXT output to the single `text` input pin; the
value is shown on the node after the workflow runs and passed through
unchanged as a STRING `text` output, so the node can sit in the middle
of a wire to inspect what flows through it.

## Text Note

A note for the workflow, shown as a rendered preview. Double-click
the preview to edit, then press Ctrl+Enter, Esc, or the preview
button to go back. Plain text, Markdown (headings, lists, quotes,
code, tables, links, images), and HTML are supported. The `format`
selector defaults to `auto`, which detects the format from the
content; the detected format is shown as a small badge on the
preview. HTML is sanitized to an allowlist of tags and attributes:
scripts, event handlers, and `javascript:` links are removed, so
opening someone else's workflow cannot run code through a note.

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).
