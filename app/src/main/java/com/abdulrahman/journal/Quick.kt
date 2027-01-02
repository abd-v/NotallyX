package com.abdulrahman.journal

import android.app.Activity
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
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
import android.widget.ImageView
import android.widget.ScrollView
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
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
    // 1.19.0, user: "The opening of the mobile journal is still wrong, it opens with empty sections then the pop, fix the
    // start." The box drawn here had only the part you go on in (one section, or an empty block), so the rest of the day,
    // the other sections and the bars came in around it when the page took over. Now, if the page kept a picture of itself
    // as it will open (taken in a pause in typing, [keepPic]) and this opening's part was kept with it, the box is that
    // picture, and only the line you go on in is live: a text box over it, see-through until typed in ([showText]).
    // 1.22.1: read on a thread of its own ([onPic] says when it is in), so the first frame does not wait for it
    private var pic: Bitmap? = null
    private val picSize: IntArray? = picOf(act, snap)
    private val picAt: JSONObject? = if (picSize != null) snap.optJSONObject("pic") else null
    var onPic: ((Boolean) -> Unit)? = null
    private var shown = picSize == null // the box's own text drawn (over the picture: only once typed in)
    val withPic: Boolean get() = picAt != null
    private var cyFix = 0f // the page's cursor line middle in the picture, less where this box's falls (a fraction of a px)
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
    private val th = Themes.of(act)   // 1.25.0: the theme's colours, when the page gave none
    private val ink = col(look.optString("ink"), th.ink)
    private val faint = col(look.optString("faint"), th.faint)
    private val muted = col(look.optString("muted"), th.muted)
    private val accent = col(look.optString("accent"), th.accent)
    private val mine = ArrayList<Any>() // the spans this box put on its text (the keyboard's own are left alone)

    // 1.18.1: the page's bars and where it draws across the width (CSS px, the same as this box's dp; jquick.js look()), so
    // the box's lines wrap where the page's will, and the page puts its cursor where the box had it (no jump at the switch)
    private val tabsH = look.optDouble("tabsH", 48.0).toFloat()
    private val kbH = look.optDouble("kbH", 54.0).toFloat()
    private val geo = look.optJSONObject("g") ?: JSONObject()
    private fun pair(k: String, l: Float, r: Float): FloatArray {
        val a = geo.optJSONArray(k) ?: return floatArrayOf(l, r)
        val x = a.optDouble(0, Double.NaN).toFloat(); val y = a.optDouble(1, Double.NaN).toFloat()
        return if (a.length() == 2 && x.isFinite() && y.isFinite() && x >= 0 && y >= 0) floatArrayOf(x, y) else floatArrayOf(l, r)
    }
    private val dt = pair("dt", 30f, 30f) // a day's writing
    private val bx = pair("bx", dt[0] - 20, dt[1] - 20) // its box
    private val st = pair("st", dt[0] + 14, dt[1] + 10) // a section's writing
    private val sx = pair("sx", dt[0] - 8, dt[1] - 2) // its block
    private val scroll: ScrollView
    private var low: View? = null // the plain bar at the bottom of a box drawn by the app
    private val column: LinearLayout
    private val lhPx: Float
    @Volatile private var nowCy = -1f // the cursor line's middle, CSS px from the top (for the page: [stateOf])
    private var placed = false
    val topBar: ImageView
    val bottomBar: ImageView

    init {
        val bg = col(look.optString("bg"), th.bg)
        val bar = col(look.optString("bar"), th.bar)
        val line = col(look.optString("line"), th.line)
        val fs = look.optDouble("fs", 16.0).toFloat()
        val W = ViewGroup.LayoutParams.MATCH_PARENT
        val WR = ViewGroup.LayoutParams.WRAP_CONTENT
        view = FrameLayout(act)
        view.setBackgroundColor(bg)
        view.isClickable = true
        if (picSize != null) {
            val im = ImageView(act).apply { scaleType = ImageView.ScaleType.FIT_XY }
            view.addView(im, FrameLayout.LayoutParams(picSize[0], picSize[1], Gravity.TOP or Gravity.START))
            Thread({
                val bm = picRead(act, picSize)
                act.runOnUiThread { pic = bm; if (bm != null) im.setImageBitmap(bm); if (shown) backColour(); onPic?.invoke(bm != null) }
            }, "quick-pic").start()
        }
        // the writing, between the page's two bars; it scrolls as the page does (the day's header goes up with the text)
        scroll = object : ScrollView(act) {
            // shorter (the keyboard came up): a ScrollView would bring the top of the whole text box into view; here the
            // cursor only stays in view
            override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) { if (oh > 0 && h != oh) post { keepCursorIn() } }
        }
        scroll.isVerticalScrollBarEnabled = false
        scroll.overScrollMode = View.OVER_SCROLL_NEVER
        if (picSize == null) view.addView(scroll, FrameLayout.LayoutParams(W, W).apply { topMargin = px(tabsH); bottomMargin = px(kbH) })
        column = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(column, ViewGroup.LayoutParams(W, WR))
        // the day's box, as the page draws it (17 px under its bar, the day and date above the writing)
        val today = snap.optBoolean("today", true)
        val box = LinearLayout(act).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, px(16f), 0, px(18f))
            background = GradientDrawable().apply {
                cornerRadius = 16 * dp
                setColor(mix(accent, 0.05f, bg))
                setStroke(px(1f), if (today) mix(accent, 0.4f, bg) else mix(accent, 0.14f, bg))
            }
        }
        column.addView(box, LinearLayout.LayoutParams(W, WR).apply { setMargins(px(bx[0]), px(17f), px(bx[1]), 0) })
        val inDay = LinearLayout.LayoutParams(W, WR).apply { setMargins(px(dt[0] - bx[0]), 0, px(dt[1] - bx[1]), 0) }
        box.addView(TextView(act).apply {
            text = snap.optString("dayText", "Today").uppercase(Locale.getDefault())
            setTextColor(if (today) accent else faint)
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, 11f)
            letterSpacing = 0.12f
            typeface = Typeface.DEFAULT_BOLD
            includeFontPadding = false
            gravity = Gravity.CENTER_VERTICAL
            maxLines = 1
        }, LinearLayout.LayoutParams(inDay).apply { height = px(11f); bottomMargin = px(4f) })
        box.addView(TextView(act).apply {
            text = snap.optString("dateText", "")
            setTextColor(ink)
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, 19f)
            typeface = Typeface.DEFAULT_BOLD
            includeFontPadding = false
            gravity = Gravity.CENTER_VERTICAL
            maxLines = 1
        }, LinearLayout.LayoutParams(inDay).apply { height = px(22.8f); bottomMargin = px(12f) })
        // the section it is in, drawn as the page draws it: a tinted block with its colour down the left, its name with a dot
        val sec = snap.optJSONObject("sec")
        var holder: LinearLayout = box
        var editAt = inDay
        if (sec != null) {
            val sc = col(sec.optString("color"), accent)
            val block = LinearLayout(act).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(px(st[0] - sx[0]), 0, px(st[1] - sx[1]), px(12f))
                background = android.graphics.drawable.LayerDrawable(arrayOf(
                    GradientDrawable().apply { cornerRadius = 12 * dp; setColor(mix(sc, 0.12f, bg)); setStroke(px(1f), mix(sc, 0.3f, bg)) },
                    GradientDrawable().apply { cornerRadius = 12 * dp; setColor(mix(sc, 0.75f, bg)) },
                )).apply { setLayerInset(1, 0, 0, 0, 0); setLayerWidth(1, px(3f)); setLayerGravity(1, Gravity.START or Gravity.FILL_VERTICAL) }
            }
            box.addView(block, LinearLayout.LayoutParams(W, WR).apply { setMargins(px(sx[0] - bx[0]), px(8.2f), px(sx[1] - bx[1]), 0) })
            block.addView(TextView(act).apply {
                text = sec.optString("name", "")
                setTextColor(sc)
                setTextSize(TypedValue.COMPLEX_UNIT_DIP, fs * 1.08f)
                typeface = Typeface.DEFAULT_BOLD
                includeFontPadding = false
                gravity = Gravity.CENTER_VERTICAL
                maxLines = 1
                compoundDrawablePadding = px(7f)
                setCompoundDrawablesRelativeWithIntrinsicBounds(GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(sc); setSize(px(12f), px(12f)) }, null, null, null)
            }, LinearLayout.LayoutParams(W, px(fs * 1.08f * 1.35f)).apply { topMargin = px(9.8f); bottomMargin = px(4f) })
            holder = block
            editAt = LinearLayout.LayoutParams(W, WR)
        }
        // the writing itself: its lines as the page's (the same size, line height and width, wrapped the way a browser does)
        val lh = look.optDouble("lh", fs * 1.5).toFloat()
        lhPx = lh * dp
        edit = EditText(act).apply {
            background = null
            gravity = Gravity.TOP or Gravity.START
            setTextColor(ink)
            setHintTextColor(faint)
            hint = "Start writing…"
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, fs)
            includeFontPadding = false
            if (Build.VERSION.SDK_INT >= 28) { setLineHeight(Math.round(lh * dp)); isFallbackLineSpacing = false }
            else setLineSpacing(0f, (lh / (fs * 1.17f)).coerceIn(1f, 2f))
            breakStrategy = android.text.Layout.BREAK_STRATEGY_SIMPLE
            hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE
            // the page's lines have their extra height half above the letters, half below (CSS); here it all goes below
            val fm = paint.fontMetrics
            setPadding(0, Math.round(((lh * dp) - (fm.descent - fm.ascent)) / 2f).coerceAtLeast(0), 0, 0)
            // as the page's editor asks the keyboard for, so it stays the same keyboard when the page takes over
            // 1.20.0: the same kind of field as the page's writing (no capitals at a sentence's start, no auto correction, as the
            // page's editor asks of the keyboard), so the keyboard does not change (capitals to small letters) when the page takes over
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
            imeOptions = EditorInfo.IME_FLAG_NO_FULLSCREEN or EditorInfo.IME_FLAG_NO_EXTRACT_UI
            isVerticalScrollBarEnabled = false
            if (Build.VERSION.SDK_INT >= 29) {
                textCursorDrawable = GradientDrawable().apply { setColor(ink); setSize(px(2f), 0) }
                highlightColor = mix(accent, 0.33f, bg)
            }
        }
        if (picAt == null) holder.addView(edit, editAt)
        else {
            // over the picture, just where the page draws the line (CSS px from the page's top-left, the same as dp here)
            edit.setTextColor(Color.TRANSPARENT)
            edit.hint = null
            view.addView(edit, FrameLayout.LayoutParams(Math.round(picAt.optDouble("w", 300.0).toFloat() * dp), WR, Gravity.TOP or Gravity.START))
            edit.translationX = picAt.optDouble("x", 0.0).toFloat() * dp
            edit.translationY = picAt.optDouble("y", 0.0).toFloat() * dp
        }
        // room under the writing, so its last line can go up to where the page would show it
        column.addView(View(act), LinearLayout.LayoutParams(W, act.resources.displayMetrics.heightPixels))
        // the page's bars: as they looked the last time the page took over (pictures of them, [keepBar]); until those are
        // read, or if there are none, plain ones of the same size and colour
        val topPlain = FrameLayout(act).apply { setBackgroundColor(bar) }
        topPlain.addView(View(act).apply { setBackgroundColor(line) }, FrameLayout.LayoutParams(W, px(1f), Gravity.BOTTOM))
        topPlain.addView(TextView(act).apply {
            text = "Journal"
            setTextColor(ink)
            setTextSize(TypedValue.COMPLEX_UNIT_DIP, 14f)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(px(33f), 0, px(14f), 0)
            background = GradientDrawable().apply { val r = 8 * dp; cornerRadii = floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f); setColor(bg) }
        }, FrameLayout.LayoutParams(WR, px(38f), Gravity.BOTTOM or Gravity.START).apply { leftMargin = px(56f) })
        topBar = ImageView(act).apply { scaleType = ImageView.ScaleType.FIT_XY }
        bottomBar = ImageView(act).apply { scaleType = ImageView.ScaleType.FIT_XY }
        if (picSize == null) {
            view.addView(topPlain, FrameLayout.LayoutParams(W, px(tabsH), Gravity.TOP))
            // (1.26.0: the page's bottom bar has no ground of its own any more, only its icons over the page: the page's ground here)
            view.addView(View(act).apply { setBackgroundColor(bg); low = this }, FrameLayout.LayoutParams(W, px(kbH), Gravity.BOTTOM))
            view.addView(topBar, FrameLayout.LayoutParams(W, px(tabsH), Gravity.TOP))
            view.addView(bottomBar, FrameLayout.LayoutParams(W, px(kbH), Gravity.BOTTOM))
            // a tap on the bars does nothing until the page has them (the pictures are only pictures)
            topBar.isClickable = true
            bottomBar.isClickable = true
            bars(act) { t, b -> if (active) { if (t != null) topBar.setImageBitmap(t); if (b != null) bottomBar.setImageBitmap(b) } }
        }
        // what was typed in a quick opening that was left before the page took over, else the journal as it was
        val pend = pending(act)
        val text = if (pend != null) pend.optString("text", orig) else if (mode == "region") orig else ""
        edit.setText(text)
        val sel = pend?.optJSONArray("sel")
        val a = (sel?.optInt(0) ?: snap.optInt("cur", text.length)).coerceIn(0, text.length)
        val b = (sel?.optInt(1) ?: a).coerceIn(0, text.length)
        edit.setSelection(a, b)
        if (shown) style(edit.text) else if (text != orig) showText()
        noteNow()
        // the cursor where the page will put it when it opens (a quarter down), set before the box is first drawn
        view.viewTreeObserver.addOnPreDrawListener(object : android.view.ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                if (placed) { view.viewTreeObserver.removeOnPreDrawListener(this); return true }
                if (edit.layout == null || view.height == 0) return true
                placed = true
                place()
                view.viewTreeObserver.removeOnPreDrawListener(this)
                return true
            }
        })
        scroll.setOnScrollChangeListener { _, _, _, _, _ -> noteCy() }
        view.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> noteCy() }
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
                if (!shown) showText()
                style(s)
                keep()
                onChange(this@Quick)
            }
        })
    }

    /** The box as it is now, for [takeState] (on this, the UI thread). */
    private fun noteNow() { val t = edit.text.toString(); val a = edit.selectionStart; val b = edit.selectionEnd; synchronized(lock) { nowText = t; nowA = a; nowB = b }; noteCy() }

    /** The middle of the cursor's line, in px from the top of the scrolled writing (null before the box is laid out). */
    private fun cursorMid(): Float? {
        val l = edit.layout ?: return null
        val line = l.getLineForOffset(maxOf(0, edit.selectionEnd))
        val fm = edit.paint.fontMetrics
        val inner = edit.totalPaddingTop + l.getLineBaseline(line) + (fm.ascent + fm.descent) / 2f
        if (picAt != null) return edit.top + edit.translationY + inner // (over the picture: from the page's top)
        var y = 0f
        var v: View = edit
        while (v !== column) { y += v.top; v = (v.parent as? View) ?: return null }
        return y + inner
    }

    /** Where the cursor's line is now, for the page to put its own there (CSS px from the top of the box, as the page's). */
    private fun noteCy() {
        // 1.20.0: over the picture, until something is typed, the page's own place for its cursor (where the picture shows
        // it), whatever this box's layout says: the page is put there when it takes over, so it lands just as the picture
        if (picAt != null && !shown) { nowCy = picAt.optDouble("cy", 0.0).toFloat(); return }
        val m = cursorMid() ?: return
        nowCy = if (picAt != null) m / dp + cyFix else (px(tabsH) + m - scroll.scrollY) / dp
    }

    /** Typed into over the picture: the line is drawn by this box from now on, on the colour the picture has there. */
    private fun showText() {
        if (shown) return
        shown = true
        edit.setTextColor(ink)
        backColour()
        style(edit.text)
    }

    /** The line typed in, on the colour the picture has there. */
    private fun backColour() {
        var c = col(look.optString("bg"), th.bg)
        val bm = pic
        if (bm != null && !bm.isRecycled) try {
            val x = Math.round(edit.translationX - 3 * dp).coerceIn(0, bm.width - 1)
            val y = Math.round(edit.translationY + lhPx / 2f).coerceIn(0, bm.height - 1)
            c = bm.getPixel(x, y) or (0xff shl 24)
        } catch (e: Exception) { }
        edit.setBackgroundColor(c)
    }

    /** 1.22.1: the keyboard covers [px] of the bottom (the window is no longer made shorter for it): a box drawn by the app ends above it. */
    fun room(px: Int) {
        if (picSize != null) return
        for ((v, m) in listOf<Pair<View?, Int>>(scroll to px(kbH), low to 0, bottomBar to 0)) {
            val lp = v?.layoutParams as? FrameLayout.LayoutParams ?: continue
            if (lp.bottomMargin != m + px) { lp.bottomMargin = m + px; v.layoutParams = lp }
        }
    }

    /** The box placed as the page places its cursor when it opens: a quarter of the way down the page with the keyboard up
     * (jquick.js, jQuick), the keyboard's height as it was the last time ([keepIme]). */
    private fun place() {
        val m = cursorMid() ?: return
        // over the picture nothing moves: the page puts its cursor where the picture has it
        if (picAt != null) {
            cyFix = picAt.optDouble("cy", 0.0).toFloat() - m / dp
            if (Math.abs(cyFix) > lhPx / dp / 2f) cyFix = 0f
            noteCy()
            return
        }
        val h = view.height
        val ime = prefs.getInt("ime", 0)
        val inner = if (ime in 1 until h) h - ime else (h * 0.6f).toInt()
        val target = Math.round(inner / dp * 0.26f) * dp + lhPx / 2f
        scroll.scrollTo(0, maxOf(0, Math.round(m - target)))
        noteCy()
    }

    /** The box shorter (the keyboard up): if the cursor went out of sight under it, the writing goes up just enough. */
    private fun keepCursorIn() {
        if (picAt != null) return
        val m = cursorMid() ?: return
        val y = m - scroll.scrollY
        if (y + lhPx > scroll.height) scroll.scrollBy(0, Math.round(y + lhPx - scroll.height))
        else if (y < lhPx / 2f) scroll.scrollBy(0, Math.round(y - lhPx))
        noteCy()
    }

    private fun stateOf(t: String, a: Int, b: Int): String {
        seq++
        sentText = t; sentA = a; sentB = b
        val o = JSONObject(snap, arrayOf("mode", "from", "orig", "pre", "post", "given")).put("text", t).put("sel", JSONArray().put(maxOf(0, a)).put(maxOf(0, b))).put("seq", seq)
        val cy = nowCy
        if (cy > 0f) o.put("cy", Math.round(cy * 10) / 10.0)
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

        /** 1.18.1: how much shorter the keyboard makes the page (px), for placing the next box's cursor before it is up. */
        fun keepIme(ctx: Context, px: Int) {
            val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            if (px > 0 && p.getInt("ime", 0) != px) p.edit().putInt("ime", px).apply()
        }

        /** 1.18.1: a picture of one of the page's bars ("top", "bottom"), as it looked when the page took over, shown by the
         * next box in its place (in the app's own files, out of the journal's folder and of Android's backup). */
        fun keepBar(ctx: Context, name: String, bm: Bitmap, screenW: Int) {
            try {
                val d = File(ctx.filesDir, "quick"); d.mkdirs()
                val tmp = File(d, "$name.png.tmp")
                tmp.outputStream().use { bm.compress(Bitmap.CompressFormat.PNG, 100, it) }
                if (!tmp.renameTo(File(d, "$name.png"))) tmp.delete()
                ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt("barsW", screenW).putString("barsK", Themes.key(ctx)).apply()
            } catch (e: Exception) { }
        }

        /**
         * 1.19.0: a picture of the page as it is now (MainActivity picTake), with the page's id for it, for the next opening.
         * The id kept with it goes first, so a picture is never taken for another one's id.
         */
        /** 1.20.0: no box drawn by the app (only the page's picture, or what was typed in a box that never got to the page). */
        private const val NO_DRAWN = true

        fun keepPic(ctx: Context, bm: Bitmap, id: Long, screenW: Int): Boolean = try {
            val d = File(ctx.filesDir, "quick"); d.mkdirs()
            val tmp = File(d, "pic.png.tmp")
            tmp.outputStream().use { bm.compress(Bitmap.CompressFormat.PNG, 100, it) }
            val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            p.edit().remove("pic").commit()
            if (tmp.renameTo(File(d, "pic.png"))) {
                p.edit().putString("pic", JSONObject().put("id", id).put("sw", screenW).put("pw", bm.width).put("ph", bm.height).put("app", BuildConfigVersion.NAME).put("theme", Themes.key(ctx)).toString()).commit()
                true
            } else { tmp.delete(); false }
        } catch (e: Throwable) { false } finally { bm.recycle() }

        /** 1.20.0: whether the page's picture kept with this part can be shown (the same id, screen width and app version). */
        private fun picReady(ctx: Context, s: JSONObject): Boolean {
            val p = s.optJSONObject("pic") ?: return false
            return try {
                val m = JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("pic", null) ?: return false)
                val sw = ctx.resources.displayMetrics.widthPixels
                m.optLong("id", -1L) == p.optLong("id", -2L) && m.optInt("sw") == sw && m.optInt("pw") == sw && m.optString("app") == BuildConfigVersion.NAME &&
                    m.optString("theme", "paper") == Themes.key(ctx) && File(File(ctx.filesDir, "quick"), "pic.png").isFile
            } catch (e: Throwable) { false }
        }

        /** 1.19.0: the page's picture for this opening, if it is the one its part was kept with, at this screen's width: its size. */
        private fun picOf(act: Activity, s: JSONObject): IntArray? {
            val p = s.optJSONObject("pic") ?: return null
            return try {
                val m = JSONObject(act.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("pic", null) ?: return null)
                val sw = act.resources.displayMetrics.widthPixels
                if (m.optLong("id", -1L) != p.optLong("id", -2L) || m.optInt("sw") != sw || m.optInt("pw") != sw || m.optString("app") != BuildConfigVersion.NAME || m.optString("theme", "paper") != Themes.key(act)) return null
                val f = File(File(act.filesDir, "quick"), "pic.png")
                if (f.isFile && m.optInt("ph") > 0) intArrayOf(m.optInt("pw"), m.optInt("ph")) else null
            } catch (e: Throwable) { null }
        }

        private fun picRead(ctx: Context, size: IntArray): Bitmap? = try {
            val bm = BitmapFactory.decodeFile(File(File(ctx.filesDir, "quick"), "pic.png").path)
            if (bm != null && (bm.width != size[0] || bm.height != size[1])) { bm.recycle(); null } else bm
        } catch (e: Throwable) { null }

        /** The bars' pictures, read on a thread of their own (the box is drawn without waiting for them). */
        private fun bars(act: Activity, done: (Bitmap?, Bitmap?) -> Unit) {
            val w = act.resources.displayMetrics.widthPixels
            val q = act.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            // (1.26.0: only pictures made in this theme at this darkness)
            if (q.getInt("barsW", 0) != w || q.getString("barsK", null) != Themes.key(act)) return
            val d = File(act.filesDir, "quick")
            Thread {
                fun read(n: String): Bitmap? = try { val f = File(d, "$n.png"); if (f.exists()) BitmapFactory.decodeFile(f.path) else null } catch (e: Throwable) { null }
                val t = read("top"); val b: Bitmap? = null   // (1.26.0: the bottom bar is only icons over the writing: no picture of it)
                if (t != null || b != null) act.runOnUiThread { done(t, b) }
            }.start()
        }

        /** Forgets all (the journal replaced by one brought in). */
        fun forget(ctx: Context) {
            val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val ime = p.getInt("ime", 0); val bw = p.getInt("barsW", 0)
            val e = p.edit().clear()
            if (ime > 0) e.putInt("ime", ime)
            if (bw > 0) e.putInt("barsW", bw)
            e.apply()
        }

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
            // 1.20.0 (user, 2026-12-30: "Opening is still weird and buggy"): the quick opening only with the page's own picture,
            // which is the page exactly as it opens. Without one (the page changed after it, a new day) the app opens as before
            // 1.18.0: the splash until the journal is in place with the keyboard up, then one fade into it; the box drawn by the
            // app (only like the page, so things came in around it when the page took over) is no longer shown
            if (!NO_DRAWN) { if (s.optString("iso") == day) return s } else return if (s.optString("iso") == day && picReady(ctx, s)) s else null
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
