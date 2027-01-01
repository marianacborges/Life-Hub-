package app.lifehub.widget

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import app.lifehub.core.flipEntry
import app.lifehub.core.upcomingReminders
import org.json.JSONObject
import java.time.ZoneId

/**
 * Avisos do planner pelo próprio app, sem depender do Chrome.
 * A cada sincronização, o app agenda no Android os avisos das próximas 48 horas (mesmas regras
 * e mesmo `tag` do servidor); na hora, mostra a notificação com "Feito". Um serviço do Android
 * sincroniza a cada 15 minutos, para pegar o que foi criado em outro aparelho.
 */
object Notifier {
    const val CHANNEL = "lembretes"
    private const val HORIZON = 48 * 3_600_000L
    private const val JOB_ID = 4201

    private fun prefs(c: Context) = c.getSharedPreferences("lifehub", Context.MODE_PRIVATE)

    fun enabled(c: Context) = prefs(c).getBoolean("notify_on", true)
    fun setEnabled(c: Context, on: Boolean) {
        prefs(c).edit().putBoolean("notify_on", on).apply()
        reschedule(c, Repo.data(c))
    }

    fun ensureChannel(c: Context) {
        val nm = c.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL) == null)
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL, "Avisos do planner", NotificationManager.IMPORTANCE_HIGH)
                    .apply { description = "Compromissos e tarefas com \"Avisar\"" },
            )
    }

    /** Cancela os avisos agendados e agenda de novo a partir dos dados atuais. */
    fun reschedule(c: Context, data: JSONObject?) {
        runCatching { doReschedule(c, data) }
    }

    private fun doReschedule(c: Context, data: JSONObject?) {
        val app = c.applicationContext
        val am = app.getSystemService(AlarmManager::class.java)
        val old = prefs(app).getStringSet("alarms", emptySet()) ?: emptySet()
        for (tag in old) am.cancel(alarmIntent(app, tag, null, null))
        val now = System.currentTimeMillis()
        val list = if (data == null || Repo.session(app) == null || !enabled(app)) emptyList()
        else upcomingReminders(data, ZoneId.systemDefault(), now, now + HORIZON)
        val exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
        for (r in list) {
            val pi = alarmIntent(app, r.tag, r.title, r.body)
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pi)
        }
        prefs(app).edit().putStringSet("alarms", list.map { it.tag }.toSet()).apply()
        if (list.isNotEmpty() || enabled(app)) startPeriodicSync(app)
    }

    private fun alarmIntent(c: Context, tag: String, title: String?, body: String?): PendingIntent =
        PendingIntent.getBroadcast(
            c, tag.hashCode(),
            Intent(c, ReminderReceiver::class.java).setAction("app.lifehub.widget.AVISO").setData(android.net.Uri.parse("lifehub://aviso/" + android.net.Uri.encode(tag)))
                .putExtra("tag", tag).putExtra("title", title).putExtra("body", body),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

    fun startPeriodicSync(c: Context) = runCatching {
        val js = c.getSystemService(JobScheduler::class.java)
        if (js.getPendingJob(JOB_ID) != null) return@runCatching
        js.schedule(
            JobInfo.Builder(JOB_ID, ComponentName(c, SyncJob::class.java))
                .setPeriodic(15 * 60_000L)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build(),
        )
    }.let { }

    /** Mostra o aviso (chamado na hora marcada). */
    fun show(c: Context, tag: String, title: String, body: String) {
        if (!enabled(c)) return
        ensureChannel(c)
        val id = tag.hashCode()
        val open = PendingIntent.getActivity(
            c, id, Intent(c, MainActivity::class.java).putExtra("path", "planner").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val done = PendingIntent.getBroadcast(
            c, id, Intent(c, ReminderReceiver::class.java).setAction("app.lifehub.widget.FEITO").putExtra("tag", tag),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val n = android.app.Notification.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_notify)
            .setColor(c.getColor(R.color.accent))
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(open)
            .setCategory(android.app.Notification.CATEGORY_REMINDER)
            .addAction(android.app.Notification.Action.Builder(null, "Feito", done).build())
            .build()
        runCatching { c.getSystemService(NotificationManager::class.java).notify(tag, 1, n) }
    }
}

/** Alarme de um aviso, botão "Feito", celular ligado, fuso ou hora mudados. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        when (i.action) {
            "app.lifehub.widget.AVISO" -> {
                val tag = i.getStringExtra("tag") ?: return
                Notifier.show(c, tag, i.getStringExtra("title") ?: "Life Hub", i.getStringExtra("body") ?: "")
            }
            "app.lifehub.widget.FEITO" -> {
                val tag = i.getStringExtra("tag") ?: return
                c.getSystemService(NotificationManager::class.java).cancel(tag, 1)
                Repo.change(c) { flipEntry(it, tag.substringBefore("|")) }
            }
            else -> {
                // Celular reiniciou, ou mudou a hora / o fuso: agenda de novo e sincroniza.
                Notifier.reschedule(c, Repo.data(c))
                val pending: PendingResult? = goAsync()
                Repo.refresh(c) { pending?.finish() }
            }
        }
    }
}

/** Sincroniza de tempos em tempos (o Android decide o momento exato, a cada ~15 min). */
class SyncJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        if (Repo.session(this) == null) return false
        Repo.refresh(this) { jobFinished(params, false) }
        return true
    }

    override fun onStopJob(params: JobParameters) = true
}
