package app.lifehub.core

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Mesmo exemplo do teste do site (src/test/widget-parity.test.ts): o site gera `expected.json`
 * e aqui o Kotlin precisa chegar aos mesmos resultados.
 */
class ParityTest {
    private fun res(name: String) = javaClass.classLoader.getResource(name)!!.readText()
    private val data get() = JSONObject(res("fixture.json"))
    private val resumo = JSONObject(res("resumo.json"))
    private val exp = JSONObject(res("expected.json"))
    private val today = LocalDate.parse("2027-01-06")

    @Test fun agendaDaSemana() {
        val ours = week(data, today)
        val theirs = exp.getJSONArray("week")
        assertEquals(theirs.length(), ours.size)
        for (i in ours.indices) {
            val t = theirs.getJSONObject(i)
            assertEquals(t.getString("day"), iso(ours[i].first))
            val te = t.getJSONArray("entries")
            assertEquals(
                (0 until te.length()).map { te.getJSONObject(it).let { e -> Triple(e.getString("id"), e.getString("title"), e.getBoolean("done")) } },
                ours[i].second.map { Triple(it.id, it.title, it.done) },
                "dia ${t.getString("day")}",
            )
        }
    }

    @Test fun habitosEOfensivas() {
        val theirs = exp.getJSONArray("habits")
        val ours = habitsToday(data, today)
        assertEquals(
            (0 until theirs.length()).map { theirs.getJSONObject(it).let { h -> Triple(h.getString("id"), h.getBoolean("doneToday"), h.getInt("streak")) } },
            ours.map { Triple(it.id, it.doneToday, it.streak) },
        )
    }

    @Test fun listas() {
        val theirs = exp.getJSONArray("lists")
        val ours = lists(data, today)
        for (i in 0 until theirs.length()) {
            val t = theirs.getJSONObject(i)
            val c = t.getJSONArray("checked")
            assertEquals((0 until c.length()).map { c.getBoolean(it) }, ours[i].items.map { it.checked }, t.getString("id"))
        }
        assertEquals("2 L", ours[1].items[0].qty)
        assertEquals(true, ours[2].reminders)
    }

    @Test fun datasDoDia() {
        val t = exp.getJSONArray("events")
        assertEquals((0 until t.length()).map { t.getString(it) }, eventsOn(data, today))
    }

    @Test fun contagens() {
        val theirs = exp.getJSONArray("countdowns")
        val ours = countdowns(data, today)
        assertEquals(
            (0 until theirs.length()).map { theirs.getJSONObject(it).let { c -> Triple(c.getString("id"), c.getInt("daysLeft"), c.getBoolean("ended")) } },
            ours.map { Triple(it.id, it.daysLeft, it.ended) },
        )
    }

    @Test fun mandarim() {
        val w = exp.getJSONObject("word")
        assertEquals(Word(w.getString("zh"), w.getString("pinyin"), w.getString("pt")), wordOfTheDay(resumo, today))
        assertEquals(exp.getString("nextStep"), nextStepLine(resumo))
    }

    @Test fun gravacoes() {
        val d = data
        flipEntry(d, "p-rep@2027-01-06")
        flipEntry(d, "p-simples")
        togglePause(d, today, "doente", "agora")
        setTrackerDay(d, "t1", today, "s2", "agora")
        val a = exp.getJSONObject("afterWrites")
        val rep = d.arr("planner_items").first { it.getString("id") == "p-rep" }.strings("done_dates").toSet()
        val expRep = a.getJSONArray("repDone").let { arr -> (0 until arr.length()).map { arr.getString(it) }.toSet() }
        assertEquals(expRep, rep)
        assertEquals(a.getBoolean("simpleDone"), d.arr("planner_items").first { it.getString("id") == "p-simples" }.getBoolean("done"))
        assertEquals(a.getString("pause"), pauseDays(d)[iso(today)])
        assertEquals(a.getString("trackerState"), trackers(d)[0].days[iso(today)])
    }

    @Test fun hojeNoAnel() {
        val v = today(data, today)
        // 5 itens (1 feito) + 3 hábitos (1 feito) = 2 de 8; sem pausa hoje.
        assertEquals(8, v.total)
        assertEquals(2, v.done)
        assertEquals(listOf("Aniversário da Ana", "Reunião"), v.events)
        // Com pausa hoje, hábito não feito sai do anel (o "sem pausa" continua).
        val d = data
        togglePause(d, today, "compromisso", "agora")
        val p = today(d, today)
        assertEquals("compromisso", p.pause)
        assertEquals(5 + 2, p.total) // h1 (feito) + h2 (sem pausa)
    }

    @Test fun outros() {
        val d = data
        assertEquals(listOf(GoalRow("g1", "Correr 5 km", 33)), goalsInFocus(d))
        assertEquals(Victories(2027, 1, "Ler 12 livros"), victories(d, 2027))
        assertEquals(Reading(listOf("Torto Arado"), 1, 12), reading(d, 2027))
        assertEquals(Triple("2027-01-05", "abc", "Praia"), latestPhoto(d, today))
        assertEquals(true, toggleHabit(d, "h3", today))
        assertEquals(false, toggleHabit(d, "h3", today))
        assertEquals(true, toggleListItem(d, "l1", "i2", today))
        assertEquals(false, toggleListItem(d, "l1", "i2", today))
        assertEquals(JSONArray::class, d.getJSONArray("logs")::class)
    }

    @Test fun avisosDoPlanner() {
        val r = exp.getJSONObject("reminders")
        val list = r.getJSONArray("list")
        val theirs = (0 until list.length()).map { list.getJSONObject(it).let { x -> Reminder(x.getString("tag"), x.getLong("at"), x.getString("title"), x.getString("body")) } }
        val ours = upcomingReminders(data, java.time.ZoneId.of(r.getString("tz")), r.getLong("from"), r.getLong("to"))
        assertEquals(theirs, ours)
        // Avisos desligados: nada.
        val off = data.apply { getJSONObject("planner_settings").put("alerts_enabled", false) }
        assertEquals(emptyList(), upcomingReminders(off, java.time.ZoneId.of(r.getString("tz")), r.getLong("from"), r.getLong("to")))
        assertEquals("p-rep@2027-01-06", ours.first { it.title == "Pilates" }.entryId)
    }
}
