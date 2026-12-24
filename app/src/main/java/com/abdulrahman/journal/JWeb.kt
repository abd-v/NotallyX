package com.abdulrahman.journal

import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputConnectionWrapper
import android.view.inputmethod.InputContentInfo
import android.webkit.WebView

/**
 * The page's WebView, also taking pictures, GIFs and videos from the keyboard (1.12.0: "add image pasting too"). The keyboard
 * offers its picture insert (Gboard's GIFs and stickers, Samsung's, a screenshot from the keyboard's clipboard) when the text
 * box says it takes them; what comes is handed to [onContent], which brings it into the journal.
 */
class JWeb(ctx: Context) : WebView(ctx) {
    /** A picture or video from the keyboard: its uri, its type, and a call to make once it has been read. */
    var onContent: ((Uri, String, () -> Unit) -> Unit)? = null

    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
        val ic = super.onCreateInputConnection(outAttrs) ?: return null
        if (Build.VERSION.SDK_INT < 25 || onContent == null) return ic
        val have = outAttrs.contentMimeTypes?.toList() ?: emptyList()
        outAttrs.contentMimeTypes = (have + listOf("image/*", "video/*")).distinct().toTypedArray()
        return Content(ic)
    }

    private inner class Content(target: InputConnection) : InputConnectionWrapper(target, false) {
        override fun commitContent(info: InputContentInfo, flags: Int, opts: Bundle?): Boolean {
            if (Build.VERSION.SDK_INT < 25) return false
            val d = info.description
            val type = (0 until d.mimeTypeCount).map { d.getMimeType(it) }.firstOrNull { it.startsWith("image/") || it.startsWith("video/") }
            val take = onContent
            if (type == null || take == null) return super.commitContent(info, flags, opts)
            if ((flags and InputConnection.INPUT_CONTENT_GRANT_READ_URI_PERMISSION) != 0) {
                try { info.requestPermission() } catch (e: Exception) { return false }
            }
            take(info.contentUri, type) { try { info.releasePermission() } catch (e: Exception) { } }
            return true
        }
    }
}
