package com.abdulrahman.journal

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.Html
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

/**
 * The clipboard page's history: everything copied, newest first, kept in the journal's folder
 * (files/Journal/.clipboard/history.json; pictures in .clipboard/pics). Journal, the copy catcher ([ClipCatcher]) and
 * the quick reader ([ClipRead]) all add to it through [take]; the page reads it through MainActivity's bridge.
 *
 * Android lets an app read the clipboard only while one of its windows has the focus, so: copies made in Journal
 * are kept at once; the last copy made elsewhere is kept when Journal comes back to the front; and, with the copy
 * catcher turned on (Settings › Accessibility), each copy in any app is kept as it happens.
 */
object Clips {
    private const val MAX_TEXT = 200_000
    private const val MAX_PIC = 20L * 1024 * 1024
    private const val PREFS = "clips"
    private val io = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    /** Journal's own page is on screen (its window catches copies itself; the catcher leaves them to it). */
    @Volatile var journalShown = false

    /** Told when something new is kept (MainActivity: the page draws it). */
    @Volatile var onNew: (() -> Unit)? = null

    /** What Journal itself just put on the clipboard (a copy from the page): not kept again. */
    @Volatile private var self: String? = null

    private fun dir(ctx: Context) = File(ctx.filesDir, "Journal/.clipboard")
    private fun file(ctx: Context) = File(dir(ctx), "history.json")

    @Synchronized
    fun list(ctx: Context): JSONArray {
        val f = file(ctx)
        if (!f.isFile) return JSONArray()
        return try {
            JSONObject(f.readText()).optJSONArray("items") ?: JSONArray()
        } catch (e: Exception) {
            // never lose a history that could not be read: keep it aside, start a new one
            f.renameTo(File(f.parentFile, "history ${System.currentTimeMillis()}.broken.json"))
            JSONArray()
        }
    }

    @Synchronized
    private fun keep(ctx: Context, items: JSONArray) {
        val f = file(ctx)
        f.parentFile?.mkdirs()
        val data = JSONObject().put("v", 1).put("items", items).toString().toByteArray()
        val tmp = File(f.parentFile, ".history.json.tmp")
        FileOutputStream(tmp).use {
            it.write(data)
            it.fd.sync()
        }
        if (!tmp.renameTo(f)) {
            tmp.delete()
            f.writeBytes(data)
        }
    }

    /** A password manager's copy (marked sensitive) is never kept. */
    private fun sensitive(d: ClipDescription): Boolean {
        val x = d.extras ?: return false
        return x.getBoolean("android.content.extra.IS_SENSITIVE", false)
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /**
     * What is on the clipboard now, kept if it is new. Call only while a window of Journal's has the focus (else
     * Android answers nothing). The clip is read only when its time says it is new, so Android's "Journal pasted from
     * your clipboard" note shows once for each new copy, not each time Journal opens. [app]: where it was copied.
     */
    fun takeNow(ctx: Context, app: String?) {
        val cm = ctx.getSystemService(ClipboardManager::class.java) ?: return
        val d = try {
            cm.primaryClipDescription
        } catch (e: Exception) {
            null
        } ?: return
        val ts = if (Build.VERSION.SDK_INT >= 26) d.timestamp else 0L
        val p = prefs(ctx)
        val seen = p.getLong("seen", 0L)
        if (ts != 0L && ts <= seen) return
        if (ts != 0L) p.edit().putLong("seen", ts).apply()
        if (sensitive(d)) return
        val clip = try {
            cm.primaryClip
        } catch (e: Exception) {
            null
        } ?: return
        val at = if (ts != 0L) ts else System.currentTimeMillis()
        val app2 = if (app.isNullOrBlank()) null else app
        // the picture (if it is one) is read while Android still lets Journal read it, then kept on the side
        io.execute {
            try {
                if (take(ctx.applicationContext, clip, app2, at)) main.post { onNew?.invoke() }
            } catch (e: Exception) {
                Vault(File(ctx.filesDir, "Journal")).log("clipboard: $e")
            }
        }
    }

    private fun textOf(ctx: Context, clip: ClipData): String {
        val parts = ArrayList<String>()
        for (i in 0 until clip.itemCount) {
            val it = clip.getItemAt(i)
            val t = it.text?.toString()
                ?: it.htmlText?.let { h -> Html.fromHtml(h, Html.FROM_HTML_MODE_COMPACT).toString().trim() }
                ?: if (it.uri == null && it.intent == null) it.coerceToText(ctx)?.toString() else null
            if (!t.isNullOrEmpty()) parts.add(t)
        }
        return parts.joinToString("\n")
    }

    /** A copied picture, kept in .clipboard/pics; its place in the journal's folder is returned. */
    private fun picOf(ctx: Context, clip: ClipData, at: Long): String? {
        for (i in 0 until clip.itemCount) {
            val uri = clip.getItemAt(i).uri ?: continue
            val type = (try {
                ctx.contentResolver.getType(uri)
            } catch (e: Exception) {
                null
            }) ?: clip.description.let { d -> (0 until d.mimeTypeCount).map { d.getMimeType(it) }.firstOrNull { it.startsWith("image/") } }
            if (type == null || !type.startsWith("image/")) continue
            val ext = when (type.substringAfter('/').lowercase()) {
                "jpeg", "jpg" -> "jpg"
                "png" -> "png"
                "gif" -> "gif"
                "webp" -> "webp"
                "bmp" -> "bmp"
                else -> "png"
            }
            val name = "clip-$at.$ext"
            val f = File(dir(ctx), "pics/$name")
            f.parentFile?.mkdirs()
            try {
                ctx.contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(f).use { out ->
                        val buf = ByteArray(64 * 1024)
                        var n = 0L
                        while (true) {
                            val r = input.read(buf)
                            if (r < 0) break
                            n += r
                            if (n > MAX_PIC) throw IllegalStateException("too big")
                            out.write(buf, 0, r)
                        }
                    }
                } ?: continue
            } catch (e: Exception) {
                f.delete()
                continue
            }
            return ".clipboard/pics/$name"
        }
        return null
    }

    /** Keeps a copy at the top of the history; a copy of something already there moves it to the top. */
    @Synchronized
    fun take(ctx: Context, clip: ClipData, app: String?, at: Long): Boolean {
        var text = textOf(ctx, clip)
        val mine = self
        if (mine != null && text == mine) {
            self = null // Journal's own copy of something from the history: it stays where it is
            return false
        }
        var pic: String? = null
        if (text.isBlank()) {
            pic = picOf(ctx, clip, at) ?: return false
            text = ""
        }
        val cut = text.length > MAX_TEXT
        if (cut) text = text.substring(0, MAX_TEXT)
        val items = list(ctx)
        if (pic == null) {
            if (items.length() > 0 && items.getJSONObject(0).optString("text") == text) return false
            for (i in items.length() - 1 downTo 0) if (items.getJSONObject(i).optString("text") == text && !items.getJSONObject(i).has("pic")) items.remove(i)
        }
        val o = JSONObject().put("id", "c$at-${(Math.random() * 1e6).toInt()}").put("t", at).put("text", text)
        if (pic != null) o.put("pic", pic)
        if (app != null) o.put("app", app)
        if (cut) o.put("cut", true)
        val out = JSONArray().put(o)
        for (i in 0 until items.length()) out.put(items.get(i))
        keep(ctx, out)
        return true
    }

    /** One taken out (its picture goes a little later, so Undo can bring it back). Returns it, for Undo. */
    @Synchronized
    fun delete(ctx: Context, id: String): JSONObject? {
        val items = list(ctx)
        for (i in 0 until items.length()) {
            val o = items.getJSONObject(i)
            if (o.optString("id") == id) {
                items.remove(i)
                keep(ctx, items)
                val pic = o.optString("pic")
                if (pic.isNotEmpty()) main.postDelayed({ io.execute { dropPicIfUnused(ctx, pic) } }, 15_000)
                return o
            }
        }
        return null
    }

    @Synchronized
    private fun dropPicIfUnused(ctx: Context, pic: String) {
        val items = list(ctx)
        for (i in 0 until items.length()) if (items.getJSONObject(i).optString("pic") == pic) return
        File(ctx.filesDir, "Journal/$pic").delete()
    }

    /** Undo: one put back in its place (by its time). */
    @Synchronized
    fun restore(ctx: Context, o: JSONObject) {
        val items = list(ctx)
        val id = o.optString("id")
        for (i in 0 until items.length()) if (items.getJSONObject(i).optString("id") == id) return
        val t = o.optLong("t")
        val out = JSONArray()
        var put = false
        for (i in 0 until items.length()) {
            val x = items.getJSONObject(i)
            if (!put && x.optLong("t") <= t) {
                out.put(o)
                put = true
            }
            out.put(x)
        }
        if (!put) out.put(o)
        keep(ctx, out)
    }

    /** One copied again from the page (it stays where it is in the history). */
    fun copy(ctx: Context, id: String): Boolean {
        val items = list(ctx)
        for (i in 0 until items.length()) {
            val o = items.getJSONObject(i)
            if (o.optString("id") == id) {
                val text = o.optString("text")
                if (text.isEmpty()) return false
                self = text
                val cm = ctx.getSystemService(ClipboardManager::class.java) ?: return false
                cm.setPrimaryClip(ClipData.newPlainText("Journal", text))
                return true
            }
        }
        return false
    }

    /** The copy catcher is in this build of Journal (its service is in the manifest). */
    fun catcherBuilt(ctx: Context): Boolean = try {
        ctx.packageManager.getServiceInfo(ComponentName(ctx, ClipCatcher::class.java), 0)
        true
    } catch (e: Exception) {
        false
    }

    /** The copy catcher is turned on in Android's accessibility settings. */
    fun catcherOn(ctx: Context): Boolean {
        val on = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        val me = ComponentName(ctx, ClipCatcher::class.java)
        return on.split(':').any { s ->
            val c = ComponentName.unflattenFromString(s.trim())
            c != null && c.packageName == me.packageName && c.className == me.className
        }
    }

    /** An app's name, from its package. */
    fun appName(ctx: Context, pkg: String?): String? {
        if (pkg.isNullOrBlank()) return null
        return try {
            val pm = ctx.packageManager
            pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
        } catch (e: Exception) {
            null
        }
    }
}
