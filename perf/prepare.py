# Makes a checkout measurable, the same way for every version: the release build debuggable (so a made-up journal can be put
# into the app and the page reached over the WebView's debugging connection), and the opening's steps logged (logcat tag
# JournalPerf) where the version does not log them itself (1.15.0 and later do).
import sys, re, pathlib
d = pathlib.Path(sys.argv[1])
g = d / 'app/build.gradle.kts'; s = g.read_text()
if 'isDebuggable = true' not in s:
    s = s.replace('isMinifyEnabled = false', 'isMinifyEnabled = false\n            isDebuggable = true', 1)
# "before" is installed beside "after" under its own id, so the two can be opened in turns on the same emulator
if len(sys.argv) > 2 and sys.argv[2] == 'beside':
    s = s.replace('applicationId = "com.abdulrahman.journal"', 'applicationId = "com.abdulrahman.journal.before"', 1)
g.write_text(s)
m = d / 'app/src/main/java/com/abdulrahman/journal/MainActivity.kt'; k = m.read_text()
if 'fun perf(' not in k:
    log = 'android.util.Log.i("JournalPerf", "%s " + (android.os.SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis()))'
    def ins(after, what, k):
        i = k.find(after)
        if i < 0: print('not found:', after[:50]); return k
        j = i + len(after)
        return k[:j] + '\n        ' + (log % what) + k[j:]
    k = ins('super.onCreate(savedInstanceState)', 'create', k)
    k = ins('override fun onPageFinished(view: WebView, url: String?) {', 'page', k)
    k = ins('private fun reveal() {\n        if (!covered) return', 'shown', k)
    k = re.sub(r'@JavascriptInterface fun ready\(\) = runOnUiThread \{', lambda _: '@JavascriptInterface fun ready() = runOnUiThread { ' + (log % 'ready') + ';', k, count=1)
    k = re.sub(r'(private fun showKeyboard\(\) \{\n        web\.requestFocus\(\))', lambda mm: mm.group(1) + '\n        ' + (log % 'keyboard-asked'), k, count=1)
m.write_text(k)
print(d, 'ready to measure')
