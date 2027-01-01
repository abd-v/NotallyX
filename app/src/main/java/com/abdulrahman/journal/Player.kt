package com.abdulrahman.journal

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.res.ColorStateList
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.SurfaceTexture
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import java.io.File

/**
 * A video in the journal, played full screen (1.12.0; made anew in 1.14.0, user: "Improve the video player, copy some minimal
 * open source software for, and add a looping functionality to the video").
 *
 * Its controls follow the player controls of AndroidX Media3 (PlayerControlView; https://github.com/androidx/media, Apache
 * License 2.0): play / pause in the middle with skip back and skip forward beside it, the time bar along the bottom with the
 * time gone and the length either side, a repeat button, the controls hiding on their own while it plays and the time bar
 * moving every 200 ms. Its icons are Media3's own, copied with their notice (res/drawable/pl_*.xml; the licence is in
 * assets/licenses/Media3-LICENSE.txt). The code is Journal's own, on Android's built-in MediaPlayer, so the app stays small.
 *
 * Loop (the repeat button) plays the video again and again, and is remembered for the next video. A tap shows or hides the
 * controls; a double tap on the left or right goes back or forward 10 seconds, in the middle plays or pauses. It opens on the
 * video's first frame (the one the journal shows), fades in and out, plays from the journal's own folder, and pauses the
 * transcript or voice note playing in the background (and other apps' sound) while it plays.
 */
class Player : Activity() {
    companion object {
        const val PATH = "path"
        const val TITLE = "title"
        private const val HIDE_MS = 3000L
        private const val TICK_MS = 200L // as Media3's time bar (DEFAULT_TIME_BAR_MIN_UPDATE_INTERVAL_MS)
        private const val SKIP_MS = 10_000
        private val ACCENT = Color.rgb(0x6F, 0x88, 0xF0)   // 1.24.0: the paper look's cobalt, lighter to hold on the black
    }

    private var mp: MediaPlayer? = null
    private var surface: Surface? = null
    private var prepared = false
    private var wantPlay = true // plays once it can (false: paused by the person, or it has ended)
    private var ended = false
    private var at = 0 // where it is (kept across leaving and coming back)
    private var length = 0
    private var vw = 0
    private var vh = 0
    private var loop = false
    private var dragging = false
    private var shown = true
    private var firstShown = false
    private var focusReq: AudioFocusRequest? = null
    private var noisyOn = false

    private lateinit var root: FrameLayout
    private lateinit var tex: TextureView
    private lateinit var poster: ImageView
    private lateinit var ui: FrameLayout
    private lateinit var playB: ImageButton
    private lateinit var loopB: ImageButton
    private lateinit var bar: SeekBar
    private lateinit var curV: TextView
    private lateinit var lenV: TextView
    private lateinit var flashV: TextView

    private val h = Handler(Looper.getMainLooper())
    private val hideR = Runnable { if (playing() && !dragging) showUi(false) }
    private val tickR = object : Runnable {
        override fun run() {
            tick()
            if (playing() && shown) h.postDelayed(this, TICK_MS)
        }
    }
    private val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build()
    private val focusL = AudioManager.OnAudioFocusChangeListener { c ->
        if (c == AudioManager.AUDIOFOCUS_LOSS || c == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) h.post { pause() }
    }
    // headphones taken out: it pauses instead of playing aloud
    private val noisy = object : BroadcastReceiver() {
        override fun onReceive(c: Context?, i: Intent?) { if (i?.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) pause() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 34) {
            overrideActivityTransition(OVERRIDE_TRANSITION_OPEN, R.anim.pl_in, R.anim.pl_hold)
            overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE, 0, R.anim.pl_out)
        }
        val rel = intent.getStringExtra(PATH)
        val vault = Vault(File(filesDir, "Journal"))
        val f = try { vault.file(rel ?: "") } catch (e: Exception) { null }
        if (f == null || !f.isFile) { finish(); return }
        val name = intent.getStringExtra(TITLE)?.trim().orEmpty()
        title = name.ifEmpty { f.name }
        loop = getSharedPreferences("player", MODE_PRIVATE).getBoolean("loop", false)
        at = savedInstanceState?.getInt("at") ?: 0
        wantPlay = savedInstanceState?.getBoolean("play", true) ?: true

        build(name)
        val th = try { vault.file(".thumbs/${f.name}.jpg") } catch (e: Exception) { null }
        if (th != null && th.isFile && at == 0) {
            try {
                BitmapFactory.decodeFile(th.path)?.let { bm -> poster.setImageBitmap(bm); vw = bm.width; vh = bm.height }
            } catch (e: Exception) { }
        }
        immersive()
        try { Au.pause(this) } catch (e: Exception) { }
        open(f)
    }

    /* ---------- what it looks like ---------- */

    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    private fun ripple() = theme.obtainStyledAttributes(intArrayOf(android.R.attr.selectableItemBackgroundBorderless)).let { a ->
        val d = a.getDrawable(0); a.recycle(); d
    }

    private fun button(icon: Int, label: String, size: Int, fn: () -> Unit) = ImageButton(this).apply {
        setImageResource(icon)
        scaleType = ImageView.ScaleType.FIT_CENTER
        val p = dp(if (size >= 64) 4 else 10)
        setPadding(p, p, p, p)
        background = ripple()
        contentDescription = label
        layoutParams = LinearLayout.LayoutParams(dp(size), dp(size))
        setOnClickListener { fn(); poke() }
    }

    /** A skip button: Media3's round arrow with the seconds in it. */
    private fun skipButton(icon: Int, label: String, d: Int) = FrameLayout(this).apply {
        val b = button(icon, label, 56) { skip(d) }
        b.layoutParams = FrameLayout.LayoutParams(dp(56), dp(56))
        addView(b)
        addView(TextView(this@Player).apply {
            text = (SKIP_MS / 1000).toString()
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER).apply { topMargin = dp(1) })
        layoutParams = LinearLayout.LayoutParams(dp(56), dp(56)).apply { marginStart = dp(28); marginEnd = dp(28) }
    }

    private fun timeText() = TextView(this).apply {
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
        fontFeatureSettings = "tnum"
        text = fmt(0)
    }

    private fun build(name: String) {
        root = FrameLayout(this)
        root.setBackgroundColor(Color.BLACK)
        tex = TextureView(this)
        root.addView(tex, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER))
        // the first frame (as the journal shows it) over the video until the video's own first frame is drawn
        poster = ImageView(this)
        poster.scaleType = ImageView.ScaleType.FIT_CENTER
        poster.setBackgroundColor(Color.BLACK)
        root.addView(poster, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        ui = FrameLayout(this)
        root.addView(ui, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        // top: back, the title, loop
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), dp(4), dp(4), dp(28))
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(0x99000000.toInt(), 0))
        }
        top.addView(button(R.drawable.pl_back, "Close the video", 48) { finish() })
        top.addView(TextView(this).apply {
            text = name
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(4), 0, dp(8), 0)
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        loopB = button(R.drawable.pl_loop_off, "Loop the video", 48) { toggleLoop() }
        top.addView(loopB)
        ui.addView(top, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP))

        // middle: back 10 s, play / pause, forward 10 s
        val mid = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        mid.addView(skipButton(R.drawable.pl_rewind, "Back 10 seconds", -SKIP_MS))
        playB = button(R.drawable.pl_pause, "Pause", 76) { togglePlay() }
        mid.addView(playB)
        mid.addView(skipButton(R.drawable.pl_forward, "Forward 10 seconds", SKIP_MS))
        ui.addView(mid, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))

        // bottom: time gone, the time bar, the length
        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(32), dp(16), dp(10))
            background = GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, intArrayOf(0x99000000.toInt(), 0))
        }
        curV = timeText()
        lenV = timeText()
        bar = SeekBar(this).apply {
            progressTintList = ColorStateList.valueOf(ACCENT)
            thumbTintList = ColorStateList.valueOf(ACCENT)
            progressBackgroundTintList = ColorStateList.valueOf(0x66FFFFFF)
            minimumHeight = dp(48)
            contentDescription = "Where the video is"
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(s: SeekBar, p: Int, user: Boolean) {
                    if (!user) return
                    curV.text = fmt(p)
                    seek(p, false)
                }
                override fun onStartTrackingTouch(s: SeekBar) { dragging = true; h.removeCallbacks(hideR) }
                override fun onStopTrackingTouch(s: SeekBar) { dragging = false; seek(s.progress, true); poke() }
            })
        }
        bottom.addView(curV)
        bottom.addView(bar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        bottom.addView(lenV)
        ui.addView(bottom, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM))

        // a short word in the middle: "Loop on", "+10 s"
        flashV = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setPadding(dp(16), dp(8), dp(16), dp(8))
            background = GradientDrawable().apply { cornerRadius = dp(20).toFloat(); setColor(0xB3000000.toInt()) }
            alpha = 0f
            translationY = -dp(96).toFloat()
        }
        root.addView(flashV, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        setContentView(root)
        loopIcon()

        // the controls clear of the bars and the camera cut-out, also while the bars are hidden (so they never jump)
        root.setOnApplyWindowInsetsListener { _, ins ->
            if (Build.VERSION.SDK_INT >= 30) {
                val b = ins.getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                ui.setPadding(b.left, b.top, b.right, b.bottom)
            } else {
                @Suppress("DEPRECATION")
                ui.setPadding(ins.stableInsetLeft, ins.stableInsetTop, ins.stableInsetRight, ins.stableInsetBottom)
            }
            ins
        }
        root.addOnLayoutChangeListener { _, l, t, r, b, ol, ot, or, ob -> if (r - l != or - ol || b - t != ob - ot) fit() }

        // a tap: the controls; a double tap: back or forward 10 s at the sides, play / pause in the middle
        val gd = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true
            override fun onSingleTapConfirmed(e: MotionEvent): Boolean { showUi(!shown); return true }
            override fun onDoubleTap(e: MotionEvent): Boolean {
                val w = root.width
                when {
                    e.x < w / 3f -> skip(-SKIP_MS)
                    e.x > w * 2 / 3f -> skip(SKIP_MS)
                    else -> togglePlay()
                }
                return true
            }
        })
        root.setOnTouchListener { _, e -> gd.onTouchEvent(e) }

        tex.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(st: SurfaceTexture, w: Int, h: Int) {
                surface = Surface(st)
                mp?.setSurface(surface)
                if (prepared && !playing()) seek(position(), true) // a paused video's frame drawn again
            }
            override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, w: Int, h: Int) {}
            override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean {
                try { mp?.setSurface(null) } catch (e: Exception) { }
                surface?.release()
                surface = null
                return true
            }
            // a frame of the video has come: the still over it can go
            override fun onSurfaceTextureUpdated(st: SurfaceTexture) { if (!firstShown) firstFrame() }
        }
    }

    @Suppress("DEPRECATION")
    private fun immersive() {
        if (Build.VERSION.SDK_INT >= 28) {
            window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        }
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        }
    }

    /** The video as big as fits the screen, its own shape kept. */
    private fun fit() {
        if (vw <= 0 || vh <= 0 || root.width <= 0 || root.height <= 0) return
        val s = minOf(root.width / vw.toFloat(), root.height / vh.toFloat())
        val w = (vw * s).toInt()
        val hh = (vh * s).toInt()
        val lp = tex.layoutParams as FrameLayout.LayoutParams
        if (lp.width != w || lp.height != hh) {
            lp.width = w
            lp.height = hh
            lp.gravity = Gravity.CENTER
            tex.layoutParams = lp
        }
    }

    private fun loopIcon() {
        loopB.setImageResource(if (loop) R.drawable.pl_loop_on else R.drawable.pl_loop_off)
        loopB.imageTintList = if (loop) ColorStateList.valueOf(ACCENT) else null
        loopB.contentDescription = if (loop) "Loop is on: tap to play it once" else "Loop the video"
    }

    private fun playIcon() {
        val p = playing()
        playB.setImageResource(if (p) R.drawable.pl_pause else R.drawable.pl_play)
        playB.contentDescription = if (p) "Pause" else if (ended) "Play again" else "Play"
    }

    private fun flash(s: String) {
        flashV.text = s
        flashV.animate().cancel()
        flashV.alpha = 1f
        flashV.animate().alpha(0f).setStartDelay(650).setDuration(250).start()
    }

    /** The controls shown (they hide again after a while if it is playing) or hidden. */
    private fun showUi(on: Boolean) {
        h.removeCallbacks(hideR)
        if (on) {
            if (!shown) {
                ui.visibility = View.VISIBLE
                ui.animate().cancel()
                ui.animate().alpha(1f).setDuration(150).start()
            }
            shown = true
            ticking()
            poke()
        } else {
            shown = false
            ui.animate().cancel()
            ui.animate().alpha(0f).setDuration(220).withEndAction { if (!shown) ui.visibility = View.INVISIBLE }.start()
        }
    }

    /** Something was done: the controls stay a while longer. */
    private fun poke() {
        h.removeCallbacks(hideR)
        if (shown && playing()) h.postDelayed(hideR, HIDE_MS)
    }

    private fun ticking() {
        h.removeCallbacks(tickR)
        h.post(tickR)
    }

    private fun tick() {
        if (!prepared || dragging) return
        val p = position()
        bar.progress = p
        curV.text = fmt(p)
    }

    private fun fmt(ms: Int): String {
        val s = (ms + 500) / 1000
        return if (s >= 3600) String.format(java.util.Locale.US, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
        else String.format(java.util.Locale.US, "%d:%02d", s / 60, s % 60)
    }

    /* ---------- playing ---------- */

    private fun open(f: File) {
        val m = MediaPlayer()
        mp = m
        try {
            m.setAudioAttributes(attrs)
            m.setDataSource(f.path)
            m.isLooping = loop
            surface?.let { m.setSurface(it) }
            m.setOnPreparedListener {
                prepared = true
                length = maxOf(0, m.duration)
                bar.max = length
                lenV.text = fmt(length)
                if (at > 0) seek(at, true)
                if (wantPlay) start() else { tick(); playIcon() }
                showUi(true)
            }
            m.setOnVideoSizeChangedListener { _, w, hh -> if (w > 0 && hh > 0) { vw = w; vh = hh; fit() } }
            m.setOnInfoListener { _, what, _ ->
                if (what == MediaPlayer.MEDIA_INFO_VIDEO_RENDERING_START) firstFrame()
                false
            }
            m.setOnCompletionListener {
                if (loop) return@setOnCompletionListener
                ended = true
                wantPlay = false
                awake(false)
                tick()
                playIcon()
                showUi(true)
            }
            m.setOnErrorListener { _, _, _ ->
                Toast.makeText(this, "This video can’t be played on this phone", Toast.LENGTH_LONG).show()
                finish()
                true
            }
            m.prepareAsync()
        } catch (e: Exception) {
            Toast.makeText(this, "This video can’t be played on this phone", Toast.LENGTH_LONG).show()
            finish()
        }
    }

    /** The video's own first frame is drawn: the still from the journal fades away over it. */
    private fun firstFrame() {
        if (firstShown) return
        firstShown = true
        poster.animate().alpha(0f).setDuration(160).withEndAction { poster.visibility = View.GONE }.start()
    }

    private fun playing() = prepared && try { mp?.isPlaying == true } catch (e: Exception) { false }

    private fun position() = try { mp?.currentPosition ?: at } catch (e: Exception) { at }

    private fun start() {
        val m = mp ?: return
        if (!prepared) { wantPlay = true; return }
        if (ended || (length > 0 && position() >= length - 250)) { ended = false; seek(0, true) }
        focus(true)
        try { m.start() } catch (e: Exception) { return }
        wantPlay = true
        awake(true)
        playIcon()
        ticking()
        poke()
    }

    private fun pause() {
        wantPlay = false
        if (playing()) try { mp?.pause() } catch (e: Exception) { }
        at = position()
        awake(false)
        focus(false)
        if (::playB.isInitialized) { playIcon(); showUi(true) }
    }

    private fun togglePlay() { if (playing()) pause() else start() }

    private fun seek(ms: Int, exact: Boolean) {
        val m = mp ?: return
        if (!prepared) { at = ms; return }
        val to = ms.coerceIn(0, maxOf(0, length))
        try {
            if (Build.VERSION.SDK_INT >= 26) m.seekTo(to.toLong(), if (exact) MediaPlayer.SEEK_CLOSEST else MediaPlayer.SEEK_PREVIOUS_SYNC)
            else m.seekTo(to)
        } catch (e: Exception) { }
        at = to
        if (ended && to < length - 250) { ended = false; playIcon() }
    }

    private fun skip(d: Int) {
        if (!prepared) return
        val to = (position() + d).coerceIn(0, maxOf(0, length))
        seek(to, true)
        tick()
        flash(if (d < 0) "− ${SKIP_MS / 1000} s" else "+ ${SKIP_MS / 1000} s")
        poke()
    }

    private fun toggleLoop() {
        loop = !loop
        try { mp?.isLooping = loop } catch (e: Exception) { }
        getSharedPreferences("player", MODE_PRIVATE).edit().putBoolean("loop", loop).apply()
        loopIcon()
        flash(if (loop) "Loop on" else "Loop off")
        if (loop && ended) start() // turned on after it ended: it goes round again
    }

    /** The screen stays on while it plays. */
    private fun awake(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    /** Other sound pauses while it plays (and it pauses if a call or another player takes over). */
    @Suppress("DEPRECATION")
    private fun focus(on: Boolean) {
        val am = getSystemService(AudioManager::class.java) ?: return
        if (on) {
            if (Build.VERSION.SDK_INT >= 26) {
                val r = focusReq ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attrs)
                    .setOnAudioFocusChangeListener(focusL, h).build().also { focusReq = it }
                am.requestAudioFocus(r)
            } else am.requestAudioFocus(focusL, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
            if (!noisyOn) {
                val f = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
                if (Build.VERSION.SDK_INT >= 33) registerReceiver(noisy, f, RECEIVER_NOT_EXPORTED) else registerReceiver(noisy, f)
                noisyOn = true
            }
        } else {
            if (Build.VERSION.SDK_INT >= 26) focusReq?.let { am.abandonAudioFocusRequest(it) } else am.abandonAudioFocus(focusL)
            if (noisyOn) { try { unregisterReceiver(noisy) } catch (e: Exception) { }; noisyOn = false }
        }
    }

    /* ---------- leaving and coming back ---------- */

    override fun onPause() {
        // it pauses when you leave and waits where it was (tap play to go on)
        if (prepared) pause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::root.isInitialized) immersive()
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        out.putInt("at", position())
        out.putBoolean("play", false)
    }

    override fun finish() {
        super.finish()
        if (Build.VERSION.SDK_INT < 34) {
            @Suppress("DEPRECATION")
            overridePendingTransition(0, R.anim.pl_out)
        }
    }

    override fun onDestroy() {
        h.removeCallbacksAndMessages(null)
        focus(false)
        try { mp?.release() } catch (e: Exception) { }
        mp = null
        surface?.release()
        surface = null
        super.onDestroy()
    }
}
