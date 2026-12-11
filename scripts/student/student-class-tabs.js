// Student class page: switching between its tabs (Overview, Live focus, Assessments). Overview is
// student-class-overview.js, Live focus is student-classes.js and Assessments is student-quizzes.js.
const app = await window.neuroFocusReady;

if (app && document.querySelector("#view-class")) {
  const $ = (selector) => document.querySelector(selector);
  // "quizzes" is the Assessments tab; its name in links stays "quizzes".
  const TABS = ["overview", "live", "quizzes"];
  const PANELS = { overview: "#classPanelOverview", live: "#classPanelLive", quizzes: "#classPanelQuizzes" };
  let classId = null;
  let tab = "overview";

  function showTab() {
    document.querySelectorAll("[data-class-tab]").forEach((button) => {
      const selected = button.dataset.classTab === tab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    TABS.forEach((name) => { $(PANELS[name]).hidden = name !== tab; });
  }
  document.querySelectorAll("[data-class-tab]").forEach((button) => {
    button.addEventListener("click", () => { if (classId) window.location.hash = `class/${classId}/${button.dataset.classTab}`; });
  });
  $(".class-hub-tabs").addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[event.key];
    if (!step || !classId) return;
    event.preventDefault();
    const index = Math.max(0, Math.min(TABS.length - 1, step === -99 ? 0 : step === 99 ? TABS.length - 1 : (TABS.indexOf(tab) + step + TABS.length) % TABS.length));
    document.querySelector(`[data-class-tab="${TABS[index]}"]`)?.focus();
    window.location.hash = `class/${classId}/${TABS[index]}`;
  });

  // The class page and tab come from the address (student-ui.js). This module may load after the
  // page has already been opened, so it also reads the address once when it starts.
  function followRoute() {
    if (window.neuroFocusView !== "class") return;
    classId = window.neuroFocusRouteClassId || null;
    tab = TABS.includes(window.neuroFocusRouteClassTab) ? window.neuroFocusRouteClassTab : "overview";
    showTab();
    showLiveDot();
  }
  // A dot on the Live focus tab while this class's live session is on, whichever tab is open.
  function showLiveDot() {
    const item = window.neuroFocusClassStatus?.classes?.find((entry) => entry.id === classId);
    $("#classTabLiveDot").hidden = !(item?.live && !item.removed);
  }
  window.addEventListener("neurofocus:class-status", showLiveDot);
  $("#classNotesButton").addEventListener("click", () => { if (classId) window.neuroFocusOpenClassNotes?.(classId); });
  window.addEventListener("neurofocus:viewchange", followRoute);
  followRoute();
}
