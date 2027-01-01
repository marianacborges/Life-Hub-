package app.lifehub.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.test.core.app.ApplicationProvider
import app.lifehub.core.Cloud
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.io.File

/** Monta todos os widgets com um arquivo de dados de verdade (LIFEHUB_REAL_DATA); sem ele, não roda. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class RealDataTest {
    @Test fun todosOsWidgetsComDadosReais() {
        val path = System.getenv("LIFEHUB_REAL_DATA") ?: return
        val c: Context = ApplicationProvider.getApplicationContext()
        Repo.saveSession(c, Cloud.Session("a", "r", Long.MAX_VALUE / 2, "u1", "x@x"))
        c.getSharedPreferences("lifehub", Context.MODE_PRIVATE).edit().putString("data", File(path).readText()).apply()
        val mgr = AppWidgetManager.getInstance(c)
        val problems = mutableListOf<String>()
        for (k in KINDS) {
            val refs = k.pick?.let { choices(it, Repo.data(c)).map { x -> x.first } }?.ifEmpty { listOf(null) } ?: listOf(null)
            for (ref in refs) try {
                val wid = shadowOf(mgr).createWidget(LifeHubWidget::class.java, R.layout.widget)
                Repo.saveConfig(c, wid, WidgetConfig(k.id, ref))
                LifeHubWidget.draw(c, mgr, wid)
                shadowOf(mgr).getViewFor(wid)
                val f = Robolectric.setupService(RowsService::class.java).onGetViewFactory(Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, wid))
                f.onCreate(); f.onDataSetChanged()
                val col = LinearLayout(c)
                for (i in 0 until f.count) col.addView(f.getViewAt(i).apply(c, col))
                println("OK [${k.id}${ref?.let { ":" + it.take(8) } ?: ""}] ${f.count} linhas")
            } catch (e: Throwable) {
                problems += "[${k.id}] ${e::class.simpleName}: ${e.message}\n" + e.stackTrace.take(6).joinToString("\n") { "   at $it" }
            }
        }
        // Avisos do planner com esses dados.
        try { Notifier.reschedule(c, Repo.data(c)); println("OK avisos") } catch (e: Throwable) { problems += "[avisos] $e" }
        if (problems.isNotEmpty()) throw AssertionError(problems.joinToString("\n\n"))
    }
}
