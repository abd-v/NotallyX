# Journal for Android

The desktop Journal's own page (the same editor, entries, calendar, files, outliner and canvas) in an Android app.
It is built the way your NotallyX fork (abd-v/NotallyX) is: Gradle 9.6, AGP 9.4.1, Kotlin 2.4.20, SDK 36, so
Android Studio already has what it needs.

## Build and install

1. Unzip this folder into `StudioProjects` (e.g. `StudioProjects\JournalAndroid`).
2. Android Studio: **File › Open…** this folder; let it sync.
3. Plug in the phone and press **Run** (or **Build › Generate APKs** and install the APK).

It installs beside NotallyX as its own app, **Journal** (`com.abdulrahman.journal`).
Every build is signed with the project’s own key (`journal.keystore`), so a new one always installs over the last.

## Where the journal is kept

Inside the app (`files/Journal`), laid out as on the PC: `Journal.md`, your notes and folders, canvases,
`attachments`, `.fonts`, `.trash`, `.backups` (a copy of the journal each day, the last 30 kept).
Android's own backup keeps it if backup is on for the phone. **Settings › Your journal**: save a copy of everything
(a .zip) where you choose, or bring one in (a .zip, or a Journal.md from the PC).

## Changing the page

The page is `app/src/main/assets/web` (copied from the desktop Journal by `build_web.sh` beside this folder).
`MainActivity.kt` shows it and answers its questions (`Bridge`); `Vault.kt` keeps the files.

Since 1.4.0 this copy of the page has phone-only changes that the desktop page does not have: each day drawn as a box
of its own (same-day entries share one box, in the order written, the latest at the bottom); a new day shows an empty
section ready for writing (written into Journal.md once you write in it); a tap on a day's date goes back to where you
left off in that day; no pixel ripples. (Up to 1.10.0 the app opened at the top with the keyboard down; since 1.11.0 it
opens where you can go on writing, with the keyboard up.) Since 1.6.0 it opens faster:
a copy of the top of the journal (localStorage 'journal.snap') is shown at once while the editor starts, only the visible
part is parsed first, and KaTeX loads after the first frame. Since 1.16.0 the phone's controls are `jctl.js`, put in by
`tools/ctl_patch.py`. Copying the desktop page over again would undo them.

## The clipboard page (1.7.0)

**Clipboard**, just under the journal in the files, lists everything you copy, the newest at the top, by day, with the
time and the app it came from. A tap copies one again; ⋮ (or a long press) shows it whole, to copy a part, opens its link,
or deletes it (Undo brings it back); the search finds any copy. Pictures you copy are kept too.

Android lets an app read the clipboard only while it is in front, so on its own Journal keeps what you copy in Journal
and the last thing you copied elsewhere each time you come back. To keep every copy in any app, turn on **Journal copy
catcher** in Settings › Accessibility (the page has a button for it). On Android 13 and later a sideloaded app's switch is
greyed out at first: App info › ⋮ › *Allow restricted settings* unlocks it. The catcher only notices the signs of a copy
(a tap on Copy, Android's or an app's "Copied" note, which app is in front) and then opens an invisible window for a moment
to read the clipboard (`ClipCatcher.kt`, `ClipRead.kt`); Android says "Journal pasted from your clipboard" each time.
Copies that apps mark as sensitive (passwords) are never kept. The list is kept in the journal's folder,
`.clipboard/history.json` (pictures in `.clipboard/pics`), so the .zip copy has it too (`Clips.kt`).

## Audio transcripts from the PC (1.8.0)

A transcript made in Gridnotes on the PC comes to the phone as a file, not a sync. In Gridnotes: the transcript's ⋯ menu ›
**Export for Journal on the phone…** saves `<name>.transcript.zip` (the words with their times, and the audio; Downloads unless
you pick another place). Send it to the phone any way you like (Quick Share, a USB cable, a messaging app, Drive), then in
Journal: the files › the **Import a transcript** button (beside New canvas), or long-press the files › *Import a transcript…*,
or Settings › Your journal › *Bring one in*.

It becomes a page of its own in **Transcripts** (`Transcripts/<name>.transcript`, the audio in `attachments`). The page plays
with the word being said highlighted and kept in view, as on the PC: a tap on a word plays from there; scrolling yourself stops
the following until *Follow the audio*; ±5 s; the speed; the bar goes anywhere; where you were is kept; two fingers (or ⋮) set
the text size. The screen stays on while it plays; it pauses when you leave the page or Journal. Bringing in the same file again
updates its page. Deleting the page puts its audio in the trash with it (Undo brings both back).

How it is kept: `Vault.kt` `bringInTranscript` (reads the .zip as it comes, audio straight to a file), `MainActivity.kt` serves
the audio in parts (HTTP Range) so it starts at once and can go anywhere, and the page's code is under "an audio transcript
page" in `index.html`.

## Syncing with the PC (1.9.0)

The phone's journal and the PC's (Journal 1.4.0 for Windows) are kept the same through a folder that **Syncthing** shares
between them (Syncthing-Fork on the phone). Nothing goes through a server of anyone's: the two devices talk directly,
encrypted. In Journal: Settings › **Sync** › *Turn on* › pick the folder Syncthing keeps (for example `Journal Sync`).

Each device writes only its own file in that folder (`Phone-<id>.jsync`, `PC-<id>.jsync`: all its writing as text, which
pictures it has), and reads the other's. What changed on the other device since the last time is merged in: the journal
entry by entry (an entry is its `## date time` heading), a note line by line, a canvas card by card. Something changed on
both is kept from both (the PC's lines first, on both devices), so nothing is overwritten; something deleted on one and
changed on the other is kept; deleted things go to `.trash`. Pictures travel in `files/<id>/` and are taken out of the
folder once the other device has them. Before the first sync with a device a copy of the journal goes in `.backups`.

Synced: `Journal.md`, notes, canvases, pictures, folders. Not synced: transcripts and their audio (they come by file,
above), the clipboard page, fonts, `.trash`, `.backups`.

How it is kept: the sync itself is `assets/web/jsync.js` (the same file runs in the PC's page), `Sync.kt` reads and writes
the picked folder through Android's folder access (`ACTION_OPEN_DOCUMENT_TREE`, kept with a persistable permission), and
`.sync/base-<id>.json` in the journal's folder is what was last merged from each other device.

## The transcript page, played by the phone (1.10.0)

Asked for: "make it like YouTube music open in the back ground", "improve following and the ability to click where to
continue", "make the zoom not text based but zoom smoothly over the page in a useful way", and "make it quick as a workflow to
begin studying with it".

- **Quicker in**: a transcript sent from the PC opens straight into Journal. Tap it in Quick Share's or the Files app's list,
  or a chat's or a mail's attachment (Open with › Journal), or share it to Journal: it is brought in and its page opens.
  Anything that is not a transcript from Gridnotes is left alone, with a word saying so. (Import a transcript still works.)
- **Played by the phone** (`AuService.kt`, Android's own player and media session): the sound goes on with the screen off, in
  other apps and on Journal's other pages, with play/pause, 5 s back and forward and the bar in the notification and on the
  lock screen (and headphone buttons). Headphones coming out, a call or another app's sound pause it; after a short
  interruption it goes on. Its tab's sound bars move while it plays; tapping the notification shows its page (opened again if
  it was closed). Closing its tab stops it. Where each audio was is kept on the phone. Before this the page's own player read
  the audio through the WebView, which failed on the phone ("The audio can't be played here").
- **Following**: a lit mark glides from word to word under the word being said, its line kept about a third of the way down
  by a soft glide (no jumps). Scrolling yourself lets it go on unseen; *Follow the audio* (just above the bar, its arrow
  pointing where the word is) or 6 s without touching brings it back.
- **Tap to continue**: a tap anywhere in the text plays from the word there (beside the words: the nearest on that line).
  Dragging the bar marks the word it would go to and shows it in the text before you let go.
- **Zoom**: two fingers scale the page itself under them (smoothly, a percentage shown); on letting go the text settles at
  that size, wrapped to the screen, with the word under the fingers kept where it was. ⋮ › Zoom in / Zoom out / Actual size
  glide the same way. One size for every transcript.
- **Study helpers**: Find (🔍 in the header, or ⋮; Ctrl+F) marks the words found in the text and on the bar, Enter / ↓ for
  the next; the files show how much is left of each transcript ("12 min left", "heard").

How it is kept: `AuService.kt` (`Au`: MediaPlayer, MediaSession, the notification; `AuService`: Journal kept running while it
plays, `foregroundServiceType="mediaPlayback"`), `MainActivity.kt` (the `au*` bridge methods, `jAu` / `jAuShow` back to the
page, `incoming` for files opened or shared), `jhost-android.js` (`jHost.au`), and the page's `NAu` (stands in for an
`<audio>`) under "an audio transcript page" in `index.html`. Without the phone's player (a browser) an `<audio>` plays as before.

## Colour sections, opening where you go on writing, quicker sync (1.11.0, PC 1.5.0)

Asked for: "subsections in my specific date section, these sections are indicated by colours ... view just them in the form
of outline in the right", "when I open it, it instantly puts me where I can continue typing, the cursor is put there", "a
better system for going down paragraphs in a date section ... hide them, or a way to easily scroll down", "make this
compatible with the colour sections", and "improve the system of syncing between them".

- **Colour sections**: a part of a day kept for one thing (health and gym, study…). In Journal.md a section is a line
  `### {g} Health & gym` inside an entry (the letter is its colour: r o y g c b p k n) and runs to the next section or the
  end of the entry, so it syncs and stays readable as plain text. It is drawn as a small coloured label with a thin
  coloured line down its text; the heading folds with its chevron; tapping its dot renames it or changes its colour
  (in every day at once, one undo).
  - Starting one: **§** in the keyboard bar (the phone) or **Alt+S** (the PC) lists the kinds you already have, numbered
    1–9; pick one, or type a new name (a colour is picked for it, Tab or a dot changes it). If today already has that kind
    it goes to the end of it to go on writing; otherwise it starts it on the line you are on (or after the day's text).
  - **On the right** (the PC's side panel; on the phone the drawer on the right): *Sections* lists your kinds as chips with how many
    days have each; under each day in the list its sections, a tap going to the end of that section. A tap on a chip
    shows only that kind: other writing folds into one line ("⋯ N words of other writing"), days without it are hidden,
    and the calendar marks its days. Esc or the chip again shows everything. A long press (right-click) on a chip: go on
    with it today, rename, colour.
  - Only the view changes when folding or showing one kind: the text of Journal.md is never changed by it.
- **Opening where you go on writing**: the app opens (and comes back after 15 minutes away) with the cursor where you last
  wrote, on the PC or on the phone, whichever was later today (it travels with the sync), else at the end of today's
  writing. On the phone the keyboard comes up with it (`MainActivity.showKeyboard`, bridge `keyboard()`). The line glows
  for a moment. If the other device's newer writing arrives in the first seconds, it moves there and says so.
- **Long days on the phone**: when you come back to a day with a lot written, the earlier paragraphs of each section (and of
  the writing before the first section) fold into one line, "⋯ N earlier paragraphs", leaving the last three above you;
  a tap shows them. Scrolled away from where you write, a **Back to writing** button takes you back.
- **Sync**: the other device's changes are looked for every 2.5 s while Journal is in front (after a short pause in
  typing), not every 6 s; the side panel shows "Synced 14:05" (a tap syncs now, its tip says when the other device last
  wrote) or a problem.

How it is kept: `assets/web/jsec.js` (the same file in the PC page) does the sections, opening place, folding and jump
button; `jsync.js` carries where you last wrote; the page's few hooks into it are added by the PC source's
`sections/patch.py`. Tested with made-up journals only, in Chrome; not yet on a real phone.

## Pictures, videos, voice notes, sections as blocks, a simpler bar (1.12.0, PC 1.6.0)

Asked for: "add image pasting too. Where you can make image groups that can be scrolled through horizontally, the one you
land on is stored", "Add voice recording too", "Add adding videos too, with the same grouping functionality", "The colour
sections are more like the date sections, like text blocks", "Make them more accessible too they are a vital feature",
"Make things like undo more accessible too", and "make the whole UI much simpler, bigger buttons and systems for important
things, make everything important much more accessible".

- **Pictures and videos**: each is a line of its own, `![](attachments/…)`, as on the PC. Lines one after another (no empty
  line between) make a **group**: a strip you swipe through sideways, with dots and "2 / 5". The group opens on the one you
  last landed on (kept on each device, localStorage `journal.mland`). Adding several at once makes a group; **+** at a
  group's end adds to it. A long press on one: open it large or play it, move it left or right, take it out of the group,
  paste the copied picture into the group, or take it out of the entry (the file is kept; Undo brings it back).
- **Adding them**: **Media** on the bar (the phone's photo picker, several at once, pictures and videos); **Paste** on the
  bar, shown while a picture or video is copied (also a paste with nothing else in it); the keyboard's own picture insert
  (Gboard's GIFs and stickers, Samsung's keyboard clipboard), as `JWeb.kt` tells the keyboard the journal takes pictures.
  Pictures are named `img-…` as before, videos `vid-YYYYMMDD-HHMMSS-xxxx.<ext>`, copied whole (a large one says "Adding the
  video…"). A video shows its first frame and length (made once by the phone, kept in `.thumbs`, never synced); a tap plays
  it full screen (`Player.kt`).
- **Voice notes**: **Voice** on the bar records (the microphone is asked for the first time); a sheet shows the time and
  level, with Cancel and Done. Done writes `![Voice note](attachments/voice-YYYYMMDD-HHMMSS.m4a)` under the cursor (AAC,
  mono, 96 kbit/s, about 0.7 MB a minute). It is drawn as a small player (play, pause, seek, time), played by the phone's
  own player (on with the screen off, in the notification). Leaving Journal while recording stops it and keeps it.
- **Sync**: files named `vid-…` and `voice-…` now travel with the sync like pictures (both directions). Other audio
  (a transcript's) still does not.
- **Colour sections as blocks**: each section is drawn as a block in its colour that you write inside (a light tint, a
  thin border, a coloured edge on the left, its name at the top in its colour), like the day boxes. The text in
  Journal.md is unchanged (`### {g} Name`), so sections already written show as blocks too.
- **Sections in reach**: at the end of the day you are in, a row of chips of your kinds (the day's own first, then the
  most used): a tap goes on with that section in that day, or starts it there; **+ New** starts a new kind. **Section**
  on the bar opens the picker as § did.
- **A simpler bar**: one row of big named buttons, Undo, Redo, Section, Media, Voice (Paste when something is copied),
  and **More**, which opens a second row with every other tool the bar had (nothing removed; More stays open or closed as
  you left it). A two-finger tap on the text undoes, a three-finger tap redoes.

How it is kept: `assets/web/jmedia.js` (the same file in the PC page) draws groups, videos and voice notes and runs the
bar; `jsec.js` draws the section blocks and chips; `Media.kt` brings files in, makes first frames, records;
`JWeb.kt` takes the keyboard's pictures; `Player.kt` plays videos; `MainActivity.kt` (the `media*` and `rec*` bridge
methods; answers through `jMediaIn`, `jMediaInfo`, `jClipMedia`, `jRec`); `Vault.list` lists `vid-`/`voice-` files so
the sync sees them. The page's hooks are added by the PC source's `media/patch.py`. Tested in Chrome with made-up files
and a fake phone bridge (`test/media/host.mjs` in the PC source); not yet on a real phone.

## A smooth opening, pictures that can always be deleted, titles and descriptions (1.13.0, PC 1.7.0)

Asked for: "polish everything and make the start smooth and quick, when it opens it like glitches, make a smooth transition
to the app, some loading or something. For images, you can add descriptions and titles for them. Also there is a bug where
images can't be deleted and are stuck."

- **Opening**: the app's splash (Android 12 and newer; a plain cover of the same colour on older phones) stays while the page
  starts, puts the journal where you go on writing and draws it, then fades into it (`MainActivity.reveal`, the page's
  `ready()`; never longer than 2.5 s). The keyboard comes up after the fade, and the line you go on is put about a quarter of
  the way down, so the keyboard does not move the page. The 1.6.0 copy of the page is no longer shown (it was the top of the
  journal, then the page jumped to where you write). Coming back after a while, the page fades in where you go on instead of
  jumping. Measured (4x slowed CPU, 400 days): the journal in place at ~0.8 s, as in 1.12.0.
- **Deleting pictures**: every picture, video and voice note has a menu (**⋯** on it, or a long press): Delete, with Undo. A
  picture on its own had none before (a tap did nothing), which is why pictures got stuck. A picture left inside a line of
  text (as Backspace used to leave one) has it too, with "Move it onto a line of its own". **Backspace** just under a picture
  marks it; Backspace again deletes it (it no longer joins the line below onto the picture's line, which showed its code).
  Typing on a picture's line puts the words on a line of their own. The file stays in attachments (for Undo and the sync).
- **Titles and descriptions**: ⋯ › Add a title or description (or a tap on them). They are kept in the line itself,
  `![Title](attachments/img-….jpg "Description")` (standard Markdown: the picture's alt text and title), so they sync
  and show on the PC. Shown under the picture; in a group, those of the one shown.

How it is kept: `jmedia.js` (`Pic`, `InPic`, the menus, the sheet, `bsKey`, `typeGuard`, `ready`), `jsec.js` (where the
cursor lands), `media/patch.py`'s `patch2` (its hooks: `JMED.ext()` in every writing editor, `JMED.ready()` after the
opening), `MainActivity.kt` (`reveal`, the splash's exit listener, `ready()` bridge). Tested in Chrome with made-up entries
and the fake phone (`test/media/ui.mjs`, `test/media/host.mjs`); not yet on a real phone.

## A smoother opening, a new video player with loop, fixes (1.14.0, PC 1.8.0)

Asked for: "The mobile journal, polish and fix everything. Add a smooth transition when opening it. Improve the video player,
copy some minimal open source software for, and add a looping functionality to the video."

- **Opening**: the keyboard the page asks for now comes up *behind* the splash, while the page finishes drawing; the splash
  fades into the journal once the keyboard's slide is over (followed with a `WindowInsetsAnimation` callback; on Android 10 and
  older, the page getting shorter), so nothing moves after the fade. In 1.13.0 the keyboard came after the fade, and the bottom
  bar jumped up before the keyboard got there. The keyboard is waited for at most 0.65 s, the whole opening at most 2.5 s. If
  opening takes longer than 0.7 s the splash's icon breathes (a small spinner on older phones). The fade is a little softer,
  with the icon growing slightly as it goes (`MainActivity.revealSoon`, `keyboardUp`, `reveal`, `waiting`).
- **Video player** (`Player.kt`, made anew): its controls follow the player controls of **AndroidX Media3**
  (PlayerControlView, https://github.com/androidx/media, Apache License 2.0): play / pause in the middle with back 10 s and
  forward 10 s beside it, the time bar at the bottom with the time gone and the length, hiding by themselves while it plays,
  the time bar moving every 200 ms. Its icons are Media3's, copied unchanged with their notice (`res/drawable/pl_*.xml`); the
  licence is in `assets/licenses/Media3-LICENSE.txt`. The code is Journal's own, on Android's built-in MediaPlayer and a
  TextureView, so the app does not grow by Media3's several megabytes.
  - **Loop**: the repeat button (top right) plays the video again and again; it lights up in the accent colour, says "Loop
    on" / "Loop off", and is remembered for the next video. Turned on after a video has ended, it plays it again.
  - A tap shows or hides the controls; a **double tap** on the left or right goes back or forward 10 s, in the middle plays
    or pauses. Drag the time bar to go anywhere.
  - It opens on the video's first frame (the one the journal shows) and fades into the video; it fades in over the journal
    and out again when closed. It keeps the screen on while playing, pauses for a call or another player, and when
    headphones are taken out; leaving it pauses it where it was. The title (if the video has one) shows at the top.
- **Fixes** found looking through the phone app:
  - Back (the gesture or button) sent Journal away with the section picker still open; it now closes the picker. Back while a
    voice note is recording stops it and keeps it; Back with only one kind of section shown shows them all again.
  - Going on with a section (its chip) whose last line was a picture or video put the cursor on that line, out of sight;
    it now goes on a line just under them. The same for opening, when where you left off was a picture's line.
  - In a group with a title, the dots (and the PC's arrows) sat over the title text; they are on the pictures again.
  - The outline (the right drawer) took every - ( ) ! out of an entry's first line, so "made-up" showed as "madeup".
  - Settings did not fit a phone's width and spoke of dropping files, Ctrl+wheel and Segoe UI; its rows now stack, and it
    speaks of tapping and the phone's own font. The empty files list says long-press instead of right-click.

How it is kept: `Player.kt`, `res/anim/pl_*.xml`, `res/drawable/pl_*.xml`, `Theme.Journal.Player`; `MainActivity.kt` (the
opening); `jsec.js` (`underMedia`, Back), `jmedia.js` (Back, the dots), `media/patch.py`'s `patch3` (the outline, Settings, the
files' hint). Tested in Chrome with made-up entries and the fake phone (`test/media/polish.mjs` and the earlier suites); the
player and the opening compile against Android 15's API (kotlinc), but neither has been run on a real phone here.

## Quicker typing and opening, measured on an Android emulator (1.15.0, PC 1.9.0)

Asked for: "The mobile journal still has lag, and is unpolished, it doesnt open quickly".

- **Typing**: each key made the page work out every mark (bold, links, maths, tags, headings…) of the *whole* journal again,
  and read every day's text, words and tags again; so did every move of the cursor. Now the marks are worked out only for the
  days on and around the screen (again as you scroll), and a key reads again only the day it was typed in. The colour sections
  are kept the same way. Short texts (under 30 000 characters) are drawn whole, as before.
- **Opening**: the journal file is read while the WebView starts (`MainActivity.early`), so the page's first ask finds it
  ready; the page reads each day's text only when it needs it, draws the 8 000 characters around the cursor first, and puts the
  cursor and the folds in place in one step instead of two. KaTeX (maths) loads after the journal is in place unless maths
  is near the top. When started from the icon, the keyboard is asked for as soon as the page starts (a hidden box holds the
  cursor until the journal takes it; anything typed into it goes into the journal), so its slide happens while the page
  starts instead of after.
- **Polish**: picture groups and the "⋯ earlier paragraphs" bar had margins, which CodeMirror leaves out of its heights; every
  line below a group was drawn up to ~24 px from where CodeMirror thought it was, so a tap near the top of a line could put the
  cursor on the line below it. Their spacing is now inside them. A day's box also ended across its row
  of section chips; it now takes the row in.

Measured, with a made-up 365-day journal (851 KB, pictures, a video, a voice note, three sections a day):
- On an **Android 14 emulator** on GitHub (`journal-perf` branch: `.github/workflows/journal-perf.yml`, `perf/`), inside
  the app's WebView: a key's work 27–33 ms in 1.14.0, 7–8 ms now; a cursor move 11–13 ms, now 2 ms. The emulator draws in
  software (no GPU), so every frame is slow for both versions and its opening times are too noisy to compare (11 cold
  starts each, in turns): no opening figure is claimed from it.
- In **Chrome** (the phone page, CPU slowed 6x): the journal in place in 900 ms (median of 9) against 1.14.0's 1155 ms; on
  the phone the splash then no longer waits up to 0.65 s for the keyboard.
- Not measured on a real phone. Each opening's steps are logged (logcat tag `JournalPerf`), so a phone on USB can show them.

How it is kept: the page changes are `speed/patch.py` in the PC source (run once on 1.14.0's page here; the PC's
`build_page.py` runs it too), `jsec.js` (`next`, `front`), `jmedia.js` (the groups' spacing); `MainActivity.kt` (`early`,
`plainStart`, `perf`). Tests: `test/speed/same.mjs` (160 random edits: what is kept equals a fresh read; the marks on screen
equal a whole-journal drawing), `early.mjs`, `blocks.mjs`, and the earlier suites.

## The big date at the top hidden on the phone (1.15.1)

Your pick on the question asked with 1.15.0: the big date heading at the top of the phone's journal repeated today's box's
own date right under it, so it is no longer shown on the phone (one CSS line, added by `speed/patch.py`'s phone part). A tap
on today's box's date goes where you go on writing, as the heading's tap did. The PC keeps its heading.

## Controls made after Obsidian's Android app (1.16.0)

Asked for: "The mobile journal controls feel finnicky, make it like obsidian, in fact, take a lot from obsidian both UI and
especially control wise." Obsidian's mobile controls were read from its public help pages and changelogs; none of its code or
files is used. The icons are Lucide's (ISC licence; the ones derived from Feather, MIT), the set Obsidian itself uses:
`assets/licenses/Lucide-LICENSE.txt`.

- **One bar above the keyboard**, as Obsidian's: icons in one row that scrolls sideways, Undo, Redo, Section, Media, Voice
  first (Paste when a picture is copied), then Today's section, the cursor pad, Commands, and every writing tool that was
  under More (heading, bold, italic, highlight, lists, task, link, colour, in/out, move up/down, fold, zoom). Each is 50×48.
  A long press on a tool says its name. The **keyboard button** is pinned at the right end: it hides the keyboard and keeps
  the cursor where it is; tapped again (or a tap on the text) the keyboard comes back. The bar takes the finger itself (it
  scrolls by hand): on Android's WebView a tap that reaches the page brings the keyboard back up while the writing has the
  focus, which would undo the keyboard button and open the pad over the keyboard. More and its second row are gone
  because every one of their tools is in the row.
- **Swipes**: a sideways swipe on the writing opens the files (to the right) or the calendar and the entries (to the left),
  following the finger; a swipe back, the dark area or Back closes them. While a panel is open the keyboard is down; it
  comes back when the panel closes. Swipes that start on pictures, the section chips or anything else that moves sideways
  are left to it. A swipe no longer moves the cursor (on 1.15.1 it landed where the finger lifted).
- **Pull down at the top** of the journal or a note: a ring fills; let go when it is full and the **commands** open, a list
  of every tool and place (search, open a file, the files, the calendar, settings, the keyboard, arranging the bar) that you
  search as you type; the last used come first. Also on the bar.
- **The cursor pad** (after Obsidian 1.16's Markdown gamepad): in the keyboard's place, big keys for ← ↑ ↓ →, a word left
  or right, the line's start and end, Select (the arrows then choose), the word then the line, in and out a level, the line
  up or down, Delete, Copy, Cut, Paste, All, and Keyboard to go back. Holding an arrow repeats. Copy and Paste use the phone's
  clipboard. A tap on the text brings the keyboard back and the pad gives way; Back closes it.
- **Arranging the bar** (Obsidian's "Manage toolbar options"): Settings › Controls › Arrange, or the command. Drag to change
  the order, the eye to take a tool off the bar (it stays in the commands); Reset. Settings also has the controls in a few
  words.
- The two top buttons are 48×48 (they were 40×40).

Two fingers tap to undo and three to redo, as before; a tap on a day's date still goes to where you left off.

How it is kept: `assets/web/jctl.js` (all of the above; the page calls `JCTL.init()` after `JMED.init()`), put into the
page by `tools/ctl_patch.py`; `MainActivity.kt` `keyboardHide`, `copyText`, `pasteText`; `jhost-android.js`. Tests in the PC
source: `test/ctl/ui.mjs` (Chrome as a phone, 88 checks), and the earlier suites. On an Android emulator
(`journal-perf` branch, `.github/workflows/journal-touch.yml`, `perf/touch.mjs`): on Android 14 (Pixel 6 profile) with a made-up journal, against 1.15.1. Seen working there: a tap puts the cursor on the letter tapped and Undo on the bar works (as in 1.15.1); a sideways swipe opens the files or the calendar and leaves the cursor and the scroll where they were (1.15.1 opened nothing, and its swipe moved the cursor and scrolled the journal); a swipe back closes; the keyboard button puts the keyboard down with the cursor kept and brings it back; a tool on the bar leaves a hidden keyboard down; a finger along the bar scrolls it; a tap on the text brings the keyboard back on the letter tapped; the cursor pad takes the keyboard's place, its arrows move the cursor, Copy and Paste go through the phone's clipboard, Back closes it and Keyboard brings the keyboard back; pulling down at the top opens the commands and typing goes into their box (the journal unchanged), Back closes them; a long press chooses a word and dragging on chooses more. Android 13 and later show their own "copied" preview over the bottom left for a few seconds after a copy and it takes taps there, so Copy, Cut and Paste are not on the pad's bottom row. Not tried on a real phone.

## Less freezing while writing and syncing, Clipboard links, opening times (1.17.0)

Asked for: "Theres still lag overall, especially in the start. Polish and fix everything", then "when you press the copyboard
links, they open, you don't have to go through the menu".

- **Saving**: half a second after you stop typing, the page handed the whole journal to the phone and *waited* while it was
  written, a daily copy made and the file flushed to the disk (`fd.sync()`); the page could not draw or take keys meanwhile.
  The phone now writes it on a thread of its own (`MainActivity.saveLatest`, one thread for the app) and answers at once; if
  writes queue up only the latest text is written. Anything that reads the files (every other bridge call, export, import,
  leaving the app) first waits, at most 3 s, for a write still going. A failed write says "Not saved: …" and the next save
  writes it again.
- **Sync with the PC**: every 2.5 s, sync's reads and writes in the shared folder (Android's document provider) were done on the
  page's own thread, so the page froze while the folder was read and written. They now run on a thread of the phone's
  (`syncLater`; the page hears back through `jHostDone`). Each look also turned the whole journal into JSON twice only to
  see that nothing had changed; it now compares the texts directly (with a made-up 871 KB journal in Chrome, CPU slowed 6x:
  a look with nothing new 32 ms → 16 ms; after a typed word 117 ms → 100 ms).
- **Typing**: each key re-read the whole journal to find picture lines (`jmedia.js`'s list of groups); the list is now
  carried from one change to the next and only the changed lines are read again (400 random edits compared with a full read:
  the same). The page's work for a key, Chrome with the CPU slowed 6x, made-up 871 KB journal, median of 80 keys over 3 runs:
  39 ms → 30 ms (90th percentile 58 → 42 ms).
- **Opening**: KaTeX's styles are asked for with KaTeX (the page waited for them before running anything), and sync
  (`jsync.js`) starts once the journal is in place instead of before the first frame. In Chrome (6x) the journal is in place
  at about the same time as 1.16.0 (≈1.2 s, within the noise); what is left there is the editor itself. A real phone may
  differ, hence:
- **Settings › Opening times**: each of the last 8 openings' steps (the app started, the WebView, the page's code, the journal
  read, the editor, the cursor placed, in place, shown, the keyboard), in seconds from the tap, with the journal's size,
  Android's and the WebView's versions and how long the last save took. No journal text is in them, so a screenshot can show
  what is slow on a given phone. Kept in the app's own settings (`timings`), from `perf()` and the page's marks (`jfast.js`).
- **Clipboard page**: a tap on a link in a copy opens it (links are underlined); a tap anywhere else on the card still copies
  it, and the ⋮ menu and long press keep everything they had.

On the **Android 14 emulator** (`journal-perf` branch, made-up 851 KB journal, inside the app's WebView): the page's wait
when it saves went from 16 ms to 10 ms (median of 6; what is left is handing the 851 KB text to the phone). The emulator's
disk is the computer's, where flushing is quick; a phone's flash storage usually takes longer to flush, so the gain there is
likely larger, but it was not measured. A key's work there: 9.0 → 7.7 ms (median). Its opening times stay too noisy to
compare (software drawing), as before; Settings › Opening times filled in there as it should. The touch checks
(`perf/touch.mjs`) give the same results for 1.16.0 and 1.17.0. Not tried on a real phone.

How it is kept: `tools/fast_patch.py` (run once on 1.16.0's page: KaTeX's styles, sync and `jfast.js` loaded later, the
page's step marks, the Clipboard link tap), `jfast.js`, `jmedia.js` (`scanMoved`), `jsync.js` (`docText`, `sameAs`; the same
file goes to the PC source), `jhost-android.js` (`jSaveFailed`, `later`), `MainActivity.kt` (`SAVER`, `SYNCER`,
`flushSaves`, `syncLater`, `keepTimings`), `Sync.kt` (its folder ids kept safe across threads). Tests in the PC source:
`test/fast/host.mjs` (28 checks with a fake phone: saves answered at once and a failed one written again, sync answered later,
the link tap, the opening times), `test/fast/scan.mjs`, and every earlier suite (all pass).

## A quick opening: today's text and the keyboard at once (1.18.0)

Asked for: "Is it possible to make it much quicker, much more? Like notally". The phone's own Settings › Opening times
(1.17.0) showed where the time went on a real phone: the app itself is up at 0.07 s, but the web editor's code takes until
0.6–1.0 s from the tap (loading and compiling the page's scripts, the largest step every time), and the keyboard comes after
that, so typing could start at about 1.0–1.1 s. NotallyX is quick because it draws everything natively; the journal's editor is
a web page, and no tweak of the page removes that start.

So, opened from its icon, the app now first shows **its own native box** (`Quick.kt`): the part of today's journal where you
go on writing, drawn the way the page draws it (today's box, its date, the colour section you are in, the text size and colours),
with the cursor where the page would put it and the keyboard asked for at once. Typing works straight away. The page starts
behind it; as soon as its journal is in place it takes the box's text and cursor (`jquick.js`, `jQuick`), and when it has drawn
itself the box fades into it, with the keyboard staying up and the cursor where it was. The rest of the app is unchanged:
everything the page has is there once it takes over, typically within a second.

- **What the box shows** is kept when Journal leaves the screen (`quickSnap`: the paragraphs around where the next opening
  lands, up to the next heading, with a little text before and after to find it again exactly, the day, the section and the look),
  in the app's own settings (`quick`), not in Android's backup. A new day shows an empty "Start writing…" box under today's
  date; what you type there begins today's page as before. Under a picture, or in a day with nothing written yet, the box is
  empty and what is typed goes where the page puts the cursor. On a heading, with nothing kept yet, within 3 hours of writing
  late on the day before (the page then opens there, as it did), when opened from a notification or a shared file, or after
  Android closed it in the background, the usual opening is used.
- **Nothing typed is lost.** Each key in the box is kept at once; if the app is closed before the page took over, the next
  opening shows it in the box again and hands it over then. The page puts it where it came from only if that part of the
  journal is still the same (checked with the text around it); if it changed meanwhile (a sync from the PC), what was typed is
  added where you left off and a note says so. Handing the same text over again changes nothing, so nothing is added twice. The
  kept copy is let go of only after the page's save of it is written.
- **The handover** happens in a pause of typing (0.45 s; if you keep typing, after at most 5 s). A key that reached the box
  during the switch is passed on to the page; Android can drop a key pressed in the very moment the keyboard moves to the page
  (a few hundredths of a second), which is why the switch waits for a pause. If the page does not answer (it should in well under a second), it is shown as it is
  after 6 s (or 15 s if it never says it is ready) and what was typed is kept for the next opening, saying so.
- **Settings › Opening times** shows the new steps: Text shown (the box on the screen), First key, and Editor took over.

On the **Android 14 emulator** (`journal-perf` branch, `perf/quick.sh`, made-up 871 KB journal; it draws in software and is
several times slower than a phone, so the order of things says more than the times): opened from cold with words typed 0.6 s
after the tap, 1.18.0 had today's text on the screen at a median of 0.96 s from the app's start and the keyboard up at 1.78 s;
1.17.0 showed the journal at 3.82 s and had the keyboard up at 4.27 s (medians of 5 openings). The early words went in once,
where the cursor was, and words typed after the switch followed them; 1.17.0 lost the early words there. Typed into, left with
Home and the app killed at once, then opened again: the words were in the journal once. The full editor took over later than
1.17.0 showed it there (median 5.18 s against 3.82 s): its WebView now starts just after the box, and the emulator also draws
the keyboard in software meanwhile. On a phone making the WebView took about 0.15 s, so the delay there should be small, but
that is an expectation, not a measurement; Settings › Opening times shows it. The touch checks (`perf/touch.mjs`) on the quick
opening give the same results as 1.17.0. Not tried on a real phone.

How it is kept: `Quick.kt` (the box), `assets/web/jquick.js` (the page's side; added to the page by `tools/quick_patch.py`, run
once on 1.17.0's page), `MainActivity.kt` (the quick start in `onCreate`, the WebView made once the box is drawn and the window
has the focus, `quickBegin`/`quickSend`/`quickAcked`/`quickFinish`, the bridge's `quickKeep`, `quickAck` and `quickTake`, the
WebView's `setNeedInitialFocus(false)` so a key from a hardware keyboard does not move the page's focus to its first button),
`jfast.js` (the new steps). Test in the PC source: `test/quick/page.mjs` (35 checks: what is kept, the handover, more typing, a
late key, a changed journal, a new day, nothing added twice, the text taken at the page's boot, an older state coming late).

## The quick opening's switch made seamless, a quicker side panel, quieter loading (1.18.1)

Asked for: "I whish for you to work on it more, I dont want to ask you to do it again" (the phone journal's speed and
polish). No features were added or removed; this is what was still slow or rough, found by measuring and filming.

- **The switch from the quick box to the full editor.** The box is now laid out exactly like the page: the same margins, the
  same day box and section block (their corners, padding and gaps), the same label and date sizes, the same 24 px lines with
  no extra font spacing, the same simple line breaking. The page then scrolls so the cursor sits at the same height as it did
  in the box (`cy`, measured to within 1.5 px in the test), so the text lines stay where they were when the page takes over.
  The box's two bars are pictures of the page's real bars, taken just after each switch (`files/quick`, only when nothing is
  over them and the screen width is the same), so after the first opening nothing changes there either; the very first time
  the box shows plain bars of the same colours. The switch also waits until the page's own picture is drawn: covered by the
  box, the WebView could still show an old picture (the page before the journal was in it), which the emulator showed through
  the fade for a moment. The box keeps the keyboard while it waits, and a key typed meanwhile is handed over too.
- **The entries panel** on the right (the calendar and the list of days, opened with a swipe to the left) did about 6400
  elements' worth of layout and style work every time it opened or closed, and again when going back to the journal from a note. It now builds the first rows at once and the rest a moment later,
  and the browser skips months that are off the screen. Chrome with the CPU slowed 6x, made-up 871 KB journal: opening
  836–1079 ms → 156–192 ms, back to the journal after a note 476–518 ms → 48–54 ms, closing about 226 ms → 30 ms of work. The
  colour sections under each day in the list are drawn with the rows instead of afterwards.
- **Loading after the opening.** The maths renderer (KaTeX), sync and the opening timings used to load right after the journal
  was in place, which on a slow CPU took about 0.3 s of the page's thread while you were already typing. They now wait for a
  0.7 s pause in typing (maths at most 1.5 s if the journal has `$` in it, else 4 s; sync and timings at most 5 s), and the
  journal is no longer redrawn for the maths when it has none.
- **A doubled text after a half-finished save.** If Android closed the app in the moment the page was saving what the box had
  handed over, the next opening could add those words again (the emulator showed it once; 1.18.0 had it too). The page now
  sees that the journal already holds part or all of it and replaces or keeps it instead of adding it twice.

On the **Android 14 emulator** (`perf/quick.sh`, made-up 871 KB journal, 1.18.0 against 1.18.1; it draws in software and is
several times slower than a phone): filmed, the text and the bars stay exactly where they were when the full editor takes
over, and only what is below today's text (the sections row, the day before) fades in; 1.18.0's box started at the top of
the day, so the text jumped when the page took over. Words typed at once went in once, also after the app was killed right
after typing. Today's text showed at a median of 1.13 s from the app's start in 1.18.1 and 1.14 s in 1.18.0 (5 cold openings
each; between runs this moves by ±0.2 s there). The full editor took over 0.16–0.24 s after it was in place, once its picture
was drawn; there the WebView's first drawing (done in software) sometimes held the app for up to 2.7 s, and the box then
stayed up until it was done instead of fading into an old picture. On a phone that first picture should come within a frame
or two.

Unchanged: per-key typing cost, and scrolling, where CodeMirror redraws the lines coming into view in short bursts (50–90 ms
at a 6x slowed CPU); making that smaller would mean changing the editor itself. Only a real phone can show how the switch
looks there (Samsung's own font may wrap lines differently from the emulator's), and Settings › Opening times gives the
real times.

How it is kept: `Quick.kt` (layout, `keepIme`, `keepBar`, `bars`), `MainActivity.kt` (`quickBars`, `quickWhenDrawn`),
`assets/web/jquick.js` (`alignTo`, `within`), `assets/web/index.html` (`sideDraw` in parts, `sideFlush`, `lateRun`),
`assets/web/jsec.js` (the sections' rows drawn with the list). Test in the PC source: `test/quick/page.mjs` (51 checks; new:
the bars' and box's measures, the cursor's height, a half-saved text, more saved than the box).

## An opening that shows the page itself, colour sections as real sections, dates as built-in parts (1.19.0, PC 1.10.0)

Asked for (2026-12-30): "The opening of the mobile journal is still wrong, it opens with empty sections then the pop, fix
the start. Plus coloured sections are very stupidly designed, why can't do line breaks and things like that. They are
basically the same as a date sections, they sections grouped into a date section, its better you make them like sections
and the date section AMA's some clean group", and "The obsidian ## behavior and stuff like that is unnecessary and
annoying. Make the date an internal element or somethinf".

- **The opening.** The quick box (1.18.0) drew only the part you go on in: today's date, that one section and its text, or
  an empty block when the cursor was under a picture. When the page took over, the rest of the day (the other sections, the
  sections row, the day before) and the pictures came in around it. Now, in a pause in typing (1.2 s, at most every 2.5 s,
  only with the keyboard up and nothing over the page), the phone keeps a picture of the page just as it is
  (`files/quick/pic.png`, the app's own files). When Journal leaves the screen and the page still looks exactly like that
  picture (the same text, cursor, scroll and folds, and the cursor where the next opening puts it), the next opening shows
  that picture at once with the keyboard coming up, and only the line you go on in is live: a text box over it, see-through
  until you type (then that line is drawn on the picture's own colour). The page starts under it, puts its cursor at the
  same height and takes over when its own picture is drawn, so the switch shows nothing new. If the page changed after the
  last picture (typed and left within a second, a sync from the PC, a new day), the box is drawn as in 1.18.1.
- **Colour sections are real sections.** A section runs to the next section or the end of the day, blank lines included:
  Enter at the end of a section, blank lines and anything typed after them stay inside its block (before, a new line at
  the end fell outside it, onto the day). Only the blank line that parts one day from the next is left out. On the phone a
  day that has sections is a quiet group around them (no tint of its own, a faint edge); a day without sections keeps its
  box. Backspace in a section with nothing written in it takes it back.
- **Dates and section names are built-in parts.** Their `## 2026-12-30` and `### {g} Name` lines are never shown or edited
  as text, also with the cursor next to them: the cursor goes round them (arrow keys, taps), and Backspace, Delete or Enter
  can't join them to a line or break them. Selecting across one and deleting still takes it away (Undo brings it back). The
  journal file is unchanged: the same Markdown lines, so older entries, the PC and the sync read it as before.
- **A fix:** a key typed on the last line of the day you are in (just above the sections row) could join that line to the
  next day's date (since 1.12.0: CodeMirror drops a line break there when a block widget ends the line). The sections row is
  now placed before the next day's line, where this doesn't happen.

How it is kept: `Quick.kt` (picture mode: `picFor`, `keepPic`, `showText`), `MainActivity.kt` (`picTake`, bridge
`quickPic`), `assets/web/jquick.js` (`picInfo`, `picTry`, `foldsSame`), `assets/web/jsec.js` (`secLast`, `spans`, `guard`,
the sections row), the PC source's `sections/heads.py` (run on this page once; `box-top` for the day boxes). Tests in the PC
source: `test/sections/real.mjs` (PC and phone), `test/quick/pic.mjs`.

Measured on the API 34 emulator (branch `journal-perf`, `perf/open.sh`, run of 2026-12-30, made-up journal), 1.18.1 against
1.19.0, filmed from the tap: 1.19.0 kept its first picture in 552 ms and later ones in 118–155 ms; for a plain reopening,
a reopening after typing words and a reopening after Enter at a section's end the box was the page's picture, and the
frames from the end of the system splash through the switch match the page (the plain case within a sub-pixel of text
smoothing, the other two identical). 1.18.1's box differed from the page in 8–12% of the upper screen until the switch.
A new day still used the drawn box (by design). Not yet tried on a real phone.

## Days as a date with blocks, a simpler bar, pictures large in place, an opening in one step (1.20.0, PC 1.11.0)

The user's words (2026-12-30): "Opening is still weird and buggy, and you didnt implement the visuals for the colored sections
and date section. Also make the bottom tab simpler thee undo buttons colour and image are enough, the others are hidden
somewhere", "Simulate it yourself and ensure its fixed", and "remove that thing when you click an image it opens another tab.
When you click it, it zoomed in it, you can swipe with the groups".

- **A day is its date with blocks under it** (phone and PC): the writing that is in no section is one block, each colour
  section a block in its colour, all of one width, a small gap between them; the date stands above them as the day's heading
  (no box around the day any more, and on the PC no rule under the date). A new day shows its empty block to write in. The
  blank line that parts two days takes no room (it is part of the date, see 1.19.0), so the sections row sits right under
  the day's last block. Journal.md is unchanged.
- **The bar**: Undo, Redo, the colour section and Pictures, sharing the bar's width, and More (⋯). Every other tool, the
  keyboard's button and Arrange are in More, each with its name; they are in the commands too (pull down), and any can be put
  back on the bar in Settings › Toolbar (a new setting, so the four are the start for everyone).
- **Pictures** open large over the page instead of in a tab: swipe (or ‹ › and the arrow keys on the PC) through the rest of
  the group, ✕, Back, Escape or a tap beside the picture closes it, and the group then stays on the one you stopped at. Its
  title and description show under it. A video in the group plays as before.
- **The opening**: the app no longer draws its own imitation of the page (only like the page, so the rest of the day came in
  around it when the page took over). The quick opening is the page's own picture, kept in a typing pause, shown only when
  the page on leaving still looks exactly like it and the app version is the same; otherwise the splash stays until the
  journal is in place with the keyboard up, then fades once into it. The quick box's text field asks the keyboard for the
  same things as the page's editor (no capitals at a sentence's start, no auto correction), so the keyboard no longer changes
  from capitals to small letters at the moment the page takes over. The splash's icon begins to breathe after 1.5 s (was
  0.7 s, just before a phone's page is in). Settings › Opening times marks an opening that showed the page's picture.

- **What the emulator's films of the opening found, and what changed for it** (eleven ways of opening, 1.19.0 and this
  build, `journal-perf` branch): 1.19.0 showed half the page and then the pop when opened again, after typing and leaving at
  once, and on a new day. This build's first try still had three faults, now fixed: opened again with a long paragraph
  where you write, the page took over a line higher than its picture (the live line over the picture held the whole
  paragraph and wrapped it unlike the page; it now starts at the cursor's line as drawn, and until you type the page goes
  where the picture has its cursor); on the splash, the empty page showed for one frame between Android's splash and the
  app's copy of it (the app now begins with the same splash of its own under it); and back after 20 minutes the page faded
  out and in a few lines lower (with the cursor already where you write and in sight, nothing moves now).
- **Line heights**: since 1.19.0 the editor took each date as shorter than drawn (it measures a line when it draws it, not
  when only its look changes), so a tap near a line's bottom could land on the line under it and a jump landed off. It now
  measures again whenever the drawn writing is not as tall as it reckons (phone and PC).

How it is kept: `assets/web/jsec.js` (`leadOf`, the blocks in `boxPlugin`, `jsep`, `heightPlugin`, `inSight` in `front`),
`assets/web/jctl.js` (`BAR4`, More), `assets/web/jmedia.js` (`openPic`, the viewer), `assets/web/jquick.js` (`picInfo`: the
live line from the cursor's drawn line), `Quick.kt` (`plan`, `picReady`, `NO_DRAWN`, `noteCy`), `MainActivity.kt`
(`splashUnder`), the phone page no longer adds its day boxes (BOXP). Tests in the PC source: `test/media/view.mjs`,
`test/sections/heights.mjs`, a long-paragraph case in `test/quick/pic.mjs`; the controls, media, sections and speed tests
follow the new look and bar.

## Hide a day, paper themes with their own fonts, the bottom bar back (after 1.26.0, PC unchanged)

The user's words (2027-01-02): "ASD the ability to hide date sections, add more themes", "Add other more paper like themes, with
different fonta", and "Bring back the bottombar".

- **Hiding a day:** a chevron at the end of each date's row (phone only; the PC keeps its ▾ beside the date, under the mouse). A tap
  hides the whole day, all its entries, and leaves its date and one quiet line ("Hidden · 19 words"); a tap on the line or the
  chevron shows it, and so does anything that puts the cursor in it (a tap on its date to go on writing there, the opening, a search).
  Hiding the day the cursor is in puts the cursor on its date, keyboard down. Only this phone's view changes (localStorage
  `journal.fold`, as the PC's folds), never the journal. Test: `test/days/hide.mjs` in the PC source.
- **Paper themes:** Book (a book's cream page, brick red), Typewriter (typing paper, ribbon red), Notebook (bright white, blue ink),
  Newsprint (grey newsprint, slate blue), written by `tools/looks_patch.py` like Mist and Sage (grounds `dl` lighter or darker). Each
  writes in its own font, the writing and the dates (menus and Settings stay in Inter): Literata, Courier Prime, Kalam, Newsreader,
  the Latin files from Google Fonts in `assets/web/fonts`, all under the SIL Open Font License 1.1 (`assets/licenses`);
  `font-size-adjust` gives each Inter's x-height. A font picked in Settings › Fonts › Text still wins (`html[data-tf]`). The app's
  quick opening types its first line in the nearest of Android's own faces (`Looks.kt` face) until the page takes over.
- **The bottom bar** is back as 1.25.0 had it (see-through glass, blurred, an edge), and its picture is kept for the quick opening
  again.

## More themes, Darkness, an invisible bottom bar (1.26.0, PC unchanged)

The user's words (2027-01-02): "Add other themes, allow for changing of the darkness", and "Instead of the bottom bar being clear, its
fully invisible with the icons showing".

- **Themes:** Settings › Theme has eight: Paper, Sepia, Mist, Sage (light), Dark, Black, Night, Forest (dark). Mist and Sage are the
  paper look with its greys turned cool blue and soft green, Night and Forest the dark look with its greys turned deep blue and deep
  green (same lightness, the theme's hue), each with its own accent; the sections' colours stay. `tools/looks_patch.py` writes them
  (`assets/web/jlooks.css`), from the same table of colours and roles as `themes_patch.py` (which it runs again on a copy of the
  original files), so a colour of the page is never written twice by hand.
- **Darkness:** five stops under the themes, the theme as it is in the middle (the page's `data-dk`, -2..2; one for every theme). Only
  grounds, sheets and lines change, the writing stays: darker takes a dark theme's grounds towards black (less for Black) and a light
  theme's towards its ink; lighter the other way. The app has the same colours (`Looks.kt`, written by the same tool) and, for
  Android 13+, a splash style for every theme at every step (`res/values-v31/looks.xml`), so the opening is one colour; the page's
  picture for the quick opening is kept with its theme and darkness and shown only in the same.
- **The bottom bar:** no glass, blur, edge or shadow, in every theme; only its icons over the page, each with a soft halo in the page's
  own colour so it can be read over writing (`jctl.js`). The quick opening no longer keeps a picture of the bottom bar (it would hold
  the writing that was under the icons): the box drawn by the app has the page's ground there, and keeps the top bar's picture only
  when it was made in the same theme and darkness.
- **Tests:** `test/theme/ui.mjs` checks all eight themes and every step of each against the app's table (the page's ground and the
  app's must be the same colour); `test/ctl/ui.mjs` the invisible bar.

## Colour sections as a dotted line (1.26.0, PC unchanged)

The user's words (2027-01-02): "Instead of a coloured background for the colored section, make a dotted coloured outline with an
interesting animation or something like tgay". In every theme, a colour section on the phone is no longer a tint behind its writing
but a dotted line round it in its colour, on the empty page (`jsec.js`, the section blocks' layer `.jsboxes`: each block holds an SVG
path, a rounded rectangle with a whole number of round dots, `pathLength` = the number of dots, so the line has no seam).

- **The animation** (the ask left it open; my design): the dots go on round the section as you write in it, a third of a gap for each
  key (back for Backspace), sliding there in half a second, and rest when you stop, so nothing moves while you only read; a new
  section, or one given a new name or colour, draws its line round itself once (a turning mask, 0.8 s); the section with the cursor
  is at full strength, the others a shade fainter. Where Android's settings ask for less motion, nothing slides or draws itself in.
  The dots' places are kept (`localStorage` `journal.dots`), so the page's picture at the next opening shows them where the page will.
- **White:** its block was white with black writing; with nothing behind it black writing could not be read on Dark and Black, so the
  white section's dotted line and writing are the theme's own writing colour (white on Dark and Black, ink on Paper and Sepia).
- The PC keeps its filled blocks (the changes are for `PHONE` only), so this `jsec.js` can go to the PC as it is.
- **Tests:** `test/sections/outline.mjs` in the PC source (every theme, the animation, white, less motion, the PC).

## Themes (1.25.0, PC unchanged)

The user's words (2027-01-02): "How to put it in dark mode", then "Add other themes". Settings › Theme, first in Settings, shows four;
a tap switches at once, and the pick is kept by the page (`localStorage` `journal.theme`) and by the app (`Themes.kt`, preferences `theme`).

- **Paper** (the default): 1.24.0's look. **Sepia**: the paper's design in warm brown tones (`#f4ecd8`, ink `#3b2f20`, a burnt-orange accent
  `#a8532a`; the sections' colours kept). **Dark**: 1.23.2's page exactly (the grey of 1.21.0 the user asked back for), checked pixel by
  pixel against it. **Black**: the dark look with its surfaces black (`#000`, sheets `#0d0d0d`, lines `#262626`). Every theme has the
  same type, Inter.
- **One set of files:** `tools/themes_patch.py` (run once, on 1.23.2's page and modules, git 374a540, and 1.24.0's `jpaper.css`) writes
  each colour `paper_patch.py` turned as `var(--ppN,<1.23.2's colour>)`: with no theme class every var falls back to the dark colour,
  so Dark is 1.23.2 itself; `jthemes.css` (its top part written by the tool) gives the vars their values under `html.paper`,
  `html.sepia` and `html.black`, and `jpaper.css`'s own colours became `var(--s-<colour>,<colour>)` so Sepia can turn them. Paper and
  Sepia take `jpaper.css`'s design (class `paper`, Sepia `paper sepia`); Dark has no class, Black `black`. A new colour in the page's
  styles shows in every theme as written: give it a value per theme in `jthemes.css` when it must differ.
- **Before the page is drawn:** `index.html`'s first script asks the app (`JournalAndroid.theme()`), else the page's own pick, and sets
  the class. The app makes its window in the theme's style (`Theme.Journal`, `.Sepia`, `.Dark`, `.Black`, set before the window), its
  bars, its own splash and the quick opening's box in the theme's colour, the clock and buttons dark on a light theme, light on a dark
  one; the page's picture for the quick opening is kept with its theme and shown only in it. On Android 13+ Android's splash takes the
  theme too (`setSplashScreenTheme`, kept by Android from one opening to the next); Android 12 can't, so there its splash stays paper.
- **When Android brings Journal back** after ending it in the background, it shows a plain window from the manifest's theme before the
  app runs: with a dark pick that was paper for about 2 s (emulator films). On Android 12+ the app now sets its night mode from the pick
  (`UiModeManager.setApplicationNightMode`, kept by Android), and `values-night-v31` gives `Theme.Journal` the dark colours, so a
  dark pick opens dark there too. Only the very first opening after an install is paper, since nothing has been picked yet.
- **A crash found in the same films** (there since 1.22.1, now and then): Journal closed about a second after opening, as the keyboard
  started to slide up. The keyboard's `onStart` took the opening's cover out of the window while Android was handing that start to each
  view in turn (`NullPointerException` in `ViewGroup.dispatchWindowInsetsAnimationStart`). The cover now goes a frame later.
- **Tests:** `test/theme/ui.mjs` in the PC source (the four themes, the app's pick first, the picker, every var given a value).

## The paper look (1.24.0, PC unchanged)

The user's words (2027-01-01), with a picture of a printed product sheet: "Copy this minimilst clear appealing visual design, take your
time and redo everything." Only the look changed; every feature, gesture and fix stays.

- **What it takes from the sheet:** warm paper (`#faf9f5`), near-black ink (`#21201c`), one cobalt accent (`#3150c9`: the cursor,
  links, tags, today's label), hairlines in place of boxes (`#e4e2dc`, days apart by a rule `#d9d7d0`), small grey labels (`#8f8e89`,
  never in capitals), white sheets with a soft shadow for what lies on the paper (panels, sheets, menus, Settings, the white section),
  and Inter as the type (SIL Open Font License, `assets/web/fonts/inter-*.woff2`, `assets/licenses/Inter-LICENSE.txt`). A font picked in
  Settings still comes first.
- **The page:** each day's date is its title (23 px), the weekday and time a small grey label at its right ("Today · Friday" in cobalt),
  a hairline above every day but the first. Colour sections are paper tinted 12% in their colour (10 px corners); the colours are a
  little deeper than the dark look's so a dot or tint holds on the paper; the colour icon keeps its three dots in their own colours.
  Timelines are drawn like the sheet's measurements: a hairline card, a ruled track with ends, solid spans. The bar is a see-through
  white strip (64%, blurred); the picture viewer is paper too, its count a grey "1 / 2".
- **Where:** `tools/paper_patch.py` (run once on 1.23.2's page: every colour written in `index.html`'s styles and in `jctl.js`,
  `jsec.js`, `jmedia.js`, `jtl.js`, `jfast.js` turned by what it does: page, surface, raised sheet, line, text, shadow); `jpaper.css` (the
  look's own design, linked after the page's styles, selectors under `html.paper`); `index.html` `:root`; `MainActivity.kt` (`BAR`, the
  status and navigation bars' icons drawn dark), `Quick.kt`, `Player.kt` (a lighter cobalt on its black), `AuService.kt`,
  `res/values/colors.xml`, the themes (Material Light, so the phone's own dialogs, such as the time picker, are light). The page, the
  splash and the WebView's background are one colour, or the opening blinks.
- **The opening's icon:** Android draws the app icon's dark layer as a dark disc behind it when that layer is unlike the splash's colour;
  on the paper it is, so the splash names the icon's picture alone (`windowSplashScreenAnimatedIcon`, `res/values-v31/themes.xml`) and
  it looks as it did: the note, 288 dp across, as the app's own splash under it draws it. The launcher icon is unchanged.
- **Shared files:** `jsec.js`, `jmedia.js` and `jtl.js` here now carry the paper's colours; the PC's copies (its source zip) keep the
  dark ones. Copying them to the PC would turn half of the PC's page to paper.

## The original colours again (1.23.2, PC unchanged)

The user's words (2027-01-01), after the black of 1.22.0: "Revert the colours back background and everything, make them more
appealing if possible"; then, of 1.23.1, where the sections' colours, code and the small grey words had been refined: "I said revert
it back to the original colour scheme, the new one looks weird". So every colour is 1.21.0's own value, none of them refined.

- **The values:** page, opening screen and bars `#1e1e1e`, side panels `#232323` (with their soft shadow), sheets and menus `#2b2b2b`,
  boxes and the search `#2a2a2a`, lines `#363636`, code `#262626`, small grey words `#666`, sections 15% of their colour over the page,
  the faint strip behind a group of pictures, the see-through bar. The timelines' card, new in 1.23.0, is `#2a2a2a`; the white section
  stays white; the colour icon stays the three dots (asked for after 1.21.0). Nothing but colour changed.
- **Where:** `tools/grey_patch.py` (run once on `index.html` after `black_patch.py`), the phone's styles in `jctl.js` (`--sheet`,
  `--panel`, `--glass`), `jsec.js`, `jmedia.js`, `jtl.js`; `MainActivity.kt` (`BAR`), `Quick.kt`, `AuService.kt`,
  `res/values/colors.xml`. The page, the splash and the WebView's own background must be one colour, or the opening blinks.
- **Checked** by photographing 20 screens of 1.21.0 and of this version with the same made-up journal and comparing every pixel: only
  the colour icon and what is new since (the Timeline tool, the white colour) differ.

## The keyboard over a whole page, the cursor where it belongs (1.22.1, PC unchanged)

The user's words (2027-01-01): "There are cursor issues and the opening is still off"; and earlier (2026-12-30): "Simulate it
yourself and ensure its fixed, 5 times ive told you".

**Why the simulated phone had passed.** It was Android 14 with WebView 113; a phone of today has 126 or later, where CodeMirror
takes its keys through EditContext, which was never run here. And the films were measured in the top half of the screen only.
`perf/device.txt` (branch `journal-perf`) is now Android 16, 1264×2780, WebView 133, Gboard with taps on its own keys; `cur.mjs`
tests the cursor (the page's, the editor's and the drawn one compared after each step), `void.py` looks at the whole frame.

- **The cursor.** With EditContext, a selected word typed over or deleted threw the cursor to the start of the paragraph, and the
  next letters landed in two places. It is off on the phone (`EditorView.EDIT_CONTEXT=false` in `index.html`; others met the same:
  openchamber PR 3549). Without it the editor reads what the WebView did to the page, which goes wrong beside a block drawn in
  place of its lines, so `jmedia.js` (`phoneKeys`) takes Backspace, Enter and letters there before the WebView does: under and on a
  picture's line, under a formula, over a selection of several lines. A tap at a picture's edge puts the cursor under the picture;
  Backspace on a picture's own line marks the picture, and again deletes it (it took a letter of the link, which became text).
- **The keyboard lies over the page** (Android 11 and later; 10 and older as before). The WebView used to be made shorter at the
  start of each slide: half a page over a black half until the keyboard was there, everything laid out again, pictures (sized by the
  screen's height) smaller each time, up to four scrolls to the cursor. Now it keeps its height and the app says how much is
  covered (`jKb(px, ms, curve, when)`, `kbNow()`): the bar rides with the keyboard by the phone's own curve, and the page moves
  once, only if the cursor's line would be covered. In the page ask `JCTL.seenH()`, `kbLow()`, `kbUp()`, never `innerHeight`; in
  styles `--kbh` and `--vvh`.
- **The opening.** The page's picture was shown as soon as it was read, the keyboard came later. Now the icon stays until the
  keyboard starts (at most 0.9 s, `VEIL_MAX`) and fades into a full page while the keyboard slides in. Coming back to Journal, the
  bar stays where it is while the keyboard returns (at most 1.5 s, `kbBack()`).
- **Tests:** `test/ctl/kb.mjs`, `test/ctl/keys.mjs` in the PC source; on the emulator `perf/cur.sh`, `open.sh`, `touch.sh`.

## Swipes that work as fingers move, everything black, the colour icon back (1.22.0, PC unchanged)

The user's words (2026-12-31): "Things like the obsidian swipping isnt 5yere. Change the colour icon back, dont change things
without telling me", "The dark background isnt there, is there anything you left", "Make everything dark black theme".

- **The side panels.** Until 1.21.0 a swipe had to be within 30 degrees of level from its first 16 px, begin moving within 0.45 s,
  not start on a picture, and end past 40% of the panel's width: the speed was read at the very lift, where the finger stands
  still, so a flick never counted. With made-up fingers 5 of 11 natural swipes each way did nothing (a quick flick, one that slows
  at its end, 35 and 40 degrees, a thumb's arc). Now the direction is settled once, at 10 px, by which of the two is more, as the
  browser settles its own scrolling, so nothing falls between a scroll and a panel; where the finger's speed over its last 100 ms
  would carry it decides at the lift (past a third of the way it opens). A single picture, or a group at its first one, gives
  the swipe on. The calendar and the entries are drawn as the panel starts to come in (it came in empty, then they popped in).
- **The pull for the commands** also works in the middle of the page, from its top edge (`#jedge`, 40 px), as Obsidian's does when
  its bars are away. A tap there goes to the words under it; a quick flick there goes up the page.
- **Settings and the menus** go down with the finger, as the sheets do.
- **Found on the emulator:** a swipe the phone takes over (touchcancel) threw an error and left the panel half in, since 1.16.0;
  a flick on a busy phone was timed by when the page got to it, now by the finger's own clock (`when()`); Settings pulled down
  brought the keyboard up; a long press on a picture with the keyboard up moved the page to the cursor under the menu
  (`menuKeep()`). The dark behind a panel has its own layer while it moves: the whole screen was drawn again for every frame.
  The right panel stalled in the middle of its swipe (its months were laid out as they came into view, the older ones put in 260 ms
  later): it is now drawn and laid out ahead, in a pause of 2.5 s with the keyboard up, 0.9 s without (`fillSoon()`); right after
  typing it comes in as it was and is brought up to date once it is in. At 6x slowed CPU: 16 ms a frame, no longer one of 60-110.
- **Black**: `tools/black_patch.py` (index.html's own colours, once, after `look_patch.py`) and the end of `jctl.js`'s styles; what
  lies over the page is set off by a thin line. The app's own screens (opening, status and navigation bars, the space around the
  page) are black too. A section is its colour at 15% on black. The PC keeps its greys.
- **The colour icon** is the three dots of 1.20.0 again (1.21.0 had made it a ring of colours), still at the right end.

Checks: `test/ctl/ui.mjs` in the PC source (swipes along made-up fingers' paths, the black surfaces, the icon), `perf/ctl21.mjs` on
the `journal-perf` branch for the emulator. What Obsidian does was read from its help pages and changelogs, as before.

## Less on the screen: a see-through bar, sections as colour alone, the top bar only fully up, more colours (1.21.0, PC 1.12.0)

The user's words (2026-12-30): "Make the lower bar have transparency", "Remove the coloured sections title and bullet point
thing. Remove the colored list in the bottom", "Make it feel more obsidianz the swipping to show things, the clean empty
backgrounds make the text the focal point, there too much clutter for a phone screen", "Dont put the settings menu on the
bottom bar", "Add more colours", "Also copy some of your UI elements, copy what's necessary that makes the whole system easy
and intuitive", "Make the top notes tab, disapear. Its there when you go fully up", "Make colour the furthest to the right",
"Remove all tips and hints they cause clutter".

What Obsidian's app does was read from its public changelog and help pages (floating bars with the note behind them, bars
that go while you read, sideways swipes on the bottom bar to the next note, sheets, side panels that follow the finger).
Everything here is written for Journal: no code, icons or assets of Obsidian's or Claude's apps (the icons are Lucide's).

- **The page**: the writing sits on the empty page, 24 px from the edges; a colour section is only its colour behind the
  writing (no name, dot or outline), and the coloured list under a day is gone. The names are still in Journal.md, in the
  right panel and in the Colour sheet, and the PC shows them as before. Fold marks show only where something is folded.
- **The bar** floats over the page, see-through with a blur: Undo, Redo, Pictures and Colour, Colour at the right end (a ring
  of colours, its middle the colour you are writing in). A swipe up on it draws up the sheet with every other tool; a swipe
  down puts the keyboard away; a sideways swipe goes to the next or the previous open note.
- **The sheet of tools** (`#jmore`): Voice note, Today, Cursor pad and Keyboard large, the rest under them, then Arrange the
  bar and Settings. It is also behind ⋯ in the top bar. It follows the finger both ways.
- **The Colour sheet** (`#jcol`): your kinds by name, 18 colours, and the section you are in (its menu has "Take the colour
  off, keep the writing": the writing goes to the day's plain writing above its sections).
- **The top bar** (files, tabs, ⋯, calendar) is the page's first strip: it goes up with the writing and is there only when
  you are fully up. The journal opens with it away. A canvas, a picture and a transcript keep it.
- **Pictures** have nothing drawn over them but a group's dots: ⋯ and + are in the large view (a tap), and a long press
  opens the same menu.
- **No tips and hints**: descriptions in Settings, the lists of gestures and keys, empty-page hints, search hints, names on a
  long press, and messages that only said what was done. Errors, what needs you, and messages with Undo stay.
- **The frame**: the status bar and the splash are in the page's colour. Side panels, menus and Settings are calmer (no lines
  or boxes in boxes; menus and Settings come up from the bottom).
- **Opening** (found in the emulator's films, 1.20.0 did both): the first opening after an update took longer than the
  cover's 2.5 s, so the page was seen half made (empty panels) for about 3 s; the cover now stays until the page says it is
  in (12 s at most). Brought back after Android had ended Journal in the background, there was neither the page's picture
  nor the icon, only an empty screen; it now opens like any other time. The page's picture also stands after reading and
  scrolling, and is thrown away when a setting or a group's picture changed.
- **The page stays where it was** when the commands, Settings, search or a large picture close, and the keyboard comes back
  only if it was up. (Android moves the page to the cursor by itself when a tap or the keyboard comes while the writing has
  the focus.) ⋯ no longer brings the keyboard up, and a quick flick at the top no longer opens the commands.
- **The keyboard is known**: the page took its tallest height so far for its height without the keyboard, so opened with the
  keyboard already up (as it mostly is) a swipe down on the bar did nothing. The app now says how tall it is (`fullHeight`).
  A swipe on the bar or a sheet counts by where the finger lifts, also when a busy phone sends its moves late; a pull or a
  panel swipe given up halfway leaves the keyboard down; a tap on a picture after a long press on it opens it.
- **Fixed on the way**: the tab row moved the page when it brought the open tab into view.

How it is kept: `assets/web/jctl.js` (the bar, `moreDrag`, `sheetDrag`, `topPlace`/`topSettle`, `tabStep`), `jsec.js`
(`colSheet`, `plain`, `tint`), `jmedia.js` (`actOf`, the view's ⋯ and +), `hold`/`quietClose` in `jctl.js`, `picNow`/`opensAt`/`setAs` in `jquick.js`, `tools/look_patch.py` (what changed in index.html,
run once after the PC source's `sections/colours.py`), `tell()` in index.html (a message the phone does not show). The bar's
arranging has a new setting (`journal.toolbar3`), so the four are the start for everyone. Emulator checks: `perf/ctl21.mjs` on
the `journal-perf` branch.

## Timelines in a day, and a white colour (1.23.0, PC 1.13.0)

The user's words (2027-01-01): "Add a timeline system for my sleep and wake cycle. Theres a timeline where I put when I woke up,
where I should sleep and when I slept, and highlight for how long I be been sleeping, its an element for the day section,
something like a color section integrated that way, it can be deleted and such", "Add other timelines for different things",
"Add a white colour section that has black font".

- **Timelines**: a block under the day's date, one row for each of the day's timelines, all on one axis. **Sleep**: when you
  woke (a sun), when you meant to sleep (a dashed mark), when you slept (a moon); the night's sleep, from the day before's
  "slept" to this day's "woke", is a bar with its length by the name ("Sleep 7h 20m"), and the night after shows once the next
  day has its waking. A time earlier than the waking is after midnight. **Your own** (Study, Gym, any name, in a colour): times
  from-to as bars, the day's total by the name; one that is still going is drawn to now.
- **Adding one**: the row at the top of the Colour sheet (Sleep, your timelines, Study, Gym, +), or Timeline in the tools.
  It goes into today (made if there is none), under the date, and opens. Sleep tapped just after midnight (before 5:00)
  goes to the day before: the night you are in.
- **A tap on a row** opens it in a sheet: Sleep's three times (a tap on a time: the phone's clock to pick it; **Now** for
  woke and slept; × clears one), or the times from-to with **Start now** / **Stop now** and +; the bin deletes it (Undo brings
  it back). Every change is one Undo.
- **White**: the 19th colour, last in the sheet: a white block, its writing, marks and cursor black.
- In Journal.md a timeline is a line under the date (`◷ Sleep · woke 07:30 · sleep by 23:00 · slept 00:45`,
  `◷ {b} Study · 09:10-11:30 · 14:00-`), a white section `### {w} Name`; they sync as they are, and an older Journal shows them
  as a line of text and a grey section.

How it is kept: `assets/web/jtl.js` (the same file in the PC page; before `jsec.js`, which keeps the lines as parts of the day:
the cursor goes round them, typing never changes them), `jsec.js` (the Colour sheet's row, white's look), `jctl.js` (Timeline in
the tools), the page's hooks from the PC source's `timeline/patch.py` (run once on this index.html: the script, the white colour,
the entries' outline and `leftPos` skipping the timelines). Tested in Chrome with made-up days (`test/timeline/ui.mjs` in the PC
source), not yet on a real phone.
