package com.abdulrahman.journal

import android.app.Activity
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.widget.FrameLayout
import android.widget.MediaController
import android.widget.VideoView
import java.io.File

/**
 * A video in the journal, played full screen by the phone (1.12.0: tapping a video in a group). Its controls show on a tap;
 * Back closes it. It plays from the journal's own folder; the transcript or voice note playing in the background pauses.
 */
class Player : Activity() {
    private lateinit var video: VideoView
    private var at = 0

    companion object {
        const val PATH = "path"
        const val TITLE = "title"
    }

    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val rel = intent.getStringExtra(PATH)
        val f = try { Vault(File(filesDir, "Journal")).file(rel ?: "") } catch (e: Exception) { null }
        if (f == null || !f.isFile) { finish(); return }
        title = intent.getStringExtra(TITLE)?.ifBlank { null } ?: f.name

        val root = FrameLayout(this)
        root.setBackgroundColor(Color.BLACK)
        video = VideoView(this)
        root.addView(video, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        setContentView(root)
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        }

        try { Au.pause(this) } catch (e: Exception) { }
        val mc = MediaController(this)
        mc.setAnchorView(video)
        video.setMediaController(mc)
        video.setOnPreparedListener { mp ->
            mp.isLooping = false
            if (at > 0) video.seekTo(at)
            video.start()
            mc.show(2500)
        }
        video.setOnCompletionListener { mc.show(0) }
        video.setOnErrorListener { _, _, _ ->
            android.widget.Toast.makeText(this, "This video can’t be played on this phone", android.widget.Toast.LENGTH_LONG).show()
            finish()
            true
        }
        at = savedInstanceState?.getInt("at") ?: 0
        video.setVideoURI(Uri.fromFile(f))
        root.setOnClickListener { if (mc.isShowing) mc.hide() else mc.show(3000) }
    }

    override fun onPause() {
        if (::video.isInitialized) {
            at = video.currentPosition
            video.pause()
        }
        super.onPause()
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        if (::video.isInitialized) out.putInt("at", at)
    }

    override fun onDestroy() {
        if (::video.isInitialized) video.stopPlayback()
        super.onDestroy()
    }
}
