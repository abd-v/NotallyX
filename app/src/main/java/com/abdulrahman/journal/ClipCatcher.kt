package com.abdulrahman.journal

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

/**
 * The copy catcher (turned on in Settings › Accessibility): it notices when something is copied in any app and has
 * [ClipRead] keep it, since Android lets an app read the clipboard only while it has the focus. It looks only at the
 * signs of a copy: a tap on a Copy button, Android's "Copied" note, an app's "Copied" toast, and which app is in
 * front (to say where a copy came from). It reads nothing else on the screen and keeps nothing itself.
 */
class ClipCatcher : AccessibilityService() {
    private val main = Handler(Looper.getMainLooper())
    private var front: String? = null // the app in front (where a copy is made)
    private var app: String? = null // the app of the copy about to be read
    private var waiting = false
    private var last = 0L

    private val system = setOf("android", "com.android.systemui", "com.android.intentresolver", "com.google.android.intentresolver")

    // a button that copies: "Copy", "Copy link", "Copy text", "نسخ" …
    private val copyButton = Regex("""^\s*(copy|copy (link|text|url|address|code|message|to clipboard|all|number|phone number|email)|نسخ.*)\s*$""", RegexOption.IGNORE_CASE)
    // Android's "Text copied" / "Copied to clipboard", an app's "Link copied" …
    private val copied = Regex("""copied|تم النسخ|تم نسخ""", RegexOption.IGNORE_CASE)

    override fun onServiceConnected() {
        super.onServiceConnected()
        front = null
    }

    private fun words(e: AccessibilityEvent): String {
        val sb = StringBuilder()
        for (t in e.text) if (t != null) sb.append(t).append(' ')
        e.contentDescription?.let { sb.append(it) }
        return sb.toString()
    }

    private fun keyboard(pkg: String): Boolean {
        val ime = Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD) ?: return false
        return ime.substringBefore('/') == pkg
    }

    override fun onAccessibilityEvent(e: AccessibilityEvent?) {
        e ?: return
        val pkg = e.packageName?.toString() ?: return
        if (pkg == packageName) return // in Journal, its own window keeps what is copied
        when (e.eventType) {
            AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
                if (pkg !in system && !keyboard(pkg)) front = pkg
                // Android 13+: its "copied" preview at the bottom of the screen
                if (pkg == "com.android.systemui") {
                    val cls = e.className?.toString() ?: ""
                    if (cls.contains("clipboard", true) || copied.containsMatchIn(words(e))) catchSoon(front)
                }
            }
            AccessibilityEvent.TYPE_VIEW_CLICKED -> {
                val w = words(e).trim()
                if (w.length <= 40 && copyButton.matches(w)) catchSoon(if (pkg in system || keyboard(pkg)) front else pkg)
            }
            AccessibilityEvent.TYPE_ANNOUNCEMENT -> {
                if (copied.containsMatchIn(words(e))) catchSoon(if (pkg in system) front else pkg)
            }
            AccessibilityEvent.TYPE_NOTIFICATION_STATE_CHANGED -> {
                val cls = e.className?.toString() ?: ""
                if (cls.contains("Toast") && copied.containsMatchIn(words(e))) catchSoon(if (pkg in system) front else pkg)
            }
        }
    }

    /** A copy was made: read it in a moment (once for the signs of one copy; never more than once a second). */
    private fun catchSoon(pkg: String?) {
        app = pkg
        if (waiting) return
        waiting = true
        val wait = maxOf(250L, last + 1000L - SystemClock.uptimeMillis())
        main.postDelayed(read, wait)
    }

    private val read = Runnable {
        waiting = false
        last = SystemClock.uptimeMillis()
        if (Clips.journalShown) return@Runnable // Journal is in front: it keeps the copy itself
        val name = Clips.appName(this, app)
        try {
            startActivity(
                Intent(this, ClipRead::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
                    .putExtra(ClipRead.APP, name),
            )
        } catch (x: Exception) {
            Vault(java.io.File(filesDir, "Journal")).log("catcher: $x")
        }
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        main.removeCallbacks(read)
        super.onDestroy()
    }
}
