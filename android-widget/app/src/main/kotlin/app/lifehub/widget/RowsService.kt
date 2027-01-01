package app.lifehub.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import app.lifehub.core.Row

/** Linhas da lista do widget (compromissos, hábitos, itens de lista…). */
class RowsService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory =
        Factory(applicationContext, intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0))

    private class Factory(private val c: Context, private val id: Int) : RemoteViewsFactory {
        private var rows: List<Row> = emptyList()

        override fun onCreate() {}
        override fun onDataSetChanged() {
            rows = LifeHubWidget.screenFor(c, id).rows
        }
        override fun onDestroy() {}
        override fun getCount() = rows.size
        override fun getViewTypeCount() = 3
        override fun getItemId(position: Int) = position.toLong()
        override fun hasStableIds() = false
        override fun getLoadingView(): RemoteViews? = null

        override fun getViewAt(position: Int): RemoteViews {
            val r = rows.getOrNull(position) ?: return RemoteViews(c.packageName, R.layout.row_text)
            return when (r.type) {
                "header" -> RemoteViews(c.packageName, R.layout.row_header).apply { setTextViewText(R.id.text, r.text) }
                "text" -> RemoteViews(c.packageName, R.layout.row_text).apply { setTextViewText(R.id.text, r.text) }
                else -> RemoteViews(c.packageName, R.layout.row_item).apply {
                    setTextViewText(R.id.text, r.text)
                    setTextViewText(R.id.side, r.side ?: "")
                    setViewVisibility(R.id.side, if (r.side == null) View.GONE else View.VISIBLE)
                    val checked = r.checked
                    if (checked == null) {
                        setViewVisibility(R.id.mark, View.GONE)
                    } else {
                        setViewVisibility(R.id.mark, View.VISIBLE)
                        setInt(R.id.mark, "setBackgroundResource", if (checked) R.drawable.mark_on else R.drawable.mark_off)
                        setTextViewText(R.id.mark, if (checked) "✓" else "")
                        // Feito: texto mais apagado.
                        setTextColor(R.id.text, c.getColor(if (checked) R.color.muted else R.color.text))
                    }
                    if (r.action != null) {
                        setOnClickFillInIntent(
                            R.id.row,
                            Intent().putExtra("act", r.action).putExtra("a", r.a).putExtra("b", r.b),
                        )
                    }
                }
            }
        }
    }
}
