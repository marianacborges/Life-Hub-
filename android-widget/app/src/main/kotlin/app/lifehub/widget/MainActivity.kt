package app.lifehub.widget

import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.util.concurrent.Executors

/**
 * O Life Hub completo dentro do app: mostra o site (que se atualiza sozinho) com a sua conta.
 * Também guarda arquivos baixados (ingresso de vitória, backup), abre câmera e galeria para a
 * Foto do dia e avisa quando há uma versão nova do próprio app.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var banner: LinearLayout
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private val io = Executors.newSingleThreadExecutor()
    private var downloadId = -1L

    companion object {
        private const val PICK = 41
        const val VERSION_URL = "https://raw.githubusercontent.com/marianacborges/Life-Hub-/widget-apk/version.json"
        const val APK_URL = "https://github.com/marianacborges/Life-Hub-/raw/widget-apk/life-hub-widget.apk"

        /** Salva `data:` (base64) em Downloads. */
        fun saveDownload(c: Context, dataUrl: String, name: String): Boolean = runCatching {
            val comma = dataUrl.indexOf(',')
            val mime = dataUrl.substring(5, dataUrl.indexOf(';').takeIf { it in 0 until comma } ?: comma)
            val bytes = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT)
            val safe = name.replace(Regex("[^\\w.\\- ]"), "_").ifBlank { "life-hub" }
            if (Build.VERSION.SDK_INT >= 29) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safe)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                }
                val uri = c.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!
                c.contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
            } else {
                @Suppress("DEPRECATION")
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                File(dir, safe).writeBytes(bytes)
            }
            true
        }.getOrDefault(false)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Sem conta no app (ou no Life Hub de dentro): entrar primeiro.
        if (Repo.session(this) == null || !Repo.webReady(this)) {
            startActivity(Intent(this, ConfigActivity::class.java).putExtra(ConfigActivity.FOR_APP, true))
            finish(); return
        }

        web = WebView(this).apply {
            setBackgroundColor(getColor(R.color.bg_solid))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = true
            settings.userAgentString = settings.userAgentString + " LifeHubApp/" + versionName()
            addJavascriptInterface(Bridge(), "LifeHubApp")
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                    val u = req.url
                    // Páginas do Life Hub ficam aqui dentro; o resto abre no navegador.
                    if (u.toString().startsWith(SITE)) return false
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, u)) }
                    return true
                }

                override fun onPageFinished(view: WebView, url: String) {
                    view.evaluateJavascript(DOWNLOAD_HOOK, null)
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = cb
                    openChooser(params.isCaptureEnabled)
                    return true
                }
            }
        }

        banner = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(getColor(R.color.accent))
            setPadding(dp(14), dp(10), dp(8), dp(10))
            visibility = View.GONE
        }
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(banner, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        root.addView(web, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        setContentView(root)

        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else {
            val path = intent.getStringExtra("path") ?: "painel"
            val pending = Repo.takeWebSession(this)
            web.loadUrl(SITE + path + (pending?.let { hashFor(it) } ?: ""))
        }
        checkUpdate()
        // Avisos do planner: pedir a permissão de notificação (Android 13+) uma vez.
        runCatching { Notifier.ensureChannel(this) }
        if (Build.VERSION.SDK_INT >= 33 && Notifier.enabled(this) &&
            checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED &&
            !getSharedPreferences("lifehub", MODE_PRIVATE).getBoolean("asked_notify", false)
        ) {
            getSharedPreferences("lifehub", MODE_PRIVATE).edit().putBoolean("asked_notify", true).apply()
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 7)
        }
        Notifier.reschedule(this, Repo.data(this))
    }

    /** Já aberto e tocou num widget: vai para a página daquele widget. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val path = intent.getStringExtra("path") ?: return
        if (::web.isInitialized) web.loadUrl(SITE + path)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (::web.isInitialized) web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        // O que mudou pelo app aparece nos widgets.
        Repo.refresh(applicationContext)
    }

    @Deprecated("Android antigo")
    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()
    private fun versionCode(): Long = packageManager.getPackageInfo(packageName, 0).let { if (Build.VERSION.SDK_INT >= 28) it.longVersionCode else @Suppress("DEPRECATION") it.versionCode.toLong() }
    private fun versionName(): String = packageManager.getPackageInfo(packageName, 0).versionName ?: ""

    /* ------------------------------ câmera e galeria ------------------------------ */

    private fun openChooser(capture: Boolean) {
        val gallery = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
        cameraUri = runCatching {
            contentResolver.insert(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, "life-hub-${System.currentTimeMillis()}.jpg")
                    put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                },
            )
        }.getOrNull()
        val camera = cameraUri?.let { Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, it) }
        val intent = when {
            capture && camera != null -> camera
            camera != null -> Intent.createChooser(gallery, "Escolher foto").putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
            else -> gallery
        }
        runCatching { startActivityForResult(intent, PICK) }.onFailure {
            fileCallback?.onReceiveValue(null); fileCallback = null
        }
    }

    @Deprecated("API antiga, suficiente aqui")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != PICK) return
        val picked = data?.data
        val result = when {
            resultCode != RESULT_OK -> null
            picked != null -> arrayOf(picked)
            cameraUri != null -> arrayOf(cameraUri!!)
            else -> null
        }
        // Foto da câmera não usada: não deixar arquivo vazio na galeria.
        if (result == null || picked != null) cameraUri?.let { runCatching { contentResolver.delete(it, null, null) } }
        fileCallback?.onReceiveValue(result)
        fileCallback = null
    }

    /* ------------------------------ arquivos baixados ------------------------------ */

    inner class Bridge {
        @JavascriptInterface
        fun saveFile(dataUrl: String, name: String) {
            val ok = saveDownload(this@MainActivity, dataUrl, name)
            runOnUiThread {
                Toast.makeText(this@MainActivity, if (ok) "Salvo em Downloads: $name" else "Não deu para salvar o arquivo.", Toast.LENGTH_LONG).show()
            }
        }
    }

    /* ------------------------------ versão nova ------------------------------ */

    private fun checkUpdate() {
        val prefs = getSharedPreferences("lifehub", MODE_PRIVATE)
        io.execute {
            val info = runCatching {
                val c = URL(VERSION_URL + "?t=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
                c.connectTimeout = 10000; c.readTimeout = 10000
                JSONObject(c.inputStream.use { it.readBytes().decodeToString() }).also { c.disconnect() }
            }.getOrNull() ?: return@execute
            val newest = info.optLong("versionCode")
            if (newest <= versionCode() || prefs.getLong("update_dismissed", 0) == newest) return@execute
            runOnUiThread { showBanner(info.optString("versionName"), info.optString("notes"), newest) }
        }
    }

    private fun showBanner(name: String, notes: String, code: Long) {
        banner.removeAllViews()
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        texts.addView(TextView(this).apply {
            text = "Versão nova do app ($name)"; textSize = 15f; typeface = Typeface.DEFAULT_BOLD
            setTextColor(getColor(R.color.accent_dark))
        })
        if (notes.isNotBlank()) texts.addView(TextView(this).apply {
            text = notes; textSize = 13f; setTextColor(getColor(R.color.accent_dark)); maxLines = 2
        })
        banner.addView(texts, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        banner.addView(TextView(this).apply {
            text = "Atualizar"; textSize = 15f; typeface = Typeface.DEFAULT_BOLD
            setTextColor(getColor(R.color.text)); setBackgroundColor(getColor(R.color.accent_dark))
            setPadding(dp(14), dp(8), dp(14), dp(8))
            setOnClickListener { downloadUpdate() }
        })
        banner.addView(TextView(this).apply {
            text = "✕"; textSize = 18f; setTextColor(getColor(R.color.accent_dark))
            setPadding(dp(12), dp(6), dp(6), dp(6)); contentDescription = "Agora não"
            setOnClickListener {
                getSharedPreferences("lifehub", MODE_PRIVATE).edit().putLong("update_dismissed", code).apply()
                banner.visibility = View.GONE
            }
        })
        banner.visibility = View.VISIBLE
    }

    private val onDownloaded = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            if (i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -2) != downloadId) return
            val uri = (getSystemService(DOWNLOAD_SERVICE) as DownloadManager).getUriForDownloadedFile(downloadId)
            runCatching { unregisterReceiver(this) }
            if (uri == null) { openApkInBrowser(); return }
            // Abre a instalação; o Android pergunta se pode instalar (só na primeira vez).
            runCatching {
                startActivity(
                    Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            }.onFailure { openApkInBrowser() }
        }
    }

    private fun downloadUpdate() {
        banner.visibility = View.GONE
        Toast.makeText(this, "Baixando a versão nova…", Toast.LENGTH_SHORT).show()
        runCatching {
            val dm = getSystemService(DOWNLOAD_SERVICE) as DownloadManager
            val req = DownloadManager.Request(Uri.parse(APK_URL))
                .setTitle("Life Hub")
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "life-hub-${System.currentTimeMillis()}.apk")
            val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(onDownloaded, filter, RECEIVER_EXPORTED)
            else @Suppress("UnspecifiedRegisterReceiverFlag") registerReceiver(onDownloaded, filter)
            downloadId = dm.enqueue(req)
        }.onFailure { openApkInBrowser() }
    }

    private fun openApkInBrowser() = runOnUiThread {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(APK_URL))) }
    }

    override fun onDestroy() {
        runCatching { unregisterReceiver(onDownloaded) }
        super.onDestroy()
    }
}

/** A sessão vai no endereço (como um link de entrada); a página a guarda só neste aparelho. */
fun hashFor(s: app.lifehub.core.Cloud.Session): String {
    val expiresIn = (s.expiresAt - Instant.now().epochSecond).coerceAtLeast(60)
    return "#access_token=${Uri.encode(s.accessToken)}&refresh_token=${Uri.encode(s.refreshToken)}" +
        "&expires_in=$expiresIn&expires_at=${s.expiresAt}&token_type=bearer&type=magiclink"
}

/**
 * Downloads feitos pela página (ingresso de vitória, backup) usam links `blob:`, que o WebView
 * não salva sozinho: este trecho lê o arquivo e entrega ao app, que salva em Downloads.
 */
private const val DOWNLOAD_HOOK = """
(function(){
  if (window.__lhDownloads || !window.LifeHubApp) return; window.__lhDownloads = true;
  function save(a){
    var href = a.href, name = a.download || 'life-hub';
    if (!href || !(href.indexOf('blob:') === 0 || href.indexOf('data:') === 0)) return false;
    fetch(href).then(function(r){ return r.blob(); }).then(function(b){
      var fr = new FileReader(); fr.onload = function(){ LifeHubApp.saveFile(fr.result, name); }; fr.readAsDataURL(b);
    });
    return true;
  }
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function(){ if (this.hasAttribute('download') && save(this)) return; return click.call(this); };
  document.addEventListener('click', function(e){
    var a = e.target && e.target.closest && e.target.closest('a[download]');
    if (a && save(a)) e.preventDefault();
  }, true);
})();
"""
