package app.lifehub.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import app.lifehub.core.Cloud
import app.lifehub.core.latestPhoto
import org.json.JSONObject
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.util.concurrent.Executors

/** O que cada widget mostra: o tipo e, quando precisa, qual lista / tracker / contagem. */
data class WidgetConfig(val kind: String, val ref: String?)

/**
 * Guarda a conta, a última cópia dos dados (para abrir sem internet) e a escolha de cada widget.
 * A sessão fica só neste aparelho, no armazenamento privado do app.
 */
object Repo {
    private const val PREFS = "lifehub"
    private val io = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    val cloud = Cloud()

    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /* ---------------- conta ---------------- */

    fun session(c: Context): Cloud.Session? = prefs(c).getString("session", null)?.let {
        runCatching { Cloud.Session.fromJson(it) }.getOrNull()
    }

    fun saveSession(c: Context, s: Cloud.Session?) {
        prefs(c).edit().apply {
            if (s == null) {
                remove("session"); remove("data"); remove("version"); remove("resumo"); remove("synced_at")
                remove("web_session"); remove("web_ready")
            } else putString("session", s.toJson())
        }.apply()
        if (s == null) File(c.filesDir, "foto.jpg").delete()
    }

    /*
     * O Life Hub de dentro do app (WebView) tem a sua própria sessão, separada da do widget:
     * cada lado renova a sua, sem um invalidar a do outro.
     */
    fun webReady(c: Context): Boolean = prefs(c).getBoolean("web_ready", false)

    fun saveWebSession(c: Context, s: Cloud.Session) {
        prefs(c).edit().putString("web_session", s.toJson()).putBoolean("web_ready", true).apply()
    }

    /** A sessão para a página, uma vez só (depois a página guarda e renova a dela). */
    fun takeWebSession(c: Context): Cloud.Session? {
        val raw = prefs(c).getString("web_session", null) ?: return null
        prefs(c).edit().remove("web_session").apply()
        return runCatching { Cloud.Session.fromJson(raw) }.getOrNull()
    }

    /** Sessão válida (renova o acesso quando está para vencer). Só fora da linha principal. */
    private fun liveSession(c: Context): Cloud.Session? {
        val s = session(c) ?: return null
        return try {
            cloud.fresh(s).also { if (it !== s) saveSession(c, it) }
        } catch (e: Cloud.HttpError) {
            // Acesso revogado (senha trocada, conta saiu): pede para entrar de novo.
            if (e.status == 400 || e.status == 401) saveSession(c, null)
            null
        }
    }

    /* ---------------- dados guardados ---------------- */

    fun data(c: Context): JSONObject? = prefs(c).getString("data", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun resumo(c: Context): JSONObject? = prefs(c).getString("resumo", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun syncedAt(c: Context): Long = prefs(c).getLong("synced_at", 0)
    fun lastError(c: Context): String? = prefs(c).getString("error", null)

    private fun saveData(c: Context, data: JSONObject, version: Long) {
        prefs(c).edit().putString("data", data.toString()).putLong("version", version)
            .putLong("synced_at", System.currentTimeMillis()).remove("error").apply()
        // Avisos do planner agendados a partir dos dados novos.
        Notifier.reschedule(c, data)
    }

    private fun setError(c: Context, msg: String?) {
        prefs(c).edit().apply { if (msg == null) remove("error") else putString("error", msg) }.apply()
    }

    fun photo(c: Context): Bitmap? = File(c.filesDir, "foto.jpg").takeIf { it.exists() }?.let {
        BitmapFactory.decodeFile(it.path, BitmapFactory.Options().apply { inSampleSize = 1 })
    }

    /* ---------------- escolha de cada widget ---------------- */

    fun config(c: Context, id: Int): WidgetConfig? {
        val kind = prefs(c).getString("w$id.kind", null) ?: return null
        return WidgetConfig(kind, prefs(c).getString("w$id.ref", null))
    }

    fun saveConfig(c: Context, id: Int, cfg: WidgetConfig) {
        prefs(c).edit().putString("w$id.kind", cfg.kind).putString("w$id.ref", cfg.ref).apply()
    }

    fun deleteConfig(c: Context, id: Int) {
        prefs(c).edit().remove("w$id.kind").remove("w$id.ref").apply()
    }

    /* ---------------- sincronizar ---------------- */

    /** Busca tudo na nuvem e redesenha os widgets. */
    fun refresh(c: Context, done: (() -> Unit)? = null) {
        val app = c.applicationContext
        io.execute {
            try {
                val s = liveSession(app)
                if (s != null) {
                    val st = cloud.state(s)
                    if (st != null) saveData(app, st.first, st.second)
                    else setError(app, "Abra o Life Hub uma vez com essa conta.")
                    runCatching { cloud.chinesResumo(s) }.getOrNull().let {
                        prefs(app).edit().apply { if (it == null) remove("resumo") else putString("resumo", it.toString()) }.apply()
                    }
                    st?.first?.let { downloadPhoto(app, s, it) }
                }
            } catch (e: Exception) {
                setError(app, "Sem conexão agora · mostrando a última cópia")
            }
            main.post {
                redrawAll(app)
                done?.invoke()
            }
        }
    }

    private fun downloadPhoto(c: Context, s: Cloud.Session, data: JSONObject) {
        val (day, v, _) = latestPhoto(data, LocalDate.now()) ?: return
        val key = "$day-$v"
        if (prefs(c).getString("foto_key", null) == key && File(c.filesDir, "foto.jpg").exists()) return
        val bytes = cloud.photo(s, day, v) ?: return
        // Reduz para caber no widget (o Android limita o tamanho das imagens dos widgets).
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
        var sample = 1
        while (maxOf(opts.outWidth, opts.outHeight) / sample > 720) sample *= 2
        val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return
        File(c.filesDir, "foto.jpg").outputStream().use { bmp.compress(Bitmap.CompressFormat.JPEG, 85, it) }
        prefs(c).edit().putString("foto_key", key).apply()
    }

    /**
     * Muda os dados: aparece no widget na hora (cópia local) e vai para a nuvem em seguida,
     * com a mesma regra de versão do site. Se der errado, volta ao que está na nuvem.
     */
    fun change(c: Context, edit: (JSONObject) -> Unit) {
        val app = c.applicationContext
        data(app)?.let {
            edit(it)
            prefs(app).edit().putString("data", it.toString()).apply()
            redrawAll(app)
        }
        io.execute {
            try {
                val s = liveSession(app) ?: throw IllegalStateException()
                val m = cloud.mutate(s) { edit(it) }
                saveData(app, m.data, m.version)
            } catch (e: Exception) {
                setError(app, "Não deu para salvar agora · tente de novo")
                runCatching { liveSession(app)?.let { s -> cloud.state(s)?.let { saveData(app, it.first, it.second) } } }
            }
            main.post { redrawAll(app) }
        }
    }

    fun nowIso(): String = Instant.now().toString()

    fun redrawAll(c: Context) {
        val mgr = AppWidgetManager.getInstance(c)
        val ids = mgr.getAppWidgetIds(ComponentName(c, LifeHubWidget::class.java))
        for (id in ids) LifeHubWidget.draw(c, mgr, id)
    }
}
