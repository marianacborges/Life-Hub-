package app.lifehub.widget

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast

/**
 * Caixa de entrada por cima da tela inicial. Mostra a página /entrada do próprio Life Hub
 * (as mesmas regras do Painel), já com a sua conta; ao salvar, o widget atualiza.
 */
class InboxActivity : Activity() {
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Repo.session(this) == null || !Repo.webReady(this)) {
            startActivity(Intent(this, ConfigActivity::class.java).putExtra(ConfigActivity.FOR_APP, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            finish(); return
        }
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            setBackgroundColor(getColor(R.color.bg_solid))
            addJavascriptInterface(Bridge(), "LifeHubWidget")
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                    // Links para outras páginas abrem no navegador / app do Life Hub.
                    if (req.url.path?.endsWith("/entrada") == true) return false
                    startActivity(Intent(Intent.ACTION_VIEW, req.url)); finish(); return true
                }
            }
        }
        val frame = FrameLayout(this)
        frame.addView(web, FrameLayout.LayoutParams(MATCH_PARENT, (resources.displayMetrics.heightPixels * 0.55).toInt()))
        setContentView(frame)

        web.loadUrl(SITE + "entrada" + (Repo.takeWebSession(this)?.let { hashFor(it) } ?: ""))
    }

    inner class Bridge {
        @JavascriptInterface
        fun close() = runOnUiThread { finish() }
    }

    override fun onDestroy() {
        // O que foi salvo aparece nos widgets.
        Repo.refresh(applicationContext)
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }

    override fun onBackPressed() {
        finish()
    }

    @Suppress("unused")
    private fun toast(t: String) = Toast.makeText(this, t, Toast.LENGTH_SHORT).show()
}
