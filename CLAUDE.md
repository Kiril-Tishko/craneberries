# Lesson Notebook

Turns English-lesson transcripts into:
1. **Student cards**: phone-sized PNGs the teacher sends to the student.
2. **A per-student report site** for the teacher: https://claude.ai/artifact/XKucktSiX3sqHTdqUBjsZD

It also holds the tools for lesson pages (`tools/lesson-page`, `tools/kids-page`; the pages themselves go on the
student site), the song pages and the real-video clip library (`docs/`, GitHub Pages) and the scripts of his private
caption index (`tools/real-video/index/`).

Student data (transcripts, lesson JSON, card images) never goes into this repo. It lives in the
Notebook's database and asset store, or on the student site (its private repo and database).

## When the user sends a transcript

The transcript is auto-generated and has no speaker labels. The teacher is a Ukrainian speaker who
teaches in English; students are mostly Ukrainian speakers. Infer who said what from context, and say so
in the teacher report. Besides English, the teacher and the students speak Ukrainian, and everything in their language is Ukrainian.
**One exception:** a student whose `brief` has `language: Russian` gets lesson pages (content file sets
`const LANG = 'ru'`), card tips and word translations in Russian, and the Russian in their recordings is real.
Never carry this over to anyone else. For everyone else, Russian- or Polish-looking fragments are transcription
errors of Ukrainian, never Russian or Polish. Some lessons are
recorded on the teacher's phone and catch mostly the teacher's voice: say so and keep the student's
mistakes list short. The teacher sometimes sends the lesson materials (slides) too.
**Where she was** (his wish): when the lesson used a page on the student site, her page recorded each screen she
had open, her taps and typed answers, with the time. Before reading a transcript, run `python3 tools/trail.py <siteCode>
<YYYY-MM-DD> --transcript <file>` in the lessons repo (attach it as for lesson pages): the transcript with her screens in
it (▸ lines: what was on the screen, what she was to say, 💡 Hint / Answer taps, "led" when he led). Use it to tell who
said what and what she was trying to say; a sentence read off the screen is not her own English.

**Students.** English: American for a student whose `brief` says so; for everyone else international English is a
bit better, but American is fine too (words and spelling). Their notes are **not in this repo, because it is public**: each
student's level, schedule, billing rule, goals, preferences and what they have covered are in the site
database, in the `brief` field of `students/<slug>` (list the `students` collection to see who there is).
- Read the student's `brief` before any work for them. When the teacher tells you something new about a
  student, update the `brief` there (short; no sensitive details such as health, family or money troubles).
- Never write a student's name or personal details in this repo: not in files, not in commit messages.
- The `brief` is for planning only. Nothing personal about a student or about the teacher (job details, goals,
  family, where they live, what they told the teacher) may appear in anything a student can see: lesson pages,
  cards, texts.
- A child's cards must be super simple and playful: set `kid: true` in the lesson JSON (bright tiles, round
  font, big pictures). About 6 words with emojis and no examples, a `qa` cheat sheet, 2–3 very short phrases
  with an emoji each, no "not X" notes and no wrong forms.

1. Write the lesson JSON (shape below) in the scratchpad, not in the repo.
2. **Ask him first** which words, phrases and sound go on the cards: AskUserQuestion, multiple choice, several
   answers allowed, your picks first (forgotten words, corrected phrases, the sound pair). The site report doesn't
   wait for his answer; the cards do. Then render only what he chose: `node tools/render-cards.js <lesson.json>
   <out-dir>`, and look at them.
3. Upload the PNGs to the artifact: Artifact tool, `asset: true`, `url`, `file_paths`. Put the returned
   ids into `cards[].asset`.
4. Write the database rows with ArtifactData `batch` (read first, then pin `if_version` on existing docs):
   - `billing/<slug>`: add `{date, kind: "lesson", n: -1}` for the lesson date unless an entry of kind
     "lesson" for that date is already there (he may have tapped "− Lesson", or marked the lesson done in the
     Schedule tab, which logs it), or the student's `brief`
     says not to log their billing. Payments come only from the teacher: add `{date, kind: "paid", n: perPayment}`
     when he tells you.
   - `students/<slug>`: create the student, or update `focus` (bump `seen`, set `status` to recurring,
     improving or fixed).
   - `lessons/<slug>-<YYYY-MM-DD>`: the lesson JSON without `studentCards`, plus `cards`.
   - `teacher/profile`: refresh `englishFocus`, `teachingFocus`, `lessonsReviewed`, `updated`.
   - `progress/<slug>`: the teacher moves units with the buttons. Read it; only if the lesson clearly
     finished the current unit and he hasn't moved it, mention it in the reply (don't move it yourself).
   - `promises/<slug>` (his wish: to follow up on what he promised, above all for the next lesson, and not forget):
     read it and `state/promises-<slug>` (his
     ticks `done{id: true}` and the ones he added himself, `added[]`), then add every new promise **he** made in this
     lesson: to talk about or do next time ("next time we'll…", "we'll definitely do more of these", "remind me to…"),
     to send ("I'll send you the song"), to check or find out. `{id, date, what, kind: next|send|other, t}`: `what`
     one short line in English (what he promised, in his words where they help), `t` = the time in the transcript.
     Leave out what the student promised, what was done in the same lesson, and anything already in the list; never
     mark one done and never write `state` (he ticks them on the page). Say the new ones in the reply, one line.
5. Add the lesson's words to the student's 📖 dictionary on the student site (his wish: after every lesson): what was
   taught on the page and on the cards; how: the lessons repo's `CLAUDE.md` (Words).
6. Send the cards to the user with SendUserFile and give them the site link.

**Text the teacher might forward to a student** (answers to a student's question, a message, a reading text)
goes in its own fenced block that contains only what the student should read: no name or label inside it
(put "Text for <name>" as a line above the block), no comments to the teacher, no "your student", no feedback.
Everything outside the block is for the teacher.
He once forwarded a whole reply to a student by mistake.

## When the user sends audio

Recordings never leave the container (work in the scratchpad; `pip install faster-whisper soundfile`, model from
huggingface.co, about 15 min per hour of audio).
- **PC + phone recordings of the same lesson**: `python3 tools/audio/lesson-audio.py <work-dir> --pc <file> --phone <file>`
  (add `--pc-is-student` when the PC recorded only the student). It lines the two up and labels every word: the teacher
  is loud on the phone, the student is almost silent there. Work from `transcript.txt` (one turn per line, S = student,
  T = teacher, PC times; ⁽NN⁾ = recognizer unsure) and tell him in one line how good it was (`quality.txt`).
- **One recording only**: `python3 tools/audio/transcribe.py <file> <scratchpad prefix>`. A phone recording catches
  mostly the teacher; a PC recording is one mixed track. No speaker labels: infer who spoke from context and say so
  in the summary. Don't guess what can't be told.
- **Whisper turns Ukrainian speech into English** (it runs with `language=en`): an English line where they spoke
  Ukrainian is the recognizer's translation, never someone's English, so never quote it as a mistake. A **Meetily
  transcript** (Parakeet) keeps the Ukrainian and catches more small slips ("she go"): when he sends one, use it for
  what was said and in which language, and Whisper's file for times.
- Then the same steps as for a transcript, with `source: "audio"`.
- Pronunciation notes for the student and the teacher: a word the recognizer got wrong or was unsure of is a hint,
  not proof. Mark it `confidence: check`.
- Chat uploads are limited to 30 MB. Speech needs no more than mono 32 kbps (an hour ≈ 15 MB).

## What the teacher asked for

- **Replies in chat are short**: say briefly what you did and give the links; don't list the lesson content.
- **Present first, test after** (his rule): as soon as a page is published, give him the link; run qa.js and
  the live checks after that, and tell him only if something is wrong (then fix it). Don't make him wait for tests.
- **Questions to him are multiple choice** (AskUserQuestion, recommended option first), never open questions in chat.
  When a request is unclear ("a review sheet": page, picture or text?), ask that way before building.
  When the options are words or phrases to teach, put a short example sentence under each one (the option's
  description: "solve" → "Can you help me solve this problem?"). At most 4 options a question: ask part by part.

- **American or international English**: per student, see **Students** above. IPA is American (/wɝk/, not
  /wɜːk/) and goes on the teacher site only: **no phonetic transcription on student cards**.
- **Student cards**: readable on a phone, no student name, no page count, no "lesson notes" caption, no homework or
  mini-task. No kicker ("Say it like this", "gotta · gonna" over the gotta and gonna boxes) and no title that repeats
  it ("Don't forget" twice): he crossed them out, so leave `kicker` and `title` empty and only a small, quiet date
  shows (cards for him keep their kicker). Such a card (no kicker, title or sub) gets a shorter top and bottom
  (`.card.lean` in render-cards.js).
- **Which cards** (a general guide, not a hard rule): after he chooses (step 2), make a "Don't forget" words card,
  "Say it like this", 3 pronunciation cards (he sends one) and anything else the lesson calls for (e.g. a picture
  cheat sheet for the main topic). He decides what to send; often just one card. Keep subtitles short or leave
  them out. Cards for him too: what to do next lesson, which words to teach, what the student got wrong.
- **Pictures first, for every student**: a card should be understood at a glance: big pictures, almost nothing
  to read (picture tiles with `grid: true`; picture rows when the words are long).
- **Review cards and review sheets: ask first**, every time, with multiple-choice questions (several answers
  allowed) about what goes on them. Never pick the content on your own.
- **Cards are a quick recap of what was said, never something the student sees for the first time.**
  - Words card ("Don't forget"): only words the student **forgot** in the lesson (asked again, couldn't recall).
  - "Say it like this": the phrases that were corrected in the lesson.
  - Brand-new words and mistakes nobody corrected go to the next lesson: a "Next lesson · Words to review" card
    for the teacher, and a short list of phrases to talk about in the chat reply (teacher only).
  - Pronunciation: give 3 card options so he can pick one, only sounds worked on in the lesson; a slip nobody
    corrected (bus said like boss) waits for the next lesson.
  For irregular verbs, show all three forms (catch – caught – caught) and put them at the end.
- **"Say it like this"**: 3–4 phrases only; plain, everyday sentences from the lesson. Skip idioms, slang and jokes
  (he removed "I was swamped", "pipe dream", "Good for him!", "I could go for some cake"). Nothing that reminds the
  student of her mistakes ("There are a lot of mistakes in my email"): keep card and page sentences positive.
- **Pronunciation card**: one pair only, with practice sentences. No extra "same sound" lists or side notes.
  Big emoji beside each word; highlight the stressed (or key) part in yellow, like `[DE]sert`.
  For A2 and below, write the mouth tips in the student's language ("Опустіть щелепу", not "Drop your jaw").
  Card tips speak to the student with «ви» ("У листі пишіть", not "пиши": his wish).
  A tip says only how to say it right, never the wrong way (he crossed out "Not «па-у-за»" on a pause card;
  "One sound: «поз». Ends in z." stayed). One word alone is fine when that word is the problem.
  Never repeat a pair the student already had (check their earlier lessons' cards and their `brief` first).
  Fast-speech forms from the lesson (let me → "lemme") are a good alternative.
- **Two sentences in one card row** (wanted / didn't want): each translation on its own line under them ("\n" in the
  `note`), never side by side (his mark-up, Dec 30). A picture shows the action itself (do the dishes = a plate under the
  tap, not a plate with a fork), and a short phrase stays on one line (`wide: true` when a tile is too narrow).
- The **full mistakes report** is for the teacher only, on the site, with timestamps and priorities.
- A **report on the teacher**: their own English (quote, better version, why) and their teaching
  (what worked, what to try next time). **Be as blunt as possible**: only the teacher reads it. Keep
  tracking the teacher's pronunciation (e.g. pan sounding like pen).
- **Reading texts**: only when he asks. Give plain text in chat, not pictures, no questions at the end.
  Stories must not describe the student's own life or retell what she told the teacher (her appointment,
  her order, a compliment she got): change the people, places and events. Use the student's target words and mostly the
  structure from their last lesson. ~80–120 words for A2 (he asked for shorter texts); shorter, or none, when the student's `brief` says so.
  Make them sound like real people talking (contractions, short replies, "Kind of", "No way"), add an occasional
  emoji, and don't end with someone laughing. Use only words the student already knows or met in lessons; a word
  she asked about but never got taught (e.g. "interrupt") stays out until it has been taught.
  The story comes first: one simple, clear plot she can retell in one sentence, with the target words in it, not a
  string of drills.
- **Song and video lessons** (e.g. "Human", "The Bridge") live in `docs/<lesson>/` (the lesson is `lesson.json`; `index.html` only loads the player) and share one player, `docs/video/player.js`
  + `player.css`, served by GitHub Pages (https://kiril-tishko.github.io/craneberries/). The player follows the real
  video clips rules below (one quiet panel, no YouTube UI, steady layout, Space / ← → / double-tap, presses count
  while loading, 1× / 0.75× / 0.5×, ⓘ for the YouTube links). Calm for A2, one small part at a time: each screen is
  one short line, its 1–2 key words with Ukrainian first, then ▶ plays just that line (the lyrics show under it, key
  words in yellow). A line with nothing to learn now gets no screen. After each part, "All together" (the lyrics
  follow the line being sung); at the end, My words (+ on a word → gap sentences with first letters).
  Choose the words to learn from the student's level and `brief`, then ask him which to teach (multiple choice,
  several answers allowed, a short example under each word); leave out words the student already knows (moment).
  More examples on a word card only when he asks (`[en, ua, ex, ex, …]`). Only the sung parts: intros, whistling,
  solos and exact repeats are left out (`skipped` in lesson.json says which).
  **He edits song pages himself** (`docs/video/edit.js`): 5 quick taps in the top-left corner; he taps a word or drags
  across a phrase in the lyrics for its Ukrainian and ⭐ Learn / Later / plain (Learn adds it to that line's screen, or
  makes a new screen), types right on the card (word, Ukrainian, examples with Ctrl+B for the gap word, note, meaning),
  ✕ a word, 🗑 a screen, sets Start / End of a line or part under the video, 🔇, Ctrl+Z / Ctrl+Y, and Save commits
  lesson.json to this branch with his GitHub key. So `git pull --rebase` before touching a lesson.json, and never
  overwrite his edits. A lesson.json keeps one line per screen (that is how the page saves it). Browsers keep
  player.js for up to 10 minutes: when a change needs the new player and the new pages together, bump `?v=` on
  player.js / player.css in every `docs/<lesson>/index.html`.
  ✕ (leaving edit mode) with unsaved changes asks: save, throw them away, or keep editing (the clips page too).
  **↻ Make again** (edit mode only, song pages and the clips page; `docs/video/remake.js`): beside each translation,
  example, note and meaning (clips page: the word's Ukrainian and each clip's note). It shows the text there now plus
  ready-made versions, and a tap keeps one. No API key and no API call (he has a Claude plan, which web pages can't
  use): the versions are written in a chat and stored as `"versions"`, groups of texts that can replace each other
  (`[text, version, version, version]`, one group per line), in lesson.json or in the clip word's file; ↻ finds the
  group that contains the text there now. **Write versions only when he asks** ("↻ versions for …"; he chose this to
  save tokens): then add a group with 3 more versions for each text he named, same rules as the original (natural
  Ukrainian, never Russian; everyday A2 American-English examples of at most 12 words with the word in `<em>` in the
  same form; notes and meanings with the same facts, reworded). The savers keep `"versions"`; `git pull --rebase`
  first, never overwrite his edits.
  **Grammar words** (a, the, is, are, do, did, to, of…): a tap says in short Ukrainian *why the word is there in that
  line*, never "we don't translate it here". A word whose reason differs by line has a gloss object:
  `"the": {"*": "usual note", "the Moskva": "note for this line", …}`: a key is words around it in a line, and the one
  that contains the tapped word wins.
  Every word under the video is tappable: **a tap underlines and translates just that word** (or says why a grammar
  word is there), also inside a yellow phrase, so every word needs a gloss (or a line note). Only phrases in
  `together` (`{"phrase as in the captions": "its Ukrainian, or empty for the learn / later one"}`) stay whole: phrasal
  verbs (listen to, pass by, pick up) and set phrases whose words alone mislead (after all, take a look, out of luck);
  splitting "I'm only human" or "make mistakes" is fine. In edit mode a dragged phrase has a Keep together switch.
  The tap bubble is solid (not click-through) and its text can be selected; tapping the same word again closes it.
  **Hard words in yellow, no card** (numb, 'til, wanna): `"yellow": [phrases]` in lesson.json
  paints them yellow wherever they are sung (line screens and All together); a tap gives their gloss.
  A video from his device in portrait (Threads, Reels) still uses the wide layout (`"tall": false`) when he wants the
  subtitles wide and easy to read (The Bridge).
  Phrases left for later (`later`) also say
  "вивчимо пізніше". Lyrics load live from lrclib.net when the page opens; never store lyrics in the repo. lrclib's
  lyrics are sometimes from another version of the song: check them against the video before building (YouTube's
  "Show transcript", the video's length); when the video is cut differently, `captions.keep` moves the lines to the
  video's times (numbers only). A 💡 Note
  (hidden until tapped) only where something is easy to miss; no "what the line means" box. Where a line isn't clear,
  its `meaning` says in one simple sentence what the author meant (not a translation, not deep); it shows under the
  note, set apart in italics. **Every tap gives the
  word's meaning in that line**: check each word against its lines, above all words with two meanings (to, in, down,
  take); a key or `later` phrase gives a word its line's meaning. Keep a translation that fits; don't polish it. A video from his
  device (`video: {type: 'file'}`) stays in his browser and its captions come in the link. `?mute` plays silently
  (for testing).
- **Real video clips** (docs/real-video/, GitHub Pages): a native speaker says the word in a real video. Our own
  YouTube player in one panel (no YouTube buttons, title or timeline; play/pause, a timeline to tap or drag, our caption
  bar; a "With context" switch (1–2 lines before and after, the caption bar follows them; the yellow part of the
  timeline shows only then; a tap = this clip only, the next clip plays without it; press and hold = it stays on for
  the next clips, a small dot on the button, until tapped off); 1× / 0.75× / 0.5×; a small volume slider beside CC (kept in the browser; on a narrow screen the speaker opens it above; not shown on iPhone / iPad, which let only their own buttons change the sound); a big "Next clip" with a small ‹ back arrow; no "Again" button: at the
  end the play button turns into ↻). A hidden second player preloads the next clip so Next starts at once; replays
  jump back instead of reloading. The caption bar keeps the height of the word's longest line, so nothing below it
  moves. No text explaining the controls and no "Speed" label: he wants it quiet; the
  YouTube Terms / Google Privacy links stay behind a faint ⓘ at the bottom. Space = play/pause wherever the focus is,
  ← → and double-tap = 1 s; pause goes on from where it stopped (a press just as the clip ends never restarts it);
  the picture is dark only before the clip starts, a paused clip is only dimmed. The clip stops when its line ends,
  before the next line.
  **The clip library** (one place for every lesson and student; a word is picked once and reused):
  - One file per word: `docs/real-video/words/<slug>.json` (slug: lowercase, letters and digits joined by "-";
    "Is that a thing?" → `is-that-a-thing`) = `{en, ua, pic, hl?, versions?, together?, gloss?, clips: [{v, s, e, line,
    note, noteUa?, around?, hidden?}]}`: v = YouTube id, s/e = where the line starts/ends (seconds; exact decimals when
    known), note = the 💡 note in English, noteUa in Ukrainian, around = `[[start, end, line], …]` 1–2 lines before and
    after (for "With context"), hidden = kept but not shown, hl = a regex for other forms of the word ("rip[- ]?off"), hlUa = the Ukrainian of a highlighted form that means
    something else (`{"that’s": "…"}` among this · these; keys in small letters with ’),
    tall = a YouTube Short (portrait; the player shows its top third at full width, where the faces are, and edit mode sets it for a /shorts/ link).
    **Slang and too-hard words say so in their tap bubble** (his wish; nothing in the captions themselves): a
    dot and a small note under the translation. `words/tags.json` = `{slang, vslang, rude, hard}` lists for the whole
    library (words and `together` phrases, written like gloss keys): slang = small red dot "сленг · можна не вчити"
    (dude, gonna, hit the road), vslang = big red dot "дуже сленгове · не вчити" (ain't, bro, dubs), rude = big red dot
    with a ring, hard = gray dot "складне · можна не вчити" (energetics, impasse). A word file's own
    `"tags": {"bad": "vslang"}` wins for its clips (`""` = nothing there). When you add clips, add their clear slang and
    far-too-hard words to tags.json.
    **Every word under a clip is tappable** like on the song pages: one word at a time (its Ukrainian; a grammar word
    says why it's there), the yellow word whole (its `ua`), `together` phrases whole. `gloss` covers every word of every
    clip's line and lines around (same shape as the song pages' gloss, context keys for grammar words), so **when you
    add a clip or its lines around, add glosses for its new words** (and `together` for phrasal verbs / set phrases).
    `words/index.json` lists them for the search: after changing word files run `python3 tools/real-video/build_index.py`
    (on his PC, which has no Python: `perl tools/real-video/helpers/index-update.pl <slug>…`). Other helpers there
    (Perl, kept in the repo because the scratchpad gets wiped): `cands.pl` (index candidates a word doesn't use yet),
    `entries.pl` (ready entries with their lines around), `frames.pl` (a numbered sheet of YouTube's timeline pictures
    to check each clip's picture without playing it, no sound), `add-clips.pl` (adds clips and glosses in the files' own
    layout; `--show` lists reused glosses to check), `gloss-context.pl` (a gloss for one line), `glosscheck.pl`.
    `words/groups.json` = the topics of the whole-library page (`[{name, pic, words: [slugs]}]`; his wish): put every
    new word in one topic (a word in none shows under "More"). On a phone the topics and
    the words each scroll sideways in one row, so the video stays near the top; a lesson's `?words` list isn't grouped.
  - The player reads them: `https://kiril-tishko.github.io/craneberries/real-video/?words=rip-off,excuse` (a lesson's
    words; `&title=…`, `&notes=ua` for Ukrainian notes, `&from=lesson` adds "← Lesson", which closes the tab). Without
    `?words` it shows the whole library; the search box finds any word in it.
  - **He edits it himself** on the page: 5 quick taps in the top-left corner open edit mode, where everything is
    edited where it is: he clicks the caption (with context: the line shown), the word, its Ukrainian, its emoji or
    the 💡 note and types; a small bar under the video has Start / End (minutes:seconds; − / + 0.1 s, then that bit plays again; ⏱ =
    where the video is now; with "With context" on, ↔ Start / ↔ End too: how far the context goes, saved as the clip's
    `ctx: [start, end]`, ↺ = back to the lines around it), 🙈 Hide, 🔇 (no sound while editing; students always have sound), Save (counts the words
    that really changed) and ⋯ (move, delete, add a clip by pasting a YouTube link with a time, lines around with their
    times, the note in the other language, other forms to highlight; while a site has no GitHub key its box comes first in the bar, and the student site, which
    keeps its own, gets it from the clip library with one tap: "Use my key from the clip library", key.html), ↻ beside the Ukrainian and the
    note (Make again, above). Entering edit mode stays on the clip that was open. Ctrl+Z / Ctrl+Y undo and redo
    every change. "Save" commits to this branch with his own GitHub key (`?mute` plays without sound, for testing).
    **In a lesson** (his wishes): what he saves reaches her open lesson at once (`clipsSaved` → live.js
    `clipword` → her clip pages take the new word file, staying on her clip; a clips screen with no clip left goes from
    her page, `Lesson.clipWord`, pages built from Dec 16 on; his page stays on it). The video keeps its size while he
    edits (the bar's messages float over its bottom for a few seconds) and comes back to full size when he leaves edit
    mode; her clip presses never move his clip while he edits.
    **Save is safe**: a word is written only over the copy his page started from; if it was changed somewhere
    else meanwhile (his phone, another tab, Claude adding clips or glosses) nothing is written, his edits stay, and it says
    "changed somewhere else: reload to get it, then edit again". One save at a time (a double tap saves once); a word
    list (index.json) that failed to save goes with the next Save; leaving edit mode by ✕ or by the 5-tap corner asks
    about unsaved changes, and undo / redo start fresh each time. A line typed in the caption with his own ↔ context goes
    to that line, not over the clip's own line. A refused time's red note goes once a time is accepted.
    **The player**: a clip stops for good when its video ends (YouTube's end) or doesn't load (the message
    stays, nothing reloads by itself); a word with no clip left (all hidden by a save, or none) stops the clip that was
    playing; times with decimals on either end count as exact; a press on ▶ / Space / the timeline before the players are ready counts (the button pulses until it
    plays); a first load gets 6 s before any nudge, and the nudges start fresh for each clip; ← ← ← quickly counts every
    step; her With context switches his range too; Follow finds her clip by its video and start (then by place); the
    word bubble goes under the word when there is no room above; the caption bar is as tall as the longest line of the
    clips shown (not hidden ones); in a lesson, ⋯ in edit mode doesn't shrink the video. **With context at once**
    (his choice): every clip loads ahead from where its context starts (`loadFrom` in app.js), so ▶ and With context both only jump
    inside what is loaded; a ▶ while it is still loading plays on silently and jumps to the clip the moment it plays.
    Tests for the clip player and the lesson engine live in the lessons repo (`node tests/run.js`, its `tests/README.md`):
    run the ones that cover a change before pushing it.
    Never test edit mode in a tab he might use: a test tab with unsaved changes can end up saved with his key. So `git pull --rebase` before touching the library, and
    never overwrite his edits.
  - **In lessons**: when a lesson page teaches words that have clips (or should), add a `{t:'clips', words:[…]}`
    screen (`tools/lesson-page`, after the part that teaches them; `notes:'ua'` for students who need Ukrainian;
    `notes:'ru'` only for a student whose `brief` asks for Russian clip notes: her words' files then carry `ru`,
    `togetherRu`, `glossRu` (same keys as `gloss`) and `noteRu` on each clip, and the player shows those; edit.js keeps
    them; her `brief` says where her clips go;
    `listen: true` = listen first: each clip starts with its caption blurred, which shows only on a tap (not when the
    clip ends: his rule);
    CC beside the timeline blurs the subtitles (a "censored" look) everywhere, every clip, screen and lesson, after a
    reload too, until it is tapped again (his rule; kept in the browser);
    inside a lesson the clip page takes the lesson's look: its colors, rounded buttons, progress dots, no box inside
    the card, and **no heading** (he crossed out the label, the phrase and its Ukrainian: the video takes that
    room, as big as the screen allows, and everything, "With context" included, stays in view with no scrolling;
    the clips change with big ‹ › arrows beside the video, on its edges on a phone, and none back on the first or
    forward on the last; no "Next clip" button there, his choice, so it isn't confused with the lesson's Next;
    a low, wide screen (a phone on its side) puts the speed under the timeline and the caption, "With context" and
    the dots beside the video; **💡 What's happening?** beside "With context" (his wish) opens the clip's 💡 note over
    the video (across the screen's bottom on a low screen; a tap closes it, so does the next clip; just 💡 on a phone); **her presses reach his page**: the clip page posts `clipsEv` to the lesson and takes `clipsCmd`, so his 👀 Follow follows her clip to her very second and speed, her With context switches his clips too, and each caption word she taps gets a small green dot on his side only (kept in her answers row as `tap:` entries, which missed-answers skips; the details: app.js, engine.html and the lessons repo's `CLAUDE.md`, "Her clips too"); **smart loading**: the
    engine loads the next clips screen ahead in the background (its first clip waits on its first frame) and keeps
    the last three, so a clips screen opens at once; a page with clips opens its connections to the library and YouTube when it loads, and the clip page asks for its files at once, not one by one (`Clips` in `engine.html`);
    `body.embed` in `docs/real-video/index.html`). On the student site the clips play right in the lesson screen, one
    word to a screen (a screen with several words becomes several). Every word on it must have a library
    file: for a missing one, create it (`en`, `ua`, `pic`, `clips: []`), add the clips if you can pick them (below),
    and otherwise say in the reply which words still need clips (found with his caption index or Caption Search,
    below, or he pastes links in edit mode). Never put student names or personal details in the library (the repo is public).
    **A clips screen with no clip left to show** (all 🙈 hidden in the library, or none yet; with `only`, none of those) is
    left out of the lesson (his wish): the engine reads the word files when the page opens, and Next, Back, the tabs and the dots go past it
    (`isGone`, `seek` in engine.html; pages built from Dec 11 on).
  - **A YouTube link with a time from him** (youtu.be/…?t=83): open it in Chrome, read the lines around that second
    (YouTube's "Show transcript"), and add the clip with exact times, the lines around it and a note.
  **How he wants clips in a lesson**: the word or phrase on its own screen as usual, then right after it one
  clips screen with `listen: true` (no subtitles until tapped), 💡 notes in Ukrainian for A2 students unless their `brief`
  says English (then the notes are simple A2 English: short sentences, everyday words), about
  3 clips a word, never many more (up to 8 a word was "kind of too much"): when the
  word's library file has more, give its clips screen `only: ['<YouTube id>', …]` (the player's `?only=`), his ★ / ♥
  picks first. Few clip screens a page (a student's `brief` may say how many). Before a lesson, suggest the words that suit clips (common in real speech, easy to hear: "Can I call
  you back?"), he picks them, then pick the clips.
  Pick the clips before the lesson, never live:
  - **He uses it as a page on his PC: http://localhost:8770** (`site.pl` + `site.html`, started hidden at
    logon by the "Caption index page" task; only this PC and, with a PIN, his phone (below) can open it; nothing is
    published): a search box with the
    same syntax, a show filter, "Copy clip entry", and how far the collector has got; `search.pl --json` feeds it.
    Its results stay a plain list (he likes that), but **each clip plays in the clip library's own player** (his wish:
    it stops at the line's end, ↻ plays the line again, With context, the caption bar, the yellow part of the
    timeline): `site.pl` serves the live `docs/real-video/index.html` + `app.js` from GitHub Pages (kept 6 hours; an
    installed copy without internet) at `/player/?words=c-<line>-<last line>-c-…-q-<words>&embed`, making that
    "word" from the index on the fly; no edit.js there, so nothing can be saved from it. **Layout (his wish,
    like Caption Search):** one video that never moves (left; on a phone, top) and the results in a list on the side
    that scrolls on its own: each a small picture of its video, channel and title, the captions **under** them, and a
    small ⧉ copy; a tap plays it, a tap on a caption line plays from that line; tabs Results / ♥ Liked. In the
    player's row with "With context": ◀ ♡ Like ▶ (no speed buttons, no arrows beside the video, no big buttons
    under it: they took too much room). Under the video, small: what plays and the clip's Start / End (− / + 0.1 s,
    ⏱ now, ↺ original; the `times` table; the clip entry uses them). **Every player for him gets a Like that is
    remembered** (his rule: "always"); here likes are `marks` of kind keep, liked clips come first in
    searches. **★ Super like** (his wish) beside ♡ Like (◀ ♡ ☆ ▶; on a phone ♡ loses its word): a like
    that comes before the others in its searches (kind super; order: ★, then ♥, then the rest; also first in ♥ Liked
    and in each phrase's group on the picks page); a second ★ makes it a plain like, ♥ takes either away. A small 🙈 on a result hides it and the same scene in other videos from every search (kind hide; Undo in place). Short scene clips rank before compilations.
    Clips he has watched (played a second, or most of a shorter line) turn a little gray in the lists (`seen` table).
    More results keeps the list where it is and adds the clips to the open player; the address keeps the clip
    he is on (`clip`, `list`, `pages`), so a reload comes back to it. 30 results a load, and the next 30 load by
    themselves when the list's end comes into view (his wish: less paging); each load asks for "30 more without the ones
    shown" (`search.pl --skip`), so a 🙈 or a like in between never skips or repeats clips. ◀ ▶ go past hidden clips.
    **With context** (his wish): a tap = this clip only, the next one plays without it; press and hold = it stays on
    for the next clips, through a new search too, until tapped off (`P.held` in site.html). The picks page does the same.
    In ♥ Liked a ★ keeps his place in the list (★ first again after a reload).
    **Typing and keys** (his wish): the search box has the cursor the moment the page opens (a small script right after
    it in site.html); nothing at the start may wait for `/api/status` or `/api/kept` (0.7-3 s), and the filter lists come
    from the last visit (`ci-filters` in his browser: names only) until the index answers. After Enter: Space = play /
    pause (pressed while it still searches, the clip starts as soon as it is there), Ctrl+→ / Ctrl+← (or ↓ ↑) = next /
    previous clip, ← → = 1 second, a letter typed anywhere = a new phrase (`keys` in site.html; also from inside the
    player). **The filters stay small** (his wish): one row with the search box, each list only as wide as what is
    picked in it; a student's `about` shows only as a tooltip. **Any forms** (a switch by the search box,
    remembered in his browser; `search.pl --forms`, `WordForms.pm`): shake = shakes, shook, shaken, shaking (irregular verbs, -s / -ed / -ing, plurals),
    didn't = did not = didnt (I'm, can't, gonna…), and up to 2 words between two words that carry meaning ("shake his
    hand"; never next to I, am, to, the…); only forms that really occur in the index. Order: ★ / ♥ first as always,
    then the phrase as typed, then with words between, then other forms. Off = exact, as before.
    **🔢 Numbers** (his wish, for teaching numbers): a list by the
    search box, or typed: `#numbers` (all, ~8 s), `#prices` `#age` `#time` `#years` `#big` `#count` `#phone` (1-4 s);
    `%NUMTALK` in search.pl = phrases that come with a number, and a line counts only with a number said near the
    phrase (a digit or a number word); the numbers are marked yellow too.
    Also **#many** (🔢 Lots of numbers: clips where numbers keep coming, the line's
    and half of the lines' around it) and **#long** (🔢 Long numbers, the longest first), ~5 s. A number's length = the
    pieces it takes to say it (1,250 = 3, 1998 = 4, $12.99 = 4, 555-1234 = 7; 100 or 3 million = 1: big, not long);
    counting (1 2 3 4) and a number said again count once; a line over 12 s counts for less (`numbers_in`,
    `dense_value` in search.pl).
    **📞 Phone calls** (his wish): a "📞 Phone calls" switch by
    the 🔢 list. With the box empty it searches `#calls`: every phone call, the most phone-like first (strong signs said
    on the phone: thanks for calling, can I speak to, who's calling, please hold, leave a message, call you back, I'm
    calling about…; weaker ones near them count too). With a phrase it keeps that phrase to phone calls (`search.pl
    --calls`; it also works with number talk): a strong sign within 6 lines, or a video that is calls all through (its
    title says phone call / on the phone / voicemail / cold calling…, or a `"calls": true` entry). His picks:
    three "first" entries in channels.json, show "Phone calls": real calls to businesses (Comcast, Verizon, restaurant
    reservations, live cold calls; `calls: true`), TV phone scenes and American teachers' phone role-plays. A chosen
    video already listed under its show (The Office, Friends) stays under it: collect.pl fetches the "first" entries'
    chosen videos first, wherever they are listed.
    **Saved ✓** (his wish: to know for a fact they are saved): every ♥, ★, 🙈, new start / end and caption line
    waits in a list in his browser (`ci-outbox`) until site.pl answers that the index has it (written, then read back);
    under the video "✓ Saved: … · time", or in red how many are not saved yet (tried every 5 s, and after a reload).
    site.pl also writes every change to `changes.jsonl` in the data folder (a second copy; backup.pl copies it).
    **His phone** on the home Wi-Fi opens it too: `http://<PC's address>:8770` and a PIN (both shown on the page),
    then a 30-day cookie; only the home network's addresses, 5 wrong PINs = 15 minutes' wait. With **Tailscale** (free,
    on his PC and phone) the same page opens from anywhere at the PC's Tailscale address (100.x.y.z or its .ts.net
    name), PIN too. The whole index never goes online (his choice: public transcripts, 1-2 GB, GitHub limits).
    **✎ Captions** (third tab; his wish): he fixes the clip that plays: types a line (✎), taps a word and moves
    it with the words before it to the line above or with the words after it to the line below, starts a new line at
    a word (✂), joins lines (⤒ ⤓), picks the clip's own line (★), ↶ ↷ / Ctrl+Z, ↺ Original. A moved word keeps its
    time (auto-captions' word times, else spread by letters), so line starts / ends follow; the player shows each
    change at once. The editor is `docs/real-video/picks/caps.js` (shared with the picks page; `--install` copies it);
    edits are the `caps` table (per clip, never the index's own lines), and every page, search and the sync use them
    (`clip_views` in CaptionIndex.pm).
  - **His picks online**: every clip he ♥ liked, re-timed or whose captions he fixed is in
    `docs/real-video/picks/picks.json` (one clip per line: `id` = its line in his index, `q` = the phrase he searched,
    `liked`, `super` (★: his favourite for that phrase), `timed`, `edited`, `v`, `s`, `e` (his times), `s0` / `e0` (the clip line's own), `line`, `around` (his
    fixed lines when `edited`; `orig` = the index's), `channel`, `show`, `title`, `kind`, `at`). The hidden
    "Caption index sync" task (`sync.pl`) keeps it the same as his PC **both ways**, the newer change winning per clip.
    **https://kiril-tishko.github.io/craneberries/real-video/picks/** plays them in our own player (it stops at the
    line's end, With context, ◀ ♡ Like ☆ ▶) and saves ♥, ★, Start / End and ✎ Captions (same editor) to picks.json with
    his GitHub key (the clip editor's, same site); a song's lines stay on his PC, so they are fixed there only.
    **To put his picks into a lesson**: read picks.json (the phrase he searched tells which word it is for), take `v`,
    `s`, `e`, `line`, `around` as they are (his fixes included) into that word's file in `words/`, then the note and
    glosses as usual; never edit picks.json by hand (his PC syncs it).
  - **On his PC, search the private caption index first**: `perl tools/real-video/index/search.pl "what do
    you mean" [how many, default 10]` prints results like the Caption Search tool (channel, title, youtu.be link with
    the time, exact start and end, the line with two before and after; plus `words` times where YouTube gave them,
    human or auto captions, and an online check that drops gone videos), with no daily limit. `--page 2`, `--human`
    (uploaded captions only, exact text), `--forms` (any forms, as on the page), `--channel office,friends`, `--not snl`, `"a | b"` (either), `"call ~3
    back"` (near), `"tire*"`; `--channels` lists them; `--clip` adds each result's ready clip entry for `words/`
    (`v`, `s`, `e`, `line`, `around`; write the note after watching). A scene found in several videos (a compilation
    and its own clip) shows once, with "same scene also in …". **A student's favorite show**: `--show breaking-bad`
    gives clips from that show only (`--shows` lists them and how much of each is in). To add a show, add its official
    channel to `channels.json` with `show`, `"first": true` (listed and fetched before everything else), `per`,
    `titles` and `skip` (interviews, panels, music: not scenes); official channels only, never full-episode reuploads
    (they get taken down). Breaking Bad's official channel gave only 2 videos: most of its scenes have no English
    captions. **Games** (GTA 5): an entry with `videos` (chosen ids, any length) instead of a
    channel, e.g. a fan's "all cutscenes" movie; most of them show the game's subtitles in the picture, which makes a
    clip useless, so check frames first (the video's storyboard images in its yt-dlp details) and take one without.
    GTA 5 = "The Movie (Cutscenes Only)", 3 h, good auto captions. **Songs**: `"song": true` channels (show "Songs · <artist>"). His wish:
    less of today's pop, more **legends everyone knows** (23, in channels.json) come `first`, their 80 most-viewed songs
    each: titles "<Artist> - <Song>" only, `max` 600 s (no concerts or compilations), real TV and concert performances
    allowed (the crooners have few music videos); the 14 pop artists stay in but take no new songs first. One song
    he asks for = an entry with `videos` and `"song": true` (when there is no
    official music video, the band's official audio upload, if its length matches lrclib's lyrics; then
    `collect.pl --list <key>` and `--once <id>` fetch it at once). Videos only (lyric videos have the words in the picture, audio uploads a still image; `skip` also
    drops chats, premieres and making-of videos, and applies to the queue when the collector starts; `collect.pl --drop
    <id>` takes a wrong video out of the index). Uploaded
    lyrics captions are used as they are; otherwise the words come from lrclib.net's synced lyrics, lined up with the
    auto-captions' word times (one pass over the whole song, so a chorus can't pull a line a minute off; kind
    `lyrics`); with no captions at all only when the video is as long as the record. Lyrics stay in the private index: **never in the repo**, so song
    picks go online with their times only (`song: true`, line "♪"), and a song clip goes into `words/` without its line: `line: "♪"` plus
    `song: {lrclib: <lrclib.net id>, shift: <seconds the video runs ahead of the record>}`; the player loads the
    words live from lrclib.net (they follow the line being sung, With context too). Glosses still cover every sung
    word in the clip and its context. It holds the channels he picked, nearly all American
    (`tools/real-video/index/channels.json`: sitcoms, late-night shows, YouTubers; court shows and Steve Harvey (a
    student likes them), learners' channels, movies, songs, money and job-interview channels, phone calls; each entry's
    `about` says why it is there). **His likes steer it**
    (`channel_scores` in CaptionIndex.pm): a channel's score = the share of its clips he played on the page or liked
    that he ♥ / ★ liked, pulled toward the average while there are few. In a search the channels take
    turns in order of score x the line's length (he likes short lines more); in the queue a
    channel 1.3x the average gets two videos a round, one under 0.7x (15+ clips watched) one every third round
    ("first" channels as before). It updates itself with every like. `"credit": 1.5` multiplies a channel's score
    (the court shows, Family Feud and Steve Harvey: he asked for them because a student likes them; not `first`;
    "that's for now").
    **"For:" a student** (his wish): a picker by the search box (remembered in his browser, `for=` in the address;
    `search.pl --for NAME`). The profiles are in `profiles.json` in the index's data folder, **on his PC only**
    (students' names: never in the repo, a page, a commit or picks.json): `{profiles: [{name, about, channels: [keys],
    genre: ["rock"], songs: true, level: "a1"}]}`: their channels or genre count 3x, singers 2x, and `level: "a1"`
    = very simple lines first (the 1,200 words most common in the index count as easy, kept in `easy-words.txt`; a
    line with other words, long or faster than 200 words a minute goes later) and the beginners' channels
    (`"level": "a1"` in channels.json) 2.5x. A new student's wish = a new entry there, nothing in the repo. A1 sources:
    VOA Learning English and EnglishClass101 (`first`); the children's channels (Sesame Street, PBS KIDS, Blippi, Super
    Simple Songs) are `"per": 0`: YouTube gave English captions for almost none of their videos. `"rank": "clear"` starts a channel at 1.6x the
    average (one person talking clearly to the camera, like Sydney Serena, who "says words clearly and repeats them
    sometimes"), `"low"` at 0.4x and after all the others unless liked (Good Mythical Morning: "hard to understand");
    `"per": 0` = no new videos. He likes sitcoms and one clear voice talking to the camera most (fast talk is fine).
    The index grows by itself: a hidden
    scheduled task runs `collect.pl` logged out (no cookies), each channel's longest videos first, one caption
    request a video, a 4-hour rest after every 120 (YouTube said 429 after about 160), about 400-500
    videos a day; if YouTube still pushes back it stops for hours, then goes slower. `perl tools/real-video/index/collect.pl --status` says how far it has got (`--stop`,
    `--start`). A hidden "Caption index backup" task (`backup.pl`) copies the index once a day, keeps the last 2
    (`--list`, `--restore`). After changing anything in `tools/real-video/index/`, run `collect.pl --install` so the task runs
    the new copy. Downloading captions breaks YouTube's terms (he chose it for private use), so the index
    (`~/.cache/caption-index/`) never goes in the repo, a page or a commit: only the clip lines saved in `words/`.
    **Then Caption Search** when the index has too few good matches (a rare phrase, a channel it doesn't have) and in
    a cloud chat, which can't reach the index (Dec 20, his choice: no YouGlish).
  - **Caption Search** (captionsearch.app). Its search API is open to him with a free trial key
    (5 searches a minute, 30 a day, at most 5 results a search and no next page; saving the results for
    students is fine): `perl tools/real-video/captionsearch.pl "what do you mean" [1-5]` gives each match's channel and
    video title, a YouTube link with the time, the exact start and end, and the line with up to two lines before and
    after it, with times (Caption Search added this for him and said to keep using the key), and keeps every answer
    (the same phrase again costs nothing; `--fresh` asks again; punctuation is left out because the API answers 400 to
    a comma; more than 5 a minute gets 503 "temporarily unavailable"). The first 5 are often no good (for "what do you mean": an
    audiobook, MrBeast), so search a few other phrasings that give the meaning ("what do you mean by that", "wait,
    what do you mean") rather than one phrase again.
    **The key** is in `CAPTIONSEARCH_API_KEY` or the file `~/.captionsearch-key.txt` on his PC (in a cloud chat: a
    Network secret for api.captionsearch.app in the cloud environment's settings, which the chat never sees): never in
    this repo (public), a page, a commit or a chat, never printed, never in anything a student loads. If it may have
    leaked, he asks Caption Search to revoke it.
    **From his phone**: a cloud chat does all of it (the key is a Network secret there) except watching the clips:
    say in the reply that they are unwatched, and he checks them on his phone (🙈 Hide for a bad one). Remote Control on
    his PC's session also works (the PC stays on) and can watch them.
    Without the key (or past the day's 30):
    search by hand on the site in Chrome (no scripts there): quote the phrase ("is mandatory"), `&offset=20` for the next
    page; each result has exact times and the lines around it. No accent filter either way: check the channel is
    American (sitcom clips like The Office work well).
  **Read the context before choosing a clip and before writing its note**: the lines before and after it (Caption
  Search's site and the tool show two), who is
  talking and about what. Never guess the situation from the one line.
  Choose 4–5 where the word has the lesson's meaning (another meaning is the one thing he doesn't want; swearing,
  politics and so on are fine) and watch each one in the page: a clear picture (the speaker's face or the thing, not
  a back or a far-away hall), no subtitles burned into the video, no "Video unavailable". The 💡 note (hidden until
  tapped) says in one or two very simple sentences what is happening and why the word fits; English or Ukrainian
  as above (Ukrainian for A2 unless the student's `brief` says English). Only these few lines are stored, never transcripts. Nothing skips on its own.
- **Lesson pages** (an interactive page on the student site: the student opens her own copy and he follows it
  live, 📡 Lead / 👀 Follow; build with `tools/lesson-page/`: write a
  content file like `example-content.js` in the scratchpad; `prep.py <content.js> "<Title>" <work-dir>` records
  the lines and builds `<work-dir>/page.html`; `qa.js <work-dir>` checks every screen at phone and laptop size
  (no scrolling, nothing jumps, every line has sound) and must say "no problems"; look at a few screens yourself;
  put it on the student site (next bullet); add its address to `materials/<slug>`):
  - **Page first, sound after** (his wish: the lesson right away, the audio after, and the page checked for
    nonsensical questions): build with `prep.py … --fast` (no recording, about a second; the lines use the browser's
    voice for now), put it on the student site at once and **post the link in the chat right away** (one short line),
    then keep working without waiting for him: start the recording in the background (`prep.py …` again without
    `--fast`, with `--voices`) and meanwhile **read the whole page through**: `node tools/lesson-page/review.js
    <work-dir>` prints every screen as text (prompt → answer) and flags what a machine can see (brackets, Russian
    letters, a prompt used twice, a flip whose start doesn't lead to its answer). Read it as a native speaker: is
    every question natural and clear, does each Ukrainian prompt say what its answer says, is anything nonsensical,
    ambiguous, too hard or repeated? Fix what isn't in content.js (rebuild). Run qa.js too. Then the "ask again"
    question (link in it again), his changes, and when the sound is done, publish again (add-lesson.pl, push): an
    open page loads the new copy by itself, on the same screen. Last, one line to him: sound on, and checked (all
    fine, or what you changed and why), plus any lines voice-check.json lists. Kids' pages the same way
    (`tools/kids-page`: publish the page after step 2, the sound after).
  - **Lesson pages go on the student site** (https://lessons.ukrainglish.com, private repo kiril-tishko/lessons), from
    any chat, start to finish: attach the repo (`add_repo`, push access), clone it next to this one and follow its
    `CLAUDE.md` (`perl tools/add-lesson.pl <work-dir> <siteCode> <YYYY-MM-DD>-<short-name>`; the code is `siteCode` in
    the Notebook's `students/<slug>`). Push straight to its `main`: that is his standing OK, and the push publishes the
    site. Then check the live page: the new title shows and one mp3 loads as audio (a missing page returns the site's not-found page, status 404).
    Voice: `pip install kokoro-onnx soundfile faster-whisper`, ffmpeg with rubberband, and `kokoro-v1.0.onnx`,
    `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from the kokoro-onnx GitHub release `model-files-v1.0` (voice.py). Lesson pages are never published as Claude artifacts any more (Dec 20, his choice: the student site only).
  - **Ask him first, for every student**: before building a lesson page, ask what to include with AskUserQuestion
    (multiple choice, several answers allowed): offer the parts you would pick from the student's last lessons
    (forgotten words, corrected phrases, uncorrected mistakes, one sound, saved topics, her real situations), with
    your pick first. Build only what he chose. **Her missed words open the lesson** (his choice): the words
    she missed most in Practice in her 📖 dictionary on the student site (`python3 tools/missed-words.py <siteCode>` in
    the lessons repo) go into the opening recall; offer them first in that question, with her wrong typed answers
    (`tools/missed-answers.py`). Only words she has **learned** (taught on a page): a 📖 word that only came up in talk
    stays out. Opening-recall
    sentences are as simple as possible ("Головний офіс у Чикаго.", "Заспокойся.", not "Заспокойся, все добре."). **His open promises come first** (`promises/<slug>` without a tick in
    `state/promises-<slug>`, "next lesson" ones above all): offer each one as an option, and put them in `nextLesson`.
    **Then ask again once it is finished** (his wish: every time; Dec 27: only when the page is really done, sound
    and clips in, not while they are still being made; changes he thinks of earlier he writes in the chat): ask him about what you added (anything to cut or change) and what else to add, to the lesson and to its 🏠 homework
    (AskUserQuestion, multiple choice, several answers allowed, an example under each option), then make his changes.
    **The link goes in that question's text**: the dialog hides the chat, so a link only in the reply above it is
    never seen. **And in the reply too**: a link in the dialog can't be copied, so it also goes on its own line in the
    chat.
    **"Make it fast"** = no questions, before or after: build with your own picks and give him the link.
  - **One topic per lesson** by default (e.g. "At the dentist"). When he lists the parts he wants, follow his
    order (for example: repeat old phrases → new useful phrases → change the time → grammar). Start with recall of
    earlier phrases: the Ukrainian prompt first, she says the English, then taps Answer.
  - One thing per screen, an "All together" screen at the end of each part, no scrolling.
  - **Extra drills in reserve, on every lesson page** (his wish: more of the same drill when he needs it): a part with `extra: true`
    (`{label:'More drills', extra:true, slides:[…]}`) has no tab and Next goes past it; **spare screens inside a part**:
    screens with `extra: true` at the part's end (a helper `X(screen)`; `X(screen, 'b')` starts a second set that opens
    on its own) become a small "➕ more" right after that part's tab. **Only he sees the ➕ and the ✕** (engine `IS_T`:
    his browser, `lessons-teacher`; the student never sees a reserve until he opens it, and has no ✕); a tap
    opens it ("＋ more" then, in place), ✕ puts it away again, as often as he likes; his ➕ / ✕ change the student's page
    too, with or without 📡 Lead, and her Next goes into a part he opened like any other. Once opened it **stays open on that
    page for good**, on both sides (after a reload, on his other device, her page alone later), until his ✕ (the site's
    live.js keeps it by the part's label, so keep a reserve's label when rebuilding a page). So every lesson page gets reserve drills without being asked: a spare set or two at the end of
    the main drill part (same drill, new sentences, its own "All together") and, where it fits, a "More drills" part
    before "Before you go" (e.g. a mix of the lesson's structures); qa.js opens and checks them too.
  - **Homework on the same page** (his wish: "not a separate page, but shown a bit separate"): parts with `home: true` go last, after My sentences.
    The tab bar puts a "🏠 At home" divider before them and shows their tabs in a warm color, their screens say
    "🏠 At home" beside the dots, and Next at the end of the lesson says "🏠 <part> →". Clips screens and extra tense
    drills go there; qa.js checks them like any other part.
  - **Make a sentence** (Dec 25, his wish; `{t:'make', w: 'take care of', ua: 'доглядати', ex: 'I take care of my little
    brother.'}`): 🏠 homework only (his choice), 3–4 a homework (the lesson's key words and its structure, offered in the
    "ask him first" question), never on kids' pages. She sees the word and its meaning (`ua`), 💡 one example if she is
    stuck (`ex`: a short everyday sentence with the word in it), writes her own sentence and taps Check: the student site's
    AI check (lessons repo `CLAUDE.md`, "AI sentence check") answers at once, in her language: hint first, the corrected
    sentence when her next try is still wrong, ✅ = Next →. A grammar structure works too (`w: 'If I were you, I would …'`,
    `ua` its meaning). **No translations in the homework** (Dec 28, his wish): leave `ua` out and make the meaning clear with a
    frame instead (`w: 'It’s too …'`, `w: 'It was really …'`); no Ukrainian sentences to translate there unless he asks. Her mistakes there are offered for the next lesson's opening like her wrong typed answers (he
    decides which go in). Off the student site (qa, a local copy) the screen can't check; review.js flags one outside 🏠.
  - **More AI-checked homework** (Dec 26, his picks; same check, same short feedback): **Answer the question**
    (`{t:'ask', q: 'What did you do on Saturday?', focus: 'past simple', ex: 'I went to the market.'}`: only the English
    question, she answers in her own words, hint first) and **Write a message** (`{t:'msg', task: 'Text a friend: you’ll be
    10 minutes late.', ua: 'Напишіть другу, що запізнитеся на 10 хвилин.', w: 'running late', ex}`: 2–3 sentences; Check shows
    what to change and the fixed message at once). And **any correct answer counts**: every ✍️ answer in 🏠 homework (recall,
    flip, turn) gets a Check beside its buttons: the lesson's own answer is ✅ at once, another right one is ✅ with «Ще кажуть:
    <the lesson's answer>», a wrong one gets a short hint (her next wrong try: the corrected sentence). Offer how many of
    each in the "ask him first" question.
  - **🎤 Speaking in homework** (Dec 26, his wish: "a speaking exercise for homework"; `{t:'say'}`): 🏠 only, his pick is 4
    screens a homework, **in English only** (Dec 27, his wish: no Ukrainian sentence to translate and no Ukrainian labels
    there; only the tip after she speaks is in her language): **read it out loud** (`{t:'say', en: 'Are you going to take the train?', pic}`: the
    words the browser hears turn green, the others get underlined, she says it again; two lines are fine), **answer out loud** (`{t:'say', q: 'What are you going to do tomorrow?', focus: 'going
    to', ex}`) and **talk** (`{t:'say', q: 'Talk about your plans for next year.', sec: 90, focus, ideas: ['travel', 'learn'],
    ex}`: up to 1:30, his choice, but the screen never says so, no time and no countdown: it is only room to talk and think). The first needs no AI; the others go to the site's check, which has its own rules for
    speech (lessons repo `CLAUDE.md`): it knows she is talking, not writing. She never sees what the browser heard (his
    choice: a misheard word confuses), only the tip; he sees it with the tip on her screen and on his page (🎤). Her voice
    is never stored; on a computer ▶ beside the mic plays her last try back to her. On the
    screen: 🔊 or 💡 (an example), the mic, ▶ in one row, and one place under them for the example and the tip. It works in Chrome, Edge and Safari (needs the
    microphone allowed). Offer the lines and the topic in the "ask him first" question.
  - No "change one word" drills that only swap numbers or days: he finds them pointless. Use **change the time**
    instead (`flip`: every day → now / yesterday / tomorrow) with the tenses the student has had.
  - When the student knows a rule but forgets it in speech (he/she + s), don't explain it: use
    `flip` screens (`{t:'flip', from, subj, ans}` with the changed part in [brackets]) so she says it herself.
  - **A new grammar point, his way** (first used for "would"): teach only the one use the student needed (her "If it
    were …, I would …"), never every use of it: the point is to get the structure out there so later, when the whole
    topic comes, she has something to connect it to. Order: **notice** (`{t:'notice', label, lines}`: about 5 very
    simple, natural, useful sentences with the same shape, "If I had time, I would help you."; nothing that raises
    side questions, like "by the sea"; she reads and says what she notices; 👀 Show marks only the past forms (not If,
    not would: his choice), written `{had|минула форма: have → had}`, and a tap or the mouse on one shows its note;
    the sentence she wanted to say goes in too, in general words: "If it happened in another country, I would sue him.") → a very short **story** with the
    structure (`{t:'notice', text: true, title, lines}`: 👀 Show; give notice screens `quiet: true`, his wish: no 🔊 per line, no Read it aloud) → one simple `rule` screen →
    drills (recall, then flips) → **Your turn** (`{t:'write', ua, prompts:[…]}`: she writes 1–2 of her own; he sees them in
    the boxes).
  - **No "Which one fits?" grammar quizzes** (his words: "They don't really make sense"): no screens where the
    student picks a form or a word between two options (if / when, get / will get, in / on); drill the structure with
    recall and flips instead. (Kids' picture quizzes are a different thing and stay.)
  - **A new structure is taught in statements only**: when a
    page introduces a structure (the passive), no question forms of it anywhere on the page, ➕ reserves and 🏠 homework
    included ("Are cards accepted here?" confused her). Read every screen of the finished page for this before publishing.
    **Translations must not blur the tense** (it adds to the confusion): a present passive gets present-sounding Ukrainian (It's made in China = «Це виробляють у Китаї», It's closed
    = «зачинений»), never a «зроблено / оплачено» form that reads as the past; on pages, cards and in drills.
    A Ukrainian ↔ English pair on a notice screen: write the line as `'Магазин зачинений.\nThe store {is closed|…}.'`: the
    Ukrainian shows small above, the English under it, so neither wraps (his wish; no "→" on one line).
  - Keep each drill set short (about 4 items). A rule he asks for gets one `rule` screen
    (`{t:'rule', label, rows[[icon, head, ukrainian note, "example · example"]]}`) in Ukrainian, then quick practice.
    Say it directly (✅ where it goes, ❌ where it doesn't); don't build up from theory.
    Irregular verbs on a page (his wish): `{t:'verbs', label, rows:[[emoji, base, past, third, ua]]}`, a numbered list, every
    other row tinted, the first two forms gray and the third in color, the meaning small under it; one verb per line on a phone.
  - Recall (repeating words): short, easy sentences with the key word in brackets, `R('Це обов’язково?', 'Is it [mandatory]?')`.
    The screen shows only the Ukrainian; one button gives three steps: 💡 Hint (the sentence with a blank, "Is it ____?"),
    💡 First letter ("Is it m________?"), Answer. Natural, everyday Ukrainian prompts (no odd words like «здирство»).
    A Ukrainian word that takes translating skill rather than English (задоволені → happy) gets a small gray hint in
    brackets after the prompt: `R('Вони були задоволені? (щасливі)', '[Were they] happy?')` shows «(щасливі)» under the line.
    **A prompt that isn't a word-for-word translation gets that gray word too** (his wish), right under the word it
    explains, so it is obvious how to translate it: `'Я {{трохи|типу}} втомилася.'` for "I'm [kinda] tired." (engine
    `.uw`; pages built from Dec 19 on). Word order too: put the words where the English has them («Ти за головного
    сьогодні.» for "You're in charge today."), and keep prompts plain («Я раніше тут жила.», not «в маленькому місті»).
    **The sentence never moves between the steps** (his wish): it is one line, the same size from the blanks to
    the answer; the hidden words are their own letters in clear ink, each over a short line, so the first letters and
    then the words appear right where their blanks were (`.gapline` in engine.html, `data-step` 1 → 3).
    `hint: 1` on a recall shows the gap line from the start, as if Hint were already pressed (the button then gives the
    first letter); `hint: 2` shows the first letters too (the button is then Answer): «Це абсурд!» → "That's
    r_________!", so the answer can't be "absurd". `first: 'need'` with `hint: 2` = only that word's first letter shows ("I n___ __ ___ some bread.").
    Use them only where the next rule says or when he asks: older words'
    gap lines too stay hidden until Hint (his wish).
    The blanks have one place per letter: "a" or "I" gets one blank, never two.
    **Give `hint: 1` to every recall whose Ukrainian has more than one fair English translation** (his rule):
    «Я чекаю на дзвінок» could be "I'm waiting for a call", so the gap line shows from the start ("I'm ________ a call.").
    The brackets cover the whole phrase being practiced, so the Hint line never gives away its main word ("The bank
    [won the lawsuit].", not "The bank [won] the lawsuit."; "He was [excited to meet] him."). But hide only the words
    that carry it, not a whole long phrase (his words: "Please [follow these requirements]" is "very hard"):
    small words between them stay visible, so two key words get two brackets ("Please [follow] these
    [requirements]." · "I'm writing [regarding] the new sample." · "[Let me know] if you need anything.").
  - Every drill sentence must be one people really say often ("Do you have any plans for the weekend?", not
    "The bank didn’t refuse any applications"). Recycle the student's words inside such common sentences.
    **Naturalness first** (his words: "I'm big on naturalness": she should be able to use a phrase and sound right):
    read every sentence as a native speaker would say it before building ("What's the source of this news?" sounded off;
    "What's your main source of income?" · "Check your sources." did not); habits take the plural day ("on Saturdays"),
    and set phrases beat word-for-word ones ("sleep late", not "sleep more"). When unsure, offer him a few natural options.
  - **Her answers are kept** (his wish: to review them later, especially the homework). The ✍️ box ("Write your answer", English) is only at home and in the opening recall (`type: true` on
    that part); new material and the rest of the lesson get the plain Answer (his words: "there are too many open fields";
    `type: false` / `true` on a part or a screen changes it). **A student whose `brief` says spoken only** (his
    rule for a student who needs speaking more than writing) gets no ✍️ box in the lesson at all, opening recall
    included: typed answers only in 🏠 homework; suggest an in-lesson writing screen only now and then, when it fits
    (a structure she can't remember). Each such screen: she types, Answer shows
    the right one and the box turns green when they match, the whole sentence or just its key words (nothing when not: no amber, no red). A quiz keeps her first tap, a
    listening game its score. Saved like "My sentences" (`a` in her answers row: prompt, her answer, the right one,
    part, 🏠 or not); he sees them in the boxes, live and later (no list in his bar: he removed 📝 Answers). Her wrong ones join
    her missed words in the next lesson's opening (`python3 tools/missed-answers.py <siteCode>` in the lessons repo).
  - "My sentences" boxes stay empty: no example sentences in them.
    What is typed there must survive a reload or a closed tab: the engine saves on every keystroke, in the browser
    and in the student's account (the student site does this by itself). Test: type, reload, the text is still there, "✓ Saved" shows.
  - A brand-new word is practiced in one form only. "Change the time" and "every day or now" drills use verbs the
    student already owns (send, call, work); a new word in a tense drill confuses (interrupt → interrupting did).
  - **More drilling than new material**: few new words or phrases on a page (about 8 at most). Each one comes
    back at least three times in different sentences (gaps, answers, change the time, a final "Before you go"
    check), and words from earlier lessons are recycled inside the new sentences. The first part repeats only
    what the student has already had: never open with something new. A word or phrase that came up only once in talk (not taught
    on a page) counts as new: show it first (a `P` screen), then test it.
  - **Ukrainian prompts and gender**: only the student's own "I" sentences follow the student's gender;
    sentences to someone else ("А чого ти очікував?") or about other people mix he and she, never always feminine.
  - No notes about where a word is used («Так кажуть в Америці»): useless in a lesson. Some students need
    international English (see their `brief`): for them, avoid words that are US-only.
  - **Nothing to guess**: every exercise shows exactly what to say. Give the Ukrainian sentence itself, not a
    situation the student has to interpret, plus the English sentence with a gap and first letters when the
    student's `brief` asks for it (`C(who, ua, 'My c______ takes an hour.', 'My [commute] takes an hour.')`).
    Don't ask a student to fix a form she doesn't know is wrong: give the `rule` screen first, then the drills.
    His words: "don't leave an exercise or question with an unclear way to answer it, that confuses students":
    a reaction drill ("You hear: I went to Lviv." → she asks) gets the Ukrainian of the question too («Як було?»), so
    only one answer fits. Questions sound natural the way people really ask: How was …? first, then it / they
    ("Was it expensive?", not "Were the tickets expensive?").
  - **No one-word hints** (a lone English word under the Ukrainian line confuses). For a longer sentence, show the
    Ukrainian line and the first English words with "…": `{t:'flip', from: ua, subj: 'Thanks! I like …',
    ans: 'Thanks! I like [yours too].', dots: false}`. `hear: 'Nice hat!'` on a flip adds a "You hear" bubble
    (playable) for the line being answered.
  - **The answer appears where it was asked, once**: on Answer the full sentence takes the place of the gap line
    ("We have a lot i_ c_____." becomes "We have a lot in common."); never the gap line and the answer together.
    The engine does this for every `flip` whose `subj` has a gap, ends with "…" or is the start of the answer.
  - **Nothing jumps** when a button is tapped: parts that appear later keep their space from the start
    (check with a before/after position test on every screen).
  - **How the engine behaves** (his "I need the page perfect"), pages built from Dec 16 on (`window.Lesson.keys`;
    the student site's live.js does the first three for older pages): on a clips screen Space plays / pauses the clip and
    never presses a lesson button; a clicked Next / Back doesn't keep the focus; ← → keep moving the lesson (not with
    Ctrl / Alt / ⌘), and at the first or last screen they do nothing. Her ✍️ answer and Your turn boxes have autocorrect off (his
    choice: so he sees her own spelling). A sideways swipe on a phone = Next / Back (not from the screen's edges, with two fingers, zoomed in, or in a
    box; a page locked while he leads ignores it). Her answers and sentences go to her account at once when the page is
    hidden or closed, a failed save goes again (2 … 32 s, when the network is back), and "✓ Saved" shows only once her
    account has it ("…" until then). His browser keeps no copy of her sentences or answers. A note under a marked word
    wraps inside its line (above it on the last line). Dark mode: dark text on the pink buttons. A recording that
    doesn't load is said by the browser's voice, and Read it aloud goes on. A part whose screens are all left out loses
    its tab. Only open parts are loaded ahead. Next says "＋ more →" before a spare set and never wraps. Low screens
    (under 450 px tall, a phone held sideways): no dots row, slimmer tabs and buttons, big text capped by the height,
    long lists in two columns. On a phone a tapped button doesn't keep its hover look; a second tap plays a line slow only
    on the same screen.
  - A useful frame ("Can I get …?") gets drilled with many different things: first the start is shown, then the
    frame is the gap ("C__ I g__ a receipt, please?"), then the whole sentence from the Ukrainian line.
  - Not too many topics: about three parts of content between the opening recall and "Before you go".
  - **Review pages** (a student's review day, see their `brief`): only what was already taught that week, nothing
    new. Group the words and phrases by theme with no group labels, in a different order from the one they were taught
    in (students review in the order they got them; a new order adds useful difficulty). Short "All together" screens
    (about 5 lines fit on a phone).
  - When only part of a lesson uses the page (a song or free talk after it), make the page that much shorter.
  - **Weekly review sheet** (after a student's review day, see their `brief`): a `phrases` card (two cards when it is
    long, split between groups, each under about 1,600 px tall so nothing gets cut or shrunk in chat) with
    the week's words in theme groups split by `{break: true}` (no group names), in a new order, each in a slightly
    changed example sentence (same word, a new short everyday sentence) with the key word in [brackets] and its
    Ukrainian meaning as the note, plus 4–6 older words the student forgot, and the week as `period` at the top.
    Only what was taught. **Before making it, ask him with multiple-choice questions (AskUserQuestion, multiSelect)
    which of the week's words go in**: he picks them; a word that only came up in a lesson is often not taught yet.
  - Leave out what the student obviously knows ("Thank you!"): drilling it looks silly.
  - **A page used in a lesson stays exactly as it is**: never edit it or take anything out of it afterwards (students
    notice, and a missing word feels like "you don't think I can"). Changes go into the next page.
  - **Never drop a word on your own** (too rare, too hard to say): ask him. Work words a student brings herself
    (mothballed, subsidiary) are worth keeping: one or two a lesson, as a chunk, a few minutes, then recall.
  - Every wrong sentence or structure shown on a page is crossed out: write it as `~~He said to me~~` (rule rows,
    flip `from`/`subj`, "All together" hints). One structure per part: don't put two (it depends · I guess) on one screen.
  - **Kids' pages** are built with `tools/kids-page` (its README has the steps and his rules for them), not this
    engine. The engine's own kids' screens, for a page that needs them: tiny stories as one sentence per screen with a
    big picture (`P('story', en, ua, '', pic)`), then the
    whole story (`{t:'email', icon:'📖', label, lines}`) and yes / no questions about it; `P('draw', …)` gives a
    "🎨 Draw it!" screen. No wrong forms on kids' pages.
    Moving pictures: `anim` on a screen with `pic` (hop, swim, fly, run, climb, dance, crawl, ring for an alarm clock, sleep). Games: `{t:'game', words:
    [[word, emoji]…], rounds}` (listen, tap the word) and `{t:'quiz', q, pic, anim, opts:[[text, emoji]…], ans}` (tap
    the answer: stars when right, a shake when wrong). Check them with `node tools/lesson-page/qa-play.js <work-dir>`.
    **No voice-led games on kids' pages** (his words: "get rid of AI narrated exercises, they are annoying"):
    no listening games where the voice says a phrase and she taps a picture; picture taps, building and gaps instead,
    and the voice only plays when she taps a line herself.
  - **🎲 Letter game** (his wish): `{t:'letter', en, ua,
    letters: 'ABCDEFGHKLMNPRSTW', label?, btn?}` = the question small, one big letter, and 🎲 New letter gives the next
    one (name things that start with it: "What can fit in a three-liter jar?"). The order is shuffled the same way on
    every copy of the page, so his page and hers always show the same letter (live.js mirrors it like Change ↻; at most
    20 letters). One such screen instead of a screen per letter.
  - **Woman / Man / Mixed and Normal / Slow** (his wish, for every student):
    `prep.py … --voices` also records the lines slow and with a man reading the learner's lines (am_michael; the woman
    then reads the other people's): `audio-fs/`, `audio-m/`, `audio-ms/`, same file names as `audio/`.
    **How every recording is made** (his picks after test pages; `voice.py`): always at normal speed
    (0.9) with the full Kokoro model (`kokoro-v1.0.onnx` beside the int8 one); slow = that recording stretched to 0.8
    afterwards (ffmpeg rubberband, short window, formant preserved: his "less echo" pick; Kokoro's own slow speed warped
    words like meeting and muddied the start of If sentences); a short silence before and after each clip. Michael
    overdoes the American tap t ("meeting" sounded like "miring"): his lines say it as a d, except gotta. Every clip is
    checked by speech recognition (faster-whisper small): a missing or different word gets it recorded again with the
    other model, then with Eric (am_eric) for a man's line; what still fails is listed in `<work-dir>/voice-check.json`:
    name those lines in the reply so he plays them once. Subtle warping isn't caught automatically: when he names a word
    that sounds wrong, add a fix for it in voice.py (like "live" and the tap t).
    The student picks F 👩 / 👨 M / 👩👨 at the bottom of the ☰ menu (student site, menu.js; only on a page that has them;
    no speed buttons, his wish): a second tap on the same line plays it slow, the next normal again. Mixed = the voices swap
    screen by screen, so a dialogue always has two voices (his choice). The woman at normal speed stays the default.
  - **No lone words in the recordings** (his rule: the voice says about one single word in 10–20 wrong, and he
    can't check every one before a lesson): sound screens and listening games use short phrases ("take the bus" ·
    "my boss"), never a word on its own. When a single word has to stay (a kids' page), name it in the reply so he
    plays it once before the lesson.
    Kokoro reads "Does he live here?" and a lone "live" like live music: `voice.py` (and the student site's
    `word-voices.py`) say the verb /lɪv/ unless it is plainly the adjective (live music, we're live).
  - Pictures: when presenting new words or phrases that are easy to picture, give the screen a big emoji
    (`pic`, the last argument of `P`/`R`, or `pic` on a `flip`). When an emoji doesn't show the thing (🛒 is not a
    checkout), draw an SVG (`pic` and card `svg` take one; keep it on one line in content.js). Reusable drawings: `tools/pics/`.
    **Picture files** (Dec 26, his wish: comics from his Gemini picture chats, "ready for any lesson"): `pic: 'this-cat.jpg'`
    on a lesson page (or `v: {img: 'this-cat.jpg'}` on a kids' page) shows a picture from `tools/pics/` (a one-off can sit
    next to the content file); the build copies it beside the page, and the student site gets it with the page. Check
    `tools/pics/README.md` (what each picture shows) before asking for a new one, and add every new picture there. Public
    repo: nothing personal in a picture. **New ones**: **ask him which to order** (his wish, Dec 27; multiple choice: the
    sentence, and the scene under it), then send the list to his "Lesson pictures" chat (`list_sessions` finds it by its
    title, `send_message`): per picture the file name, the sentence, one clear scene, what must be easy to see. It draws
    them with Gemini in his Chrome, so his PC must be on; the message waits until then. It can't send files: it puts them
    on a private page (`list_artifacts`), and you add them to the lesson when they come, before the lesson starts. Emojis
    until then. Several pictures on one screen, each with its words: `{t:'pics', label, items: [['this-cat.jpg', '[this]
    cat', 'цей кіт · поруч'], …]}` (4 fit; a tap says the words).
  - **Never put personal data on a page**: no student names (sign emails with a made-up name), no real
    details of their work or life (company deals, customers, places, dates of birth). Use made-up, general examples.
  - **Her own sentences, out loud** (Dec 30, his pick: single words come easily, making sentences is the hard part): a `flip`
    with `icon: '🗣️'`, `who`, `btn: '💡 Example'`, where the answer is only an example she may open: finish a frame
    (`subj: 'I’m scared of …'`), a word (`subj: 'shelter'`, `from` its Ukrainian), two words in one sentence
    (`'stuff + had a fight'`), make it longer (`from: 'I was tired.'`, `subj: 'I was tired, but …'`); then a story from 5
    words (a `notice` with only the words) and one story to read. The picture never gives the example away.
  - **No role-play** for now: he didn't like how it worked. Leave it out unless he asks for it.
  - **Open questions about her** (`{t:'turn', them, hint, ans}`: "What were you doing at 9 this morning?"): only the English
    question, `cue: ''` (his words: "Just leave the main question").
  - Explain a word only in the meaning the topic needs (treat = лікувати at the dentist; no list of meanings).
  - **Never draw faces, mouths or body diagrams**: he found the drawn mouth creepy.
  - **Every picture must match its words** (his rule: a kids' page once said "My hat is red" next to 🧢, a blue cap):
    before publishing, read every card with its picture and check
    colors (an emoji has one color: 🧢 blue, 🧣 red, 🧤 blue-gray, 👽 gray, 🧥 blue; pick the color word from the emoji, or
    draw an SVG in the color named), counts, sizes and who is where. Also check every question makes sense with its
    answers (one answer clearly right, no nonsense or riddle).
- **Site text is short and practical**: summary 1–2 short sentences; max 3 "went well" bullets; mistake
  notes a few words or empty; plan details one short line; teacher "worked" 3 bullets, "try next time"
  3–4 bullets, `why` a few words; no `talk`, `note` or `habits` text. Student `about` one line, `focus`
  max 5 short issues. `nextWhen` short ("Tue, Nov 10"). Teacher profile: max 4–5 items per list.
- Keep sensitive details (health, conflicts at work, opinions about named people) off the cards.

## Lesson JSON shape

```
student, date (YYYY-MM-DD), durationMin, topics[], grammar, summary, talk, strengths[], nextWhen (optional),
kid (optional: true = children's look for every card), period (optional: "Nov 9–13", shown on the cards instead of the date)
words[]        {t, ua, en, ex}
mistakes[]     {id, priority: high|medium|low, cat, count, t[], said, better, note}
pronunciation[]{id, confidence: clear|check, issue, evidence, tip}
phrases[]      {en, note}
nextLesson[]   {min, title, detail}
teacher        {note, english[{t, said, better, why}], habits[], strengths[], improve[]}
studentCards[] one of:
  {type: "words",   kicker, title, sub, items[{ua, en, ex, emoji?}]}
                    items with `emoji` render as big picture rows; with `kid`, as a grid of colored picture tiles;
                    `grid: true` gives the tile grid in the adult look (no reading needed; `cols: 3` for 6+ items keeps it phone-sized); an item's `wide: true` = a tile across both columns, picture left, text right (a long sentence); an item's `img` = a picture from `tools/pics/` filling the top of its tile; an item's `svg` replaces
                    the emoji when no emoji fits (🍴 shows a fork AND a knife, 🍽️ a plate with cutlery);
                    "\n" in `en` starts a new line ("It takes me …\nIt took me …": each form on its own line);
                    `[brackets]` in `en` highlight only that part ("[I want to] relax."); `say` = how it sounds in the
                    student's letters, small under the word ("We'll see." · `say: "«уил си»"`), never IPA
  {type: "phrases", kicker, title, sub, items[{en, note, emoji?}]}   emoji shows in front of each phrase
                    `{break: true}` between items leaves a gap: unlabeled groups (weekly review sheet)
                    `{{@}}` in `en` = a symbol big and red in its own column, `{{!LL}}` the same column plain; one per line
                    with "\n" (an email: "{{@}} [at]\n{{.}} [dot]\n{{-}} [dash]")
                    (with `kid`: colored bubbles, big emoji)
  {type: "qa",      kicker, title, q, pics[{emoji, en}], answers[{emoji, text, tone: yes|no}]}
                    children's cheat sheet: a question bubble with pictures, then big answer tiles
  {type: "grammar", kicker, title, rule, ruleUa, examples[{text, note}], forms[{label, text}], tip}
  {type: "compare", kicker, title, cols[{emoji, head, rule, items[], tip?}], examples[], tip}
                    visual cheat sheet for "A vs B vs C" topics (drive / ride / go), emojis in items
  {type: "verbs",   kicker, title, sub, focus (0|1|2), head[{label, hint}], rows[{emoji, base, past, pp}], examples[]}
                    irregular verbs: all 3 forms, highlight the column the lesson needs, emojis, no subtitle
  {type: "forms",   kicker, title, sub, items[{base, pp}], examples[]}   (older two-form version)
  {type: "fixes",   kicker, title, sub, items[{wrong, right, why}]}
  {type: "pron",    kicker, title, label, pairs[{emoji, word, tip}], practice[]}
                    with emoji: full-width rows, big emoji beside the word. Mark the stressed syllable
                    ([DE]sert, des[SERT]) in the word and in the practice sentences. No IPA on cards.
                    Leaner cards: an empty `kicker` / `title` is left out; `practiceLabel: ''` drops "Say each one 5 times".
```
In `grammar`, `forms` and `phrases` text, `[used to]` marks a highlighted span (e.g. the articles in
"Our designer sent us [a] new project"). When the teacher already had a good presentation on the topic,
skip the cheat sheet and use the student's own corrected sentences instead. When a lesson covers two grammar
points, give each its own grammar card.

## Site

`site/index.html` is the artifact page. Republish it with the Artifact tool and
`url: https://claude.ai/artifact/XKucktSiX3sqHTdqUBjsZD` (read it first from a new session). The artifact has a second
file, `schedule-core.js` (the Schedule tab's date and time-zone logic), which is not in this branch (the lessons repo
keeps a copy, `site/assets/schedule-core.js`): republishing `index.html` alone keeps it.
Capabilities: `db`, `assets`, `downloads`. Collections: `students`, `lessons`, `teacher` (Claude writes),
`state` (the page writes the teacher's "discussed" and "sent" ticks; Claude doesn't overwrite it),
`billing` (both write: `{plan, perPayment, autopay?, log[{date, kind, n, src?}]}`, balance = sum of `n`, in lessons;
marking a lesson done in the Schedule adds `{kind: "lesson", n: -1, src: "schedule"}` unless that day is logged),
`schedule` (the page writes: `schedule/<id>` = a weekly series or a one-off lesson, plus `schedule/settings`; the
lessons repo copies it for his Days tab).
The word bank on each student page merges `bank/<slug>` (words the teacher sent in chat before these
reports: `{words[{en, theme, n, sent}]}`, n = position, 1 = newest; themes: work, money, numbers, law,
people, less, everyday, phrases, city, weather, food, home, event, grammar, sounds, health) with every lesson's
`words`, so keep `words` accurate. The teacher's "reviewed" taps live in `state/bank-<slug>`.
`materials/<slug>` = `{items[{n, date, title, url, issue}]}`, newest first: links the teacher sent the student,
with a short quality note (British usage, errors, overload). His "reviewed again" ticks live in
`state/mat-<slug>`. Materials follow the student's English (see **Students**); flag British forms when you see them.
`promises/<slug>` = what the teacher promised that student (`{items[{id, date, what, kind: next|send|other, t}]}`,
Claude adds them from transcripts) and `state/promises-<slug>` = his side (`{done{id: true}, added[{id, date, what}]}`):
the "Promised" list at the top of each student page (tick when done, add his own, ✕ his own) and "N promised" on the
Students cards.
`emails/<slug>` = real work emails a student sent or received, kept to build lessons from (`{note, items[{n, got, from,
kind: received|hers, text, use[]}], plan[]}`; `use` = the lines worth teaching). Read it before a lesson for that
student; never put an email on a page as it is: made-up versions only (other names, codes, customers, numbers).

**Course.** `course/plan` (Claude writes) = the 30-unit backbone, same order for every student:
`units[{n, grammar, cando, words, sound, materials[{title, url}], fix, extra}]`, `phases[{name, from, to, sum}]`,
`reviewAfter[]` (review week after units 4, 8, …), `checks{12, 24}`, and the "How to teach" parts: `lesson[{min,
title, detail}]`, `steps[]`, `pace[{who, time, how}]`, `review[{when, what}]`, `feedback[]`, `words[]`,
`sounds[{sound, pair, who}]`, `soundLinks[{title, url, note}]` (see-the-mouth videos, e.g. Seeing Speech),
`principles[{idea, you, src, url}]`, `wordMaterials[]`, `wordMaterialsFix`.
`progress/<slug>` (the page writes; Claude only creates it for a new student) = `{current, done[], started{n: date},
pace, note, prev}`. Base each lesson's `nextLesson` plan on the student's current unit. When the teacher sends a new
material, add it to the matching unit's `materials` (and `fix` if it needs changes). Site tabs: Students, Schedule,
Course (Units · every student / How to teach · you), My teaching.
