# Builds the team study guide: Markdown -> HTML -> PDF (headless Chrome), two passes so the
# contents table gets real page numbers. Standard library only.
#   python3 -I build_guide.py <out.pdf>
# Markdown subset: # headings (## ... {#id}), paragraphs, nested - / 1. lists, | tables |,
# **bold**, *italic*, `code`, [text](#id), ![alt](src) figures, raw HTML lines starting with "<",
# and callout boxes:  :::kind Title  ...  :::
import html, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MD = os.path.join(HERE, "team11-cache-study-team-guide.md")
HTML = os.path.join(HERE, "team11-cache-study-team-guide.html")
CSS = os.path.join(HERE, "guide.css")
CHROME = os.environ.get("CHROME_BIN", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")   # override with CHROME_BIN
OUT = os.path.abspath(sys.argv[1])

def inline(s):
    parts, o = s.split("`"), []
    for i, p in enumerate(parts):
        p = html.escape(p, quote=False)
        if i % 2:
            o.append("<code>" + p + "</code>"); continue
        p = re.sub(r"\[([^\]]+)\]\((#[^)]+)\)", r'<a href="\2">\1</a>', p)
        p = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", p)
        p = re.sub(r"(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])", r"<em>\1</em>", p)
        o.append(p)
    return "".join(o)

LI = re.compile(r"^(\s*)(-|\d+\.)\s+(.*)$")

def convert(lines):
    out, i, n = [], 0, len(lines)
    def nxt(j):
        while j < n and not lines[j].strip(): j += 1
        return j
    while i < n:
        ln = lines[i]
        if not ln.strip(): i += 1; continue
        if ln.startswith(":::"):
            m = re.match(r"^:::(\w+)\s*(.*)$", ln); kind, title = m.group(1), m.group(2)
            j, depth = i + 1, 1
            while j < n:
                if lines[j].strip() == ":::":
                    depth -= 1
                    if depth == 0: break
                elif re.match(r"^:::\w", lines[j]): depth += 1
                j += 1
            inner = "".join(convert(lines[i + 1:j]))
            t = f'<p class="boxtitle">{inline(title)}</p>' if title else ""
            out.append(f'<div class="box {kind}">{t}{inner}</div>'); i = j + 1; continue
        if ln.startswith("<"):
            out.append(ln); i += 1; continue
        m = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)\s*$", ln)
        if m:
            out.append(f'<figure><img src="{html.escape(m.group(2))}" alt="{html.escape(m.group(1))}"></figure>'); i += 1; continue
        m = re.match(r"^(#{1,4})\s+(.*?)(?:\s+\{#([\w-]+)\})?\s*$", ln)
        if m:
            lvl, t, hid = len(m.group(1)), m.group(2), m.group(3)
            a = f' id="{hid}"' if hid else ""
            out.append(f"<h{lvl}{a}>{inline(t)}</h{lvl}>"); i += 1; continue
        if ln.strip() == "---":
            out.append("<hr>"); i += 1; continue
        if ln.startswith("|"):
            rows = []
            while i < n and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")]); i += 1
            h = ["<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in rows[0]) + "</tr></thead><tbody>"]
            for r in rows[2:]:
                h.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            out.append("".join(h) + "</tbody></table>"); continue
        if LI.match(ln):
            stack, h = [], []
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
                while stack and stack[-1][0] > ind: h.append(f"</li></{stack.pop()[1]}>")
                if stack and stack[-1][0] == ind and stack[-1][1] != tag: h.append(f"</li></{stack.pop()[1]}>")
                if not stack or stack[-1][0] < ind: h.append(f"<{tag}>"); stack.append((ind, tag))
                else: h.append("</li>")
                h.append("<li>" + inline(txt)); i += 1
            while stack: h.append(f"</li></{stack.pop()[1]}>")
            out.append("".join(h)); continue
        p = []
        while i < n and lines[i].strip() and not LI.match(lines[i]) and not lines[i].startswith(("|", "#", "<", ":::", "![")) and lines[i].strip() != "---":
            p.append(lines[i].strip()); i += 1
        t = " ".join(p)
        cls = ' class="meta"' if re.fullmatch(r"\*[^*].*[^*]\*", t) else ""
        out.append(f"<p{cls}>{inline(t)}</p>")
    return out

def build(pages):
    md = open(MD, encoding="utf-8").read()
    md = re.sub(r"\{\{p:([\w-]+)\}\}", lambda m: str(pages.get(m.group(1), "00")), md)
    body = "\n".join(convert(md.split("\n")))
    doc = ('<!doctype html><html lang="en"><head><meta charset="utf-8">'
           '<meta name="viewport" content="width=device-width, initial-scale=1">'
           "<title>Team 11 Study Guide: Multi-Tenant CPU KV-Cache Sharing</title>"
           f"<style>{open(CSS, encoding='utf-8').read()}</style></head><body>\n{body}\n</body></html>")
    open(HTML, "w", encoding="utf-8").write(doc)
    prof = os.path.join(os.path.dirname(OUT), "chrome-prof")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    f"--user-data-dir={prof}", f"--print-to-pdf={OUT}", "file://" + HTML],
                   check=True, capture_output=True)

def locate():
    # section id -> page, found by a unique marker line the Markdown puts in each section
    md = open(MD, encoding="utf-8").read()
    marks = dict(re.findall(r"\{#([\w-]+)\}\n+\*([^*\n]+?)(?: ·|\*)", md))
    info = subprocess.run(["pdfinfo", OUT], capture_output=True, text=True).stdout
    npages = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    texts = [subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), OUT, "-"], capture_output=True, text=True).stdout
             for p in range(1, npages + 1)]
    pages = {}
    for sid, mark in marks.items():
        for p, t in enumerate(texts, 1):
            if p > 2 and mark in t.replace("\n", " "):
                pages[sid] = p; break
    return pages, npages

build({})
p1, n1 = locate()
build(p1)
p2, n2 = locate()
assert p1 == p2, ("page numbers moved between passes", p1, p2)
print("pages", n2, "sections located", len(p2))
print(" ".join(f"{k}:{v}" for k, v in p2.items()))
