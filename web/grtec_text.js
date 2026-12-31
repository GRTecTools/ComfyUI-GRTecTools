import { app } from "../../scripts/app.js";
import { renderNote } from "./text_note_render.js";

const DISPLAY_NODE = "GRTecTextDisplay";
const NOTE_NODE = "GRTecTextNote";

function baseStyle(element) {
    Object.assign(element.style, {
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        overflow: "auto",
        padding: "8px 10px",
        borderRadius: "6px",
        background: "rgba(0, 0, 0, 0.28)",
        color: "#e6e6e6",
        fontSize: "13px",
        lineHeight: "1.55",
        wordBreak: "break-word",
    });
}

function setupDisplay(node) {
    const element = document.createElement("pre");
    baseStyle(element);
    Object.assign(element.style, {
        margin: "0",
        whiteSpace: "pre-wrap",
        fontFamily: "inherit",
    });

    node.addDOMWidget("display", "div", element, {
        serialize: false,
        hideOnZoom: false,
        getMinHeight: () => 90,
    });
    node.setSize([
        Math.max(node.size?.[0] || 0, 320),
        Math.max(node.size?.[1] || 0, 180),
    ]);

    const originalOnExecuted = node.onExecuted;
    node.onExecuted = function (output) {
        originalOnExecuted?.apply(this, arguments);
        const value = output?.text?.[0] ?? output?.text ?? "";
        element.textContent = Array.isArray(value) ? value.join("\n") : String(value);
    };
}

function setupNote(node) {
    const container = document.createElement("div");
    baseStyle(container);
    container.className = "grtec-text-note-preview";
    container.title = "Double-click to edit";
    container.innerHTML = `
        <style>
            .grtec-text-note-preview [hidden] { display: none !important; }
            .grtec-text-note-preview h1 { font-size: 20px; margin: 4px 0 8px; }
            .grtec-text-note-preview h2 { font-size: 17px; margin: 10px 0 6px; }
            .grtec-text-note-preview h3,
            .grtec-text-note-preview h4,
            .grtec-text-note-preview h5,
            .grtec-text-note-preview h6 { font-size: 14px; margin: 10px 0 5px; }
            .grtec-text-note-preview p { margin: 5px 0; }
            .grtec-text-note-preview ul,
            .grtec-text-note-preview ol { margin: 5px 0; padding-left: 22px; }
            .grtec-text-note-preview blockquote {
                margin: 6px 0; padding: 2px 10px;
                border-left: 3px solid rgba(255,255,255,0.35);
                opacity: 0.9;
            }
            .grtec-text-note-preview code {
                padding: 1px 4px; border-radius: 4px;
                background: rgba(255,255,255,0.12);
                font-family: ui-monospace, monospace; font-size: 12px;
            }
            .grtec-text-note-preview pre {
                margin: 6px 0; padding: 8px; border-radius: 5px;
                background: rgba(0,0,0,0.35); overflow: auto;
                white-space: pre-wrap; word-break: break-word;
            }
            .grtec-text-note-preview pre code { padding: 0; background: none; }
            .grtec-text-note-preview table {
                border-collapse: collapse; margin: 6px 0; max-width: 100%;
            }
            .grtec-text-note-preview th,
            .grtec-text-note-preview td {
                border: 1px solid rgba(255,255,255,0.3); padding: 3px 7px;
            }
            .grtec-text-note-preview a { color: #7cc7ff; }
            .grtec-text-note-preview img { max-width: 100%; height: auto; }
            .grtec-text-note-preview details { margin: 6px 0; }
            .grtec-text-note-preview summary { cursor: pointer; }
            .grtec-text-note-preview dl { margin: 6px 0; }
            .grtec-text-note-preview dt { font-weight: bold; }
            .grtec-text-note-preview dd { margin: 0 0 4px 16px; }
            .grtec-text-note-preview kbd {
                padding: 1px 5px; border: 1px solid rgba(255,255,255,0.4);
                border-bottom-width: 2px; border-radius: 4px;
                background: rgba(255,255,255,0.1);
                font-family: ui-monospace, monospace; font-size: 12px;
            }
            .grtec-text-note-preview mark {
                background: rgba(255, 213, 79, 0.45); color: inherit;
                padding: 0 2px; border-radius: 2px;
            }
            .grtec-text-note-preview caption {
                caption-side: top; text-align: left; opacity: 0.85;
                padding: 2px 0;
            }
            .grtec-text-note-preview li > p { margin: 2px 0; }
            .grtec-text-note-preview hr {
                border: none; border-top: 1px solid rgba(255,255,255,0.3);
                margin: 10px 0;
            }
            .grtec-text-note-format {
                float: right; margin: 0 0 4px 8px; padding: 0 6px;
                border: 1px solid rgba(255,255,255,0.3); border-radius: 8px;
                font-size: 10px; line-height: 16px; opacity: 0.75;
            }
            .grtec-text-note-editor {
                display: flex; flex-direction: column; gap: 6px; height: 100%;
            }
            .grtec-text-note-toolbar {
                display: flex; gap: 6px; align-items: center;
            }
            .grtec-text-note-toolbar select,
            .grtec-text-note-toolbar button {
                background: rgba(0,0,0,0.45); color: #e6e6e6;
                border: 1px solid rgba(255,255,255,0.3); border-radius: 4px;
                font-size: 12px; padding: 2px 8px; cursor: pointer;
            }
            .grtec-text-note-toolbar button { margin-left: auto; }
            .grtec-text-note-editor textarea {
                flex: 1; min-height: 110px; resize: none;
                box-sizing: border-box; width: 100%; padding: 8px;
                background: rgba(0,0,0,0.4); color: #e6e6e6;
                border: 1px solid rgba(255,255,255,0.3); border-radius: 5px;
                font: inherit; line-height: 1.5; outline: none;
            }
            .grtec-text-note-hint { font-size: 10px; opacity: 0.65; }
        </style>
        <span class="grtec-text-note-format"></span>
        <div class="grtec-text-note-body"></div>
        <div class="grtec-text-note-editor" hidden>
            <div class="grtec-text-note-toolbar">
                <select class="grtec-text-note-format-select">
                    <option value="auto">auto</option>
                    <option value="text">text</option>
                    <option value="markdown">markdown</option>
                    <option value="html">html</option>
                </select>
                <button type="button" class="grtec-text-note-done">Preview</button>
            </div>
            <textarea spellcheck="false"></textarea>
            <div class="grtec-text-note-hint">Ctrl+Enter / Esc to preview</div>
        </div>`;
    const badge = container.querySelector(".grtec-text-note-format");
    const body = container.querySelector(".grtec-text-note-body");
    const editor = container.querySelector(".grtec-text-note-editor");
    const textarea = editor.querySelector("textarea");
    const formatSelect = editor.querySelector(".grtec-text-note-format-select");
    const doneButton = editor.querySelector(".grtec-text-note-done");
    let editing = false;

    node.addDOMWidget("preview", "div", container, {
        serialize: false,
        hideOnZoom: false,
        getMinHeight: () => 150,
    });
    node.setSize([
        Math.max(node.size?.[0] || 0, 340),
        Math.max(node.size?.[1] || 0, 300),
    ]);

    const sourceWidgets = () => {
        const widgets = node.widgets || [];
        return {
            text: widgets.find((w) => w.name === "text"),
            format: widgets.find((w) => w.name === "format"),
        };
    };

    // The source widgets only hold the saved values; editing happens
    // in the preview itself (double-click), like the core Markdown Note.
    const hideSourceWidgets = () => {
        const { text, format } = sourceWidgets();
        for (const widget of [text, format]) {
            if (!widget) continue;
            widget.hidden = true;
            widget.computeSize = () => [0, -4];
        }
    };

    const render = () => {
        const { text, format } = sourceWidgets();
        const rendered = renderNote(text?.value ?? "", format?.value ?? "auto");
        badge.textContent = rendered.format;
        body.innerHTML = rendered.html;
    };

    const saveEditor = () => {
        const { text, format } = sourceWidgets();
        if (text) text.value = textarea.value;
        if (format) format.value = formatSelect.value;
    };

    const enterEdit = () => {
        if (editing) return;
        editing = true;
        const { text, format } = sourceWidgets();
        textarea.value = text?.value ?? "";
        formatSelect.value = format?.value ?? "auto";
        badge.hidden = true;
        body.hidden = true;
        editor.hidden = false;
        container.style.overflow = "hidden";
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    };

    const exitEdit = () => {
        if (!editing) return;
        saveEditor();
        editing = false;
        editor.hidden = true;
        badge.hidden = false;
        body.hidden = false;
        container.style.overflow = "auto";
        render();
    };

    // Open note links in a new tab ourselves. Letting the anchor navigate
    // normally can move the ComfyUI tab itself and trigger the browser's
    // "leave this page?" dialog.
    container.addEventListener("click", (event) => {
        const anchor = event.target.closest("a[href]");
        if (!anchor) return;
        const href = anchor.getAttribute("href") || "";
        if (!/^(https?:|mailto:)/i.test(href)) return;
        event.preventDefault();
        event.stopPropagation();
        window.open(href, "_blank", "noopener,noreferrer");
    });
    container.addEventListener("dblclick", (event) => {
        if (editing || event.target.closest("a")) return;
        event.preventDefault();
        event.stopPropagation();
        enterEdit();
    });
    editor.addEventListener("pointerdown", (event) => event.stopPropagation());
    textarea.addEventListener("input", saveEditor);
    formatSelect.addEventListener("change", saveEditor);
    doneButton.addEventListener("click", exitEdit);
    textarea.addEventListener("keydown", (event) => {
        event.stopPropagation();
        if (event.key === "Escape" ||
                (event.key === "Enter" && (event.ctrlKey || event.metaKey))) {
            event.preventDefault();
            exitEdit();
        }
    });

    for (const widget of node.widgets || []) {
        if (widget.name !== "text" && widget.name !== "format") continue;
        const originalCallback = widget.callback;
        widget.callback = function (...args) {
            const result = originalCallback?.apply(this, args);
            if (!editing) render();
            return result;
        };
    }

    const originalOnConfigure = node.onConfigure;
    node.onConfigure = function (...args) {
        const result = originalOnConfigure?.apply(this, args);
        requestAnimationFrame(() => {
            hideSourceWidgets();
            if (!editing) render();
        });
        return result;
    };

    hideSourceWidgets();
    requestAnimationFrame(render);
}

app.registerExtension({
    name: "GRTec.text",
    nodeCreated(node) {
        const nodeName = node.comfyClass || node.type;
        if (nodeName === DISPLAY_NODE) setupDisplay(node);
        if (nodeName === NOTE_NODE) setupNote(node);
    },
});
