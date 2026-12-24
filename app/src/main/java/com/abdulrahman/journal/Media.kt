package com.abdulrahman.journal

import android.content.ClipData
import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.sqrt

/**
 * Pictures, videos and voice notes in the journal (1.12.0, user: "add image pasting too. Where you can make image groups that
 * can be scrolled through horizontally, the one you land on is stored", "Add voice recording too", "Add adding videos too, with
 * the same grouping functionality").
 *
 * Each is a file in attachments, named as the PC names them (img-…, vid-…, voice-…), written in the journal as a line
 * `![](attachments/…)`; lines one after another make a group (jmedia.js draws them). This file brings files in from the
 * gallery, the clipboard and the keyboard, tells the page a video's first frame and length, and records voice notes.
 */
object Media {
    private val IMG = mapOf("jpeg" to "jpg", "jpg" to "jpg", "png" to "png", "gif" to "gif", "webp" to "webp", "bmp" to "bmp", "svg+xml" to "svg")
    private val VID = mapOf("mp4" to "mp4", "quicktime" to "mov", "x-matroska" to "mkv", "webm" to "webm", "3gpp" to "3gp", "x-m4v" to "m4v")
    private val VIDX = setOf("mp4", "m4v", "mov", "webm", "3gp", "mkv")
    private val AUDX = setOf("m4a", "aac", "mp3", "ogg", "opus", "wav", "amr")

    /** Videos and voice notes kept by Journal (named vid-… and voice-…): listed and synced like pictures. */
    val OWN = Regex("""^(vid|voice)-[^/]*\.(mp4|m4v|mov|webm|3gp|mkv|m4a|aac|mp3|ogg|opus|wav|amr)$""", RegexOption.IGNORE_CASE)

    private fun stamp(at: Long = System.currentTimeMillis()) = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date(at))

    private fun rand() = (1..4).map { "abcdefghijklmnopqrstuvwxyz0123456789"[(Math.random() * 36).toInt()] }.joinToString("")

    /** What a picked or copied file is: its MIME type (from the app that gave it, else its name). */
    fun typeOf(ctx: Context, uri: Uri, hint: String? = null): String? {
        val t = try { ctx.contentResolver.getType(uri) } catch (e: Exception) { null }
        if (t != null && (t.startsWith("image/") || t.startsWith("video/"))) return t
        if (hint != null && (hint.startsWith("image/") || hint.startsWith("video/"))) return hint
        val ext = nameOf(ctx, uri)?.substringAfterLast('.', "")?.lowercase() ?: return t
        return when {
            ext in IMG.values -> "image/" + (if (ext == "jpg") "jpeg" else ext)
            ext in VIDX -> "video/" + (if (ext == "mov") "quicktime" else ext)
            else -> t
        }
    }

    private fun nameOf(ctx: Context, uri: Uri): String? = try {
        ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getColumnIndex(OpenableColumns.DISPLAY_NAME).takeIf { it >= 0 }?.let { c.getString(it) } else null
        }
    } catch (e: Exception) {
        null
    } ?: uri.lastPathSegment?.substringAfterLast('/')

    /** How big a file is, when the app that gives it says (-1 if not). */
    fun sizeOf(ctx: Context, uri: Uri): Long = try {
        ctx.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getColumnIndex(OpenableColumns.SIZE).takeIf { it >= 0 && !c.isNull(it) }?.let { c.getLong(it) } else null
        } ?: -1L
    } catch (e: Exception) {
        -1L
    }

    /**
     * A picture or a video copied into attachments (a stream at a time: videos can be large); its place in the journal's folder
     * is returned (attachments/img-….jpg, attachments/vid-….mp4), or null if it is neither or could not be read.
     */
    fun bringIn(ctx: Context, vault: Vault, uri: Uri, hint: String? = null): String? {
        val type = typeOf(ctx, uri, hint) ?: return null
        val sub = type.substringAfter('/').lowercase()
        val now = System.currentTimeMillis()
        val name = when {
            type.startsWith("image/") -> "img-${now.toString(36)}-${rand()}.${IMG[sub] ?: "png"}"
            type.startsWith("video/") -> {
                val ext = nameOf(ctx, uri)?.substringAfterLast('.', "")?.lowercase()?.takeIf { it in VIDX } ?: VID[sub] ?: "mp4"
                "vid-${stamp(now)}-${rand()}.$ext"
            }
            else -> return null
        }
        val f = File(vault.dir, "attachments/$name")
        f.parentFile?.mkdirs()
        val tmp = File(f.parentFile, ".$name.tmp")
        try {
            val input = ctx.contentResolver.openInputStream(uri) ?: return null
            input.use { i -> FileOutputStream(tmp).use { o -> i.copyTo(o, 256 * 1024); o.fd.sync() } }
            if (tmp.length() == 0L || !tmp.renameTo(f)) {
                tmp.delete()
                return null
            }
        } catch (e: Exception) {
            tmp.delete()
            throw e
        }
        return "attachments/$name"
    }

    /** The pictures and videos on the clipboard (as the clipboard says), in order. */
    fun clipUris(clip: ClipData?): List<Pair<Uri, String?>> {
        if (clip == null) return emptyList()
        val d = clip.description
        val hint = (0 until d.mimeTypeCount).map { d.getMimeType(it) }.firstOrNull { it.startsWith("image/") || it.startsWith("video/") }
        return (0 until clip.itemCount).mapNotNull { i -> clip.getItemAt(i).uri?.let { it to hint } }
    }

    fun clipHas(clip: android.content.ClipDescription?): Boolean {
        if (clip == null) return false
        return (0 until clip.mimeTypeCount).any { clip.getMimeType(it).let { m -> m.startsWith("image/") || m.startsWith("video/") } }
    }

    /**
     * A video's first frame (kept in .thumbs, which is neither listed nor synced) and its length, for the page to show in its
     * group; a voice note's length. {th, ms, w, h, v} (th: the frame's place in the journal's folder; v: changes when it does).
     */
    fun info(vault: Vault, path: String): JSONObject {
        val f = vault.file(path)
        require(f.isFile) { "not found" }
        val ext = f.extension.lowercase()
        val o = JSONObject()
        val r = MediaMetadataRetriever()
        try {
            r.setDataSource(f.path)
            r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()?.let { o.put("ms", it) }
            if (ext in VIDX) {
                var w = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
                var h = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
                val rot = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
                if (rot == 90 || rot == 270) w = h.also { h = w }
                if (w > 0 && h > 0) o.put("w", w).put("h", h)
                val th = vault.file(".thumbs/${f.name}.jpg")
                if (!th.isFile || th.lastModified() < f.lastModified()) {
                    val bm = frame(r)
                    if (bm != null) {
                        th.parentFile?.mkdirs()
                        val tmp = File(th.parentFile, ".${th.name}.tmp")
                        FileOutputStream(tmp).use { bm.compress(Bitmap.CompressFormat.JPEG, 82, it) }
                        bm.recycle()
                        tmp.renameTo(th)
                    }
                }
                if (th.isFile) o.put("th", ".thumbs/${f.name}.jpg").put("v", th.lastModified())
            }
        } finally {
            try { r.release() } catch (e: Exception) { }
        }
        return o
    }

    /** The frame a tenth of a second in, at most 720 pixels on its long side (rotated as the video is shown). */
    private fun frame(r: MediaMetadataRetriever): Bitmap? {
        val at = 100_000L
        val bm = (if (Build.VERSION.SDK_INT >= 27) r.getScaledFrameAtTime(at, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 720, 720) else r.getFrameAtTime(at, MediaMetadataRetriever.OPTION_CLOSEST_SYNC))
            ?: r.frameAtTime ?: return null
        val big = maxOf(bm.width, bm.height)
        if (big <= 720) return bm
        val k = 720f / big
        val s = Bitmap.createScaledBitmap(bm, (bm.width * k).toInt().coerceAtLeast(1), (bm.height * k).toInt().coerceAtLeast(1), true)
        if (s !== bm) bm.recycle()
        return s
    }

    fun isAudio(name: String) = name.substringAfterLast('.', "").lowercase() in AUDX

    /**
     * A voice note being recorded: AAC in an .m4a, mono, 96 kbit/s (about 0.7 MB a minute), first as a hidden file in
     * attachments and named voice-YYYYMMDD-HHMMSS.m4a once kept (so a recording cut off never shows half made).
     */
    class Rec(private val ctx: Context, private val vault: Vault) {
        private var mr: MediaRecorder? = null
        private var tmp: File? = null
        private var name = ""
        private var t0 = 0L
        val on get() = mr != null

        @Suppress("DEPRECATION")
        fun start() {
            val now = System.currentTimeMillis()
            name = "voice-${stamp(now)}.m4a"
            var f = File(vault.dir, "attachments/$name")
            var n = 2
            while (f.exists()) { name = "voice-${stamp(now)}-$n.m4a"; f = File(vault.dir, "attachments/$name"); n++ }
            f.parentFile?.mkdirs()
            val t = File(f.parentFile, ".$name.rec")
            val m = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(ctx) else MediaRecorder()
            try {
                m.setAudioSource(MediaRecorder.AudioSource.MIC)
                m.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                m.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                m.setAudioChannels(1)
                m.setAudioSamplingRate(44100)
                m.setAudioEncodingBitRate(96_000)
                m.setOutputFile(t.path)
                m.prepare()
                m.start()
            } catch (e: Exception) {
                m.release()
                t.delete()
                throw e
            }
            mr = m
            tmp = t
            t0 = System.currentTimeMillis()
        }

        /** How loud it is now, 0 to 1 (for the page's level bar). */
        fun level(): Double = try { mr?.let { sqrt(it.maxAmplitude / 32767.0) } ?: 0.0 } catch (e: Exception) { 0.0 }

        /** Stopped: kept (its place and length) or thrown away (null). Too short to hold anything: thrown away too. */
        fun stop(keep: Boolean): Pair<String, Long>? {
            val m = mr ?: return null
            val t = tmp
            mr = null
            tmp = null
            val ms = System.currentTimeMillis() - t0
            var ok = true
            try { m.stop() } catch (e: RuntimeException) { ok = false } // stopped before anything was recorded
            m.release()
            if (t == null) return null
            if (!keep || !ok || t.length() == 0L) {
                t.delete()
                if (keep) throw IllegalStateException("it was too short")
                return null
            }
            val f = File(t.parentFile, name)
            if (!t.renameTo(f)) {
                t.delete()
                throw IllegalStateException("it could not be kept")
            }
            return "attachments/$name" to ms
        }
    }
}
