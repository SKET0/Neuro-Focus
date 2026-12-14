# Neuro-Focus Implementation Report

As of 14 December 2026 · Muhammad Bilal Khalid

## How to use this report with ChatGPT

This report is the single source of truth for the Phase 2 documentation of Neuro-Focus (FYP-F25-12), describing the system as it runs on 14 December 2026. Every feature listed here is built and live at https://neurofocus.site unless it is marked otherwise.

Ground rules for writing from it:

- Describe only what this report says is built. Since 14 December 2026 the trained attention model (LSTM) is the only system that scores focus; the earlier hand-set gaze and head rules no longer score it. Write it that way.
- Never claim accuracy, learning improvement or ADHD benefit beyond the numbers given here. The model results come from 13 people doing acted tasks and must be presented as preliminary.
- Attention scores are **estimates** of where the face and eyes point, not a measure of comprehension. Keep that wording.
- Neuro-Focus is a **focus monitoring system** for online classes, not a full learning-management system. Class announcements and assignments were removed in December 2026 (section *Changes from the Phase 1 proposal*); describe the system as it is now.
- The Phase 1 proposal promised a Laravel + MySQL + FastAPI system. The built system uses a different stack; the report must say so and give the reasons, not hide it.
- Use the university's final-year report template for structure (chapters listed in the last section).

Prompt to paste into ChatGPT together with this report:

```text
You are helping write the Phase 2 final-year project report for Neuro-Focus (FYP-F25-12, University of Lahore). Use ONLY the facts in the attached implementation report. Do not invent features, numbers, test results or references. Where the report says something is not done, preliminary or untested, say so plainly. Write in formal academic English, third person, past tense for work done. Follow the chapter structure I give you and ask me before adding anything the report does not support. Start with: [chapter name].
```

## Project at a glance

Neuro-Focus is a live web platform that monitors students' focus during online classes: an on-device camera tracker estimates each student's attention, and teachers see those estimates (numbers only, never video) in real time. It is built with ADHD and other neurodivergent learners in mind.

| Item | Detail |
| --- | --- |
| Project | Neuro-Focus, FYP-F25-12, Department of Software Engineering, University of Lahore, session Spring 2023–2027 |
| Team | Muhammad Bilal Khalid, Namaika Sabir |
| Live site | https://neurofocus.site (hosted on Vercel, published automatically from the `main` branch) |
| Users | Students and teachers; anyone can sign up as either (email + password, or Google) |
| Front end | Static HTML, CSS and JavaScript (ES modules), no framework |
| Back end | Supabase: Auth, PostgreSQL with Row Level Security, Realtime channels, Storage, one Edge Function (TypeScript) |
| Computer vision | Google MediaPipe Face Landmarker (478 face points + iris + head pose matrix), running in the student's browser |
| AI | Attention model = a small LSTM trained in PyTorch on recordings collected for this project and run in the browser in plain JavaScript (the main focus scorer); NeuroBuddy study assistant (Google Gemini, via an Edge Function) |
| Online classes | Zoom and Google Meet links per class; a floating focus window for students and a pop-out monitoring window for teachers during the call |
| Privacy | Video never leaves the student's device; only numbers (score, state, focus share) are sent or stored |
| Tests | 426 automated checks in 4 suites, run on every push by GitHub Actions |
| Phase 2 period | Development from 4 October 2026; submission planned for December 2026 |

## Changes from the Phase 1 proposal

The goals of the proposal were kept, but the technology changed to a browser-first design so that video never has to leave the student's computer, and in December 2026 the product was narrowed to focus monitoring. The report should present these as deliberate design decisions.

| Area | Phase 1 proposal | What was built | Why |
| --- | --- | --- | --- |
| Back end | Laravel (PHP) | Supabase (managed PostgreSQL, Auth, Realtime, Storage, Edge Functions) | Built-in authentication, real-time channels and row-level access rules; no server to run or secure |
| Database | MySQL | PostgreSQL (in Supabase) with Row Level Security | Access rules enforced inside the database, not only in page code; 14 versioned SQL updates |
| Vision | OpenCV + MediaPipe on a server | MediaPipe Face Landmarker in the student's browser | Camera frames are processed on the device; nothing visual is uploaded |
| AI prediction | FastAPI service running an LSTM | LSTM trained in PyTorch, exported to JSON, run in plain JavaScript in the browser | No video or features need to be sent to a server; no server cost; works offline once loaded |
| Training data | Not specified | A recorder page; 13 people recorded acted focused and distracted tasks | No public dataset matched the tracker's readings |
| Fairness between people | One model for everyone | 20-second per-person calibration at the start of tracking | Eye shape, posture and camera angle differ a lot between people |
| Webcam capture (FR-01) | "Continuously records live video and uses snippets" | Live camera is analysed frame by frame and never recorded or stored | Privacy: the proposal's own Objective 8 (privacy-preserving processing) |
| Teacher view | "Monitor each student's webcam" | Teachers see each student's attention score and state, never video | Privacy and bandwidth; the original wording conflicted with Objective 8 |
| Class content | Assignment upload (Table 2.2, FR-08) | Built in October 2026, then **removed from the app in December 2026**; the database tables remain but nothing reads them | Neuro-Focus was narrowed to a focus monitoring system; a full classroom (announcements, assignments) duplicated what schools already use |
| Assessments (FR-09) | Attention monitoring during assessments | Monitored assessments (multiple choice, camera required, focus saved per question) | Kept: it is monitoring, not classroom content |
| Cloud storage | Firebase or AWS S3 for session logs | Supabase Storage (private buckets) for pictures; attention stored as numbers in PostgreSQL | One provider for everything |
| Platform integration | Zoom API with web sockets | Per-class Zoom/Meet link, "Join on Zoom/Meet", a student floating focus window, a teacher pop-out window; tracking keeps running behind the meeting | Works with both Zoom and Meet without paid API plans or app-store approval |
| Admin actor | Student, Teacher, Admin | Student and Teacher only; project owners manage data in the Supabase dashboard | No admin feature was needed for the prototype |
| Teacher accounts | Not specified | Anyone can create a teacher account; teachers only see their own classes | Simple onboarding; data is still isolated per class |
| GPU training | NVIDIA RTX 3070 | A normal laptop CPU is enough (the model is small: 24 hidden units) | The model is light by design so it can run in the browser |
| Hosting | Not specified | Vercel (moved from Netlify in November 2026) | Netlify's free plan ran out of deploy credits |

Note for the report: the proposal's requirement numbering is inconsistent (in Table 2.2 FR-07 is "AI Engine" and FR-08 is "Assignment Upload", but in section 2.7 FR-07 is "Assignment Upload", FR-08 "Assessment Monitoring" and FR-09 "Platform Integration"). The next section uses the Table 2.2 numbering; pick one numbering and state it. Because assignment upload appears in the proposal, the report should state its removal as a scope change and give the reason above.

## Requirements status

Eight of the ten Phase 1 functional requirements are met and live, FR-04 (LSTM prediction) is live as the main focus scorer, and FR-08 (assignment upload) was built and then removed as a scope change.

| ID (Table 2.2) | Requirement | Status | How it is met |
| --- | --- | --- | --- |
| FR-01 | Webcam capture | Done (changed) | Camera opened in the browser on the student's click; frames analysed about 8 times a second and never recorded |
| FR-02 | Eye-gaze detection | Done | MediaPipe iris points give horizontal and vertical eye direction and eye openness |
| FR-03 | Head-pose detection | Done | Head yaw, pitch and roll from MediaPipe's face transformation matrix, plus a nose-based head turn |
| FR-04 | Attention prediction with LSTM | Live, main scorer | PyTorch LSTM trained on 13 people, run in the browser (matches PyTorch to 5 decimal places); it scores every student's focus after a 20-second calibration |
| FR-05 | Dashboard analytics | Done | Teacher live board, pop-out window, Sessions history, attendance, all-students and attendance report pages; student Home, My progress and Focus coach |
| FR-06 | Adaptive feedback | Done | Gentle nudges after 4 s looking away; "Feeling sleepy?" nudge for eyes closed; teacher board flags students to check in on |
| FR-07 | AI engine (MediaPipe) | Done | MediaPipe Face Landmarker in the browser (same as FR-02/03) |
| FR-08 | Assignment upload | Removed (scope change) | Built in October 2026; removed from the app in December 2026 to keep Neuro-Focus a monitoring system; database tables kept |
| FR-09 | Assessment monitoring | Done | Monitored assessments require the camera; focus saved per question; teacher sees it live and in results |
| FR-10 | Platform integration (Zoom, Google Meet) | Done | Class meeting link, "Join on Zoom/Meet", student floating focus window, teacher pop-out window, tracking continues behind the meeting |

Objectives (section 1.3): 1 (gaze and head pose), 3 (real-time scores), 4 (teacher dashboard), 5 (adaptive prompts), 6 (monitored assessments), 7 (Zoom/Meet) and 8 (privacy) are met. Objective 2 (LSTM) is met: the LSTM is the main focus scorer, with preliminary results from 13 people.

Non-functional requirements:

| Requirement | Status |
| --- | --- |
| Performance (real-time) | Teacher receives each student's reading about once a second; the tracker reads about 8 times a second, also in a background tab |
| Security | Supabase Auth; every table protected by Row Level Security; 263 database access checks pass |
| Reliability | Unusable camera frames are recorded as "unavailable", never as 0; offline readings are queued; sessions left open are closed automatically |
| Scalability | Supabase handles many classes; not load-tested yet (open item) |
| Usability | Guided tours for new students and teachers; plain-language labels; works on phone widths; simplified dashboards; no formal usability study yet (open item) |
| Availability | Hosted on Vercel + Supabase; a scheduled job reads the database every day so the free Supabase project stays awake (when it ran every 3 days the project still paused once, in early December, and was restored) |

## Architecture

Neuro-Focus has no server of its own: the browser does the tracking, Supabase stores and relays numbers, and outside services are only called for AI answers and meetings.

The shared doc has this as a drawn diagram. In text form:

```text
Student's browser (video stays here)
  MediaPipe face tracker   camera frames stay here; 478 points + head pose
        |
  Attention score          the trained LSTM; 8 readings a second
        |                        --saved-->  Supabase PostgreSQL + RLS (14 updates)
  Student pages            focus, classes, assessments, notes, NeuroBuddy, floating focus window
        |                        --live--->  Supabase Realtime channels (live scores, who's online)
        |
        +--- Join on Zoom/Meet opens the meeting ---> Zoom / Google Meet (tracking keeps running behind it)

Supabase (cloud)
  Auth                     email or Google sign-in
  PostgreSQL + RLS         access rules enforced in the database
  Realtime channels        ---> Teacher's browser: live board, pop-out window, attendance, assessments, history (scores only, no video)
  Storage + AI function    private pictures; NeuroBuddy ---> Google Gemini
```

The student's browser turns camera frames into scores; saved history goes to PostgreSQL and live scores go through Realtime channels to the teacher's browser. NeuroBuddy questions go through a Supabase Edge Function to Google Gemini, so no AI key is ever in the browser. Both students and teachers sign in through Supabase Auth.

## Student features

Students get a personal focus space (solo focus, notes, AI help, progress) and a class space (live sessions and monitored assessments); the camera only ever starts when they press a button.

| Feature | What the student can do |
| --- | --- |
| Sign-up and sign-in | Email + password (with confirmation email and password reset) or Google; choose Student or Teacher at sign-up |
| Home | One main action chosen from real data (back to a live session, join a live class, continue a note, start focusing); small charts (focus score, focus time this week, day streak); Today checklist; Jump back in; a Focus coach tip |
| Solo focus | Attention tracker with live score and state, focus timeline (last 2 minutes), Pomodoro-style focus timer with breaks, micro-goals (small steps), nudges and optional chime; private to the student |
| Trained model | The trained LSTM scores focus for everyone; the first 20 seconds calibrate to the student's own face ("Getting to know your face · look at your screen", nothing counted yet); the score is then averaged over about 3 seconds |
| Session summary | When a teacher ends a live session: duration, share of measured time on screen, attention over the session |
| My progress | Saved sessions for 7 days, 30 days or all time: time focused, days focused, focus score, streak, chart, session list, Focus coach |
| Focus coach | Practical tips from the student's own sessions; states what each tip is based on; never claims a technique improves focus |
| Classes | Join with a code (and password if set); each class has three tabs: Overview, Live focus and Assessments |
| Live sessions | Join when the teacher goes live; attendance taken automatically (present / late); score shared with the teacher, never video; can pause sharing or leave |
| Join on Zoom / Google Meet | One click joins the live session, opens a floating focus window and the class meeting |
| Assessments | Join a monitored assessment (camera required), answer each question once, see the correct answer when it closes, own score, own focus per question, leaderboard if enabled |
| My notes | Unlimited private notes, filed under a class or personal; formatting editor (saved as Markdown); teachers can never read them |
| NeuroBuddy (AI study assistant) | Many chats; add PDF, Word, PowerPoint, text or photos (read on the device); explanation styles; organise rough notes into a clean note; flashcards (5–20 cards) with spaced practice; 30 requests per day |
| Profile settings | Display name, built-in avatar or uploaded picture (cropped), theme (light/dark/default) and accent colour; change email or password |
| Guided tour | First-time tour of the dashboard; replay any time |

## Teacher features

Teachers monitor their classes' focus: create a class, go live, watch the class on a calm live board or a pop-out window beside the meeting, take attendance automatically, run monitored assessments and review sessions; they only ever see their own classes.

| Feature | What the teacher can do |
| --- | --- |
| Home | Live-session banner; quick actions (Go live, New assessment); class switcher with attendance, focus and students per class; "Needs your attention" list (open assessments, invites, students worth checking in with); insights and recent sessions folded away |
| Classes | Create classes with a unique join code and optional password (stored hashed); open/close joining; new code; rename; delete. Each class has five tabs: Live focus, Assessments, Students, Sessions, Settings |
| Students | Everyone who joined: online status, session status, attendance rate, average focus; remove from session, let back in, invite again, remove from class |
| Live sessions | Start/end a live session; every student on the class list is invited; sessions left open are closed automatically |
| Live focus board | One list of every student's live score and state (Focused / Mixed / Looking away / Eyes closed / Can't measure / On a break / Joined, camera off / Not joined), students who need a check first; "check in?" flag after several low readings in a row; filters; a class summary (average, split, check-ins, session time). Attention curve, check-in alerts and heat map are folded under **Trends** |
| Pop-out window | **Pop out** opens a small window that stays on top of Zoom or Meet (Document Picture-in-Picture in Chrome and Edge; a small ordinary window elsewhere): class average, how many are focused, and every student's score, lowest first; updates about twice a second |
| Sessions | Every live session with who came, how long they stayed and the class's focus; opening one shows each student's mark (editable, incl. excused), time present and focus; spreadsheet (CSV) download. Present / late (after a set number of minutes, 10 by default) / absent, taken automatically |
| Assessments | Multiple choice (2–6 choices), optional timer per question, optional leaderboard; lobby → questions → reveal → results; sees each student's camera, focus per question and answers; results with a Focus column |
| Online class link | Save a Zoom or Google Meet link per class (Settings, or "Add Zoom/Meet link" under Start live session); "Open Zoom/Meet" button |
| All students / Attendance report | Every student across classes; attendance rate = (present + late) / (present + late + absent) |
| Profile and tour | Display name, picture, email/password; guided tour |

## Attention tracking

The tracker turns each camera frame into a reading about 8 times a second (every 120 ms) on the student's device; a frame that cannot be measured is "unavailable" and never counted as 0 or as distracted.

From frame to score:

1. The camera (640×480) feeds MediaPipe Face Landmarker: 478 face points, iris points and a 4×4 head transformation matrix.
2. Each frame is checked: exactly one face, fully in view, close enough (3D eye width at least 2.5% of the frame width, allowing for head turn), eyes open enough (lid gap at least 10% of eye width).
3. A usable frame gives 8 numbers: horizontal and vertical eye direction, eye openness, signed head turn, face size, head yaw, pitch and roll.
4. Rule-based score (the default): smoothed eye direction and head turn; looking aside if the iris is outside 36–64% of the eye or the head is turned past 25% of the face width. Score = share of the last ~2 s pointed at the screen (10–100).
5. Trained-model score: after the 20-second calibration (during which nothing is counted), the last 16 usable readings go through the LSTM; the probability of being focused is averaged over about 3 seconds and only switches to "not focused" below 40% and back above 60%, so it does not flicker.
6. The reading goes to the student's screen, the saved history (one sample every 5 s) and, during a live session, to the teacher (about once a second).

| State | Meaning | Counted? |
| --- | --- | --- |
| Active · on screen | Face and eyes point at the screen | Yes, focused |
| Active · looking away | Eyes or head turned away | Yes, not focused |
| Active · eyes closed (drowsy) | Eyes shut for 3 s or more while facing the screen | Yes, not focused (score 10) |
| Unavailable | No face, more than one face, face partly out of view, too far, eyes not visible, eyes shut under 3 s | No (a gap, never 0) |
| Break | The focus timer's break | No |
| Off | Camera off | No |

Other tracking work done this phase:

- **Drowsiness:** blinks (under 0.5 s) change nothing; eyes shut 0.5–3 s = unavailable; 3 s or more = "Eyes closed". Only when the head is turned under 30° and bowed under 35°, so reading notes on a desk is not mistaken for sleep. Students get a "Feeling sleepy?" nudge; teachers see "Eyes closed".
- **Background tracking:** browsers slow hidden tabs' timers to once a second (once a minute after 5 minutes), which paused tracking when students switched to Zoom or Meet. A small web worker now keeps time for the tracker, attendance check-ins, saves, the focus timer and assessment reports, and the Supabase live connection's heartbeat also runs in a worker. Measured in Chrome with the tab hidden for 60 s: 8.3 readings a second, against 1.0 before.
- **Too-far fix:** eye width is measured in 3D and allows for head yaw, so turning the head is no longer read as "too far from the camera".
- **Saved sessions** record measured, unavailable and break time separately; the focus percentage uses measured time only.

## AI attention model (LSTM)

The trained LSTM is the main focus scorer. Tested on people it never saw, it catches distraction far more often than the old hand-set rules (68% against 26%), but it still wrongly flags about 1 in 9 focused moments (the rules about 1 in 100); more training data is the planned fix.

**Data collection.** A recorder page (https://neurofocus.site/pages/model-data.html; not linked from the app, but it links back to the main site) guides a participant through a 20-second look-at-the-screen calibration, then about 6 minutes of tasks, each done twice in random order with beeps: read a text and follow a moving dot (labelled focused); use your phone, look away and act tired (labelled distracted). It saves the 8 tracker numbers per reading to a CSV the participant downloads. No video or pictures are kept and nothing is uploaded. Participants use a code (P01, P02…), never their name, and tick a consent box. Each file records the tracker version so recordings made with different tracker rules are never mixed. Thirteen people are in the live model (P01–P13; the codes were renumbered in December 2026 so they run without gaps). The aim is 25–30 people.

**Training** (`ml/train_lstm.py`, PyTorch): windows of 16 readings (about 2 s), a new window every 4 readings; the first second of each task skipped; unusable readings are gaps, never inputs. Model: one LSTM layer with 24 hidden units and one output (probability of focused); 40 epochs, Adam, learning rate 0.005, classes weighted equally. Three training additions:

- **Calibration:** face size, eye openness, vertical gaze and head pitch are measured against the person's own median over their first 20 seconds looking at the screen (at least 40 readings).
- **Mirroring:** every window is also used left-right mirrored, so the model handles turning either way.
- **Screen edges:** while following the dot, people turned their heads only about 10°, so early models flagged anyone looking at the corner of a large screen. Every focused window is also used turned up to 12° and tilted up to 6°; a screen-edge test in the report measures this.

Testing is leave-one-person-out: each person is tested by a model trained only on everyone else, against the rules on the same windows.

**In the browser** (`scripts/tracking/attention-model.js`): the exported weights and calibration settings are run in plain JavaScript; tests confirm it gives the same output as PyTorch to 5 decimal places, applies the baseline the same way, and smooths the score as described. If the model file is missing or from another tracker version, the rules are used.

**Results (13 people, leave-one-person-out, acted tasks):**

| Measure | Trained model (as the app shows it, smoothed) | Rules |
| --- | --- | --- |
| Balanced accuracy | 78.4% | 62.6% |
| Distracted moments caught | 67.6% | 26.0% |
| Focused moments left alone | 89.3% | 99.3% |
| Focused / not-focused switches per minute | 1.6 | 2.9 |

Raw (unsmoothed) model: accuracy 77.4%, balanced accuracy 76.4%, precision 78.4%, F1 72.7%, AUC 84.1% (rules: 66.7%, 62.6%, 96.8%, 41.0%, 74.7%).

By task (raw model vs rules): read 85% vs 100%; follow the dot 85% vs 99%; use phone 61% vs 7%; look away 84% vs 66%; act tired 60% vs 10%.

Screen-edge test (focused moments with the head turned a further 10°, 15° and 20°): the model keeps 87%, 86% and 85% as focused; the rules 99%, 97% and 88%. Before the screen-edge training the model kept about 61% at 15°. The team reported that looking at screen corners is flagged far less on the live site.

Caveats to state: results vary by about ±3 points between training runs with different random starts, so differences smaller than that are not meaningful; per-person results range from 57% (P13) to 95% (P01); participants whose acted "phone" and "tired" tasks barely differed from reading (e.g. P07) are scored low because their readings look focused. These are acted tasks, not real lessons.

**Status and next steps:** collect more recordings to reach 20 people, retrain, and aim to leave focused students alone about 95% of the time. The old placeholder `backend/ai_service.py` (a FastAPI stub that only simulated a score) was removed in December, since the model runs in the browser.

## Online classes: Zoom and Google Meet

Students join a class's Zoom or Google Meet call from inside Neuro-Focus, and their attention keeps being tracked and shared while the meeting is in front; teachers can keep a pop-out window with the class's live focus beside the meeting. This meets FR-10 and Objective 7.

How it works:

1. The teacher saves the class's Zoom or Meet link (Settings → Online class, or "Add Zoom/Meet link" under Start live session). Only https links on zoom.us, zoom.com (and subdomains) or meet.google.com are accepted; the database refuses anything else, including look-alike addresses.
2. The teacher starts a live session; an "Open Zoom/Meet" button opens their own meeting, and **Pop out** on Live focus opens the teacher's monitoring window, which stays on top of the meeting.
3. Students see "Join on Zoom" / "Join on Google Meet" on the class page, the Classes live strip and the invitation notice. One click joins the live session (attendance + focus sharing) and opens a small always-on-top **floating focus window** (Document Picture-in-Picture, Chrome and Edge).
4. The student's floating window shows the tracking state and score, an "Open Zoom/Meet" button and "Leave session". In other browsers the meeting opens in a new tab instead. "Join here only" joins without the meeting.
5. Tracking continues in the Neuro-Focus tab behind the meeting (background tracking, section *Attention tracking*).

Options considered (useful for the design chapter): an official Zoom App / Meet add-on (rejected: developer approval needed and unclear camera access inside their panels); a browser extension inside the meeting page (kept as possible future work); the Zoom/Meet APIs for attendance sync (future work: may need a paid Zoom plan or a Google Workspace account).

Limits: phones are not supported (they pause background pages and block a second app from using the camera); with the Zoom desktop app on Windows some webcams work in only one app at a time, so Zoom in the browser is recommended there. Tested by the team for a few minutes in a real meeting; a test of more than 5 minutes hidden is still to be done. The teacher's pop-out was checked with simulated students; it has not yet been used in a real class.

## Database, security and privacy

All data lives in Supabase PostgreSQL across 20 tables (16 used by the app, shown in the database diagram; 4 left over from removed or older features) and 2 private file buckets; who can read or change what is enforced by the database itself (Row Level Security and checked functions), not only by the web pages.

**Tables** (useful for the ERD): `profiles`, `classes`, `class_access` (hashed join passwords), `class_members`, `class_sessions` (live sessions), `session_attendance`, `attention_sessions` and `attention_samples` (saved focus, one sample per 5 s), `student_notes` (and the older `class_notes`), `quizzes`, `quiz_questions`, `quiz_participants`, `quiz_answers`, `quiz_camera` (camera on/off reports), `quiz_focus` (focus per question), `ai_usage_limits` (30 assistant requests a day). In the app, quizzes are called **Assessments**. `class_posts`, `assignments` and `assignment_submissions` still exist from the October update but the app no longer uses them. Storage buckets: `avatars` (2 MB, pictures) and `class-files` (20 MB; held old assignment files), both private, opened only through short-lived signed links.

**Database updates** (all in `supabase/migrations/`, run in order, each safe to run again):

| Update | Adds |
| --- | --- |
| 20261001 learning_classes | Profiles, classes, membership, join codes and passwords, notes, AI usage limits |
| 20261002 attention_history_and_private_live | Saved attention sessions and samples; private live channels |
| 20261003 class_management | Remove students, open/close joining, new code, rename, delete, leave class |
| 20261004 student_notes | Many private notes per student |
| 20261005 sessions_attendance | Saved live sessions, automatic attendance, late threshold, remove from session |
| 20261006 live_workflow_hardening | Shared history tied to a live session; stale sessions closed automatically |
| 20261007 student_profiles | Avatars, theme, accent, avatar storage, teacher names for students |
| 20261008 teacher_avatars | Teacher picture visible to their students |
| 20261009 tracking_quality | Measured, unavailable and break time; unavailable samples stored as gaps |
| 20261010 class_posts_assignments | Posts, assignments, submissions, marking, private class files (no longer used by the app) |
| 20261011 class_quizzes | Live quizzes (Assessments), scoring in the database, results, leaderboard |
| 20261012 open_teacher_signup | Role chosen at sign-up; Google sign-ups can choose Teacher |
| 20261013 quiz_focus | Camera required to join/answer assessments; focus per question |
| 20261014 class_meeting_links | Zoom/Meet link per class with strict link check |

**Who sees what:**

| Data | The student | Their teacher | Classmates / other teachers |
| --- | --- | --- | --- |
| Profile name and picture | Own | Students in their classes | No |
| Attendance | Own | Their classes | No |
| Saved attention history | All of their own | Only what was shared during that teacher's live sessions | No |
| Notes | Own | No | No |
| Live scores | Sends during a live session | Receives (live board and pop-out window) | Never |
| Assessment results and focus | Own | Their classes | Never (focus is not on the leaderboard) |

**Privacy design:** no video, pictures or audio leave the device; only numbers are sent or stored; the camera starts only on the student's click; solo sessions are private; class passwords are hashed; the trained model runs on the device; the recorder keeps no video and uses participant codes; a privacy policy page (updated December 2026 for the monitoring focus) is linked from the home page. **Known limits:** live scores come from the student's browser, so a determined student could send made-up numbers; saved attendance and history are always written as the signed-in student and checked by the database.

## Testing evidence

426 automated checks in 4 suites all pass, and GitHub Actions runs them on every push to `main` (a green tick or red cross appears next to each commit on GitHub).

| Suite (in `tests/`) | Checks | What it proves |
| --- | --- | --- |
| `access-rules.test.mjs` | 263 | Runs every database update twice in an in-memory PostgreSQL set up like Supabase, then checks who can read and write what: students vs classmates, teachers vs other teachers, signed-out visitors; classes, live sessions, attendance, notes, assessments, assessment camera/focus rules, teacher sign-up, meeting links (incl. 8 look-alike links refused) |
| `tracking.test.mjs` | 122 | Frame checks: no face, two faces, out of view, too far, head turn, blinks, looking away; reading states; session numbers; saved samples; Focus coach wording; the browser LSTM against PyTorch's saved values (to 5 decimal places), calibration and the score smoothing |
| `drowsiness.test.mjs` | 22 | Eyes closed vs eyes not visible; the 0.5 s / 3 s rule; slow blinks never count; eyes-closed time counted as measured, not focused |
| `meeting-links.test.mjs` | 19 | The page's Zoom/Meet link check accepts and refuses the same links as the database |

Also tested this phase:

- **Model evaluation:** the training script reports accuracy, balanced accuracy, recall, precision, F1, AUC, per task, per person, over time (as the app shows it) and a screen-edge test, against the rules on the same windows (section *AI attention model*). Results were also compared over three random starts to measure run-to-run variation.
- **Background tracking experiment:** three timing methods compared in real Chrome with the tab hidden for 60 s: page timer 1.0 readings/s, worker timer 8.3/s, worker reading the camera 7.5/s; the worker-timer method was adopted.
- **Preview with simulated data:** the December redesign (removed sections, Assessments, pop-out window, calmer board) was checked page by page with a simulated live class, including phone width (375 px).
- **Manual checks** by the team with real accounts on the live site (sign-in, assessment camera rule, Join on Meet, drowsiness with a real camera, the trained model at screen corners, reported as much better).

Still to do for the testing chapter: a test table (test ID, requirement, steps, expected, actual, pass/fail, date) built from the above; a usability study (e.g. the System Usability Scale) with real users; a long-session test (over 5 minutes in a background tab); the teacher pop-out in a real class; load testing with many students.

## Deployment and tools

The site deploys itself: every push to the `main` branch on GitHub is published by Vercel to https://neurofocus.site within about a minute, and database changes are applied as SQL files in the Supabase dashboard.

| Tool / service | Used for |
| --- | --- |
| GitHub | Source code, version history, GitHub Actions (tests on every push; a daily job that keeps the free Supabase project awake) |
| Vercel | Hosting (from 17 November 2026; Netlify before); publishes only the website files (reports, tests, model data and database files stay private) |
| Namecheap | The neurofocus.site domain and DNS; email forwarding for contact@neurofocus.site |
| Supabase | Auth (email, Google), PostgreSQL, Realtime, Storage, Edge Function `learning-assistant` |
| Brevo | Sending sign-up, password-reset and email-change emails from no-reply@neurofocus.site (branded templates) |
| Google Cloud | "Continue with Google" sign-in |
| Google Gemini (default; Groq or OpenAI optional) | NeuroBuddy AI answers, note organising and flashcards, through the Edge Function (keys never in the browser) |
| MediaPipe Tasks Vision 0.10.14 | Face landmarks and head pose in the browser |
| PyTorch 2.8, NumPy 2.0 (Python) | Training and evaluating the LSTM |
| Chart.js | Charts on dashboards |
| PGlite + Node.js | A temporary copy of the PostgreSQL database, created only for the database tests |
| Python dev server (tools/serve.py) | Running the site locally with browser caching turned off |

Accounts and environments: local development runs at http://localhost:8000 (`python3 tools/serve.py`); the live site and local copy use the same Supabase project.

## Limitations and future work

The main limitation is evidence, not features: the attention model has acted data from 13 people, and there is no usability study or long-session test yet.

Limitations to state honestly in the report:

- **Model data:** 13 people, acted tasks, not real lessons; it still wrongly flags about 1 in 9 focused moments; weakest on tiredness and phone use when posture barely changes; results move about ±3 points between training runs.
- **What is measured:** scores estimate where the face and eyes point. Looking away is not proof of distraction (a student may be thinking or reading notes), and looking at the screen is not proof of understanding.
- **Calibration:** the trained model assumes the student looks at the screen for the first 20 seconds; a student who looks away then gets a wrong baseline; posture changes after calibration lower accuracy.
- **Trust:** live scores come from the student's browser and could be faked by a determined student; attendance and saved history are checked by the database.
- **Devices:** a laptop or desktop webcam in Chrome or Edge is needed for the full experience; phones are not supported during Zoom/Meet calls; the Zoom desktop app on Windows may block a second camera user; the teacher pop-out stays on top only in Chrome and Edge.
- **Background tabs:** proven for 60 s hidden in Chrome on macOS and a few minutes by the team; longer periods, minimised windows and other browsers still need testing.
- **Lighting, glasses and camera quality** affect tracking; frames that cannot be measured are shown as unavailable rather than guessed.
- **No admin role** and no load testing with many simultaneous students.
- **Free tiers:** the Supabase free project can pause (it did once in early December, when the keep-awake job ran every 3 days; it now runs daily); the AI assistant has daily limits.

Future work: more recordings, growing the model's data from 13 to 20 people, to cut its wrong flags (aim: leave focused students alone about 95% of the time); slowly updating the baseline while a student is clearly focused (posture drift); Zoom/Meet attendance sync through their APIs; a browser extension that shows Neuro-Focus inside the meeting page; teacher insight linking assessment focus to correct answers; a usability study; splitting the largest code files before the viva.

## Recent changes log

Phase 2 development ran from 4 October 2026; since mid-November the work went into the trained model and narrowing the product to focus monitoring.

| Date | Change | Summary |
| --- | --- | --- |
| 12 Dec 2026 | Focus monitoring redesign | Announcements and assignments removed; quizzes renamed Assessments; teacher Pop out window; Live focus board as one calm list with Trends folded away; homepage, privacy page and README updated |
| 14 Dec 2026 | Trained model is the only scorer | Hand-set gaze and head rules removed from scoring; the beta switch removed; tracking starts with a 20-second calibration; future goal 20 people |
| 14 Dec 2026 | Model on 13 people | A 13th recording added; participant codes renumbered P01–P13 without gaps |
| 4 Dec 2026 | Database restored | The free Supabase project paused between 28 Nov and 2 Dec and was restored; a 13th recording checked |
| 17 Nov 2026 | Model on 12 people | Two more people added; results compared across several training runs |
| 17 Nov 2026 | Screen-edge fix | Training with turned and tilted copies of focused windows; screen-edge test; confirmed on the live site |
| 17 Nov 2026 | Hosting moved to Vercel | Netlify's free deploy credits ran out; domain settings moved; HTTPS on neurofocus.site |
| 16 Nov 2026 | Trained model live (beta) | Opt-in switch; 20-second calibration; score smoothed over about 3 s; trained on 10 people at the time |
| 16 Nov 2026 | Recorder updates | 20-second calibration step; links to the main site |
| 16 Nov 2026 | Simpler dashboards | Teacher class cards, one Sessions tab (Attendance and History merged), less text; student pages to match |
| 15 Nov 2026 | Drowsiness detection | Eyes closed 3 s+ while facing the screen counts as not focused; sleepy nudge; "Eyes closed" for teachers |
| 15 Nov 2026 | Zoom / Google Meet integration | Class meeting link, Join on Zoom/Meet, floating focus window, easy-to-find link button |
| 15 Nov 2026 | Background tracking | Tracker, check-ins, saves, timer, quiz reports and live connection keep running in hidden tabs |
| 15 Nov 2026 | Clean-up and automatic tests | Unused files removed; tests run on every push |
| 15 Nov 2026 | Quiz attention monitoring | Camera required for quizzes; focus per question for teachers and students |
| 15 Nov 2026 | Open teacher sign-up | No manual approval; the role is chosen at sign-up (also via Google) |
| 15 Nov 2026 | Tracker accuracy fixes | 3D eye width and head-angle allowance: turning the head no longer reads as "too far"; mirrored training data |
| 15 Nov 2026 | Reliability | Clear sign-in message when the server can't be reached; job keeping the Supabase project awake |
| 14 Nov 2026 | Attention model pipeline | Data recorder page with richer tracker readings; LSTM training and evaluation script |
| 10 Nov 2026 | Clean-up | Unused code and styles removed |
| 14 Oct 2026 | Class pages and live board | Class pages, live classroom board, end-of-session summaries; Solo focus layout; branded emails |
| 13 Oct 2026 | Privacy policy | Privacy policy page linked from the home page |
| 12 Oct 2026 | Deployment and NeuroBuddy dock | Live at neurofocus.site on Netlify; floating NeuroBuddy chat; teacher Home rework, shared sidebar and tours; Phase 2 report draft started |
| 10 Oct 2026 | Neuro-Focus v2 | Tracking quality (unavailable is not zero), class posts, assignments and quizzes |
| 7 Oct 2026 | Classroom hub | Class/solo separation, posts and assignments, quizzes |
| 5–6 Oct 2026 | Dashboards | Student Home, profiles and themes, Focus coach, teacher Home, tracking reliability, Google sign-in messages |
| 4 Oct 2026 | Start of Phase 2 code | Project set-up |

## What to write next

The October working draft was out of date (it called the LSTM a simulated stub and described posts and assignments) and was removed from the repository in December; it is still in the Git history. Write each chapter from this report.

| Report chapter | Feed it from these sections | Notes |
| --- | --- | --- |
| 1 Introduction (purpose, objectives, existing solutions, gap analysis) | Project at a glance; Requirements status | Present it as a focus monitoring system for online classes; existing-solutions comparison still needs real references |
| 2 Software Requirement Specification | Requirements status; Changes from the proposal | State the FR numbering used; update FR-01 wording (no recording); explain the FR-08 removal |
| 3 Use Case Analysis | Student features; Teacher features; Online classes | Actors: Student, Teacher (no Admin); Zoom/Meet as external systems |
| 4 Design | Architecture; Attention tracking; Database; AI model | Diagrams needed: architecture, ERD, sequence for a live session and for Join on Meet, tracker state diagram, model pipeline |
| 5 Testing | Testing evidence; AI model results | Build the test table; add usability and long-session tests if time allows |
| 6 Tools and Techniques | Deployment and tools | |
| 7 Summary and Conclusion | Requirements status; Limitations | |
| 8 User Manual | Student features; Teacher features; Online classes | Fresh screenshots from the live site (the December redesign changed most screens) |
| 9 Lessons Learnt and Future Enhancements | Changes from the proposal; Limitations and future work | Stack change, privacy-first design, narrowing to monitoring, background-tab problem, data collection, hosting move |

Open questions for the team:

- [ ] Confirm with the supervisor/coordinators that the stack change (Supabase instead of Laravel/MySQL/FastAPI) is accepted and how to present it.
- [ ] Confirm how to present the removal of assignment upload (FR-08 in the proposal's Table 2.2).
- [ ] Ask whether Zoom/Meet attendance sync through their APIs is expected, or whether the floating window and teacher pop-out meet FR-10.
- [ ] Collect more recordings (aim 20 people) and decide whether the final report uses the 13-person results or a later retrain.
- [ ] Decide whether to run a short usability study (e.g. System Usability Scale) with recording participants.
- [ ] Take screenshots of each main screen for the user manual and design chapters.
- [ ] Confirm title-page details (supervisor, IDs, submission date).
