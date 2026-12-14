// Tracking reliability checks: the shared reading rules (scripts/shared/tracking-states.js), the
// tracker's frame rules (scripts/tracking/gaze-reading.js) and Focus Coach (focus-analysis.js).
// Pure calculations only: no camera, browser or database. Run: cd tests && npm test
import {
  normalizeReading, legacyState, describeReading, createSessionAccumulator, createSampleWindow, sampleKind, sampleRuns,
  hasQualityInfo, missingQualityColumns
} from "../scripts/shared/tracking-states.js";
import { assessFrame, createReadingFilter, headAngles, FEATURE_NAMES } from "../scripts/tracking/gaze-reading.js";
import { createAttentionModel, createModelWindow, createCalibration, calibrated, createScoreSmoother } from "../scripts/tracking/attention-model.js";
import { readFileSync } from "node:fs";
import { averageFocus, focusedSeconds, buildCoaching, buildInsights, evidenceFor, compareGroups, timeOfDay, COACH_MINIMUM } from "../scripts/student/focus-analysis.js";

let failures = 0;
const ok = (label, cond, extra = "") => { if (!cond) failures += 1; console.log(`${cond ? "✓" : "✗"} ${label}${extra ? `  ${extra}` : ""}`); };
const section = (name) => console.log(`\n— ${name} —`);

const onScreen = (score = 85) => ({ tracking: "active", score, engagement: "on-screen" });
const away = (score = 30) => ({ tracking: "active", score, engagement: "looking-away" });
const unavailable = (reason = "no-face") => ({ tracking: "unavailable", reason, score: null });
const onBreak = () => ({ tracking: "break", score: null });
// Feeds readings every `step` ms from `from`; returns the time after the last one.
function feed(acc, reading, from, ms, step = 125, events = []) {
  let t = from;
  for (; t < from + ms; t += step) events.push(acc.add(reading, t));
  return t;
}

// ---------- Readings ----------
section("Readings keep a missing score missing");
ok("unavailable reading has no score", normalizeReading(unavailable()).score === null);
ok("legacy 'Away' reading with score 0 is read as unavailable, not 0", normalizeReading({ score: 0, state: "Away" }).tracking === "unavailable" && normalizeReading({ score: 0, state: "Away" }).score === null);
ok("a reading with score null is never turned into 0", normalizeReading({ score: null, state: "Focused" }).score === null);
ok("a reading with no score at all is unavailable", normalizeReading({ state: "Focused" }).tracking === "unavailable");
ok("a real score of 0 from a measured reading stays 0", normalizeReading({ tracking: "active", score: 0, engagement: "looking-away" }).score === 0);
ok("'Stopped' means camera off", normalizeReading({ state: "Stopped" }).tracking === "off");
ok("break reading has no score", normalizeReading(onBreak()).score === null && normalizeReading(onBreak()).tracking === "break");
ok("older teacher pages still get a state name", legacyState(normalizeReading(unavailable())) === "Unavailable" && legacyState(normalizeReading(away())) === "Distracted");
ok("unavailable reading says 'Tracking unavailable' with the reason", describeReading(normalizeReading(unavailable("multiple-faces"))).label === "Tracking unavailable" && describeReading(normalizeReading(unavailable("multiple-faces"))).detail === "More than one face in view");
ok("looking away is labelled as an estimate", describeReading(normalizeReading(away())).detail === "Estimate");
ok("while the model learns the student's face, nothing is scored", normalizeReading(unavailable("calibrating")).score === null && normalizeReading(unavailable("calibrating")).reason === "calibrating");
ok("the teacher sees why: 'Getting to know the student's face' / 'Starting up'", describeReading(normalizeReading(unavailable("calibrating"))).detail.startsWith("Getting to know") && describeReading(normalizeReading(unavailable("starting"))).detail === "Starting up");

// ---------- Session numbers ----------
section("Student looks briefly away");
{
  const acc = createSessionAccumulator();
  const events = [];
  let t = feed(acc, onScreen(), 0, 20000, 125, events);
  t = feed(acc, away(), t, 1500, 125, events);   // a 1.5-second glance
  t = feed(acc, onScreen(), t, 20000, 125, events);
  const s = acc.snapshot(t);
  ok("a 1.5 s glance is not a looking-away episode", s.episodes === 0);
  ok("no nudge is triggered", !events.some((e) => e.episodeStarted));
  ok("the glance counts as a little looking-away time", s.lookingAwayMs >= 1400 && s.lookingAwayMs <= 1650, `${s.lookingAwayMs} ms`);
  ok("on-screen share dips only slightly", s.focusPercent >= 95 && s.focusPercent < 100, `${s.focusPercent}%`);
}

section("Looking away for longer");
{
  const acc = createSessionAccumulator();
  const events = [];
  let t = feed(acc, onScreen(), 0, 10000, 125, events);
  t = feed(acc, away(), t, 6000, 125, events);
  const startedAt = events.findIndex((e) => e.episodeStarted);
  t = feed(acc, onScreen(), t, 2000, 125, events);
  const s = acc.snapshot(t);
  ok("6 s of looking away is one episode", s.episodes === 1);
  ok("exactly one nudge is triggered, after about 4 s", events.filter((e) => e.episodeStarted).length === 1 && startedAt > 0);
  ok("returning to the screen is noticed", events.some((e) => e.returned));
}

section("Face disappears from view");
{
  const acc = createSessionAccumulator();
  const events = [];
  let t = feed(acc, onScreen(), 0, 30000, 125, events);
  const before = acc.snapshot(t).focusPercent;
  t = feed(acc, unavailable(), t, 30000, 125, events);
  const s = acc.snapshot(t);
  ok("30 s with no face is unavailable time", Math.abs(s.unavailableMs - 30000) <= 250, `${s.unavailableMs} ms`);
  ok("it is not usable time", Math.abs(s.usableMs - 30000) <= 250, `${s.usableMs} ms usable`);
  ok("it is not looking-away time", s.lookingAwayMs === 0);
  ok("no looking-away episode and no nudge", s.episodes === 0 && !events.some((e) => e.episodeStarted));
  ok("the on-screen share is unchanged (not pulled towards 0)", s.focusPercent === before && s.focusPercent === 100, `${before}% → ${s.focusPercent}%`);
  ok("the average score ignores unavailable readings", s.averageScore === 85);
}
{
  const acc = createSessionAccumulator();
  const events = [];
  let t = feed(acc, onScreen(), 0, 10000);
  t = feed(acc, away(), t, 3000, 125, events);       // looking away for 3 s ...
  t = feed(acc, unavailable(), t, 5000, 125, events); // ... then the face is lost
  t = feed(acc, away(), t, 3000, 125, events);
  ok("a looking-away run interrupted by lost tracking doesn't add up to a nudge", acc.snapshot(t).episodes === 0 && !events.some((e) => e.episodeStarted));
}

section("Only unavailable readings");
{
  const acc = createSessionAccumulator();
  const t = feed(acc, unavailable(), 0, 60000);
  const s = acc.snapshot(t);
  ok("no on-screen share is claimed", s.focusPercent === null);
  ok("no average score", s.averageScore === null);
}

section("Intentional break");
{
  const acc = createSessionAccumulator();
  const events = [];
  let t = feed(acc, onScreen(), 0, 20000);
  t = feed(acc, away(), t, 3000, 125, events);
  t = feed(acc, onBreak(), t, 60000, 125, events);
  t = feed(acc, onScreen(), t, 20000, 125, events);
  const s = acc.snapshot(t);
  ok("break time is counted separately", Math.abs(s.breakMs - 60000) <= 250, `${s.breakMs} ms`);
  ok("break time is excluded from usable time", Math.abs(s.usableMs - 43000) <= 300, `${s.usableMs} ms`);
  ok("no looking-away episode or nudge during the break", s.episodes === 0 && !events.some((e) => e.episodeStarted));
  // 320 on-screen readings at 85 and 24 looking-away readings at 30; the 480 break readings add nothing.
  ok("break readings don't change the average score", s.averageScore === Math.round((85 * 320 + 30 * 24) / 344), `${s.averageScore}`);
}

section("Connection drop or page in the background (no readings arrive)");
{
  const acc = createSessionAccumulator();
  let t = feed(acc, onScreen(), 0, 10000);
  t += 20000; // 20 s with no readings at all
  t = feed(acc, onScreen(), t, 10000);
  const s = acc.snapshot(t);
  ok("silence beyond 2 s counts as unavailable, not on screen", Math.abs(s.unavailableMs - 18000) <= 300, `${s.unavailableMs} ms`);
  ok("the on-screen streak restarts after the silence", s.bestStreakMs <= 12500, `${s.bestStreakMs} ms`);
  ok("snapshot doesn't change the totals", JSON.stringify(acc.snapshot(t)) === JSON.stringify(s));
}

// ---------- Tracker frames ----------
section("Tracker frame rules");
function face({ gaze = 0.5, headTurn = 0, open = 0.3, eyeWidth = 0.08, shiftX = 0, y = 0.45 } = {}) {
  const points = Array.from({ length: 478 }, () => ({ x: 0.5 + shiftX, y }));
  const set = (i, x, yy = y) => { points[i] = { x: x + shiftX, y: yy }; };
  const lo = 0.36, li = lo + eyeWidth, ri = 0.56, ro = ri + eyeWidth;
  set(33, lo); set(133, li); set(362, ri); set(263, ro);
  [468, 469, 470, 471, 472].forEach((i) => set(i, lo + eyeWidth * gaze));
  [473, 474, 475, 476, 477].forEach((i) => set(i, ri + eyeWidth * gaze));
  const lid = (open * eyeWidth) / 2;
  set(159, lo + eyeWidth / 2, y - lid); set(145, lo + eyeWidth / 2, y + lid);
  set(386, ri + eyeWidth / 2, y - lid); set(374, ri + eyeWidth / 2, y + lid);
  set(1, lo + (ro - lo) * (0.5 + headTurn), y + 0.06);
  return points;
}
// The same face turned left/right by `degrees` around the middle of the frame (adds depth z).
function turned(points, degrees) {
  const a = (degrees * Math.PI) / 180;
  return points.map((p) => ({ x: 0.5 + (p.x - 0.5) * Math.cos(a), y: p.y, z: (p.x - 0.5) * Math.sin(a) }));
}
ok("no face → unavailable (no-face)", assessFrame([]).reason === "no-face");
ok("a different/second face in view → unavailable (multiple-faces)", assessFrame([face(), face({ shiftX: 0.1 })]).reason === "multiple-faces");
ok("face partly out of view → unavailable", assessFrame([face({ shiftX: 0.5 })]).reason === "partly-out-of-view");
ok("face too far away → unavailable", assessFrame([face({ eyeWidth: 0.01 })]).reason === "too-far");
ok("eyes closed on a face facing the camera → eyes-closed (unusable frame)", assessFrame([face({ open: 0.02 })]).reason === "eyes-closed");
ok("a head turned 30° is not mistaken for being too far away", assessFrame([turned(face({ eyeWidth: 0.028 }), 30)]).usable === true);
ok("…and its eye size stays the same as facing the camera", Math.abs(assessFrame([turned(face({ eyeWidth: 0.028 }), 30)]).features.face_size - 0.028) < 0.0005);
ok("a face that really is far away is still too far", assessFrame([turned(face({ eyeWidth: 0.018 }), 30)]).reason === "too-far");
ok("a 16:9 camera frame is measured in the right units", assessFrame([face()], [], 9 / 16).usable === true);
{
  // When depth isn't estimated well, a turned head still looks narrower; the head angle covers it.
  const flatTurn = turned(face({ eyeWidth: 0.028 }), 40).map((p) => ({ ...p, z: 0 }));
  const yaw40 = { data: [Math.cos(0.698), 0, -Math.sin(0.698), 0, 0, 1, 0, 0, Math.sin(0.698), 0, Math.cos(0.698), 0, 0, 0, 0, 1] };
  ok("a head turned 40° with poor depth is still not 'too far' (head angle allowed for)", assessFrame([flatTurn], [yaw40]).usable === true);
  ok("…without a head angle it would have been", assessFrame([flatTurn]).reason === "too-far");
}
ok("a clear face looking ahead is usable", assessFrame([face()]).usable === true && Math.abs(assessFrame([face()]).gaze - 0.5) < 0.01);
{
  const filter = createReadingFilter();
  let t = 0;
  let reading;
  for (; t < 2000; t += 120) reading = filter.next(assessFrame([face()]), t);
  ok("looking ahead gives an active on-screen reading with a score", reading.tracking === "active" && reading.engagement === "on-screen" && reading.score >= 90, `${reading.score}`);
  const blink = filter.next(assessFrame([face({ open: 0.02 })]), t);
  ok("a blink (one unusable frame) is skipped, not reported", blink === null);
  let lost = null;
  for (let u = t; u < t + 700; u += 120) lost = filter.next(assessFrame([]), u) || lost;
  ok("a lost face for 0.5 s+ becomes 'unavailable' with no score", lost?.tracking === "unavailable" && lost.score === null && lost.reason === "no-face");
  t += 1000;
  for (let i = 0; i < 20; i += 1, t += 120) reading = filter.next(assessFrame([face({ gaze: 0.15 })]), t);
  ok("eyes far to one side → looking away (an estimate, still with a score)", reading.engagement === "looking-away" && reading.score !== null);
  filter.reset();
  for (let i = 0; i < 20; i += 1, t += 120) reading = filter.next(assessFrame([face({ headTurn: 0.35 })]), t);
  ok("head strongly turned → looking away", reading.engagement === "looking-away");
  for (let i = 0; i < 6; i += 1, t += 120) reading = filter.next(assessFrame([face(), face({ shiftX: 0.1 })]), t) || reading;
  ok("a second face appearing makes tracking unavailable", reading.tracking === "unavailable" && reading.reason === "multiple-faces");
}

section("Model readings (features)");
{
  // A 4×4 column-major matrix that turns the head by `yaw` degrees and nods it by `pitch` degrees.
  const matrix = ({ yaw = 0, pitch = 0 } = {}) => {
    const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
    const R = [ // R = Ry(yaw) · Rx(pitch), rows
      [Math.cos(y), Math.sin(y) * Math.sin(p), Math.sin(y) * Math.cos(p)],
      [0, Math.cos(p), -Math.sin(p)],
      [-Math.sin(y), Math.cos(y) * Math.sin(p), Math.cos(y) * Math.cos(p)]
    ];
    const data = new Array(16).fill(0);
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) data[c * 4 + r] = R[r][c];
    data[15] = 1;
    return { data };
  };
  const near = (a, b, tolerance = 0.5) => Math.abs(a - b) <= tolerance;
  const straight = headAngles(matrix());
  ok("a head facing the camera has angles near 0", near(straight.yaw, 0) && near(straight.pitch, 0) && near(straight.roll, 0));
  ok("turning the head 30° gives a yaw of 30°", near(headAngles(matrix({ yaw: 30 })).yaw, 30));
  ok("nodding down 20° gives a pitch of 20°", near(headAngles(matrix({ pitch: 20 })).pitch, 20));
  ok("no matrix gives no angles", headAngles(undefined) === null && headAngles({ data: [1, 2] }) === null);

  const usable = assessFrame([face()], [matrix({ yaw: 10 })]);
  ok("every feature is present on a usable frame", FEATURE_NAMES.every((name) => typeof usable.features[name] === "number"), FEATURE_NAMES.join(", "));
  ok("irises in the middle of the eye → gaze_x and gaze_y near 0.5", near(usable.features.gaze_x, 0.5, 0.01) && near(usable.features.gaze_y, 0.5, 0.01));
  ok("eye_open matches the lid gap", near(usable.features.eye_open, 0.3, 0.01));
  ok("head_turn is signed (which way the head turns)", assessFrame([face({ headTurn: -0.2 })]).features.head_turn < 0 && assessFrame([face({ headTurn: 0.2 })]).features.head_turn > 0);
  ok("head angles come from the matrix", near(usable.features.head_yaw, 10));
  ok("without a matrix the head angles are missing, not 0", assessFrame([face()]).features.head_yaw === null);
  ok("an unusable frame has no features", assessFrame([]).features === undefined);
}

// ---------- Saved samples ----------
section("Saved 5-second samples");
{
  const w = createSampleWindow();
  for (let i = 0; i < 40; i += 1) w.add(i < 30 ? unavailable() : onScreen(), i * 125);
  const row = w.close();
  ok("a mostly unavailable sample is saved as 'Unavailable' with no score", row.state === "Unavailable" && row.score === null);
  for (let i = 0; i < 40; i += 1) w.add(i < 10 ? unavailable() : (i < 30 ? onScreen(90) : away(40)), i * 125);
  const mixed = w.close();
  ok("a mostly measured sample averages only measured readings", mixed.state === "Focused" && mixed.score === Math.round((20 * 90 + 10 * 40) / 30), `${mixed.score}`);
  for (let i = 0; i < 40; i += 1) w.add(onBreak(), i * 125);
  ok("a break sample is saved as 'Break' with no score", w.close().state === "Break");
  ok("an empty window saves nothing", w.close() === null);
}
section("Reopening a saved session");
{
  const at = (s) => new Date(Date.UTC(2026, 9, 6, 10, 0, s)).toISOString();
  const samples = [
    { recorded_at: at(5), score: 90, state: "Focused" }, { recorded_at: at(10), score: 0, state: "Away" },
    { recorded_at: at(15), score: null, state: "Unavailable" }, { recorded_at: at(40), score: 70, state: "Distracted" },
    { recorded_at: at(45), score: null, state: "Break" }
  ];
  const runs = sampleRuns(samples, 5);
  ok("old 'Away' samples are shown as not measured, not 0", sampleKind(samples[1]).kind === "unavailable" && sampleKind(samples[1]).score === null);
  ok("missing samples (20 s with nothing saved) are shown as a gap", runs.some((r) => r.kind === "gap" && r.count === 4), JSON.stringify(runs.map((r) => `${r.kind}×${r.count}`)));
  ok("timeline order: on screen, unavailable, gap, looking away, break", runs.map((r) => r.kind).join(",") === "on-screen,unavailable,gap,looking-away,break");
}

// ---------- Saved sessions and Focus Coach ----------
section("Saved session numbers");
const DAY = 86400000;
const now = Date.UTC(2026, 9, 6, 12);
const session = (daysAgo, usableMin, focus, extra = {}) => ({
  started_at: new Date(now - daysAgo * DAY - 3600e3 * (extra.hourOffset || 0)).toISOString(),
  tracked_seconds: Math.round(usableMin * 60 * 1.2), usable_seconds: usableMin * 60, unavailable_seconds: Math.round(usableMin * 12), break_seconds: 0,
  tracking_version: 2, focus_percent: focus, lapses: 2, best_streak_seconds: 300, ...extra
});
{
  const newer = session(1, 10, 80);
  const older = { started_at: new Date(now - 2 * DAY).toISOString(), tracked_seconds: 600, focus_percent: 50, lapses: 3 };
  ok("on-screen time uses measured time for newer sessions", focusedSeconds(newer) === 480);
  ok("older sessions (no quality info) are recognised", !hasQualityInfo(older) && hasQualityInfo(newer));
  ok("averages are weighted by measured time", averageFocus([newer, session(1, 30, 60)]) === 65);
}
section("Focus Coach: practical tips from any amount of history");
const BANNED = /stayed on task|proof|lock in|improves focus|helps you focus|you focus best|great work/i;
const textOf = (c) => [c.basis, ...c.wins, ...c.tips].map((x) => (typeof x === "string" ? x : `${x.title} ${x.text}`)).join(" ");
const titles = (c) => c.tips.map((t) => t.title).join(" | ");
const settled = { nudgesOn: true, stepsPlanned: true, timerPreset: "25-5" };
{
  const none = buildCoaching([], { nudgesOn: false }, now);
  ok("no sessions → general tips, labelled as general", none.stage === "starter" && /general/i.test(none.basis) && none.tips.every((t) => t.basis === "General tip"));
  ok("general nudge tip doesn't claim it works", /hasn’t measured/.test(textOf(none)) && !BANNED.test(textOf(none)));

  const one = buildCoaching([session(0, 25, 90)], {}, now);
  ok("one session is enough for personal tips (no 5-session minimum)", one.stage === "personal", one.basis);
  ok("the basis says how many sessions it uses", /Based on 1 session/.test(one.basis));
  ok("every tip says what it's based on", one.tips.length > 0 && one.tips.every((t) => typeof t.basis === "string" && t.basis.length > 0), JSON.stringify(one.tips.map((t) => t.basis)));

  const missed = buildCoaching([session(0, 10, 80, { tracked_seconds: 1500 })], settled, now);
  ok("camera couldn't see much of the last session → that tip comes first", /camera missed/i.test(missed.tips[0]?.title || ""), titles(missed));
  ok("…and it's based on the last session", missed.tips[0]?.basis === "From your last session");

  const gap = buildCoaching([session(6, 20, 80)], settled, now);
  ok("a long gap → a gentle restart tip with a start button", /6 days/.test(gap.tips[0]?.title || "") && gap.tips[0].action?.kind === "start", titles(gap));

  const short = buildCoaching([session(0, 4, 80, { tracked_seconds: 300 })], settled, now);
  ok("a very short last session → suggest a full 15-minute block", /last session was 5 min/.test(titles(short)), titles(short));

  const drifting = buildCoaching([session(0, 20, 60, { lapses: 8 })], { stepsPlanned: true, timerPreset: "25-5" }, now);
  const look = drifting.tips.find((t) => /looked away/i.test(t.title));
  ok("frequent look-aways with nudges off → offers nudges", look?.action?.kind === "nudges", titles(drifting));
  ok("look-away tip notes it isn't always a problem", /isn’t always a problem/.test(look?.text || ""));

  const at = (daysAgo, hour, usableMin, focus) => ({ ...session(daysAgo, usableMin, focus), started_at: new Date(Date.UTC(2026, 9, 6 - daysAgo, hour)).toISOString() });
  const times = buildCoaching([at(0, 9, 15, 85), at(1, 15, 15, 60)], settled, now);
  const timeTip = times.tips.find((t) => /highest/.test(t.title));
  ok("time of day from just 2 sessions → shown, but as an early sign", Boolean(timeTip) && /early sign/i.test(timeTip.text), titles(times));

  const lengths = buildCoaching([session(0, 50, 55, { tracked_seconds: 3000 }), session(1, 20, 80), session(2, 20, 78)], { nudgesOn: true, stepsPlanned: true, timerPreset: "45-10" }, now);
  ok("long sessions with lower estimates → suggest 25-minute blocks", lengths.tips.some((t) => /Long sessions/.test(t.title) && t.action?.value === "25-5"), titles(lengths));

  const all = [one, missed, gap, short, drifting, times, lengths];
  ok("no overclaiming wording in any tip", all.every((c) => !BANNED.test(textOf(c))), all.map(textOf).join(" ").match(BANNED)?.[0] || "");
  ok("always at least one practical tip", all.every((c) => c.tips.length >= 1));
}
{
  const enough = [session(0, 15, 82), session(1, 15, 78, { hourOffset: 2 }), session(2, 15, 80), session(3, 15, 76), session(4, 15, 81)];
  const coach = buildCoaching(enough, settled, now);
  ok("with more sessions, wins appear (e.g. studying on several days)", coach.wins.some((w) => /of the last 7 days/.test(w.title)), JSON.stringify(coach.wins.map((w) => w.title)));
  ok("personal tips say they are estimates, not conclusions", /not conclusions/.test(coach.basis));
  const { evidence, insights } = buildInsights(enough);
  ok("My progress insights still use their minimum", evidence.enough && Array.isArray(insights));
}
{
  // Time-of-day comparisons need 3 sessions and 20 measured minutes on each side.
  const at = (daysAgo, hour, usableMin, focus) => ({ ...session(daysAgo, usableMin, focus), started_at: new Date(Date.UTC(2026, 9, 6 - daysAgo, hour)).toISOString() });
  const thin = [at(0, 9, 10, 90), at(1, 9, 10, 90), at(2, 15, 10, 50), at(3, 15, 10, 50)];
  ok("a time-of-day pattern from 2 sessions per side is not reported", compareGroups(thin, timeOfDay) === null);
}

// ---------- Database fallback ----------
section("Before the database update");
ok("a missing tracking-quality column is recognised", missingQualityColumns({ code: "PGRST204", message: "Could not find the 'usable_seconds' column of 'attention_sessions' in the schema cache" }));
ok("other errors are not mistaken for it", !missingQualityColumns({ code: "42501", message: "new row violates row-level security policy" }));

// ---------- Attention model (LSTM) ----------
section("Attention model");
const modelData = JSON.parse(readFileSync(new URL("../assets/models/attention-lstm.json", import.meta.url), "utf8"));
const model = createAttentionModel(modelData);
ok("model file loads; features match the tracker's", JSON.stringify(model.features) === JSON.stringify(FEATURE_NAMES));
const asFeatures = (values) => Object.fromEntries(FEATURE_NAMES.map((name, i) => [name, values[i]]));
const asValues = (features) => FEATURE_NAMES.map((name) => features[name]);
// The check windows hold the raw readings and the person's baseline, as the app would see them.
const calibratedWindow = (check) => check.input.map((values) => asValues(calibrated(model, asFeatures(values), check.baseline)));
ok("the model reads face size, eye openness and up/down against a 20 s baseline",
  JSON.stringify(model.calibration?.features) === JSON.stringify(["face_size", "eye_open", "gaze_y", "head_pitch"]) && model.calibration.seconds === 20);
modelData.check.forEach((check, i) => {
  const input = calibratedWindow(check);
  const sameAsTraining = input.every((row, r) => row.every((value, c) => Math.abs(value - check.calibrated[r][c]) < 1e-5));
  const logit = model.logit(input);
  const probability = model.probability(input);
  ok(`check window ${i + 1}: baseline applied as in training, and matches PyTorch`, sameAsTraining && Math.abs(logit - check.focused_logit) < 1e-3 && Math.abs(probability - check.focused_probability) < 1e-4,
    `logit ${logit.toFixed(5)} vs ${check.focused_logit.toFixed(5)}`);
});
let wrongVersion = false;
try { createAttentionModel({ ...modelData, tracker_version: 1 }); } catch { wrongVersion = true; }
ok("a model trained on another tracker version is refused", wrongVersion);
let wrongSize = false;
try { createAttentionModel({ ...modelData, hidden: 12 }); } catch { wrongSize = true; }
ok("a model file with the wrong sizes is refused", wrongSize);
let wrongCalibration = false;
try { createAttentionModel({ ...modelData, calibration: { ...modelData.calibration, features: ["pupil_size"] } }); } catch { wrongCalibration = true; }
ok("a calibration naming unknown readings is refused", wrongCalibration);

const sample = modelData.check[0];
const sampleRows = calibratedWindow(sample);
const fill = (win, from = 0, count = model.size) => {
  let result = null;
  for (let i = 0; i < count; i += 1) result = win.push(asFeatures(sampleRows[i % sampleRows.length]), from + i * 120);
  return result;
};
const win = createModelWindow(model);
ok("no model score until 16 readings", fill(win, 0, model.size - 1) === null);
ok("the 16th reading gives the same score as the check window", Math.abs(win.push(asFeatures(sampleRows[15]), 15 * 120) - sample.focused_probability) < 1e-4);
ok("a gap of more than 600 ms starts again", win.push(asFeatures(sampleRows[0]), 15 * 120 + 700) === null);
win.reset();
ok("after reset the window starts again", fill(win, 0, model.size - 1) === null);
ok("a reading with a missing value is a gap", win.push(asFeatures([...sampleRows[0].slice(0, 5), null, null, null]), 2000) === null && fill(win, 3000, model.size - 1) === null);

// Calibration: 20 seconds and at least 40 readings, then the median of each calibrated reading.
const cal = createCalibration(model);
const reading = (i) => asFeatures(FEATURE_NAMES.map((name) => (name === "eye_open" ? 0.3 + (i % 5) * 0.02 : 0.5)));
let baseline = null;
for (let i = 0; i < 39; i += 1) baseline = cal.add(reading(i), i * 600); // 39 readings over 22.8 s
ok("not calibrated with fewer than 40 readings, even after 20 s", baseline === null && !cal.ready && cal.progress < 1);
baseline = cal.add(reading(39), 39 * 600);
ok("calibrated at 40 readings: the median", cal.ready && Math.abs(baseline.eye_open - 0.34) < 1e-9 && baseline.face_size === 0.5 && !("gaze_x" in baseline));
const quick = createCalibration(model);
for (let i = 0; i < 100; i += 1) quick.add(reading(i), i * 120); // 100 readings in 11.9 s
ok("not calibrated before 20 s, however many readings", !quick.ready && quick.progress > 0.5);
ok("a reading with a missing value doesn't count", createCalibration(model).add({ ...reading(0), eye_open: null }, 0) === null);
const measured = calibrated(model, reading(0), baseline);
ok("calibrated readings are differences from the baseline; the others are unchanged", Math.abs(measured.eye_open - (0.3 - 0.34)) < 1e-9 && measured.face_size === 0 && measured.gaze_x === 0.5);
const plain = createAttentionModel({ ...modelData, calibration: undefined });
ok("a model without calibration needs no baseline", createCalibration(plain).ready && calibrated(plain, reading(0), {}).eye_open === 0.3);

// Smoothing: about 3 s, switching below 40% and back above 60%.
const smooth = createScoreSmoother();
let out = smooth.next(0.95, 0);
ok("the first answer is used as it is", out.probability === 0.95 && out.focused);
for (let t = 120; t <= 600; t += 120) out = smooth.next(0.05, t);
ok("one short dip doesn't flip it: half a second of 5% still reads focused", out.focused && out.probability > 0.6);
for (let t = 720; t <= 6000; t += 120) out = smooth.next(0.05, t);
ok("a few seconds of 5% reads not focused", !out.focused && out.probability < 0.2);
for (let t = 6120; t <= 6600; t += 120) out = smooth.next(0.55, t);
ok("between 40% and 60% it keeps its last state", !out.focused);
const steady = createScoreSmoother();
let jumps = 0, last = null;
for (let i = 0, t = 0; i < 100; i += 1, t += 120) {
  const next = steady.next(i % 2 ? 0.2 : 0.9, t); // the raw answer jumping every reading
  if (last && next.focused !== last.focused) jumps += 1;
  last = next;
}
ok("an answer jumping between 20% and 90% gives a steady score and state", jumps === 0 && Math.abs(last.probability - 0.55) < 0.03);
smooth.next(0.05, 7000);
out = smooth.next(0.9, 7000 + 2500);
ok("after a break of more than 2 s it starts again from the new answer", out.probability === 0.9 && out.focused);
smooth.reset();
ok("reset starts again", smooth.next(0.2, 0).probability === 0.2);

console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL TRACKING CHECKS PASSED");
process.exit(failures ? 1 : 0);
