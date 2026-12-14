# Neuro-Focus

A student-centered classroom prototype built with static HTML/CSS/JavaScript, Supabase Auth/Postgres, and a Supabase Edge Function for OpenAI-powered study support.

## Local setup

1. Create a Supabase project.
2. In **Project Settings → API**, copy the project URL and the publishable key (or legacy anon key) into `scripts/services/supabase-client.js`.
   - These browser credentials are public by design. Never put a `service_role` key in browser code.
3. Apply `supabase/migrations/20261001000000_learning_classes.sql` in the Supabase SQL Editor, or install the Supabase CLI and run:

   ```sh
   supabase login
   supabase link --project-ref awklqioisiiyaqixnnbl
   supabase db push
   ```
4. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:8000` and add `http://localhost:8000/**` and `http://127.0.0.1:8000/**` to **Redirect URLs** (plus `http://localhost:8001/**` etc. if you run extra test ports). Email confirmation, password reset and Google sign-in links only return to addresses on this list.
5. From the project folder, start the included dev server. It serves the project root and turns off browser caching so your edits always show up:

   ```sh
   python3 tools/serve.py
   ```

   Then open `http://localhost:8000`. Do not use `file://`; ES modules and camera access require localhost or HTTPS. To run several test accounts side by side, add ports: `python3 tools/serve.py 8000 8001 8002`.

## Live site (https://neurofocus.site)

The site is hosted on **Vercel** (free Hobby plan), which publishes `main` automatically on every push. `vercel.json` tells it to publish only the website files (`index.html`, the redirect pages, `pages/`, `scripts/`, `styles/`, `assets/`) and adds two security headers; the report drafts, backend, database, Supabase project files, ML training, tests and tools are never public. The tests run separately on GitHub (`.github/workflows/tests.yml`): a red cross on a commit means a check failed, but Vercel still publishes it, so fix it straight away. (Until November 2026 the site was on Netlify, whose free plan allows only about 20 publishes a month.)

The domain is registered at Namecheap and its DNS stays there (**Advanced DNS**), so the email records below are untouched. For the website: an **A record** at `@` → `216.198.79.1` and a **CNAME** `www` → `913f0342c5850a76.vercel-dns-017.com` (the values Vercel shows under **Project → Settings → Domains**). On Vercel, `neurofocus.site` is the primary address (connected to Production) and `www.neurofocus.site` redirects to it with a 308. Vercel's own address for the project is `neuro-focus-ashy.vercel.app` (`neuro-focus.vercel.app` belongs to someone else).

For sign-in and NeuroBuddy to work on the live site:

- **Supabase → Authentication → URL Configuration:** Site URL `https://neurofocus.site`; Redirect URLs also include `https://neurofocus.site/**` (keep the localhost entries for development).
- **Google Cloud Console:** nothing to add for the domain. Google only ever returns people to Supabase (`https://awklqioisiiyaqixnnbl.supabase.co/auth/v1/callback`, already an Authorized redirect URI), and Supabase sends them on to the site. For anyone (not just listed test users) to sign in with Google, the app's **Google Auth Platform → Audience → Publishing status** must be **In production**.
- **Supabase → Edge Functions → Secrets:** `APP_ORIGIN` = `https://neurofocus.site` (localhost stays allowed).

**Email.** Sign-up confirmations, password resets and email changes are sent by **Brevo** (free plan, 300 a day) as `Neuro-Focus <no-reply@neurofocus.site>`, set in **Supabase → Authentication → Emails → SMTP Settings**: host `smtp-relay.brevo.com`, port `587`, username = the **Login** on Brevo's **Settings → SMTP & API → SMTP** tab (ends in `@smtp-brevo.com`, not the account email), password = an **SMTP key** (starts `xsmtpsib-`; an `xkeysib-` API key fails with `535 Authentication failed`). The domain is authenticated in Brevo with a Brevo-code TXT record at `@`, DKIM CNAMEs `brevo1._domainkey` and `brevo2._domainkey`, and a DMARC TXT record at `_dmarc` (Namecheap → Advanced DNS). Brevo needs no MX record, so it doesn't interfere with incoming mail: `contact@neurofocus.site` (the address on the privacy policy) is forwarded by Namecheap's free email forwarding (**Domain → Redirect Email**). If an email doesn't arrive, **Supabase → Logs → Auth** shows the SMTP error and **Brevo → Transactional → Logs** shows delivery.

**Email design.** The branded emails are in `supabase/templates/` and are pasted into **Supabase → Authentication → Emails → Templates** (Supabase keeps its own copy, so edit the file, then paste it again): **Confirm signup** (`confirm-signup.html`, subject `Confirm your Neuro-Focus account`), **Reset Password** (`reset-password.html`, `Reset your Neuro-Focus password`) and **Change Email Address** (`change-email.html`, `Confirm your new email for Neuro-Focus`). The app doesn't send the Invite, Magic Link or Reauthentication emails, so those keep Supabase's defaults.

## Project layout

```
index.html                 Home page (project root)
login.html, student.html,  Small redirects to pages/, so old links and emailed
teacher.html               sign-in / reset links keep working
pages/                     login.html, student.html, teacher.html, model-data.html (attention model recorder)
styles/                    Shared stylesheets (each page also has its own inline styles)
scripts/
  auth/                    Login page (auth.js) and dashboard sign-in guard (auth-guard.js)
  home/                    Home page behaviour
  student/                 Student dashboard: classes, focus, history, notes, NeuroBuddy chat
  teacher/                 Teacher dashboard: classes, attendance, live analytics
  tracking/                On-device attention tracker (MediaPipe)
  services/                Supabase client and the NeuroBuddy (Edge Function) API
  shared/                  Used by more than one page: live channels, Markdown, dashboard nav, 3D background
assets/images/             Images
assets/models/             Trained attention model (attention-lstm.json)
ml/                        Attention model training (train_lstm.py); recordings go in ml/data/ (not committed)
backend/                   Optional Python prediction service (not used by the web app yet)
tools/                     Local dev server
supabase/                  Supabase config, Edge Functions and SQL migrations
tests/                     Automated tests: tracker rules, drowsiness, meeting links and database access rules
.github/workflows/         Tests on every push; keeping Supabase awake
```

## Sign-in options: Google and password reset

The login page has **Continue with Google**, **Forgot password?** and a confirm-password box on sign-up.

**Password reset** works once the Redirect URLs above are set. Supabase emails a link that opens `pages/login.html?mode=reset`, where the person chooses a new password. Supabase's built-in email sender only sends a few emails per hour; the live site uses Brevo instead (see **Live site** above).

**Continue with Google** needs a one-time setup (until then the button explains that it isn't turned on):

1. In [Google Cloud Console](https://console.cloud.google.com/), open **APIs & Services → OAuth consent screen**, choose **External**, and fill in the app name and support email. While the app is in *Testing*, add the Gmail accounts that may sign in under **Test users**.
2. Go to **Credentials → Create credentials → OAuth client ID → Web application**.
   - **Authorized JavaScript origins:** `http://localhost:8000` (and any other addresses you use).
   - **Authorized redirect URIs:** `https://awklqioisiiyaqixnnbl.supabase.co/auth/v1/callback`
3. Copy the client ID and client secret into **Supabase → Authentication → Sign In / Providers → Google**, turn it on and save.

People who continue with Google get an account named after their Google profile. If they picked **Teacher** on **Create account** before pressing the Google button, the new account becomes a teacher (see below); otherwise it's a student. If someone already has an email account with the same Gmail address, Supabase links the two and the account keeps its role.

## Teacher accounts

Anyone can create a teacher account: the role picked on **Create account** (Student or Teacher) is the role the account gets, with no approval step. A teacher only ever sees the classes they create and the students who join them with a code.

This needs `supabase/migrations/20261012000000_open_teacher_signup.sql`, run once in **Supabase Dashboard → SQL Editor** after the quizzes update. It is safe to run again. It:

- gives new email accounts the role picked at sign-up;
- adds `choose_teacher_role()`, which the sign-in page calls when a brand-new Google account picked Teacher. It only works on an account created in the last 15 minutes that hasn't joined a class, so an existing student can't switch later;
- turns teacher requests that were still waiting (student accounts that asked to be a teacher and haven't joined a class) into teachers.

To change an existing account's role by hand, use the Supabase SQL Editor:

```sql
update public.profiles
set role = 'teacher' -- or 'student'
where id = (select id from auth.users where lower(email) = lower('teacher@example.com'));
```

Sign out and back in after changing a role.

## Connect NeuroBuddy (free with Google Gemini)

NeuroBuddy, the student study assistant and note organizer, calls the `learning-assistant` Supabase Edge Function. The function checks the signed-in student and class membership, then calls an AI provider through its OpenAI-compatible Chat Completions API. API keys live only in Supabase Function Secrets, never in a browser file.

| `AI_PROVIDER` | Cost | Key secret | Get a key | Default model |
|---|---|---|---|---|
| `gemini` (default) | Free tier, no card | `GEMINI_API_KEY` | https://aistudio.google.com/apikey | `gemini-3.8-flash` |
| `groq` | Free tier, no card | `GROQ_API_KEY` | https://console.groq.com/keys | `openai/gpt-oss-120b` |
| `openai` (ChatGPT models) | Paid API credit | `OPENAI_API_KEY` | https://platform.openai.com/api-keys | `gpt-6-luna` |

1. **Get a free Gemini API key** at https://aistudio.google.com/apikey (sign in with a Google account).
2. **Add secrets** in **Supabase Dashboard → Edge Functions → Secrets**:
   - `GEMINI_API_KEY`: your key
   - `AI_PROVIDER` (optional): `gemini`, `groq` or `openai`; defaults to `gemini`
   - `AI_MODEL` (optional): overrides the default model, for example `gemini-3.1-flash-lite` if you hit free-tier rate limits
   - `APP_ORIGIN` (optional): your HTTPS production origin once deployed; `http://localhost:8000` is always allowed
3. **Deploy the function.** The Supabase CLI runs through `npx` (Node is required):

   ```sh
   npx supabase login
   npx supabase link --project-ref awklqioisiiyaqixnnbl
   npx supabase functions deploy learning-assistant
   ```

   Or, without the CLI: **Supabase Dashboard → Edge Functions → Deploy a new function → Via editor**, name it `learning-assistant`, paste `supabase/functions/learning-assistant/index.ts`, and keep **Verify JWT** on.

Each student account is limited to 30 NeuroBuddy requests per day (each answer or flashcard deck counts as one), and free tiers also have provider-wide per-minute limits shared by all students. **Privacy:** on Gemini's free tier, Google may use prompts and responses to improve its products (the paid tier does not). NeuroBuddy only sends the student's question, the class name, recent chat turns and the text of files the student added to that chat, and tells students to avoid personal details.

### NeuroBuddy chats, files and flashcards

- **Chats:** students start as many chats as they like (**New chat**), search, rename and delete them. Each chat can have a class for context. Chats are saved in the browser on that device (per account), like before; the old single chat per class becomes chats automatically the first time.
- **Files:** the paperclip (or drag and drop, or paste a picture) adds PDF, Word (.docx), PowerPoint (.pptx), text, Markdown or CSV files, or photos (JPG, PNG, WebP), up to 15 MB each and 5 files per chat. Files are read **on the student's device**: only their text (up to 30,000 characters each) is kept with the chat and sent with questions. Pictures are shrunk and sent with that one message; they aren't kept. Scanned PDFs have no text, so students are asked to add a photo instead. The PDF, Word and PowerPoint readers load from cdnjs the first time they're needed, checked against fixed integrity hashes.
- **Explanation style** (Direct & simple, Step by step, With examples, Short answers) is a menu in the message box, remembered on the device.
- **Flashcards:** from the chat, one of its files, or any topic, 5–20 cards. Practising works like a pile: *Got it* takes a card out, *Again* puts it back a few cards later until it’s known. The summary lists the tricky cards; those come first next time. Decks are saved with the chat.
- **Update the function** to use files and topic flashcards: redeploy `learning-assistant` (step 3 above). Version 2 of the function reads files and pictures and adds the `flashcards` task. Until it's redeployed, chats still work, flashcards from a chat or file fall back to the older 10-card quiz, and NeuroBuddy tells students it can't read files yet. Pictures need a provider that accepts images (`gemini` or `openai`; not `groq`).

## Phase 2 database update (saved history + private live channels)

Run this once. It is safe to run again.

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the whole of `supabase/migrations/20261002000000_attention_history_and_private_live.sql` and click **Run**.

It adds:

- `attention_sessions` and `attention_samples` (the ERD's Session and Attention Score): one session per tracking run and one sample every 5 seconds. Students can only write their own data; teachers can only read their own classes. Only numbers are stored, never video.
- Rules for the private live channels: a class's teacher receives live scores; its students can send them and see who is online, but never receive classmates' scores.

Optional: in **Project Settings → Realtime**, turn off **Allow public access** so only private channels are allowed.

## Phase 2 class management update

Run this once, after the update above. It is safe to run again.

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the whole of `supabase/migrations/20261003000000_class_management.sql` and click **Run**.

It lets teachers remove students, open or close joining, change the join password or code, rename and delete classes, and announce live sessions to their students. Students can leave classes, and rejoining a class they were already in always works.

## Notes update (many notes per class, formatting, quizzes)

Run this once. It is safe to run again.

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the whole of `supabase/migrations/20261004000000_student_notes.sql` and click **Run**.
3. Redeploy the assistant so answers stream in as they're written and **Quiz me** works:

   ```sh
   npx supabase functions deploy learning-assistant
   ```

   (Or paste the new `supabase/functions/learning-assistant/index.ts` into the function in the dashboard editor and deploy.)

It adds `student_notes`: each student can keep any number of notes, filed under one of their classes or kept personal. Existing class notes are copied in automatically. Students always keep their own notes, even after leaving a class, and teachers can never read them. The old `class_notes` table is no longer used by the app.

## Sessions and attendance update (master list invites, remove from session, attendance)

Run this once, after the updates above. It is safe to run again.

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the whole of `supabase/migrations/20261005000000_sessions_attendance.sql` and click **Run**.

It saves every live session (`class_sessions`) and takes attendance (`session_attendance`):

- **Students tab (master list):** everyone who has joined a class, with their attendance and average focus. Starting a live session invites the whole list automatically, including students who join the class during the session. **Invite again** re-sends the invite to a student who hasn't joined.
- **Remove from session:** takes a student out of the current live session only. Their focus stops being shared and they can't rejoin it until you press **Let back in**. They stay on the master list and are invited to the next session. **⋯ → Remove from class** is still there for taking someone off the list.
- **Attendance:** students are marked present when they join, late if they join after the class's late threshold (10 minutes by default, set in **Settings**), and absent if they never join before you end the session. Teachers can change any mark to present, late, absent or excused in the **Sessions** tab and download a spreadsheet. Attendance records keep the student's name, so they survive the student leaving the class. Students see their own attendance on their class cards.

Without this update, live sessions still work as before, but nothing is saved and attendance isn't taken.

## Live workflow update (run after the sessions and attendance update)

Run `supabase/migrations/20261006000000_live_workflow_hardening.sql` once in the SQL Editor. It is safe to run again.

- **Shared attention history is tied to the live session it came from.** The database only lets a student save class-linked history while that class has an open live session they haven't been removed from. Everything else stays personal, so teachers only ever see attention recorded during their own live sessions.
- **Sessions can't be left open forever.** The teacher's dashboard checks in every minute while live. If it was closed without pressing **End**, the session is ended at the dashboard's last activity the next time the teacher opens Neuro-Focus, and students who never joined are marked absent.

## Student profiles update (Home dashboard, Profile settings, themes)

Run `supabase/migrations/20261007000000_student_profiles.sql` once in **Supabase Dashboard → SQL Editor** (paste the whole file, click **Run**). It is safe to run again. It doesn't change any existing data.

- **Profile settings:** adds a picture or built-in avatar, a theme (`default`, `light`, `dark`) and an accent colour (`default`, `blue`, `purple`, `green`, `orange`) to `profiles`. Students change their own profile only through `update_my_profile()`, which checks every value (display names: 1–40 characters) and can never change the role. Profiles can't be edited directly.
- **Private `avatars` storage bucket** (2 MB per file; JPG, PNG or WebP). Each person can only upload, replace or delete pictures in their own folder. A picture can be viewed by its owner and by the teachers of classes the owner is in, through links that expire after an hour. It is never public.
- **`my_class_teachers()`:** lets students see their teacher's name on class cards without being able to read the teacher's profile.

Check it worked: **Storage** should now list a private bucket named `avatars`. Until this update is run, the student pages still work with the default look and initials, and Profile settings explains that saving needs the update.

What students get:
- **Home** is the page they land on after signing in, kept deliberately simple: a greeting with one main action (back to a live session they're in → join a live class → join a first class → continue a recent note → start a focus session); three small charts (focus score, focus time per day this week, day streak); **Today**, a checklist of their own steps (shared with Solo focus) plus any live class to join; **Jump back in** (latest note, NeuroBuddy chat and focus session); and the Focus coach: practical tips from whatever sessions they have, even just one (no minimum), most useful first with **Next tip** for the rest. Each tip says what it is based on ("From your last session", "From 4 sessions"), patterns from little data are marked as early signs, and tips never claim that something improves focus. With no sessions yet, general tips are shown and labelled as such. No timetable is connected, so nothing is guessed. The camera never starts until they press a button.
- **Focus session** is about the session in progress: the attention tracker, live scores, lapses and the live focus timeline, the timer and steps. **My progress** is the student's track record: finished, saved sessions, summaries, charts, date ranges and insights. A session still being recorded is left out of My progress until it is stopped; one that was never stopped (e.g. the page was closed) is marked *Unfinished*.
- **Profile settings** (account menu, or the picture on Home): display name, built-in avatars or an uploaded picture with a square crop, and theme/accent with a live preview. **Save changes** stores everything on the account; **Cancel** goes back to what is saved.
- **Sign-in and security** (in Profile settings, for students and teachers; saved on its own): change the sign-in email or password. Both ask for the current password first. A new email only takes effect after the person opens the confirmation link Supabase emails (with Supabase's default *Secure email change*, a link goes to both the old and new address; the sign-in page says when one is left). Accounts that only use Google get an emailed link to set a password instead. Nothing here needs a database update; it uses Supabase Auth. In Supabase → Authentication → URL Configuration, `…/pages/login.html` must be an allowed redirect URL (it already is if sign-up confirmation and password reset work).

The chosen theme is also remembered in the browser for that account only, so pages open in the right colours straight away. It is cleared on sign-out and ignored if a different account signs in. Teacher pages always keep the default look.

## Teacher avatars update (teacher name and picture on students' class cards)

Run `supabase/migrations/20261008000000_teacher_avatars.sql` once in **Supabase Dashboard → SQL Editor**, after the student profiles update. It is safe to run again and doesn't change any data.

- Students' class cards show their teacher's name and avatar (built-in avatar or uploaded picture).
- A teacher's uploaded picture can be viewed by the teacher and by students in that teacher's classes, through the same short-lived signed links. Nobody else can see it and it is never public. Students' pictures are unchanged: only the student and their class teachers can see them.

Until it is run, class cards show the teacher's name with initials.

## Tracking quality update (unavailable time is not zero attention)

Run `supabase/migrations/20261009000000_tracking_quality.sql` once in **Supabase Dashboard → SQL Editor**, after the earlier updates. It is safe to run again. It only adds columns and allows new sample states; no existing row is deleted or changed.

- Each saved session records how much time the tracker could actually measure (`usable_seconds`), how much it couldn't (`unavailable_seconds`: no face, more than one face, no readings) and break time (`break_seconds`). `focus_percent` is the estimated on-screen share of the measured time only.
- Samples can be saved as `Unavailable` or `Break` with no score, so gaps are stored as gaps, never as 0.
- Older sessions keep their numbers and are shown as "older method": back then, time with no face in view counted as not focused. They still appear in history and totals, but Focus Coach only uses sessions with tracking-quality information for personal suggestions.

Until it is run, the app still works: unavailable and break samples aren't saved (they show as gaps), and a session's tracked time is its measured time, so its percentage keeps the same meaning. Attendance never depends on any of this.

## Class Posts and Assignments update (removed from the app)

In December 2026 the class Posts and Assignments tabs were taken out so Neuro-Focus stays a focus monitoring system, not a full classroom. The database update below is still part of the migration history and its tables stay in place (nothing in the app reads them any more).

Run `supabase/migrations/20261010000000_class_posts_assignments.sql` once in **Supabase Dashboard → SQL Editor**, after the tracking quality update. It is safe to run again and doesn't change any existing table or row.

- **Posts:** the class's teacher publishes announcements; the class's students read them.
- **Assignments:** title, instructions, optional deadline, optional "marks out of" and an optional attachment. Students upload one file each and can replace it until the deadline. The teacher sees every submission, downloads the files and gives optional marks and feedback.
- **Privacy:** files go in the private `class-files` bucket (20 MB, documents and images only) and are only opened through one-minute signed links. A student sees only their own submission; classmates and other classes see nothing. Submitting and marking go through `submit_assignment()` and `mark_submission()`, which check membership, the deadline, the student's own folder, the file type and size, and the marks range.
- Personal notes (`student_notes`) are separate and unchanged.

Until it is run, the Posts and Assignments tabs say the update is needed; everything else keeps working.

## Class Quizzes update (shown as Assessments)

In the app these are called **Assessments**; the database, links (`#class/<id>/quizzes`) and code keep the name quizzes.

Run `supabase/migrations/20261011000000_class_quizzes.sql` once in **Supabase Dashboard → SQL Editor**, after the Posts and Assignments update. It is safe to run again and doesn't change any existing table or row.

- **Writing:** the class's teacher writes multiple-choice quizzes (2–6 choices per question) with an optional timer per question and an optional leaderboard. Drafts are invisible to students.
- **Running:** the teacher opens a lobby, students join explicitly from the Quizzes tab, then the teacher starts, reveals each answer (or lets the timer run out) and moves on (`quiz_open_lobby`, `quiz_next_question`, `quiz_close_question`, `quiz_finish`).
- **Answering and scoring:** `join_quiz()` and `submit_quiz_answer()` check class membership, that the question is the open one, the timer and the choice. Each student answers a question once (a repeat is refused, not double-counted). Scoring is done in the database: 1 point per correct answer, no speed bonus. Attention and focus scores are never used.
- **What students see:** `quiz_state()` only includes the correct answer and the answer counts once a question has closed; the class's answers are only readable by the teacher. Results are saved; `quiz_results()` gives each student their own summary, and the leaderboard only if the teacher left it on.
- Class Notes "Quiz Me" is separate and unchanged.

Until it is run, the Quizzes tabs say the update is needed; everything else keeps working.

## Quiz focus update (camera required during quizzes)

Run `supabase/migrations/20261013000000_quiz_focus.sql` once in **Supabase Dashboard → SQL Editor**, after the open teacher sign-up update, **before** the matching website code goes live (students can't join quizzes on the new site until it's run, and can't join on the old site after it's run). It is safe to run again.

- **Camera required:** students can only join a quiz and answer while their attention tracker is on. The Join button turns the camera on first, and answers are blocked (on the page and in the database) while it's off. The student's browser reports "camera on/off" every 3 seconds (`report_quiz_focus`); `join_quiz()` and `submit_quiz_answer()` need a "camera on" report from the last 15 seconds.
- **Focus per question:** the same reports carry the student's focus on the current question (on-screen and measured time, numbers only). The database only lets the numbers grow, never beyond how long the question has been open, and on-screen time can't exceed measured time. Unavailable time (face not in view) isn't counted either way, as everywhere else.
- **Teacher:** the lobby shows whose camera is off; each question shows every student's camera, focus so far and whether they've answered; the results table has a Focus column (share of measured time focused over the whole quiz).
- **Student:** a bar above the quiz shows whether the camera is on and the current reading; the summary shows their own focus overall and per question.
- **Privacy:** classmates never see each other's focus, even with the leaderboard on. Video never leaves the device. Focus never changes points.
- **Limits:** like live class scores, the numbers come from the student's browser, so a determined student could send made-up ones. The camera rule stops students from simply skipping it. Starting the camera for a quiz also records a personal focus session in the student's My progress, like any other time the tracker runs.

## Online classes update (Zoom and Google Meet)

Run `supabase/migrations/20261014000000_class_meeting_links.sql` once in **Supabase Dashboard → SQL Editor**, after the quiz focus update. It is safe to run again and adds one column (`classes.meeting_url`). Until it is run, the site works as before without meeting links.

- **Teacher:** **Settings → Online class** takes the class's Zoom or Google Meet link (https only, on zoom.us / zoom.com or meet.google.com; the database refuses anything else, including look-alike addresses). An **Open Zoom / Open Google Meet** button appears next to **Start live session**.
- **Student:** when the teacher starts a live session, the class page, the Classes live strip and the invitation offer **Join on Zoom / Join on Google Meet**. It joins the live session exactly like **Join session** (attendance, focus shared with the teacher, never video) and opens a small **floating focus window** that stays on top of the meeting (Chrome and Edge, using Document Picture-in-Picture). The window shows the tracking state and focus score, and has **Open Zoom/Meet** and **Leave session** buttons. In other browsers the meeting opens straight away in a new tab instead. **Join here only** joins without the meeting.
- **Tracking while the meeting is in front:** the tracker keeps running in the Neuro-Focus tab behind the meeting (see *Tracking in a background tab*).
- **Teacher's pop-out:** **Pop out** on the Live focus tab opens a small window that stays on top of the meeting (Document Picture-in-Picture in Chrome and Edge; a small ordinary window in other browsers). It shows the class average and every student's score, the ones to check first. It only shows what the Live focus board already has (`scripts/teacher/teacher-companion.js`).
- **Camera:** in Chrome or Edge, Google Meet or Zoom in the browser and Neuro-Focus share the camera. The Zoom desktop app works alongside on macOS; on Windows, some webcams can only be used by one app at a time, so use Zoom in the browser there. Phones aren't supported: they pause pages in the background.
- **Privacy:** nothing about the meeting is read or stored; the link is only opened. The floating window only shows what the tracker on this device reads.
- Code: `scripts/shared/meeting-links.js` (the same link check as the database), `scripts/student/meeting-companion.js` (the floating window); tests in `tests/meeting-links.test.mjs` and `tests/access-rules.test.mjs`.

## Attention model data recorder

`pages/model-data.html` (not linked from the site; live at `https://neurofocus.site/pages/model-data.html`) collects labelled data for training the attention model. A participant enters a code (not their name), agrees to the use of the data, and follows about 6 minutes of guided tasks. First they look at a dot in the middle of the screen for 20 seconds (their baseline, see below). Then come the tasks, each done twice in a random order: **read the text** and **follow the dot** (labelled focused), and **use your phone**, **look away** and **act tired** (labelled distracted). A beep marks the start and end of each task.

The page uses the same face tracker as the app (`scripts/tracking/face-model.js`, `gaze-reading.js`) at the same rate (about 8 readings a second). Each reading saves the numbers in `FEATURE_NAMES` (horizontal and vertical eye direction, eye openness, signed head turn, face size, and head yaw, pitch and roll from MediaPipe's transformation matrix), whether the face could be measured and why not, and the app's current rule-based score for comparison. **No video or pictures are kept and nothing is uploaded**: the participant downloads a CSV file and sends it to the team.

Each file also records the tracker version (`TRACKER_VERSION` in `gaze-reading.js`), which goes up whenever a reading changes meaning. `ml/train_lstm.py` skips files from an older version, so recordings made in different ways are never mixed. Version 2 measures eye width and openness in 3D, so turning the head is no longer mistaken for sitting too far from the camera.

## Training the attention model

`ml/train_lstm.py` trains a small LSTM on the recorder's CSV files and tests it against the app's current rules.

1. Put everyone's CSV files in `ml/data/`. This folder isn't committed, so recordings stay private.
2. One-time setup (Python 3.9 or newer; a normal CPU is enough):

   ```sh
   python3 -m venv ml/.venv
   ml/.venv/bin/python -m pip install -r ml/requirements.txt
   ```
3. Test, and save the model for the website:

   ```sh
   ml/.venv/bin/python ml/train_lstm.py ml/data --export
   ```

How it works: each task is cut into windows of 16 readings (about 2 seconds). Unusable readings are gaps, never inputs, the same as in the app. Each task's first second is skipped. **Calibration:** eye openness, face size and the up/down readings (`face_size`, `eye_open`, `gaze_y`, `head_pitch`) vary a lot between people and cameras, so they're measured against each person's median over their first 20 seconds looking at the screen (the recorder's calibration step; for recordings made before it existed, the first 20 seconds of the first reading task). With two people this raised balanced accuracy for someone new from about 78% to 86%. Testing is **leave one person out**: everyone is tested by a model trained only on the other people, so the results show how it does with someone new. The current rules are scored on the same windows. The results go to `ml/results/report.md` (tables ready for the report) and `results.json`. With `--export`, a final model trained on everyone is saved to `assets/models/attention-lstm.json`, including a few check windows with PyTorch's answers so the website's own LSTM code can be tested against them.

### The model in the app

`scripts/tracking/attention-model.js` runs the exported LSTM in plain JavaScript on the student's device (no library, nothing uploaded). While the model is still being tested it's **opt-in**: students switch on *Trained model (beta)* under the camera (off by default, remembered per account on that device, like Nudges and Chime). With it off, the rules score as before and the model file isn't even downloaded. With it on, when tracking starts the tracker (`eye-analyzer.js`) first calibrates: it shows *Calibrating · look at your screen* and takes the student's baseline from their first 20 seconds of readings that the rules count as looking at the screen (at least 40), kept for as long as the page is open. After that it keeps the last 16 usable readings, measured against the baseline; once it has them (about 2 seconds after tracking starts or comes back), the score is the model's probability that the student is focused, averaged over about 3 seconds: the raw answer is usually very sure either way and would jump between about 5% and 95%. It switches to not focused below 40% and back to focused above 60%, so it doesn't flicker (about 1.6 switches a minute on the recordings, against 9 unsmoothed; see *Over time* in `ml/results/report.md`). Until then, or if the model file is missing or was trained on another tracker version, the rule-based score is used as before. The same score feeds Focus sessions, saved history and the teacher's Live focus view, so readings look the same everywhere; unavailable and break time work exactly as before.

After retraining with `--export`, run the tests (`cd tests && npm test`): they check the JavaScript LSTM and calibration against the PyTorch values saved in the new file, then commit `assets/models/attention-lstm.json`. The current model was trained on thirteen people. As the app shows it (smoothed), it scores 78% balanced accuracy for someone new, against 63% for the rules: it catches 68% of distracted moments against 26%, but flags about 1 in 9 focused moments as not focused, against about 1 in 100. So it stays opt-in until more recordings are in. In the recordings people followed the dot across the screen mostly with their eyes, turning their heads only about 10°, so the first models flagged anyone turning further to look at the corner of a large screen. Training now also uses every focused window turned up to 12° and tilted up to 6° (`with_edges` in `ml/train_lstm.py`), and the report's *Screen-edge test* checks it: with the head turned a further 15°, 86% of focused moments still count as focused, up from about 61%. The full tables are in `ml/results/report.md`.

## The full class workflow

1. **Teacher creates a class** (`create_class`) and shares the join code.
2. **Student joins** (`join_class`) and appears on the teacher's master list straight away.
3. **Teacher starts a live session** (`start_class_session`): a saved session is created and everyone on the master list is invited.
4. **Student joins and tracks:** the attention tracker runs on the student's device. While they're in the session their browser checks in every 30 seconds (`check_in_session`, marking them present or late) and sends numbers only (score, state, focus) to the teacher. Video never leaves the device.
5. **Teacher receives updates** on the class's Live focus tab every second, and can remove a student from the session, let them back in or invite them again.
6. **Session ends** (`end_class_session`, or automatically after the dashboard has been gone for 15 minutes): no-shows are marked absent.
7. **Saved records:** the **Sessions** tab lists every live session (who came and the class's focus); opening one shows each student's mark, time in the session and focus, with a spreadsheet download. Students keep their own Focus history, which includes their personal tracking too.

## Eyes closed (drowsiness)

Closed eyes used to read only as *Tracking unavailable*, so a student dozing off never counted as distracted. Now, when the face is clearly in view and roughly facing the screen (head turned under 30°, nodded down under 35°) and the eyelids stay together:

- under 0.5 s (a blink): nothing changes;
- 0.5–3 s: *Tracking unavailable · Eyes closed*, not counted, as before;
- 3 s or more: **Eyes closed**, a measured reading that counts as not focused (score 10, the rules' lowest; saved and sent as Distracted). Students see "Eyes closed" and get a "Feeling sleepy?" nudge suggesting a reset or a break; teachers see "Eyes closed" on the live board.

With the head turned or bowed further (e.g. reading notes on the desk) the lids can't be judged, so those frames stay *Eyes not visible* (unavailable). Replaying the P02 recording: about 17% of "act tired" now reads as eyes closed, and none of reading, following the dot, phone use or looking away does. The rules live in `scripts/tracking/gaze-reading.js` (`LIMITS.closedYaw`, `closedPitch`, `drowsyMs`); tests are in `tests/drowsiness.test.mjs`. Recordings made with the data recorder now say `eyes-closed` instead of `eyes-not-visible` for these frames; the model's inputs are unchanged.

## Tracking in a background tab

Students often keep Neuro-Focus open behind another tab or app, such as Zoom or Google Meet. Browsers slow a hidden page's own timers to about once a second (once a minute after 5 minutes), which used to pause tracking. `scripts/shared/background-clock.js` keeps time in a small web worker instead, whose timers aren't slowed, and the page does the work on each tick. It drives:

- the attention tracker (a reading every 120 ms; in a hidden Chrome tab this kept about 8 readings a second, against 1 before),
- live-session attendance check-ins (every 30 s; gaps over 75 s don't count as attended time),
- saving a focus session's progress (every 10 s), the focus timer's countdown, and quiz camera reports (every 3 s).

Supabase's live connection sends its heartbeat from a worker too (`realtime: { worker: true }` in `supabase-client.js`), so live sessions stay connected in the background. Tested in Chrome on macOS with a tab switch of 60 seconds; longer periods, minimised windows and other browsers still need a check.

## Privacy and access rules

Enforced by the database (Row Level Security), not just by the pages:

| Data | Student | Their teacher | Classmates / other teachers |
|---|---|---|---|
| Profile name | Own only | Students in their classes | No |
| Profile picture, theme | Own (only they can change them) | Pictures of students in their classes | No |
| Teacher's name and picture | Of their own classes' teachers | — | No |
| Class membership | Own rows | Their classes | No |
| Attendance | Own rows | Their classes | No |
| Attention history and samples | All of their own | Only what was shared during that teacher's live sessions | No |
| Notes | Own | No | No |
| Live scores (realtime) | Can send in their own classes | Receives | Never receive |

`tests/access-rules.test.mjs` checks all of this against every migration in an in-memory Postgres: `cd tests && npm install && npm test`. The same tests (and the tracker tests) run on GitHub after every push (**Actions → Tests**); a red cross next to a commit means a check failed.

**Known limits:**
- Live scores are reported by each student's browser, so a student could send made-up numbers for themselves. Realtime messages can't prove who sent them, so another class member could also post numbers under a classmate's ID to the teacher's live view. Students act on "removed" messages only after checking with the database. The saved records (attendance and history) are always written as the signed-in student and checked by the database.
- Students in a class can see which (anonymous) account IDs are online in it, because Supabase presence is shared by everyone on the channel. They can't look those IDs up to find names.

## Test a teacher and a student side by side

A browser keeps one sign-in per web address, shared by all its tabs, so two tabs on `http://localhost:8000` are always the same account. Use two addresses instead:

1. Tab 1: open http://localhost:8000 and sign in as the **teacher**. Click **＋ New class**, then **Copy join code**.
2. Tab 2: open http://127.0.0.1:8000 (or a private window) and sign in as the **student**. Open **Classes**, click **＋ Join a class** and paste the code. The teacher gets a "joined" (or "rejoined") notice and the student appears on the **Students** tab with a green online dot.
3. Teacher: press **▶ Start live session**. The student gets a notice, and the class's **Live focus** tab shows a live dot.
4. Student: press **Join live session**. Their attention tracker starts and the teacher's **Live focus** tab shows their score every second. **End live session** stops sharing.

If one tab's account changes because another tab on the same address signed in or out, that tab shows a notice instead of silently acting as the other account.

## Finding your way around

- **Both dashboards share one sidebar layout:** the main pages at the top, then **Your classes** (each class in its own colour, the same everywhere, with a red dot while it is live; **+** creates or joins a class), and at the bottom the **Take the tour** card and a **Profile settings** card. The shared parts live in `styles/dashboard-layout.css`, `scripts/shared/class-colors.js` and `scripts/shared/tour.js`.
- **Students:** Home, Classes, Solo focus, My notes, My progress. NeuroBuddy is the one button in the header on every page; Profile settings is in the account menu and at the bottom of the sidebar. New students get the same kind of guided tour as teachers the first time they open Home.
- **Teachers:** Home, Classes, All students and Attendance report, then **Your classes** (every class with who's online and a live dot; **+** creates one). A running session also gets a **Live now** shortcut. New teachers get a short guided tour the first time they open Home; **Take the tour** at the bottom of the sidebar replays it. Whether it has been seen is saved on the account (auth user metadata), so it doesn't come back on another device.
- **Inside a class:** students have Overview, Live focus and Assessments; teachers have Live focus, Assessments, Students, Sessions and Settings. Arrow keys move between tabs. Teachers' Classes page shows each class as a card with its attendance, focus and students.
- The header breadcrumb shows where you are (Home / Classes / Biology / Live focus) and every part of it is a link; on phones it shows the last two parts. Old links (`#home`, `#class/<id>`, `#students`, `#attendance-report`, `#buddy`, …) still work.
- Opening a page never turns the camera on. Only **Start focus session**, **Join live session** and **Turn camera on** do. Online class links (Zoom or Google Meet) are set per class by the teacher.

## How classes and learning tools work

- Teachers create classes and get a unique join code. They can add a password; class passwords are hashed in the database and are never returned to the browser.
- Neuro-Focus is a focus monitoring system, so a class is about **Live focus** (the teacher's live monitor, with a **Pop out** window to keep beside Zoom or Meet) and **Assessments** (monitored quizzes: the camera stays on and focus is saved per question). Teachers also get **Students** (online status, session status, attendance, average focus, **Remove from session**, **Remove from class**), **Sessions** (every live session with attendance and focus; marks can be changed) and **Settings** (online class link, rename, open/close joining, late threshold, password, new join code, delete).
- Students join by code, and must also provide the password if one was set. Students already in a class can always rejoin; new students need joining to be open.
- Students share attention scores (never video) only while their teacher runs a live session in the class they are working in. Outside a live session their saved history is personal and teachers can't see it.
- A student's notes belong to their account (Row Level Security). They can file a note under one of their classes or keep it personal. Teachers do not have access to those notes.
- The tutor receives the selected class name and the student's submitted question. The note organizer receives the note's class name and the rough text the student submits; **Quiz me** receives the class name and the text of that one note. Nothing records a live class, meeting, audio, or video.
- Notes are drafts for the student to review. The experimental camera preview remains optional, local, and separate from teacher reporting.

Before using real student data, finish deployment configuration and review privacy, consent, data-retention, and applicable school requirements.
