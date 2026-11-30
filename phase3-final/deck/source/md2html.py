# Minimal converter for the generated script Markdown (headings, nested lists,
# tables, blockquote, hr, bold, code). Text is passed through unchanged.
import html, re, sys
src, out = sys.argv[1], sys.argv[2]
lines = open(src, encoding="utf-8").read().split("\n")

def inline(s):
    parts = s.split("`")
    o = []
    for i, p in enumerate(parts):
        p = html.escape(p, quote=False)
        if i % 2:
            o.append("<code>" + p + "</code>")
        else:
            o.append(re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", p))
    return "".join(o)

LI = re.compile(r"^(\s*)(-|\d+\.)\s+(.*)$")
body, i, n = [], 0, len(lines)
def nxt(j):
    while j < n and not lines[j].strip(): j += 1
    return j
while i < n:
    ln = lines[i]
    if not ln.strip(): i += 1; continue
    m = re.match(r"^(#{1,4})\s+(.*)$", ln)
    if m:
        lvl, t = len(m.group(1)), m.group(2)
        cls = ""
        if lvl == 2 and re.match(r"(Part 2|Core talk|Appendix slides|Questions and answers)", t): cls = ' class="newpage"'
        if lvl == 3: cls = ' class="slide core"' if re.match(r"Slide \d+ · ", t) else ' class="slide"'
        if lvl == 4: cls = ' class="slide"'
        body.append(f"<h{lvl}{cls}>{inline(t)}</h{lvl}>"); i += 1; continue
    if ln.strip() == "---":
        body.append("<hr>"); i += 1; continue
    if ln.startswith("|"):
        rows = []
        while i < n and lines[i].startswith("|"):
            rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")]); i += 1
        h = ["<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in rows[0]) + "</tr></thead><tbody>"]
        for r in rows[2:]:
            h.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
        body.append("".join(h) + "</tbody></table>"); continue
    if ln.startswith("> "):
        q = []
        while i < n and lines[i].startswith(">"):
            q.append(lines[i][1:].strip()); i += 1
        body.append("<blockquote><p>" + inline(" ".join(q)) + "</p></blockquote>"); continue
    if LI.match(ln):
        stack, h = [], []   # stack of (indent, tag)
        while i < n:
            m = LI.match(lines[i])
            if not m:
                if not lines[i].strip():
                    j = nxt(i)
                    if j < n and LI.match(lines[j]) and len(LI.match(lines[j]).group(1)) > 0:
                        i = j; continue
                break
            ind, mk, txt = len(m.group(1)), m.group(2), m.group(3)
            tag = "ol" if mk[0].isdigit() else "ul"
            while stack and stack[-1][0] > ind:
                h.append(f"</li></{stack.pop()[1]}>")
            if stack and stack[-1][0] == ind and stack[-1][1] != tag:
                h.append(f"</li></{stack.pop()[1]}>")
            if not stack or stack[-1][0] < ind:
                h.append(f"<{tag}>"); stack.append((ind, tag))
            else:
                h.append("</li>")
            h.append("<li>" + inline(txt)); i += 1
        while stack: h.append(f"</li></{stack.pop()[1]}>")
        body.append("".join(h)); continue
    p = []
    while i < n and lines[i].strip() and not LI.match(lines[i]) and not lines[i].startswith(("|", "#", ">")) and lines[i].strip() != "---":
        p.append(lines[i].strip()); i += 1
    t = " ".join(p)
    cls = ""
    if t.startswith("Speaker: "): cls = ' class="speaker"'
    elif t.startswith("Evidence: "): cls = ' class="evidence"'
    elif t.startswith("**Q: "): cls = ' class="q"'
    body.append(f"<p{cls}>{inline(t)}</p>")

# group each slide (h3 .. before next heading/hr) and each Q&A pair so they stay on one page
g, k = [], 0
while k < len(body):
    b = body[k]
    if b.startswith(('<h3', '<h4')):
        j = k + 1
        while j < len(body) and not body[j].startswith(('<h1', '<h2', '<h3', '<h4', '<hr')): j += 1
        kind = 'keep core' if 'slide core' in b else 'keep'
        g.append(f'<section class="{kind}">' + ''.join(body[k:j]) + '</section>'); k = j; continue
    if b.startswith('<p class="q">') and k + 1 < len(body):
        g.append('<section class="keep">' + b + body[k+1] + '</section>'); k += 2; continue
    g.append(b); k += 1
body = g
TITLE = html.escape(sys.argv[4]) if len(sys.argv) > 4 else "Multi-Tenant CPU KV-Cache Sharing: 12-Minute Presentation Script (Team 11)"
css = open(sys.argv[3], encoding="utf-8").read()
doc = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>{TITLE}</title>
<style>{css}</style></head><body>
{chr(10).join(body)}
</body></html>"""
open(out, "w", encoding="utf-8").write(doc)
print("blocks", len(body))
