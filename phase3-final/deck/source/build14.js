const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const fs = require("fs");
const path = require("path");
// Optional theme step: point APPLY_THEME_JS (or SKILL, a folder with scripts/apply_theme.js) at a helper that writes
// THEME's colours into the deck theme. Without it the deck still builds, with the default theme colour slots.
const THEME_JS = process.env.APPLY_THEME_JS || (process.env.SKILL ? process.env.SKILL + "/scripts/apply_theme.js" : null);
const { applyTheme } = THEME_JS ? require(THEME_JS) : { applyTheme: async () => console.log("note: theme step skipped (set APPLY_THEME_JS)") };
const CONTENT = require("./content14practice.js");   // 14-minute practice notes
const OUT = process.argv[2];

// ---------- theme & palette (validated with dataviz validate_palette.js) ----------
const THEME = {
  name: "Team11 Cache Study", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1: "1B2A41", lt1: "FFFFFF", dk2: "3B4A5E", lt2: "EEF2F7",
    accent1: "00897B", accent2: "C46A12", accent3: "4B4FC4", accent4: "8E44AD",
    accent5: "3F8FDA", accent6: "8C96A3", hlink: "4B4FC4", folHlink: "8E44AD" },
};
const HEX = { navy: "1B2A41", ink: "1B2A41", sub: "3B4A5E", muted: "5B6777", line: "D5DCE6",
  tint: "EEF2F7", tintTeal: "E3F3F1", tintOrange: "FBEEE2", tintIndigo: "E9EAFA", tintPurple: "F3E9F7",
  equal: "00897B", shared: "C46A12", v3: "4B4FC4", admit2: "8E44AD", s3: "3F8FDA", fixed: "8C96A3",
  reused: "8C96A3", tealLight: "7FD6CC", white: "FFFFFF" };
const W = 13.333, H = 7.5, MX = 0.6;
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm";
pres.author = "CSE 598 Team 11";
pres.subject = "Measurement study of equal quotas, adaptive quotas, a shared pool and scan-resistant policies for a multi-tenant CPU KV cache (vLLM + LMCache on ASU Sol)";
pres.company = "CSE 598 Team 11";
const C = pres.SchemeColor;

// ---------- layouts ----------
pres.defineSlideMaster({ title: "TITLE_DARK", background: { color: HEX.navy }, objects: [] });
pres.defineSlideMaster({
  title: "CONTENT", background: { color: HEX.white },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: MX, y: 0.35, w: 9.4, h: 0.8,
        fontFace: "Cambria", fontSize: 32, bold: true, color: HEX.navy, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "CSE 598 · Team 11 · Multi-tenant CPU KV-cache sharing",
        options: { x: MX, y: 7.0, w: 8, h: 0.3, fontFace: "Calibri", fontSize: 10, color: HEX.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.55, h: 0.3, fontFace: "Calibri", fontSize: 10, color: HEX.muted, align: "right" },
});
pres.defineSlideMaster({
  title: "CONTENT_WIDE", background: { color: HEX.white },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: MX, y: 0.35, w: 12.13, h: 0.8,
        fontFace: "Cambria", fontSize: 32, bold: true, color: HEX.navy, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "CSE 598 · Team 11 · Multi-tenant CPU KV-cache sharing",
        options: { x: MX, y: 7.0, w: 8, h: 0.3, fontFace: "Calibri", fontSize: 10, color: HEX.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.55, h: 0.3, fontFace: "Calibri", fontSize: 10, color: HEX.muted, align: "right" },
});
pres.defineSlideMaster({
  title: "APPENDIX", background: { color: HEX.white },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { text: { text: "APPENDIX", options: { x: MX, y: 0.22, w: 3, h: 0.28, fontFace: "Calibri", fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2, margin: 0 } } },
    { placeholder: { options: { name: "title", type: "title", x: MX, y: 0.5, w: 12.1, h: 0.7,
        fontFace: "Cambria", fontSize: 28, bold: true, color: HEX.navy, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "CSE 598 · Team 11 · Multi-tenant CPU KV-cache sharing",
        options: { x: MX, y: 7.0, w: 8, h: 0.3, fontFace: "Calibri", fontSize: 10, color: HEX.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.55, h: 0.3, fontFace: "Calibri", fontSize: 10, color: HEX.muted, align: "right" },
});

// ---------- helpers ----------
async function icon(Comp, color, px = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: px }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}
function notesFor(n) {
  const c = CONTENT.find(x => x.n === n);
  return "Speaker: " + c.who + "\n\n" + c.say + "\n\nEvidence: " + c.ev;
}
function T(slide, text, o) { slide.addText(text, Object.assign({ isTextBox: true, fontFace: "Calibri", fontSize: 15, color: HEX.ink, margin: 0, valign: "top" }, o)); }
function subtitle(slide, text, y = 1.18) { T(slide, text, { x: MX, y, w: 12.1, h: 0.45, fontSize: 17, color: HEX.sub, italic: true, objectName: "Takeaway" }); }
function badge(slide, kind, label) {
  const live = kind === "live";
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.7, y: 0.4, w: 3.03, h: 0.7, rectRadius: 0.12,
    fill: { color: live ? HEX.navy : HEX.white }, line: { color: HEX.navy, width: 1.25, dashType: live ? "solid" : "dash" }, objectName: "Evidence badge" });
  const lines = label.split("\n");
  slide.addText(lines.map((t, k) => ({ text: t, options: { breakLine: k < lines.length - 1 } })), { isTextBox: true, x: 9.7, y: 0.4, w: 3.03, h: 0.7, align: "center", valign: "middle", margin: 0,
    fontFace: "Calibri", fontSize: 11.5, bold: true, color: live ? HEX.white : HEX.navy, objectName: "Evidence badge text" });
}
function card(slide, x, y, w, h, fill, name) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: fill }, line: { color: fill }, objectName: name || "Card" });
}
function source(slide, text) { T(slide, text, { x: MX, y: 6.58, w: 12.1, h: 0.36, fontSize: 11, color: HEX.muted, objectName: "Source" }); }
const AX = { catAxisLabelColor: HEX.sub, valAxisLabelColor: HEX.sub, catAxisLabelFontFace: "Calibri", valAxisLabelFontFace: "Calibri",
  catAxisLabelFontSize: 12, valAxisLabelFontSize: 11, valGridLine: { color: "E3E8EF", size: 0.75 }, catGridLine: { style: "none" },
  catAxisLineShow: true, valAxisLineShow: false, titleFontFace: "Calibri", titleFontSize: 13, titleColor: HEX.navy, showTitle: true,
  legendFontFace: "Calibri", legendFontSize: 12, legendColor: HEX.sub, dataLabelFontFace: "Calibri", dataLabelFontSize: 11, dataLabelColor: HEX.ink };
function chart(slide, data, o) {
  slide.addChart(pres.charts.BAR, data, Object.assign({}, AX, { barDir: "col", barGrouping: "clustered", barGapWidthPct: 60, barOverlapPct: -8,
    showLegend: true, legendPos: "t", showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0" }, o));
}
function table(slide, rows, o) {
  const hdr = rows[0].map(t => ({ text: t, options: { bold: true, color: HEX.white, fill: { color: HEX.navy }, fontSize: o.hfs || 12 } }));
  const body = rows.slice(1).map((r, i) => r.map(t => (typeof t === "object" ? t : { text: String(t),
    options: { fill: { color: i % 2 ? "F6F8FB" : HEX.white } } })));
  slide.addTable([hdr].concat(body), Object.assign({ fontFace: "Calibri", fontSize: 12, color: HEX.ink, border: { type: "solid", pt: 0.5, color: HEX.line },
    valign: "middle", margin: [0.04, 0.08, 0.04, 0.08] }, o));
}
function arrow(slide, x1, y1, x2, y2, color = HEX.sub, name = "Arrow") {
  slide.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001,
    flipH: x2 < x1, flipV: y2 < y1, line: { color, width: 1.75, endArrowType: "triangle" }, objectName: name });
}
function box(slide, x, y, w, h, text, ours, o = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08,
    fill: { color: ours ? HEX.equal : HEX.white }, line: { color: ours ? HEX.equal : HEX.reused, width: 1.5 }, objectName: (ours ? "Ours: " : "Reused: ") + text.split("\n")[0] });
  slide.addText(text, { isTextBox: true, x: x + 0.08, y, w: w - 0.16, h, align: "center", valign: "middle", margin: 0, fontFace: "Calibri",
    fontSize: o.fs || 14, color: ours ? HEX.white : HEX.ink, bold: !!o.bold, objectName: "Label" });
}

(async () => {
  const I = {
    users: await icon(fa.FaUsers, HEX.white), balance: await icon(fa.FaBalanceScale, HEX.white), sync: await icon(fa.FaSyncAlt, HEX.white),
    filter: await icon(fa.FaFilter, HEX.white), file: await icon(fa.FaFileAlt, HEX.white), bolt: await icon(fa.FaBolt, HEX.white),
    bulb: await icon(fa.FaLightbulb, HEX.white), flask: await icon(fa.FaFlask, HEX.white), chart: await icon(fa.FaChartBar, HEX.white),
    microchip: await icon(fa.FaMicrochip, HEX.white), memory: await icon(fa.FaMemory, HEX.white), stream: await icon(fa.FaStream, HEX.white),
    warn: await icon(fa.FaExclamationTriangle, HEX.white), check: await icon(fa.FaCheck, HEX.white),
  };
  function circleIcon(slide, x, y, d, img, fill, name) {
    slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill }, objectName: name || "Icon circle" });
    slide.addImage({ data: img, x: x + d * 0.24, y: y + d * 0.24, w: d * 0.52, h: d * 0.52, altText: name || "icon" });
  }
  const add = (master, n, title) => { const s = pres.addSlide({ masterName: master, sectionTitle: n <= 13 ? (n <= 4 ? "Motivation" : n <= 7 ? "Design and method" : n <= 12 ? "Results" : "Conclusion") : "Appendix" });
    if (title) s.addText(title, { placeholder: "title" }); s.addNotes(notesFor(n)); return s; };
  function pill(slide, x, y, w, kind, label) {
    const live = kind === "live";
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.36, rectRadius: 0.1, fill: { color: live ? HEX.navy : HEX.white }, line: { color: HEX.navy, width: 1, dashType: live ? "solid" : "dash" }, objectName: "Evidence pill" });
    slide.addText(label, { isTextBox: true, x, y, w, h: 0.36, align: "center", valign: "middle", margin: 0, fontFace: "Calibri", fontSize: 11, bold: true, color: live ? HEX.white : HEX.navy });
  }

  // ===== 1 Title =====
  pres.addSection({ title: "Motivation" });
  { const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Motivation" }); s.addNotes(notesFor(1));
    T(s, "CSE 598 · TEAM 11", { x: 0.9, y: 0.8, w: 8, h: 0.4, fontSize: 14, bold: true, color: HEX.tealLight, charSpacing: 3 });
    s.addText("Multi-Tenant CPU KV-Cache Sharing", { isTextBox: true, x: 0.9, y: 1.4, w: 11.5, h: 1.0, fontFace: "Cambria", fontSize: 44, bold: true, color: HEX.white, margin: 0 });
    s.addText("Quotas, Admission and Tenant Harm", { isTextBox: true, x: 0.9, y: 2.4, w: 11.5, h: 0.8, fontFace: "Cambria", fontSize: 32, color: HEX.tealLight, margin: 0 });
    T(s, [{ text: "Main question: ", options: { bold: true, color: HEX.white } },
          { text: "When several applications share an AI server, one application can fill the cache and slow down others. We study how to share that limited cache space." }],
      { x: 0.9, y: 3.45, w: 9.3, h: 1.1, fontSize: 18, color: "C9D3E0" });
    T(s, [{ text: "Venkata Pradeep Reddy Venuthurla", options: { breakLine: true } }, { text: "Akshith Reddy Ganta", options: { breakLine: true } }, { text: "Jauwaad Shams" }],
      { x: 0.9, y: 4.85, w: 6, h: 1.2, fontSize: 18, color: HEX.white, paraSpaceAfter: 4 });
    T(s, "Live runs on ASU Sol · Qwen2.5-32B · vLLM + LMCache · 128 GiB CPU cache", { x: 0.9, y: 6.5, w: 11, h: 0.4, fontSize: 13, color: "9FB0C6" });
    circleIcon(s, 10.7, 4.7, 1.4, I.memory, HEX.equal, "Cache icon");
  }

  // ===== 2 Background =====
  { const s = add("CONTENT", 2, "Background: reusable work and who keeps it");
    subtitle(s, "Saving a prompt's opening work speeds up the next request, but the cache is shared and limited.");
    T(s, "Example: a support bot for one product manual (one tenant)", { x: MX, y: 1.8, w: 6.3, h: 0.35, fontSize: 14, bold: true });
    [["Request 1", "Question 1", "not cached: compute everything (prefill), save the prefix KV"], ["Request 2", "Question 2", "cached: load saved KV, compute only the question"]].forEach((r, i) => { const y = 2.25 + i * 1.0;
      T(s, r[0], { x: MX, y: y + 0.1, w: 1.0, h: 0.3, fontSize: 13, bold: true, color: HEX.sub });
      s.addShape(pres.shapes.RECTANGLE, { x: 1.6, y, w: 3.2, h: 0.5, fill: { color: HEX.tintTeal }, line: { color: HEX.equal, width: 1 }, objectName: "Prefix block" });
      T(s, "Manual: 4,096-token prefix", { x: 1.6, y, w: 3.2, h: 0.5, fontSize: 13, align: "center", valign: "middle" });
      s.addShape(pres.shapes.RECTANGLE, { x: 4.83, y, w: 1.2, h: 0.5, fill: { color: HEX.tint }, line: { color: HEX.reused, width: 1 }, objectName: "Question block" });
      T(s, r[1], { x: 4.83, y, w: 1.2, h: 0.5, fontSize: 12, align: "center", valign: "middle" });
      T(s, r[2], { x: 1.6, y: y + 0.53, w: 5.3, h: 0.32, fontSize: 12, color: HEX.sub, italic: true }); });
    card(s, MX, 4.3, 3.05, 1.15, HEX.tintTeal, "Stat hit");
    T(s, "0.18 s", { x: MX + 0.18, y: 4.33, w: 2.8, h: 0.62, fontFace: "Cambria", fontSize: 32, bold: true, color: HEX.equal });
    T(s, "median TTFT, cache hits", { x: MX + 0.18, y: 4.95, w: 2.8, h: 0.35, fontSize: 13 });
    card(s, 3.85, 4.3, 3.05, 1.15, HEX.tintOrange, "Stat miss");
    T(s, "1.77 s", { x: 4.03, y: 4.33, w: 2.8, h: 0.62, fontFace: "Cambria", fontSize: 32, bold: true, color: HEX.shared });
    T(s, "median TTFT, cache misses", { x: 4.03, y: 4.95, w: 2.8, h: 0.35, fontSize: 13 });
    T(s, [{ text: "Tenant: ", options: { bold: true } }, { text: "one application or customer.  " }, { text: "Prefix: ", options: { bold: true } }, { text: "the repeated opening of its prompts.  " },
          { text: "KV cache: ", options: { bold: true } }, { text: "the model's saved work on a prefix.  " }, { text: "Hit / miss: ", options: { bold: true } }, { text: "saved work found / recomputed.  " },
          { text: "Quota: ", options: { bold: true } }, { text: "a tenant's space limit.  " }, { text: "TTFT: ", options: { bold: true } }, { text: "time to first token." }], { x: MX, y: 5.55, w: 6.3, h: 0.95, fontSize: 12.5 });
    T(s, "Existing approaches and their limits", { x: 7.25, y: 1.8, w: 5.5, h: 0.35, fontSize: 14, bold: true });
    table(s, [["Approach", "Limit for our question"],
              ["Prefix reuse in GPU memory", "GPU memory is small"],
              ["CPU KV tier: LMCache (our shared baseline)", "keeps saved KV in CPU memory; no per-tenant limits"],
              ["Fair request schedulers", "decide request order; do not divide cache space"]],
      { x: 7.25, y: 2.2, w: 5.48, colW: [2.55, 2.93], fontSize: 12.5, hfs: 12, rowH: 0.7 });
    source(s, "Waits: one 614-request run of our system (288 hits, 326 misses); two observed groups, not a controlled speed-up test.");
  }

  // ===== 3 RQs + challenges =====
  { const s = add("CONTENT", 3, "Research questions and technical challenges");
    subtitle(s, "Tenants want 256 GiB of prefixes (256 × 1 GiB); the CPU cache holds 128 GiB.");
    const rq = [["RQ1 · Sharing vs isolation", "When does one shared pool help, and when do equal quotas protect tenants better?", HEX.equal, "LIVE"],
                ["RQ2 · Adaptive quotas", "Can space limits that follow demand beat equal limits on new request sequences?", HEX.v3, "LIVE"],
                ["RQ3 · Scan-resistant policies", "How do they trade usable cache hits against data written?", HEX.admit2, "CPU SIMULATION"]];
    rq.forEach((r, i) => { const x = MX + i * 4.1;
      card(s, x, 1.8, 3.8, 1.15, HEX.tint, "RQ " + (i + 1));
      T(s, [{ text: r[0], options: { bold: true, color: r[2], breakLine: true } }, { text: r[1] }], { x: x + 0.2, y: 1.86, w: 3.4, h: 1.05, fontSize: 13 });
    });
    const ch = [["C1 · Scan pollution", "One tenant's one-time prefixes arrive fast and look like normal data.", "A shared recency (LRU) pool stores every one and evicts others' reusable prefixes.", "Per-tenant quotas confine the damage; scan-resistant policies tested in simulation."],
                ["C2 · Shifting demand vs refill cost", "Demand moves, but moving space evicts data that must be refilled.", "Following demand quickly churned: our first policy changed quotas 205 times in one run.", "V3: equal floor, slow decisions, capped steps."],
                ["C3 · Averages hide harm", "A policy can raise the mean while some tenants lose.", "Judging policies by the average alone.", "Per-tenant harm measure (> 5 percentage points below equal) and new test sequences."]];
    ch.forEach((c, i) => { const x = MX + i * 4.1;
      card(s, x, 3.15, 3.8, 3.3, HEX.white, "Challenge " + (i + 1));
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 3.15, w: 3.8, h: 3.3, rectRadius: 0.1, fill: { color: HEX.white }, line: { color: HEX.line, width: 1 }, objectName: "Challenge border" });
      T(s, c[0], { x: x + 0.2, y: 3.25, w: 3.4, h: 0.4, fontSize: 15, bold: true, color: HEX.navy });
      T(s, [{ text: "Why hard: ", options: { bold: true } }, { text: c[1], options: { breakLine: true } },
            { text: "Naive approach fails: ", options: { bold: true, color: HEX.shared } }, { text: c[2], options: { breakLine: true } },
            { text: "Our design: ", options: { bold: true, color: HEX.equal } }, { text: c[3] }],
        { x: x + 0.2, y: 3.7, w: 3.4, h: 2.65, fontSize: 13, paraSpaceAfter: 6 });
    });
  }

  // ===== 4 Traffic patterns =====
  { const s = add("CONTENT", 4, "Traffic patterns we test");
    subtitle(s, "Each tenant is one application or customer; its prefix is the repeated opening of its prompts.");
    const TEN = [["A", HEX.equal], ["B", HEX.v3], ["C", HEX.shared], ["D", HEX.fixed]];
    const pats = [["Shift", "The busiest application changes from A to B at minute 15."],
                  ["Burst", "One application gets a temporary rush of requests."],
                  ["Scan", "One application keeps sending new prefixes that are used only once."]];
    pats.forEach((p, i) => { const x = MX + i * 4.1;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.85, w: 3.8, h: 4.55, rectRadius: 0.1, fill: { color: HEX.white }, line: { color: HEX.line, width: 1 }, objectName: p[0] + " card" });
      T(s, p[0], { x: x + 0.2, y: 1.95, w: 3.4, h: 0.45, fontSize: 20, bold: true, color: HEX.navy });
      T(s, p[1], { x: x + 0.2, y: 5.35, w: 3.4, h: 0.95, fontSize: 14 }); });
    // Shift: request share per application, before and after minute 15
    const bars = (x0, hs, label) => { hs.forEach((h, k) => { const bx = x0 + k * 0.38;
        s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 4.65 - h, w: 0.3, h, fill: { color: TEN[k][1] }, line: { color: TEN[k][1] }, objectName: "Bar " + TEN[k][0] });
        T(s, TEN[k][0], { x: bx, y: 4.68, w: 0.3, h: 0.25, fontSize: 11, align: "center", color: HEX.sub }); });
      T(s, label, { x: x0 - 0.1, y: 4.95, w: 1.7, h: 0.28, fontSize: 11, color: HEX.muted, align: "center" }); };
    bars(MX + 0.3, [1.9, 0.6, 0.6, 0.6], "before minute 15");
    bars(MX + 2.0, [0.6, 1.9, 0.6, 0.6], "after minute 15");
    T(s, "requests per application", { x: MX + 0.2, y: 2.45, w: 3.4, h: 0.3, fontSize: 11, color: HEX.muted, italic: true });
    // Burst: one application's requests over time, with a short rush
    const bx0 = MX + 4.1 + 0.3; const hb = [0.35, 0.35, 0.35, 0.35, 1.55, 1.55, 0.35, 0.35];
    hb.forEach((h, k) => s.addShape(pres.shapes.RECTANGLE, { x: bx0 + k * 0.4, y: 4.65 - h, w: 0.32, h, fill: { color: k === 4 || k === 5 ? HEX.shared : HEX.reused }, line: { color: k === 4 || k === 5 ? HEX.shared : HEX.reused }, objectName: "Burst bar" }));
    T(s, "time →", { x: bx0, y: 4.7, w: 3.1, h: 0.28, fontSize: 11, color: HEX.muted, align: "center" });
    T(s, "one application's requests over time", { x: MX + 4.3, y: 2.45, w: 3.4, h: 0.3, fontSize: 11, color: HEX.muted, italic: true });
    T(s, "temporary rush", { x: bx0 + 1.15, y: 2.75, w: 1.6, h: 0.28, fontSize: 11, bold: true, color: HEX.shared });
    // Scan: reused prefixes vs one-time prefixes
    const sx0 = MX + 8.2 + 0.2;
    T(s, "prefixes sent by one application", { x: sx0, y: 2.45, w: 3.4, h: 0.3, fontSize: 11, color: HEX.muted, italic: true });
    [["Normal", ["P1", "P2", "P1", "P1", "P2"], HEX.tintTeal, HEX.equal, "reused"], ["Scan", ["N1", "N2", "N3", "N4", "N5"], HEX.tintOrange, HEX.shared, "each used once"]].forEach((row, j) => { const y = 2.95 + j * 0.95;
      T(s, row[0], { x: sx0, y, w: 3.4, h: 0.28, fontSize: 12, bold: true, color: HEX.sub });
      row[1].forEach((t, k) => { s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: sx0 + k * 0.66, y: y + 0.3, w: 0.58, h: 0.4, rectRadius: 0.05, fill: { color: row[2] }, line: { color: row[3], width: 1 }, objectName: "Prefix " + t });
        T(s, t, { x: sx0 + k * 0.66, y: y + 0.3, w: 0.58, h: 0.4, fontSize: 12, align: "center", valign: "middle" }); });
      T(s, row[4], { x: sx0, y: y + 0.72, w: 3.3, h: 0.24, fontSize: 11, color: row[3], italic: true }); });
    source(s, "In every 20-minute live latency run, the pattern starts at minute 15 (slide 7). Prefix labels are illustrative.");
  }

  // ===== 5 Architecture + implementation =====
  pres.addSection({ title: "Design and method" });
  { const s = add("CONTENT", 5, "System design and implementation");
    subtitle(s, "Tenant quotas added to an existing serving stack, plus tools to measure them.");
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.9, y: 1.8, w: 0.35, h: 0.25, rectRadius: 0.05, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "Legend ours" });
    T(s, "Ours", { x: 10.35, y: 1.77, w: 0.9, h: 0.3, fontSize: 13 });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 11.2, y: 1.8, w: 0.35, h: 0.25, rectRadius: 0.05, fill: { color: HEX.white }, line: { color: HEX.reused, width: 1.5 }, objectName: "Legend reused" });
    T(s, "Reused", { x: 11.65, y: 1.77, w: 1.1, h: 0.3, fontSize: 13 });
    T(s, "REQUEST PATH", { x: MX, y: 1.82, w: 3, h: 0.28, fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2 });
    box(s, MX, 2.15, 2.9, 0.85, "Request generator\n(repeatable, per tenant)", true, { fs: 13 });
    box(s, 4.15, 2.15, 3.4, 0.85, "vLLM engine\nQwen2.5-32B on one A100", false, { fs: 13 });
    box(s, 8.75, 2.15, 3.98, 0.85, "LMCache CPU tier\n128 GiB RAM, LRU eviction", false, { fs: 13 });
    s.addShape(pres.shapes.RECTANGLE, { x: 8.95, y: 2.95, w: 3.58, h: 0.3, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "Ours: tenant tags" });
    T(s, "+ tenant labels on cache entries (ours)", { x: 8.95, y: 2.95, w: 3.58, h: 0.3, fontSize: 12, bold: true, color: HEX.white, align: "center", valign: "middle" });
    arrow(s, 3.5, 2.58, 4.15, 2.58); arrow(s, 7.55, 2.45, 8.75, 2.45); arrow(s, 8.75, 2.75, 7.55, 2.75);
    T(s, "QUOTA PATH", { x: MX, y: 3.45, w: 3, h: 0.28, fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2 });
    box(s, MX, 3.78, 2.9, 0.85, "Request statistics\n(per tenant)", true, { fs: 13 });
    box(s, 4.15, 3.78, 3.4, 0.85, "Controller (policy)\nsets each tenant's share", true, { fs: 13 });
    box(s, 8.75, 3.78, 3.98, 0.85, "Limit enforcer\nremoves data above shares every ~0.1 s", true, { fs: 13 });
    arrow(s, 3.5, 4.2, 4.15, 4.2); arrow(s, 7.55, 4.2, 8.75, 4.2); arrow(s, 10.74, 3.78, 10.74, 3.27);
    const b = [["We built", HEX.tintTeal, "Tenant labels on cache entries, the limit enforcer, controller and policies, a repeatable request generator (with real-document prompts), tools to run tests and measure response times, a cache simulator."],
               ["We reused", HEX.tint, "vLLM, LMCache, Qwen2.5-32B-Instruct, CUDA/PyTorch, the ASU Sol cluster. Limits are soft: data still in use is removed a little later."],
               ["Current scope", HEX.tintIndigo, "Latency and tenant isolation for 4–32 tenants on a 128 GiB CPU tier. No cost model was built, so we make no cost-optimal claim."]];
    b.forEach((c, i) => { const x = MX + i * 4.1;
      card(s, x, 4.9, 3.8, 1.55, c[1], c[0]);
      T(s, [{ text: c[0], options: { bold: true, color: HEX.navy, breakLine: true } }, { text: c[2] }], { x: x + 0.18, y: 4.97, w: 3.45, h: 1.45, fontSize: 12.5 }); });
  }

  // ===== 5 Policies =====
  { const s = add("CONTENT_WIDE", 6, "Cache policies: what they do and how they differ");
    subtitle(s, "Three ways to divide the cache live, plus two scan-resistant policies in CPU simulation.");
    T(s, "Our adaptive quota policy (V3): how it works", { x: MX, y: 1.8, w: 8, h: 0.35, fontSize: 14, bold: true, color: HEX.v3 });
    const steps = [["1 · Measure", "how often each tenant's prefixes come back (where extra space helps)"], ["2 · Average", "running average: 0.3 × new + 0.7 × previous"],
                   ["3 · Divide", "half split equally (the floor); other half by demand plus a small equal share (appendix 18)"], ["4 · Act slowly", "change only after 30 s and 20 requests; skip moves under 5%; move at most 10%"]];
    steps.forEach((st, k) => { const x = MX + k * 3.08;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.2, w: 2.8, h: 1.2, rectRadius: 0.08, fill: { color: HEX.tintIndigo }, line: { color: HEX.v3, width: 1 }, objectName: "V3 step " + (k + 1) });
      T(s, [{ text: st[0], options: { bold: true, color: HEX.v3, breakLine: true } }, { text: st[1] }], { x: x + 0.12, y: 2.25, w: 2.56, h: 1.1, fontSize: 12.5 });
      if (k > 0) arrow(s, x - 0.27, 2.8, x, 2.8, HEX.v3); });
    const p = [[HEX.equal, HEX.tintTeal, "Equal quotas (baseline)", "Fixed 1/N share per tenant. Every tenant keeps its space; cannot follow demand."],
               [HEX.shared, HEX.tintOrange, "Shared pool (comparison)", "No per-tenant limit; removes the least recently used data (LRU). Follows demand at once, but no tenant keeps reserved space."],
               [HEX.v3, HEX.tintIndigo, "Why V3 should help", "It follows real reuse, every tenant keeps its floor of space, and small, slow steps avoid moving space too often (churn)."]];
    p.forEach((r, i) => { const x = MX + i * 4.1;
      card(s, x, 3.65, 3.8, 1.6, r[1], r[2]);
      T(s, [{ text: r[2], options: { bold: true, color: r[0], breakLine: true } }, { text: r[3] }], { x: x + 0.2, y: 3.72, w: 3.4, h: 1.48, fontSize: 13 }); });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MX, y: 5.45, w: 12.13, h: 1.0, rectRadius: 0.1, fill: { color: HEX.white }, line: { color: HEX.navy, width: 1.25, dashType: "dash" }, objectName: "Sim-only box" });
    T(s, [{ text: "CPU simulation only (one shared pool). Admission decides whether to store data. ", options: { bold: true, color: HEX.navy } },
          { text: "Second-sighting admission (admit2)", options: { bold: true, color: HEX.admit2 } }, { text: " stores a block only on its second request within a recent-history window: that second request still misses, and a later one can hit if the block is kept. " },
          { text: "S3-FIFO", options: { bold: true, color: HEX.s3 } }, { text: " (three first-in-first-out queues): new data normally starts in a small queue, reused data moves to a main queue, and a ghost list remembers IDs of recently removed data." }],
      { x: MX + 0.25, y: 5.48, w: 11.65, h: 0.94, fontSize: 12, valign: "middle" });
  }

  // ===== 6 Setup =====
  { const s = add("CONTENT", 7, "Experimental setup");
    subtitle(s, "We report live GPU measurements and simulated cache results separately.");
    card(s, MX, 1.8, 4.05, 3.3, HEX.tint, "System card");
    T(s, "System and load", { x: MX + 0.2, y: 1.88, w: 3.7, h: 0.35, fontSize: 15, bold: true, color: HEX.navy });
    const sys = ["ASU Sol: one A100 80 GB GPU", "Qwen2.5-32B-Instruct (BF16), vLLM + LMCache", "128 GiB CPU cache; 1 prefix = 4,096 tokens = 1 GiB", "256 prefixes (2× cache); ~1 request every 2 s", "Policies tuned on one request sequence (601); tested on new ones"];
    T(s, sys.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < sys.length - 1 } })), { x: MX + 0.2, y: 2.3, w: 3.7, h: 2.7, fontSize: 13, paraSpaceAfter: 4 });
    table(s, [["Set", "Data and workload", "Size", "Metric"],
              ["Synthetic prompts (GPU)", "4,096-token prefix + 64-token random suffix; 4–32 tenants; shift, burst, scan", "225 runs (114 on new test sequences)", "on-time share"],
              ["Real documents (GPU)", "LooGLE document windows + real questions; synthetic arrivals; 4 tenants; shift, scan", "18 runs, sequences 801–803", "on-time share"],
              ["Output agreement (GPU)", "20 LooGLE prompts, 128 tokens; 5 cache states × 3 schedules", "20 prompts", "matching outputs"],
              ["Recorded traffic (simulation)", "Released Mooncake traces (12,031 and 23,608 requests); one pool; 64–256 GiB", "2 traces", "useful hits, data written"],
              ["Our traces replayed (simulation)", "Synthetic-prompt and real-document traces replayed (kept apart)", "34 runs checked", "useful reuse, data written"]],
      { x: 4.9, y: 1.8, w: 7.83, colW: [1.75, 3.4, 1.42, 1.26], fontSize: 11, hfs: 12, rowH: 0.5 });
    const sx = MX, sw = 6.5 / 20;
    T(s, "One 20-minute live latency experiment", { x: MX, y: 5.3, w: 4, h: 0.3, fontSize: 12, bold: true, color: HEX.sub });
    [[0, 10, "Fill cache", "B8C1CC", HEX.ink], [10, 15, "Before", HEX.v3, HEX.white], [15, 20, "After change", HEX.equal, HEX.white]].forEach(t => {
      s.addShape(pres.shapes.RECTANGLE, { x: sx + t[0] * sw, y: 5.62, w: (t[1] - t[0]) * sw - 0.03, h: 0.4, fill: { color: t[3] }, line: { color: t[3] }, objectName: "Timeline " + t[2] });
      T(s, t[2], { x: sx + t[0] * sw + 0.08, y: 5.62, w: (t[1] - t[0]) * sw - 0.15, h: 0.4, fontSize: 12, bold: true, color: t[4], valign: "middle" }); });
    [0, 10, 15, 20].forEach(m => T(s, m + " min", { x: sx + m * sw - 0.35, y: 6.05, w: 0.7, h: 0.28, fontSize: 11, color: HEX.muted, align: "center" }));
    T(s, [{ text: "On-time share: ", options: { bold: true } }, { text: "requests after the change (minutes 15–20) that start within 1 s (first token within 1 s).", options: { breakLine: true } },
          { text: "Harmed tenant: ", options: { bold: true } }, { text: "on-time share over minutes 10–20, combined across 3 sequences, > 5 percentage points below equal quotas." }],
      { x: 7.4, y: 5.3, w: 5.33, h: 1.15, fontSize: 12, paraSpaceAfter: 4 });
    source(s, "GPU experiments measure response times; simulations count cache hits and data written. Evidence IDs by row: E1, E3-B, E3-A, E3-C, PIV-02. Nine-run demand-shift experiment (E2): appendix 16.");
  }

  // ===== 7 RQ1 =====
  pres.addSection({ title: "Results" });
  { const s = add("CONTENT", 8, "Equal quotas protect tenants under scan");
    badge(s, "live", "LIVE GPU TEST\nSYNTHETIC PROMPTS · RQ1");
    subtitle(s, "Under scan, the shared pool lost all 12 matched tests (4 tenant counts × 3 request sequences).");
    chart(s, [{ name: "Equal", labels: ["4 tenants", "8", "16", "32"], values: [22.4, 30.4, 35.2, 36.7] },
              { name: "Shared", labels: ["4 tenants", "8", "16", "32"], values: [11.2, 19.0, 30.9, 33.1] },
              { name: "Cautious adaptive (V3)", labels: ["4 tenants", "8", "16", "32"], values: [23.7, 29.9, 35.3, 37.1] }],
      { x: MX, y: 1.8, w: 6.3, h: 4.6, chartColors: [HEX.equal, HEX.shared, HEX.v3], title: "Scan: requests starting within 1 s (%), mean of 3 sequences",
        valAxisMinVal: 0, valAxisMaxVal: 45, valAxisMajorUnit: 10, dataLabelFontSize: 10 });
    chart(s, [{ name: "Shared", labels: ["4 tenants", "8", "16", "32"], values: [3, 7, 10, 14] },
              { name: "Cautious adaptive (V3)", labels: ["4 tenants", "8", "16", "32"], values: [0, 0, 0, 0] }],
      { x: 7.15, y: 1.75, w: 5.58, h: 2.2, chartColors: [HEX.shared, HEX.v3], title: "Scan: tenants harmed (count)",
        valAxisMinVal: 0, valAxisMaxVal: 16, valAxisMajorUnit: 8, dataLabelFormatCode: "0", titleFontSize: 12, legendFontSize: 11 });
    T(s, "Shift and burst: shared minus equal (percentage points)", { x: 7.15, y: 4.0, w: 5.58, h: 0.3, fontSize: 12.5, bold: true, color: HEX.navy });
    table(s, [["Pattern", "4 tenants", "8", "16", "32"], ["Shift", "+2.9", "+4.6", "+3.4", "+2.4"], ["Burst", "+3.3", "+3.8", "+4.3", "+4.7"]],
      { x: 7.15, y: 4.32, w: 5.58, colW: [1.38, 1.2, 1.0, 1.0, 1.0], rowH: 0.3, fontSize: 12, hfs: 11.5, align: "center" });
    T(s, "Example: shift at 32 tenants, 43.4% − 41.0% = 2.4 percentage points. Shared was ahead in all 8 cells.", { x: 7.15, y: 5.3, w: 5.58, h: 0.42, fontSize: 11.5, color: HEX.sub });
    card(s, 7.15, 5.75, 5.58, 0.75, HEX.tint, "Why card");
    T(s, "How to read harm: each count compares a tenant with its own result under equal quotas (minutes 10–20, 3 sequences combined). With equal quotas, a scanning tenant can only fill its own share.",
      { x: 7.3, y: 5.78, w: 5.3, h: 0.7, fontSize: 11.5, valign: "middle" });
    source(s, "Synthetic prompts, new test sequences 602–604, 108 runs. On-time values: 3-sequence means; harm counts combine the 3 sequences. Evidence ID E1; cells: appendix 15.");
  }

  // ===== 8 RQ2 =====
  { const s = add("CONTENT", 9, "Adaptive quotas: no consistent advantage");
    badge(s, "live", "LIVE GPU TEST\nSYNTHETIC PROMPTS · RQ2");
    subtitle(s, "V3 looked better on the sequence used to tune it; on new test sequences it tracked equal quotas.");
    const lab = ["Shift 4", "8", "16", "32", "Burst 4", "8", "16", "32", "Scan 4", "8", "16", "32"];
    chart(s, [{ name: "Equal", labels: lab, values: [41.2, 40.8, 40.3, 41.0, 41.1, 40.2, 41.9, 44.1, 22.4, 30.4, 35.2, 36.7] },
              { name: "Cautious adaptive (V3)", labels: lab, values: [40.1, 40.8, 40.6, 40.6, 40.2, 40.9, 40.4, 44.6, 23.7, 29.9, 35.3, 37.1] }],
      { x: MX, y: 1.8, w: 7.9, h: 4.65, chartColors: [HEX.equal, HEX.v3], title: "Requests starting within 1 s after the change (%), mean of 3 new sequences",
        showValue: false, valAxisMinVal: 0, valAxisMaxVal: 50, valAxisMajorUnit: 10, catAxisLabelFontSize: 11, barGapWidthPct: 45 });
    card(s, 8.8, 1.8, 3.93, 2.05, HEX.tintIndigo, "Stat card");
    T(s, "13 · 12 · 11", { x: 9.0, y: 1.85, w: 3.6, h: 0.7, fontFace: "Cambria", fontSize: 34, bold: true, color: HEX.v3 });
    T(s, "wins · losses · ties vs equal in 36 matched tests (4 tenant counts × 3 patterns × 3 sequences); mean −0.08 percentage points. No consistent improvement; this does not prove the policies are identical.", { x: 9.0, y: 2.55, w: 3.6, h: 1.25, fontSize: 12.5 });
    card(s, 8.8, 4.0, 3.93, 2.45, HEX.tint, "Why card");
    const w = ["Measured: after a shift, the new busiest tenant was on time 31% vs 37% (first 100 s, 4 tenants).",
               "Measured: at 32 tenants, V3 made no quota changes.", "Our first adaptive policy moved space too often and lost (appendix 14).", "A simple model (not measured) leaves little room to gain when tenants reuse alike (appendix 18)."];
    T(s, [{ text: "What we observed", options: { bold: true, color: HEX.navy, breakLine: true } }].concat(w.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < w.length - 1 } }))),
      { x: 9.0, y: 4.08, w: 3.6, h: 2.3, fontSize: 12, paraSpaceAfter: 3 });
    source(s, "Synthetic prompts, new test sequences 602–604; bars are 3-sequence means. V3 tuned on sequence 601 (mean of shift, burst and scan: 35.4% vs 32.0% at 4 tenants). Evidence ID E1.");
  }

  // ===== 9 LooGLE =====
  { const s = add("CONTENT", 10, "Real documents: the same pattern, live");
    badge(s, "live", "LIVE GPU TEST\nREAL DOCUMENTS");
    subtitle(s, "Real document text, controlled synthetic arrivals: 18 of 18 runs valid, new sequences 801–803.");
    chart(s, [{ name: "Equal", labels: ["Scan", "Shift"], values: [22.4, 54.0] }, { name: "Shared", labels: ["Scan", "Shift"], values: [10.6, 54.6] },
              { name: "Cautious adaptive (V3)", labels: ["Scan", "Shift"], values: [23.2, 51.1] }],
      { x: MX, y: 1.8, w: 6.4, h: 4.65, chartColors: [HEX.equal, HEX.shared, HEX.v3], title: "Requests starting within 1 s after the change (%), mean of 3 sequences",
        valAxisMinVal: 0, valAxisMaxVal: 65, valAxisMajorUnit: 10, dataLabelFontSize: 13 });
    card(s, 7.3, 1.8, 5.43, 2.35, HEX.tintOrange, "Scan card");
    T(s, "Scan", { x: 7.55, y: 1.9, w: 5, h: 0.4, fontSize: 18, bold: true, color: HEX.navy });
    T(s, [{ text: "Shared: −11.8 percentage points vs equal, lost on all 3 sequences, harmed 3 of 4 tenants ", options: { bold: true } },
          { text: "(A −25.0, B −15.5, C −20.3).", options: { breakLine: true } }, { text: "V3: +0.8 percentage points (2 wins, 1 tie), harmed none." }],
      { x: 7.55, y: 2.35, w: 5.0, h: 1.7, fontSize: 15, paraSpaceAfter: 6 });
    card(s, 7.3, 4.3, 5.43, 2.15, HEX.tint, "Shift card");
    T(s, "Shift", { x: 7.55, y: 4.4, w: 5, h: 0.4, fontSize: 18, bold: true, color: HEX.navy });
    T(s, [{ text: "Small matched differences vs equal: shared +0.5, V3 −2.9 percentage points (sequences split).", options: { breakLine: true } },
          { text: "Sharing still helped tenant A (+21.6) while harming C (−5.5) and D (−7.2).", options: { breakLine: true } },
          { text: "Differences use unrounded values: bars show 54.6 vs 54.0, but the matched gap rounds to +0.5.", options: { fontSize: 12, color: HEX.muted } }],
      { x: 7.55, y: 4.8, w: 5.0, h: 1.6, fontSize: 14, paraSpaceAfter: 4 });
    source(s, "Real-document GPU experiment, 4 tenants. Only prompt text is real; tenants, arrivals and patterns stay synthetic. Reported separately. Evidence ID E3-B.");
  }

  // ===== 10 Two simulations =====
  { const s = add("CONTENT", 11, "Scan-resistant policies in two simulations");
    badge(s, "sim", "TRACE SIMULATION\nRQ3");
    subtitle(s, "Two simulations, reported separately: recorded Mooncake traffic and our own live traces.");
    card(s, MX, 1.8, 5.95, 4.65, HEX.tint, "Mooncake panel");
    T(s, "Recorded Mooncake traffic: one pool, no tenant labels", { x: MX + 0.2, y: 1.86, w: 5.6, h: 0.35, fontSize: 13.5, bold: true, color: HEX.navy });
    const lb = ["64 GiB", "128 GiB", "256 GiB"];
    chart(s, [{ name: "LRU", labels: lb, values: [4.30, 4.59, 5.64] }, { name: "Admission (admit2)", labels: lb, values: [4.60, 5.32, 7.11] }, { name: "S3-FIFO", labels: lb, values: [4.69, 5.82, 7.90] }],
      { x: MX + 0.1, y: 2.25, w: 5.75, h: 2.65, chartColors: [HEX.shared, HEX.admit2, HEX.s3], title: "Conversation trace, 3 of 6 cases: useful hit rate (%)",
        valAxisMinVal: 0, valAxisMaxVal: 10, valAxisMajorUnit: 2, dataLabelFontSize: 10, legendFontSize: 11, titleFontSize: 12 });
    card(s, MX + 0.2, 4.95, 5.55, 0.62, HEX.white, "Writes callout");
    T(s, [{ text: "Data written vs LRU: ", options: { bold: true, color: HEX.navy } }, { text: "admit2 ≈ 99% less", options: { bold: true, color: HEX.admit2 } }, { text: " · " },
          { text: "S3-FIFO 0.4–2.5% less", options: { bold: true, color: HEX.s3 } }], { x: MX + 0.35, y: 4.95, w: 5.3, h: 0.62, fontSize: 13, valign: "middle" });
    T(s, "Both beat LRU in all 6 cases; the other 3 (tool & agent trace) are in appendix 20.", { x: MX + 0.2, y: 5.67, w: 5.6, h: 0.7, fontSize: 12.5 });
    card(s, 6.78, 1.8, 5.95, 4.65, HEX.tint, "Bridge panel");
    T(s, "Our real-document live traces, replayed", { x: 6.98, y: 1.86, w: 5.6, h: 0.35, fontSize: 13.5, bold: true, color: HEX.navy });
    const lb2 = ["Real-document scan (3 traces)"];
    chart(s, [{ name: "Shared (LRU)", labels: lb2, values: [19.2] }, { name: "Equal", labels: lb2, values: [31.8] },
              { name: "Admission (admit2)", labels: lb2, values: [21.8] }, { name: "S3-FIFO", labels: lb2, values: [22.1] }],
      { x: 6.88, y: 2.25, w: 5.75, h: 2.65, chartColors: [HEX.shared, HEX.equal, HEX.admit2, HEX.s3], title: "Scan: useful reuse after the change (%)",
        valAxisMinVal: 0, valAxisMaxVal: 40, valAxisMajorUnit: 10, dataLabelFontSize: 10, legendFontSize: 11, titleFontSize: 12 });
    card(s, 6.98, 4.95, 5.55, 0.62, HEX.white, "Writes callout");
    T(s, [{ text: "Data written per run: ", options: { bold: true, color: HEX.navy } }, { text: "admit2 59 GiB", options: { bold: true, color: HEX.admit2 } }, { text: " vs " },
          { text: "shared 506 GiB", options: { bold: true, color: HEX.shared } }], { x: 7.13, y: 4.95, w: 5.3, h: 0.62, fontSize: 13, valign: "middle" });
    T(s, [{ text: "Simulator check: ", options: { bold: true } }, { text: "within 1.48 points of live on 34 shared/equal runs (LRU-style only); admit2 and S3-FIFO results are predictions not checked against live runs; gaps < ~1.5 points = ties. Synthetic-prompt replay: appendix 19." }],
      { x: 6.98, y: 5.67, w: 5.6, h: 0.75, fontSize: 11.5 });
    source(s, "Evidence IDs: left panel E3-C (Mooncake traces); right panel PIV-02 (replay of the E3-B real-document traces).");
  }

  // ===== 11 Mechanism + limitation =====
  { const s = add("CONTENT", 12, "Why admission lost here, and one limitation");
    subtitle(s, "Top: admission's first-reuse penalty against LRU (simulation). Bottom: an output limitation (live).");
    pill(s, MX, 1.8, 2.9, "sim", "TRACE SIMULATION");
    const lanes = [["Shared pool (LRU)", [["1st use", "miss · stored", HEX.tint, HEX.ink], ["2nd use", "HIT", HEX.equal, HEX.white]]],
                   ["Second-sighting admission", [["1st use", "miss · only remembered", HEX.tint, HEX.ink], ["2nd use", "MISS · now stored", HEX.shared, HEX.white], ["3rd use", "can HIT if retained", HEX.equal, HEX.white]]]];
    lanes.forEach((l, i) => { const y = 2.3 + i * 0.95;
      T(s, l[0], { x: MX, y: y + 0.15, w: 2.6, h: 0.45, fontSize: 13.5, bold: true });
      l[1].forEach((b, k) => { const x = 3.2 + k * 1.95;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 1.75, h: 0.75, rectRadius: 0.08, fill: { color: b[2] }, line: { color: b[2] === HEX.tint ? HEX.reused : b[2], width: 1 }, objectName: "Step " + b[0] });
        T(s, [{ text: b[0], options: { breakLine: true, fontSize: 11 } }, { text: b[1], options: { bold: true } }], { x: x + 0.06, y, w: 1.63, h: 0.75, fontSize: 12.5, color: b[3], align: "center", valign: "middle" });
        if (k > 0) arrow(s, x - 0.18, y + 0.37, x, y + 0.37); }); });
    card(s, 9.2, 2.3, 3.53, 1.7, HEX.tint, "Mechanism facts");
    T(s, "Measured: every hit admit2 lost vs LRU was this first-reuse miss; none came from too short a memory (prefixes stayed remembered 318–382 s, median). The gap to equal quotas is the replay result on slide 11.", { x: 9.35, y: 2.36, w: 3.25, h: 1.6, fontSize: 11.5 });
    card(s, MX, 4.15, 12.13, 0.6, HEX.tintTeal, "Story card");
    T(s, "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas.",
      { x: MX + 0.2, y: 4.15, w: 11.75, h: 0.6, fontSize: 13.5, bold: true, color: HEX.navy, valign: "middle" });
    pill(s, MX, 4.95, 3.9, "live", "LIVE GPU TEST · OUTPUT AGREEMENT");
    const pts = [[I.check, HEX.equal, "One at a time: cached outputs matched recomputation, 20 of 20 in every cache state."],
                 [I.warn, HEX.shared, "Four together: some cached outputs differed, starting where the top two word choices nearly tied; repeated cache-off runs matched 20 of 20."],
                 [I.bolt, HEX.v3, "Cause not yet known. Results describe response times, not answer correctness."]];
    pts.forEach((p, i) => { const x = MX + i * 4.1;
      circleIcon(s, x, 5.45, 0.45, p[0], p[1], "Point icon");
      T(s, p[2], { x: x + 0.55, y: 5.4, w: 3.45, h: 1.05, fontSize: 12 }); });
    source(s, "Per-run mechanism counts and all replay results: appendix 19. Full agreement table: appendix 21.");
  }

  // ===== 12 Conclusion =====
  pres.addSection({ title: "Conclusion" });
  { const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Conclusion" }); s.addNotes(notesFor(13));
    s.addText("Conclusion", { isTextBox: true, x: 0.9, y: 0.45, w: 11, h: 0.75, fontFace: "Cambria", fontSize: 38, bold: true, color: HEX.white, margin: 0 });
    const rows = [["Problem", "Tenants sharing one CPU KV cache compete for space; one-time traffic can flush other tenants' reusable data."],
                  ["Idea", "A tenant-quota layer for vLLM + LMCache: equal quotas, cautious adaptive V3, or one shared pool; scan-resistant policies in CPU simulation."],
                  ["Result", "Shared +2.4–4.7 percentage points on shift/burst, but harmed 3/4, 7/8, 10/16 and 14/32 tenants under scan; real-document scan: 22.4% vs 10.6% of requests on time (equal vs shared). V3 vs equal: 13 wins / 12 losses / 11 ties. Simulation: equal kept the most scan reuse."],
                  ["Insight", "Equal shares worked well in the conditions we tested; judge policies per tenant; less data written ≠ more reuse."]];
    rows.forEach((r, i) => { const y = 1.35 + i * 0.9;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.9, y, w: 1.45, h: 0.62, rectRadius: 0.1, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "Tag " + r[0] });
      T(s, r[0], { x: 0.9, y, w: 1.45, h: 0.62, fontSize: 16, bold: true, color: HEX.white, align: "center", valign: "middle" });
      T(s, r[1], { x: 2.55, y: y - 0.06, w: 9.9, h: 0.8, fontSize: 15, color: HEX.white, valign: "middle" }); });
    T(s, [{ text: "Phase III research: ", options: { bold: true, color: HEX.tealLight } }, { text: "why sharing hurts under scan (does one-time data push out reused data?) · V3's reaction speed and thresholds · the concurrent-output differences.", options: { breakLine: true } },
          { text: "If time permits: ", options: { bold: true, color: HEX.tealLight } }, { text: "test admission live · workloads where tenants reuse unevenly.", options: { breakLine: true } },
          { text: "Limits: ", options: { bold: true, color: "9FB0C6" } }, { text: "one model, one load level · admission only simulated · concurrent-output differences not yet explained · no answer-accuracy metric.", options: { color: "9FB0C6" } }],
      { x: 0.9, y: 5.0, w: 11.6, h: 1.55, fontSize: 13, color: "C9D3E0", paraSpaceAfter: 4 });
    T(s, "Thank you · Questions?", { x: 0.9, y: 6.6, w: 11, h: 0.55, fontFace: "Cambria", fontSize: 24, bold: true, color: HEX.tealLight });
  }

  // ================= APPENDIX =================
  pres.addSection({ title: "Appendix" });
  { const s = add("APPENDIX", 14, "Our first adaptive policy lost to churn");
    chart(s, [{ name: "Equal", labels: ["4 tenants", "8", "16"], values: [42.4, 37.6, 41.9] }, { name: "Fixed (A gets 3×)", labels: ["4 tenants", "8", "16"], values: [34.5, 38.4, 39.2] },
              { name: "First adaptive policy", labels: ["4 tenants", "8", "16"], values: [24.8, 22.4, 18.4] }],
      { x: MX, y: 1.45, w: 6.4, h: 4.9, chartColors: [HEX.equal, HEX.fixed, "A8323E"], title: "Requests starting within 1 s after the change (%), sequences 11/29/47",
        valAxisMinVal: 0, valAxisMaxVal: 50, valAxisMajorUnit: 10 });
    T(s, "Seed 11 diagnosis (equal vs first adaptive)", { x: 7.3, y: 1.5, w: 5.4, h: 0.4, fontSize: 15, bold: true });
    table(s, [["Measure", "Equal", "First adaptive"], ["Quota changes", "0", "205"], ["Data removed (GiB, full run)", "207", "351"], ["Mean data held (GiB of 128)", "127.6", "74–76"],
              ["Reuse before / after change", "40% / 49%", "27% / 29%"], ["Repeat misses", "111", "163"]],
      { x: 7.3, y: 1.95, w: 5.43, colW: [2.63, 1.3, 1.5], rowH: 0.42, fontSize: 13 });
    T(s, "Design: followed recent request volume; 20% equal floor, 80% by demand. Lost all 9 matched tests against equal. The logs point to churn (moving space too often) as the explanation; this is not causal proof.",
      { x: 7.3, y: 4.75, w: 5.43, h: 1.4, fontSize: 14 });
  }
  { const s = add("APPENDIX", 15, "Synthetic-prompt experiment: every test cell");
    const r = [["4","shift","41.2","40.1","44.1","1/2/0","1/4","1/4"],["4","scan","22.4","23.7","11.2","2/0/1","3/4","0/4"],["4","burst","41.1","40.2","44.4","0/2/1","0/4","0/4"],
      ["8","shift","40.8","40.8","45.4","2/1/0","1/8","2/8"],["8","scan","30.4","29.9","19.0","0/2/1","7/8","0/8"],["8","burst","40.2","40.9","44.0","2/1/0","1/8","2/8"],
      ["16","shift","40.3","40.6","43.7","1/0/2","2/16","0/16"],["16","scan","35.2","35.3","30.9","1/1/1","10/16","0/16"],["16","burst","41.9","40.4","46.2","1/2/0","2/16","2/16"],
      ["32","shift","41.0","40.6","43.4","0/1/2","8/32","0/32"],["32","scan","36.7","37.1","33.1","2/0/1","14/32","0/32"],["32","burst","44.1","44.6","48.8","1/0/2","6/32","0/32"]];
    table(s, [["Tenants", "Pattern", "Equal", "V3", "Shared", "V3 wins/losses/ties", "Shared harmed", "V3 harmed"]].concat(r),
      { x: MX, y: 1.4, w: 12.13, colW: [1.1, 1.2, 1.3, 1.3, 1.3, 1.6, 2.1, 2.23], rowH: 0.34, fontSize: 13, align: "center" });
    T(s, "Requests starting within 1 s after the change (%), mean of new test sequences 602–604. 225 valid runs in total: 27 original comparison, 84 tuning runs (sequence 601), 108 balanced test runs (this table), 6 extra test runs (4-tenant shift, sequences 605–606; reported separately). Evidence ID E1.",
      { x: MX, y: 6.3, w: 12.13, h: 0.6, fontSize: 12, color: HEX.muted });
  }
  { const s = add("APPENDIX", 16, "Additional demand-shift experiment (9 runs)");
    table(s, [["Sequence", "Phase", "Equal", "V3", "Shared"], ["811", "before shift", "1240", "1196", "1156"], ["823", "before shift", "1267", "1149", "793"], ["839", "before shift", "1243", "1154", "1153"],
              ["811", "after shift", "892", "1159", "1159"], ["823", "after shift", "1275", "1277", "1270"], ["839", "after shift", "1154", "1159", "1155"]],
      { x: MX, y: 1.45, w: 6.6, colW: [1.0, 1.9, 1.2, 1.2, 1.3], rowH: 0.45, fontSize: 14, align: "center" });
    T(s, "Median time to first token (ms), 4 tenants, demand shift at 15 min.", { x: MX, y: 4.7, w: 6.6, h: 0.35, fontSize: 12, color: HEX.muted, italic: true });
    T(s, [{ text: "V3 vs equal: ", options: { bold: true } }, { text: "faster before the shift on 3 of 3 sequences; slower after it on 3 of 3 (two gaps only 2–5 ms).", options: { breakLine: true } },
          { text: "Lag: ", options: { bold: true } }, { text: "the new busiest tenant's share passed the old one's 177–264 s into the 300 s after-shift window.", options: { breakLine: true } },
          { text: "Tenant D: ", options: { bold: true } }, { text: "+449 to +970 ms median wait after the shift under V3 (27–28 requests per run).", options: { breakLine: true } },
          { text: "Kept separate: ", options: { bold: true } }, { text: "different sequences and metric; reported separately from the main experiment (evidence ID E2)." }],
      { x: 7.6, y: 1.5, w: 5.13, h: 4.8, fontSize: 15, paraSpaceAfter: 10 });
  }
  { const s = add("APPENDIX", 17, "A V3 variant at 32 tenants: incomplete");
    card(s, MX, 1.5, 5.8, 4.8, HEX.tint, "v3n facts card");
    T(s, [{ text: "Observed: ", options: { bold: true } }, { text: "at 32 tenants, V3 made no quota changes in 9 of 9 test runs. Its equal prior and minimum-change rule are possible contributors. The variant adds a smaller equal amount to each tenant's demand so shares can move.", options: { breakLine: true } },
          { text: "Runs: ", options: { bold: true } }, { text: "5 of 9 planned runs completed. The pre-set analysis requires every planned run, so it returns \"invalid\" (sequence 852 lacks a valid equal run). The requirement was not met; completed runs are not thereby wrong.", options: { breakLine: true } },
          { text: "One complete sequence (851): ", options: { bold: true } }, { text: "the variant made 22 share changes (as predicted) and was 2.7 percentage points below V3 and equal after the change.", options: { breakLine: true } },
          { text: "Reading: ", options: { bold: true } }, { text: "descriptive only; no conclusion." }],
      { x: MX + 0.25, y: 1.7, w: 5.3, h: 4.45, fontSize: 15, paraSpaceAfter: 10 });
    T(s, "Replaying each valid run from its logs reproduced the logged share changes exactly (0, 22, 0, 21), so the live controller behaved as the frozen code.",
      { x: 6.9, y: 1.6, w: 5.83, h: 1.3, fontSize: 15 });
  }
  { const s = add("APPENDIX", 18, "Cautious adaptive (V3) settings");
    table(s, [["Setting", "Value"], ["When it decides", "at least 30 s since the last change and at least 20 new requests"], ["What it measures", "requests per second whose prefix that tenant sent recently"],
              ["Running average", "0.3 × new + 0.7 × previous"], ["Equal floor", "half the cache, split equally (16 GiB per tenant at 4 tenants)"], ["Equal prior", "0.05 requests/s added to every tenant's demand (pulls the split toward equal)"],
              ["Other half", "split in proportion to averaged demand plus the equal prior"], ["Minimum change", "skip a change that would move less than 5% of the cache"], ["Maximum change", "move at most 10% of the cache per decision"], ["Unit", "1 GiB (one 4,096-token prefix); 128 units"]],
      { x: MX, y: 1.4, w: 12.13, colW: [3.0, 9.13], rowH: 0.4, fontSize: 13.5 });
    card(s, MX, 5.55, 12.13, 0.95, HEX.tintIndigo, "Simple model card");
    T(s, [{ text: "Simple model (inferred, not measured): ", options: { bold: true, color: HEX.v3 } },
          { text: "if every prefix is equally likely, a tenant's hit rate ≈ space it holds ÷ its prefix pool. Equal quotas give 0.50 at 4 tenants (32 of 64 GiB); even the best fixed split reaches only ≈ 0.667. A small ceiling on any gain, not a measured latency gain." }],
      { x: MX + 0.2, y: 5.6, w: 11.75, h: 0.85, fontSize: 12.5, valign: "middle" });
  }
  { const s = add("APPENDIX", 19, "Replay of our traces: all patterns (CPU simulation)");
    subtitle(s, "Useful reuse after the change (%), mean over traces. Gaps under ~1.5 points count as ties.", 1.15);
    const panels = [["Synthetic-prompt traces", MX, [["Shift", "5", "53.5", "50.3", "49.2", "50.4", "161 vs 299"], ["Burst", "3", "53.1", "51.6", "49.9", "50.7", "170 vs 319"], ["Scan", "3", "16.9", "29.0", "13.5", "17.6", "64 vs 507"]],
                     ["11–19", "9–11", "below shared; ~15 percentage points below equal"]],
                    ["Real-document traces", 6.78, [["Shift", "3", "64.9", "64.4", "61.7", "65.0", "138 vs 252"], ["Scan", "3", "19.2", "31.8", "21.8", "22.1", "59 vs 506"]],
                     ["8–10", "8–17", "above shared on 2 of 3; ~10 percentage points below equal"]]];
    panels.forEach(([name, x, rows, m]) => {
      card(s, x, 1.75, 5.95, 4.0, HEX.tint, name + " panel");
      T(s, name, { x: x + 0.2, y: 1.83, w: 5.6, h: 0.35, fontSize: 14, bold: true, color: HEX.navy });
      table(s, [["Pattern", "n", "Shared", "Equal", "admit2", "S3-FIFO", "GiB written per run (admit2 vs shared)"]].concat(rows),
        { x: x + 0.15, y: 2.25, w: 5.65, colW: [0.8, 0.4, 0.75, 0.7, 0.75, 0.8, 1.45], rowH: 0.42, fontSize: 12, hfs: 11, align: "center" });
      T(s, "Mechanism per run under scan (admit2)", { x: x + 0.2, y: 4.15, w: 5.6, h: 0.32, fontSize: 13, bold: true });
      T(s, [{ text: "First-reuse misses caused by the rule: ", options: { bold: true } }, { text: m[0], options: { breakLine: true } },
            { text: "Hits it protected: ", options: { bold: true } }, { text: m[1], options: { breakLine: true } },
            { text: "Result: ", options: { bold: true } }, { text: m[2] }], { x: x + 0.2, y: 4.5, w: 5.6, h: 1.2, fontSize: 12.5, paraSpaceAfter: 3 });
    });
    T(s, "Simulator check: within 1.48 points of live reuse on 34 shared/equal runs (mean 0.39), LRU-style setups only; admit2 and S3-FIFO results are predictions not checked against live runs. Evidence IDs: PIV-02 (replay of E1 and E3-B traces).", { x: MX + 0.2, y: 5.85, w: 11.8, h: 0.55, fontSize: 12, color: HEX.muted });
  }
  { const s = add("APPENDIX", 20, "Recorded-traffic numbers (CPU simulation)");
    table(s, [["Trace", "Cache", "LRU hit %", "admit2 hit %", "S3-FIFO hit %", "Written per hour: LRU / admit2 / S3-FIFO"],
      ["Conversation", "64 GiB", "4.30", "4.60", "4.69", "33.0 TiB / 17 GiB / 32.9 TiB"], ["Conversation", "128 GiB", "4.59", "5.32", "5.82", "32.9 TiB / 93 GiB / 32.5 TiB"],
      ["Conversation", "256 GiB", "5.64", "7.11", "7.90", "32.6 TiB / 332 GiB / 31.8 TiB"], ["Tool & agent", "64 GiB", "34.94", "35.23", "35.29", "31.5 TiB / 21 GiB / 31.3 TiB"],
      ["Tool & agent", "128 GiB", "35.24", "35.78", "36.04", "31.3 TiB / 103 GiB / 31.0 TiB"], ["Tool & agent", "256 GiB", "36.01", "37.03", "37.63", "31.0 TiB / 345 GiB / 30.2 TiB"]],
      { x: MX, y: 1.4, w: 12.13, colW: [1.9, 1.2, 1.4, 1.6, 1.7, 4.33], rowH: 0.45, fontSize: 13, align: "center" });
    T(s, "Slide 11 charts the 3 conversation rows; the 3 tool & agent rows complete the 6 cases. Admission's memory of recently seen blocks was set to the cache's size; this left the cache partly empty at 64/128 GiB, and other memory sizes were not tested. Evidence ID E3-C. Traces: 12,031 and 23,608 requests over about 1 hour.",
      { x: MX, y: 4.8, w: 12.13, h: 0.8, fontSize: 13, color: HEX.muted });
  }
  { const s = add("APPENDIX", 21, "Output agreement details");
    table(s, [["Schedule (20 prompts, 128 tokens)", "Cache off, repeated", "Cold", "Warm", "After eviction", "Re-warmed"],
              ["One at a time", "20", "20", "20", "20", "20"], ["4 together, fixed group", "20", "20", "8", "20", "6"], ["4 together, staggered", "20", "7", "7", "7", "6"]],
      { x: MX, y: 1.4, w: 9.0, colW: [3.2, 1.5, 0.95, 0.95, 1.35, 1.05], rowH: 0.5, fontSize: 14, hfs: 12, align: "center" });
    T(s, "Prompts whose output was identical to cache-off at the same schedule (out of 20). Evidence ID E3-A.", { x: MX, y: 3.5, w: 9.0, h: 0.35, fontSize: 12, color: HEX.muted, italic: true });
    const pts = ["Running prompts together vs one at a time, both with the cache off: 10 (fixed group) and 12 (staggered) of 20 outputs differed, so grouping alone changes outputs.",
                 "Every difference from cache-off began at a near-tie token, where the top two choices scored within 0.25 (log-probability).",
                 "Warm requests were faster than cold for 20 of 20 prompts in every schedule (median TTFT ratio 0.03–0.09).",
                 "We did not record which prompts ran together, so whether cached serving stays exact under concurrency is open. Matching outputs is not the same as correct answers."];
    T(s, pts.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < pts.length - 1 } })), { x: MX, y: 4.05, w: 12.13, h: 2.6, fontSize: 14, paraSpaceAfter: 8 });
  }
  { const s = add("APPENDIX", 22, "System details and cache fill");
    table(s, [["Component", "Version / setting"], ["vLLM", "0.19.2rc1.dev212+g8cd174fa3"], ["LMCache", "0.4.4 (LRU eviction, 256-token chunks)"], ["PyTorch / CUDA", "2.11.0 / 12.9"],
              ["Model", "Qwen2.5-32B-Instruct, BF16"], ["Engine", "max 4 sequences, max length 4,352, GPU memory 0.92"], ["Prefix caching", "vLLM's own off; all hits from the CPU tier"]],
      { x: MX, y: 1.4, w: 6.3, colW: [2.0, 4.3], rowH: 0.45, fontSize: 13 });
    table(s, [["Test set", "Equal", "Shared", "V3"], ["Synthetic, 4 tenants", "8/8", "8/8", "6/8"], ["Synthetic, 4/8/16 tenants", "21/21", "21/21", "20/21"], ["Synthetic, 32 tenants", "9/9", "9/9", "9/9"], ["Real documents", "6/6", "6/6", "4/6"]],
      { x: 7.3, y: 1.4, w: 5.43, colW: [2.43, 1.0, 1.0, 1.0], rowH: 0.45, fontSize: 13, align: "center" });
    T(s, "Runs ≥ 95% full when measurement began (minute 10). Lowest V3 value 91.4%; every run in this table peaked at 100%.", { x: 7.3, y: 3.85, w: 5.43, h: 0.9, fontSize: 13, color: HEX.muted });
  }
  { const s = add("APPENDIX", 23, "Glossary");
    const g = [["Tenant", "one application or customer sharing the server"], ["Prefix", "the repeated opening of many prompts"], ["KV cache", "the model's saved work on a prefix; hit = found, miss = recomputed"],
      ["Quota", "a tenant's space limit in the cache"], ["On-time share", "% of requests after the change (min 15–20) starting within 1 s"], ["Harmed tenant", "on-time share (min 10–20, 3 sequences combined) > 5 percentage points below equal"],
      ["Shift / burst / scan", "busiest application changes (A→B) / temporary rush / new one-time prefixes"], ["Equal quotas", "1/N of the cache per tenant"], ["Shared pool", "no per-tenant limit; LRU eviction"],
      ["V3", "our cautious adaptive quota policy"], ["admit2", "store a block only on its second request in a recent-history window"], ["S3-FIFO", "three FIFO queues: new data starts small; reused data moves to a main queue"],
      ["New test sequence", "a request sequence not used for tuning"], ["Useful reuse / data written", "cached data requests actually use / data copied into the cache"]];
    table(s, [["Term", "Meaning"]].concat(g.slice(0, 7)), { x: MX, y: 1.4, w: 5.95, colW: [1.95, 4.0], rowH: 0.5, fontSize: 13 });
    table(s, [["Term", "Meaning"]].concat(g.slice(7)), { x: 6.78, y: 1.4, w: 5.95, colW: [1.95, 4.0], rowH: 0.5, fontSize: 13 });
  }
  { const s = add("APPENDIX", 24, "References");
    const refs = ["W. Kwon et al. Efficient Memory Management for LLM Serving with PagedAttention (vLLM). SOSP 2023.",
      "Y. Liu et al. LMCache: An Efficient KV Cache Layer for Enterprise-Scale LLM Inference. arXiv 2510.09665.",
      "R. Qin et al. Mooncake: A KVCache-centric Architecture for Serving LLM Chatbot. FAST 2025; traces: github.com/kvcache-ai/Mooncake (FAST25-release).",
      "J. Yang et al. FIFO Queues Are All You Need for Cache Eviction (S3-FIFO). SOSP 2023.",
      "G. Einziger, R. Friedman, B. Manes. TinyLFU: A Highly Efficient Cache Admission Policy. ACM Trans. on Storage, 2017.",
      "J. Li, M. Wang, Z. Zheng, M. Zhang. LooGLE: Can Long-Context Language Models Understand Long Contexts? ACL 2024.",
      "FairCache: Demystifying Cache-Induced Unfairness in Multi-Tenant LLM Serving. IEEE TPDS 37(11), 2026.",
      "Y. Sheng et al. Fairness in Serving Large Language Models (VTC). OSDI 2024.  ·  S. Cao et al. Locality-aware Fair Scheduling in LLM Serving (DLPM). arXiv 2501.14312.",
      "L. Zheng et al. SGLang: Efficient Execution of Structured Language Model Programs. NeurIPS 2024.",
      "B. Gao et al. CachedAttention. USENIX ATC 2024.  ·  Qwen2.5-32B-Instruct model card (Hugging Face).  ·  ASU Research Computing (Sol)."];
    T(s, refs.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < refs.length - 1 } })), { x: MX, y: 1.4, w: 12.13, h: 5.4, fontSize: 14, paraSpaceAfter: 8 });
  }


  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch(e => { console.error(e); process.exit(1); });
