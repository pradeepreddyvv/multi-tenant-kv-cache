> **Older version.** This is the earlier 25-slide deck (16 core + 9 appendix) and its script. The current decks, scripts and practice material are in the parent folder; see `../README.md`.

# Presentation: Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm

| File | What it is |
|---|---|
| `team11-cache-study.pptx` | The deck: 16 core slides plus 9 appendix slides, with native, editable charts and tables. Each slide's speaker notes name its speaker and give the spoken text and an evidence line |
| `team11-cache-study-final.pdf` | PDF of the deck, exported from Microsoft PowerPoint |
| `team11-cache-study-script.md` | The three-speaker script, about 15½ minutes, with handoffs, appendix answers, a glossary and Q&A |
| `source/` | The generator: `content.js` holds the spoken text and evidence for each slide (the single source for both the notes and the script); `build.js` builds the deck; `gen_script.js` writes the script; `check_notes.py` confirms the notes match the script |

## Speakers (proposed split by workstream)
| Presenter | Slides |
|---|---|
| Pradeep | 1–5 (opening, background, the problem, research questions, system) and 16 (conclusion) |
| Akshith | 6–9 (policies, setup, main live results) and 15 (insights and future work) |
| Jauwaad | 10–14 (real-document check, simulations, admission mechanism, concurrency limitation) |

## Evidence
- **Speaker notes:** each slide's notes cite the evidence file behind its numbers. Paths are relative to the project folder; the files themselves are in `../evidence/` and `../report/`.
- **Labels:** slides marked "LIVE GPU RUNS" show measured results; slides marked "CPU SIMULATION" show simulated ones.

## Rebuilding
- **Needs:** Node with `pptxgenjs`, `react`, `react-dom`, `react-icons` and `sharp`.
- **Theme helper (not included):** `build.js` calls one that writes the theme colors and fonts into the deck. It loads it from `$SKILL/scripts/apply_theme.js`.
- **Commands:**
  - `node build.js out.pptx` builds the deck;
  - `node gen_script.js script.md` writes the script;
  - `python check_notes.py out.pptx script.md` checks that the notes match the script (needs `python-pptx`).
