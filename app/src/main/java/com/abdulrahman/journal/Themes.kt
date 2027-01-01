package com.abdulrahman.journal

import android.content.Context
import android.graphics.Color

/**
 * 1.25.0: the themes, picked in Settings › Theme (user, 2027-01-02: "How to put it in dark mode", then "Add other themes"). The page
 * draws itself in the theme (jtheme.js, jthemes.css); the app keeps the pick too, so its window, the bars, its own splash, the quick
 * opening's box and (Android 13+) Android's splash are in the same colours before the page is drawn: one colour, or the opening blinks.
 */
object Themes {
    private const val PREFS = "theme"
    class T(val style: Int, val bg: Int, val bar: Int, val ink: Int, val faint: Int, val muted: Int, val accent: Int, val line: Int, val light: Boolean)
    private val ALL = mapOf(
        "paper" to T(R.style.Theme_Journal, Color.rgb(0xfa, 0xf9, 0xf5), Color.rgb(0xf3, 0xf2, 0xed), Color.rgb(0x21, 0x20, 0x1c), Color.rgb(0x8f, 0x8e, 0x89),
            Color.rgb(0x5f, 0x5e, 0x59), Color.rgb(0x31, 0x50, 0xc9), Color.rgb(0xe4, 0xe2, 0xdc), true),
        "sepia" to T(R.style.Theme_Journal_Sepia, Color.rgb(0xf4, 0xec, 0xd8), Color.rgb(0xec, 0xe2, 0xcb), Color.rgb(0x3b, 0x2f, 0x20), Color.rgb(0x96, 0x86, 0x70),
            Color.rgb(0x6b, 0x5a, 0x44), Color.rgb(0xa8, 0x53, 0x2a), Color.rgb(0xe0, 0xd4, 0xbb), true),
        // Dark: 1.23.2's own (the grey of 1.21.0)
        "dark" to T(R.style.Theme_Journal_Dark, Color.rgb(0x1e, 0x1e, 0x1e), Color.rgb(0x26, 0x26, 0x26), Color.rgb(0xda, 0xda, 0xda), Color.rgb(0x66, 0x66, 0x66),
            Color.rgb(0xa3, 0xa3, 0xa3), Color.rgb(0xa8, 0x82, 0xff), Color.rgb(0x33, 0x33, 0x33), false),
        "black" to T(R.style.Theme_Journal_Black, Color.rgb(0, 0, 0), Color.rgb(0x0e, 0x0e, 0x0e), Color.rgb(0xda, 0xda, 0xda), Color.rgb(0x72, 0x72, 0x72),
            Color.rgb(0xa3, 0xa3, 0xa3), Color.rgb(0xa8, 0x82, 0xff), Color.rgb(0x26, 0x26, 0x26), false),
    )

    fun name(ctx: Context): String {
        val n = try { ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("name", null) } catch (e: Exception) { null }
        return if (n != null && n in ALL) n else "paper"
    }

    fun of(ctx: Context): T = ALL.getValue(name(ctx))

    /** Keeps a new pick: false if it is not a theme or already the one. */
    fun keep(ctx: Context, n: String): Boolean {
        if (n !in ALL || n == name(ctx)) return false
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("name", n).commit()
        return true
    }
}
