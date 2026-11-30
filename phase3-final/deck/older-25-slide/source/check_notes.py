import re, sys
from pptx import Presentation
p = Presentation(sys.argv[1]); md = open(sys.argv[2]).read()
secs = re.split(r"^### Slide (\d+): .*$", md, flags=re.M)
blocks = {int(secs[i]): secs[i+1].split("\n---")[0].strip() for i in range(1, len(secs), 2)}
bad = 0
for i, s in enumerate(p.slides, 1):
    notes = s.notes_slide.notes_text_frame.text.strip()
    b = blocks.get(i, "")
    if notes != b: bad += 1; print("MISMATCH slide", i, repr(notes[:60]), repr(b[:60]))
print("slides", len(p.slides), "script sections", len(blocks), "mismatches", bad)
