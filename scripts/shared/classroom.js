// Small helpers shared by the class pages, mainly the Assessments tabs (student-quizzes.js,
// teacher-quizzes.js) and the student class overview.

// The database update for Quizzes hasn't been run yet.
export const quizSqlMissing = (error) => Boolean(error && (error.code === "PGRST205" || error.code === "42P01" || error.code === "PGRST202"
  || /quizzes|quiz_questions|quiz_state|quiz_results|join_quiz|submit_quiz_answer|quiz_open_lobby|quiz_next_question/i.test(error.message || "")));
export const QUIZ_SETUP_TEXT = "Quizzes need a database update: run supabase/migrations/20261011000000_class_quizzes.sql (see README).";
export const CHOICE_LETTERS = ["A", "B", "C", "D", "E", "F"];

// Seconds left until an ISO time, using the server's clock (serverNow) to avoid device clock drift.
export function secondsLeft(closesAt, serverNow, fetchedAt) {
  if (!closesAt) return null;
  const offset = new Date(serverNow).getTime() - fetchedAt;
  return Math.max(0, Math.ceil((new Date(closesAt).getTime() - (Date.now() + offset)) / 1000));
}

export const errorText = (error, fallback) => (error?.message && !/^\s*$/.test(error.message) ? error.message : fallback);

export const whenText = (iso) => new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// A small ⓘ button that opens a short explanation (scripts/shared/info-popover.js wires it up).
let infoCount = 0;
export function infoButton(label, text) {
  infoCount += 1;
  const id = `info-pop-${infoCount}`;
  const wrap = el("span", "info-wrap");
  const button = el("button", "info-btn", "i");
  button.type = "button";
  button.setAttribute("aria-label", `More about ${label}`);
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", id);
  button.dataset.info = "";
  const pop = el("span", "info-pop", text);
  pop.id = id;
  pop.setAttribute("role", "note");
  pop.hidden = true;
  wrap.append(button, pop);
  return wrap;
}
