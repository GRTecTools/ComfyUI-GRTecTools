// Pure rendering helpers for the Text Note node.
// Kept free of ComfyUI imports so they can be unit-tested with node.

export function escapeHtml(text) {
    return String(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

const HTML_TAG = /<\/?(html|body|div|p|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|blockquote|pre|code|section|article|header|footer|main|span|strong|em|b|i|a|img|br|hr|details|summary|mark|small|sub|sup)\b[^>]*>/gi;

export function detectFormat(text) {
    const source = String(text ?? "");
    const trimmed = source.trim();
    if (!trimmed) return "text";

    if (/^<!doctype\s+html/i.test(trimmed)) return "html";
    const htmlTags = trimmed.match(HTML_TAG) || [];
    if (htmlTags.length >= 2) return "html";
    if (htmlTags.length === 1 && trimmed.startsWith("<")) return "html";

    let score = 0;
    if (/^#{1,6}\s+\S/m.test(source)) score += 2;
    if (/^```/m.test(source)) score += 2;
    if (/^\s*\|.+\|\s*\n\s*\|[\s:|-]+\|\s*$/m.test(source)) score += 2;
    if (/^\s*[-*+]\s+\S/m.test(source)) score += 1;
    if (/^\s*\d+[.)]\s+\S/m.test(source)) score += 1;
    if (/^\s*>\s+\S/m.test(source)) score += 1;
    if (/\*\*[^*\n]+\*\*/.test(source)) score += 1;
    if (/__[^_\n]+__/.test(source)) score += 1;
    if (/~~[^~\n]+~~/.test(source)) score += 1;
    if (/`[^`\n]+`/.test(source)) score += 1;
    if (/!?\[[^\]\n]+\]\([^)\s]+\)/.test(source)) score += 1;
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/m.test(source)) score += 1;
    return score >= 2 ? "markdown" : "text";
}

function safeUrl(url, { image = false } = {}) {
    const value = String(url).trim();
    if (/^(https?:|mailto:|#)/i.test(value)) return value;
    if (image && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(value)) {
        return value;
    }
    return null;
}

function renderInline(text) {
    const codeSpans = [];
    let out = escapeHtml(text).replace(/`([^`\n]+)`/g, (_, code) => {
        codeSpans.push(`<code>${code}</code>`);
        return `\u0000${codeSpans.length - 1}\u0000`;
    });

    out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt, url) => {
        const safe = safeUrl(url.replaceAll("&amp;", "&"), { image: true });
        return safe
            ? `<img src="${escapeHtml(safe)}" alt="${alt}" style="max-width:100%">`
            : match;
    });
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
        const safe = safeUrl(url.replaceAll("&amp;", "&"));
        return safe
            ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${label}</a>`
            : match;
    });
    out = out
        .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^_\n]+)__/g, "<strong>$1</strong>")
        .replace(/~~([^~\n]+)~~/g, "<del>$1</del>")
        .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
        .replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");

    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => codeSpans[Number(i)]);
}

function splitTableRow(line) {
    return line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
}

export function renderMarkdown(source) {
    const lines = String(source ?? "").replaceAll("\r\n", "\n").split("\n");
    const html = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (!line.trim()) { i += 1; continue; }

        const fence = line.match(/^\s*```/);
        if (fence) {
            const body = [];
            i += 1;
            while (i < lines.length && !/^\s*```/.test(lines[i])) {
                body.push(lines[i]);
                i += 1;
            }
            i += 1;
            html.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
            continue;
        }

        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            const level = heading[1].length;
            html.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
            i += 1;
            continue;
        }

        if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
            html.push("<hr>");
            i += 1;
            continue;
        }

        if (/^\s*\|.+\|\s*$/.test(line) && i + 1 < lines.length &&
                /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
            const head = splitTableRow(line);
            i += 2;
            const rows = [];
            while (i < lines.length && /^\s*\|.+\|\s*$/.test(lines[i])) {
                rows.push(splitTableRow(lines[i]));
                i += 1;
            }
            const thead = head.map((c) => `<th>${renderInline(c)}</th>`).join("");
            const tbody = rows.map((row) =>
                `<tr>${row.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`
            ).join("");
            html.push(`<table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`);
            continue;
        }

        if (/^\s*>\s?/.test(line)) {
            const body = [];
            while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                body.push(lines[i].replace(/^\s*>\s?/, ""));
                i += 1;
            }
            html.push(`<blockquote>${renderMarkdown(body.join("\n"))}</blockquote>`);
            continue;
        }

        if (/^\s*[-*+]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
                items.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
                i += 1;
            }
            html.push(`<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`);
            continue;
        }

        if (/^\s*\d+[.)]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
                items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
                i += 1;
            }
            html.push(`<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`);
            continue;
        }

        const body = [line.trim()];
        i += 1;
        while (i < lines.length && lines[i].trim() &&
                !/^(#{1,6})\s+/.test(lines[i]) &&
                !/^\s*(```|[-*+]\s+|\d+[.)]\s+|>\s?)/.test(lines[i]) &&
                !/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])) {
            body.push(lines[i].trim());
            i += 1;
        }
        html.push(`<p>${body.map(renderInline).join("<br>")}</p>`);
    }

    return html.join("\n");
}

const ALLOWED_TAGS = new Set([
    "a", "abbr", "b", "blockquote", "br", "caption", "code", "dd", "del",
    "details", "div", "dl", "dt", "em", "h1", "h2", "h3", "h4", "h5", "h6",
    "hr", "i", "img", "kbd", "li", "mark", "ol", "p", "pre", "s", "small",
    "span", "strong", "sub", "summary", "sup", "table", "tbody", "td",
    "tfoot", "th", "thead", "tr", "u", "ul",
]);
const DROP_TAGS = new Set([
    "script", "style", "iframe", "object", "embed", "form", "button",
    "input", "select", "textarea", "link", "meta", "title", "head",
    "noscript", "svg", "math", "video", "audio", "source", "canvas",
]);
const ALLOWED_ATTRS = {
    a: ["href", "title"],
    img: ["src", "alt", "title", "width", "height"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
    ol: ["start"],
    li: ["value"],
    details: ["open"],
};

export function sanitizeHtml(source) {
    const text = String(source ?? "");
    if (typeof DOMParser === "undefined") {
        return `<pre>${escapeHtml(text)}</pre>`;
    }
    const doc = new DOMParser().parseFromString(text, "text/html");

    const clean = (node) => {
        for (const child of [...node.childNodes]) {
            if (child.nodeType === 8) { child.remove(); continue; }
            if (child.nodeType !== 1) continue;
            const tag = child.tagName.toLowerCase();
            if (DROP_TAGS.has(tag)) { child.remove(); continue; }
            clean(child);
            if (!ALLOWED_TAGS.has(tag)) {
                child.replaceWith(...child.childNodes);
                continue;
            }
            const allowed = new Set(ALLOWED_ATTRS[tag] || []);
            for (const attr of [...child.attributes]) {
                if (!allowed.has(attr.name.toLowerCase())) {
                    child.removeAttribute(attr.name);
                }
            }
            if (tag === "a") {
                const href = safeUrl(child.getAttribute("href") || "");
                if (href) {
                    child.setAttribute("href", href);
                    child.setAttribute("target", "_blank");
                    child.setAttribute("rel", "noopener noreferrer");
                } else {
                    child.removeAttribute("href");
                }
            }
            if (tag === "img") {
                const src = safeUrl(child.getAttribute("src") || "", { image: true });
                if (src) {
                    child.setAttribute("src", src);
                    child.setAttribute("style", "max-width:100%");
                } else {
                    child.remove();
                }
            }
        }
    };

    clean(doc.body);
    return doc.body.innerHTML;
}

export function renderNote(text, format = "auto") {
    const source = String(text ?? "");
    const resolved = format === "auto" ? detectFormat(source) : format;
    if (resolved === "html") return { format: resolved, html: sanitizeHtml(source) };
    if (resolved === "markdown") return { format: resolved, html: renderMarkdown(source) };
    return {
        format: "text",
        html: `<pre style="white-space:pre-wrap;word-break:break-word;margin:0;font:inherit">${escapeHtml(source)}</pre>`,
    };
}
