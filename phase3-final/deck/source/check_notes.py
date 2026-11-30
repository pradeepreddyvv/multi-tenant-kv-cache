import re, sys
from pptx import Presentation
# Checks that each slide's speaker notes equal the script: core slides use Part 1 (spoken text)
# plus the evidence list in Part 2; appendix slides use their Part 2 entries.
p = Presentation(sys.argv[1]); md = open(sys.argv[2], encoding="utf-8").read()
part1, part2 = md.split("## Part 2 ", 1)
exp = {}
for m in re.finditer(r"^### Slide (\d+) · [^\n]*? · ([^\n]+)\n\n(.*?)(?=\n### |\n---)", part1, flags=re.M | re.S):
    exp[int(m.group(1))] = ["Speaker: " + m.group(2).strip(), m.group(3).strip()]
evsec = part2.split("### Evidence for each core slide", 1)[1].split("\n### ", 1)[0]
for m in re.finditer(r"^- \*\*Slide (\d+):\*\* (.*)$", evsec, flags=re.M):
    if int(m.group(1)) in exp and len(exp[int(m.group(1))]) == 2: exp[int(m.group(1))].append("Evidence: " + m.group(2).strip())
for m in re.finditer(r"^#### Slide (\d+): .*?\n\n(.*?)(?=\n#### |\n### )", part2, flags=re.M | re.S):
    exp[int(m.group(1))] = [m.group(2).strip()]
bad = 0
for i, s in enumerate(p.slides, 1):
    notes = s.notes_slide.notes_text_frame.text.strip()
    want = "\n\n".join(exp.get(i, []))
    if notes != want: bad += 1; print("MISMATCH slide", i, repr(notes[:70]), repr(want[:70]))
print("slides", len(p.slides), "script sections", len(exp), "mismatches", bad)
cues = re.findall(r"(?im)^(?:Evidence:|Speaker:|\*\*Pacing|.*words, ~|.*pause)", part1)
print("non-spoken lines in Part 1:", len(cues))
