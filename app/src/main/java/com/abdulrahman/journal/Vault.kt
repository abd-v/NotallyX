package com.abdulrahman.journal

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * The phone's journal, kept inside the app (files/Journal), laid out as on the PC: Journal.md (the dated journal,
 * newest entry at the top), notes and folders of your own, canvases, pictures in attachments, fonts in .fonts,
 * things deleted in .trash. Every save is whole or not at all (a temporary file, then a rename); the journal's
 * first save of each day keeps a copy in .backups (the last 30 days are kept).
 */
class Vault(val dir: File) {
    val journal = File(dir, "Journal.md")
    private val canvas = File(dir, "Journal.canvas")
    private val shown = setOf("md", "canvas", "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp")
    private val fontExt = setOf("ttf", "otf", "woff", "woff2")

    init {
        dir.mkdirs()
    }

    private fun stamp(pattern: String) = SimpleDateFormat(pattern, Locale.US).format(Date())

    /** A path inside the vault, from the page's relative one ("Notes/Plan.md"): never outside it. */
    fun file(rel: String): File {
        val clean = rel.replace('\\', '/').trim('/')
        require(clean.isNotBlank()) { "bad path" }
        require(clean.split('/').none { it.isEmpty() || it == "." || it == ".." }) { "bad path" }
        val f = File(dir, clean)
        require(f.canonicalPath.startsWith(dir.canonicalPath + File.separator)) { "bad path" }
        return f
    }

    fun writeAtomic(f: File, data: ByteArray) {
        f.parentFile?.mkdirs()
        val tmp = File(f.parentFile, ".${f.name}.tmp")
        FileOutputStream(tmp).use {
            it.write(data)
            it.fd.sync()
        }
        if (!tmp.renameTo(f)) {
            tmp.delete()
            f.writeBytes(data)
        }
    }

    fun readJournal(): String = if (journal.isFile) journal.readText() else ""

    fun readCanvas(): String = if (canvas.isFile) canvas.readText() else ""

    @Synchronized
    fun saveJournal(text: String) {
        val backup = File(dir, ".backups/Journal ${stamp("yyyy-MM-dd")}.md")
        if (journal.isFile && !backup.isFile) {
            backup.parentFile?.mkdirs()
            journal.copyTo(backup)
            val all = backup.parentFile?.listFiles { f -> f.name.endsWith(".md") && f.name.length == "Journal 2026-01-01.md".length }
                ?.sortedBy { it.name } ?: emptyList()
            all.dropLast(30).forEach { it.delete() }
        }
        writeAtomic(journal, text.toByteArray())
    }

    @Synchronized
    fun saveCanvas(text: String) {
        if (canvas.isFile) canvas.copyTo(File(dir, "Journal.canvas.bak"), overwrite = true)
        writeAtomic(canvas, text.toByteArray())
    }

    /** Everything in the vault (folders, notes, canvases, pictures), and the fonts of your own. */
    fun list(): JSONObject {
        val files = JSONArray()
        fun walk(d: File, depth: Int) {
            if (depth > 12) return
            for (f in d.listFiles() ?: return) {
                if (f.name.startsWith(".")) continue // .trash, .backups, .fonts, the log: the vault's own
                val rel = f.relativeTo(dir).path.replace(File.separatorChar, '/')
                if (f.isDirectory) {
                    files.put(JSONObject().put("p", rel).put("d", true).put("m", f.lastModified()))
                    walk(f, depth + 1)
                } else if (f.extension.lowercase() in shown) {
                    files.put(JSONObject().put("p", rel).put("d", false).put("m", f.lastModified()).put("s", f.length()))
                }
            }
        }
        walk(dir, 0)
        val fonts = File(dir, ".fonts").listFiles()?.map { it.name }?.filter { it.substringAfterLast('.').lowercase() in fontExt }?.sorted()
            ?: emptyList()
        return JSONObject().put("files", files).put("fonts", JSONArray(fonts))
    }

    fun readText(path: String): String = file(path).readText()

    fun writeText(path: String, text: String) {
        val f = file(path)
        if (f.canonicalPath == journal.canonicalPath) saveJournal(text) else writeAtomic(f, text.toByteArray())
    }

    fun readBytes(path: String): ByteArray = file(path).readBytes()

    fun mkdir(path: String) {
        file(path).mkdirs()
    }

    /** A file or folder renamed or moved (never over another). */
    fun rename(from: String, to: String) {
        val a = file(from)
        val b = file(to)
        require(a.exists()) { "it is not there any more" }
        require(!b.exists() || a.canonicalPath == b.canonicalPath) { "there is one with that name already" }
        require(!b.canonicalPath.startsWith(a.canonicalPath + File.separator)) { "a folder cannot go inside itself" }
        b.parentFile?.mkdirs()
        if (!a.renameTo(b)) throw IOException("it could not be moved")
    }

    /** Deleted: moved into .trash (as Obsidian does), so it can come back. Its place there is returned. */
    fun trash(path: String): String {
        val a = file(path)
        val t = File(dir, ".trash")
        t.mkdirs()
        val dot = a.name.lastIndexOf('.')
        val stem = if (dot > 0 && a.isFile) a.name.substring(0, dot) else a.name
        val ext = if (dot > 0 && a.isFile) a.name.substring(dot) else ""
        var b = File(t, a.name)
        var n = 2
        while (b.exists()) {
            b = File(t, "$stem $n$ext")
            n++
        }
        if (!a.renameTo(b)) throw IOException("it could not be moved to the trash")
        return ".trash/${b.name}"
    }

    private fun safeName(name: String): String {
        val s = name.filter { it.isLetterOrDigit() || it in "-_. ()" }.trim()
        require(s.isNotEmpty() && !s.startsWith(".")) { "bad name" }
        return s
    }

    /** A picture: kept in attachments; the path to write in the text is returned. */
    fun attach(name: String, bytes: ByteArray): String {
        val n = safeName(name)
        val f = File(dir, "attachments/$n")
        if (!f.isFile) writeAtomic(f, bytes)
        return "attachments/$n"
    }

    /** A font of your own: kept in .fonts. */
    fun addFont(name: String, bytes: ByteArray): String {
        val n = safeName(name)
        require(n.substringAfterLast('.').lowercase() in fontExt) { "not a font file" }
        writeAtomic(File(dir, ".fonts/$n"), bytes)
        return n
    }

    fun log(msg: String) {
        try {
            File(dir, ".journal.log").appendText("${stamp("yyyy-MM-dd HH:mm")} $msg\n")
        } catch (e: Exception) {
        }
    }

    /** A copy of everything (what is in .trash left out), as a zip whose folder is Journal, as on the PC. */
    fun zipTo(out: OutputStream) {
        ZipOutputStream(BufferedOutputStream(out)).use { z ->
            dir.walkTopDown()
                .onEnter { it == dir || it.name != ".trash" }
                .filter { it.isFile && !it.name.endsWith(".tmp") }
                .forEach { f ->
                    z.putNextEntry(ZipEntry("Journal/" + f.relativeTo(dir).path.replace(File.separatorChar, '/')))
                    f.inputStream().use { it.copyTo(z) }
                    z.closeEntry()
                }
        }
    }

    /**
     * A copy brought in: a .zip (its files put in place, Journal/ or not), a Journal.md (it becomes the journal),
     * or another .md (a note). The journal as it was is kept in .backups first. Returns what was done, in words.
     */
    fun bringIn(name: String, input: InputStream): String {
        val now = stamp("yyyy-MM-dd HH.mm")
        fun keepJournal() {
            if (journal.isFile) journal.copyTo(File(dir, ".backups/Journal before bringing in $now.md"), overwrite = true)
        }
        val lower = name.lowercase()
        if (lower.endsWith(".zip")) {
            keepJournal()
            var n = 0
            ZipInputStream(BufferedInputStream(input)).use { z ->
                var e = z.nextEntry
                while (e != null) {
                    if (!e.isDirectory) {
                        var rel = e.name.replace('\\', '/').trimStart('/')
                        if (rel.startsWith("Journal/")) rel = rel.removePrefix("Journal/")
                        val f = try {
                            file(rel)
                        } catch (e: Exception) {
                            null
                        }
                        if (f != null && !rel.startsWith(".trash/") && !f.name.endsWith(".tmp")) {
                            writeAtomic(f, z.readBytes())
                            n++
                        }
                    }
                    e = z.nextEntry
                }
            }
            return "Brought in: $n file${if (n == 1) "" else "s"} (the journal before is kept in .backups)"
        }
        require(lower.endsWith(".md") || lower.endsWith(".txt")) { "Journal brings in a .zip, a Journal.md or a note (.md)" }
        val bytes = input.readBytes()
        if (Regex("""journal( ?\(\d+\))?\.(md|txt)""").matches(lower)) {
            keepJournal()
            writeAtomic(journal, bytes)
            return "The journal is brought in (the one before is kept in .backups)"
        }
        val base = safeName(name.substringBeforeLast('.'))
        var f = File(dir, "$base.md")
        var i = 2
        while (f.exists()) {
            f = File(dir, "$base $i.md")
            i++
        }
        writeAtomic(f, bytes)
        return "Brought in as a note: ${f.name}"
    }
}
