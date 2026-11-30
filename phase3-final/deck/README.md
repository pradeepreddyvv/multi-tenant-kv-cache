# Presentation: decks, scripts and practice material

All files describe the same study and the same 13 core slides plus 11 appendix slides (24 in total). Charts and tables in the PPTX files are native and editable. Each speaker note holds the speaker, the spoken text and an evidence line.

## Which file to use
| Purpose | Files |
|---|---|
| **Course talk (12-minute talk + 3-minute Q&A)** | `team11-cache-study-12min.pptx`, its PowerPoint PDF `team11-cache-study-12min.pdf`, and the script `team11-cache-study-12min-script.md` / `.pdf` (938 spoken words). Notes match the script on all 24 slides |
| **Rehearsal, about 14 minutes** | `practice/team11-cache-study-14min-practice.pptx`, its PDF `practice/team11-cache-study-14min-practice.pdf`, and the script `practice/team11-cache-study-14min-practice-script.md` / `.pdf` (1,510 spoken words). Notes match this script on all 24 slides |
| Rehearsal, about 13 minutes | `practice/team11-cache-study-13min-practice-script.md` / `.pdf` (1,252 spoken words; uses the 12-minute deck, whose notes hold the 12-minute text) |
| Team study guide | `team-guide/team11-cache-study-team-guide.pdf` (52 pages). **Older:** it follows the earlier 12-core / 23-slide deck, so slide numbers, slide images and some wording differ from the current decks. Source in `team-guide/source/` |
| Earlier 25-slide deck | `older-25-slide/` (16 core + 9 appendix), kept for reference |

## Script layout
- **Part 1** is only the words to say, under one heading per slide (speaker in the heading).
- **Part 2** is the presenter reference: timing plan, handoffs, running-late rules, short conclusion, pointing cues, pronunciation, the evidence line for each slide, appendix notes, glossary and Q&A.
- Evidence lines give paths in the team's private project tree (`.local-work/...`). The curated copies of that evidence are in `../evidence/`, `../report/` and `../records/` (see `../README.md` for the map).

## Differences between the 12- and 14-minute decks
The 14-minute practice deck changes only slides 8, 9, 12, 13 and 21:
- **Phase III only at the end:** slides 8 and 9 show measured observations instead of "to investigate" boxes, and slide 12 says the cause is not yet known.
- **Slide 13:** lists only research follow-ups (why sharing hurts under scan, V3's reaction speed and thresholds, the concurrent-output differences; if time permits, live admission and uneven reuse). No report or submission items.

No result differs between the two decks.

## Timing
- **Estimates, not guarantees.** The 14-minute plan assumes about 108 spoken words per minute, pauses included. That figure was estimated from a timed practice run of the previous 1,255-word version (698.82 s, from an automatic transcript, so approximate).
- **Numbers are read aloud:** spoken counts expand numerals, so 22.4% counts as 4 words.
- **The course slot is 12 minutes:** use the 12-minute files for the actual talk.

## Rebuilding (`source/`)
| File | Role |
|---|---|
| `content12min.js` | Speaker-note and spoken text for the 12-minute deck (reads `content.js` for shared evidence lines) |
| `build12.js` | Builds the 12-minute deck |
| `gen_script12.js` | Writes the 12-minute script |
| `content13practice.js`, `gen_script13.js` | Text and script writer for the 13-minute practice script |
| `content14practice.js` | Speaker-note and spoken text for the 14-minute practice deck |
| `build14.js`, `gen_script14.js` | Build the 14-minute practice deck and write its script |
| `check_notes.py` | Checks that a deck's notes match a script: `python check_notes.py <deck.pptx> <script.md>` |
| `md2html.py`, `print*.css` | Turn a script into HTML for printing to PDF |

**Commands:**
```sh
cd source
npm install                         # pptxgenjs, react, react-dom, react-icons, sharp (see package.json)
node gen_script12.js out/team11-cache-study-12min-script.md
node build12.js out/team11-cache-study-12min.pptx      # optional theme step: APPLY_THEME_JS=/path/to/apply_theme.js
python check_notes.py out/team11-cache-study-12min.pptx out/team11-cache-study-12min-script.md
python md2html.py out/team11-cache-study-12min-script.md out/script.html print.css "<PDF title>"
"<chrome>" --headless=new --no-pdf-header-footer --print-to-pdf=out/script.pdf file://$PWD/out/script.html
```

**Notes:**
- `gen_script12.js`, `gen_script13.js` and `gen_script14.js` reproduce the published scripts byte for byte.
- The published decks were built with the theme step applied, then exported to PDF from Microsoft PowerPoint (Keynote does not render the native charts).
- A rebuilt deck matches visually but not byte for byte, because the builders write timestamps.
- `SHA256SUMS` lists checksums of the published files in this folder.
