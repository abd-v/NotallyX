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
left off in that day; the app opens at the top with the keyboard down; no pixel ripples. Since 1.6.0 it opens faster:
a copy of the top of the journal (localStorage 'journal.snap') is shown at once while the editor starts, only the visible
part is parsed first, and KaTeX loads after the first frame. Copying the desktop page over again would undo them.
