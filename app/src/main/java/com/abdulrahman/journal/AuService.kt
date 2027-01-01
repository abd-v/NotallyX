package com.abdulrahman.journal

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.MediaPlayer
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream

/**
 * Keeps Journal running while a transcript's audio plays (1.9.0), so it goes on with the screen off and in other apps.
 * The player itself is [Au]; this only holds the notification (play/pause, 5 s back and forward) while it plays.
 */
class AuService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        Au.service = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Au.service = this
        if (intent?.getBooleanExtra(Au.FG, false) == true) Au.foreNow(this) // started with startForegroundService: in front at once
        intent?.action?.let { Au.act(this, it) }
        Au.fore(this)
        return START_NOT_STICKY
    }

    // Journal swiped away from the recent apps: what plays goes on (as in a music app); what is paused is put away
    override fun onTaskRemoved(rootIntent: Intent?) {
        if (!Au.playing) Au.close(this)
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        if (Au.service === this) Au.service = null
        if (Au.playing) Au.pause(this) // the system ended it: stop the sound rather than leave it without its controls
        super.onDestroy()
    }
}

/**
 * The transcript pages' audio (1.9.0, user 2026-12-21: "make it like YouTube music open in the back ground"): one player for
 * the whole app, outside the page, so the audio goes on with the screen off, in other apps and on Journal's other pages, with
 * its controls in the notification, on the lock screen and on headphones (play/pause, 5 s back and forward, the bar). The page
 * (tr* in index.html) drives it through MainActivity's bridge (au*) and hears back through window.jAu. Headphones coming out,
 * a call or another app's sound pause it (after a call it goes on). Where each audio was is kept (prefs "au").
 * Everything here runs on the main thread; [state] (read by the page at any time) only reads the @Volatile snapshot.
 */
object Au {
    const val FG = "fg"
    private const val CH = "au"
    private const val NID = 7
    private const val SKIP = 5000
    private const val A_PLAY = "au.play"
    private const val A_PAUSE = "au.pause"
    private const val A_BACK = "au.back"
    private const val A_FWD = "au.fwd"
    private const val A_CLOSE = "au.close"
    const val SHOW = "au.show" // MainActivity's intent extra: the page to show (the notification was tapped)

    var service: AuService? = null
    var onState: ((String) -> Unit)? = null // MainActivity: tells the page (window.jAu)

    private lateinit var app: Context
    private val main = Handler(Looper.getMainLooper())
    private var mp: MediaPlayer? = null
    private var session: MediaSession? = null
    private var art: Bitmap? = null
    private var file: File? = null
    private var page = "" // the transcript page (a vault path), shown when the notification is tapped
    private var title = ""
    private var sub = ""
    private var ready = false
    private var wantPlay = false
    private var seekTo = -1L
    private var resumeOnGain = false
    private var noisyOn = false
    private var focusReq: Any? = null // an AudioFocusRequest (Android 8 and newer)
    private var foreground = false
    private var savedAt = 0L

    // what the page reads (any thread)
    @Volatile var playing = false
        private set
    @Volatile private var path: String? = null
    @Volatile private var dur = 0L
    @Volatile private var rate = 1f
    @Volatile private var base = 0L // where it was at baseAt (ms)
    @Volatile private var baseAt = 0L
    @Volatile private var err: String? = null
    @Volatile private var isReady = false

    private fun init(ctx: Context) {
        if (::app.isInitialized) return
        app = ctx.applicationContext
        rate = prefs().getFloat("rate", 1f).coerceIn(0.25f, 4f)
    }

    private fun prefs() = app.getSharedPreferences("au", Context.MODE_PRIVATE)

    /** Where it is now (ms), counted on from the last look at the player. */
    private fun now(): Long {
        val b = base
        if (!playing) return b
        val t = b + ((SystemClock.elapsedRealtime() - baseAt) * rate).toLong()
        return if (dur > 0) minOf(t, dur) else t
    }

    private fun rebase(ms: Long? = null) {
        base = ms ?: (mp?.let { p -> try { p.currentPosition.toLong() } catch (e: Exception) { base } } ?: base)
        baseAt = SystemClock.elapsedRealtime()
    }

    /** {path, ms, dur, playing, rate, ready, err, title}: what plays now (path null when nothing is loaded). */
    fun state(ev: String? = null): String = JSONObject().apply {
        put("path", path ?: JSONObject.NULL)
        put("ms", now())
        put("dur", dur)
        put("playing", playing)
        put("rate", rate.toDouble())
        put("ready", isReady)
        put("err", err ?: JSONObject.NULL)
        put("title", title)
        put("page", page)
        if (ev != null) put("ev", ev)
    }.toString()

    /** Where this audio was left (ms), or -1 if never played here. */
    fun posOf(ctx: Context, p: String): Long {
        init(ctx)
        if (p == path) return now()
        return prefs().getLong("p:$p", -1L)
    }

    private fun tell(ev: String) {
        val s = state(ev)
        onState?.invoke(s)
    }

    private fun savePos() {
        val p = path ?: return
        if (!isReady) return
        val ms = now()
        prefs().edit().putLong("p:$p", if (dur > 0 && ms >= dur - 1000) 0L else ms)
            .putString("last", JSONObject().put("path", p).put("file", file?.path ?: "").put("page", page).put("title", title).put("sub", sub).toString())
            .apply()
        savedAt = SystemClock.elapsedRealtime()
    }

    /** Loads an audio (its vault path [p], the file [f], its page [pg]) unless it is the one loaded; plays it if [play]. [startMs] < 0: where it was left. */
    fun open(ctx: Context, p: String, pg: String, f: File, t: String, s: String, startMs: Long, play: Boolean) {
        init(ctx)
        page = pg
        title = t
        sub = s
        if (p == path && mp != null && err == null) {
            if (startMs >= 0) seek(startMs)
            meta()
            if (play) play(ctx) else tell("open")
            return
        }
        if (playing) pause(ctx) // another one was playing: it stops where it is (and is kept)
        release(false)
        path = p
        file = f
        err = null
        ready = false
        isReady = false
        dur = 0L
        wantPlay = play
        val from = if (startMs >= 0) startMs else prefs().getLong("p:$p", 0L)
        seekTo = from
        base = from
        baseAt = SystemClock.elapsedRealtime()
        val m = MediaPlayer()
        mp = m
        try {
            m.setAudioAttributes(attrs())
            m.setWakeMode(app, PowerManager.PARTIAL_WAKE_LOCK) // goes on with the screen off
            m.setOnPreparedListener { if (it === mp) prepared() }
            m.setOnCompletionListener { if (it === mp) ended() }
            m.setOnErrorListener { mp0, what, extra -> if (mp0 === mp) failed("it could not be played ($what, $extra)"); true }
            m.setOnSeekCompleteListener { if (it === mp) { rebase(); syncSession(); tell("seek") } }
            if (!f.isFile) throw IllegalStateException("its file is missing")
            FileInputStream(f).use { m.setDataSource(it.fd) }
            m.prepareAsync()
        } catch (e: Exception) {
            failed(e.message ?: "it could not be opened")
            return
        }
        session()
        meta()
        tell("open")
    }

    private fun prepared() {
        val m = mp ?: return
        ready = true
        isReady = true
        dur = try { m.duration.toLong().coerceAtLeast(0) } catch (e: Exception) { 0L }
        val s = seekTo
        seekTo = -1
        if (s > 0 && (dur <= 0 || s < dur - 500)) {
            seekPlayer(s)
            rebase(s)
        } else rebase(0)
        meta()
        if (wantPlay) {
            wantPlay = false
            play(app)
        } else {
            syncSession()
            tell("ready")
        }
    }

    private fun seekPlayer(ms: Long) {
        val m = mp ?: return
        if (Build.VERSION.SDK_INT >= 26) m.seekTo(ms, MediaPlayer.SEEK_CLOSEST) else m.seekTo(ms.toInt())
    }

    fun play(ctx: Context) {
        init(ctx)
        val m = mp
        if (m == null) {
            restore(ctx, true)
            return
        }
        if (err != null) {
            tell("err")
            return
        }
        if (!ready) {
            wantPlay = true
            return
        }
        if (playing) return
        if (!focus()) {
            tell("busy") // a call: it can't play now
            return
        }
        if (dur > 0 && now() >= dur - 200) {
            seekPlayer(0)
            rebase(0)
        }
        try {
            m.start()
            m.playbackParams = m.playbackParams.setSpeed(rate) // set while playing: set while paused, it would start
        } catch (e: Exception) {
            failed(e.message ?: "it could not play")
            return
        }
        playing = true
        rebase()
        noisy(true)
        start(ctx)
        syncSession()
        tell("play")
        tick()
    }

    /** [user]: paused by the person (a call ending won't start it again). */
    fun pause(ctx: Context, user: Boolean = true, keepFocus: Boolean = false) {
        init(ctx)
        if (user) resumeOnGain = false
        wantPlay = false
        val m = mp
        if (!playing || m == null) {
            if (!keepFocus) unfocus()
            return
        }
        rebase()
        try { m.pause() } catch (e: Exception) {}
        rebase()
        playing = false
        savePos()
        noisy(false)
        if (!keepFocus) unfocus()
        syncSession()
        back()
        tell("pause")
    }

    fun toggle(ctx: Context) = if (playing) pause(ctx) else play(ctx)

    fun seek(ms: Long) {
        if (mp == null) return
        val to = if (dur > 0) ms.coerceIn(0, maxOf(0, dur - 50)) else maxOf(0, ms)
        if (!ready) {
            seekTo = to
            base = to
            tell("seek")
            return
        }
        try { seekPlayer(to) } catch (e: Exception) { return }
        rebase(to)
        syncSession()
        tell("seek")
    }

    fun skip(ms: Long) = seek(now() + ms)

    fun rate(ctx: Context, r: Float) {
        init(ctx)
        rate = r.coerceIn(0.25f, 4f)
        prefs().edit().putFloat("rate", rate).apply()
        val m = mp
        if (playing && m != null) {
            rebase()
            try { m.playbackParams = m.playbackParams.setSpeed(rate) } catch (e: Exception) {}
            rebase()
        }
        syncSession()
        tell("rate")
    }

    /** Puts it away: no sound, no notification (where it was is kept). */
    fun close(ctx: Context) {
        init(ctx)
        if (playing) pause(ctx)
        savePos()
        release(true)
        path = null
        tell("close")
    }

    private fun release(all: Boolean) {
        savePos()
        mp?.let { m ->
            m.setOnPreparedListener(null)
            m.setOnCompletionListener(null)
            m.setOnErrorListener(null)
            m.setOnSeekCompleteListener(null)
            try { m.release() } catch (e: Exception) {}
        }
        mp = null
        playing = false
        ready = false
        isReady = false
        noisy(false)
        main.removeCallbacks(ticker)
        if (all) {
            unfocus()
            session?.let { it.isActive = false; it.release() }
            session = null
            val s = service
            if (s != null) {
                stopFg(s, true)
                s.stopSelf()
            }
            foreground = false
            app.getSystemService(NotificationManager::class.java)?.cancel(NID)
        }
    }

    private fun ended() {
        playing = false
        rebase(dur)
        prefs().edit().putLong("p:${path}", 0L).apply()
        noisy(false)
        unfocus()
        syncSession()
        back()
        tell("end")
    }

    private fun failed(why: String) {
        err = why
        playing = false
        wantPlay = false
        noisy(false)
        unfocus()
        try { mp?.release() } catch (e: Exception) {}
        mp = null
        ready = false
        isReady = false
        syncSession()
        back()
        tell("err")
    }

    /** After Journal was closed by the system: the notification's ▶ plays the last audio from where it was. */
    private fun restore(ctx: Context, play: Boolean) {
        val o = try { JSONObject(prefs().getString("last", null) ?: return) } catch (e: Exception) { return }
        val f = File(o.optString("file"))
        if (!f.isFile) return
        open(ctx, o.optString("path"), o.optString("page"), f, o.optString("title"), o.optString("sub"), -1, play)
    }

    // every second while it plays: the place re-read from the player, kept every 10 s
    private val ticker = object : Runnable {
        override fun run() {
            if (!playing) return
            rebase()
            if (SystemClock.elapsedRealtime() - savedAt > 10_000) savePos()
            main.postDelayed(this, 1000)
        }
    }

    private fun tick() {
        main.removeCallbacks(ticker)
        main.postDelayed(ticker, 1000)
    }

    // ---- sound focus: a call or another app's sound pauses it; a short interruption ending starts it again
    private fun attrs(): AudioAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()

    private val focusListener = AudioManager.OnAudioFocusChangeListener { c ->
        when (c) {
            AudioManager.AUDIOFOCUS_LOSS -> {
                resumeOnGain = false
                pause(app, user = false)
            }
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> if (playing) {
                resumeOnGain = true // speech is paused rather than made quieter
                pause(app, user = false, keepFocus = true)
            }
            AudioManager.AUDIOFOCUS_GAIN -> if (resumeOnGain) {
                resumeOnGain = false
                play(app)
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun focus(): Boolean {
        val am = app.getSystemService(AudioManager::class.java) ?: return true
        val r = if (Build.VERSION.SDK_INT >= 26) {
            val q = focusReq as AudioFocusRequest? ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(attrs())
                .setWillPauseWhenDucked(true)
                .setOnAudioFocusChangeListener(focusListener, main)
                .build().also { focusReq = it }
            am.requestAudioFocus(q)
        } else am.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
        return r == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }

    @Suppress("DEPRECATION")
    private fun unfocus() {
        val am = app.getSystemService(AudioManager::class.java) ?: return
        if (Build.VERSION.SDK_INT >= 26) (focusReq as AudioFocusRequest?)?.let { am.abandonAudioFocusRequest(it) } else am.abandonAudioFocus(focusListener)
    }

    // headphones coming out pause it
    private val noisyReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) pause(context)
        }
    }

    private fun noisy(on: Boolean) {
        if (on == noisyOn) return
        noisyOn = on
        try {
            if (on) {
                val f = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
                if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(noisyReceiver, f, Context.RECEIVER_NOT_EXPORTED)
                else app.registerReceiver(noisyReceiver, f)
            } else app.unregisterReceiver(noisyReceiver)
        } catch (e: Exception) {}
    }

    // ---- the media session: the lock screen, the notification's player, headphone buttons, a watch or a car
    @Suppress("DEPRECATION")
    private fun session(): MediaSession {
        session?.let { return it }
        val s = MediaSession(app, "Journal")
        s.setCallback(object : MediaSession.Callback() {
            override fun onPlay() = play(app)
            override fun onPause() = pause(app)
            override fun onStop() = pause(app)
            override fun onSeekTo(pos: Long) = seek(pos)
            override fun onFastForward() = skip(SKIP.toLong())
            override fun onRewind() = skip(-SKIP.toLong())
            override fun onCustomAction(action: String, extras: Bundle?) {
                if (action == A_BACK) skip(-SKIP.toLong()) else if (action == A_FWD) skip(SKIP.toLong())
            }
        }, main)
        if (Build.VERSION.SDK_INT < 26) s.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS or MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS)
        s.setSessionActivity(openPage())
        s.isActive = true
        session = s
        return s
    }

    private fun meta() {
        val s = session ?: return
        s.setMetadata(
            MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, sub)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "Journal")
                .putLong(MediaMetadata.METADATA_KEY_DURATION, dur)
                .apply { art()?.let { putBitmap(MediaMetadata.METADATA_KEY_ART, it) } }
                .build(),
        )
        syncSession()
    }

    private fun syncSession() {
        val s = session ?: return
        val st = when {
            err != null -> PlaybackState.STATE_ERROR
            playing -> PlaybackState.STATE_PLAYING
            !ready -> PlaybackState.STATE_BUFFERING
            else -> PlaybackState.STATE_PAUSED
        }
        rebase()
        s.setPlaybackState(
            PlaybackState.Builder()
                .setActions(
                    PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_STOP or
                        PlaybackState.ACTION_SEEK_TO or PlaybackState.ACTION_FAST_FORWARD or PlaybackState.ACTION_REWIND,
                )
                // where a music app has previous / next: 5 s back, 5 s forward
                .addCustomAction(PlaybackState.CustomAction.Builder(A_BACK, "Back 5 seconds", R.drawable.au_back).build())
                .addCustomAction(PlaybackState.CustomAction.Builder(A_FWD, "Forward 5 seconds", R.drawable.au_fwd).build())
                .setState(st, base, if (playing) rate else 0f, baseAt)
                .apply { err?.let { setErrorMessage(it) } }
                .build(),
        )
        if (service != null || foreground) notifyNow()
    }

    /** The picture beside the title on the lock screen: Journal's icon. */
    private fun art(): Bitmap? {
        art?.let { return it }
        return try {
            val fg = BitmapFactory.decodeResource(app.resources, R.mipmap.ic_launcher_foreground) ?: return null
            val n = 384
            val b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888)
            val c = Canvas(b)
            c.drawColor(Color.rgb(0xfa, 0xf9, 0xf5))   // 1.24.0: the paper
            c.drawBitmap(fg, null, Rect(0, 0, n, n), null)
            art = b
            b
        } catch (e: Exception) {
            null
        }
    }

    // ---- the notification, and Journal kept running while it plays
    private fun pi(action: String, code: Int): PendingIntent = PendingIntent.getService(
        app, code, Intent(app, AuService::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun openPage(): PendingIntent = PendingIntent.getActivity(
        app, 10, Intent(app, MainActivity::class.java).setAction(SHOW).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    @Suppress("DEPRECATION")
    private fun notification(): Notification {
        val nm = app.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CH) == null) {
            nm.createNotificationChannel(
                NotificationChannel(CH, "Audio playing", NotificationManager.IMPORTANCE_LOW).apply {
                    description = "A transcript’s audio, with its controls"
                    setShowBadge(false)
                },
            )
        }
        val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(app, CH) else Notification.Builder(app).setPriority(Notification.PRIORITY_LOW)
        val act = { icon: Int, label: String, a: String, code: Int -> Notification.Action.Builder(Icon.createWithResource(app, icon), label, pi(a, code)).build() }
        return b.setSmallIcon(R.drawable.au_small)
            .setContentTitle(title)
            .setContentText(err ?: sub)
            .setLargeIcon(art())
            .setContentIntent(openPage())
            .setDeleteIntent(pi(A_CLOSE, 5))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setOngoing(playing)
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setColor(Color.rgb(0x31, 0x50, 0xc9))
            .addAction(act(R.drawable.au_back, "Back 5 seconds", A_BACK, 1))
            .addAction(if (playing) act(R.drawable.au_pause, "Pause", A_PAUSE, 2) else act(R.drawable.au_play, "Play", A_PLAY, 3))
            .addAction(act(R.drawable.au_fwd, "Forward 5 seconds", A_FWD, 4))
            .setStyle(Notification.MediaStyle().setMediaSession(session().sessionToken).setShowActionsInCompactView(0, 1, 2))
            .build()
    }

    private fun notifyNow() {
        if (path == null) return
        val s = service
        if (playing && s != null) {
            foreNow(s)
            return
        }
        try { app.getSystemService(NotificationManager::class.java)?.notify(NID, notification()) } catch (e: Exception) {}
    }

    /** Playing: Journal's service is started (from the page, while Journal is in front) and put in front with the notification. */
    private fun start(ctx: Context) {
        val s = service
        if (s != null) {
            foreNow(s)
            return
        }
        val i = Intent(app, AuService::class.java)
        try {
            ctx.startService(i)
        } catch (e: Exception) {
            // Journal not in front (a headphone button, the lock screen): a foreground start, allowed for media controls
            if (Build.VERSION.SDK_INT >= 26) try { app.startForegroundService(i.putExtra(FG, true)) } catch (x: Exception) {}
        }
    }

    /** The service says it is in front, with the notification (while it plays; paused, the notification stays, swipeable). */
    fun foreNow(s: Service) {
        try {
            val n = notification()
            if (Build.VERSION.SDK_INT >= 29) s.startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
            else s.startForeground(NID, n)
            foreground = true
            if (!playing) back()
        } catch (e: Exception) {
            // not allowed to come to the front now: the sound goes on, the notification is posted plainly
            try { app.getSystemService(NotificationManager::class.java)?.notify(NID, notification()) } catch (x: Exception) {}
        }
    }

    /** Called by the service once it is running: in front if it plays. */
    fun fore(s: AuService) {
        init(s)
        if (path == null) {
            if (!playing) {
                stopFg(s, true)
                s.stopSelf()
            }
            return
        }
        if (playing) foreNow(s) else notifyNow()
    }

    // paused or ended: no longer in front (Android may end Journal later); the notification stays to start it again
    private fun back() {
        val s = service
        if (s != null && foreground) {
            stopFg(s, false)
            foreground = false
        }
        notifyNow()
    }

    private fun stopFg(s: Service, remove: Boolean) {
        try { s.stopForeground(if (remove) Service.STOP_FOREGROUND_REMOVE else Service.STOP_FOREGROUND_DETACH) } catch (e: Exception) {}
    }

    /** The notification's buttons. */
    fun act(ctx: Context, a: String) {
        init(ctx)
        when (a) {
            A_PLAY -> play(ctx)
            A_PAUSE -> pause(ctx)
            A_BACK -> skip(-SKIP.toLong())
            A_FWD -> skip(SKIP.toLong())
            A_CLOSE -> if (!playing) close(ctx)
        }
    }
}
