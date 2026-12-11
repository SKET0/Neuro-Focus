// The teacher's pop-out companion: a small window that stays beside Zoom or Google Meet and shows
// the open class's live focus, the students who need a check first. Chrome and Edge open it as an
// always-on-top window (Document Picture-in-Picture); other browsers get a small ordinary window.
// It only shows what the Live focus board (teacher-analytics.js) already has: numbers, never video.

let win = null;      // the companion window
let parts = null;    // its elements
let board = null;    // the latest board: { live, className, average, students: [{ id, name, score, text, group }] }
let lastPaint = 0;

const SHOWN = 12;    // rows listed before "+ n more"

const STYLE = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px;
    background: #0f1115; color: #e6e8eb; font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; }
  .top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .class { font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .live { font-size: 11px; color: #f87171; white-space: nowrap; }
  .live[data-live="false"] { color: #8b929c; }
  .summary { display: flex; align-items: baseline; gap: 10px; }
  .average { font-size: 30px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  .counts { color: #8b929c; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  li { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto; align-items: center; gap: 10px;
    padding: 7px 0; border-top: 1px solid #1e2228; }
  li:first-child { border-top: 0; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #4b5563; }
  li[data-group="focused"] .dot { background: #4ade80; }
  li[data-group="mixed"] .dot { background: #fbbf24; }
  li[data-group="attention"] .dot { background: #f87171; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .name small { display: block; color: #8b929c; font-size: 11.5px; }
  .score { font-variant-numeric: tabular-nums; color: #c9cdd3; }
  li[data-group="attention"] .score { color: #fca5a5; }
  .more, .empty { color: #8b929c; font-size: 12px; margin: 0; }
`;

function el(doc, tag, className = "", text = "") {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function build(doc) {
  doc.title = "Live focus · Neuro-Focus";
  const style = el(doc, "style");
  style.textContent = STYLE;
  doc.head.append(style);
  const top = el(doc, "div", "top");
  const name = el(doc, "span", "class");
  const live = el(doc, "span", "live");
  top.append(name, live);
  const summary = el(doc, "div", "summary");
  const average = el(doc, "span", "average");
  const counts = el(doc, "span", "counts");
  summary.append(average, counts);
  const list = el(doc, "ul");
  list.setAttribute("aria-label", "Students, lowest focus first");
  const more = el(doc, "p", "more");
  doc.body.append(top, summary, list, more);
  parts = { name, live, average, counts, list, more };
}

function paint() {
  if (!win || !parts || !board) return;
  const doc = parts.list.ownerDocument;
  const { live, className, average, students } = board;
  parts.name.textContent = className || "No class open";
  parts.live.textContent = live ? "● Live" : "Not live";
  parts.live.dataset.live = String(live);
  const measured = students.filter((student) => student.score !== null);
  const focused = measured.filter((student) => student.group === "focused").length;
  const check = students.filter((student) => student.group === "attention").length;
  parts.average.textContent = live && average !== null ? `${average}%` : "—";
  parts.counts.textContent = !live ? "Start a live session in Neuro-Focus"
    : measured.length ? `${focused} of ${measured.length} focused${check ? ` · ${check} to check` : ""}`
      : "Waiting for students to share";
  if (!live || !students.length) {
    parts.list.replaceChildren();
    parts.more.textContent = "";
    return;
  }
  parts.list.replaceChildren(...students.slice(0, SHOWN).map((student) => {
    const row = el(doc, "li");
    row.dataset.group = student.group;
    const who = el(doc, "span", "name", student.name);
    who.append(el(doc, "small", "", student.text));
    row.append(el(doc, "span", "dot"), who, el(doc, "span", "score", student.score === null ? "—" : `${Math.round(student.score)}`));
    return row;
  }));
  parts.more.textContent = students.length > SHOWN ? `+ ${students.length - SHOWN} more on the Live focus board` : "";
}

// The board's latest state (teacher-analytics.js calls this on every update; repainted twice a second at most).
export function updateTeacherCompanion(next) {
  board = next;
  const now = Date.now();
  if (win && now - lastPaint > 500) { lastPaint = now; paint(); }
}

// Opens the companion. Must be called straight from the teacher's click (browsers only allow a new
// window then). Resolves true if it opened.
export async function openTeacherCompanion() {
  if (win && !win.closed) { win.focus(); return true; }
  try {
    win = "documentPictureInPicture" in window
      ? await window.documentPictureInPicture.requestWindow({ width: 320, height: 440 })
      : window.open("", "neurofocus-companion", "popup,width=340,height=480");
  } catch (error) {
    console.warn("Companion window not opened", error);
    win = null;
  }
  if (!win) return false;
  const opened = win;
  opened.document.body.replaceChildren();
  build(opened.document);
  opened.addEventListener("pagehide", () => { if (win === opened) { win = null; parts = null; } });
  lastPaint = Date.now();
  paint();
  return true;
}

export function closeTeacherCompanion() {
  win?.close();
  win = null;
  parts = null;
}
