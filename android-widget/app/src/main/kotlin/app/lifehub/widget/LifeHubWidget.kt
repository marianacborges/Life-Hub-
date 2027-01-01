package app.lifehub.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import app.lifehub.core.Screen
import app.lifehub.core.TrackerView
import app.lifehub.core.flipEntry
import app.lifehub.core.screen
import app.lifehub.core.toggleHabit
import app.lifehub.core.toggleListItem
import app.lifehub.core.togglePause
import java.time.LocalDate

class LifeHubWidget : AppWidgetProvider() {

    companion object {
        const val ACTION_TAP = "app.lifehub.widget.TAP"
        const val ACTION_REFRESH = "app.lifehub.widget.REFRESH"
        const val ACTION_BUTTON = "app.lifehub.widget.BUTTON"

        fun screenFor(c: Context, id: Int): Screen {
            val cfg = Repo.config(c, id) ?: WidgetConfig("hoje", null)
            return if (Repo.session(c) == null) Screen("Life Hub", empty = "Toque aqui para entrar na sua conta do Life Hub.")
            else screen(cfg.kind, cfg.ref, Repo.data(c), Repo.resumo(c), LocalDate.now())
        }

        private fun flags(mutable: Boolean = false) =
            PendingIntent.FLAG_UPDATE_CURRENT or (if (mutable) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE)

        fun draw(c: Context, mgr: AppWidgetManager, id: Int) {
            val cfg = Repo.config(c, id) ?: WidgetConfig("hoje", null)
            val s = screenFor(c, id)
            val logged = Repo.session(c) != null
            val v = RemoteViews(c.packageName, R.layout.widget)

            v.setTextViewText(R.id.title, s.title)
            val sub = Repo.lastError(c)?.takeIf { logged } ?: s.subtitle
            v.setTextViewText(R.id.subtitle, sub)
            v.setViewVisibility(R.id.subtitle, if (sub.isEmpty()) View.GONE else View.VISIBLE)

            // Título: abre o Life Hub na página certa (ou a tela de entrar na conta).
            val open = if (!logged) Intent(c, ConfigActivity::class.java).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
            else Intent(c, MainActivity::class.java).putExtra("path", kind(cfg.kind)?.path ?: "painel")
            val openPi = PendingIntent.getActivity(c, id * 10 + 1, open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags())
            v.setOnClickPendingIntent(R.id.title, openPi)
            v.setOnClickPendingIntent(R.id.empty, openPi)
            v.setOnClickPendingIntent(R.id.big_box, openPi)
            v.setOnClickPendingIntent(R.id.image, openPi)

            v.setOnClickPendingIntent(
                R.id.refresh,
                PendingIntent.getBroadcast(c, id * 10 + 2, Intent(c, LifeHubWidget::class.java).setAction(ACTION_REFRESH), flags()),
            )

            // Lista (linhas com marcar/desmarcar).
            val hasRows = s.rows.isNotEmpty()
            v.setViewVisibility(R.id.list, if (hasRows) View.VISIBLE else View.GONE)
            if (hasRows) {
                val svc = Intent(c, RowsService::class.java)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                svc.data = Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME))
                @Suppress("DEPRECATION")
                v.setRemoteAdapter(R.id.list, svc)
                val tap = Intent(c, LifeHubWidget::class.java).setAction(ACTION_TAP).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                v.setPendingIntentTemplate(R.id.list, PendingIntent.getBroadcast(c, id * 10 + 3, tap, flags(mutable = true)))
            }

            val showEmpty = !hasRows && s.big == null && s.image == null && s.empty != null
            v.setViewVisibility(R.id.empty, if (showEmpty) View.VISIBLE else View.GONE)
            v.setTextViewText(R.id.empty, s.empty ?: "")

            v.setViewVisibility(R.id.big_box, if ((s.big != null || s.bigIcon != null) && !hasRows) View.VISIBLE else View.GONE)
            v.setViewVisibility(R.id.big_icon, if (s.bigIcon == "sol") View.VISIBLE else View.GONE)
            v.setViewVisibility(R.id.big, if (s.big != null) View.VISIBLE else View.GONE)
            v.setTextViewText(R.id.big, s.big ?: "")
            v.setTextViewText(R.id.big_sub, s.bigSub ?: "")

            // Imagem: foto do dia ou o ano do tracker.
            val bmp = when (s.image) {
                "photo" -> Repo.photo(c)
                "tracker" -> s.tracker?.let { trackerBitmap(it, LocalDate.now()) }
                else -> null
            }
            v.setViewVisibility(R.id.image, if (bmp != null) View.VISIBLE else View.GONE)
            if (bmp != null) v.setImageViewBitmap(R.id.image, bmp)
            if (s.image == "photo" && bmp == null && !hasRows) {
                v.setViewVisibility(R.id.empty, View.VISIBLE)
                v.setTextViewText(R.id.empty, "A foto aparece aqui depois de sincronizar. Toque para abrir a Foto do dia.")
            }

            // Botões de baixo.
            v.setViewVisibility(R.id.buttons, if (s.buttons.isEmpty()) View.GONE else View.VISIBLE)
            listOf(R.id.b1, R.id.b2).forEachIndexed { i, bid ->
                val b = s.buttons.getOrNull(i)
                v.setViewVisibility(bid, if (b == null) View.GONE else View.VISIBLE)
                if (b == null) return@forEachIndexed
                v.setTextViewText(bid, b.label)
                v.setInt(bid, "setBackgroundResource", if (b.on) R.drawable.button_on else R.drawable.button_bg)
                v.setTextColor(bid, c.getColor(if (b.on) R.color.accent_dark else R.color.text))
                val pi = when (b.action) {
                    "inbox" -> PendingIntent.getActivity(
                        c, id * 10 + 4,
                        Intent(c, InboxActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
                        flags(),
                    )
                    "tracker" -> PendingIntent.getActivity(
                        c, id * 10 + 5,
                        Intent(c, TrackerActivity::class.java).putExtra("tracker", b.arg)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
                        flags(),
                    )
                    else -> PendingIntent.getBroadcast(
                        c, id * 10 + 6 + i,
                        Intent(c, LifeHubWidget::class.java).setAction(ACTION_BUTTON)
                            .putExtra("action", b.action).putExtra("arg", b.arg),
                        flags(),
                    )
                }
                v.setOnClickPendingIntent(bid, pi)
            }

            mgr.updateAppWidget(id, v)
            if (hasRows) {
                @Suppress("DEPRECATION")
                mgr.notifyAppWidgetViewDataChanged(id, R.id.list)
            }
        }

        /** O ano do tracker em quadradinhos: uma linha por mês, uma coluna por dia, e a legenda embaixo. */
        fun trackerBitmap(t: TrackerView, today: LocalDate): Bitmap {
            val cell = 18f
            val gap = 3f
            val left = 30f
            val top = 4f
            val legendH = 30f * ((t.states.size + 2) / 3)
            val w = (left + 31 * (cell + gap)).toInt()
            val h = (top + 12 * (cell + gap) + 8 + legendH).toInt()
            val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            val p = Paint(Paint.ANTI_ALIAS_FLAG)
            val txt = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#CDB2C8"); textSize = 16f }
            val months = listOf("J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D")
            val colors = t.states.associate { it.id to runCatching { Color.parseColor(it.color) }.getOrDefault(Color.GRAY) }
            for (m in 0 until 12) {
                val y = top + m * (cell + gap)
                cv.drawText(months[m], 6f, y + cell - 4, txt)
                val len = java.time.YearMonth.of(today.year, m + 1).lengthOfMonth()
                for (d in 1..len) {
                    val x = left + (d - 1) * (cell + gap)
                    val day = LocalDate.of(today.year, m + 1, d)
                    val state = t.days[day.toString()]
                    p.style = Paint.Style.FILL
                    p.color = when {
                        state != null -> colors[state] ?: Color.GRAY
                        day.isAfter(today) -> Color.parseColor("#1FFFFFFF")
                        else -> Color.parseColor("#3DFFFFFF")
                    }
                    val r = RectF(x, y, x + cell, y + cell)
                    cv.drawRoundRect(r, 4f, 4f, p)
                    if (day == today) {
                        p.style = Paint.Style.STROKE
                        p.strokeWidth = 2.5f
                        p.color = Color.parseColor("#F2C96B")
                        cv.drawRoundRect(r, 4f, 4f, p)
                    }
                }
            }
            // Legenda: cor + o que significa (3 por linha).
            val colW = (w - left) / 3f
            t.states.forEachIndexed { i, st ->
                val x = left + (i % 3) * colW
                val y = top + 12 * (cell + gap) + 8 + (i / 3) * 30f
                p.style = Paint.Style.FILL
                p.color = colors[st.id] ?: Color.GRAY
                cv.drawRoundRect(RectF(x, y + 3, x + 16, y + 19), 4f, 4f, p)
                val n = t.days.count { (k, v) -> v == st.id && k.startsWith("${today.year}-") }
                cv.drawText("${st.label} · $n", x + 22, y + 16, txt)
            }
            return bmp
        }
    }

    override fun onUpdate(c: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) draw(c, mgr, id)
        val pending: PendingResult? = goAsync()
        Repo.refresh(c) { pending?.finish() }
    }

    override fun onDeleted(c: Context, ids: IntArray) {
        for (id in ids) Repo.deleteConfig(c, id)
    }

    override fun onReceive(c: Context, intent: Intent) {
        super.onReceive(c, intent)
        val today = LocalDate.now()
        when (intent.action) {
            ACTION_REFRESH -> {
                val pending: PendingResult? = goAsync()
                Repo.refresh(c) { pending?.finish() }
            }
            ACTION_TAP -> {
                val a = intent.getStringExtra("a") ?: return
                val b = intent.getStringExtra("b")
                when (intent.getStringExtra("act")) {
                    "entry" -> Repo.change(c) { flipEntry(it, a) }
                    "habit" -> Repo.change(c) { toggleHabit(it, a, today) }
                    "list" -> if (b != null) Repo.change(c) { toggleListItem(it, a, b, today) }
                }
            }
            ACTION_BUTTON -> when (intent.getStringExtra("action")) {
                "pause" -> intent.getStringExtra("arg")?.let { k -> Repo.change(c) { togglePause(it, today, k, Repo.nowIso()) } }
            }
        }
    }
}
