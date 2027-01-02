package com.abdulrahman.journal

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException

/**
 * 1.9.0: the sync folder, a folder of your own that Syncthing (Syncthing-Fork) shares with the PC. You pick it once
 * (Android's folder picker); Journal may then read and write only that folder. The page keeps its own file there and
 * reads the PC's (sync code in jsync.js); pictures the other device still needs go in files/<id>/. Paths here are
 * relative to the folder ("Phone-k3x9q2.jsync", "files/k3x9q2/attachments/x.png").
 */
class Sync(private val ctx: Context, private val vault: Vault) {
    private val prefs = ctx.getSharedPreferences("sync", Context.MODE_PRIVATE)
    private val cr: ContentResolver get() = ctx.contentResolver
    // a path in the folder -> its document id, found once (1.17.0: sync's work is done on a thread of its own, while turning
    // sync off or picking a folder comes from the page's)
    private val ids: MutableMap<String, String> = java.util.Collections.synchronizedMap(HashMap())

    val tree: Uri? get() = prefs.getString("tree", null)?.let { Uri.parse(it) }

    /** This phone's own id, made once (the PC has its own); its file in the folder is Phone-<id>.jsync. */
    val id: String
        get() = prefs.getString("id", null) ?: run {
            val a = "abcdefghijkmnpqrstuvwxyz23456789"
            val r = java.security.SecureRandom()
            val s = (1..6).map { a[r.nextInt(a.length)] }.joinToString("")
            prefs.edit().putString("id", s).apply()
            s
        }

    /** The folder picked (Android's picker answers with it): kept, with the right to read and write it from now on. */
    fun use(uri: Uri) {
        try {
            cr.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
        } catch (e: SecurityException) {
        }
        val old = tree
        if (old != null && old != uri) release(old)
        prefs.edit().putString("tree", uri.toString()).apply()
        ids.clear()
        id
    }

    fun off() {
        tree?.let { release(it) }
        prefs.edit().remove("tree").apply()
        ids.clear()
    }

    private fun release(uri: Uri) {
        try {
            cr.releasePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
        } catch (e: Exception) {
        }
    }

    /** Where the folder is, in words (as the phone's Files app shows it). */
    private fun folderName(t: Uri): String {
        val d = try {
            DocumentsContract.getTreeDocumentId(t)
        } catch (e: Exception) {
            return t.toString()
        }
        val i = d.indexOf(':')
        return if (i > 0) (if (d.substring(0, i) == "primary") "Phone storage" else d.substring(0, i)) + "/" + d.substring(i + 1) else d
    }

    fun info(): JSONObject {
        val t = tree
        val o = JSONObject().put("on", t != null).put("id", id).put("label", "Phone").put("app", BuildConfigVersion.NAME)
        if (t == null) return o.put("folder", JSONObject.NULL).put("ok", false)
        o.put("folder", folderName(t))
        return try {
            rootId(t)
            o.put("ok", true)
        } catch (e: Exception) {
            o.put("ok", false).put("err", "Journal may no longer use it; pick it again (${e.message})")
        }
    }

    private fun rootId(t: Uri): String {
        val r = DocumentsContract.getTreeDocumentId(t)
        // asking for the folder's own row tells whether it is there and allowed
        cr.query(DocumentsContract.buildDocumentUriUsingTree(t, r), arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID), null, null, null)?.use { c ->
            if (!c.moveToFirst()) throw FileNotFoundException("the folder is not there")
        } ?: throw FileNotFoundException("the folder is not there")
        return r
    }

    private data class Row(val id: String, val name: String, val dir: Boolean, val size: Long, val m: Long)

    private fun children(t: Uri, parent: String): List<Row> {
        val out = ArrayList<Row>()
        val q = arrayOf(
            DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED,
        )
        cr.query(DocumentsContract.buildChildDocumentsUriUsingTree(t, parent), q, null, null, null)?.use { c ->
            while (c.moveToNext()) {
                val name = c.getString(1) ?: continue
                out.add(Row(c.getString(0), name, c.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR, if (c.isNull(3)) 0 else c.getLong(3), if (c.isNull(4)) 0 else c.getLong(4)))
            }
        }
        return out
    }

    private fun parts(rel: String): List<String> {
        val p = rel.replace('\\', '/').trim('/').split('/').filter { it.isNotEmpty() }
        require(p.none { it == "." || it == ".." }) { "bad path" }
        return p
    }

    /** The document id of a path in the folder (null if it is not there); with make, its folders are made on the way. */
    private fun find(rel: String, makeDirs: Boolean = false): String? {
        val t = tree ?: throw IOException("sync is off")
        val p = parts(rel)
        var cur = rootId(t)
        var path = ""
        for ((i, name) in p.withIndex()) {
            path = if (path.isEmpty()) name else "$path/$name"
            val known = ids[path]
            if (known != null) {
                cur = known
                continue
            }
            val hit = children(t, cur).firstOrNull { it.name == name }
            cur = when {
                hit != null -> hit.id
                makeDirs && i < p.size - 1 -> DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(t, cur), DocumentsContract.Document.MIME_TYPE_DIR, name)
                    ?.let { DocumentsContract.getDocumentId(it) } ?: throw IOException("the folder $name could not be made")
                else -> return null
            }
            ids[path] = cur
        }
        return cur
    }

    private fun docUri(id: String): Uri = DocumentsContract.buildDocumentUriUsingTree(tree ?: throw IOException("sync is off"), id)

    /** What is in a folder of it (one level). Syncthing's own and temporary files are left out. */
    fun ls(dir: String): JSONArray {
        val t = tree ?: throw IOException("sync is off")
        val id = if (parts(dir).isEmpty()) rootId(t) else find(dir) ?: return JSONArray()
        val out = JSONArray()
        for (r in children(t, id)) {
            if (r.name.startsWith(".") || r.name.startsWith("~syncthing~") || r.name.contains(".sync-conflict-")) continue
            out.put(JSONObject().put("n", r.name).put("d", r.dir).put("s", r.size).put("m", r.m))
        }
        return out
    }

    fun read(name: String): String? {
        val id = find(name) ?: return null
        return cr.openInputStream(docUri(id))?.use { String(it.readBytes(), Charsets.UTF_8) }
    }

    /** A file of the folder written (made if new; else written over, "wt"). */
    private fun writeTo(name: String, write: (java.io.OutputStream) -> Unit) {
        val p = parts(name)
        require(p.isNotEmpty()) { "bad path" }
        var id = find(name, makeDirs = true)
        if (id == null) {
            val parent = if (p.size == 1) rootId(tree!!) else find(p.dropLast(1).joinToString("/"), makeDirs = true)!!
            val made = DocumentsContract.createDocument(cr, docUri(parent), "application/octet-stream", p.last()) ?: throw IOException("${p.last()} could not be made")
            id = DocumentsContract.getDocumentId(made)
            // a provider that renamed it (it was there after all) is not used: the one there is written instead
            val got = children(tree!!, parent).firstOrNull { it.id == id }?.name
            if (got != null && got != p.last()) {
                DocumentsContract.deleteDocument(cr, made)
                ids.clear()
                id = find(name) ?: throw IOException("${p.last()} could not be made")
            }
            ids[p.joinToString("/")] = id!!
        }
        val out = cr.openOutputStream(docUri(id!!), "wt") ?: throw IOException("$name could not be written")
        out.use(write)
    }

    fun write(name: String, text: String) = writeTo(name) { it.write(text.toByteArray(Charsets.UTF_8)) }

    /** A picture from the journal put in the folder, for the PC to take. */
    fun put(path: String, name: String) {
        val f = vault.file(path)
        if (!f.isFile) throw FileNotFoundException(path)
        writeTo(name) { out -> f.inputStream().use { it.copyTo(out, 1 shl 16) } }
    }

    /** A picture the PC put in the folder, taken into the journal (whole or not at all). */
    fun take(name: String, path: String) {
        val id = find(name) ?: throw FileNotFoundException(name)
        val f = vault.file(path)
        f.parentFile?.mkdirs()
        val tmp = File(f.parentFile, ".${f.name}.tmp")
        try {
            cr.openInputStream(docUri(id))?.use { input -> tmp.outputStream().use { input.copyTo(it, 1 shl 16); it.fd.sync() } } ?: throw IOException("$name could not be read")
            if (!tmp.renameTo(f)) {
                f.delete()
                if (!tmp.renameTo(f)) throw IOException("$path could not be kept")
            }
        } finally {
            tmp.delete()
        }
    }

    /** Taken out of the folder (a picture every device now has), and its folders once empty. */
    fun del(name: String) {
        val t = tree ?: throw IOException("sync is off")
        val p = parts(name)
        val id = find(name) ?: return
        DocumentsContract.deleteDocument(cr, docUri(id))
        ids.keys.removeAll { it == p.joinToString("/") || it.startsWith(p.joinToString("/") + "/") }
        for (k in p.size - 1 downTo 1) {
            val dir = p.take(k).joinToString("/")
            val did = find(dir) ?: break
            if (children(t, did).isNotEmpty()) break
            DocumentsContract.deleteDocument(cr, docUri(did))
            ids.remove(dir)
        }
    }

    /** A failed call may have met a document that went (Syncthing moved it): the next one looks again. */
    fun forget() = ids.clear()
}

/** The app's version, for the sync file (as in app/build.gradle.kts). */
object BuildConfigVersion {
    const val NAME = "1.26.0"
}
