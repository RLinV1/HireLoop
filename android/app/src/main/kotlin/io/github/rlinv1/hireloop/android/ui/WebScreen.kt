package io.github.rlinv1.hireloop.android.ui

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.webkit.ScriptHandler
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import io.github.rlinv1.hireloop.android.AppViewModel
import io.github.rlinv1.hireloop.core.PullToReload
import io.github.rlinv1.hireloop.core.WebAddress
import io.github.rlinv1.hireloop.core.WebSignIn
import org.json.JSONObject
import kotlin.math.roundToInt

/**
 * The Documents and Profile tabs: the HireLoop website, the same pages as in a
 * browser, in an in-app view, opened on the tab's own page (`path`). The view keeps to the website's own address;
 * any other link (an employer's application form, a sign-in with Google,
 * a Storage download) opens in the phone's browser. The website keeps its
 * own sign-in, in this view's cookies, apart from the app's session. When it asks for one and the app signed in
 * through the website, the app hands it a session of its own (`AppViewModel.signWebsiteIn`).
 *
 * One view per tab lives as long as the signed-in screen ([WebHolder]), so
 * moving to Swipe and back keeps the page where it was.
 */
class WebHolder(
    /** The page and history a recreated activity's view left ([keep]), to open in the new view once. */
    private var kept: KeptPage? = null,
) {
    var view: WebView? = null
    /** The website the view was last pointed at. */
    var loadedFor: String? = null
    var canGoBack by mutableStateOf(false)
    var progress by mutableIntStateOf(100)
    /** How far the page is pulled down to reload, 0 to 1. */
    var pull by mutableFloatStateOf(0f)
    /** Why the page didn't open, for the user. */
    var failed by mutableStateOf<String?>(null)
    /** The website's file picker waiting on the phone's. */
    var filePick: ValueCallback<Array<Uri>>? = null
    /** The file-saving script, for the website's origin of the moment. */
    var saveScript: ScriptHandler? = null
    /** Bumped when the view's renderer is gone, so the screen builds a new view in its place. */
    var renders by mutableIntStateOf(0)
    /**
     * The website whose pages the view's Back history holds. When the address
     * changes, the first page of the new site to load clears the old site's
     * history, so Back can't show the old site in the app (#697).
     */
    var historyOf: String? = null

    /**
     * The web view's renderer crashed or Android reclaimed it: the view is
     * dead and must go. A new one is made, and opens the tab's page again,
     * the next time the tab draws (now, if it is showing).
     */
    fun rendererGone(view: WebView) {
        if (view !== this.view) return
        filePick?.onReceiveValue(null)
        filePick = null
        // The script belongs to the dead view; the new view adds its own.
        saveScript = null
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
        this.view = null
        loadedFor = null
        historyOf = null
        canGoBack = false
        progress = 100
        pull = 0f
        renders++
    }

    /**
     * The view's pages, back and forward, for the next activity's view, when
     * Android recreates this one for a change the manifest doesn't list (a
     * new language, say). It stays in the view model's memory, never in the
     * activity's saved state, which Android may write to disk: a page's
     * history can hold a one-time sign-in link.
     */
    fun keep(): KeptPage? {
        val view = view ?: return null
        val web = loadedFor ?: return null
        val state = Bundle()
        return view.saveState(state)?.let { KeptPage(web, state) }
    }

    /**
     * Opens the kept pages in [view] in place of the tab's first page, once.
     * False (the caller opens the tab's page) when nothing was kept for [web],
     * or the page it would open isn't the website's or is its sign-in hand-off.
     */
    fun restore(view: WebView, web: String): Boolean {
        val page = kept ?: return false
        kept = null
        if (page.web != web) return false
        val url = view.restoreState(page.state)?.currentItem?.url ?: return false
        return WebAddress.sameSite(url, web) && !url.contains("/app-session")
    }
}

/** One tab's pages as [WebHolder.keep] left them, for the website at [web]. */
class KeptPage(val web: String, val state: Bundle)

@Composable
fun WebScreen(model: AppViewModel, holder: WebHolder, path: String = "/home") {
    val address by model.webAddress.collectAsStateWithLifecycle()
    val context = LocalContext.current
    // A web view takes the phone's font size only when it is made, as its text zoom. A new font
    // size no longer recreates the activity (configChanges, #695), so the views are told here.
    val zoom = (LocalConfiguration.current.fontScale * 100).roundToInt()
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        holder.filePick?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
        holder.filePick = null
    }

    val web = address
    if (web == null) {
        AddressForm(model, null, "Enter your HireLoop website's address to open it here.")
        return
    }
    holder.failed?.takeIf { holder.loadedFor == web }?.let { why ->
        LoadFailed(model, web, why) {
            holder.failed = null
            holder.loadedFor = null
        }
        return
    }

    BackHandler(enabled = holder.canGoBack) { holder.view?.goBack() }
    Box(Modifier.fillMaxSize()) {
        // A new key after the renderer is gone drops the dead view and makes a new one.
        key(holder.renders) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    val view = holder.view ?: newWebView(ctx).also {
                        holder.view = it
                        reloadOnPull(it, holder)
                    }
                    (view.parent as? ViewGroup)?.removeView(view)
                    view
                },
                update = { view ->
                    if (view.settings.textZoom != zoom) view.settings.textZoom = zoom
                    view.webViewClient = SiteClient(web, holder, context) {
                        model.signWebsiteIn(web, path) { url -> if (view === holder.view) view.loadUrl(url) }
                    }
                    view.webChromeClient = Chrome(holder) { intent ->
                        try {
                            picker.launch(intent)
                            true
                        } catch (_: ActivityNotFoundException) {
                            false
                        }
                    }
                    view.setDownloadListener { url, userAgent, disposition, mime, _ ->
                        download(context, web, url, userAgent, disposition, mime)
                    }
                    if (holder.loadedFor != web) {
                        holder.loadedFor = web
                        allowFiles(view, holder, web, context)
                        if (!holder.restore(view, web)) view.loadUrl("$web$path")
                    }
                },
            )
        }
        if (holder.progress < 100) {
            LinearProgressIndicator(
                progress = { holder.progress / 100f },
                modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter),
            )
        }
        PullHint(holder, Modifier.align(Alignment.TopCenter))
    }
}

@Composable
private fun PullHint(holder: WebHolder, modifier: Modifier) {
    if (holder.pull <= 0f) return
    Surface(
        modifier.padding(top = 12.dp),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.inverseSurface,
    ) {
        Text(
            if (holder.pull >= 1f) "Release to reload" else "Pull to reload",
            Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            style = MaterialTheme.typography.labelLarge,
        )
    }
}

/** The touches still go to the page: this only watches them. */
@SuppressLint("ClickableViewAccessibility")
private fun reloadOnPull(view: WebView, holder: WebHolder) {
    val density = view.resources.displayMetrics.density
    val pull = PullToReload(
        distance = 120 * density,
        slop = ViewConfiguration.get(view.context).scaledTouchSlop.toFloat(),
        holdMillis = ViewConfiguration.getLongPressTimeout().toLong(),
    )
    view.setOnTouchListener { _, event ->
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val touch = pull.down(event.x, event.y, event.eventTime)
                view.evaluateJavascript(PullToReload.mayPull(event.x, event.y)) { pull.answer(touch, it == "true") }
            }
            MotionEvent.ACTION_MOVE -> holder.pull = pull.move(event.x, event.y, event.eventTime)
            MotionEvent.ACTION_UP -> {
                holder.pull = 0f
                if (pull.up()) view.reload()
            }
            else -> {
                holder.pull = 0f
                pull.cancel()
            }
        }
        false
    }
}

@Composable
private fun LoadFailed(model: AppViewModel, web: String, why: String, onRetry: () -> Unit) {
    var changing by remember(web) { mutableStateOf(false) }
    if (changing) {
        AddressForm(model, web, "Enter your HireLoop website's address to open it here.", onRetry)
        return
    }
    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
    ) {
        Text("HireLoop website", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Text(why)
        Button(onClick = onRetry, modifier = Modifier.fillMaxWidth(), colors = brandButtonColors()) { Text("Try again") }
        OutlinedButton(onClick = { changing = true }, modifier = Modifier.fillMaxWidth()) { Text("Change address") }
    }
}

@Composable
private fun AddressForm(model: AppViewModel, current: String?, why: String, onRetry: (() -> Unit)? = null) {
    var typed by remember(current) { mutableStateOf(current.orEmpty()) }
    var error by remember { mutableStateOf<String?>(null) }
    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
    ) {
        Text("HireLoop website", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Text(why)
        OutlinedTextField(
            value = typed,
            onValueChange = { typed = it; error = null },
            label = { Text("Website address") },
            placeholder = { Text("http://192.168.1.20:3000") },
            singleLine = true,
            isError = error != null,
            supportingText = error?.let { { Text(it) } },
            modifier = Modifier.fillMaxWidth(),
        )
        Button(
            onClick = {
                error = model.setWebAddress(typed)
                if (error == null) onRetry?.invoke()
            },
            modifier = Modifier.fillMaxWidth(),
            colors = brandButtonColors(),
        ) { Text("Open") }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun newWebView(context: Context): WebView = WebView(context).apply {
    settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        allowFileAccess = false
        allowContentAccess = false
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        // A link that opens a new tab loads here, and leaves for the browser if it isn't the website.
        setSupportMultipleWindows(false)
        javaScriptCanOpenWindowsAutomatically = false
    }
    CookieManager.getInstance().setAcceptCookie(true)
    CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
    // The app's own page color shows until the website draws, so a dark phone doesn't flash white.
    setBackgroundColor(android.graphics.Color.TRANSPARENT)
}

private class SiteClient(
    val web: String,
    val holder: WebHolder,
    val context: Context,
    val onLogin: () -> Unit,
) : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url
        if (WebAddress.sameSite(url.toString(), web)) return false
        if (url.scheme in setOf("http", "https", "mailto", "tel")) openOutside(context, url)
        return true
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
        holder.failed = null
    }

    override fun onPageFinished(view: WebView, url: String?) {
        if (url == null || !WebAddress.sameSite(url, web) || holder.historyOf == web) return
        // clearHistory keeps the page showing and drops every entry before it, so it
        // runs once the new site's first page has loaded, not when its load starts.
        if (holder.historyOf != null) view.clearHistory()
        holder.historyOf = web
        holder.canGoBack = view.canGoBack()
    }

    override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
        holder.canGoBack = view.canGoBack()
        if (WebSignIn.isLogin(url, web)) onLogin()
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        if (request.isForMainFrame) {
            holder.failed = "Couldn't open $web (${error.description}). Check that the website is running and that your phone is on the same network, or change the address."
        }
    }

    /**
     * The renderer crashed, or Android ended it to free memory. Returning
     * false (the default) closes the whole app, so the dead view is dropped
     * and the tab makes a new one, as iOS reloads in the same case.
     */
    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        holder.rendererGone(view)
        return true
    }

    @SuppressLint("WebViewClientOnReceivedSslError")
    override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
        handler.cancel()
        holder.failed = "$web has a certificate this phone doesn't trust, so it wasn't opened."
    }
}

private class Chrome(val holder: WebHolder, val pick: (Intent) -> Boolean) : WebChromeClient() {
    override fun onProgressChanged(view: WebView, newProgress: Int) {
        holder.progress = newProgress
    }

    override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
        holder.filePick?.onReceiveValue(null)
        holder.filePick = callback
        if (!pick(params.createIntent())) {
            holder.filePick = null
            callback.onReceiveValue(null)
        }
        return true
    }
}

private fun openOutside(context: Context, uri: Uri) {
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "No app on this phone opens that link.", Toast.LENGTH_SHORT).show()
    }
}

/**
 * The website saves a file it made (a resume PDF, a cover letter) through a
 * `blob:` link with a file name, which a phone's downloads can't fetch.
 * On the website's own origin only, a script hands such a file to the app,
 * which saves it in Downloads.
 */
private const val SAVE_BLOBS = """
(() => {
  if (!window.HireLoopFiles || window.__hireloopFiles) return;
  window.__hireloopFiles = true;
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && this.href && this.href.startsWith('blob:')) {
      const name = this.download;
      fetch(this.href)
        .then((r) => r.blob())
        .then((b) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }))
        .then((d) => HireLoopFiles.postMessage(JSON.stringify({ name, type: d.slice(5, d.indexOf(';')), data: d.slice(d.indexOf(',') + 1) })))
        .catch(() => HireLoopFiles.postMessage(JSON.stringify({ error: true })));
      return;
    }
    return click.call(this);
  };
})();
"""

/**
 * The largest file the website can hand the app. The message arrives as base64
 * text, which the app holds a few times over while it decodes it (the string,
 * the JSON copy, the bytes), so a lower cap keeps a phone with a small heap from
 * running out of memory. The website's own uploads stop at 5 MB.
 */
private const val MAX_FILE_BYTES = 10 * 1024 * 1024

private fun allowFiles(view: WebView, holder: WebHolder, web: String, context: Context) {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
        !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
    ) {
        return
    }
    val rules = setOf(WebAddress.origin(web) ?: return)
    WebViewCompat.removeWebMessageListener(view, "HireLoopFiles")
    WebViewCompat.addWebMessageListener(view, "HireLoopFiles", rules) { _, message, _, isMainFrame, _ ->
        if (!isMainFrame) return@addWebMessageListener
        val text = message.data ?: return@addWebMessageListener
        if (text.length > MAX_FILE_BYTES * 4 / 3 + 1024) {
            toast(context, "That file is too big to save here.")
            return@addWebMessageListener
        }
        Thread { saveFile(context.applicationContext, text) }.start()
    }
    holder.saveScript?.remove()
    holder.saveScript = WebViewCompat.addDocumentStartJavaScript(view, SAVE_BLOBS, rules)
}

private fun saveFile(context: Context, text: String) {
    try {
        val msg = JSONObject(text)
        if (msg.optBoolean("error")) {
            toast(context, "Couldn't save that file. Try again.")
            return
        }
        val bytes = Base64.decode(msg.getString("data"), Base64.DEFAULT)
        val type = msg.optString("type").ifBlank { "application/octet-stream" }
        val name = safeName(msg.optString("name"))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, type)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            }
            val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IllegalStateException("no Downloads")
            context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            toast(context, "Saved $name to Downloads.")
        } else {
            val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: throw IllegalStateException("no storage")
            java.io.File(dir, name).writeBytes(bytes)
            toast(context, "Saved $name in HireLoop's own Downloads folder.")
        }
    } catch (_: OutOfMemoryError) {
        // A plain thread's uncaught error closes the app; a file too big for memory is a sentence.
        toast(context, "That file is too big to save here.")
    } catch (_: Throwable) {
        toast(context, "Couldn't save that file. Try again.")
    }
}

private fun safeName(name: String): String =
    name.replace(Regex("[^A-Za-z0-9._ ()-]"), "_").trim('.', ' ').take(120).ifBlank { "HireLoop file" }

/**
 * A plain link to a file on the website: the phone's downloads fetch it with the website's cookies.
 * Sign out removes the downloads still waiting, so the cookies don't outlive it
 * (`AppViewModel.removePendingDownloads`, #694).
 */
private fun download(context: Context, web: String, url: String, userAgent: String?, disposition: String?, mime: String?) {
    if (url.startsWith("blob:")) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            toast(context, "This phone's web view can't save that file. Update Android System WebView, or download it from a computer.")
        }
        return
    }
    if (!WebAddress.sameSite(url, web)) {
        openOutside(context, Uri.parse(url))
        return
    }
    val name = safeName(URLUtil.guessFileName(url, disposition, mime))
    try {
        val request = DownloadManager.Request(Uri.parse(url)).apply {
            CookieManager.getInstance().getCookie(url)?.let { addRequestHeader("Cookie", it) }
            userAgent?.let { addRequestHeader("User-Agent", it) }
            mime?.let { setMimeType(it) }
            setTitle(name)
            setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
            } else {
                setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, name)
            }
        }
        (context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(request)
        toast(context, "Downloading $name.")
    } catch (_: Exception) {
        toast(context, "Couldn't download that file.")
    }
}

private fun toast(context: Context, text: String) {
    Handler(Looper.getMainLooper()).post { Toast.makeText(context, text, Toast.LENGTH_LONG).show() }
}
