import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "roadmap.json"), "utf8"));

const statusOrder = ["Ready", "In progress", "Backlog", "Done"];
const priorityOrder = { P0: 0, P1: 1, P2: 2, P3: 3 };
const items = [...data.items].sort((a, b) => {
  const p = (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9);
  if (p !== 0) return p;
  const r = String(a.release).localeCompare(String(b.release));
  if (r !== 0) return r;
  return a.id.localeCompare(b.id);
});

const counts = {
  total: items.length,
  epics: items.filter((i) => i.type === "epic").length,
  goodFirst: items.filter((i) => i.type === "good-first").length,
  p0: items.filter((i) => i.priority === "P0").length,
  p1: items.filter((i) => i.priority === "P1").length,
  ready: items.filter((i) => i.status === "Ready").length,
};

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function mdCell(value) {
  return String(value).replaceAll("|", "\\|");
}

function mdTable(list) {
  if (!list.length) return "_Nothing here._\n";
  const rows = [
    "| ID | Title | Priority | Size | Category | Life stage | Release | GitHub |",
    "|---|---|---|---|---|---|---|---|",
    ...list.map(
      (i) =>
        `| ${mdCell(i.id)} | ${mdCell(i.title)} | ${i.priority} | ${i.size} | ${mdCell(i.category)} | ${mdCell(i.lifeStage || "-")} | ${mdCell(i.release)} | ${i.github ? `[#${i.github}](${i.url})` : `[Local](${i.url})`} |`,
    ),
  ];
  return `${rows.join("\n")}\n`;
}

const md = [
  "# Penny Roadmap Board",
  "",
  `**Updated:** ${data.updated} · **Repo:** [${data.repo}](https://github.com/${data.repo}) · **Project:** [open](${data.project})`,
  "",
  `**${counts.total} items** · ${counts.epics} epics · ${counts.goodFirst} good first · ${counts.p0} P0 · ${counts.p1} P1`,
  "",
  "> This board is generated from `docs/roadmap/roadmap.json`. Edit the JSON, run `node docs/roadmap/tools/build-board.mjs`, and open `board.html` locally. GitHub Issues are the public mirror; the JSON is the local source of truth.",
  "",
  "## Ready now",
  "",
  mdTable(items.filter((i) => i.status === "Ready")),
  "## In progress",
  "",
  mdTable(items.filter((i) => i.status === "In progress")),
  "## Backlog",
  "",
  mdTable(items.filter((i) => i.status === "Backlog")),
  "## Done",
  "",
  mdTable(items.filter((i) => i.status === "Done")),
  "## Read more",
  "",
  "- [Roadmap](../ROADMAP.md)",
  "- [Life stages and 360 coverage](LIFE-STAGES.md)",
  "- [Foundational epics](FEATURES.en.md)",
  "- [Contributor playbook](CONTRIBUTOR-PLAYBOOK.md)",
  "- [Good first issues](GOOD-FIRST-ISSUES.md)",
  "",
].join("\n");

const embedded = JSON.stringify(items).replaceAll("<", "\\u003c");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Penny Roadmap</title>
<style>
:root {
  color-scheme: light dark;
  --bg: #f6f7f9;
  --panel: #ffffff;
  --ink: #18202a;
  --muted: #5c6773;
  --line: #d9dee5;
  --accent: #1a5fb4;
  --p0: #b42318;
  --p1: #b54708;
  --p2: #6b7280;
  --ready: #067647;
  --progress: #1a5fb4;
  --backlog: #6b7280;
  --done: #4b5563;
  --shadow: 0 1px 2px rgba(16, 24, 40, .06);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #111418;
    --panel: #171c22;
    --ink: #e8edf3;
    --muted: #a3aebc;
    --line: #2b333d;
    --accent: #7ab7ff;
    --p0: #ff8a80;
    --p1: #ffb86b;
    --p2: #9aa4b2;
    --ready: #6ee7b7;
    --progress: #7ab7ff;
    --backlog: #9aa4b2;
    --done: #c3cad4;
    --shadow: none;
  }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
a { color: var(--accent); }
header { padding: 24px 20px 10px; max-width: 1400px; margin: 0 auto; }
h1 { margin: 0 0 6px; font-size: 26px; }
.sub { color: var(--muted); margin: 0 0 12px; }
.stats { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; margin: 10px 0 0; }
.stats li { background: var(--panel); border: 1px solid var(--line); border-radius: 999px; padding: 5px 10px; font-size: 13px; }
.controls { max-width: 1400px; margin: 0 auto; padding: 8px 20px 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.controls input, .controls select { background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; font: inherit; }
.controls input { min-width: 240px; flex: 1 1 260px; }
.controls label { color: var(--muted); font-size: 13px; }
.board { max-width: 1400px; margin: 0 auto; padding: 0 20px 40px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.column { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; min-height: 120px; display: flex; flex-direction: column; }
.column h2 { margin: 0; padding: 12px 14px; font-size: 14px; border-bottom: 1px solid var(--line); display: flex; justify-content: space-between; gap: 8px; }
.column h2 span { color: var(--muted); font-weight: 500; }
.cards { padding: 10px; display: flex; flex-direction: column; gap: 10px; }
.card { border: 1px solid var(--line); border-radius: 10px; padding: 11px; background: var(--bg); box-shadow: var(--shadow); }
.card-top { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; }
.card-id { font-size: 12px; color: var(--muted); font-weight: 600; }
.card-title { margin: 4px 0 8px; font-size: 14px; font-weight: 650; }
.badges { display: flex; flex-wrap: wrap; gap: 5px; }
.badge { border: 1px solid var(--line); border-radius: 999px; padding: 2px 7px; font-size: 11px; color: var(--muted); }
.prio { font-weight: 700; border: 0; }
.prio.P0 { color: var(--p0); background: color-mix(in srgb, var(--p0) 12%, transparent); }
.prio.P1 { color: var(--p1); background: color-mix(in srgb, var(--p1) 12%, transparent); }
.prio.P2 { color: var(--p2); background: color-mix(in srgb, var(--p2) 12%, transparent); }
.meta { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px; }
.empty { padding: 18px 14px; color: var(--muted); font-size: 13px; }
footer { max-width: 1400px; margin: 0 auto; padding: 0 20px 32px; color: var(--muted); font-size: 13px; }
@media (max-width: 1000px) { .board { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .board { grid-template-columns: 1fr; padding: 0 12px 24px; } header, .controls { padding-left: 12px; padding-right: 12px; } }
</style>
</head>
<body>
<header>
  <h1>Penny Roadmap</h1>
  <p class="sub">Local board generated from <code>docs/roadmap/roadmap.json</code>. Updated ${esc(data.updated)}.</p>
  <ul class="stats">
    <li>${counts.total} items</li>
    <li>${counts.epics} epics</li>
    <li>${counts.goodFirst} good first</li>
    <li>${counts.p0} P0</li>
    <li>${counts.p1} P1</li>
    <li><a href="${esc(data.project)}">GitHub Project</a></li>
    <li><a href="https://github.com/${esc(data.repo)}/blob/main/ROADMAP.md">Roadmap</a></li>
  </ul>
</header>
<section class="controls" aria-label="Filters">
  <input id="q" type="search" placeholder="Search id or title" aria-label="Search">
  <label for="prio">Priority</label>
  <select id="prio"><option>All</option><option>P0</option><option>P1</option><option>P2</option></select>
  <label for="cat">Category</label>
  <select id="cat"><option>All</option></select>
  <label for="stage">Life stage</label>
  <select id="stage"><option>All</option></select>
  <label for="status">Status</label>
  <select id="status"><option>All</option>${statusOrder.map((s) => `<option>${s}</option>`).join("")}</select>
  <span id="shown" class="badge"></span>
</section>
<main class="board" id="board"></main>
<footer>
  <p>Local-first: no server, no account, no network. Edit <code>roadmap.json</code>, run <code>node docs/roadmap/tools/build-board.mjs</code>, and refresh this file.</p>
</footer>
<script>
const ITEMS = ${embedded};
const STATUS = ["Ready", "In progress", "Backlog", "Done"];
const state = { q: "", prio: "All", cat: "All", stage: "All", status: "All" };
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const cats = [...new Set(ITEMS.map((i) => i.category))].sort();
const stages = [...new Set(ITEMS.map((i) => i.lifeStage).filter(Boolean))].sort();
for (const c of cats) $("cat").append(new Option(c, c));
for (const s of stages) $("stage").append(new Option(s, s));
function match(i) {
  const q = state.q.toLowerCase();
  if (q && !(i.id + " " + i.title + " " + i.category + " " + i.lifeStage).toLowerCase().includes(q)) return false;
  if (state.prio !== "All" && i.priority !== state.prio) return false;
  if (state.cat !== "All" && i.category !== state.cat) return false;
  if (state.stage !== "All" && i.lifeStage !== state.stage) return false;
  if (state.status !== "All" && i.status !== state.status) return false;
  return true;
}
function card(i) {
  return '<article class="card">' +
    '<div class="card-top"><span class="card-id">' + esc(i.id) + '</span><span class="badge prio ' + esc(i.priority) + '">' + esc(i.priority) + '</span></div>' +
    '<h3 class="card-title"><a href="' + esc(i.url) + '">' + esc(i.title) + '</a></h3>' +
    '<div class="badges"><span class="badge">' + esc(i.size) + '</span><span class="badge">' + esc(i.release) + '</span><span class="badge">' + esc(i.category) + '</span>' + (i.lifeStage ? '<span class="badge">' + esc(i.lifeStage) + '</span>' : '') + '</div>' +
    '<div class="meta">' + (i.github ? '<span class="badge">#' + esc(i.github) + '</span>' : '<span class="badge">Local</span>') + '<span class="badge">' + esc(i.difficulty) + '</span></div>' +
  '</article>';
}
function render() {
  const shown = ITEMS.filter(match);
  $("shown").textContent = shown.length + " shown";
  $("board").innerHTML = STATUS.map((s) => {
    const list = shown.filter((i) => i.status === s);
    return '<section class="column"><h2>' + s + '<span>' + list.length + '</span></h2><div class="cards">' +
      (list.length ? list.map(card).join("") : '<div class="empty">No items.</div>') + '</div></section>';
  }).join("");
}
$("q").addEventListener("input", (e) => { state.q = e.target.value; render(); });
for (const id of ["prio", "cat", "stage", "status"]) {
  $(id).addEventListener("change", (e) => { state[id] = e.target.value; render(); });
}
render();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, "BOARD.md"), md, "utf8");
fs.writeFileSync(path.join(root, "board.html"), html, "utf8");
console.log("wrote BOARD.md and board.html");
