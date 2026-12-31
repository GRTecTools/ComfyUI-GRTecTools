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

const HTML_TAG =
    /<\/?(html|body|div|p|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|blockquote|pre|code|section|article|header|footer|main|span|strong|em|b|i|a|img|br|hr|details|summary|mark|small|sub|sup|kbd|dl|dt|dd|caption)\b[^>]*>/gi;

function markdownScore(source) {
    let score = 0;
    if (/^#{1,6}\s+\S/m.test(source)) score += 2;
    if (/^\s*(```|~~~)/m.test(source)) score += 2;
    if (/^\S.*\n\s*(=+|-+)\s*$/m.test(source) && !/^\s*[-*+]\s/m.test(source))
        score += 2;
    const lines = source.split("\n");
    const tableHead = lines.some(
        (line, idx) =>
            line.includes("|") &&
            idx + 1 < lines.length &&
            /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[idx + 1]) &&
            lines[idx + 1].includes("-"),
    );
    if (tableHead) score += 2;
    const count = (re) => (source.match(re) || []).length;
    const ul = count(/^\s*[-*+]\s+\S/gm);
    const ol = count(/^\s*\d+[.)]\s+\S/gm);
    const quote = count(/^\s*>\s+\S/gm);
    if (ul >= 2 || ol >= 2) score += 2;
    else if (ul === 1 || ol === 1) score += 1;
    if (quote >= 1) score += 2;
    if (/!?\[[^\]\n]+\]\([^)\s]+\)/.test(source)) score += 2;
    if (/<https?:\/\/[^\s>]+>/.test(source)) score += 2;
    if (count(/https?:\/\/[^\s<>"']+/g) >= 2) score += 2;
    if (/\*\*[^*\n]+\*\*/.test(source)) score += 1;
    if (/__[^_\n]+__/.test(source)) score += 1;
    if (/~~[^~\n]+~~/.test(source)) score += 1;
    if (/`[^`\n]+`/.test(source)) score += 1;
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/m.test(source)) score += 2;
    return score;
}

export function detectFormat(text) {
    const source = String(text ?? "");
    const trimmed = source.trim();
    if (!trimmed) return "text";

    if (/^<!doctype\s+html/i.test(trimmed)) return "html";
    const htmlTags = trimmed.match(HTML_TAG) || [];
    const score = markdownScore(source);
    // Markdown with embedded raw HTML renders as markdown (raw HTML is
    // passed through the sanitizer there), so strong markdown wins.
    if (
        score >= 2 &&
        htmlTags.length > 0 &&
        (/^#{1,6}\s+\S/m.test(source) ||
            /^\s*[-*+]\s+\S/m.test(source) ||
            /^\s*(```|~~~)/m.test(source))
    ) {
        return "markdown";
    }
    if (htmlTags.length >= 2) return "html";
    if (
        htmlTags.length === 1 &&
        (trimmed.startsWith("<") || /^<\/?(br|hr)\b/i.test(htmlTags[0]))
    ) {
        return "html";
    }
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

const INLINE_HTML_TAGS = new Set([
    "a",
    "abbr",
    "b",
    "blockquote",
    "br",
    "caption",
    "code",
    "dd",
    "del",
    "details",
    "div",
    "dl",
    "dt",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "img",
    "kbd",
    "li",
    "mark",
    "ol",
    "p",
    "pre",
    "s",
    "small",
    "span",
    "strong",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
]);

// Filter one raw HTML tag found inside markdown: keep allowed tags with
// safe attributes only, escape everything else as visible text.
function filterRawTag(raw) {
    const match = raw.match(/^<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>$/);
    if (!match) return null;
    const [, closing, name, attrs] = match;
    const tag = name.toLowerCase();
    if (!INLINE_HTML_TAGS.has(tag)) return null;
    if (closing) return `</${tag}>`;
    const get = (attr) => {
        const m = attrs.match(
            new RegExp(
                `${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
                "i",
            ),
        );
        return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
    };
    let out = `<${tag}`;
    if (tag === "a") {
        const href = safeUrl(get("href") || "");
        if (href) {
            out += ` href="${escapeHtml(href)}"`;
            if (!href.startsWith("#")) {
                out += ` target="_blank" rel="noopener noreferrer"`;
            }
        }
        const title = get("title");
        if (title) out += ` title="${escapeHtml(title)}"`;
    } else if (tag === "img") {
        const src = safeUrl(get("src") || "", { image: true });
        if (!src) return "";
        out +=
            ` src="${escapeHtml(src)}" alt="${escapeHtml(get("alt") || "")}"` +
            ` style="max-width:100%;height:auto"`;
    } else if (tag === "abbr") {
        const title = get("title");
        if (title) out += ` title="${escapeHtml(title)}"`;
    } else if (tag === "details") {
        if (/\bopen\b/i.test(attrs)) out += " open";
    } else if (tag === "td" || tag === "th") {
        for (const attr of ["colspan", "rowspan"]) {
            const value = get(attr);
            if (value && /^\d+$/.test(value)) out += ` ${attr}="${value}"`;
        }
    } else if (tag === "ol") {
        const start = get("start");
        if (start && /^\d+$/.test(start)) out += ` start="${start}"`;
    }
    return `${out}>`;
}

function renderInline(text, refs = {}, placeholders = []) {
    const hold = (html) => {
        placeholders.push(html);
        return `\u0000${placeholders.length - 1}\u0000`;
    };
    const anchor = (url, label, title) => {
        const safe = safeUrl(url.replaceAll("&amp;", "&"));
        if (!safe) return null;
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        const target = safe.startsWith("#")
            ? ""
            : ` target="_blank" rel="noopener noreferrer"`;
        return hold(
            `<a href="${escapeHtml(safe)}"${target}${titleAttr}>${label}</a>`,
        );
    };

    // Strip literal NULs at the top level so they cannot collide with
    // placeholders; nested label calls carry real placeholders.
    let out = escapeHtml(
        placeholders.length
            ? String(text)
            : String(text).replaceAll("\u0000", ""),
    );

    // Backslash escapes: \* \\ \[ etc. render as the literal character.
    out = out.replace(/\\([\\`*_{}[\]()#+\-.!|~<>])/g, (_, ch) =>
        hold(escapeHtml(ch)),
    );

    // HTML entities the author wrote stay as entities.
    out = out.replace(
        /&amp;(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g,
        (match, entity) => hold(`&${entity};`),
    );

    // Code spans, including multi-backtick forms.
    out = out.replace(/(`+)([\s\S]*?)\1/g, (match, ticks, code) => {
        let body = code.replaceAll("\n", " ");
        if (
            body.length > 2 &&
            body.startsWith(" ") &&
            body.endsWith(" ") &&
            body.trim()
        ) {
            body = body.slice(1, -1);
        }
        return hold(`<code>${body}</code>`);
    });

    // Raw HTML tags allowed in markdown (sanitized attributes).
    out = out.replace(/&lt;\/?[a-zA-Z][^&]*?&gt;/g, (match) => {
        const raw = match
            .replaceAll("&lt;", "<")
            .replaceAll("&gt;", ">")
            .replaceAll("&quot;", '"')
            .replaceAll("&#39;", "'")
            .replaceAll("&amp;", "&");
        const filtered = filterRawTag(raw);
        return filtered === null ? match : hold(filtered);
    });

    const linkTarget =
        String.raw`(?:<([^>\s]+)>|([^\s()]+(?:\([^()\s]*\)[^\s()]*)*))` +
        String.raw`(?:\s+(?:&quot;([^&]*)&quot;|&#39;([^&]*)&#39;|\(([^)]*)\)))?`;
    const labelPattern = String.raw`((?:[^\[\]]|\[[^\]]*\])*)`;

    out = out.replace(
        new RegExp(String.raw`!\[${labelPattern}\]\(${linkTarget}\)`, "g"),
        (match, alt, angleUrl, plainUrl, t1, t2, t3) => {
            const url = angleUrl || plainUrl || "";
            const safe = safeUrl(url.replaceAll("&amp;", "&"), { image: true });
            if (!safe) return match;
            const title = t1 ?? t2 ?? t3;
            const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
            return hold(
                `<img src="${escapeHtml(safe)}" alt="${alt}"${titleAttr}` +
                    ` style="max-width:100%;height:auto">`,
            );
        },
    );
    out = out.replace(
        new RegExp(String.raw`\[${labelPattern}\]\(${linkTarget}\)`, "g"),
        (match, label, angleUrl, plainUrl, t1, t2, t3) => {
            const url = angleUrl || plainUrl || "";
            if (!url) return match;
            return (
                anchor(
                    url,
                    renderInline(label, refs, placeholders),
                    t1 ?? t2 ?? t3,
                ) ?? match
            );
        },
    );
    // Reference links: [label][id]
    out = out.replace(/\[([^\]]+)\]\[([^\]]*)\]/g, (match, label, id) => {
        const ref = refs[(id || label).trim().toLowerCase()];
        return ref
            ? (anchor(
                  ref.url,
                  renderInline(label, refs, placeholders),
                  ref.title,
              ) ?? match)
            : match;
    });
    // Shortcut reference links: [id]
    out = out.replace(/\[([^\]]+)\](?![\[(])/g, (match, label) => {
        const ref = refs[label.trim().toLowerCase()];
        return ref
            ? (anchor(
                  ref.url,
                  renderInline(label, refs, placeholders),
                  ref.title,
              ) ?? match)
            : match;
    });

    // Autolinks: <https://example.com> and <someone@example.com>
    out = out.replace(
        /&lt;(https?:\/\/[^\s]+?)&gt;/g,
        (match, url) => anchor(url, url) ?? match,
    );
    out = out.replace(
        /&lt;([^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)&gt;/g,
        (match, mail) => anchor(`mailto:${mail}`, mail) ?? match,
    );

    // Bare URLs, including next to Japanese text. Japanese characters,
    // full-width punctuation and emphasis markers end the URL;
    // unbalanced closing brackets stay outside.
    out = out.replace(
        /https?:\/\/[^\s<>"'`*、。；：！？「」『』（）\u3010\u3011\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]+/g,
        (url) => {
            let core = url;
            let suffix = "";
            const trail = core.match(/[.,;:!?]+$/);
            if (trail) {
                suffix = trail[0] + suffix;
                core = core.slice(0, -trail[0].length);
            }
            for (const [open, close] of [
                ["(", ")"],
                ["[", "]"],
                ["{", "}"],
            ]) {
                while (
                    core.endsWith(close) &&
                    core.split(close).length > core.split(open).length
                ) {
                    suffix = close + suffix;
                    core = core.slice(0, -1);
                }
            }
            const linked = anchor(core, core);
            return linked ? linked + suffix : url;
        },
    );

    // Emphasis. Opening markers must not be followed by whitespace and
    // closing markers must not be preceded by it, so "1024 * 1024" and
    // file names with underscores stay literal.
    out = out
        .replace(
            /\*\*\*([^\s*](?:[^*]*[^\s*])?)\*\*\*/g,
            "<strong><em>$1</em></strong>",
        )
        .replace(
            /(^|[^\w])___([^\s_](?:[^_]*[^\s_])?)___(?![\w])/g,
            "$1<strong><em>$2</em></strong>",
        )
        .replace(
            /\*\*([^\s*](?:[^*]|\*(?!\*))*?[^\s*])\*\*/g,
            "<strong>$1</strong>",
        )
        .replace(
            /(^|[^\w])__([^\s_](?:[^_]|_(?!_))*?[^\s_])__(?![\w])/g,
            "$1<strong>$2</strong>",
        )
        .replace(/~~([^\s~](?:[^~]*[^\s~])?)~~/g, "<del>$1</del>")
        .replace(/==([^\s=](?:[^=]*[^\s=])?)==/g, "<mark>$1</mark>")
        .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g, "<em>$1</em>")
        .replace(
            /(^|[^\w])_([^\s_](?:[^_]*[^\s_])?)_(?![\w])/g,
            "$1<em>$2</em>",
        );

    // Placeholders can nest (link labels hold images/code), so resolve
    // until none remain.
    let previous;
    do {
        previous = out;
        out = out.replace(
            /\u0000(\d+)\u0000/g,
            (_, i) => placeholders[Number(i)] ?? "",
        );
    } while (out !== previous && out.includes("\u0000"));
    return out;
}

function splitTableRow(line) {
    const cells = [];
    let current = "";
    let inCode = false;
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    for (let i = 0; i < trimmed.length; i += 1) {
        const ch = trimmed[i];
        if (ch === "\\" && trimmed[i + 1] === "|") {
            current += "|";
            i += 1;
        } else if (ch === "`") {
            inCode = !inCode;
            current += ch;
        } else if (ch === "|" && !inCode) {
            cells.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
}

const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HR = /^\s*([-*_])(?:\s*\1){2,}\s*$/;

function parseList(lines, start, refs) {
    const first = lines[start].match(LIST_ITEM);
    const baseIndent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const startNumber = ordered ? parseInt(first[2], 10) : null;
    const items = [];
    let i = start;

    while (i < lines.length) {
        const match = lines[i].match(LIST_ITEM);
        if (
            !match ||
            match[1].length !== baseIndent ||
            /\d/.test(match[2]) !== ordered
        ) {
            break;
        }
        const itemLines = [match[3]];
        i += 1;
        // Continuation and nested content: indented lines, plus blank
        // lines that are followed by indented content.
        while (i < lines.length) {
            const line = lines[i];
            if (!line.trim()) {
                const next = lines[i + 1];
                if (
                    next !== undefined &&
                    next.trim() &&
                    next.match(/^\s*/)[0].length > baseIndent
                ) {
                    itemLines.push("");
                    i += 1;
                    continue;
                }
                break;
            }
            const indent = line.match(/^\s*/)[0].length;
            if (indent > baseIndent) {
                itemLines.push(line.slice(baseIndent + 2));
                i += 1;
                continue;
            }
            break;
        }
        items.push(itemLines);
        // Loose list: a blank line before the next sibling item.
        if (i < lines.length && !lines[i].trim()) {
            const next = lines[i + 1]?.match(LIST_ITEM);
            if (
                next &&
                next[1].length === baseIndent &&
                /\d/.test(next[2]) === ordered
            ) {
                i += 1;
            }
        }
    }

    const tag = ordered ? "ol" : "ul";
    const startAttr =
        ordered && startNumber !== 1 ? ` start="${startNumber}"` : "";
    const rendered = items
        .map((itemLines) => {
            const [head, ...rest] = itemLines;
            let task = "";
            let headText = head;
            const taskMatch = head.match(/^\[([ xX])\]\s+(.*)$/);
            if (taskMatch) {
                const checked =
                    taskMatch[1].toLowerCase() === "x" ? " checked" : "";
                task = `<input type="checkbox" disabled${checked}> `;
                headText = taskMatch[2];
            }
            const body = rest.length
                ? renderMarkdown(rest.join("\n"), refs)
                : "";
            return `<li>${task}${renderInline(headText, refs)}${body}</li>`;
        })
        .join("");
    return { html: `<${tag}${startAttr}>${rendered}</${tag}>`, next: i };
}

export function renderMarkdown(source, refs = null) {
    let lines = String(source ?? "")
        .replaceAll("\r\n", "\n")
        .split("\n");

    if (refs === null) {
        refs = {};
        lines = lines.filter((line) => {
            const def = line.match(
                /^\s{0,3}\[([^\]]+)\]:\s*(?:<([^>\s]+)>|(\S+))(?:\s+["']([^"']*)["'])?\s*$/,
            );
            if (!def) return true;
            refs[def[1].trim().toLowerCase()] = {
                url: def[2] || def[3],
                title: def[4],
            };
            return false;
        });
    }

    const html = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (!line.trim()) {
            i += 1;
            continue;
        }

        const fence = line.match(/^\s*(`{3,}|~{3,})/);
        if (fence) {
            const marker = fence[1];
            const closeRe = new RegExp(
                `^\\s*${marker[0] === "`" ? "`" : "~"}{${marker.length},}\\s*$`,
            );
            const body = [];
            i += 1;
            while (i < lines.length && !closeRe.test(lines[i])) {
                body.push(lines[i]);
                i += 1;
            }
            i += 1;
            html.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
            continue;
        }

        if (/^(?: {4}|\t)\S/.test(line)) {
            const body = [];
            while (i < lines.length && /^(?: {4}|\t)/.test(lines[i])) {
                body.push(lines[i].replace(/^(?: {4}|\t)/, ""));
                i += 1;
            }
            html.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
            continue;
        }

        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            const level = heading[1].length;
            const text = heading[2].trim().replace(/\s+#+\s*$/, "");
            html.push(`<h${level}>${renderInline(text, refs)}</h${level}>`);
            i += 1;
            continue;
        }

        // Setext headings: Title / ===== or Sub / -----
        if (
            i + 1 < lines.length &&
            /^\s*(=+|-+)\s*$/.test(lines[i + 1]) &&
            !LIST_ITEM.test(line) &&
            !HR.test(line)
        ) {
            const level = lines[i + 1].trim().startsWith("=") ? 1 : 2;
            html.push(
                `<h${level}>${renderInline(line.trim(), refs)}</h${level}>`,
            );
            i += 2;
            continue;
        }

        if (HR.test(line)) {
            html.push("<hr>");
            i += 1;
            continue;
        }

        if (
            line.includes("|") &&
            i + 1 < lines.length &&
            /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]) &&
            lines[i + 1].includes("-")
        ) {
            const head = splitTableRow(line);
            const aligns = splitTableRow(lines[i + 1]).map((cell) => {
                const left = cell.startsWith(":");
                const right = cell.endsWith(":");
                return left && right
                    ? "center"
                    : right
                      ? "right"
                      : left
                        ? "left"
                        : null;
            });
            i += 2;
            const rows = [];
            while (
                i < lines.length &&
                lines[i].includes("|") &&
                lines[i].trim()
            ) {
                const row = splitTableRow(lines[i]);
                while (row.length < head.length) row.push("");
                rows.push(row.slice(0, head.length));
                i += 1;
            }
            const style = (idx) =>
                aligns[idx] ? ` style="text-align:${aligns[idx]}"` : "";
            const thead = head
                .map(
                    (c, idx) =>
                        `<th${style(idx)}>${renderInline(c, refs)}</th>`,
                )
                .join("");
            const tbody = rows
                .map(
                    (row) =>
                        `<tr>${row
                            .map(
                                (c, idx) =>
                                    `<td${style(idx)}>${renderInline(c, refs)}</td>`,
                            )
                            .join("")}</tr>`,
                )
                .join("");
            html.push(
                `<table><thead><tr>${thead}</tr></thead>` +
                    `<tbody>${tbody}</tbody></table>`,
            );
            continue;
        }

        if (/^\s*>\s?/.test(line)) {
            const body = [];
            while (
                i < lines.length &&
                (/^\s*>\s?/.test(lines[i]) ||
                    (lines[i].trim() &&
                        body.length &&
                        !/^(#{1,6})\s+/.test(lines[i]) &&
                        !LIST_ITEM.test(lines[i])))
            ) {
                body.push(lines[i].replace(/^\s*>\s?/, ""));
                i += 1;
            }
            html.push(
                `<blockquote>${renderMarkdown(body.join("\n"), refs)}</blockquote>`,
            );
            continue;
        }

        if (LIST_ITEM.test(line)) {
            const { html: listHtml, next } = parseList(lines, i, refs);
            html.push(listHtml);
            i = next;
            continue;
        }

        const body = [line.trim()];
        i += 1;
        while (
            i < lines.length &&
            lines[i].trim() &&
            !/^(#{1,6})\s+/.test(lines[i]) &&
            !/^\s*(```|~~~)/.test(lines[i]) &&
            !LIST_ITEM.test(lines[i]) &&
            !/^\s*>\s?/.test(lines[i]) &&
            !HR.test(lines[i]) &&
            !/^\s*(=+|-+)\s*$/.test(lines[i])
        ) {
            body.push(lines[i].trim());
            i += 1;
        }
        if (
            body.length === 1 &&
            i < lines.length &&
            /^\s*(=+|-+)\s*$/.test(lines[i])
        ) {
            const level = lines[i].trim().startsWith("=") ? 1 : 2;
            html.push(`<h${level}>${renderInline(body[0], refs)}</h${level}>`);
            i += 1;
            continue;
        }
        html.push(
            `<p>${body.map((l) => renderInline(l, refs)).join("<br>")}</p>`,
        );
    }

    return html.join("\n");
}

const ALLOWED_TAGS = new Set([
    "a",
    "abbr",
    "b",
    "blockquote",
    "br",
    "caption",
    "code",
    "dd",
    "del",
    "details",
    "div",
    "dl",
    "dt",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "img",
    "kbd",
    "li",
    "mark",
    "ol",
    "p",
    "pre",
    "s",
    "small",
    "span",
    "strong",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
]);
const DROP_TAGS = new Set([
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "input",
    "link",
    "meta",
    "title",
    "head",
    "noscript",
    "svg",
    "math",
    "video",
    "audio",
    "source",
    "canvas",
]);
const ALLOWED_ATTRS = {
    a: ["href", "title"],
    abbr: ["title"],
    blockquote: ["cite"],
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
            if (child.nodeType === 8) {
                child.remove();
                continue;
            }
            if (child.nodeType !== 1) continue;
            const tag = child.tagName.toLowerCase();
            if (DROP_TAGS.has(tag)) {
                child.remove();
                continue;
            }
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
                    if (href.startsWith("#")) {
                        child.removeAttribute("target");
                        child.removeAttribute("rel");
                    } else {
                        child.setAttribute("target", "_blank");
                        child.setAttribute("rel", "noopener noreferrer");
                    }
                } else {
                    child.removeAttribute("href");
                }
            }
            if (tag === "blockquote") {
                const cite = safeUrl(child.getAttribute("cite") || "");
                if (cite) child.setAttribute("cite", cite);
                else child.removeAttribute("cite");
            }
            if (tag === "img") {
                const src = safeUrl(child.getAttribute("src") || "", {
                    image: true,
                });
                if (src) {
                    child.setAttribute("src", src);
                    child.setAttribute("style", "max-width:100%;height:auto");
                } else if (child.getAttribute("alt")) {
                    child.replaceWith(
                        doc.createTextNode(child.getAttribute("alt")),
                    );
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
    if (resolved === "html") {
        return { format: resolved, html: sanitizeHtml(source) };
    }
    if (resolved === "markdown") {
        return { format: resolved, html: renderMarkdown(source) };
    }
    return {
        format: "text",
        html:
            `<pre style="white-space:pre-wrap;word-break:break-word;` +
            `margin:0;font:inherit">${escapeHtml(source)}</pre>`,
    };
}
