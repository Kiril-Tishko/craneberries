# Kids' picture-slide pages

The format a young student's lesson pages use (the teacher's choice for Vaselina, Nov 16): one card per screen, tabs that
appear as she goes, tap quizzes, word tiles to build, gaps to type, Robo's mistakes, stories, dialogues to tap, drawing.
Not `tools/lesson-page`.

1. Write `<work-dir>/decks.js` (TABS + DECKS, like `example-decks.js`; card helpers: quiz_, story_, type_, build_,
   chat_, show_, rule_; `v: {emo}` or `v: {svg}` for a drawn picture, `v: {img: 'this-cat.jpg'}` for a picture file from
   `tools/pics` or the work folder (make.py copies it into page/pics/), `anim` for calm movement).
2. `python3 tools/kids-page/make.py <work-dir> "<Title>" <save-key>` → page without sound. **Publish it now** (step 7)
   and give him the link (Nov 30, his wish: the page right away, the sound after); then steps 3–6 and publish again
   (an open page loads the new copy by itself).
3. `node tools/kids-page/lines.js <work-dir>` → phrases.json (the lines to record: dialogue bubbles and examples).
4. `python3 tools/kids-page/voice.py <work-dir> <kokoro dir>` → page/audio/all.wav + audio-map.js.
5. `python3 tools/kids-page/make.py <work-dir> "<Title>" <save-key> audio` → the page with sound.
6. `node tools/kids-page/check.js <work-dir>` → no scrolling at phone / laptop size, no errors; look at the shots.
7. Publish on the student site from the lessons repo:
   `python3 tools/add-page.py <work-dir>/page <code> <YYYY-MM-DD>-<name> "<Title>" <emoji> --kids --lesson`,
   then `node tools/previews.js <code>`, commit, push. When the family laptop can't open the site, also publish
   `<work-dir>/page/index.html` as a Claude artifact with `files: {"audio/all.wav": …}`.

His rules for these pages (craneberries CLAUDE.md, the student's brief): no voice-led games (the voice plays only when
she taps a line), no "say it" cards or talk-only prompts, no fetching things, very simple reading, no wrong forms,
enough cards (Nov 28: "don't make it too short"; about 14 tabs and 100 taps), stories and mistakes to catch, drawing last.
Nov 30: Robo is worn out ("do something new": the Zib page has an alien); new cards `choose_` (her pick decides what
happens: `{t:'choose', q, opts:[[emoji, choice, picture, [lines]]]}`), letter tiles for a secret word (`build_` with
`letters:true`), drawn scenes (`scene()` in the Zib decks: on / under / next to / behind). Every picture must match its
words (colors above all), and every question must make sense.
Nov 30, his rule: Next waits for the right answer (quizzes, typing, building, choices, Done); his own browser
(lessons-teacher) is never held back, and his 📡 Lead still moves her. check.js answers each card to get through.
Dec 2, his wish ("show me what she answers"; "add a bit of writing"): every answer of hers goes to her account and live to his
page, shown at the bottom of the card (wrong tries crossed out, then ✓); `pen_(v, q, start)` = a "finish my sentence" box
(the start is given, she types the rest; he sees it as she types and can ✏️ Correct it). Needs the student site's live.js.
Dec 7, his wish ("give a hint, like the first letter … don't make her spell complicated words"): `type_(…, {first:'s _ _'})`
adds a 💡 Hint button that shows the first letter and blanks (a wrong try shows it too). Typing only for short words; long
ones (excited, surprised, worried) are tap cards.
Dec 9, his wish ("I should be able to write under every open ended question"): every open-ended card (show_ / draw, tell_,
write_) gets the pen_ box too: she types, he sees it live with ✏️ Correct it under it. The box is optional (Done still moves on).
Dec 9: a writing box takes up to 400 letters (160 stopped her mid-sentence: "I want a laptop and many many many … candies").
Dec 12, his wishes: 💡 Hint gives one more letter on each tap, all the way to the whole word ("s _ _" → "s h _" → "shy").
New words are shown as one plain sentence with the picture ("I can skate."): no "New!" label and no lone word above it
(his words: "it's very confusing").
Dec 12, during her lesson, his rules: only he has the 💡 Hint on her pages (she never sees the button; his tap gives her one
more letter, live.js 'open'); a quiz with two written answers shows them blurred on her page until he taps 👁 Show her the
answers (she answers him out loud first); in each part the tests (taps) come before the unfinished sentences (typing); and
a new word keeps one form on the whole page ("I can skate" … "Let's skate!", not "go skating" too).
Dec 14, his wishes: a reserve tab (`optional: true` in TABS) that only he sees, as "➕ <label>" ("different" waited there);
his 👁 Show her the answers stays after he has answered on his page; when two look alike (Zib and his twin), put their
names under them and highlight the one the sentence is about, so nothing needs asking; no drawing card at the end.
Dec 16 (read through as the student): when a picture gives the answer away (grandpa vs boy for "older"), add pairs where only the words or numbers tell (two dogs, 3 and 13); no unknown word on the first card ("age"). Reserve parts (➕, `optional: true`) on every page: more of the same drill, plus open questions with writing boxes.
Dec 20, his words ("the amount of bugs is astonishing … check how it should work on Julia's page and implement the solutions from there, but as for a child"): kids pages now move like the lesson engine's. His page shows every part from the start; the tab row keeps where it was scrolled and moves only when the open part is out of view; the mouse wheel and a drag scroll it (a drag is not a tap); faded edges show there is more. Reserve parts (`optional: true`) work like the engine's: ➕ opens one on both pages (with or without Lead), her Next goes into it, ✕ puts it away, and it stays open for good (live.js, his --fix row; the site's kids-live.py marks them `extra`). ← → don't move the lesson while typing in a box or with Ctrl / Alt / ⌘; a clicked Next / Back / tab keeps no focus; a swipe doesn't start in a box, with two fingers, zoomed in or at the screen's edge; writing boxes have autocorrect off; low screens get a slimmer tab row. Her answers row keeps prompts to 40 letters (Dec 19's 220-card page reached 19.4 of the row's 20 KB).
Dec 20, his words on Dec 19's What Time Is It? ("it was teaching her how to read a clock, and not English"): the English is the task, never another skill. No pictures she has to work out first (clock faces, sums with money, counting); show the time as 7:00 or say it, and keep each card about saying something in English.
Dec 21, his rules: **present a few, then test** (3–5 new words or sentences in a row, then the tests on them; never a test after each word). **Every answer checked**: write quizzes as `opts` in the order shown and `a` = the index of the right one (a helper that swapped them put the wrong answer on "I brush my teeth. Which one?"), then run `node tools/kids-page/answers.js <work>/decks.js` and read every quiz: one answer clearly right, the other clearly wrong, no two pictures that look alike (🥱🛏️ get up vs 🛏️😴 go to bed: ⏰🥱), no question whose answer depends on an earlier choice of hers, no money sums. **Stories long**: 20+ screens with funny turns (Robo's Crazy Day), the day's words in them, then a quiz with right answers on both sides.
