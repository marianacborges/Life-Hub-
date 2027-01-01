package app.lifehub.widget

import android.app.Activity
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.CancellationSignal
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import app.lifehub.core.Cloud
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import java.util.concurrent.Executors

/**
 * Tela de entrar do app, igual à do site (/entrar): gatinho espiando por cima do cartão com as
 * flores, Google, e-mail e senha com olhinho, "Esqueci a senha" e "Criar conta".
 * Ao entrar, cria duas sessões (widget e Life Hub de dentro) e chama [done].
 */
class LoginView(
    private val a: Activity,
    private val note: String?,
    private val done: (Cloud.Session, Cloud.Session) -> Unit,
) {
    private enum class Mode { ENTRAR, CRIAR, ESQUECI, ENVIADO, CONFIRMAR }

    private val io = Executors.newSingleThreadExecutor()
    private var mode = Mode.ENTRAR
    private val root = FrameLayout(a)
    private var email = ""
    private var busy = false

    private val ink = 0xFF7A3B73.toInt()
    private val soft = 0xFF9A5C8F.toInt()
    private val cream = 0xFFFFF6F2.toInt()
    private val lilac = 0xFFF1E3EE.toInt()
    private val fredoka = runCatching { a.resources.getFont(R.font.fredoka) }.getOrDefault(Typeface.DEFAULT_BOLD)
    private val pacifico = runCatching { a.resources.getFont(R.font.pacifico) }.getOrDefault(Typeface.SERIF)

    val view: View get() = root.also { if (it.childCount == 0) render() }

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), a.resources.displayMetrics).toInt()

    private fun render() {
        root.removeAllViews()
        root.setBackgroundColor(cream)
        val col = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(a).apply { isFillViewport = true; addView(col) }
        root.addView(scroll, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))

        col.addView(TextView(a).apply {
            text = "Boas-vindas ao"; typeface = pacifico; textSize = 22f; setTextColor(0xFFB0679E.toInt())
            gravity = Gravity.CENTER; setPadding(0, dp(36), 0, 0)
        }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        col.addView(TextView(a).apply {
            text = "LIFE HUB"; typeface = fredoka; textSize = 44f; setTextColor(ink); gravity = Gravity.CENTER
            paint.isFakeBoldText = true; letterSpacing = 0.04f
        }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        col.addView(ImageView(a).apply {
            setImageResource(if (mode == Mode.CRIAR) R.drawable.gato_criar else R.drawable.gato_entrar)
            adjustViewBounds = true; contentDescription = null; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }, LinearLayout.LayoutParams(dp(230), WRAP_CONTENT).apply { gravity = Gravity.CENTER_HORIZONTAL; topMargin = dp(18); bottomMargin = -dp(2) })

        // Cartão lilás com as flores clarinhas ao fundo.
        val card = FrameLayout(a).apply {
            background = GradientDrawable().apply {
                setColor(lilac); cornerRadii = floatArrayOf(dp(30).toFloat(), dp(30).toFloat(), dp(30).toFloat(), dp(30).toFloat(), 0f, 0f, 0f, 0f)
            }
            clipToOutline = true
        }
        card.addView(ImageView(a).apply {
            setImageResource(R.drawable.flores_fundo); scaleType = ImageView.ScaleType.CENTER_CROP; alpha = 0.14f
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        val box = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(28), dp(22), dp(28), dp(34)) }
        card.addView(box, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        col.addView(card, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))

        val (title, sub) = when (mode) {
            Mode.ENTRAR -> "ENTRAR" to (note ?: "Que bom te ver de novo ✦")
            Mode.CRIAR -> "CRIAR CONTA" to "Planner, hábitos, listas e metas num lugar só"
            Mode.ESQUECI -> "ESQUECI A SENHA" to "Mandamos um link para você criar uma senha nova"
            Mode.ENVIADO -> "CONFIRA SEU E-MAIL" to "Enviamos o link para $email. Abra o e-mail e toque no link."
            Mode.CONFIRMAR -> "CONFIRME SEU E-MAIL" to "Enviamos um link de confirmação para $email. Depois de tocar nele, volte e entre."
        }
        box.addView(TextView(a).apply {
            text = title; typeface = fredoka; textSize = 14f; letterSpacing = 0.2f; setTextColor(ink); gravity = Gravity.CENTER
            paint.isFakeBoldText = true
        })
        box.addView(TextView(a).apply {
            text = sub; textSize = 14f; setTextColor(0xFF8C5D85.toInt()); gravity = Gravity.CENTER; setPadding(0, dp(8), 0, dp(16))
        })

        val error = TextView(a).apply {
            setTextColor(0xFFA0283E.toInt()); textSize = 14f; visibility = View.GONE
            background = GradientDrawable().apply { setColor(0xB3FFFFFF.toInt()); cornerRadius = dp(12).toFloat() }
            setPadding(dp(12), dp(8), dp(12), dp(8))
        }
        fun fail(msg: String) { error.text = msg; error.visibility = View.VISIBLE }

        if (mode == Mode.ENTRAR || mode == Mode.CRIAR) {
            box.addView(googleButton(if (mode == Mode.CRIAR) "Criar com o Google" else "Entrar com o Google", ::fail))
            box.addView(divider())
        }

        var nameField: EditText? = null
        var emailField: EditText? = null
        var passField: EditText? = null
        if (mode == Mode.CRIAR) nameField = field(box, "SEU NOME", "Nome que aparece no app", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PERSON_NAME, false)
        if (mode == Mode.ENTRAR || mode == Mode.CRIAR || mode == Mode.ESQUECI)
            emailField = field(box, "E-MAIL", "seu@email.com", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, false).also { it.setText(email) }
        if (mode == Mode.ENTRAR || mode == Mode.CRIAR)
            passField = field(box, "SENHA", if (mode == Mode.ENTRAR) "••••••••" else "pelo menos 6 caracteres", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD, true)

        if (mode == Mode.ENTRAR) box.addView(linkText("Esqueci a senha", Gravity.END) { email = emailField?.text.toString(); mode = Mode.ESQUECI; render() })
        box.addView(error, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(12) })

        if (mode != Mode.ENVIADO && mode != Mode.CONFIRMAR) {
            val label = when (mode) { Mode.CRIAR -> "Criar minha conta"; Mode.ESQUECI -> "Mandar o link"; else -> "Entrar no Life Hub" }
            val go = pill(label)
            box.addView(go)
            passField?.setOnEditorActionListener { _, id, _ -> if (id == EditorInfo.IME_ACTION_DONE) { go.performClick(); true } else false }
            go.setOnClickListener {
                if (busy) return@setOnClickListener
                email = emailField?.text?.toString()?.trim().orEmpty()
                val pass = passField?.text?.toString().orEmpty()
                if (email.isEmpty()) return@setOnClickListener fail("Preencha o e-mail.")
                if (passField != null && pass.length < 6) return@setOnClickListener fail("A senha precisa ter pelo menos 6 caracteres.")
                error.visibility = View.GONE
                busy = true; go.alpha = 0.6f; go.text = "Um instante…"
                val name = nameField?.text?.toString()
                io.execute {
                    val r = runCatching {
                        when (mode) {
                            Mode.ESQUECI -> { Repo.cloud.recover(email); null }
                            Mode.CRIAR -> Repo.cloud.signUp(email, pass, name)?.let { s -> s to Repo.cloud.signIn(email, pass) }
                            else -> Repo.cloud.signIn(email, pass) to Repo.cloud.signIn(email, pass)
                        }
                    }
                    a.runOnUiThread {
                        busy = false; go.alpha = 1f; go.text = label
                        r.onSuccess { pair ->
                            when {
                                pair != null -> done(pair.first, pair.second)
                                mode == Mode.ESQUECI -> { mode = Mode.ENVIADO; render() }
                                mode == Mode.CRIAR -> { mode = Mode.CONFIRMAR; render() }
                            }
                        }.onFailure { fail(message(it)) }
                    }
                }
            }
        }

        box.addView(when (mode) {
            Mode.ENTRAR -> linkText("Ainda não tem conta? Criar conta", Gravity.CENTER) { mode = Mode.CRIAR; render() }
            Mode.CRIAR -> linkText("Já tem conta? Entrar", Gravity.CENTER) { mode = Mode.ENTRAR; render() }
            else -> linkText("Voltar para entrar", Gravity.CENTER) { mode = Mode.ENTRAR; render() }
        }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(18) })
    }

    private fun message(e: Throwable): String {
        val body = (e as? Cloud.HttpError)?.body.orEmpty()
        return when {
            body.contains("Invalid login", true) -> "E-mail ou senha incorretos."
            body.contains("Email not confirmed", true) -> "Confirme o seu e-mail pelo link que enviamos e tente de novo."
            body.contains("already registered", true) -> "Esse e-mail já tem conta. Use Entrar."
            body.contains("rate limit", true) || (e as? Cloud.HttpError)?.status == 429 -> "Muitas tentativas. Espere um pouco e tente de novo."
            e is Cloud.HttpError -> "Não deu certo (${e.status}). Tente de novo."
            else -> "Sem conexão. Confira a internet e tente de novo."
        }
    }

    /* ------------------------------ Google ------------------------------ */

    private fun googleButton(label: String, fail: (String) -> Unit) = LinearLayout(a).apply {
        orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply { setColor(0xFFFFFFFF.toInt()); cornerRadius = dp(16).toFloat() }
        elevation = dp(2).toFloat()
        setPadding(dp(16), dp(13), dp(16), dp(13))
        contentDescription = label
        addView(ImageView(a).apply { setImageResource(R.drawable.ic_google) }, LinearLayout.LayoutParams(dp(22), dp(22)))
        addView(TextView(a).apply {
            text = label; typeface = fredoka; textSize = 16f; setTextColor(0xFF5A3D57.toInt()); setPadding(dp(12), 0, 0, 0)
            paint.isFakeBoldText = true
        })
        setOnClickListener { google(fail) }
    }

    private fun google(fail: (String) -> Unit) {
        if (busy) return
        busy = true
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(GetSignInWithGoogleOption.Builder(Cloud.GOOGLE_WEB_CLIENT).build())
            .build()
        CredentialManager.create(a).getCredentialAsync(
            a, request, CancellationSignal(), Executors.newSingleThreadExecutor(),
            object : androidx.credentials.CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                override fun onResult(result: GetCredentialResponse) {
                    val c = result.credential
                    val token = if (c is CustomCredential && c.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)
                        GoogleIdTokenCredential.createFrom(c.data).idToken else null
                    if (token == null) { a.runOnUiThread { busy = false; fail("Não deu para entrar com o Google.") }; return }
                    // O mesmo token do Google vale para as duas sessões (widget e Life Hub de dentro).
                    val r = runCatching { Repo.cloud.signInWithGoogle(token) to Repo.cloud.signInWithGoogle(token) }
                    a.runOnUiThread {
                        busy = false
                        r.onSuccess { done(it.first, it.second) }.onFailure { fail(message(it)) }
                    }
                }

                override fun onError(e: GetCredentialException) {
                    a.runOnUiThread {
                        busy = false
                        if (e !is GetCredentialCancellationException)
                            fail("Não deu para abrir as contas do Google deste aparelho. Tente com e-mail e senha.")
                    }
                }
            },
        )
    }

    /* ------------------------------ peças ------------------------------ */

    private fun divider() = LinearLayout(a).apply {
        orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
        setPadding(0, dp(16), 0, dp(4))
        fun line() = View(a).apply { setBackgroundColor(0xFFD7BCD0.toInt()) }
        addView(line(), LinearLayout.LayoutParams(0, dp(1), 1f))
        addView(TextView(a).apply { text = "ou com e-mail"; textSize = 13f; setTextColor(0xFF8C5D85.toInt()); setPadding(dp(10), 0, dp(10), 0) })
        addView(line(), LinearLayout.LayoutParams(0, dp(1), 1f))
    }

    private fun field(parent: LinearLayout, label: String, hint: String, type: Int, password: Boolean): EditText {
        parent.addView(TextView(a).apply {
            text = label; typeface = fredoka; textSize = 13f; setTextColor(soft); paint.isFakeBoldText = true
            setPadding(0, dp(14), 0, 0)
        })
        val row = FrameLayout(a)
        val input = EditText(a).apply {
            this.hint = hint; inputType = type; textSize = 16f; setTextColor(0xFF4A2545.toInt()); setHintTextColor(0xFFB08AA7.toInt())
            background = null; setPadding(0, dp(8), if (password) dp(44) else 0, dp(8))
            imeOptions = if (password) EditorInfo.IME_ACTION_DONE else EditorInfo.IME_ACTION_NEXT
            contentDescription = label.lowercase().replaceFirstChar { it.uppercase() }
            typeface = Typeface.DEFAULT // campos de senha trocam a letra por uma de máquina de escrever
        }
        row.addView(input, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        if (password) {
            var shown = false
            row.addView(ImageButton(a).apply {
                setImageResource(R.drawable.ic_eye); background = null; contentDescription = "Mostrar a senha"
                setOnClickListener {
                    shown = !shown
                    val pos = input.selectionEnd
                    input.inputType = if (shown) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD else type
                    input.textSize = 16f
                    input.typeface = Typeface.DEFAULT
                    input.setSelection(pos.coerceAtMost(input.text.length))
                    setImageResource(if (shown) R.drawable.ic_eye_off else R.drawable.ic_eye)
                    contentDescription = if (shown) "Esconder a senha" else "Mostrar a senha"
                }
            }, FrameLayout.LayoutParams(dp(44), dp(44), Gravity.END or Gravity.CENTER_VERTICAL))
        }
        parent.addView(row, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        parent.addView(View(a).apply { setBackgroundColor(0xFFC48BB6.toInt()) }, LinearLayout.LayoutParams(MATCH_PARENT, dp(2)))
        return input
    }

    private fun pill(label: String) = TextView(a).apply {
        text = label; typeface = fredoka; textSize = 17f; gravity = Gravity.CENTER; setTextColor(cream); paint.isFakeBoldText = true
        background = GradientDrawable().apply { setColor(ink); cornerRadius = dp(999).toFloat() }
        elevation = dp(4).toFloat(); isClickable = true; isFocusable = true
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(54)).apply { topMargin = dp(22); leftMargin = dp(16); rightMargin = dp(16) }
    }

    private fun linkText(t: String, g: Int, click: () -> Unit) = TextView(a).apply {
        text = android.text.SpannableString(t).apply {
            val start = t.lastIndexOf('?').let { if (it < 0) 0 else it + 2 }
            setSpan(android.text.style.UnderlineSpan(), start, t.length, 0)
            setSpan(android.text.style.StyleSpan(Typeface.BOLD), start, t.length, 0)
        }
        textSize = 14f; setTextColor(ink); gravity = g; setPadding(0, dp(10), 0, dp(4))
        setOnClickListener { click() }
    }
}
