package com.abdulrahman.journal

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.text.Editable
import android.text.InputType
import android.text.Selection
import android.text.Spannable
import android.text.Spanned
import android.text.TextWatcher
import android.text.style.BackgroundColorSpan
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The quick opening (1.18.0). User, 2026-12-27: "Is it possible to make it much quicker, much more? Like notally". Their
 * phone's Opening times showed the app itself up at 0.07 s and the web editor's code taking until 0.6–1.0 s, then the
 * keyboard. So the app opens with this: a native text box with the part of the journal where the page will put the
 * cursor (kept from the last time Journal left the screen, by jquick.js), its day and section, the cursor there and the
 * keyboard up, ready to type at once, the way NotallyX opens. The page starts behind it; once it is in place, the box's
 * text and cursor are handed to it ([MainActivity] quickSend / jQuick) and the page takes over.
 *
 * What is typed here is kept in the app's settings at each change (pending), so if Journal is left before the page took
 * over, it is handed over at the next opening. Only the page writes the journal.
 */
class Quick(private val act: Activity, private val snap: JSONObject, private val onChange: (Quick) -> Unit) {
    val mode: String = snap.optString("mode", "new")
    private val from = snap.optInt("from", -1)
    private val orig = snap.optString("orig", "")
    val edit: EditText
    val view: FrameLayout
    @Volatile var seq = 0
    // the last text and selection given to the page, and the box's as of its last change: kept under [lock], since the page
    // takes the box ([takeState]) on its own thread, without waiting for this one
    private val lock = Any()
    private var sentText: String? = null
    private var sentA = -1
    private var sentB = -1
    private var nowText = ""
    private var nowA = 0
    private var nowB = 0
    var lastChange = 0L
    var since = 0L // when the handover began
    var acks = 0 // the page's answers that it has the text
    var lastAt = -1 // where the page last said the text is
    @Volatile var pulled = false // the page took the text itself at its boot
    @Volatile var active = true
    private val prefs = act.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val look = snap.optJSONObject("look") ?: JSONObject()
    private val dp = act.resources.displayMetrics.density
    private val ink = col(look.optString("ink"), Color.rgb(0xda, 0xda, 0xda))
    private val faint = col(look.optString("faint"), Color.rgb(0x66, 0x66, 0x66))
    private val muted = col(look.optString("muted"), Color.rgb(0xa3, 0xa3, 0xa3))
    private val accent = col(look.optString("accent"), Color.rgb(0xa8, 0x82, 0xff))
    private val mine = ArrayList<Any>() // the spans this box put on its text (the keyboard's own are left alone)

    init {
        val bg = col(look.optString("bg"), Color.rgb(0x1e, 0x1e, 0x1e))
        val bar = col(look.optString("bar"), Color.rgb(0x26, 0x26, 0x26))
        val fs = look.optDouble("fs", 16.0).toFloat()
        view = FrameLayout(act)
        view.setBackgroundColor(bg)
        view.isClickable = true
        val column = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL }
        view.addView(column, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        // the top bar, as the page draws it (its buttons come with the page)
        val top = TextView(act).apply {
            text = "Journal"
            setTextColor(ink)
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, 15f)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(px(64f), 0, 0, 0)
            setBackgroundColor(bar)
        }
        column.addView(top, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, px(48f)))
        // the day's box: today's colour, its date on top
        val today = snap.optBoolean("today", true)
        val box = LinearLayout(act).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(px(14f), px(22f), px(14f), px(10f))
            background = GradientDrawable().apply {
                cornerRadius = 16 * dp
                setColor(mix(accent, 0.05f, Color.rgb(0x20, 0x20, 0x20)))
                setStroke(px(1f), if (today) mix(accent, 0.4f, bg) else mix(accent, 0.14f, Color.rgb(0x2a, 0x2a, 0x2a)))
            }
        }
        column.addView(box, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f).apply { setMargins(px(10f), px(12f), px(10f), px(8f)) })
        box.addView(TextView(act).apply {
            text = snap.optString("dayText", "Today").uppercase(Locale.getDefault())
            setTextColor(if (today) accent else muted)
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, 11f)
            letterSpacing = 0.12f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(px(8f), 0, 0, px(2f))
        })
        box.addView(TextView(act).apply {
            text = snap.optString("dateText", "")
            setTextColor(ink)
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, 24f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(px(8f), 0, 0, px(14f))
        })
        // the section it is in, drawn as the page draws it: a tinted block with its colour down the left
        val sec = snap.optJSONObject("sec")
        var holder: LinearLayout = box
        if (sec != null) {
            val sc = col(sec.optString("color"), accent)
            val block = LinearLayout(act).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(px(18f), px(12f), px(14f), px(6f))
                background = android.graphics.drawable.LayerDrawable(arrayOf(
                    GradientDrawable().apply { cornerRadius = 12 * dp; setColor(mix(sc, 0.09f, Color.rgb(0x1f, 0x1f, 0x1f))); setStroke(px(1f), mix(sc, 0.3f, bg)) },
                    GradientDrawable().apply { cornerRadius = 12 * dp; setColor(mix(sc, 0.75f, bg)) },
                )).apply { setLayerInset(1, 0, 0, 0, 0); setLayerWidth(1, px(3f)); setLayerGravity(1, Gravity.START or Gravity.FILL_VERTICAL) }
            }
            box.addView(block, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
            block.addView(TextView(act).apply {
                text = "●  " + sec.optString("name", "")
                setTextColor(sc)
                setTextSize(TypedValue.COMPLEX_UNIT_DIP, fs * 1.05f)
                typeface = Typeface.DEFAULT_BOLD
                setPadding(0, 0, 0, px(6f))
            })
            holder = block
        }
        // the writing itself
        edit = EditText(act).apply {
            background = null
            setPadding(if (sec == null) px(8f) else 0, 0, 0, px(24f))
            gravity = Gravity.TOP or Gravity.START
            setTextColor(ink)
            setHintTextColor(faint)
            hint = "Start writing…"
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, fs)
            val lh = look.optDouble("lh", fs * 1.6)
            if (Build.VERSION.SDK_INT >= 28) setLineHeight((lh * dp).toInt()) else setLineSpacing(0f, (lh / (fs * 1.17)).toFloat().coerceIn(1f, 2f))
            // as the page's editor asks the keyboard for, so it stays the same keyboard when the page takes over
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or InputType.TYPE_TEXT_FLAG_AUTO_CORRECT
            imeOptions = EditorInfo.IME_FLAG_NO_FULLSCREEN or EditorInfo.IME_FLAG_NO_EXTRACT_UI
            isVerticalScrollBarEnabled = false
            if (Build.VERSION.SDK_INT >= 29) {
                textCursorDrawable = GradientDrawable().apply { setColor(ink); setSize(px(2f), 0) }
                highlightColor = mix(accent, 0.33f, bg)
            }
        }
        holder.addView(edit, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        // what was typed in a quick opening that was left before the page took over, else the journal as it was
        val pend = pending(act)
        val text = if (pend != null) pend.optString("text", orig) else if (mode == "region") orig else ""
        edit.setText(text)
        val sel = pend?.optJSONArray("sel")
        val a = (sel?.optInt(0) ?: snap.optInt("cur", text.length)).coerceIn(0, text.length)
        val b = (sel?.optInt(1) ?: a).coerceIn(0, text.length)
        edit.setSelection(a, b)
        style(edit.text)
        noteNow()
        // the cursor moved without typing (a tap, the keyboard's cursor keys): noted too
        edit.text.setSpan(object : android.text.SpanWatcher {
            override fun onSpanAdded(t: Spannable, what: Any, s: Int, e: Int) { if (what === Selection.SELECTION_START || what === Selection.SELECTION_END) noteNow() }
            override fun onSpanRemoved(t: Spannable, what: Any, s: Int, e: Int) {}
            override fun onSpanChanged(t: Spannable, what: Any, os: Int, oe: Int, s: Int, e: Int) { if (what === Selection.SELECTION_START || what === Selection.SELECTION_END) noteNow() }
        }, 0, edit.text.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
        edit.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable) {
                lastChange = android.os.SystemClock.uptimeMillis()
                noteNow()
                style(s)
                keep()
                onChange(this@Quick)
            }
        })
    }

    /** The box as it is now, for [takeState] (on this, the UI thread). */
    private fun noteNow() { val t = edit.text.toString(); val a = edit.selectionStart; val b = edit.selectionEnd; synchronized(lock) { nowText = t; nowA = a; nowB = b } }

    private fun stateOf(t: String, a: Int, b: Int): String {
        seq++
        sentText = t; sentA = a; sentB = b
        val o = JSONObject(snap, arrayOf("mode", "from", "orig", "pre", "post", "given")).put("text", t).put("sel", JSONArray().put(maxOf(0, a)).put(maxOf(0, b))).put("seq", seq)
        if (!o.has("orig")) o.put("orig", "")
        return o.toString()
    }

    /** What the page is given (jQuick): where the box came from, and its text and selection now. */
    fun state(): String { noteNow(); synchronized(lock) { return stateOf(nowText, nowA, nowB) } }

    /** The same, taken by the page itself on its own thread: the box as of its last change (a later one is given after). */
    fun takeState(): String = synchronized(lock) { stateOf(nowText, nowA, nowB) }

    /** After the page took over: a key the keyboard still sent to this box before it moved to the page's cursor. */
    fun lateState(): String {
        val t = edit.text.toString(); val a = edit.selectionStart; val b = edit.selectionEnd
        synchronized(lock) {
            seq++
            val prev = sentText ?: orig
            sentText = t; sentA = a; sentB = b
            return JSONObject().put("late", true).put("prev", prev).put("text", t).put("seq", seq).toString()
        }
    }

    /** Typed into, or the cursor moved, since the page was last given the box. */
    fun changedSinceSent(): Boolean {
        val t = edit.text.toString(); val a = edit.selectionStart; val b = edit.selectionEnd
        synchronized(lock) { return sentText != t || sentA != a || sentB != b }
    }

    /** For the phone's log: what changed since the page was given the box (lengths and positions, no text). */
    fun changeInfo(): String {
        val t = edit.text.toString(); val a = edit.selectionStart; val b = edit.selectionEnd
        synchronized(lock) { return "len ${sentText?.length}->${t.length} same=${sentText == t} sel $sentA,$sentB->$a,$b" }
    }

    /** What was typed, kept at each change, until the page has it ([clearPending]). */
    private fun keep() {
        val o = JSONObject(snap.toString()).put("text", edit.text.toString())
            .put("sel", JSONArray().put(maxOf(0, edit.selectionStart)).put(maxOf(0, edit.selectionEnd)))
        prefs.edit().putString("pending", o.toString()).apply()
    }

    /** The page has the box's text (once it says where it put it, a later opening finds it there and adds nothing twice). */
    fun given(at: Int) {
        val raw = prefs.getString("pending", null) ?: return
        try {
            val o = JSONObject(raw)
            if (o.optString("text") != edit.text.toString() || o.has("given")) return
            o.put("given", at)
            prefs.edit().putString("pending", o.toString()).apply()
        } catch (e: Exception) { }
    }

    fun fadeOut(done: () -> Unit) {
        view.animate().alpha(0f).setDuration(160).withEndAction(done).start()
    }

    /** A light version of the page's look: bold, italics, highlights, #tags, links, pictures' lines quieter. */
    private fun style(s: Editable) {
        for (sp in mine) s.removeSpan(sp)
        mine.clear()
        val t = s.toString()
        fun put(span: Any, a: Int, b: Int) { if (b > a) { s.setSpan(span, a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE); mine.add(span) } }
        for (m in BOLD.findAll(t)) { put(StyleSpan(Typeface.BOLD), m.range.first + 2, m.range.last - 1); put(ForegroundColorSpan(faint), m.range.first, m.range.first + 2); put(ForegroundColorSpan(faint), m.range.last - 1, m.range.last + 1) }
        for (m in ITAL.findAll(t)) { val g = m.groups[1] ?: continue; put(StyleSpan(Typeface.ITALIC), g.range.first + 1, g.range.last) }
        for (m in HIGH.findAll(t)) put(BackgroundColorSpan(Color.argb(0x66, 0xff, 0xd0, 0x00)), m.range.first + 2, m.range.last - 1)
        for (m in TAG.findAll(t)) { val g = m.groups[1] ?: continue; put(ForegroundColorSpan(accent), g.range.first, g.range.last + 1) }
        for (m in LINK.findAll(t)) put(ForegroundColorSpan(accent), m.range.first, m.range.last + 1)
        for (m in PIC.findAll(t)) { put(ForegroundColorSpan(faint), m.range.first, m.range.last + 1); put(RelativeSizeSpan(0.85f), m.range.first, m.range.last + 1) }
    }

    private fun px(v: Float) = (v * dp + 0.5f).toInt()

    companion object {
        const val PREFS = "quick"
        private val BOLD = Regex("\\*\\*[^*\\n]+\\*\\*")
        private val ITAL = Regex("(?<![*\\w])([*_][^*_\\s][^*_\\n]*[*_])(?![*\\w])")
        private val HIGH = Regex("==[^=\\n]+==")
        private val TAG = Regex("(?:^|\\s)(#[\\p{L}\\p{N}_/-]+)", RegexOption.MULTILINE)
        private val LINK = Regex("\\[\\[[^\\]\\n]+\\]\\]|(?<!!)\\[[^\\]\\n]*\\]\\([^)\\s]+\\)")
        private val PIC = Regex("^\\s*!\\[[^\\n]*$", RegexOption.MULTILINE)

        private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

        /** What the page kept for the next opening (jquick.js quickSnap); an empty text forgets it. */
        fun keepSnap(ctx: Context, json: String) {
            val e = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            if (json.isBlank()) e.remove("snap") else e.putString("snap", json)
            e.apply()
        }

        fun pending(ctx: Context): JSONObject? = try {
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("pending", null)?.let { JSONObject(it) }
        } catch (e: Exception) { null }

        fun clearPending(ctx: Context) { ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove("pending").apply() }

        /** Forgets all (the journal replaced by one brought in). */
        fun forget(ctx: Context) { ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply() }

        /**
         * What this opening shows: what was typed in a quick opening left before the page took over; else the part kept
         * when Journal left the screen, if that was today; else, on a new day, today's empty page. Null: the usual opening
         * (nothing kept yet, or it can't be read).
         */
        fun plan(ctx: Context): JSONObject? {
            pending(ctx)?.let { return it }
            val raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("snap", null) ?: return null
            val s = try { JSONObject(raw) } catch (e: Exception) { return null }
            val day = today()
            if (s.optString("iso") == day) return s
            // left in the last 3 hours of another day (writing past midnight): the page opens where that was, as before
            if (System.currentTimeMillis() - s.optLong("at", 0L) < 3 * 3600_000L) return null
            // a new day: its page is begun at the top, as the page does (dayGo)
            val d = Date()
            return JSONObject().put("v", 1).put("iso", day).put("mode", "new").put("today", true)
                .put("dayText", "Today · " + SimpleDateFormat("EEEE", Locale.ENGLISH).format(d))
                .put("dateText", SimpleDateFormat("d MMMM yyyy", Locale.ENGLISH).format(d))
                .put("look", s.optJSONObject("look") ?: JSONObject())
        }

        private fun col(s: String?, dflt: Int): Int {
            if (s.isNullOrBlank()) return dflt
            return try {
                val t = s.trim()
                if (t.startsWith("#") && t.length == 4) Color.parseColor("#" + t[1] + t[1] + t[2] + t[2] + t[3] + t[3])
                else if (t.startsWith("#")) Color.parseColor(t)
                else Regex("rgba?\\(([\\d.]+)[ ,]+([\\d.]+)[ ,]+([\\d.]+)").find(t)?.let { m ->
                    Color.rgb(m.groupValues[1].toFloat().toInt(), m.groupValues[2].toFloat().toInt(), m.groupValues[3].toFloat().toInt())
                } ?: dflt
            } catch (e: Exception) { dflt }
        }

        /** CSS color-mix(in srgb, c p%, base). */
        private fun mix(c: Int, p: Float, base: Int): Int = Color.rgb(
            (Color.red(c) * p + Color.red(base) * (1 - p)).toInt(),
            (Color.green(c) * p + Color.green(base) * (1 - p)).toInt(),
            (Color.blue(c) * p + Color.blue(base) * (1 - p)).toInt())
    }
}
