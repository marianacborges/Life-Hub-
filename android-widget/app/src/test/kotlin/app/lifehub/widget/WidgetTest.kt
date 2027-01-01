package app.lifehub.widget

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.RemoteViews
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import app.lifehub.core.Cloud
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowLooper
import java.io.File
import java.time.LocalDate
import java.time.temporal.ChronoUnit

/**
 * Monta cada tipo de widget de verdade (as mesmas peças que o Android usa na tela inicial),
 * confere o conteúdo e salva uma imagem de cada um em build/widget-shots.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class WidgetTest {
    private val c: Context = ApplicationProvider.getApplicationContext()
    private val out = File("build/widget-shots").apply { mkdirs() }

    /** O exemplo usa 06/01/2027 como "hoje": as datas são trazidas para o hoje de verdade. */
    private fun shifted(name: String): String {
        val raw = javaClass.classLoader!!.getResource(name)!!.readText()
        val delta = ChronoUnit.DAYS.between(LocalDate.parse("2027-01-06"), LocalDate.now())
        return Regex("\\d{4}-\\d{2}-\\d{2}").replace(raw) { LocalDate.parse(it.value).plusDays(delta).toString() }
    }

    @Before fun seed() {
        Repo.saveSession(c, Cloud.Session("a", "r", Long.MAX_VALUE / 2, "u1", "teste@exemplo.com"))
        c.getSharedPreferences("lifehub", Context.MODE_PRIVATE).edit()
            .putString("data", shifted("fixture.json")).putLong("version", 1)
            .putString("resumo", shifted("resumo.json")).apply()
    }

    /** Desenha o widget como na tela inicial, com as linhas da lista já preenchidas. */
    private fun render(kind: String, ref: String? = null, wDp: Int = 320, hDp: Int = 300, file: String = kind): View {
        val id = 100 + KINDS.indexOfFirst { it.id == kind }
        Repo.saveConfig(c, id, WidgetConfig(kind, ref))
        val mgr = AppWidgetManager.getInstance(c)
        val shadow = shadowOf(mgr)
        val wid = shadow.createWidget(LifeHubWidget::class.java, R.layout.widget)
        Repo.saveConfig(c, wid, WidgetConfig(kind, ref))
        LifeHubWidget.draw(c, mgr, wid)
        val view = shadow.getViewFor(wid) as ViewGroup

        // A lista vem de um serviço; aqui as linhas são montadas direto para a imagem.
        val list = view.findViewById<ListView>(R.id.list)
        if (list.visibility == View.VISIBLE) {
            val factory = Robolectric.setupService(RowsService::class.java).onGetViewFactory(
                Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, wid),
            )
            factory.onCreate(); factory.onDataSetChanged()
            val col = LinearLayout(c).apply { orientation = LinearLayout.VERTICAL }
            for (i in 0 until factory.count) col.addView(factory.getViewAt(i).apply(c, col))
            (list.parent as FrameLayout).addView(col)
            list.visibility = View.GONE
        }
        val d = c.resources.displayMetrics.density
        val host = FrameLayout(c).apply { setBackgroundColor(0xFF6E5A7A.toInt()); setPadding((12 * d).toInt(), (12 * d).toInt(), (12 * d).toInt(), (12 * d).toInt()) }
        host.addView(view, FrameLayout.LayoutParams((wDp * d).toInt(), (hDp * d).toInt()))
        host.measure(View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
        host.layout(0, 0, host.measuredWidth, host.measuredHeight)
        val bmp = Bitmap.createBitmap(host.measuredWidth, host.measuredHeight, Bitmap.Config.ARGB_8888)
        host.draw(Canvas(bmp))
        File(out, "$file.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return view
    }

    private fun texts(v: View): String = when (v) {
        is ViewGroup -> (0 until v.childCount).joinToString(" | ") { texts(v.getChildAt(it)) }
        is TextView -> if (v.visibility == View.VISIBLE) v.text.toString() else ""
        else -> ""
    }

    @Test fun todosOsTiposAparecem() {
        val all = mutableMapOf<String, String>()
        for (k in KINDS) {
            val ref = when (k.id) { "lembretes" -> "l3"; "lista" -> "l2"; "tracker" -> "t1"; "contagem" -> "c1"; else -> null }
            all[k.id] = texts(render(k.id, ref))
        }
        all.forEach { (k, t) -> println("[$k] " + t.replace(Regex("( \\| )+"), " | ")) }
        assertTrue(all["hoje"]!!.contains("Dentista"))
        assertTrue(all["hoje"]!!.contains("Ler 20 páginas"))
        assertTrue(all["semana"]!!.contains("Agenda da semana"))
        assertTrue(all["lista"]!!.contains("Frios") && all["lista"]!!.contains("2 L"))
        assertTrue(all["lembretes"]!!.contains("Pagar o IPTU"))
        assertTrue(all["habitos"]!!.contains("🔥"))
        assertTrue(all["tracker"]!!.contains("Registrar hoje") || all["tracker"]!!.contains("Mudar hoje"))
        assertTrue(all["metas"]!!.contains("33%"))
        assertTrue(all["contagem"]!!.contains("dias"))
        assertTrue(all["vitorias"]!!.contains("Vitórias"))
        assertTrue(all["leituras"]!!.contains("Torto Arado"))
        assertTrue(all["mandarim"]!!.contains("palavra do dia"))
        assertTrue(all["pausa"]!!.contains("Doente") && all["pausa"]!!.contains("Compromisso"))
        assertTrue(all["caixa"]!!.contains("Escreva"))
        // tablet: widget maior
        render("hoje", wDp = 520, hDp = 360, file = "hoje-tablet")
        render("semana", wDp = 520, hDp = 420, file = "semana-tablet")
    }

    @Test fun marcarNoWidgetMudaOsDados() {
        val today = LocalDate.now().toString()
        val w = LifeHubWidget()
        // hábito
        w.onReceive(c, Intent(LifeHubWidget.ACTION_TAP).putExtra("act", "habit").putExtra("a", "h3"))
        var d = Repo.data(c)!!
        assertTrue(app.lifehub.core.habitsToday(d, LocalDate.now()).first { it.id == "h3" }.doneToday)
        // item de lista
        w.onReceive(c, Intent(LifeHubWidget.ACTION_TAP).putExtra("act", "list").putExtra("a", "l2").putExtra("b", "i3"))
        d = Repo.data(c)!!
        assertTrue(app.lifehub.core.lists(d, LocalDate.now()).first { it.id == "l2" }.items.first().checked)
        // compromisso (as repetições são conferidas no teste das regras)
        w.onReceive(c, Intent(LifeHubWidget.ACTION_TAP).putExtra("act", "entry").putExtra("a", "p-simples"))
        d = Repo.data(c)!!
        assertTrue(app.lifehub.core.today(d, LocalDate.now()).entries.first { it.seriesId == "p-simples" }.done)
        // pausa
        w.onReceive(c, Intent(LifeHubWidget.ACTION_BUTTON).putExtra("action", "pause").putExtra("arg", "doente"))
        assertEquals("doente", app.lifehub.core.pauseDays(Repo.data(c)!!)[today])
        w.onReceive(c, Intent(LifeHubWidget.ACTION_BUTTON).putExtra("action", "pause").putExtra("arg", "doente"))
        assertEquals(null, app.lifehub.core.pauseDays(Repo.data(c)!!)[today])
    }

    private fun shot(a: Activity, file: String) {
        val v = a.window.decorView
        val d = c.resources.displayMetrics
        v.measure(View.MeasureSpec.makeMeasureSpec(d.widthPixels, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(d.heightPixels, View.MeasureSpec.EXACTLY))
        v.layout(0, 0, v.measuredWidth, v.measuredHeight)
        val bmp = Bitmap.createBitmap(v.measuredWidth, v.measuredHeight, Bitmap.Config.ARGB_8888)
        v.draw(Canvas(bmp))
        File(out, "$file.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun click(a: Activity, label: String) {
        fun find(v: View): View? {
            if (v is TextView && v.text.toString() == label) return v
            if (v is ViewGroup) for (i in 0 until v.childCount) find(v.getChildAt(i))?.let { return it }
            return null
        }
        var target = find(a.window.decorView) ?: error("não achei \"$label\"")
        while (!target.hasOnClickListeners() && target.parent is View) target = target.parent as View
        target.performClick()
        ShadowLooper.idleMainLooper()
    }

    @Test fun escolherOQueOWidgetMostra() {
        val wid = shadowOf(AppWidgetManager.getInstance(c)).createWidget(LifeHubWidget::class.java, R.layout.widget)
        val a = Robolectric.buildActivity(
            ConfigActivity::class.java,
            Intent(c, ConfigActivity::class.java).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, wid),
        ).setup().get()
        shot(a, "config-1")
        click(a, "Uma lista")
        click(a, "Mercado")
        shot(a, "config-2-lista")
        click(a, "Colocar widget")
        assertEquals(WidgetConfig("lista", "l2"), Repo.config(c, wid))
        assertEquals(Activity.RESULT_OK, shadowOf(a).resultCode)
    }

    @Test fun entrarNaConta() {
        Repo.saveSession(c, null)
        val a = Robolectric.buildActivity(ConfigActivity::class.java).setup().get()
        shot(a, "entrar")
        val t = texts(a.window.decorView)
        assertTrue(t, t.contains("LIFE HUB") && t.contains("Entrar com o Google") && t.contains("Entrar no Life Hub") && t.contains("Esqueci a senha"))
        // olhinho: mostra e esconde a senha
        fun find(v: View, desc: String): View? = if (v.contentDescription == desc) v else if (v is ViewGroup) (0 until v.childCount).firstNotNullOfOrNull { find(v.getChildAt(it), desc) } else null
        val senha = find(a.window.decorView, "Senha") as android.widget.EditText
        senha.setText("abc123")
        assertTrue(senha.inputType and android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD != 0)
        find(a.window.decorView, "Mostrar a senha")!!.performClick()
        assertTrue(senha.inputType and android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD != 0)
        assertEquals("abc123", senha.text.toString())
        // criar conta e esqueci a senha
        fun clickText(v: View, t: String): Boolean = if (v is TextView && v.text.toString() == t) { v.performClick(); true } else v is ViewGroup && (0 until v.childCount).any { clickText(v.getChildAt(it), t) }
        assertTrue(clickText(a.window.decorView, "Ainda não tem conta? Criar conta"))
        shot(a, "criar-conta")
        assertTrue(texts(a.window.decorView).contains("Criar minha conta"))
        assertTrue(clickText(a.window.decorView, "Já tem conta? Entrar"))
        assertTrue(clickText(a.window.decorView, "Esqueci a senha"))
        assertTrue(texts(a.window.decorView).contains("Mandar o link"))
    }

    @Test fun registrarHojeNoTracker() {
        val a = Robolectric.buildActivity(TrackerActivity::class.java, Intent(c, TrackerActivity::class.java).putExtra("tracker", "t1")).setup().get()
        shot(a, "tracker-hoje")
        click(a, "Bom")
        assertEquals("s2", app.lifehub.core.trackers(Repo.data(c)!!).first().days[LocalDate.now().toString()])
    }

    @Test fun appAbreOLifeHubComSessaoPropria() {
        // Sem a sessão da página: pede para entrar de novo (uma vez).
        var a: Activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertEquals(ConfigActivity::class.java.name, shadowOf(a).nextStartedActivity.component?.className)
        // Com a sessão da página: abre o Painel com ela, uma vez só.
        Repo.saveWebSession(c, Cloud.Session("web-a", "web-r", java.time.Instant.now().epochSecond + 3600, "u1", "teste@exemplo.com"))
        a = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        val url = shadowOf(a.findViewById<android.view.ViewGroup>(android.R.id.content).let { root ->
            fun find(v: View): android.webkit.WebView? = if (v is android.webkit.WebView) v else if (v is ViewGroup) (0 until v.childCount).firstNotNullOfOrNull { find(v.getChildAt(it)) } else null
            find(root)!!
        }).lastLoadedUrl
        assertTrue(url, url.startsWith(SITE + "painel#access_token=web-a"))
        assertEquals(null, Repo.takeWebSession(c))
        assertTrue(Repo.webReady(c))
        // Sair da conta apaga as duas sessões.
        Repo.saveSession(c, null)
        assertTrue(!Repo.webReady(c))
    }

    @Test fun downloadDaPaginaVaiParaDownloads() {
        assertTrue(MainActivity.saveDownload(c, "data:application/json;base64," + android.util.Base64.encodeToString("{}".toByteArray(), 0), "backup.json"))
    }

    @Test fun avisosDoPlannerPeloApp() {
        val soon = java.time.LocalDateTime.now().plusHours(3).withSecond(0).withNano(0)
        val data = JSONObject()
            .put("planner_settings", JSONObject().put("alerts_enabled", true))
            .put("planner_items", org.json.JSONArray().put(
                JSONObject().put("id", "x1").put("date", soon.toLocalDate().toString()).put("title", "Dentista")
                    .put("time", "%02d:%02d".format(soon.hour, soon.minute)).put("notes", "").put("done", false)
                    .put("created_at", "x").put("alert", 30),
            ))
        c.getSharedPreferences("lifehub", Context.MODE_PRIVATE).edit().putString("data", data.toString()).apply()
        Notifier.reschedule(c, data)
        val am = shadowOf(c.getSystemService(android.app.AlarmManager::class.java))
        val alarm = am.scheduledAlarms.single()
        val expected = soon.minusMinutes(30).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()
        assertEquals(expected, alarm.triggerAtTime)
        // Na hora: a notificação aparece com o título e o botão "Feito".
        shadowOf(alarm.operation).savedIntent.let { ReminderReceiver().onReceive(c, it) }
        val nm = shadowOf(c.getSystemService(android.app.NotificationManager::class.java))
        val n = nm.allNotifications.single()
        assertEquals("Dentista", n.extras.getString(android.app.Notification.EXTRA_TITLE))
        assertEquals("Feito", n.actions.single().title)
        // "Feito" marca o compromisso.
        shadowOf(n.actions.single().actionIntent).savedIntent.let { ReminderReceiver().onReceive(c, it) }
        assertTrue(Repo.data(c)!!.getJSONArray("planner_items").getJSONObject(0).getBoolean("done"))
        // Desligar os avisos no aparelho cancela os agendados.
        Notifier.setEnabled(c, false)
        assertEquals(0, am.scheduledAlarms.size)
    }
}
