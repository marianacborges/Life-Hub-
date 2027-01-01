package app.lifehub.widget

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

/**
 * Tela do app. Aberta pelo ícone: conta e ajuda. Aberta ao colocar (ou configurar) um widget:
 * "O que este widget mostra?". Sem conta ainda: entrar com o e-mail e a senha do Life Hub.
 */
class ConfigActivity : Activity() {
    companion object {
        /** Aberta pelo app (Life Hub de dentro), não pelo widget. */
        const val FOR_APP = "para_app"
    }

    private var widgetId = AppWidgetManager.INVALID_APPWIDGET_ID
    private val io = Executors.newSingleThreadExecutor()
    private lateinit var body: LinearLayout

    private var chosenKind: String? = null
    private var chosenRef: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        widgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        // Se sair sem escolher, o Android não coloca o widget.
        setResult(RESULT_CANCELED, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId))
        Repo.config(this, widgetId)?.let { chosenKind = it.kind; chosenRef = it.ref }

        body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(28), dp(20), dp(28))
        }
        setContentView(ScrollView(this).apply { isFillViewport = true; addView(body) })
        render()
    }

    private val isConfigure get() = widgetId != AppWidgetManager.INVALID_APPWIDGET_ID

    private fun render() {
        body.removeAllViews()
        when {
            Repo.session(this) == null -> renderLogin()
            !Repo.webReady(this) && intent.getBooleanExtra(FOR_APP, false) -> renderLogin()
            isConfigure -> renderChooser()
            else -> renderHome()
        }
    }

    /* ------------------------------ entrar ------------------------------ */

    private fun renderLogin() {
        body.addView(title("Entrar no Life Hub"))
        body.addView(
            muted(
                if (Repo.session(this) != null) "O app agora tem o Life Hub completo. Entre de novo uma vez para abrir ele aqui."
                else "Use o mesmo e-mail e senha da sua conta do Life Hub. Você só faz isso uma vez neste aparelho.",
            ),
        )
        body.addView(muted("Não sabe a senha? No site do Life Hub, em Configurações → Conta e sincronização, toque em \"Esqueceu a senha? Criar uma nova\".").apply {
            setPadding(0, dp(6), 0, 0); textSize = 13f
        })
        val email = field("E-mail", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
        val pass = field("Senha", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        val error = muted("").apply { setTextColor(0xFFF2A0A0.toInt()); visibility = View.GONE }
        val go = primary("Entrar")
        go.setOnClickListener {
            val e = email.text.toString().trim()
            val p = pass.text.toString()
            if (e.isEmpty() || p.isEmpty()) {
                error.text = "Preencha o e-mail e a senha."; error.visibility = View.VISIBLE; return@setOnClickListener
            }
            go.isEnabled = false; go.text = "Entrando…"; error.visibility = View.GONE
            io.execute {
                // Duas sessões: uma para o widget e outra para o Life Hub de dentro do app.
                val result = runCatching { Repo.cloud.signIn(e, p) to Repo.cloud.signIn(e, p) }
                runOnUiThread {
                    result.onSuccess { (s, webSession) ->
                        Repo.saveSession(this, s)
                        Repo.saveWebSession(this, webSession)
                        go.text = "Buscando seus dados…"
                        Repo.refresh(this) {
                            if (intent.getBooleanExtra(FOR_APP, false)) {
                                startActivity(Intent(this, MainActivity::class.java)); finish()
                            } else render()
                        }
                    }.onFailure { ex ->
                        go.isEnabled = true; go.text = "Entrar"
                        error.text = if (ex is app.lifehub.core.Cloud.HttpError && ex.status == 400) "E-mail ou senha incorretos."
                        else "Sem conexão. Confira a internet e tente de novo."
                        error.visibility = View.VISIBLE
                    }
                }
            }
        }
        body.addView(email); body.addView(pass); body.addView(error); body.addView(go)
    }

    /* ------------------------------ início (ícone do app) ------------------------------ */

    private fun renderHome() {
        val s = Repo.session(this)!!
        body.addView(title("Widgets e conta"))
        body.addView(muted("Conectado como ${s.email}"))
        val when_ = Repo.syncedAt(this).takeIf { it > 0 }?.let {
            android.text.format.DateUtils.getRelativeTimeSpanString(it).toString()
        } ?: "ainda não"
        body.addView(muted("Última atualização: $when_").apply { setPadding(0, dp(4), 0, dp(16)) })

        body.addView(section("Como colocar um widget"))
        body.addView(text("1. Na tela inicial, segure num espaço vazio e toque em Widgets.\n2. Procure \"Life Hub\" e arraste para a tela.\n3. Escolha o que ele vai mostrar.\n\nPara trocar depois: segure o widget e toque em Configurar (ou no lápis)."))
        body.addView(section("Avisos do planner"))
        body.addView(option(
            "Avisos neste aparelho",
            if (Notifier.enabled(this)) "Ligados: compromissos com \"Avisar\" chegam como notificação, mesmo com o app fechado."
            else "Desligados neste aparelho.",
            Notifier.enabled(this),
        ) {
            Notifier.setEnabled(this, !Notifier.enabled(this))
            if (Notifier.enabled(this) && android.os.Build.VERSION.SDK_INT >= 33)
                requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 7)
            render()
        })
        body.addView(muted("Os avisos também precisam estar ligados no Life Hub, em Configurações → Planner e avisos. Se você ativou as notificações no Chrome deste celular, desative lá para não receber duas vezes.").apply {
            textSize = 13f; setPadding(0, dp(6), 0, dp(12))
        })
        body.addView(secondary("Testar um aviso").apply {
            setOnClickListener {
                Notifier.show(this@ConfigActivity, "teste|" + System.currentTimeMillis(), "Avisos funcionando! 🎉", "É assim que os compromissos vão chegar.")
            }
        })
        body.addView(space(8))
        body.addView(primary("Abrir o Life Hub").apply {
            setOnClickListener { startActivity(Intent(this@ConfigActivity, MainActivity::class.java)); finish() }
        })
        body.addView(space(8))
        body.addView(secondary("Atualizar agora").apply {
            setOnClickListener { text = "Atualizando…"; Repo.refresh(this@ConfigActivity) { render() } }
        })
        body.addView(space(8))
        body.addView(secondary("Sair da conta").apply {
            setOnClickListener {
                Repo.saveSession(this@ConfigActivity, null)
                android.webkit.WebStorage.getInstance().deleteAllData()
                android.webkit.CookieManager.getInstance().removeAllCookies(null)
                Repo.redrawAll(this@ConfigActivity)
                render()
            }
        })
    }

    /* ------------------------------ o que este widget mostra? ------------------------------ */

    private fun renderChooser() {
        body.addView(title("O que este widget mostra?"))
        body.addView(muted("Dá para colocar vários widgets, cada um com uma coisa. Para trocar depois, segure o widget e toque em Configurar."))
        val data = Repo.data(this)
        var lastGroup = ""
        for (k in KINDS) {
            if (k.group != lastGroup) {
                body.addView(section(k.group)); lastGroup = k.group
            }
            val on = chosenKind == k.id
            body.addView(option(k.label, k.hint, on) {
                chosenKind = k.id
                chosenRef = k.pick?.let { choices(it, data).firstOrNull()?.first }
                render()
            })
            if (on && k.pick != null) {
                val opts = choices(k.pick, data)
                val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), 0, 0, dp(6)) }
                if (opts.isEmpty()) box.addView(muted("Nada para escolher ainda: crie no Life Hub e toque em Atualizar."))
                for ((id, name) in opts) box.addView(option(name, null, chosenRef == id, small = true) { chosenRef = id; render() })
                body.addView(box)
            }
        }
        body.addView(space(12))
        body.addView(primary("Colocar widget").apply {
            isEnabled = chosenKind != null
            alpha = if (isEnabled) 1f else 0.5f
            setOnClickListener {
                Repo.saveConfig(this@ConfigActivity, widgetId, WidgetConfig(chosenKind!!, chosenRef))
                LifeHubWidget.draw(this@ConfigActivity, AppWidgetManager.getInstance(this@ConfigActivity), widgetId)
                setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId))
                Repo.refresh(this@ConfigActivity)
                finish()
            }
        })
        body.addView(space(8))
        body.addView(secondary("Atualizar dados").apply {
            setOnClickListener { text = "Atualizando…"; Repo.refresh(this@ConfigActivity) { render() } }
        })
    }

    /* ------------------------------ peças da tela ------------------------------ */

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()
    private fun color(id: Int) = getColor(id)
    private fun round(fill: Int, stroke: Int? = null, r: Int = 16) = GradientDrawable().apply {
        setColor(fill); cornerRadius = dp(r).toFloat(); stroke?.let { setStroke(dp(1), it) }
    }

    private fun title(t: String) = TextView(this).apply {
        text = t; setTextColor(color(R.color.text)); textSize = 24f; typeface = Typeface.DEFAULT_BOLD
        setPadding(0, 0, 0, dp(6))
    }
    private fun text(t: String) = TextView(this).apply { text = t; setTextColor(color(R.color.text)); textSize = 15f; setLineSpacing(0f, 1.2f) }
    private fun muted(t: String) = TextView(this).apply { text = t; setTextColor(color(R.color.muted)); textSize = 14f; setLineSpacing(0f, 1.15f) }
    private fun section(t: String) = TextView(this).apply {
        text = t.uppercase(); setTextColor(color(R.color.accent)); textSize = 12f; typeface = Typeface.DEFAULT_BOLD
        letterSpacing = 0.08f; setPadding(0, dp(18), 0, dp(6))
    }
    private fun space(h: Int) = View(this).apply { layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(h)) }

    private fun field(hint: String, type: Int) = EditText(this).apply {
        this.hint = hint; inputType = type; textSize = 16f
        setTextColor(color(R.color.text)); setHintTextColor(color(R.color.muted))
        background = round(color(R.color.card), color(R.color.line), 14)
        setPadding(dp(14), dp(12), dp(14), dp(12))
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(12) }
    }

    private fun primary(t: String) = Button(this).apply {
        text = t; isAllCaps = false; textSize = 16f; typeface = Typeface.DEFAULT_BOLD
        setTextColor(color(R.color.accent_dark)); background = round(color(R.color.accent), null, 999)
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(52)).apply { topMargin = dp(16) }
    }
    private fun secondary(t: String) = Button(this).apply {
        text = t; isAllCaps = false; textSize = 15f
        setTextColor(color(R.color.text)); background = round(color(R.color.card), color(R.color.line), 999)
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(48))
    }

    private fun option(label: String, hint: String?, on: Boolean, small: Boolean = false, click: () -> Unit) =
        LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = round(color(if (on) R.color.line else R.color.card), if (on) color(R.color.accent) else color(R.color.line), 14)
            setPadding(dp(14), dp(if (small) 10 else 12), dp(14), dp(if (small) 10 else 12))
            layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(6) }
            contentDescription = label + (if (on) ", escolhido" else "")
            val texts = LinearLayout(this@ConfigActivity).apply { orientation = LinearLayout.VERTICAL }
            texts.addView(TextView(this@ConfigActivity).apply {
                text = label; setTextColor(color(R.color.text)); textSize = if (small) 15f else 16f
                if (on) typeface = Typeface.DEFAULT_BOLD
            })
            if (hint != null) texts.addView(TextView(this@ConfigActivity).apply { text = hint; setTextColor(color(R.color.muted)); textSize = 13f })
            addView(texts, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
            addView(TextView(this@ConfigActivity).apply {
                text = if (on) "✓" else ""; setTextColor(color(R.color.accent)); textSize = 18f; typeface = Typeface.DEFAULT_BOLD
            })
            setOnClickListener { click() }
        }
}
