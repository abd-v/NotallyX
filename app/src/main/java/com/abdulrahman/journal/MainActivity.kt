package com.abdulrahman.journal

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedDispatcher
import android.window.SplashScreenView
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileNotFoundException
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Journal for Android: the desktop Journal's own page (the same editor, entries, calendar, files, outliner and
 * canvas) in a WebView. The page is served from inside the app at https://journal.local, and it reads and writes
 * the journal through [Bridge]; the files live in the app (see [Vault]). Back closes what is open on the page first.
 */
class MainActivity : Activity() {
    private lateinit var web: JWeb
    private lateinit var vault: Vault
    private lateinit var sync: Sync
    private var pickCallback: ValueCallback<Array<Uri>>? = null
    private val io = Executors.newSingleThreadExecutor()
    private var clips: ClipboardManager? = null
    private var pageReady = false // the page has loaded: what is said to it before then waits ([js])
    private val syncAnswers = java.util.concurrent.ConcurrentHashMap<Int, String>() // sync's answers waiting to be taken (1.17.0)
    private val later = mutableListOf<String>()
    private var kbWanted = false // the page asked for the keyboard (1.11.0: opening where you go on typing)
    private var rec: Media.Rec? = null // a voice note being recorded (1.12.0)
    private var trAwake = false // a transcript keeps the screen on (keepAwake)
    // 1.13.0: the opening's cover (the app's splash on Android 12 and newer, else a plain one) until the page is in place;
    // 1.14.0: and until the keyboard the page asked for is up behind it, so the journal fades in ready to type, still
    private var covered = true
    private var cover: View? = null
    private var saidReady = false // the page said ready() (the journal is in place, drawn)
    private var kbBehind = 0L // when the keyboard was asked for behind the cover (0: it was not)
    private var kbUp = false // ... and it has come up, its slide over
    private var imeSliding = false
    // 1.22.1: the keyboard lies over the page, which is told how much of it is covered ([kbTo])
    @Volatile private var kbSaid = 0.0 // what the page has been told (CSS px), or is told when it starts (Bridge.kbNow)
    private var kbGoal = 0.0 // what it is, or will be once the slide is over
    private var kbHeld = false // the keyboard went because Journal left the screen: the page is not told unless it stays away
    private var inFront = false
    // 1.22.1: over the quick opening's picture, the app's icon on the page's grey (as Android's splash), until the keyboard starts to come
    private var veil: View? = null
    private var veiled = false
    private var veilPic = false // the picture is in
    private var veilKb = false // the keyboard is on its way up
    private var veilFrom = 0L // the first frame's time
    private var pulse: android.animation.Animator? = null
    private var plain = false // 1.15.0: started from the icon (not a transcript, a share or the audio's notification)
    // 1.18.0: the quick opening: a native box with where you go on writing, typed into at once while the page starts ([Quick])
    @Volatile private var quick: Quick? = null
    private var quickRoot: FrameLayout? = null
    private var quickKbSeen = false
    private var quickImeSeen = false
    private var quickHanded = 0L // when the page took over from the quick box (0: not in this run)
    private var quickDrawn = false // the quick box's first frame is drawn and on its way to the screen
    private var quickWebAsked = false // the page's WebView is started (once)
    private val webOn get() = this::web.isInitialized
    /** 1.15.0: the journal read, and the page's answer made, on a thread of its own while the WebView starts; the page's first
     *  ask (load) takes it if the files have not changed since. The key is the journal's and the canvas's times and sizes. */
    @Volatile private var early: java.util.concurrent.FutureTask<Pair<String, String>>? = null
    private fun filesKey() = "${vault.journal.lastModified()}:${vault.journal.length()}:${vault.canvas.lastModified()}:${vault.canvas.length()}"
    private fun journalAnswer(): String = try {
        JSONObject().put("ok", true).put("v", JSONObject().put("path", vault.journal.path).put("dir", "vault")
            .put("text", vault.readJournal()).put("canvas", vault.readCanvas())).toString()
    } catch (e: Throwable) {
        vault.log("bridge: $e")
        JSONObject().put("ok", false).put("e", e.message ?: e.toString()).toString()
    }

    // the transcript audio player (AuService.kt) telling the page what it does
    private val auTell: (String) -> Unit = { s -> if (webOn) web.evaluateJavascript("window.jAu&&jAu($s)", null) }

    // a copy made while Journal is in front (on its page, or in a window beside it) goes to the clipboard page at once
    private val clipWatch = ClipboardManager.OnPrimaryClipChangedListener {
        Clips.takeNow(this, getString(R.string.app_name))
        clipTell()
    }

    companion object {
        const val HOST = "journal.local"
        const val ORIGIN = "https://$HOST/"
        private const val PICK = 1
        private const val EXPORT = 2
        private const val IMPORT = 3
        private const val IMPORT_TR = 4
        private const val SYNC_TREE = 5
        private const val PICK_MEDIA = 6
        private const val MIC = 7
        private var BAR = Color.rgb(0xFA, 0xF9, 0xF5)   // the page's own colour, so nothing frames the writing (1.24.0: the paper; user, 2027-01-01, with a picture of a printed sheet: "Copy this minimilst clear appealing visual design"; 1.25.0: the theme's, [Themes])
        private const val KB_WAIT = 650L // the longest the splash waits for the keyboard (1.14.0)
        private const val VEIL_MAX = 900L // ... and the icon over the quick opening's picture (1.22.1)
        // 1.18.0: the quick box is let go of in a pause in typing at least this long (a key the keyboard sends in the moment
        // the page takes the keyboard can be dropped by Android, so it is done where a key is least likely), at most this late
        private const val QUICK_PAUSE = 450L
        private const val QUICK_FOLLOW = 5000L
        // 1.17.0: the threads that write the journal and do sync's work in the shared folder (one each, for the whole app)
        private val SAVER = java.util.concurrent.Executors.newSingleThreadExecutor()
        // 1.19.0: the page's pictures for the next opening are written on a thread of their own (not in the way of a save)
        private val PICS = java.util.concurrent.Executors.newSingleThreadExecutor()
        private val SYNCER = java.util.concurrent.Executors.newSingleThreadExecutor()
        private val SAVE_NEXT = java.util.concurrent.atomic.AtomicReference<String?>(null)
        @Volatile private var saveWriting = false
        @Volatile private var lastSaveMs = -1L
        private var started = false // an opening of the app before this one, in the same run
        private val MIME = mapOf(
            "html" to "text/html", "js" to "text/javascript", "css" to "text/css", "json" to "application/json",
            "woff2" to "font/woff2", "woff" to "font/woff", "ttf" to "font/ttf", "otf" to "font/otf",
            "png" to "image/png", "jpg" to "image/jpeg", "jpeg" to "image/jpeg", "gif" to "image/gif",
            "webp" to "image/webp", "svg" to "image/svg+xml", "bmp" to "image/bmp", "md" to "text/markdown",
            "canvas" to "application/json", "transcript" to "application/json",
            "m4a" to "audio/mp4", "mp4" to "audio/mp4", "aac" to "audio/aac", "mp3" to "audio/mpeg", "wav" to "audio/wav",
            "ogg" to "audio/ogg", "oga" to "audio/ogg", "opus" to "audio/ogg", "flac" to "audio/flac", "webm" to "audio/webm",
            "mka" to "audio/x-matroska", "amr" to "audio/amr",
            "mov" to "video/quicktime", "m4v" to "video/mp4", "3gp" to "video/3gpp", "mkv" to "video/x-matroska",
        )
    }

    /** 1.15.0: how long the opening's steps take, from the process starting (logcat tag JournalPerf; measured on an emulator). */
    private fun perf(what: String) {
        val now = android.os.SystemClock.uptimeMillis()
        android.util.Log.i("JournalPerf", "$what ${now - android.os.Process.getStartUptimeMillis()}")
        // 1.17.0: also kept for Settings › Opening times (from the start of the app, or of this opening when the app was
        // already running); no journal text in them
        if (steps.length() < 24) try { steps.put(what, now - t0) } catch (e: Exception) { }
    }
    private var t0 = android.os.SystemClock.uptimeMillis()
    private var steps = JSONObject()
    private var cold = false

    /** 1.17.0: this opening's steps (the phone's and the page's), kept with the last few for Settings › Opening times. */
    private var timingsPage: JSONObject? = null
    private var timingsAt = 0L
    private fun keepTimings(pageIn: JSONObject?) {
        try {
            // 1.18.0: kept again later in the same opening (the quick opening's last steps), in place of the first
            if (pageIn != null) timingsPage = pageIn
            val page = timingsPage
            if (pageIn == null && page == null) return
            if (timingsAt == 0L) timingsAt = System.currentTimeMillis()
            val o = JSONObject().put("at", timingsAt).put("cold", cold).put("steps", steps).put("id", t0)
            if (page != null) {
                // the page's marks are from its own start: put on the same clock
                val origin = page.optDouble("origin", 0.0)
                val startWall = System.currentTimeMillis() - (android.os.SystemClock.uptimeMillis() - t0)
                val marks = page.optJSONObject("marks")
                if (origin > 0 && marks != null) {
                    val pm = JSONObject()
                    for (k in marks.keys()) pm.put(k, Math.round(origin + marks.getDouble(k) - startWall))
                    o.put("page", pm)
                }
                for (k in listOf("kb", "ua")) if (page.has(k)) o.put(k, page.get(k))
            }
            o.put("journalKB", vault.journalSize() / 1024).put("android", Build.VERSION.SDK_INT).put("saveMs", lastSaveMs)
            val p = getSharedPreferences("timings", MODE_PRIVATE)
            val all = try { org.json.JSONArray(p.getString("all", "[]")) } catch (e: Exception) { org.json.JSONArray() }
            val out = org.json.JSONArray().put(o)
            for (i in 0 until all.length()) { if (out.length() >= 8) break; val e = all.optJSONObject(i) ?: continue; if (e.optLong("id", -1) != t0) out.put(e) }
            p.edit().putString("all", out.toString()).apply()
        } catch (e: Exception) { }
    }

    /** 1.17.0: the journal written on a thread of its own, the page going on at once (it waited for each write and its flush
     * to the disk: a freeze after each pause in typing). If writes queue up, only the latest text is written. */
    private fun saveLatest() {
        saveWriting = true
        try {
            val t = SAVE_NEXT.getAndSet(null) ?: return
            val a = android.os.SystemClock.uptimeMillis()
            try {
                vault.saveJournal(t)
            } catch (e: Throwable) {
                vault.log("save: $e")
                js("window.jSaveFailed&&jSaveFailed(${JSONObject.quote(e.message ?: e.toString())})")
            }
            lastSaveMs = android.os.SystemClock.uptimeMillis() - a
        } finally {
            saveWriting = false
        }
    }

    /** Waits (at most 3 s) for a save still being written, before anything else reads or copies the files. */
    private fun flushSaves() {
        if (SAVE_NEXT.get() == null && !saveWriting) return
        try { SAVER.submit {}.get(3, java.util.concurrent.TimeUnit.SECONDS) } catch (e: Exception) { }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        // 1.25.0 (user, 2027-01-02: "How to put it in dark mode", "Add other themes"): the window made in the theme picked in Settings
        val th = Themes.of(this)
        setTheme(th.style)
        BAR = th.bg
        super.onCreate(savedInstanceState)
        splashTheme()
        cold = !started; started = true
        t0 = if (cold) android.os.Process.getStartUptimeMillis() else android.os.SystemClock.uptimeMillis()
        perf("create")
        plain = intent?.action == null || intent?.action == Intent.ACTION_MAIN
        vault = Vault(File(filesDir, "Journal"))
        early = java.util.concurrent.FutureTask { val k = filesKey(); k to journalAnswer() }.also { Thread(it, "journal-read").start() }
        sync = Sync(this, vault)
        if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true)

        val root = FrameLayout(this)
        root.setBackgroundColor(BAR)
        // 1.18.0, user: "Is it possible to make it much quicker, much more? Like notally": opened from the icon, the app shows
        // at once its own box with where you go on writing (kept when Journal last left the screen), the keyboard comes up
        // for it and typing works; the page is started once that is drawn, and takes over when it is in place ([quickSend])
        // (1.21.0: also when Android had ended Journal in the background and the icon brings it back, which gives a saved state;
        // that opening had neither the page's picture nor the icon, just an empty dark screen until the page was in)
        val plan = if (plain) try { Quick.plan(this) } catch (e: Exception) { null } else null
        if (plan != null) {
            covered = false
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE)
            val q = Quick(this, plan) { b -> quickTyped(b) }
            quick = q
            qlog(if (q.withPic) "box: the page's picture" else "box: drawn (${q.mode})")
            if (q.withPic) perf("pic")
            quickRoot = root
            root.addView(q.view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            setContentView(root)
            fitBars(root)
            q.edit.requestFocus()
            // 1.22.1 (user, 2027-01-01: "the opening is still off"): the picture was shown as soon as it was there, and the
            // keyboard came a good moment later: until then half a page stood over an empty black half, the bar in the middle of
            // the screen. Now the icon stays until the keyboard starts to come up (at most 0.9 s), and fades into the page,
            // which fills the whole screen, while the keyboard slides over it. The picture is read meanwhile, so the first frame,
            // and with it the keyboard, need not wait for it
            if (q.withPic) {
                veiled = true
                veil = splashUnder(Build.VERSION.SDK_INT >= 31 && savedInstanceState == null) // (brought back after Android had ended it, Android shows no icon: none here either)
                q.onPic = { ok -> qlog("picture in: $ok"); veilPic = ok; veilTry() }
                if (Build.VERSION.SDK_INT >= 31) splashScreen.setOnExitAnimationListener { v -> splashSeen(v); if (veiled && v.iconView != null) cover = v else fadeAway(v) }
            }
            // the WebView is made (≈0.15 s of this thread on a phone) once the box is drawn and the window has the focus, so
            // neither the box's showing nor the keyboard's coming up waits for it ([quickWeb]); at most 0.4 s after the box
            android.view.Choreographer.getInstance().postFrameCallback {
                if (Build.VERSION.SDK_INT >= 29) {
                    root.viewTreeObserver.registerFrameCommitCallback { perf("quick"); quickDrawn = true; quickWeb(false); runOnUiThread { veilFrom = android.os.SystemClock.uptimeMillis(); veilTry() } }
                } else root.post { perf("quick"); quickDrawn = true; quickWeb(false); veilFrom = android.os.SystemClock.uptimeMillis(); veilTry() }
                root.postDelayed({ quickWeb(true) }, 400)
            }
            // the page never said it was ready (it should in about a second): it is shown as it is, what was typed kept
            root.postDelayed({ if (quick === q && !saidReady) quickFinish(q, keep = true) }, 15000)
        } else {
            makeWeb(root)
            setContentView(root)
            fitBars(root)
            // the opening, smooth (1.13.0, user: "make the start smooth and quick, when it opens it like glitches, make a smooth
            // transition to the app"): the splash (or on older phones a plain cover of the same colour) stays while the page starts,
            // puts the journal where you go on writing and draws it; the page then says ready() and the cover fades into it
            if (Build.VERSION.SDK_INT >= 31) {
                if (plain) under = splashUnder(true)
                splashScreen.setOnExitAnimationListener { v ->
                    splashSeen(v)
                    // Android's splash without its icon (the case above): it fades to the app's own, which has it
                    if (covered && under != null && v.iconView == null) fadeAway(v) else if (covered) cover = v else fadeAway(v)
                }
            } else {
                val c = FrameLayout(this)
                c.setBackgroundColor(BAR)
                root.addView(c, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                cover = c
            }
            // never longer than this, whatever the page does. 1.21.0: 12 s, was 2.5 s: the first opening after an update takes
            // longer, and the cover then went before the page was in (the emulator's films: empty panels for 3 s, then the journal)
            root.postDelayed({ reveal() }, 12000)
            root.postDelayed({ if (covered) waiting() }, 1500) // taking a while: the cover shows it is working (1.20.0: 1.5 s, was 0.7 s: on a phone the page is in at about 1 s, and the icon began to breathe just before it faded)
            loadWeb()
        }

        clips = getSystemService(ClipboardManager::class.java)
        Clips.onNew = { if (webOn) web.evaluateJavascript("window.clipNew&&clipNew()", null) }
        Au.onState = auTell
        if (intent?.action == Au.SHOW) js("window.jAuShow&&jAuShow()") // opened from the audio's notification
        if (savedInstanceState == null && ((intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) incoming(intent)

        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { back() }
        }
    }

    /** The quick opening's page started: after the box's first frame and the window's focus (the keyboard asked for), or [now]. */
    private fun quickWeb(now: Boolean) {
        if (quickWebAsked) return
        if (!now && !(quickDrawn && hasWindowFocus())) return
        val root = quickRoot ?: return
        quickWebAsked = true
        root.postDelayed({ makeWeb(root); loadWeb() }, if (now) 0L else 16L)
    }

    /** The page's WebView, under anything already on [root] (1.18.0: made after the quick opening's box is drawn). */
    private fun makeWeb(root: FrameLayout) {
        web = JWeb(this)
        // a picture, GIF or video from the keyboard's picture insert (1.12.0): into the journal where the cursor is
        web.onContent = { uri, type, done -> bringMedia(listOf(uri to type), done) }
        web.setBackgroundColor(BAR)
        perf("web")
        root.addView(web, 0, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    private fun loadWeb() {
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true // the page keeps its small settings (tabs, fonts chosen, folds) here
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false) // the page zooms itself (Settings)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
            setSupportMultipleWindows(false)
            // 1.18.0: given the focus (the quick box's handover, the keyboard's), the page's own cursor keeps it; by default a
            // WebView out of touch mode (a key typed on a hardware keyboard) moves it to the page's first button
            setNeedInitialFocus(false)
        }
        web.isVerticalScrollBarEnabled = false
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.addJavascriptInterface(Bridge(), "JournalAndroid")
        web.webViewClient = Pages()
        web.webChromeClient = Picker()
        web.loadUrl(ORIGIN + "index.html")
    }

    /** The page between the status bar and the navigation bar, and above the keyboard while it is up. */
    @Suppress("DEPRECATION")
    // 1.21.0: how tall the page is with the keyboard down, for the page (Bridge.fullHeight). It took its tallest height so
    // far for that, so opened with the keyboard already up (as it mostly is) it did not know the keyboard was there: a swipe
    // down on the bar did not put it away, and the keyboard button offered to show it
    @Volatile private var fitRoot: View? = null
    @Volatile private var fitBarsH = -1
    private fun fullHeight(): Int {
        val r = fitRoot ?: return 0
        if (Build.VERSION.SDK_INT >= 30) return if (fitBarsH < 0 || r.height == 0) 0 else r.height - fitBarsH
        val ins = r.rootWindowInsets ?: return 0
        @Suppress("DEPRECATION")
        return if (r.height == 0) 0 else r.rootView.height - ins.stableInsetTop - ins.stableInsetBottom
    }

    /** The clock, the battery and the phone's own buttons: drawn dark over a light theme (1.24.0: the paper), light over a dark one. */
    private fun barsLook() {
        val light = Themes.of(this).light
        if (Build.VERSION.SDK_INT >= 30) {
            val both = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (light) both else 0, both)
        } else {
            window.statusBarColor = BAR
            window.navigationBarColor = BAR
            val flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or (if (Build.VERSION.SDK_INT >= 26) View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else 0)
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = if (light) window.decorView.systemUiVisibility or flags else window.decorView.systemUiVisibility and flags.inv()
        }
    }

    /** 1.25.0: Android 13+ draws the opening's splash in the theme picked (it keeps it from one opening to the next; set again after an update). */
    private fun splashTheme() {
        // Android 12+: the app's night mode follows the theme, light or dark, which Android keeps too and draws what it shows before
        // the app in (values-night-v31): the plain window when Journal comes back after Android ended it was the paper's colour
        if (Build.VERSION.SDK_INT >= 31) try {
            val night = if (Themes.of(this).light) android.app.UiModeManager.MODE_NIGHT_NO else android.app.UiModeManager.MODE_NIGHT_YES
            val q = getSharedPreferences("theme", MODE_PRIVATE)
            if (q.getInt("night", -1) != night) {
                (getSystemService(Context.UI_MODE_SERVICE) as android.app.UiModeManager).setApplicationNightMode(night)
                q.edit().putInt("night", night).apply()
            }
        } catch (e: Exception) { }
        if (Build.VERSION.SDK_INT < 33) return
        val want = Themes.key(this) + "@" + BuildConfigVersion.NAME   // (1.26.0: at its darkness, a splash style for each step)
        val p = getSharedPreferences("theme", MODE_PRIVATE)
        if (p.getString("splash", null) == want) return
        try { splashScreen.setSplashScreenTheme(Themes.of(this).splash); p.edit().putString("splash", want).apply() } catch (e: Exception) { }
    }

    /** 1.25.0: a theme picked in Settings: the window, the bars and the WebView take its colour at once (the page has taken it already). */
    private fun themeTo(n: String) { if (Themes.keep(this, n)) lookTo() }

    /** 1.26.0: the darkness picked in Settings (-2..2), the same way. */
    private fun darkTo(k: Int) { if (Themes.keepDark(this, k)) lookTo() }

    private fun lookTo() {
        BAR = Themes.of(this).bg
        window.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(BAR))
        fitRoot?.setBackgroundColor(BAR)
        quickRoot?.setBackgroundColor(BAR)
        if (::web.isInitialized) web.setBackgroundColor(BAR)
        barsLook()
        splashTheme()
    }

    private fun fitBars(root: View) {
        fitRoot = root
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            if (Build.VERSION.SDK_INT < 35) {
                window.statusBarColor = Color.TRANSPARENT
                window.navigationBarColor = Color.TRANSPARENT
            }
            barsLook()
            root.setOnApplyWindowInsetsListener { v, insets ->
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                val ime = insets.getInsets(WindowInsets.Type.ime())
                if (quick != null && !quickImeSeen && insets.isVisible(WindowInsets.Type.ime())) { quickImeSeen = true; perf("keyboard-up") }
                // 1.18.1: how much the keyboard takes, so the next quick box puts its cursor where the page will before it is up
                if (insets.isVisible(WindowInsets.Type.ime())) Quick.keepIme(this, ime.bottom - bars.bottom)
                fitBarsH = bars.top + bars.bottom
                // 1.22.1: the page keeps its height and the keyboard lies over it. It used to be made shorter at the start of each
                // slide: half a page over a black half until the keyboard was there, and everything in it laid out again
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                val up = insets.isVisible(WindowInsets.Type.ime()) && ime.bottom > bars.bottom
                kbTo(if (up) ime.bottom - bars.bottom else 0)
                // the keyboard up with no slide to wait for (animations off)
                if (up && !imeSliding) v.postDelayed({ if (kbGoal > 0) keyboardComes() }, 60)
                WindowInsets.CONSUMED
            }
            // the keyboard's slide: the page's bar goes with it, in the same time and by the same curve (1.22.1); the opening's cover
            // goes as it starts (1.14.0 waited for its end, the page being made shorter under the cover)
            root.setWindowInsetsAnimationCallback(object : android.view.WindowInsetsAnimation.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
                override fun onPrepare(a: android.view.WindowInsetsAnimation) {
                    if (a.typeMask and WindowInsets.Type.ime() != 0) imeSliding = true
                }
                override fun onStart(a: android.view.WindowInsetsAnimation, b: android.view.WindowInsetsAnimation.Bounds): android.view.WindowInsetsAnimation.Bounds {
                    if (a.typeMask and WindowInsets.Type.ime() != 0) {
                        kbTell(a.durationMillis, a.interpolator)
                        // 1.25.0: a frame later, not here: Android is handing this start to each view in turn, and the cover taken
                        // out of the window here made it crash (NullPointerException in ViewGroup.dispatchWindowInsetsAnimationStart,
                        // caught in emulator films; Journal then closed a second after opening, now and then, since 1.22.1)
                        if (kbGoal > 0) root.post { if (kbGoal > 0) keyboardComes() }
                    }
                    return b
                }
                override fun onProgress(insets: WindowInsets, running: MutableList<android.view.WindowInsetsAnimation>) = insets
                override fun onEnd(a: android.view.WindowInsetsAnimation) {
                    if (a.typeMask and WindowInsets.Type.ime() == 0) return
                    imeSliding = false
                    kbTell(0, null) // (a slide cut short)
                }
            })
        } else {
            barsLook()
            root.fitsSystemWindows = true // with adjustResize: the keyboard pushes the page up
            // 1.14.0: the page made shorter by the keyboard: once its slide is over, the cover goes
            root.addOnLayoutChangeListener { v, _, t, _, b, _, ot, _, ob ->
                if (covered && kbBehind != 0L && ob - ot > 0 && b - t < ob - ot) v.postDelayed({ keyboardUp() }, 260)
            }
        }
    }

    /**
     * The opening, from the tap on the icon to typing (1.14.0, user: "Add a smooth transition when opening it"): the splash
     * stays while the page starts and puts the cursor where you go on writing; the keyboard the page asks for then slides up
     * behind it, while the page finishes drawing; when both are done the splash fades into the journal, the keyboard already
     * up, so nothing moves after it. (1.13.0 brought the keyboard up after the fade, and the page's bottom bar jumped up
     * before the keyboard got there.) The keyboard is waited for at most [KB_WAIT] ms, the page at most 12 s.
     */
    private fun revealSoon() {
        if (!covered || !saidReady) return
        if (kbBehind == 0L || kbUp) { reveal(); return }
        val left = kbBehind + KB_WAIT - android.os.SystemClock.uptimeMillis()
        if (left <= 0) reveal() else web.postDelayed({ revealSoon() }, left)
    }

    /** 1.22.1: the keyboard covers [px] of the page's bottom from now on (0: none), or will once its slide is over. */
    private fun kbTo(px: Int) {
        kbGoal = Math.round(px / resources.displayMetrics.density * 100.0) / 100.0
        quick?.room(px)
        // gone because Journal is being left (or something is over it): it mostly comes back with it, so the page stays as it
        // is, and is told only if it does not ([kbBack]); the bar used to drop and jump up again each time
        if (kbGoal == 0.0 && kbSaid > 0 && !(inFront && hasWindowFocus())) { kbHeld = true; return }
        kbHeld = false
        if (!imeSliding) kbTell(0, null)
    }

    private fun kbTell(ms: Long, curve: android.view.animation.Interpolator?) {
        if (kbHeld || kbSaid == kbGoal) return
        kbSaid = kbGoal
        qlog("keyboard covers $kbGoal, $ms ms")
        if (!webOn) return
        val ease = if (curve == null) "" else (0..12).joinToString(",", "linear(", ")") { (Math.round(curve.getInterpolation(it / 12f) * 1000) / 1000.0).toString() }
        web.evaluateJavascript("window.jKb&&jKb($kbGoal,${if (ms > 0) ms else 180},'$ease',${System.currentTimeMillis()})", null)
    }

    /** Journal is in front again: if the keyboard has not come back in a moment, the page's bar goes down. */
    private fun kbBack() {
        if (kbHeld) window.decorView.postDelayed({ if (kbHeld && inFront && hasWindowFocus()) { kbHeld = false; kbTell(220, null) } }, 1500)
    }

    /** The keyboard starts to come up: what covers the opening goes as it slides in. */
    private fun keyboardComes() {
        if (veiled && !veilKb) { veilKb = true; veilTry() }
        if (covered && kbBehind != 0L) keyboardUp()
    }

    private fun veilTry() {
        if (!veiled || !veilPic || veilFrom == 0L) return
        val left = veilFrom + VEIL_MAX - android.os.SystemClock.uptimeMillis()
        if (veilKb || left <= 0) unveil() else window.decorView.postDelayed({ veilTry() }, left)
    }

    private fun unveil() {
        if (!veiled) return
        veiled = false
        perf("shown")
        val u = veil; veil = null
        val c = cover; cover = null
        if (c != null) { (u?.parent as? ViewGroup)?.removeView(u); fadeAway(c) } else if (u != null) fadeAway(u)
    }

    private fun keyboardUp() {
        if (kbUp) return
        kbUp = true
        perf("keyboard-up")
        revealSoon()
    }

    /** The journal is in place: the cover fades into it. */
    private fun reveal() {
        if (!covered) return
        covered = false
        perf("shown")
        try { reportFullyDrawn() } catch (e: Exception) { }
        pulse?.cancel()
        pulse = null
        // the app's own splash under Android's (1.20.0): gone at once while Android's still covers it, which then fades;
        // faded itself if Android's never came
        val u = under; under = null
        if (cover != null) (u?.parent as? ViewGroup)?.removeView(u) else if (u != null) fadeAway(u)
        cover?.let { fadeAway(it) }
        cover = null
        if (kbWanted && hasWindowFocus()) showKeyboard()
    }

    private fun fadeAway(v: View) {
        val ease = android.view.animation.DecelerateInterpolator(1.6f)
        if (Build.VERSION.SDK_INT >= 31 && v is SplashScreenView) v.iconView?.let { ic ->
            ic.animate().cancel()
            ic.animate().alpha(0f).scaleX(1.08f).scaleY(1.08f).setDuration(220).setInterpolator(ease).start()
        }
        v.animate().alpha(0f).setDuration(260).setInterpolator(ease).withEndAction {
            if (Build.VERSION.SDK_INT >= 31 && v is SplashScreenView) v.remove() else (v.parent as? ViewGroup)?.removeView(v)
        }.start()
    }

    /**
     * 1.20.0 (emulator films of the opening): Android's splash went as soon as the app drew its first frame, one frame before
     * the app's copy of it ([cover]) was drawn, so the empty page showed for a moment and the icon blinked out and back. The
     * app's window now begins with a splash of its own under that copy: the same colour, and the app's icon as Android draws
     * it (its picture without the dark background layer, 288 dp across, in the middle of the screen).
     */
    private var under: View? = null
    private fun splashUnder(icon: Boolean): View {
        val f = FrameLayout(this)
        f.setBackgroundColor(BAR)
        val s = Math.round(288 * resources.displayMetrics.density)
        if (icon) try {
            f.addView(android.widget.ImageView(this).apply { scaleType = android.widget.ImageView.ScaleType.FIT_XY; setImageResource(R.mipmap.ic_launcher_foreground) },
                FrameLayout.LayoutParams(s, s, android.view.Gravity.CENTER))
        } catch (e: Exception) { }
        (window.decorView as ViewGroup).addView(f, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        return f
    }
    /** Where Android's splash drew its icon, noted for the emulator's films (to check the app's own splash against it). */
    private fun splashSeen(v: View) {
        if (Build.VERSION.SDK_INT < 31 || v !is SplashScreenView) return
        try {
            val ic = v.iconView ?: return
            val a = IntArray(2); ic.getLocationInWindow(a)
            val u = (under as? ViewGroup)?.getChildAt(0); val b = IntArray(2); u?.getLocationInWindow(b)
            qlog("splash icon ${ic.javaClass.simpleName} at ${a[0]},${a[1]} ${ic.width}x${ic.height}; own at ${b[0]},${b[1]} ${u?.width}x${u?.height}")
        } catch (e: Exception) { }
    }

    /** Opening takes a while (a big journal, a slow phone): the splash's icon breathes, or a small spinner turns, until it is in. */
    private fun waiting() {
        val c = cover ?: under ?: return
        val ic = if (Build.VERSION.SDK_INT >= 31 && c is SplashScreenView) c.iconView ?: return else if (c === under) (c as ViewGroup).getChildAt(0) ?: return else null
        if (ic != null) {
            pulse = android.animation.ObjectAnimator.ofFloat(ic, View.ALPHA, 1f, 0.55f).apply {
                duration = 650
                repeatMode = android.animation.ValueAnimator.REVERSE
                repeatCount = android.animation.ValueAnimator.INFINITE
                start()
            }
        } else if (c is FrameLayout) {
            val p = android.widget.ProgressBar(this)
            p.indeterminateTintList = android.content.res.ColorStateList.valueOf(Themes.of(this).accent)
            p.alpha = 0f
            val d = (36 * resources.displayMetrics.density).toInt()
            c.addView(p, FrameLayout.LayoutParams(d, d, android.view.Gravity.CENTER))
            p.animate().alpha(1f).setDuration(200).start()
        }
    }

    /** Back: the page closes what is open (a menu, the sections, a zoomed-in item, a note); else Journal steps back. */
    private fun back() {
        if (!webOn) { moveTaskToBack(true); return }
        web.evaluateJavascript("(window.jBack&&window.jBack())?'1':'0'") { r -> if (r != "\"1\"") moveTaskToBack(true) }
    }

    @Deprecated("Android 12 and older; newer ones use the callback registered in onCreate")
    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        back()
    }

    override fun onPause() {
        inFront = false
        if (rec?.on == true) recEnd(true, "left") // a voice note being recorded is kept as it is when Journal leaves the screen
        Clips.journalShown = false
        clips?.removePrimaryClipChangedListener(clipWatch)
        // what is written is saved before Journal leaves the screen (and the page notes when it left, so coming back
        // after a while opens at the front: today's date and the big button)
        if (webOn) web.evaluateJavascript("window.saveAll&&saveAll();window.jAway&&jAway()", null)
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (webOn) web.onPause()
        super.onPause()
    }

    // 1.17.0: a save still being written finishes before Journal is out of sight (it is written on a thread of its own)
    override fun onStop() {
        flushSaves()
        keepTimings(null) // 1.18.0: this opening's last steps (the quick opening's handover, the first key)
        super.onStop()
    }

    override fun onResume() {
        super.onResume()
        inFront = true
        kbBack()
        if (webOn) {
            web.onResume()
            web.evaluateJavascript("window.jShown&&jShown()", null)
        }
        Clips.journalShown = true
        clips?.addPrimaryClipChangedListener(clipWatch)
    }

    /** Back in front: what was copied meanwhile (the last copy, if the copy catcher is off) goes to the clipboard page. */
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) Clips.takeNow(this, null)
        if (hasFocus) clipTell()
        if (hasFocus && kbWanted) showKeyboard()
        if (hasFocus) kbBack()
        if (hasFocus) quick?.let { q -> if (q.active) quickKeyboard(q) }
        if (hasFocus && quick != null) quickWeb(false)
    }

    /* ---------- 1.18.0: the quick opening's handover ---------- */

    /** The quick box's keyboard, as soon as the window can have one (it was asked for with the window: state visible). */
    private fun quickKeyboard(q: Quick) {
        q.edit.requestFocus()
        val imm = getSystemService(InputMethodManager::class.java)
        if (Build.VERSION.SDK_INT >= 30) q.edit.windowInsetsController?.show(WindowInsets.Type.ime())
        imm?.showSoftInput(q.edit, InputMethodManager.SHOW_IMPLICIT)
    }

    /** The page is in place: it is given the box's text and cursor, again after each change, until typing pauses. */
    private fun quickBegin() {
        val q = quick ?: return
        if (q.since == 0L) q.since = android.os.SystemClock.uptimeMillis()
        // the page took the box's text at its boot ([Bridge.quickTake]) and nothing was typed since: no need to ask again
        qlog("begin acks=${q.acks} changed=${q.changedSinceSent()} quiet=${android.os.SystemClock.uptimeMillis() - q.lastChange}")
        if (q.acks > 0 && !q.changedSinceSent()) quickAcked(q.seq, true, q.lastAt) else quickSend()
        // no answer from the page (it should take a moment): the page is let have the keyboard, what was typed is kept
        web.postDelayed({ if (quick === q && q.acks == 0) quickAcked(q.seq, false, -1) }, 6000)
    }

    private fun quickSend() {
        val q = quick ?: return
        // the page has said ready() or taken the box's text: it can be spoken to (its load event, [pageReady], may come later)
        if (!webOn || !(saidReady || q.pulled)) return
        val st = q.state()
        qlog("send ${q.seq}")
        web.evaluateJavascript("window.jQuick?jQuick($st):JournalAndroid.quickAck(${q.seq},false,-1)", null)
    }

    /** The box typed into: the first key's time is kept (Opening times); after the page took over, a key the keyboard still
     * sent to the box (before it moved to the page's cursor) goes to the page too. */
    private fun quickTyped(q: Quick) {
        if (q.active) { if (!quickKbSeen) { quickKbSeen = true; perf("typed") }; return }
        if (quickHanded == 0L || android.os.SystemClock.uptimeMillis() - quickHanded > 1500 || !webOn) return
        web.evaluateJavascript("window.jQuick&&jQuick(${q.lateState()})", null)
    }

    private fun quickAcked(seq: Int, ok: Boolean, at: Int) {
        val q = quick ?: return
        qlog("ack $seq/${q.seq} $ok at=$at")
        if (ok) { q.acks++; q.lastAt = at }
        if (seq != q.seq) return
        if (!ok) {
            // the page could not take it: the box stays, and what is typed is kept for the next opening
            vault.log("quick: the page did not take the box")
            say("What you typed is kept, and goes into the journal the next time Journal opens")
            quickFinish(q, keep = true)
            return
        }
        q.given(at)
        if (q.changedSinceSent()) { qlog("changed ${q.changeInfo()}"); quickSend(); return }
        if (!saidReady) return // taken at the page's boot: the box goes once the page is drawn (ready(), [quickBegin])
        // a pause in typing before the page takes the keyboard (at most 5 s of following the box)
        val now = android.os.SystemClock.uptimeMillis()
        val quiet = now - q.lastChange
        if (quiet < QUICK_PAUSE && now - q.since < QUICK_FOLLOW) {
            qlog("wait quiet=$quiet")
            web.postDelayed({ if (quick === q) { if (q.changedSinceSent()) quickSend() else quickAcked(q.seq, true, at) } }, QUICK_PAUSE - quiet)
            return
        }
        quickWhenDrawn(q)
    }

    private var quickDrawSeq = -1

    /**
     * 1.18.1: the page takes over once its own picture has what it was just given. Covered by the box, the WebView can keep
     * an old picture (on the emulator its very first one, the page before the journal was in it, showed through the fade for
     * a moment); until the page's picture is new the box keeps the keyboard, and a key typed meanwhile is given again.
     */
    private fun quickWhenDrawn(q: Quick) {
        if (quickDrawSeq == q.seq) return
        quickDrawSeq = q.seq
        val seq = q.seq
        val t0 = android.os.SystemClock.uptimeMillis()
        var done = false
        val go = { how: String ->
            if (!done && quick === q && q.seq == seq) {
                done = true
                qlog("drawn $how ${android.os.SystemClock.uptimeMillis() - t0} ms")
                // typed into meanwhile: given again (and after 5 s of following the box, the page takes over with it at once)
                if (!q.changedSinceSent()) quickFinish(q, keep = false)
                else { quickSend(); if (android.os.SystemClock.uptimeMillis() - q.since >= QUICK_FOLLOW) quickFinish(q, keep = false) }
            }
        }
        if (webOn) try {
            web.postVisualStateCallback(seq.toLong(), object : WebView.VisualStateCallback() {
                override fun onComplete(requestId: Long) { runOnUiThread { go("page") } }
            })
        } catch (e: Exception) { }
        (quickRoot ?: q.view).postDelayed({ go("cap") }, if (webOn) 300L else 0L)
    }

    /** The quick opening's steps, in the phone's log only (no journal text): `adb logcat -s JournalQuick`. */
    private fun qlog(m: String) { android.util.Log.i("JournalQuick", m) }

    /** The page takes over: its cursor has the keyboard, the box fades away. */
    private fun quickFinish(q: Quick, keep: Boolean) {
        quick = null
        q.active = false
        perf("handover")
        unveil()
        if (!keep) quickHanded = android.os.SystemClock.uptimeMillis()
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        if (webOn) showKeyboard()
        q.edit.isFocusable = false
        // what was typed stays kept until the page has saved it and kept the next opening's part (quickKeep)
        try { reportFullyDrawn() } catch (e: Exception) { }
        q.fadeOut { quickRoot?.removeView(q.view); if (!keep) web.postDelayed({ quickBars() }, 300) }
    }

    /**
     * 1.18.1: pictures of the page's two bars as they look now (just after the page took over), for the next quick box to
     * show in their place, so nothing changes there when the page takes over. Only when nothing is over them (a message, the
     * cursor pad) and the journal is the page shown.
     */
    private fun quickBars() {
        if (Build.VERSION.SDK_INT < 26 || !webOn || isFinishing) return
        web.evaluateJavascript("(function(){var B=document.body,t=document.getElementById('tabs'),k=document.getElementById('kb'),o=document.getElementById('toast');" +
            "if(!t||!k||!k.offsetHeight||!B.classList.contains('k-journal')||B.classList.contains('jpad')||(o&&o.classList.contains('on'))||(typeof menuOn==='function'&&menuOn()))return '';" +
            "var a=t.getBoundingClientRect(),b=k.getBoundingClientRect();return [a.top,a.bottom,b.top,b.bottom,innerWidth].join(',')})()") { r ->
            val p = (r ?: "").trim('"').split(',').mapNotNull { it.toFloatOrNull() }
            if (p.size != 5 || p[4] <= 0f || web.width <= 0) return@evaluateJavascript
            val at = IntArray(2)
            web.getLocationInWindow(at)
            val k = web.width / p[4]
            val sw = resources.displayMetrics.widthPixels
            fun copy(top: Float, bottom: Float, name: String) {
                val r = android.graphics.Rect(at[0], at[1] + Math.round(top * k), at[0] + web.width, at[1] + Math.round(bottom * k))
                if (r.height() <= 0 || r.height() > web.height / 3) return
                val bm = android.graphics.Bitmap.createBitmap(r.width(), r.height(), android.graphics.Bitmap.Config.ARGB_8888)
                try {
                    android.view.PixelCopy.request(window, r, bm, { res ->
                        if (res == android.view.PixelCopy.SUCCESS) { val c = applicationContext; Thread { Quick.keepBar(c, name, bm, sw) }.start() }
                    }, android.os.Handler(mainLooper))
                } catch (e: Exception) { }
            }
            copy(p[0], p[1], "top")
            // (1.26.0: not the bottom bar, only icons over the writing now: its picture would hold the writing under them)
        }
    }

    /**
     * 1.19.0, user: "The opening of the mobile journal is still wrong, it opens with empty sections then the pop, fix the
     * start." A picture of the page as it is now, asked for by the page in a pause in typing (jquick.js picTry), for the next
     * quick opening to show in place of a box drawn here ([Quick]): what the opening shows first is then what the page shows
     * when it takes over. Only with the keyboard up, the page alone on the screen (no box, cover or anything over it), and
     * once the page's latest look is on the screen (postVisualStateCallback). The page is told whether it was kept.
     */
    private var picBusy = false
    private fun picTake(json: String) {
        val id = try { JSONObject(json).optLong("id", 0L) } catch (e: Exception) { 0L }
        var answered = false
        val t0 = android.os.SystemClock.uptimeMillis()
        val answer = { ok: Boolean -> if (!answered) { answered = true; picBusy = false; qlog("pic $id ${if (ok) "kept" else "not kept"} ${android.os.SystemClock.uptimeMillis() - t0} ms"); if (webOn) web.evaluateJavascript("window.jQuickPic&&jQuickPic($id,$ok)", null) } }
        val root = if (webOn) web.parent as? ViewGroup else null
        val imeUp = Build.VERSION.SDK_INT >= 30 && window.decorView.rootWindowInsets?.isVisible(WindowInsets.Type.ime()) == true
        val alone = root != null && (0 until root.childCount).all { val c = root.getChildAt(it); c === web || c.visibility != View.VISIBLE || c.alpha == 0f }
        if (id == 0L || picBusy || !imeUp || !alone || quick != null || covered || isFinishing || !hasWindowFocus() || web.width <= 0 || web.height <= 0) {
            qlog("pic $id not now: busy=$picBusy ime=$imeUp alone=$alone box=${quick != null} covered=$covered")
            if (webOn) web.evaluateJavascript("window.jQuickPic&&jQuickPic($id,false)", null)
            return
        }
        picBusy = true
        val at = IntArray(2)
        web.getLocationInWindow(at)
        val r = android.graphics.Rect(at[0], at[1], at[0] + web.width, at[1] + web.height)
        val sw = resources.displayMetrics.widthPixels
        val c = applicationContext
        val copy = {
            if (!answered) try {
                val bm = android.graphics.Bitmap.createBitmap(r.width(), r.height(), android.graphics.Bitmap.Config.ARGB_8888)
                android.view.PixelCopy.request(window, r, bm, { res ->
                    if (res != android.view.PixelCopy.SUCCESS) answer(false)
                    else PICS.execute { val ok = Quick.keepPic(c, bm, id, sw); runOnUiThread { answer(ok) } }
                }, android.os.Handler(mainLooper))
            } catch (e: Throwable) { answer(false) }
        }
        try {
            web.postVisualStateCallback(id, object : WebView.VisualStateCallback() {
                override fun onComplete(requestId: Long) { runOnUiThread { copy() } }
            })
        } catch (e: Exception) { answer(false); return }
        web.postDelayed({ answer(false) }, 2000) // never waited on for longer
    }

    /**
     * The keyboard up for the page's cursor (1.11.0, user: "when I open it, it instantly puts me where I can continue typing,
     * the cursor is put there and all"). The page has put its cursor in the journal first; Android shows a keyboard only for a
     * focused view in a focused window, so if the window is not focused yet it comes when it is ([onWindowFocusChanged]).
     */
    private fun showKeyboard() {
        web.requestFocus()
        // 1.14.0: asked for while the splash is still up, it comes up behind it, and the splash waits for it ([revealSoon])
        if (covered && kbBehind == 0L) { kbBehind = android.os.SystemClock.uptimeMillis(); perf("keyboard-asked") }
        if (!hasWindowFocus()) { kbWanted = true; return }
        kbWanted = false
        val imm = getSystemService(InputMethodManager::class.java)
        if (Build.VERSION.SDK_INT >= 30) web.windowInsetsController?.show(WindowInsets.Type.ime())
        imm?.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT)
        // once more a moment later: the page's editor may only just have taken the focus
        web.postDelayed({ if (web.hasFocus()) imm?.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT) }, 220)
    }

    /** 1.16.0: the keyboard down without leaving the writing: the page keeps its focus and cursor, and a tap on the text
     * brings the keyboard back (the bar's keyboard button, the cursor pad, a side panel opened by a swipe). */
    private fun hideKeyboard() {
        kbWanted = false
        if (Build.VERSION.SDK_INT >= 30) web.windowInsetsController?.hide(WindowInsets.Type.ime())
        getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(web.windowToken, 0)
    }

    /** The audio's notification tapped while Journal is open: its transcript is shown. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.action == Au.SHOW) js("window.jAuShow&&jAuShow()") else incoming(intent)
    }

    /**
     * A transcript sent from the PC, opened straight from where it arrived (1.10.0, user: "make it quick as a workflow to begin
     * studying"): Quick Share's or the Files app's Open, a chat app's or mail's attachment (Open with / Share ▸ Journal). It is
     * brought in as with Import a transcript, and its page opens. Anything that is not a transcript is left alone, saying so.
     */
    private fun incoming(i: Intent?) {
        if (i == null) return
        val uris = when (i.action) {
            Intent.ACTION_VIEW -> listOfNotNull(i.data)
            Intent.ACTION_SEND -> listOfNotNull(streamOf(i))
            Intent.ACTION_SEND_MULTIPLE -> streamsOf(i)
            else -> emptyList()
        }
        if (uris.isEmpty()) return
        i.action = Intent.ACTION_MAIN // brought in once (not again if Journal's window is made again)
        io.execute {
            for (u in uris) {
                val isTr = try { contentResolver.openInputStream(u)?.use { vault.isTranscriptZip(it) } == true } catch (e: Exception) { false }
                if (isTr) bringInTranscript(u)
                else say("“${try { nameOf(u) } catch (e: Exception) { "That file" }}” isn’t a transcript from Gridnotes (on the PC: the transcript’s ⋯ ▸ Export for Journal on the phone)")
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun streamOf(i: Intent): Uri? =
        if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java) else i.getParcelableExtra(Intent.EXTRA_STREAM) as? Uri

    @Suppress("DEPRECATION")
    private fun streamsOf(i: Intent): List<Uri> =
        (if (Build.VERSION.SDK_INT >= 33) i.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) else i.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM))
            ?.filterNotNull() ?: emptyList()

    /** Says [code] to the page, now if it has loaded, else once it has. */
    private fun js(code: String) {
        runOnUiThread { if (pageReady && webOn) web.evaluateJavascript(code, null) else later.add(code) }
    }

    override fun onDestroy() {
        if (Au.onState === auTell) Au.onState = null // the audio goes on (its notification brings Journal back)
        if (Clips.onNew != null) Clips.onNew = null
        clips?.removePrimaryClipChangedListener(clipWatch)
        io.shutdown()
        if (webOn) web.destroy()
        super.onDestroy()
    }

    /** The page and its files, served from inside the app; any other link opens in the phone's browser. */
    private inner class Pages : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            val url = request.url
            if (url.host != HOST) return null
            val path = (url.path ?: "/").trimStart('/').ifEmpty { "index.html" }
            return try {
                if (path.startsWith("vault/")) {
                    val f = vault.file(path.removePrefix("vault/"))
                    val mime = mimeOf(f.name)
                    if (mime.startsWith("audio/") || mime.startsWith("video/")) media(f, mime, request.requestHeaders) else WebResourceResponse(mime, null, FileInputStream(f))
                } else {
                    require(!path.split('/').contains("..")) { "bad path" }
                    val text = path.endsWith(".html") || path.endsWith(".js") || path.endsWith(".css")
                    WebResourceResponse(mimeOf(path), if (text) "utf-8" else null, assets.open("web/$path"))
                }
            } catch (e: Exception) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), "".byteInputStream())
            }
        }

        override fun onPageFinished(view: WebView, url: String?) {
            perf("page")
            pageReady = true
            for (c in later) view.evaluateJavascript(c, null)
            later.clear()
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == HOST) return false
            open(request.url)
            return true
        }
    }

    /**
     * Audio (1.8.0, a transcript's page), as a media player asks for it: a part at a time (Range: bytes=a-b), so it starts at
     * once and can go anywhere in it. Asked for whole, it comes whole, saying parts may be asked for.
     */
    private fun media(f: File, mime: String, headers: Map<String, String>?): WebResourceResponse {
        if (!f.isFile) throw FileNotFoundException(f.name)
        val len = f.length()
        val range = headers?.entries?.firstOrNull { it.key.equals("Range", ignoreCase = true) }?.value
        val m = range?.let { Regex("""bytes=(\d*)-(\d*)""").find(it) }
            ?: return WebResourceResponse(mime, null, 200, "OK", mapOf("Accept-Ranges" to "bytes", "Content-Length" to len.toString()), FileInputStream(f))
        val a = m.groupValues[1]
        val b = m.groupValues[2]
        val start: Long
        val end: Long
        if (a.isEmpty()) {
            start = maxOf(0L, len - (b.toLongOrNull() ?: 0L))
            end = len - 1
        } else {
            start = a.toLong()
            end = minOf(b.toLongOrNull() ?: (len - 1), len - 1)
        }
        if (len == 0L || start >= len || start > end) {
            return WebResourceResponse(mime, null, 416, "Range Not Satisfiable", mapOf("Content-Range" to "bytes */$len"), ByteArrayInputStream(ByteArray(0)))
        }
        val input = FileInputStream(f)
        input.channel.position(start)
        val n = end - start + 1
        return WebResourceResponse(
            mime, null, 206, "Partial Content",
            mapOf("Accept-Ranges" to "bytes", "Content-Range" to "bytes $start-$end/$len", "Content-Length" to n.toString()), Part(input, n),
        )
    }

    /** At most [left] bytes of a stream: the part asked for. */
    private class Part(input: InputStream, private var left: Long) : FilterInputStream(input) {
        override fun read(): Int {
            if (left <= 0) return -1
            val c = super.read()
            if (c >= 0) left--
            return c
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0) return -1
            val n = super.read(b, off, minOf(len.toLong(), left).toInt())
            if (n > 0) left -= n
            return n
        }

        override fun skip(n: Long): Long {
            val k = super.skip(minOf(n, left))
            left -= k
            return k
        }

        override fun available(): Int = minOf(super.available().toLong(), left).toInt()

        override fun markSupported() = false
    }

    private fun mimeOf(name: String) = MIME[name.substringAfterLast('.').lowercase()] ?: "application/octet-stream"

    private fun open(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: ActivityNotFoundException) {
            say("Nothing on this phone opens that link")
        }
    }

    /** The page's toast: a word shown at the bottom, as in the app itself. */
    private fun say(msg: String) {
        js("window.toast&&toast(${JSONObject.quote(msg)})")
    }

    /** Pictures and fonts picked on the page (the system's file picker). */
    private inner class Picker : WebChromeClient() {
        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            pickCallback?.onReceiveValue(null)
            pickCallback = callback
            val types = params.acceptTypes.filter { it.isNotBlank() }
            val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = if (types.size == 1 && types[0].contains('/')) types[0] else "*/*"
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
            }
            return try {
                startActivityForResult(Intent.createChooser(intent, null), PICK)
                true
            } catch (e: ActivityNotFoundException) {
                pickCallback = null
                false
            }
        }
    }

    private fun startExport() {
        web.evaluateJavascript("window.saveAll&&saveAll()", null)
        val name = "Journal ${SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())}.zip"
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/zip"
            putExtra(Intent.EXTRA_TITLE, name)
        }
        try {
            startActivityForResult(intent, EXPORT)
        } catch (e: ActivityNotFoundException) {
            say("This phone has no place to save files to")
        }
    }

    private fun startImport(code: Int = IMPORT) {
        web.evaluateJavascript("window.saveAll&&saveAll()", null)
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            if (code == IMPORT) {
                putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/zip", "application/x-zip-compressed", "text/markdown", "text/plain", "application/octet-stream"))
            }
        }
        try {
            startActivityForResult(intent, code)
        } catch (e: ActivityNotFoundException) {
            say("This phone has no file picker")
        }
    }

    private fun nameOf(uri: Uri): String {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (i >= 0) c.getString(i)?.let { return it }
            }
        }
        return uri.lastPathSegment?.substringAfterLast('/') ?: "Brought in.md"
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            PICK -> {
                val cb = pickCallback ?: return
                pickCallback = null
                if (resultCode != RESULT_OK || data == null) {
                    cb.onReceiveValue(null)
                    return
                }
                val clip = data.clipData
                val uris = if (clip != null) Array(clip.itemCount) { clip.getItemAt(it).uri } else data.data?.let { arrayOf(it) }
                cb.onReceiveValue(uris)
            }
            PICK_MEDIA -> {
                // the pictures and videos picked (in the order picked), or none
                val clip = data?.clipData
                val uris = if (resultCode != RESULT_OK || data == null) emptyList()
                else if (clip != null) (0 until clip.itemCount).mapNotNull { clip.getItemAt(it).uri } else listOfNotNull(data.data)
                bringMedia(uris.map { it to null })
            }
            EXPORT -> {
                val uri = data?.data ?: return
                if (resultCode != RESULT_OK) return
                io.execute {
                    try {
                        Thread.sleep(400) // the page's last save lands first
                        flushSaves() // and is written (1.17.0: saves are written on a thread of their own)
                        contentResolver.openOutputStream(uri)?.use { vault.zipTo(it) }
                        say("A copy of everything is saved")
                    } catch (e: Exception) {
                        say("The copy could not be saved: ${e.message}")
                    }
                }
            }
            SYNC_TREE -> {
                // the sync folder picked (or not): the page hears back either way
                val uri = data?.data
                val info = try {
                    if (resultCode == RESULT_OK && uri != null) sync.use(uri)
                    sync.info()
                } catch (e: Exception) {
                    vault.log("sync: $e")
                    JSONObject().put("on", false).put("err", e.message ?: e.toString())
                }
                web.evaluateJavascript("window.jSyncPicked&&jSyncPicked($info)", null)
            }
            IMPORT, IMPORT_TR -> {
                val uri = data?.data ?: return
                if (resultCode != RESULT_OK) return
                io.execute {
                    try {
                        Thread.sleep(400)
                        val name = nameOf(uri)
                        // a transcript from the PC (also when it comes by Bring one in): its page, opened; the rest stays as it is
                        if (requestCode == IMPORT_TR || name.lowercase().endsWith(".zip") && contentResolver.openInputStream(uri)?.use { vault.isTranscriptZip(it) } == true) {
                            bringInTranscript(uri)
                            return@execute
                        }
                        flushSaves() // a save still being written lands before what is brought in
                        Quick.forget(this) // 1.18.0: the quick opening's kept part was of the journal as it was
                        val done = contentResolver.openInputStream(uri)?.use { vault.bringIn(name, it) } ?: "Nothing was read"
                        runOnUiThread {
                            pageReady = false
                            web.reload()
                            web.postDelayed({ say(done) }, 1200)
                        }
                    } catch (e: Exception) {
                        say("It could not be brought in: ${e.message}")
                    }
                }
            }
        }
    }

    // ---- 1.12.0: pictures, videos and voice notes (Media.kt; the page's side is jmedia.js) ----

    /** Pictures and videos from the gallery: the phone's photo picker (Android 13 and newer), else its file picker. */
    private fun pickMedia() {
        val files = Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "video/*"))
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        val gallery = if (Build.VERSION.SDK_INT >= 33) {
            Intent(MediaStore.ACTION_PICK_IMAGES).putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, minOf(50, MediaStore.getPickImagesMaxLimit()))
        } else files
        for (i in listOf(gallery, files)) {
            try {
                startActivityForResult(i, PICK_MEDIA)
                return
            } catch (e: ActivityNotFoundException) {
            }
        }
        say("This phone has no gallery to pick from")
        js("window.jMediaIn&&jMediaIn({cancel:true})")
    }

    /** What was copied, if it is a picture or a video: into the journal (the bar's Paste, or a paste with nothing else in it). */
    private fun clipMedia() {
        val clip = try { clips?.primaryClip } catch (e: Exception) { null }
        val list = Media.clipUris(clip)
        if (list.isEmpty()) {
            say("Nothing copied is a picture or a video")
            js("window.jMediaIn&&jMediaIn({cancel:true})")
            return
        }
        bringMedia(list)
    }

    /** The page's Paste button shows while a picture or a video is on the clipboard. */
    private fun clipTell() {
        val has = try { Media.clipHas(clips?.primaryClipDescription) } catch (e: Exception) { false }
        js("window.jClipMedia&&jClipMedia($has)")
    }

    /**
     * Pictures and videos copied into attachments, one after another (a large video takes a moment: the page says so), then
     * handed to the page, which writes their lines where they were asked for ([done]: the keyboard's file may be let go).
     */
    private fun bringMedia(list: List<Pair<Uri, String?>>, done: (() -> Unit)? = null) {
        if (list.isEmpty()) {
            js("window.jMediaIn&&jMediaIn({cancel:true})")
            return
        }
        io.execute {
            val refs = JSONArray()
            var err: String? = null
            try {
                val size = list.sumOf { maxOf(0L, Media.sizeOf(this, it.first)) }
                if (size > 12_000_000L) say(if (list.size > 1) "Adding ${list.size} files…" else "Adding the video…")
                for ((u, hint) in list) {
                    try {
                        val ref = Media.bringIn(this, vault, u, hint)
                        if (ref != null) refs.put(ref) else err = "That isn’t a picture or a video"
                    } catch (e: Exception) {
                        vault.log("media: $e")
                        err = "It could not be added: ${e.message ?: e}"
                    }
                }
            } finally {
                done?.invoke()
            }
            val o = JSONObject().put("refs", refs)
            if (err != null) o.put("err", err)
            js("window.jMediaIn&&jMediaIn($o)")
        }
    }

    /** A voice note: the microphone asked for the first time, then recording (the page shows its sheet once it hears 'on'). */
    private fun recBegin() {
        if (rec?.on == true) return
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), MIC)
            return
        }
        try {
            if (Au.playing) Au.pause(this)
            val r = rec ?: Media.Rec(this, vault).also { rec = it }
            r.start()
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            js("window.jRec&&jRec({state:'on'})")
        } catch (e: Exception) {
            vault.log("rec: $e")
            js("window.jRec&&jRec(${JSONObject().put("state", "err").put("e", e.message ?: e.toString())})")
        }
    }

    /** The voice note stopped: kept (its line goes into the journal) or thrown away. [why] 'left': Journal left the screen. */
    private fun recEnd(keep: Boolean, why: String?) {
        val r = rec ?: return
        if (!r.on) return
        if (!trAwake) window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val o = try {
            val k = r.stop(keep)
            if (k == null) JSONObject().put("state", "off")
            else JSONObject().put("state", "done").put("ref", k.first).put("ms", k.second).also { if (why != null) it.put("why", why) }
        } catch (e: Exception) {
            vault.log("rec: $e")
            JSONObject().put("state", "err").put("e", e.message ?: e.toString())
        }
        js("window.jRec&&jRec($o)")
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != MIC) return
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) recBegin()
        else js("window.jRec&&jRec({state:'denied'})")
    }

    /** A transcript made on the PC: kept by [Vault.bringInTranscript]; the page then opens it (or says why it could not). */
    private fun bringInTranscript(uri: Uri) {
        val r = try {
            say("Bringing in the transcript…")
            contentResolver.openInputStream(uri)?.use { vault.bringInTranscript(it) } ?: throw IOException("nothing could be read from it")
        } catch (e: Exception) {
            vault.log("transcript: $e")
            JSONObject().put("e", e.message ?: e.toString())
        }
        js("window.jTrIn&&jTrIn($r)")
    }

    /** What the page may ask of the phone (public: the WebView finds these methods by reflection).
     *  Each answer is JSON: {"ok":true,"v":…} or {"ok":false,"e":"…"}. */
    inner class Bridge {
        private fun answer(f: () -> Any?): String = try {
            flushSaves()
            val v = f()
            JSONObject().put("ok", true).put("v", if (v == null || v == Unit) JSONObject.NULL else v).toString()
        } catch (e: Throwable) {
            vault.log("bridge: $e")
            JSONObject().put("ok", false).put("e", e.message ?: e.toString()).toString()
        }

        @JavascriptInterface
        fun load(): String {
            perf("load-asked")
            val f = early; early = null
            val r = f?.let { try { it.get() } catch (e: Exception) { null } }
            val s = if (r != null && r.first == filesKey()) r.second else journalAnswer()
            perf("load-done")
            return s
        }

        /** 1.25.0: the theme picked (the page asks before it is drawn), and a new pick (Settings › Theme). Plain words, not JSON. */
        @JavascriptInterface fun theme(): String = Themes.name(this@MainActivity)
        @JavascriptInterface fun setTheme(n: String) { runOnUiThread { themeTo(n) } }
        @JavascriptInterface fun dark(): Int = Themes.dark(this@MainActivity)
        @JavascriptInterface fun setDark(k: Int) { runOnUiThread { darkTo(k) } }

        @JavascriptInterface fun save(text: String): String {
            if (SAVE_NEXT.getAndSet(text) == null) SAVER.execute { saveLatest() }
            return "{\"ok\":true,\"v\":null}"
        }

        /** 1.17.0: sync's reads and writes in the shared folder on their own thread; the page is told when one is done
         * (jHostDone) and takes its answer ([laterTake]). They held the page while the shared folder was read and written. */
        @JavascriptInterface fun syncLater(id: Int, name: String, a: String, b: String) {
            SYNCER.execute {
                val r = synced {
                    when (name) {
                        "ls" -> sync.ls(a)
                        "read" -> sync.read(a)
                        "write" -> sync.write(a, b)
                        "put" -> sync.put(a, b)
                        "take" -> sync.take(a, b)
                        "del" -> sync.del(a)
                        else -> throw IllegalArgumentException("sync $name")
                    }
                }
                syncAnswers[id] = r
                runOnUiThread { if (!isDestroyed) web.evaluateJavascript("window.jHostDone&&jHostDone($id)", null) }
            }
        }

        @JavascriptInterface fun laterTake(id: Int): String = syncAnswers.remove(id) ?: "{\"ok\":false,\"e\":\"no answer\"}"

        /** 1.17.0: the page's own opening steps (marks from its start), kept with the phone's for Settings › Opening times. */
        @JavascriptInterface fun timings(json: String) = runOnUiThread { keepTimings(try { JSONObject(json) } catch (e: Exception) { null }) }

        /** The last openings' steps, newest first (Settings › Opening times). */
        @JavascriptInterface fun timingsList(): String = getSharedPreferences("timings", MODE_PRIVATE).getString("all", "[]") ?: "[]"

        @JavascriptInterface fun saveCanvas(text: String): String = answer { vault.saveCanvas(text) }

        @JavascriptInterface fun list(): String = answer { vault.list() }

        @JavascriptInterface fun read(path: String): String = answer { vault.readText(path) }

        @JavascriptInterface fun write(path: String, text: String): String = answer { vault.writeText(path, text) }

        @JavascriptInterface fun readBytes(path: String): String = answer { Base64.encodeToString(vault.readBytes(path), Base64.NO_WRAP) }

        @JavascriptInterface fun mkdir(path: String): String = answer { vault.mkdir(path) }

        @JavascriptInterface fun rename(from: String, to: String): String = answer { vault.rename(from, to) }

        @JavascriptInterface fun trash(path: String): String = answer { vault.trash(path) }

        @JavascriptInterface fun attach(name: String, b64: String): String = answer { vault.attach(name, Base64.decode(b64, Base64.DEFAULT)) }

        @JavascriptInterface fun addFont(name: String, b64: String): String = answer { vault.addFont(name, Base64.decode(b64, Base64.DEFAULT)) }

        @JavascriptInterface
        fun openUrl(url: String) {
            if (url.startsWith("https://") || url.startsWith("http://")) runOnUiThread { open(Uri.parse(url)) }
        }

        @JavascriptInterface fun exportZip() = runOnUiThread { startExport() }

        @JavascriptInterface fun importFile() = runOnUiThread { startImport() }

        @JavascriptInterface fun importTranscript() = runOnUiThread { startImport(IMPORT_TR) }

        /** While a transcript plays, the screen stays on (it is being read along). */
        @JavascriptInterface fun keepAwake(on: Boolean) = runOnUiThread {
            trAwake = on
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else if (rec?.on != true) window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) // a voice note recording keeps it on
        }

        // ---- a transcript's audio (1.9.0): played by the phone (AuService.kt), on with the screen off and in other apps ----
        /** What plays now: {path, ms, dur, playing, rate, ready, err, title} (path null when nothing is loaded). */
        @JavascriptInterface fun auState(): String = Au.state()

        /** Where this audio (a vault path) was left, in ms (-1: never played). */
        @JavascriptInterface fun auPos(path: String): String = Au.posOf(this@MainActivity, path).toString()

        /** Loads this audio (unless it is the one loaded) for its transcript [page] ([title], [sub] under it); at [ms] (< 0: where it was left). */
        @JavascriptInterface fun auOpen(path: String, page: String, title: String, sub: String, ms: Double, play: Boolean) = runOnUiThread {
            val f = try { vault.file(path) } catch (e: Exception) { File(vault.dir, ".none") }
            Au.open(this@MainActivity, path, page, f, title, sub, if (ms.isNaN()) -1L else ms.toLong(), play)
        }

        @JavascriptInterface fun auPlay() = runOnUiThread { Au.play(this@MainActivity) }

        @JavascriptInterface fun auPause() = runOnUiThread { Au.pause(this@MainActivity) }

        @JavascriptInterface fun auSeek(ms: Double) = runOnUiThread { if (!ms.isNaN()) Au.seek(ms.toLong()) }

        @JavascriptInterface fun auRate(r: Double) = runOnUiThread { if (r > 0) Au.rate(this@MainActivity, r.toFloat()) }

        @JavascriptInterface fun auClose() = runOnUiThread { Au.close(this@MainActivity) }

        @JavascriptInterface fun log(msg: String) = vault.log(msg)

        /** 1.11.0: the keyboard up, for the cursor the page has just put where you go on writing. */
        @JavascriptInterface fun keyboard() = runOnUiThread { if (quick == null) showKeyboard() }

        // 1.16.0: the keyboard down with the cursor kept where it is (the bar's keyboard button, the cursor pad)
        @JavascriptInterface fun fullHeight(): Int = try { this@MainActivity.fullHeight() } catch (e: Exception) { 0 }
        /** 1.22.1: how much of the page's bottom the keyboard covers, CSS px (-1: the page is made shorter for it instead). */
        @JavascriptInterface fun kbNow(): Double = if (Build.VERSION.SDK_INT >= 30) kbSaid else -1.0
        @JavascriptInterface fun keyboardHide() = runOnUiThread { if (quick == null) hideKeyboard() }

        // 1.16.0: the cursor pad's Copy, Cut and Paste, as plain text
        @JavascriptInterface fun copyText(text: String) = runOnUiThread {
            try { clips?.setPrimaryClip(ClipData.newPlainText("Journal", text)) } catch (e: Exception) { }
        }

        @JavascriptInterface fun pasteText(): String {
            // read on the main thread, as Android's own paste does (checked on the emulator); waited for at most 0.8 s
            val got = arrayOfNulls<String>(1)
            val done = java.util.concurrent.CountDownLatch(1)
            runOnUiThread {
                got[0] = try {
                    val c = clips?.primaryClip
                    if (c != null && c.itemCount > 0) c.getItemAt(0).coerceToText(this@MainActivity)?.toString() ?: "" else ""
                } catch (e: Exception) { "" }
                done.countDown()
            }
            return try { if (done.await(800, java.util.concurrent.TimeUnit.MILLISECONDS)) got[0] ?: "" else "" } catch (e: InterruptedException) { "" }
        }

        /** 1.13.0: the journal is in place (where you go on writing, drawn): the opening's cover goes. */
        @JavascriptInterface fun ready() = runOnUiThread { perf("ready"); saidReady = true; if (quick != null) quickBegin() else revealSoon() }

        /** 1.18.0: what the next opening shows natively (jquick.js quickSnap), kept in the app's settings. */
        @JavascriptInterface fun quickKeep(json: String) = runOnUiThread {
            Quick.keepSnap(this@MainActivity, json)
            // the page took over from the box in this run and has saved since: what was typed there need not be kept
            // (cleared on the save thread, after the page's last save is written: one is always asked for before this)
            if (quick == null && quickHanded != 0L) { val c = applicationContext; SAVER.execute { Quick.clearPending(c) } }
        }

        /** 1.19.0: a picture of the page as it is now, for the next opening ([picTake]). */
        @JavascriptInterface fun quickPic(json: String) = runOnUiThread { picTake(json) }

        /** 1.18.0: the page has put the quick box's text in the journal (or could not: [ok] false). */
        @JavascriptInterface fun quickAck(seq: Int, ok: Boolean, at: Int) = runOnUiThread { quickAcked(seq, ok, at) }

        /** 1.18.0: the quick box as it is now, for the page as soon as its journal is in place ('' when there is no box). */
        @JavascriptInterface fun quickTake(): String {
            val q = quick
            if (q == null || !q.active) return ""
            q.pulled = true
            return q.takeState().also { qlog("take ${q.seq}") }
        }

        /**
         * 1.15.0: started from the icon, so the page asks for the keyboard at once (a hidden box has the cursor until the journal
         * takes it): the keyboard slides up behind the splash while the rest of the page starts, instead of after it.
         */
        @JavascriptInterface fun plainStart(): Boolean = plain && quick == null

        // ---- the sync folder (1.9.0): a folder Syncthing shares with the PC (Sync.kt) ----
        /** A call on the folder; if it met a document that went meanwhile (Syncthing moved it), it is tried once more. */
        private fun synced(f: () -> Any?): String = answer {
            try {
                f()
            } catch (e: Exception) {
                sync.forget()
                f()
            }
        }

        @JavascriptInterface fun syncInfo(): String = answer { sync.info() }

        @JavascriptInterface fun syncPick() = runOnUiThread {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION,
            )
            try {
                startActivityForResult(intent, SYNC_TREE)
            } catch (e: ActivityNotFoundException) {
                say("This phone has no folder picker")
                web.evaluateJavascript("window.jSyncPicked&&jSyncPicked(${sync.info()})", null)
            }
        }

        @JavascriptInterface fun syncOff(): String = answer {
            sync.off()
            sync.info()
        }

        @JavascriptInterface fun syncLs(dir: String): String = synced { sync.ls(dir) }

        @JavascriptInterface fun syncRead(name: String): String = synced { sync.read(name) }

        @JavascriptInterface fun syncWrite(name: String, text: String): String = synced { sync.write(name, text) }

        @JavascriptInterface fun syncPut(path: String, name: String): String = synced { sync.put(path, name) }

        @JavascriptInterface fun syncTake(name: String, path: String): String = synced { sync.take(name, path) }

        @JavascriptInterface fun syncDel(name: String): String = synced { sync.del(name) }

        // ---- the clipboard page ----
        // ---- 1.12.0: pictures, videos and voice notes (answers come back through jMediaIn, jMediaInfo and jRec) ----
        @JavascriptInterface fun mediaPick() = runOnUiThread { pickMedia() }

        @JavascriptInterface fun mediaClipHas(): Boolean = try { Media.clipHas(clips?.primaryClipDescription) } catch (e: Exception) { false }

        @JavascriptInterface fun mediaClipIn() = runOnUiThread { clipMedia() }

        /** A video's first frame and length, a voice note's length: told to the page by jMediaInfo(path, info). */
        @JavascriptInterface fun mediaInfo(path: String) {
            io.execute {
                val o = try { Media.info(vault, path) } catch (e: Exception) { JSONObject().put("e", e.message ?: e.toString()) }
                js("window.jMediaInfo&&jMediaInfo(${JSONObject.quote(path)},$o)")
            }
        }

        /** A video played full screen ([Player]). */
        @JavascriptInterface fun mediaPlay(path: String, title: String) = runOnUiThread {
            try {
                startActivity(Intent(this@MainActivity, Player::class.java).putExtra(Player.PATH, path).putExtra(Player.TITLE, title))
                // it fades in over the journal (1.14.0); Android 14 and newer take this from the player itself
                @Suppress("DEPRECATION")
                if (Build.VERSION.SDK_INT < 34) overridePendingTransition(R.anim.pl_in, R.anim.pl_hold)
            } catch (e: Exception) {
                say("The video could not be opened")
            }
        }

        @JavascriptInterface fun recStart() = runOnUiThread { recBegin() }

        @JavascriptInterface fun recStop(keep: Boolean) = runOnUiThread { recEnd(keep, null) }

        @JavascriptInterface fun recLevel(): Double = rec?.level() ?: 0.0

        @JavascriptInterface fun clipList(): String = answer { Clips.list(this@MainActivity) }

        @JavascriptInterface fun clipCopy(id: String): String = answer { Clips.copy(this@MainActivity, id) }

        @JavascriptInterface fun clipDelete(id: String): String = answer { Clips.delete(this@MainActivity, id) }

        @JavascriptInterface fun clipRestore(item: String): String = answer { Clips.restore(this@MainActivity, JSONObject(item)) }

        @JavascriptInterface fun clipState(): String = answer {
            JSONObject().put("catcher", Clips.catcherOn(this@MainActivity)).put("can", Clips.catcherBuilt(this@MainActivity)).put("sdk", Build.VERSION.SDK_INT)
        }

        /** The copy catcher's switch in Android's settings (its own page where Android allows it, else the list). */
        @JavascriptInterface fun clipSetup() = runOnUiThread {
            val me = ComponentName(this@MainActivity, ClipCatcher::class.java).flattenToString()
            val tries = ArrayList<Intent>()
            if (Build.VERSION.SDK_INT >= 30) tries.add(Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS").putExtra(Intent.EXTRA_COMPONENT_NAME, me))
            tries.add(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            for (i in tries) {
                try {
                    startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    return@runOnUiThread
                } catch (e: Exception) {
                }
            }
            say("This phone did not open its accessibility settings")
        }

        /** Journal's App info page (where Android 13+ has "Allow restricted settings", in its ⋮ menu). */
        @JavascriptInterface fun clipAppInfo() = runOnUiThread {
            try {
                startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (e: Exception) {
                say("This phone did not open Journal’s App info")
            }
        }
    }
}
