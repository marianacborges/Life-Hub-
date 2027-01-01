package app.lifehub.core

import org.json.JSONArray
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.ChronoUnit

/*
 * Regras do Life Hub em Kotlin, para o widget do Android.
 * Espelham as do site (arquivos em src/lib do site) e leem o mesmo JSON salvo em `life_hub_state.data`.
 * Tudo aqui é puro: recebe os dados e a data de hoje, devolve o que mostrar.
 * O teste `ParityTest` confere, com o mesmo exemplo, que os números batem com os do site.
 */

/* ------------------------------ ajudas ------------------------------ */

internal fun JSONObject.arr(key: String): List<JSONObject> {
    val a = optJSONArray(key) ?: return emptyList()
    return (0 until a.length()).mapNotNull { a.optJSONObject(it) }
}

internal fun JSONObject.str(key: String): String? =
    if (!has(key) || isNull(key)) null else optString(key, "").takeIf { it.isNotEmpty() }

internal fun JSONObject.strings(key: String): List<String> {
    val a = optJSONArray(key) ?: return emptyList()
    return (0 until a.length()).mapNotNull { a.optString(it, "").takeIf { s -> s.isNotEmpty() } }
}

private fun JSONObject.intOrNull(key: String): Int? =
    if (!has(key) || isNull(key)) null else optInt(key)

fun iso(d: LocalDate): String = d.toString()
fun date(s: String): LocalDate = LocalDate.parse(s.take(10))

/** Domingo = 0 … sábado = 6, como `getDay()` no JavaScript. */
private fun jsDay(d: LocalDate): Int = d.dayOfWeek.value % 7

private fun startOfWeek(d: LocalDate): LocalDate = d.minusDays(((d.dayOfWeek.value - DayOfWeek.MONDAY.value + 7) % 7).toLong())

/* ------------------------------ planner ------------------------------ */

data class Entry(
    /** `id` do item ou `id@AAAA-MM-DD` nas repetições (igual ao site). */
    val id: String,
    val seriesId: String,
    val title: String,
    val time: String?,
    val area: String?,
    val done: Boolean,
    val priority: Int?,
    val createdAt: String,
)

fun occursOn(it: JSONObject, day: LocalDate): Boolean {
    val start = date(it.getString("date"))
    if (day.isBefore(start)) return false
    val r = it.optJSONObject("repeat") ?: return day == start
    r.str("until")?.let { if (day.isAfter(date(it))) return false }
    if (it.strings("skip_dates").contains(iso(day))) return false
    val daysArr = r.optJSONArray("days")
    val days = if (daysArr != null && daysArr.length() > 0) (0 until daysArr.length()).map { daysArr.getInt(it) } else listOf(jsDay(start))
    return when (r.optString("freq")) {
        "daily" -> true
        "weekdays" -> jsDay(day) in 1..5
        "weekly" -> jsDay(day) in days
        "biweekly" -> {
            val weeks = ChronoUnit.DAYS.between(startOfWeek(start), startOfWeek(day)) / 7
            weeks % 2 == 0L && jsDay(day) in days
        }
        "monthly" -> day.dayOfMonth == start.dayOfMonth
        "yearly" -> day.dayOfMonth == start.dayOfMonth && day.month == start.month
        else -> false
    }
}

private fun priorityRank(p: Int?) = if (p in 1..3) p!! else 4

/** Mesma ordem do site: com horário por hora (prioridade desempata); sem horário por prioridade. */
fun sortEntries(list: List<Entry>): List<Entry> = list.sortedWith { a, b ->
    when {
        a.time != null && b.time != null -> a.time.compareTo(b.time).takeIf { it != 0 } ?: (priorityRank(a.priority) - priorityRank(b.priority))
        a.time != null -> -1
        b.time != null -> 1
        else -> (priorityRank(a.priority) - priorityRank(b.priority)).takeIf { it != 0 } ?: a.createdAt.compareTo(b.createdAt)
    }
}

fun entriesOn(data: JSONObject, day: LocalDate): List<Entry> {
    val out = mutableListOf<Entry>()
    for (it in data.arr("planner_items")) {
        if (!occursOn(it, day)) continue
        val recurring = it.optJSONObject("repeat") != null
        val id = it.getString("id")
        out += Entry(
            id = if (recurring) "$id@${iso(day)}" else id,
            seriesId = id,
            title = it.optString("title"),
            time = it.str("time"),
            area = it.str("area"),
            done = if (recurring) it.strings("done_dates").contains(iso(day)) else it.optBoolean("done"),
            priority = it.intOrNull("priority"),
            createdAt = it.optString("created_at"),
        )
    }
    return sortEntries(out)
}

/** Datas do calendário (aniversários, feriados…) daquele dia. */
fun eventsOn(data: JSONObject, day: LocalDate): List<String> = data.arr("planner_events").filter { ev ->
    val start = date(ev.getString("date"))
    when {
        day.isBefore(start) -> false
        ev.str("repeat") == null -> day == start
        ev.str("repeat") == "weekly" -> day.dayOfWeek == start.dayOfWeek
        ev.str("repeat") == "monthly" -> day.dayOfMonth == start.dayOfMonth
        else -> day.dayOfMonth == start.dayOfMonth && day.month == start.month
    }
}.map { it.optString("title") }

/* ------------------------------ pausas e hábitos ------------------------------ */

fun pauseDays(data: JSONObject): Map<String, String> = data.arr("pause_days")
    .filter { it.str("id")?.matches(Regex("\\d{4}-\\d{2}-\\d{2}")) == true && it.str("kind") in setOf("doente", "compromisso") }
    .associate { it.getString("id") to it.getString("kind") }

/** Ofensiva com dias de pausa: feito soma, pausa sem marcação é pulada, falta zera; hoje ainda não acabou. */
fun streakWithPauses(done: Set<String>, pauses: Set<String>, today: LocalDate): Int {
    var day = if (done.contains(iso(today))) today else today.minusDays(1)
    val first = done.minOrNull() ?: return 0
    var streak = 0
    while (iso(day) >= first) {
        when {
            done.contains(iso(day)) -> streak++
            !pauses.contains(iso(day)) -> return streak
        }
        day = day.minusDays(1)
    }
    return streak
}

data class HabitRow(val id: String, val name: String, val area: String?, val doneToday: Boolean, val streak: Int, val pauseExempt: Boolean)

fun habitsToday(data: JSONObject, today: LocalDate): List<HabitRow> {
    val pauses = pauseDays(data).keys
    val logs = data.arr("logs")
    return data.arr("habits").map { h ->
        val id = h.getString("id")
        val days = logs.filter { it.optString("habit_id") == id }.map { it.optString("day") }.toSet()
        val exempt = h.optBoolean("pause_exempt", false)
        HabitRow(id, h.optString("name"), h.str("area"), days.contains(iso(today)), streakWithPauses(days, if (exempt) emptySet() else pauses, today), exempt)
    }
}

/* ------------------------------ Hoje ------------------------------ */

data class TodayView(
    val entries: List<Entry>,
    val habits: List<HabitRow>,
    val events: List<String>,
    /** "doente", "compromisso" ou null. */
    val pause: String?,
    val done: Int,
    val total: Int,
) {
    val missing get() = total - done
}

fun today(data: JSONObject, today: LocalDate): TodayView {
    val entries = entriesOn(data, today)
    val habits = habitsToday(data, today)
    val pause = pauseDays(data)[iso(today)]
    // Dia de pausa: hábito não feito fica neutro (sai do anel), como no site.
    val counted = if (pause != null) habits.filter { it.doneToday || it.pauseExempt } else habits
    return TodayView(
        entries = entries,
        habits = habits,
        events = eventsOn(data, today),
        pause = pause,
        done = entries.count { it.done } + counted.count { it.doneToday },
        total = entries.size + counted.size,
    )
}

/** Agenda dos próximos 7 dias, começando hoje. */
fun week(data: JSONObject, today: LocalDate): List<Pair<LocalDate, List<Entry>>> =
    (0L until 7L).map { today.plusDays(it) }.map { it to entriesOn(data, it) }

/* ------------------------------ listas ------------------------------ */

data class ListItem(val id: String, val text: String, val checked: Boolean, val qty: String?)
data class ListView(val id: String, val title: String, val reminders: Boolean, val items: List<ListItem>)

fun lists(data: JSONObject, today: LocalDate): List<ListView> = data.arr("checklists").map { l ->
    val daily = l.optString("kind", "reset") == "diario"
    ListView(
        id = l.getString("id"),
        title = l.optString("title"),
        reminders = l.optString("group") == "lembretes",
        items = l.arr("items").map { i ->
            val done = i.optBoolean("done")
            ListItem(
                i.getString("id"),
                i.optString("text"),
                if (daily) done && i.str("done_on") == iso(today) else done,
                if (l.optBoolean("sectioned")) i.str("qty") else null,
            )
        },
    )
}

/* ------------------------------ habit tracker ------------------------------ */

data class TrackerState(val id: String, val label: String, val color: String)
data class TrackerView(val id: String, val name: String, val emoji: String, val states: List<TrackerState>, val days: Map<String, String>)

fun trackers(data: JSONObject): List<TrackerView> {
    val byTracker = data.arr("tracker_days").groupBy { it.optString("tracker") }
    return data.arr("trackers").map { t ->
        val id = t.getString("id")
        TrackerView(
            id, t.optString("name"), t.optString("emoji"),
            t.arr("states").map { TrackerState(it.getString("id"), it.optString("label"), it.optString("color", "#7fbf8a")) },
            byTracker[id].orEmpty().associate { it.optString("date") to it.optString("state") },
        )
    }
}

/* ------------------------------ metas, contagens, vitórias, leituras ------------------------------ */

data class GoalRow(val id: String, val title: String, val percent: Int)

fun goalsInFocus(data: JSONObject): List<GoalRow> {
    val steps = data.arr("steps").groupBy { it.optString("goal_id") }
    return data.arr("goals").filter { it.optString("status") == "ativa" }.map { g ->
        val s = steps[g.getString("id")].orEmpty()
        GoalRow(g.getString("id"), g.optString("title"), if (s.isEmpty()) 0 else Math.round(s.count { it.optBoolean("done") } * 100.0 / s.size).toInt())
    }
}

data class CountdownRow(val id: String, val label: String, val daysLeft: Int, val beforeStart: Boolean, val ended: Boolean)

fun countdowns(data: JSONObject, today: LocalDate): List<CountdownRow> = data.arr("countdowns")
    .filter { !it.optBoolean("hidden", false) }
    .map { c ->
        val first = date(c.getString("start_date"))
        val last = date(c.getString("end_date"))
        val before = today.isBefore(first)
        CountdownRow(
            c.getString("id"), c.optString("label"),
            maxOf(0L, ChronoUnit.DAYS.between(today, if (before) first else last)).toInt(),
            before, last.isBefore(today),
        )
    }
    .sortedWith(compareBy<CountdownRow> { it.ended }.thenBy { it.daysLeft })

data class Victories(val year: Int, val count: Int, val lastTitle: String?)

fun victories(data: JSONObject, year: Int): Victories {
    val done = data.arr("goals").filter { it.optString("status") == "concluida" && it.str("completed_at")?.startsWith("$year") == true }
        .sortedByDescending { it.optString("completed_at") }
    return Victories(year, done.size, done.firstOrNull()?.optString("title"))
}

data class Reading(val reading: List<String>, val finishedThisYear: Int, val goalBooks: Int)

fun reading(data: JSONObject, year: Int): Reading {
    val books = data.arr("books")
    return Reading(
        reading = books.filter { it.optString("status") == "lendo" }.map { it.optString("title") },
        finishedThisYear = books.count { it.optString("status") == "concluido" && it.str("end")?.startsWith("$year") == true },
        goalBooks = data.optJSONObject("book_settings")?.optInt("goal_books", 0) ?: 0,
    )
}

/** A foto do dia de hoje (ou a mais recente) e a legenda: (data, versão, legenda). */
fun latestPhoto(data: JSONObject, today: LocalDate): Triple<String, String, String?>? = data.arr("day_photos")
    .filter { it.str("v") != null && it.optString("id") <= iso(today) }
    .maxByOrNull { it.optString("id") }
    ?.let { Triple(it.getString("id"), it.getString("v"), it.str("caption")) }

/* ------------------------------ mandarim ------------------------------ */

data class Word(val zh: String, val pinyin: String, val pt: String)

/** Mesma escolha do site: um hash da data sobre as palavras da lição. */
fun wordOfTheDay(resumo: JSONObject?, today: LocalDate): Word? {
    val words = resumo?.arr("palavras").orEmpty().filter { it.optString("zh").isNotEmpty() }
    if (words.isEmpty()) return null
    var h = 0L
    for (c in iso(today)) h = (h * 31 + c.code) and 0xffffffffL
    val w = words[(h % words.size).toInt()]
    return Word(w.optString("zh"), w.optString("pinyin"), w.optString("pt"))
}

fun nextStepLine(resumo: JSONObject?): String {
    val p = resumo?.optJSONObject("proximo") ?: return "Abra o app de estudo"
    val licao = p.optJSONObject("licao")
    return when (p.optString("tipo")) {
        "pinyin" -> "Preparação: pinyin antes da lição 1"
        "prova" -> {
            val pr = p.optJSONObject("prova")
            "Prova simulada" + (pr?.intOrNull("nivel")?.let { " · HSK $it" } ?: "") + (pr?.intOrNull("numero")?.let { " · nº $it" } ?: "")
        }
        "fim" -> "Nível" + (licao?.intOrNull("nivel")?.let { " HSK $it" } ?: "") + " concluído — escolha o próximo no app de estudo"
        else -> {
            val passo = p.optJSONObject("passo")
            listOfNotNull(
                licao?.intOrNull("nivel")?.let { "HSK $it" },
                licao?.intOrNull("numero")?.let { "Lição $it" },
                if (passo?.intOrNull("numero") != null && passo.intOrNull("total") != null) "Passo ${passo.getInt("numero")} de ${passo.getInt("total")}" else null,
                passo?.str("nome"),
            ).joinToString(" · ")
        }
    }
}

/* ------------------------------ gravações ------------------------------ */
/*
 * Cada gravação recebe uma cópia dos dados e a muda no lugar, do mesmo jeito que o site.
 * Quem chama envia a cópia para a nuvem com a versão lida (se outro aparelho gravou antes, lê de novo e repete).
 */

/** Marca/desmarca um compromisso ou tarefa; `id@dia` marca só aquele dia da repetição. Devolve o novo estado. */
fun flipEntry(data: JSONObject, entryId: String): Boolean {
    val series = entryId.substringBefore("@")
    val day = entryId.substringAfter("@", "").ifEmpty { null }
    val it = data.arr("planner_items").firstOrNull { it.optString("id") == series } ?: return false
    if (day != null && it.optJSONObject("repeat") != null) {
        val set = it.strings("done_dates").toMutableSet()
        val now = set.add(day) || run { set.remove(day); false }
        it.put("done_dates", JSONArray(set.toList()))
        return now
    }
    val now = !it.optBoolean("done")
    it.put("done", now)
    return now
}

fun toggleHabit(data: JSONObject, habitId: String, day: LocalDate): Boolean {
    val logs = data.optJSONArray("logs") ?: JSONArray().also { data.put("logs", it) }
    for (i in 0 until logs.length()) {
        val l = logs.optJSONObject(i) ?: continue
        if (l.optString("habit_id") == habitId && l.optString("day") == iso(day)) {
            logs.remove(i)
            return false
        }
    }
    logs.put(JSONObject().put("habit_id", habitId).put("day", iso(day)))
    return true
}

fun toggleListItem(data: JSONObject, listId: String, itemId: String, today: LocalDate): Boolean {
    val l = data.arr("checklists").firstOrNull { it.optString("id") == listId } ?: return false
    val item = l.arr("items").firstOrNull { it.optString("id") == itemId } ?: return false
    val daily = l.optString("kind", "reset") == "diario"
    val checked = if (daily) item.optBoolean("done") && item.str("done_on") == iso(today) else item.optBoolean("done")
    val now = !checked
    item.put("done", now)
    item.put("done_on", if (now) iso(today) else JSONObject.NULL)
    return now
}

fun setTrackerDay(data: JSONObject, trackerId: String, day: LocalDate, stateId: String?, nowIso: String) {
    val days = data.optJSONArray("tracker_days") ?: JSONArray().also { data.put("tracker_days", it) }
    val id = "$trackerId:${iso(day)}"
    for (i in 0 until days.length()) {
        val x = days.optJSONObject(i) ?: continue
        if (x.optString("id") == id) {
            if (stateId == null) days.remove(i) else x.put("state", stateId).put("updated_at", nowIso)
            return
        }
    }
    if (stateId != null)
        days.put(JSONObject().put("id", id).put("tracker", trackerId).put("date", iso(day)).put("state", stateId).put("updated_at", nowIso))
}

/** Botão rápido da pausa: marca o tipo; tocar de novo no mesmo tipo desfaz; o outro tipo troca. */
fun togglePause(data: JSONObject, day: LocalDate, kind: String, nowIso: String): String? {
    val arr = data.optJSONArray("pause_days") ?: JSONArray().also { data.put("pause_days", it) }
    for (i in 0 until arr.length()) {
        val p = arr.optJSONObject(i) ?: continue
        if (p.optString("id") == iso(day)) {
            if (p.optString("kind") == kind) {
                arr.remove(i); return null
            }
            p.put("kind", kind).put("updated_at", nowIso)
            return kind
        }
    }
    arr.put(JSONObject().put("id", iso(day)).put("kind", kind).put("updated_at", nowIso))
    return kind
}

/* ------------------------------ avisos do planner ------------------------------ */

/** Um aviso do planner. `tag` = `<id do dia>|<hora em ms>`, o mesmo do servidor e do site. */
data class Reminder(val tag: String, val at: Long, val title: String, val body: String) {
    /** O id do compromisso (ou `id@dia` nas repetições), para o botão "Feito". */
    val entryId get() = tag.substringBefore("|")
}

/**
 * Avisos com hora entre `fromMs` (exclusivo) e `toMs` (inclusivo), no fuso do aparelho.
 * Mesmas regras de `dueReminders` (supabase/functions/send-reminders/core.ts): só com "Avisar",
 * só se os avisos estiverem ligados, sem os já feitos, tarefa sem horário avisa às 09:00.
 */
fun upcomingReminders(data: JSONObject, zone: java.time.ZoneId, fromMs: Long, toMs: Long): List<Reminder> {
    if (data.optJSONObject("planner_settings")?.optBoolean("alerts_enabled", false) != true) return emptyList()
    val today = java.time.Instant.ofEpochMilli(fromMs).atZone(zone).toLocalDate()
    val out = mutableListOf<Reminder>()
    var day = today.minusDays(1)
    val last = java.time.Instant.ofEpochMilli(toMs).atZone(zone).toLocalDate().plusDays(3)
    while (!day.isAfter(last)) {
        for (it in data.arr("planner_items")) {
            if (!it.has("alert") || it.isNull("alert") || !occursOn(it, day)) continue
            val alert = it.optInt("alert")
            val recurring = it.optJSONObject("repeat") != null
            val done = if (recurring) it.strings("done_dates").contains(iso(day)) else it.optBoolean("done")
            if (done) continue
            val time = it.str("time")
            val (h, m) = (time ?: "09:00").split(":").map { p -> p.toInt() }
            val at = day.atTime(h, m).atZone(zone).toInstant().toEpochMilli() - alert * 60_000L
            if (at <= fromMs || at > toMs) continue
            val id = if (recurring) "${it.getString("id")}@${iso(day)}" else it.getString("id")
            val alertDay = java.time.Instant.ofEpochMilli(at).atZone(zone).toLocalDate()
            val `when` = when {
                alert == 0 -> "Agora"
                time != null -> (if (day == alertDay) "Hoje" else "%02d/%02d".format(day.dayOfMonth, day.monthValue)) + " às $time"
                else -> "Lembrete do planner"
            }
            val notes = it.optString("notes")
            out += Reminder("$id|$at", at, it.optString("title"), if (notes.isNotEmpty()) "$`when` · $notes" else `when`)
        }
        day = day.plusDays(1)
    }
    return out.sortedBy { it.at }
}
