const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const fs = require("fs");
const path = require("path");
const { applyTheme } = require(process.env.SKILL + "/scripts/apply_theme.js");
const CONTENT = require("./content.js");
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
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 10.25, y: 0.48, w: 2.48, h: 0.5, rectRadius: 0.12,
    fill: { color: live ? HEX.navy : HEX.white }, line: { color: HEX.navy, width: 1.25, dashType: live ? "solid" : "dash" }, objectName: "Evidence badge" });
  slide.addText(label, { isTextBox: true, x: 10.25, y: 0.48, w: 2.48, h: 0.5, align: "center", valign: "middle", margin: 0,
    fontFace: "Calibri", fontSize: 12, bold: true, color: live ? HEX.white : HEX.navy, objectName: "Evidence badge text" });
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
  const add = (master, n, title) => { const s = pres.addSlide({ masterName: master, sectionTitle: n <= 16 ? (n <= 4 ? "Background" : n <= 7 ? "Method" : n <= 14 ? "Results" : "Wrap-up") : "Appendix" });
    if (title) s.addText(title, { placeholder: "title" }); s.addNotes(notesFor(n)); return s; };
  pres.addSection({ title: "Background" });

  // ===== 1 Title =====
  { const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Background" }); s.addNotes(notesFor(1));
    T(s, "CSE 598 · TEAM 11", { x: 0.9, y: 0.9, w: 8, h: 0.4, fontSize: 14, bold: true, color: HEX.tealLight, charSpacing: 3 });
    s.addText("Multi-Tenant CPU KV-Cache Sharing", { isTextBox: true, x: 0.9, y: 1.55, w: 11.5, h: 1.0, fontFace: "Cambria", fontSize: 44, bold: true, color: HEX.white, margin: 0 });
    s.addText("Quotas, Admission and Tenant Harm", { isTextBox: true, x: 0.9, y: 2.55, w: 11.5, h: 0.8, fontFace: "Cambria", fontSize: 32, color: HEX.tealLight, margin: 0 });
    T(s, "How should many applications share one model server's CPU cache?", { x: 0.9, y: 3.65, w: 11, h: 0.5, fontSize: 20, color: "C9D3E0", italic: true });
    T(s, [{ text: "Venkata Pradeep Reddy Venuthurla", options: { breakLine: true } }, { text: "Akshith Reddy Ganta", options: { breakLine: true } }, { text: "Jauwaad Shams" }],
      { x: 0.9, y: 4.75, w: 6, h: 1.2, fontSize: 18, color: HEX.white, paraSpaceAfter: 4 });
    T(s, "Live runs on ASU Sol · Qwen2.5-32B · vLLM + LMCache · 128 GiB CPU cache", { x: 0.9, y: 6.5, w: 11, h: 0.4, fontSize: 13, color: "9FB0C6" });
    circleIcon(s, 10.6, 4.6, 1.5, I.memory, HEX.equal, "Cache icon");
  }

  // ===== 2 Background =====
  { const s = add("CONTENT", 2, "Background: reusing work across requests");
    subtitle(s, "If the model has already processed a prompt's opening text, it can reuse that work.");
    T(s, "Example: a support bot answering questions about one product manual (one tenant)", { x: MX, y: 1.85, w: 7.4, h: 0.4, fontSize: 15, bold: true });
    const rows = [["Request 1", "Question 1", "Prefix not in cache: compute everything (prefill), then save its KV"],
                  ["Request 2", "Question 2", "Prefix found: load saved KV, compute only the question"]];
    rows.forEach((r, i) => { const y = 2.4 + i * 1.25;
      T(s, r[0], { x: MX, y: y + 0.12, w: 1.1, h: 0.35, fontSize: 14, bold: true, color: HEX.sub });
      s.addShape(pres.shapes.RECTANGLE, { x: 1.75, y, w: 3.6, h: 0.6, fill: { color: HEX.tintTeal }, line: { color: HEX.equal, width: 1 }, objectName: "Prefix block" });
      T(s, "Product manual: 4,096-token prefix", { x: 1.8, y, w: 3.5, h: 0.6, fontSize: 13, align: "center", valign: "middle" });
      s.addShape(pres.shapes.RECTANGLE, { x: 5.38, y, w: 1.25, h: 0.6, fill: { color: HEX.tint }, line: { color: HEX.reused, width: 1 }, objectName: "Question block" });
      T(s, r[1], { x: 5.38, y, w: 1.25, h: 0.6, fontSize: 13, align: "center", valign: "middle" });
      T(s, r[2], { x: 1.75, y: y + 0.66, w: 5.9, h: 0.4, fontSize: 13, color: HEX.sub, italic: true });
    });
    // stats
    card(s, MX, 5.05, 3.45, 1.35, HEX.tintTeal, "Stat card hit");
    T(s, "0.18 s", { x: MX + 0.2, y: 5.1, w: 3.1, h: 0.75, fontFace: "Cambria", fontSize: 40, bold: true, color: HEX.equal });
    T(s, "median wait, prefix found", { x: MX + 0.2, y: 5.85, w: 3.1, h: 0.4, fontSize: 14 });
    card(s, 4.25, 5.05, 3.45, 1.35, HEX.tintOrange, "Stat card miss");
    T(s, "1.77 s", { x: 4.45, y: 5.1, w: 3.1, h: 0.75, fontFace: "Cambria", fontSize: 40, bold: true, color: HEX.shared });
    T(s, "median wait, prefix missing", { x: 4.45, y: 5.85, w: 3.1, h: 0.4, fontSize: 14 });
    // glossary
    card(s, 8.15, 1.85, 4.58, 4.55, HEX.tint, "Definitions card");
    const defs = [["Tenant", "one application or customer sharing the server"], ["Prefix", "the shared opening of many prompts (here, the manual)"],
      ["KV cache", "the model's saved intermediate results (keys and values) for a prefix"], ["Cache hit", "the prefix's KV is found, so prefill is skipped"],
      ["TTFT", "time to first token: how long until the answer starts"]];
    T(s, defs.flatMap((d, i) => [{ text: d[0] + ": ", options: { bold: true, color: HEX.navy } }, { text: d[1], options: { breakLine: i < defs.length - 1 } }]),
      { x: 8.4, y: 2.05, w: 4.1, h: 4.2, fontSize: 15, paraSpaceAfter: 10 });
    source(s, "Waits: one 614-request run of our system (288 hits, 326 misses). Two observed groups, not a controlled speed-up test.");
  }

  // ===== 3 Limited cache & scan =====
  { const s = add("CONTENT", 3, "The cache is too small for everyone");
    subtitle(s, "Saved KV lives in CPU memory, but tenants want to keep twice as much as fits.");
    T(s, "What tenants would like to keep", { x: MX, y: 1.9, w: 5, h: 0.35, fontSize: 14, bold: true });
    s.addShape(pres.shapes.RECTANGLE, { x: MX, y: 2.3, w: 11.2, h: 0.5, fill: { color: HEX.tint }, line: { color: HEX.reused, width: 1 }, objectName: "Working set bar" });
    T(s, "256 GiB  (256 prefixes × 1 GiB of KV each)", { x: MX + 0.15, y: 2.3, w: 8, h: 0.5, fontSize: 14, valign: "middle" });
    T(s, "CPU cache", { x: MX, y: 2.95, w: 5, h: 0.35, fontSize: 14, bold: true });
    s.addShape(pres.shapes.RECTANGLE, { x: MX, y: 3.35, w: 5.6, h: 0.5, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "Cache bar" });
    T(s, "128 GiB", { x: MX + 0.15, y: 3.35, w: 3, h: 0.5, fontSize: 14, bold: true, color: HEX.white, valign: "middle" });
    T(s, "So something must be evicted, and tenants compete for space.", { x: 6.45, y: 3.35, w: 5.4, h: 0.5, fontSize: 14, color: HEX.sub, italic: true, valign: "middle" });
    // scan illustration
    T(s, "Scan traffic: tenant D sends prefixes that are used only once (e.g., a new document each time)", { x: MX, y: 4.15, w: 12.1, h: 0.4, fontSize: 15, bold: true });
    const panels = [["One shared pool (keeps the most recent data)", ["A","D","D","B","D","D","C","D","D","D","A","D","D","D","D","D"], "One-time D data pushes out A, B and C's reusable prefixes"],
                    ["Equal quotas (a quarter each)", ["A","A","A","A","B","B","B","B","C","C","C","C","D","D","D","D"], "D's one-time data can only fill D's own quarter"]];
    const col = { A: HEX.equal, B: HEX.v3, C: HEX.admit2, D: "B8C1CC" };
    panels.forEach((p, k) => { const x0 = MX + k * 6.25;
      T(s, p[0], { x: x0, y: 4.65, w: 5.9, h: 0.35, fontSize: 14, color: HEX.sub, bold: true });
      p[1].forEach((t, i) => { const x = x0 + i * 0.36;
        s.addShape(pres.shapes.RECTANGLE, { x, y: 5.05, w: 0.32, h: 0.55, fill: { color: col[t] }, line: { color: HEX.white, width: 0.5 }, objectName: "Cache slot " + t });
        T(s, t, { x, y: 5.05, w: 0.32, h: 0.55, fontSize: 12, bold: true, color: t === "D" ? HEX.ink : HEX.white, align: "center", valign: "middle" }); });
      T(s, p[2], { x: x0, y: 5.72, w: 5.9, h: 0.4, fontSize: 14 });
    });
    source(s, "Illustration, not data. A, B, C: tenants reusing their prefixes; D: one-time prefixes. The shared pool in our system evicts least-recently-used (LRU) data.");
  }

  // ===== 4 RQs =====
  { const s = add("CONTENT", 4, "Three research questions");
    subtitle(s, "We report the average and every tenant, because an average can hide one tenant's loss.");
    const q = [[I.balance, HEX.equal, "RQ1 · Sharing vs isolation", "When does one shared pool help, and when do equal per-tenant quotas protect tenants better?", "Live GPU runs"],
               [I.sync, HEX.v3, "RQ2 · Adaptive quotas", "Can quotas that follow demand beat equal quotas on traffic they were not tuned on?", "Live GPU runs"],
               [I.filter, HEX.admit2, "RQ3 · Scan-resistant policies", "How do scan-resistant cache policies for one shared pool trade useful reuse against cache writes?", "CPU simulation"]];
    q.forEach((r, i) => { const x = MX + i * 4.1;
      card(s, x, 2.0, 3.8, 4.2, HEX.tint, "RQ card " + (i + 1));
      circleIcon(s, x + 0.3, 2.25, 0.9, r[0], r[1], "RQ icon");
      T(s, r[2], { x: x + 0.3, y: 3.35, w: 3.25, h: 0.45, fontSize: 18, bold: true, color: HEX.navy });
      T(s, r[3], { x: x + 0.3, y: 3.9, w: 3.25, h: 1.6, fontSize: 16 });
      T(s, r[4], { x: x + 0.3, y: 5.65, w: 3.25, h: 0.35, fontSize: 13, bold: true, color: r[1] });
    });
  }

  // ===== 5 Architecture =====
  pres.addSection({ title: "Method" });
  { const s = add("CONTENT", 5, "What we built");
    subtitle(s, "Tenant quotas added to an existing serving stack, plus a harness to measure them.");
    // legend
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.9, y: 1.85, w: 0.35, h: 0.25, rectRadius: 0.05, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "Legend ours" });
    T(s, "Ours", { x: 10.35, y: 1.82, w: 0.9, h: 0.3, fontSize: 13 });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 11.2, y: 1.85, w: 0.35, h: 0.25, rectRadius: 0.05, fill: { color: HEX.white }, line: { color: HEX.reused, width: 1.5 }, objectName: "Legend reused" });
    T(s, "Reused", { x: 11.65, y: 1.82, w: 1.1, h: 0.3, fontSize: 13 });
    T(s, "REQUEST PATH", { x: MX, y: 1.9, w: 3, h: 0.3, fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2 });
    box(s, MX, 2.3, 2.9, 1.0, "Trace generator\n(seeded, per-tenant requests)", true);
    box(s, 4.15, 2.3, 3.4, 1.0, "vLLM engine\nQwen2.5-32B on one A100 GPU", false);
    box(s, 8.75, 2.3, 3.98, 1.0, "LMCache CPU tier\n128 GiB of RAM, LRU eviction", false);
    s.addShape(pres.shapes.RECTANGLE, { x: 8.95, y: 3.22, w: 3.58, h: 0.32, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "Ours: tenant tags" });
    T(s, "+ tenant tags in cache keys (ours)", { x: 8.95, y: 3.22, w: 3.58, h: 0.32, fontSize: 12, bold: true, color: HEX.white, align: "center", valign: "middle" });
    arrow(s, 3.5, 2.8, 4.15, 2.8); arrow(s, 7.55, 2.65, 8.75, 2.65); arrow(s, 8.75, 2.95, 7.55, 2.95);
    T(s, "store / load KV", { x: 7.55, y: 2.0, w: 1.3, h: 0.3, fontSize: 11, color: HEX.muted, align: "center" });
    T(s, "QUOTA PATH", { x: MX, y: 3.85, w: 3, h: 0.3, fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2 });
    box(s, MX, 4.25, 2.9, 1.0, "Request statistics\n(per tenant)", true);
    box(s, 4.15, 4.25, 3.4, 1.0, "Controller (policy)\nchooses each tenant's share", true);
    box(s, 8.75, 4.25, 3.98, 1.0, "Quota enforcer\nevicts down to shares every ~0.1 s", true);
    arrow(s, 3.5, 4.75, 4.15, 4.75); arrow(s, 7.55, 4.75, 8.75, 4.75); arrow(s, 10.74, 4.25, 10.74, 3.56);
    T(s, "MEASUREMENT", { x: MX, y: 5.4, w: 3, h: 0.3, fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2 });
    box(s, MX, 5.72, 5.45, 0.6, "Telemetry → analyzer (attainment, per-tenant harm)", true, { fs: 13 });
    box(s, 6.35, 5.72, 6.38, 0.6, "CPU replay simulator for the same traces (RQ3)", true, { fs: 13 });
    source(s, "Quotas are soft: data in active use can delay eviction. Reused: vLLM, LMCache, Qwen2.5, CUDA/PyTorch, the ASU Sol cluster.");
  }

  // ===== 6 Policies =====
  { const s = add("CONTENT", 6, "Ways to share the cache");
    subtitle(s, "Quotas decide how much space each tenant gets; scan-resistant policies decide what one shared pool keeps.");
    const p = [[HEX.equal, HEX.tintTeal, "Equal quotas", "Each tenant gets the same share: 1/N of the cache (32 GiB each with 4 tenants).", "Baseline"],
               [HEX.shared, HEX.tintOrange, "Shared pool", "No per-tenant limit. LMCache evicts the least recently used (LRU) data, so space follows demand.", "Comparison"],
               [HEX.v3, HEX.tintIndigo, "Cautious adaptive (V3)", "Half the cache is an equal floor; the other half moves toward tenants whose prefixes are reused. Decides at most every 30 s, moves ≤10% per step.", "Ours"]];
    p.forEach((r, i) => { const x = MX + i * 4.1;
      card(s, x, 1.85, 3.8, 2.75, r[1], "Policy card " + r[2]);
      s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 2.08, w: 0.32, h: 0.32, fill: { color: r[0] }, line: { color: r[0] }, objectName: "Policy color" });
      T(s, r[2], { x: x + 0.75, y: 2.02, w: 2.9, h: 0.45, fontSize: 19, bold: true, color: HEX.navy });
      T(s, r[3], { x: x + 0.3, y: 2.6, w: 3.25, h: 1.55, fontSize: 15 });
      T(s, r[4], { x: x + 0.3, y: 4.15, w: 3.25, h: 0.3, fontSize: 13, bold: true, color: r[0] });
    });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MX, y: 4.85, w: 12.1, h: 1.6, rectRadius: 0.1, fill: { color: HEX.white }, line: { color: HEX.navy, width: 1.25, dashType: "dash" }, objectName: "Filters box" });
    T(s, "Scan-resistant cache policies, tested only in CPU simulation (one shared pool)", { x: MX + 0.3, y: 4.98, w: 11.5, h: 0.35, fontSize: 15, bold: true, color: HEX.navy });
    T(s, [{ text: "Second-sighting admission (admit2): ", options: { bold: true, color: HEX.admit2 } },
          { text: "stores a block only when it is seen a second time within a bounded history.", options: { breakLine: true } },
          { text: "S3-FIFO: ", options: { bold: true, color: HEX.s3 } },
          { text: "a published replacement policy. Every miss is written into a small queue; data moves to the main queue only if reused." }],
      { x: MX + 0.3, y: 5.4, w: 11.5, h: 0.95, fontSize: 15, paraSpaceAfter: 4 });
  }

  // ===== 7 Setup =====
  { const s = add("CONTENT", 7, "Experimental setup and metrics");
    subtitle(s, "Every policy replays the same request sequence; policies are chosen on one sequence and tested on new ones.");
    const cols = [[I.microchip, "System", ["ASU Sol: one A100 80 GB GPU", "Qwen2.5-32B-Instruct (BF16)", "vLLM + LMCache, 128 GiB CPU cache", "1 prefix = 4,096 tokens = 1 GiB of KV"]],
                  [I.stream, "Workload", ["256 prefixes (twice the cache)", "About 1 request every 2 s", "E1 synthetic workload: prefix + 64-token suffix; 32 output tokens", "Real-document runs (E3-B): real LooGLE questions (median 21 tokens)", "Patterns: shift (busiest tenant changes), burst (short surge), scan (one-time prefixes)"]],
                  [I.chart, "Metrics", ["Attainment: % of requests with first token ≤ 1 s, after the change (15–20 min)", "Harmed tenant: full-window (10–20 min) attainment > 5 percentage points below equal quotas, pooled over seeds"]]];
    cols.forEach((c, i) => { const x = MX + i * 4.1;
      card(s, x, 1.85, 3.8, 3.55, HEX.tint, "Setup card " + c[1]);
      circleIcon(s, x + 0.25, 2.0, 0.6, c[0], HEX.navy, c[1] + " icon");
      T(s, c[1], { x: x + 1.0, y: 2.05, w: 2.6, h: 0.5, fontSize: 18, bold: true, color: HEX.navy, valign: "middle" });
      T(s, c[2].map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < c[2].length - 1 } })), { x: x + 0.25, y: 2.72, w: 3.4, h: 2.6, fontSize: 14, paraSpaceAfter: 4 });
    });
    // timeline
    T(s, "One 20-minute run", { x: MX, y: 5.55, w: 4, h: 0.3, fontSize: 13, bold: true, color: HEX.sub });
    const tl = [[0, 10, "Fill the cache (warm-up)", "B8C1CC", HEX.ink], [10, 15, "Measure: before change", HEX.v3, HEX.white], [15, 20, "Measure: after change (main)", HEX.equal, HEX.white]];
    const sx = MX, sw = 12.1 / 20;
    tl.forEach(t => { s.addShape(pres.shapes.RECTANGLE, { x: sx + t[0] * sw, y: 5.88, w: (t[1] - t[0]) * sw - 0.03, h: 0.42, fill: { color: t[3] }, line: { color: t[3] }, objectName: "Timeline " + t[2] });
      T(s, t[2], { x: sx + t[0] * sw + 0.1, y: 5.88, w: (t[1] - t[0]) * sw - 0.2, h: 0.42, fontSize: 13, bold: true, color: t[4], valign: "middle" }); });
    [0, 10, 15, 20].forEach(m => T(s, m + " min", { x: sx + m * sw - 0.35, y: 6.32, w: 0.7, h: 0.3, fontSize: 11, color: HEX.muted, align: "center" }));
  }

  // ===== 8 E1 sharing =====
  pres.addSection({ title: "Results" });
  { const s = add("CONTENT", 8, "Sharing helps averages, harms under scan");
    badge(s, "live", "LIVE GPU RUNS · E1");
    subtitle(s, "Shift and burst: shared beat equal by 2.4–4.7 points at every size. Scan: shared lost all 12 paired comparisons.");
    chart(s, [{ name: "Equal", labels: ["4 tenants", "8", "16", "32"], values: [22.4, 30.4, 35.2, 36.7] },
              { name: "Shared", labels: ["4 tenants", "8", "16", "32"], values: [11.2, 19.0, 30.9, 33.1] },
              { name: "Cautious adaptive (V3)", labels: ["4 tenants", "8", "16", "32"], values: [23.7, 29.9, 35.3, 37.1] }],
      { x: MX, y: 1.85, w: 6.3, h: 4.55, chartColors: [HEX.equal, HEX.shared, HEX.v3], title: "Scan: attainment after the change (%)",
        valAxisMinVal: 0, valAxisMaxVal: 45, valAxisMajorUnit: 10, dataLabelFontSize: 10 });
    chart(s, [{ name: "Shared", labels: ["4 tenants", "8", "16", "32"], values: [3, 7, 10, 14] },
              { name: "Cautious adaptive (V3)", labels: ["4 tenants", "8", "16", "32"], values: [0, 0, 0, 0] }],
      { x: 7.15, y: 1.85, w: 5.58, h: 3.75, chartColors: [HEX.shared, HEX.v3], title: "Scan: tenants harmed (count)",
        valAxisMinVal: 0, valAxisMaxVal: 16, valAxisMajorUnit: 4, dataLabelFormatCode: "0" });
    T(s, [{ text: "Shared harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants. ", options: { bold: true } }, { text: "V3 harmed 0 of each." }],
      { x: 7.3, y: 5.68, w: 5.4, h: 0.7, fontSize: 14 });
    source(s, "Main live study (E1), held-out seeds 602–604: 108 runs. Harmed = full-window attainment > 5 points below equal, pooled over seeds.");
  }

  // ===== 9 E1 V3 =====
  { const s = add("CONTENT", 9, "Adaptive quotas: no consistent advantage");
    badge(s, "live", "LIVE GPU RUNS · E1");
    subtitle(s, "V3 looked better on the sequence used to choose it; on new sequences it tracked equal quotas.");
    const lab = ["Shift 4", "8", "16", "32", "Burst 4", "8", "16", "32", "Scan 4", "8", "16", "32"];
    chart(s, [{ name: "Equal", labels: lab, values: [41.2, 40.8, 40.3, 41.0, 41.1, 40.2, 41.9, 44.1, 22.4, 30.4, 35.2, 36.7] },
              { name: "Cautious adaptive (V3)", labels: lab, values: [40.1, 40.8, 40.6, 40.6, 40.2, 40.9, 40.4, 44.6, 23.7, 29.9, 35.3, 37.1] }],
      { x: MX, y: 1.85, w: 8.2, h: 4.6, chartColors: [HEX.equal, HEX.v3], title: "Attainment after the change (%), by pattern and tenant count",
        showValue: false, valAxisMinVal: 0, valAxisMaxVal: 50, valAxisMajorUnit: 10, catAxisLabelFontSize: 11, barGapWidthPct: 45 });
    card(s, 9.1, 1.85, 3.63, 2.6, HEX.tintIndigo, "Stat card W/L/T");
    T(s, "13 · 12 · 11", { x: 9.3, y: 1.98, w: 3.3, h: 0.8, fontFace: "Cambria", fontSize: 38, bold: true, color: HEX.v3 });
    T(s, "wins · losses · ties vs equal, over 36 paired comparisons", { x: 9.3, y: 2.8, w: 3.3, h: 0.7, fontSize: 14 });
    T(s, "Mean difference: −0.08 points", { x: 9.3, y: 3.6, w: 3.3, h: 0.4, fontSize: 15, bold: true });
    card(s, 9.1, 4.6, 3.63, 1.85, HEX.tint, "Selection card");
    T(s, [{ text: "Chosen on development seed 601 ", options: { bold: true } }, { text: "(mean of shift, burst and scan): 35.4% vs 32.0% at 4 tenants, 36.1% vs 32.1% at 8. Tested on new seeds 602–604." }],
      { x: 9.3, y: 4.72, w: 3.3, h: 1.65, fontSize: 14 });
    source(s, "Main live study (E1), held-out seeds 602–604. Descriptive comparison, not a formal equivalence test.");
  }

  // ===== 10 LooGLE =====
  { const s = add("CONTENT", 10, "Real documents: the same pattern, live");
    badge(s, "live", "LIVE GPU RUNS · E3-B");
    subtitle(s, "Prompts from LooGLE long documents with real questions: 18 of 18 runs valid, new seeds 801–803.");
    chart(s, [{ name: "Equal", labels: ["Scan", "Shift"], values: [22.4, 54.0] }, { name: "Shared", labels: ["Scan", "Shift"], values: [10.6, 54.6] },
              { name: "Cautious adaptive (V3)", labels: ["Scan", "Shift"], values: [23.2, 51.1] }],
      { x: MX, y: 1.85, w: 6.4, h: 4.6, chartColors: [HEX.equal, HEX.shared, HEX.v3], title: "Attainment after the change (%), mean of 3 seeds",
        valAxisMinVal: 0, valAxisMaxVal: 65, valAxisMajorUnit: 10, dataLabelFontSize: 13 });
    card(s, 7.3, 1.85, 5.43, 2.3, HEX.tintOrange, "Scan card");
    T(s, "Scan", { x: 7.55, y: 1.97, w: 5, h: 0.4, fontSize: 18, bold: true, color: HEX.navy });
    T(s, [{ text: "Shared: −11.8 points vs equal, lost 3 of 3 seeds, harmed 3 of 4 tenants ", options: { bold: true } },
          { text: "(A −25.0, B −15.5, C −20.3).", options: { breakLine: true } }, { text: "V3: +0.8 points (2 wins, 1 tie), harmed none." }],
      { x: 7.55, y: 2.42, w: 5.0, h: 1.65, fontSize: 15, paraSpaceAfter: 6 });
    card(s, 7.3, 4.3, 5.43, 2.15, HEX.tint, "Shift card");
    T(s, "Shift", { x: 7.55, y: 4.42, w: 5, h: 0.4, fontSize: 18, bold: true, color: HEX.navy });
    T(s, [{ text: "Small paired differences vs equal: shared +0.5, V3 −2.9 points (seeds split).", options: { breakLine: true } },
          { text: "Sharing still helped tenant A (+21.6) while harming C (−5.5) and D (−7.2)." }],
      { x: 7.55, y: 4.87, w: 5.0, h: 1.5, fontSize: 15, paraSpaceAfter: 6 });
    source(s, "Real-document live check (E3-B), 4 tenants. Only prompt content is real; tenants, arrivals and patterns stay synthetic. Reported apart from E1.");
  }

  // ===== 11 Mooncake =====
  { const s = add("CONTENT", 11, "Recorded traffic: small gains over LRU");
    badge(s, "sim", "CPU SIMULATION · E3-C");
    subtitle(s, "Released Mooncake request traces replayed into one shared pool (the traces have no tenant IDs).");
    const lb = ["64 GiB", "128 GiB", "256 GiB"];
    chart(s, [{ name: "LRU", labels: lb, values: [4.30, 4.59, 5.64] }, { name: "Admission (admit2)", labels: lb, values: [4.60, 5.32, 7.11] }, { name: "S3-FIFO", labels: lb, values: [4.69, 5.82, 7.90] }],
      { x: MX, y: 1.85, w: 4.2, h: 4.55, chartColors: [HEX.shared, HEX.admit2, HEX.s3], title: "Conversation trace: useful hit rate (%)",
        valAxisMinVal: 0, valAxisMaxVal: 10, valAxisMajorUnit: 2, dataLabelFontSize: 10, legendFontSize: 11 });
    chart(s, [{ name: "LRU", labels: lb, values: [34.94, 35.24, 36.01] }, { name: "Admission (admit2)", labels: lb, values: [35.23, 35.78, 37.03] }, { name: "S3-FIFO", labels: lb, values: [35.29, 36.04, 37.63] }],
      { x: 4.95, y: 1.85, w: 4.2, h: 4.55, chartColors: [HEX.shared, HEX.admit2, HEX.s3], title: "Tool & agent trace: useful hit rate (%)",
        valAxisMinVal: 0, valAxisMaxVal: 40, valAxisMajorUnit: 10, dataLabelFontSize: 10, legendFontSize: 11 });
    card(s, 9.45, 1.85, 3.28, 2.15, HEX.tintPurple, "Writes card admit2");
    T(s, "~99% fewer", { x: 9.65, y: 1.95, w: 3.0, h: 0.7, fontFace: "Cambria", fontSize: 30, bold: true, color: HEX.admit2 });
    T(s, "bytes written by admission than LRU (98.9–99.9%)", { x: 9.65, y: 2.65, w: 2.95, h: 1.2, fontSize: 14 });
    card(s, 9.45, 4.15, 3.28, 2.25, HEX.tint, "Writes card S3");
    T(s, "0.4–2.5% fewer", { x: 9.65, y: 4.25, w: 3.0, h: 0.6, fontFace: "Cambria", fontSize: 24, bold: true, color: HEX.s3 });
    T(s, "for S3-FIFO, which writes every miss into its small queue", { x: 9.65, y: 4.88, w: 2.95, h: 1.3, fontSize: 14 });
    source(s, "Hit = token hit only if every earlier block of the request also hit. Infinite-cache bound: 37.4% (conversation), 57.1% (tool & agent). No latency claims.");
  }

  // ===== 12 Bridge =====
  { const s = add("CONTENT", 12, "Our traces: equal quotas kept most reuse");
    badge(s, "sim", "CPU SIMULATION · PIV-02");
    subtitle(s, "Our live traces replayed through the simulator; synthetic (E1) and real-document (E3-B) traces kept apart.");
    const lb = ["E1 synthetic scan (3 traces)", "E3-B real-document scan (3 traces)"];
    chart(s, [{ name: "Shared (LRU)", labels: lb, values: [16.9, 19.2] }, { name: "Equal", labels: lb, values: [29.0, 31.8] },
              { name: "Admission (admit2)", labels: lb, values: [13.5, 21.8] }, { name: "S3-FIFO", labels: lb, values: [17.6, 22.1] }],
      { x: MX, y: 1.85, w: 6.6, h: 4.6, chartColors: [HEX.shared, HEX.equal, HEX.admit2, HEX.s3], title: "Scan: useful reuse after the change (%)",
        valAxisMinVal: 0, valAxisMaxVal: 40, valAxisMajorUnit: 10, dataLabelFontSize: 12 });
    T(s, "Shift and burst (reuse %, same traces)", { x: 7.5, y: 1.85, w: 5.2, h: 0.35, fontSize: 14, bold: true });
    table(s, [["Traces", "Shared", "Equal", "admit2", "S3-FIFO"], ["E1 shift (5)", "53.5", "50.3", "49.2", "50.4"], ["E1 burst (3)", "53.1", "51.6", "49.9", "50.7"], ["E3-B shift (3)", "64.9", "64.4", "61.7", "65.0"]],
      { x: 7.5, y: 2.25, w: 5.23, colW: [1.55, 0.92, 0.92, 0.92, 0.92], rowH: 0.36, fontSize: 13, hfs: 12 });
    T(s, [{ text: "Writes: ", options: { bold: true } }, { text: "admit2 wrote 64 vs 507 GiB per run (E1 scan) and 59 vs 506 (E3-B scan) compared with shared." }],
      { x: 7.5, y: 3.85, w: 5.23, h: 0.7, fontSize: 14 });
    card(s, 7.5, 4.65, 5.23, 1.8, HEX.tint, "Simulator check card");
    T(s, [{ text: "Simulator check: ", options: { bold: true } }, { text: "on 34 live shared/equal runs, simulated reuse was within 1.48 points of live (mean 0.39). This covers LRU-family setups only; admit2 and S3-FIFO never ran live, so their numbers are extrapolations. Gaps under ~1.5 points are treated as ties." }],
      { x: 7.7, y: 4.75, w: 4.88, h: 1.62, fontSize: 13 });
  }

  // ===== 13 Mechanism =====
  { const s = add("CONTENT", 13, "Why admission lost on our scan traces");
    badge(s, "sim", "CPU SIMULATION · measured");
    subtitle(s, "Second-sighting admission always misses a prefix's first reuse: measured in every replayed run.");
    const lanes = [["Shared pool (LRU)", [["1st use", "miss · stored", HEX.tint, HEX.ink], ["2nd use", "HIT", HEX.equal, HEX.white]]],
                   ["Second-sighting admission", [["1st use", "miss · only remembered", HEX.tint, HEX.ink], ["2nd use", "MISS · now stored", HEX.shared, HEX.white], ["3rd use", "can HIT if retained", HEX.equal, HEX.white]]]];
    lanes.forEach((l, i) => { const y = 1.95 + i * 1.35;
      T(s, l[0], { x: MX, y: y + 0.2, w: 2.6, h: 0.5, fontSize: 15, bold: true });
      l[1].forEach((b, k) => { const x = 3.3 + k * 2.15;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 1.95, h: 0.9, rectRadius: 0.08, fill: { color: b[2] }, line: { color: b[2] === HEX.tint ? HEX.reused : b[2], width: 1 }, objectName: "Step " + b[0] });
        T(s, [{ text: b[0], options: { breakLine: true, fontSize: 12 } }, { text: b[1], options: { bold: true } }], { x: x + 0.08, y, w: 1.79, h: 0.9, fontSize: 14, color: b[3], align: "center", valign: "middle" });
        if (k > 0) arrow(s, x - 0.2, y + 0.45, x, y + 0.45); });
    });
    card(s, 9.95, 1.95, 2.78, 2.25, HEX.tint, "Ghost card");
    T(s, [{ text: "Not a history-size problem: ", options: { bold: true } }, { text: "under scan, remembered entries lived a median 318–382 s; none of the lost hits came from entries ageing out." }],
      { x: 10.1, y: 2.05, w: 2.5, h: 2.05, fontSize: 13 });
    table(s, [["Scan traces, per run", "Misses caused by the rule", "Hits it protected", "Result"],
              ["E1 synthetic", "11–19", "9–11", "below shared; ~15 points below equal"],
              ["E3-B real-document", "8–10", "8–17", "above shared on 2 of 3; ~10 points below equal"]],
      { x: MX, y: 4.45, w: 12.13, colW: [2.6, 2.7, 2.2, 4.63], rowH: 0.4, fontSize: 13 });
    card(s, MX, 5.75, 12.13, 0.72, HEX.tintTeal, "Story card");
    T(s, "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas.",
      { x: MX + 0.2, y: 5.75, w: 11.75, h: 0.72, fontSize: 15, bold: true, color: HEX.navy, valign: "middle" });
  }

  // ===== 14 Concurrency =====
  { const s = add("CONTENT", 14, "Limitation: outputs under concurrency");
    badge(s, "live", "LIVE GPU RUN · E3-A");
    subtitle(s, "Cached outputs matched recomputation one at a time; under concurrency, correctness is not established.");
    table(s, [["Schedule (20 prompts, 128 tokens)", "Cache off, repeated", "Cold", "Warm", "After eviction", "Re-warmed"],
              ["One at a time", "20", "20", "20", "20", "20"], ["4 together, fixed group", "20", "20", "8", "20", "6"], ["4 together, staggered", "20", "7", "7", "7", "6"]],
      { x: MX, y: 1.95, w: 8.2, colW: [2.9, 1.3, 0.85, 0.85, 1.25, 1.05], rowH: 0.5, fontSize: 14, hfs: 12, align: "center" });
    T(s, "Prompts whose output was identical to cache-off at the same schedule (out of 20).", { x: MX, y: 4.05, w: 8.2, h: 0.35, fontSize: 12, color: HEX.muted, italic: true });
    const pts = [[I.check, HEX.equal, "One at a time: identical in every cache state, including after eviction and refill."],
                 [I.warn, HEX.shared, "Together: some cached outputs differed, yet repeated cache-off runs matched each other 20 of 20."],
                 [I.bolt, HEX.v3, "Every difference from cache-off began at a near-tie token (top-2 log-probability margin 0.0–0.25)."]];
    pts.forEach((p, i) => { const y = 1.95 + i * 1.45;
      circleIcon(s, 9.15, y, 0.55, p[0], p[1], "Point icon");
      T(s, p[2], { x: 9.85, y: y - 0.02, w: 2.88, h: 1.3, fontSize: 14 }); });
    card(s, MX, 4.65, 8.2, 1.75, HEX.tint, "So-what card");
    T(s, [{ text: "What we claim: ", options: { bold: true } }, { text: "latency in the tested configurations. Every latency run generates exactly 32 tokens, which controls generation length.", options: { breakLine: true } },
          { text: "Not claimed: ", options: { bold: true } }, { text: "identical outputs under concurrent cached serving, or answer correctness (agreement is not accuracy)." }],
      { x: MX + 0.2, y: 4.78, w: 7.8, h: 1.55, fontSize: 14, paraSpaceAfter: 6 });
    source(s, "Hypothesis only: a cache hit changes batch composition and BF16 numerics. Not tested, so a cache bug is not ruled out.");
  }

  // ===== 15 Insights =====
  pres.addSection({ title: "Wrap-up" });
  { const s = add("CONTENT", 15, "Insights and future work");
    subtitle(s, "Measured results support a simple default; the explanations are our inference.");
    T(s, "What we learned", { x: MX, y: 1.85, w: 6, h: 0.4, fontSize: 18, bold: true, color: HEX.navy });
    const ins = [["Equal quotas are a strong default", "when tenants reuse their data similarly."], ["Report every tenant", "averages hid one-sided harm in every scan test."],
                 ["Moving space costs refills", "weigh how long demand changes last against detection and refill time."], ["Different goals", "fewer writes, more reuse and lower latency are not the same."]];
    ins.forEach((t, i) => { const y = 2.35 + i * 1.0;
      circleIcon(s, MX, y + 0.05, 0.55, I.bulb, HEX.equal, "Insight icon");
      T(s, [{ text: t[0] + ": ", options: { bold: true } }, { text: t[1] }], { x: MX + 0.75, y, w: 5.2, h: 0.85, fontSize: 15, valign: "middle" }); });
    card(s, 7.0, 1.85, 5.73, 4.6, HEX.tint, "Future work card");
    T(s, "Future work", { x: 7.25, y: 1.98, w: 5, h: 0.4, fontSize: 18, bold: true, color: HEX.navy });
    const fw = ["Test admission live, after resolving output agreement under concurrency",
                "Workloads where tenants reuse very differently, where equal quotas may lose",
                "Admission history sized to reuse gaps, or tenant-aware admission",
                "More load levels and models, and an answer-quality metric"];
    T(s, fw.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < fw.length - 1 } })), { x: 7.25, y: 2.5, w: 5.3, h: 3.8, fontSize: 15, paraSpaceAfter: 10 });
  }

  // ===== 16 Conclusion =====
  { const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Wrap-up" }); s.addNotes(notesFor(16));
    s.addText("Conclusion", { isTextBox: true, x: 0.9, y: 0.55, w: 11, h: 0.8, fontFace: "Cambria", fontSize: 40, bold: true, color: HEX.white, margin: 0 });
    const c = [["RQ1", "Sharing helped averages under shifting demand (+2.4 to +4.7 points), but under scan it harmed many tenants: 3/4, 7/8, 10/16, 14/32, and 3/4 with real documents."],
               ["RQ2", "Cautious adaptive quotas showed no consistent advantage over equal quotas on new traffic (13 wins, 12 losses, 11 ties)."],
               ["RQ3", "In simulation, admission cut writes sharply and helped slightly on recorded traffic; on our scan traces, equal quotas kept more reuse."]];
    c.forEach((r, i) => { const y = 1.65 + i * 1.3;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.9, y, w: 1.2, h: 0.75, rectRadius: 0.1, fill: { color: HEX.equal }, line: { color: HEX.equal }, objectName: "RQ tag" });
      T(s, r[0], { x: 0.9, y, w: 1.2, h: 0.75, fontSize: 20, bold: true, color: HEX.white, align: "center", valign: "middle" });
      T(s, r[1], { x: 2.35, y: y - 0.05, w: 10.1, h: 1.1, fontSize: 18, color: HEX.white, valign: "middle" }); });
    T(s, "Limits: one model and one load level · admission only in simulation · FairCache not reproduced · no answer-accuracy metric · output agreement under concurrency still open",
      { x: 0.9, y: 5.6, w: 11.6, h: 0.7, fontSize: 14, color: "C9D3E0" });
    T(s, "Thank you · Questions?", { x: 0.9, y: 6.4, w: 11, h: 0.6, fontFace: "Cambria", fontSize: 26, bold: true, color: HEX.tealLight });
  }

  // ================= APPENDIX =================
  pres.addSection({ title: "Appendix" });
  { const s = add("APPENDIX", 17, "Our first adaptive policy lost to churn");
    chart(s, [{ name: "Equal", labels: ["4 tenants", "8", "16"], values: [42.4, 37.6, 41.9] }, { name: "Fixed (A gets 3×)", labels: ["4 tenants", "8", "16"], values: [34.5, 38.4, 39.2] },
              { name: "First adaptive policy", labels: ["4 tenants", "8", "16"], values: [24.8, 22.4, 18.4] }],
      { x: MX, y: 1.45, w: 6.4, h: 4.9, chartColors: [HEX.equal, HEX.fixed, "A8323E"], title: "Attainment after the change (%), seeds 11/29/47",
        valAxisMinVal: 0, valAxisMaxVal: 50, valAxisMajorUnit: 10 });
    T(s, "Seed 11 diagnosis (equal vs first adaptive)", { x: 7.3, y: 1.5, w: 5.4, h: 0.4, fontSize: 15, bold: true });
    table(s, [["Measure", "Equal", "First adaptive"], ["Quota changes", "0", "205"], ["Evicted (GiB, full run)", "207", "351"], ["Mean data held (GiB of 128)", "127.6", "74–76"],
              ["Reuse before / after change", "40% / 49%", "27% / 29%"], ["Repeat misses", "111", "163"]],
      { x: 7.3, y: 1.95, w: 5.43, colW: [2.63, 1.3, 1.5], rowH: 0.42, fontSize: 13 });
    T(s, "Design: averaged recent input volume, 20% equal floor, 80% by demand. Lost 9 of 9 paired comparisons with equal. Mechanism explanation, not a controlled ablation.",
      { x: 7.3, y: 4.75, w: 5.43, h: 1.4, fontSize: 14 });
  }
  { const s = add("APPENDIX", 18, "Main live study (E1): every held-out cell");
    const r = [["4","shift","41.2","40.1","44.1","1/2/0","1/4","1/4"],["4","scan","22.4","23.7","11.2","2/0/1","3/4","0/4"],["4","burst","41.1","40.2","44.4","0/2/1","0/4","0/4"],
      ["8","shift","40.8","40.8","45.4","2/1/0","1/8","2/8"],["8","scan","30.4","29.9","19.0","0/2/1","7/8","0/8"],["8","burst","40.2","40.9","44.0","2/1/0","1/8","2/8"],
      ["16","shift","40.3","40.6","43.7","1/0/2","2/16","0/16"],["16","scan","35.2","35.3","30.9","1/1/1","10/16","0/16"],["16","burst","41.9","40.4","46.2","1/2/0","2/16","2/16"],
      ["32","shift","41.0","40.6","43.4","0/1/2","8/32","0/32"],["32","scan","36.7","37.1","33.1","2/0/1","14/32","0/32"],["32","burst","44.1","44.6","48.8","1/0/2","6/32","0/32"]];
    table(s, [["Tenants", "Pattern", "Equal", "V3", "Shared", "V3 W/L/T", "Shared harmed", "V3 harmed"]].concat(r),
      { x: MX, y: 1.4, w: 12.13, colW: [1.1, 1.2, 1.3, 1.3, 1.3, 1.6, 2.1, 2.23], rowH: 0.34, fontSize: 13, align: "center" });
    T(s, "Attainment after the change (%), mean of seeds 602–604. 225 valid runs in total: 27 original comparison, 84 development screen (seed 601), 108 balanced held-out (this table), 6 extra held-out (4-tenant shift, seeds 605–606; reported separately).",
      { x: MX, y: 6.3, w: 12.13, h: 0.6, fontSize: 12, color: HEX.muted });
  }
  { const s = add("APPENDIX", 19, "Separate nine-run study (E2, Akshith)");
    table(s, [["Seed", "Phase", "Equal", "V3", "Shared"], ["811", "before shift", "1240", "1196", "1156"], ["823", "before shift", "1267", "1149", "793"], ["839", "before shift", "1243", "1154", "1153"],
              ["811", "after shift", "892", "1159", "1159"], ["823", "after shift", "1275", "1277", "1270"], ["839", "after shift", "1154", "1159", "1155"]],
      { x: MX, y: 1.45, w: 6.6, colW: [1.0, 1.9, 1.2, 1.2, 1.3], rowH: 0.45, fontSize: 14, align: "center" });
    T(s, "Median time to first token (ms), 4 tenants, demand shift at 15 min.", { x: MX, y: 4.7, w: 6.6, h: 0.35, fontSize: 12, color: HEX.muted, italic: true });
    T(s, [{ text: "V3 vs equal: ", options: { bold: true } }, { text: "faster before the shift on 3 of 3 seeds; slower after it on 3 of 3 (two gaps only 2–5 ms).", options: { breakLine: true } },
          { text: "Lag: ", options: { bold: true } }, { text: "the new busiest tenant's quota passed the old one's 177–264 s into the 300 s after-shift window.", options: { breakLine: true } },
          { text: "Tenant D: ", options: { bold: true } }, { text: "+449 to +970 ms median wait after the shift under V3 (27–28 requests per run).", options: { breakLine: true } },
          { text: "Kept separate: ", options: { bold: true } }, { text: "different seeds and metric; never pooled with E1." }],
      { x: 7.6, y: 1.5, w: 5.13, h: 4.8, fontSize: 15, paraSpaceAfter: 10 });
  }
  { const s = add("APPENDIX", 20, "Adaptive variant at 32 tenants (v3n): incomplete");
    card(s, MX, 1.5, 5.8, 4.8, HEX.tint, "v3n facts card");
    T(s, [{ text: "Observed: ", options: { bold: true } }, { text: "at 32 tenants V3 made no quota changes in 9 of 9 held-out runs (fixed prior and movement threshold are possible contributors). v3n weakens the prior so quotas can move.", options: { breakLine: true } },
          { text: "Runs: ", options: { bold: true } }, { text: "5 of 9 planned runs valid; the frozen analysis reports the set as invalid (seed 852 incomplete).", options: { breakLine: true } },
          { text: "One complete seed (851): ", options: { bold: true } }, { text: "v3n made 22 quota moves (as predicted) and was 2.7 points below V3 and equal after the change.", options: { breakLine: true } },
          { text: "Reading: ", options: { bold: true } }, { text: "descriptive only; no conclusion." }],
      { x: MX + 0.25, y: 1.7, w: 5.3, h: 4.45, fontSize: 15, paraSpaceAfter: 10 });
    T(s, "Replaying each valid V3/v3n run from its logs reproduced the logged quota moves exactly (0, 22, 0, 21), so the live controller matched the frozen code.",
      { x: 6.9, y: 1.6, w: 5.83, h: 1.3, fontSize: 15 });
  }
  { const s = add("APPENDIX", 21, "Cautious adaptive (V3) constants");
    table(s, [["Setting", "Value"], ["Decision gate", "≥ 30 s since last decision and ≥ 20 arrivals"], ["Demand signal", "repeat arrivals per second (prefix seen recently by that tenant)"],
              ["Smoothing", "0.3 × new + 0.7 × previous"], ["Equal floor", "half the cache, split equally (16 GiB per tenant at 4 tenants)"], ["Prior", "+0.05 arrivals/s added to each tenant's weight"],
              ["Remaining space", "proportional to smoothed demand"], ["Dead band", "skip if total movement < 5% of the cache"], ["Step cap", "move at most 10% per decision"], ["Unit", "1 GiB (one 4,096-token prefix); 128 units"]],
      { x: MX, y: 1.4, w: 12.13, colW: [3.0, 9.13], rowH: 0.47, fontSize: 14 });
  }
  { const s = add("APPENDIX", 22, "System details and cache fill");
    table(s, [["Component", "Version / setting"], ["vLLM", "0.19.2rc1.dev212+g8cd174fa3"], ["LMCache", "0.4.4 (LRU eviction, 256-token chunks)"], ["PyTorch / CUDA", "2.11.0 / 12.9"],
              ["Model", "Qwen2.5-32B-Instruct, BF16"], ["Engine", "max 4 sequences, max length 4,352, GPU memory 0.92"], ["Prefix caching", "vLLM's own off; all hits from the CPU tier"]],
      { x: MX, y: 1.4, w: 6.3, colW: [2.0, 4.3], rowH: 0.45, fontSize: 13 });
    table(s, [["Held-out set", "Equal", "Shared", "V3"], ["E1 4 tenants", "8/8", "8/8", "6/8"], ["E1 4/8/16 tenants", "21/21", "21/21", "20/21"], ["E1 32 tenants", "9/9", "9/9", "9/9"], ["E3-B real documents", "6/6", "6/6", "4/6"]],
      { x: 7.3, y: 1.4, w: 5.43, colW: [2.13, 1.1, 1.1, 1.1], rowH: 0.45, fontSize: 13, align: "center" });
    T(s, "Runs ≥ 95% full when measurement began (minute 10). Lowest V3 value 91.4%; every run in this table peaked at 100%.", { x: 7.3, y: 3.85, w: 5.43, h: 0.9, fontSize: 13, color: HEX.muted });
  }
  { const s = add("APPENDIX", 23, "Recorded-traffic numbers (CPU simulation)");
    table(s, [["Trace", "Cache", "LRU hit %", "admit2 hit %", "S3-FIFO hit %", "Written per hour: LRU / admit2 / S3-FIFO"],
      ["Conversation", "64 GiB", "4.30", "4.60", "4.69", "33.0 TiB / 17 GiB / 32.9 TiB"], ["Conversation", "128 GiB", "4.59", "5.32", "5.82", "32.9 TiB / 93 GiB / 32.5 TiB"],
      ["Conversation", "256 GiB", "5.64", "7.11", "7.90", "32.6 TiB / 332 GiB / 31.8 TiB"], ["Tool & agent", "64 GiB", "34.94", "35.23", "35.29", "31.5 TiB / 21 GiB / 31.3 TiB"],
      ["Tool & agent", "128 GiB", "35.24", "35.78", "36.04", "31.3 TiB / 103 GiB / 31.0 TiB"], ["Tool & agent", "256 GiB", "36.01", "37.03", "37.63", "31.0 TiB / 345 GiB / 30.2 TiB"]],
      { x: MX, y: 1.4, w: 12.13, colW: [1.9, 1.2, 1.4, 1.6, 1.7, 4.33], rowH: 0.45, fontSize: 13, align: "center" });
    T(s, "Admission uses a history of 1× the cache's block count. This configuration underfilled the cache at 64/128 GiB; history-size sensitivity remains a limitation. Traces: 12,031 and 23,608 requests over about 1 hour.",
      { x: MX, y: 4.8, w: 12.13, h: 0.8, fontSize: 13, color: HEX.muted });
  }
  { const s = add("APPENDIX", 24, "Glossary");
    const g = [["Tenant", "one application or customer sharing the server"], ["Prefix", "shared opening text of many prompts"], ["KV cache", "saved keys and values the model computed for a prefix"],
      ["TTFT", "time to first token"], ["Attainment", "% of requests with first token within 1 s"], ["Harmed tenant", "full-window attainment > 5 points below equal quotas"],
      ["Shift / burst / scan", "busiest tenant changes / short surge / one-time prefixes"], ["Equal quotas", "1/N of the cache per tenant"], ["Shared pool", "no per-tenant limit; LRU eviction"],
      ["V3", "our cautious adaptive quota policy"], ["admit2", "admission filter: store a block only on its second sighting"], ["S3-FIFO", "replacement policy: every miss enters a small FIFO; reused data moves to a main FIFO"],
      ["Held-out seed", "a request sequence not used to choose the policy"], ["E1 / E2 / E3", "main live study / separate 9-run study / supplementary checks"]];
    table(s, [["Term", "Meaning"]].concat(g.slice(0, 7)), { x: MX, y: 1.4, w: 5.95, colW: [1.95, 4.0], rowH: 0.5, fontSize: 13 });
    table(s, [["Term", "Meaning"]].concat(g.slice(7)), { x: 6.78, y: 1.4, w: 5.95, colW: [1.95, 4.0], rowH: 0.5, fontSize: 13 });
  }
  { const s = add("APPENDIX", 25, "References");
    const refs = ["W. Kwon et al. Efficient Memory Management for LLM Serving with PagedAttention (vLLM). SOSP 2023.",
      "Y. Liu et al. LMCache: An Efficient KV Cache Layer for Enterprise-Scale LLM Inference. arXiv 2510.09665.",
      "R. Qin et al. Mooncake: A KVCache-centric Architecture for Serving LLM Chatbot. FAST 2025; traces: github.com/kvcache-ai/Mooncake (FAST25-release).",
      "J. Yang et al. FIFO Queues Are All You Need for Cache Eviction (S3-FIFO). SOSP 2023.",
      "G. Einziger, R. Friedman, B. Manes. TinyLFU: A Highly Efficient Cache Admission Policy. ACM Trans. on Storage, 2017.",
      "J. Li, M. Wang, Z. Zheng, M. Zhang. LooGLE: Can Long-Context Language Models Understand Long Contexts? ACL 2024.",
      "FairCache: Demystifying Cache-Induced Unfairness in Multi-Tenant LLM Serving. IEEE TPDS 37(11), 2026 (related work; not reproduced).",
      "Y. Sheng et al. Fairness in Serving Large Language Models (VTC). OSDI 2024.  ·  L. Zheng et al. SGLang. NeurIPS 2024.",
      "B. Gao et al. CachedAttention. USENIX ATC 2024.  ·  Qwen2.5-32B-Instruct model card (Hugging Face).  ·  ASU Research Computing (Sol)."];
    T(s, refs.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < refs.length - 1 } })), { x: MX, y: 1.4, w: 12.13, h: 5.4, fontSize: 14, paraSpaceAfter: 8 });
  }

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch(e => { console.error(e); process.exit(1); });
