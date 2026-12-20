package com.abdulrahman.journal

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper

/**
 * The quick reader: an invisible window the copy catcher opens just after a copy. Android lets an app read the
 * clipboard only while one of its windows has the focus, so this one takes it for a moment, keeps the copy (see
 * [Clips.takeNow]) and closes, with no animation; the app below stays as it was.
 */
class ClipRead : Activity() {
    companion object {
        const val APP = "app"
    }

    private val main = Handler(Looper.getMainLooper())
    private var done = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        main.postDelayed({ close() }, 1500) // never stays, even if the focus never comes
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (!hasFocus || done) return
        try {
            Clips.takeNow(this, intent.getStringExtra(APP))
        } catch (e: Exception) {
        }
        close()
    }

    @Suppress("DEPRECATION")
    private fun close() {
        if (done && isFinishing) return
        done = true
        main.removeCallbacksAndMessages(null)
        finish()
        if (Build.VERSION.SDK_INT >= 34) overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE, 0, 0) else overridePendingTransition(0, 0)
    }
}
