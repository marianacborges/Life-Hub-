package app.lifehub.widget

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import app.lifehub.core.setTrackerDay
import app.lifehub.core.trackers
import java.time.LocalDate

/** "Registrar hoje" do habit tracker: escolher a cor (e o que ela significa). */
class TrackerActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra("tracker")
        val data = Repo.data(this)
        val t = data?.let { trackers(it).firstOrNull { x -> x.id == id } }
        if (t == null) { finish(); return }
        val today = LocalDate.now()
        val now = t.days[today.toString()]

        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(20), dp(20), dp(16)) }
        box.addView(TextView(this).apply {
            text = "${t.emoji} ${t.name}".trim(); textSize = 20f; typeface = Typeface.DEFAULT_BOLD; setTextColor(getColor(R.color.text))
        })
        box.addView(TextView(this).apply { text = "Como foi hoje?"; textSize = 14f; setTextColor(getColor(R.color.muted)); setPadding(0, dp(2), 0, dp(10)) })
        for (st in t.states) {
            box.addView(row(st.label, runCatching { Color.parseColor(st.color) }.getOrDefault(Color.GRAY), st.id == now) {
                Repo.change(this) { d -> setTrackerDay(d, t.id, today, st.id, Repo.nowIso()) }
                finish()
            })
        }
        if (now != null) box.addView(row("Apagar o registro de hoje", null, false) {
            Repo.change(this) { d -> setTrackerDay(d, t.id, today, null, Repo.nowIso()) }
            finish()
        })
        setContentView(ScrollView(this).apply { addView(box) })
    }

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun row(label: String, swatch: Int?, on: Boolean, click: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply {
            setColor(getColor(if (on) R.color.line else R.color.card)); cornerRadius = dp(14).toFloat()
            setStroke(dp(1), getColor(if (on) R.color.accent else R.color.line))
        }
        setPadding(dp(14), dp(12), dp(14), dp(12))
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(6) }
        contentDescription = label + if (on) ", registrado hoje" else ""
        if (swatch != null) addView(TextView(this@TrackerActivity).apply {
            background = GradientDrawable().apply { setColor(swatch); cornerRadius = dp(5).toFloat() }
        }, LinearLayout.LayoutParams(dp(22), dp(22)).apply { marginEnd = dp(12) })
        addView(TextView(this@TrackerActivity).apply {
            text = label; textSize = 16f; setTextColor(getColor(R.color.text)); if (on) typeface = Typeface.DEFAULT_BOLD
        }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        if (on) addView(TextView(this@TrackerActivity).apply { text = "✓"; textSize = 18f; setTextColor(getColor(R.color.accent)) })
        setOnClickListener { click() }
    }
}
