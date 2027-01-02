package com.abdulrahman.journal

import android.content.Context

/**
 * 1.25.0: the themes, picked in Settings › Theme (user, 2027-01-02: "How to put it in dark mode", then "Add other themes"). The page
 * draws itself in the theme (jtheme.js, jthemes.css); the app keeps the pick too, so its window, the bars, its own splash, the quick
 * opening's box and (Android 13+) Android's splash are in the same colours before the page is drawn: one colour, or the opening blinks.
 * 1.26.0 (user, 2027-01-02: "Add other themes, allow for changing of the darkness"): Mist, Sage, Night and Forest, and the darkness,
 * five steps (-2 lighter .. 2 darker, 0 the theme as it is), one for every theme. The colours at each step are the page's own
 * (tools/looks_patch.py writes them into Looks.kt, jlooks.css and the splash styles in res/values-v31/looks.xml).
 * After 1.26.0 (user, 2027-01-02: "Add other more paper like themes, with different fonta"): Book, Typewriter, Notebook, Newsprint;
 * [face] is the nearest of Android's own faces to the theme's writing font, for the quick opening's line before the page takes over.
 */
object Themes {
    private const val PREFS = "theme"
    /** [style]: the window's; [splash]: Android's splash at this darkness (Android 13+). */
    class T(val style: Int, val splash: Int, val bg: Int, val bar: Int, val ink: Int, val faint: Int, val muted: Int, val accent: Int, val line: Int, val light: Boolean, val face: String)

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun name(ctx: Context): String {
        val n = try { prefs(ctx).getString("name", null) } catch (e: Exception) { null }
        return if (n != null && n in Looks.ALL) n else "paper"
    }

    /** The darkness, -2 (lighter) .. 2 (darker). */
    fun dark(ctx: Context): Int = try { prefs(ctx).getInt("dark", 0).coerceIn(-2, 2) } catch (e: Exception) { 0 }

    /** What the page's picture for the quick opening was made in: shown only in the same. */
    fun key(ctx: Context): String = name(ctx) + if (dark(ctx) == 0) "" else "@" + dark(ctx)

    fun of(ctx: Context): T {
        val l = Looks.ALL.getValue(name(ctx)); val i = dark(ctx) + 2
        return T(l.style, l.splash[i], l.bg[i], l.bar[i], l.ink, l.faint, l.muted, l.accent, l.line[i], l.light, l.face)
    }

    /** Keeps a new pick: false if it is not a theme or already the one. */
    fun keep(ctx: Context, n: String): Boolean {
        if (n !in Looks.ALL || n == name(ctx)) return false
        prefs(ctx).edit().putString("name", n).commit()
        return true
    }

    /** Keeps a new darkness: false if it is out of range or already the one. */
    fun keepDark(ctx: Context, k: Int): Boolean {
        if (k !in -2..2 || k == dark(ctx)) return false
        prefs(ctx).edit().putInt("dark", k).commit()
        return true
    }
}
