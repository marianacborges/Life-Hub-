package app.lifehub.core

import org.json.JSONObject
import java.time.LocalDate

/*
 * O que cada tipo de widget mostra, montado só com dados (sem Android),
 * para poder ser testado aqui e desenhado igual no celular e no tablet.
 */

data class Row(
    val type: String, // "header" | "item" | "text"
    val text: String,
    val side: String? = null,
    /** null = linha sem marcação. */
    val checked: Boolean? = null,
    /** Toque: "entry" (planner), "habit", "list". */
    val action: String? = null,
    val a: String? = null,
    val b: String? = null,
)

data class Btn(val label: String, val action: String, val arg: String? = null, val on: Boolean = false)

data class Screen(
    val title: String,
    val subtitle: String = "",
    val rows: List<Row> = emptyList(),
    val empty: String? = null,
    val big: String? = null,
    val bigSub: String? = null,
    /** Ícone grande no lugar do texto `big` ("sol"). */
    val bigIcon: String? = null,
    /** "photo" ou "tracker" (desenhado pelo app). */
    val image: String? = null,
    val tracker: TrackerView? = null,
    val buttons: List<Btn> = emptyList(),
)

private val WD = listOf("dom", "seg", "ter", "qua", "qui", "sex", "sáb")
private val MES = listOf("jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez")

fun shortDate(d: LocalDate): String = "${WD[d.dayOfWeek.value % 7]}, ${d.dayOfMonth} ${MES[d.monthValue - 1]}"

private fun entryRow(e: Entry) = Row("item", e.title, e.time, e.done, "entry", e.id)

private fun pauseLabel(kind: String) = if (kind == "doente") "Doente" else "Compromisso"

fun screen(kind: String, ref: String?, data: JSONObject?, resumo: JSONObject?, today: LocalDate): Screen {
    if (data == null) return Screen("Life Hub", empty = "Toque aqui para entrar na sua conta do Life Hub.")
    return when (kind) {
        "hoje" -> {
            val v = today(data, today)
            val rows = mutableListOf<Row>()
            v.pause?.let { rows += Row("text", "Dia de pausa (${pauseLabel(it).lowercase()}): suas ofensivas ficam guardadas.") }
            v.events.forEach { rows += Row("text", "✦ $it") }
            if (v.entries.isNotEmpty()) {
                rows += Row("header", "Agenda")
                v.entries.forEach { rows += entryRow(it) }
            }
            if (v.habits.isNotEmpty()) {
                rows += Row("header", "Hábitos")
                v.habits.forEach { rows += Row("item", it.name, if (it.streak > 0) "🔥 ${it.streak}" else null, it.doneToday, "habit", it.id) }
            }
            Screen(
                "Hoje · ${shortDate(today)}",
                if (v.total == 0) "Nada marcado para hoje" else if (v.missing == 0) "Tudo feito hoje ✦" else "${v.done} de ${v.total} feitos",
                rows,
                empty = "Nada marcado para hoje.",
            )
        }
        "semana" -> {
            val rows = mutableListOf<Row>()
            var total = 0
            for ((day, entries) in week(data, today)) {
                rows += Row("header", if (day == today) "Hoje · ${shortDate(day)}" else shortDate(day))
                if (entries.isEmpty()) rows += Row("text", "Nada marcado")
                entries.forEach { rows += entryRow(it) }
                total += entries.size
            }
            Screen("Agenda da semana", if (total == 1) "1 item nos próximos 7 dias" else "$total itens nos próximos 7 dias", rows)
        }
        "lembretes", "lista" -> {
            val all = lists(data, today).filter { if (kind == "lembretes") it.reminders else !it.reminders }
            val l = all.firstOrNull { it.id == ref } ?: all.firstOrNull()
                ?: return Screen(if (kind == "lembretes") "Lembretes" else "Lista", empty = "Nenhuma lista ainda. Crie uma no Life Hub.")
            val raw = data.arr("checklists").first { it.optString("id") == l.id }
            val sectioned = raw.optBoolean("sectioned")
            val rows = mutableListOf<Row>()
            fun item(i: ListItem) = Row("item", i.text, i.qty, i.checked, "list", l.id, i.id)
            if (sectioned) {
                val secOf = raw.arr("items").associate { it.optString("id") to (it.str("section") ?: "") }
                val order = raw.strings("sections")
                val groups = l.items.groupBy { secOf[it.id]?.takeIf { s -> s in order } ?: "" }
                for (sec in order + "") {
                    val items = groups[sec] ?: continue
                    rows += Row("header", sec.ifEmpty { "Sem seção" })
                    items.forEach { rows += item(it) }
                }
            } else l.items.forEach { rows += item(it) }
            val pending = l.items.count { !it.checked }
            Screen(l.title, if (pending == 0) "Nada pendente ✓" else if (pending == 1) "1 pendente" else "$pending pendentes", rows, empty = "Lista vazia.")
        }
        "habitos" -> {
            val hs = habitsToday(data, today)
            val pause = pauseDays(data)[iso(today)]
            Screen(
                "Hábitos de hoje",
                (if (hs.isEmpty()) "Nenhum hábito ainda" else "${hs.count { it.doneToday }} de ${hs.size} feitos hoje") +
                    (pause?.let { " · pausa: ${pauseLabel(it).lowercase()}" } ?: ""),
                hs.map { Row("item", it.name, if (it.streak > 0) "🔥 ${it.streak}" else null, it.doneToday, "habit", it.id) },
                empty = "Crie hábitos no Life Hub.",
            )
        }
        "tracker" -> {
            val all = trackers(data)
            val t = all.firstOrNull { it.id == ref } ?: all.firstOrNull()
                ?: return Screen("Habit tracker", empty = "Nenhum tracker ainda. Crie um no Life Hub.")
            val now = t.days[iso(today)]?.let { s -> t.states.firstOrNull { it.id == s } }
            Screen(
                "${t.emoji} ${t.name}".trim(),
                "Hoje: " + (now?.label ?: "sem registro"),
                image = "tracker",
                tracker = t,
                buttons = listOf(Btn(if (now == null) "Registrar hoje" else "Mudar hoje", "tracker", t.id)),
            )
        }
        "metas" -> {
            val g = goalsInFocus(data)
            Screen(
                "Metas em foco",
                if (g.isEmpty()) "Nenhuma meta ativa" else if (g.size == 1) "1 meta ativa" else "${g.size} metas ativas",
                g.map { Row("item", it.title, "${it.percent}%") },
                empty = "Nenhuma meta ativa.",
            )
        }
        "contagem" -> {
            val all = countdowns(data, today)
            val c = all.firstOrNull { it.id == ref } ?: all.firstOrNull { !it.ended }
                ?: return Screen("Contagem regressiva", empty = "Nenhuma contagem ainda.")
            Screen(
                c.label,
                big = if (c.ended) "Acabou" else if (c.daysLeft == 1) "1 dia" else "${c.daysLeft} dias",
                bigSub = when {
                    c.ended -> "Essa contagem já terminou"
                    c.beforeStart -> "para começar"
                    c.daysLeft == 0 -> "É hoje!"
                    else -> "para acabar"
                },
            )
        }
        "vitorias" -> {
            val v = victories(data, today.year)
            Screen(
                "Vitórias",
                big = "${v.count}",
                bigSub = (if (v.count == 1) "meta concluída em ${v.year}" else "metas concluídas em ${v.year}") +
                    (v.lastTitle?.let { "\nÚltima: $it" } ?: ""),
            )
        }
        "foto" -> {
            val p = latestPhoto(data, today)
            if (p == null) Screen("Foto do dia", empty = "Nenhuma foto ainda. Toque para abrir a Foto do dia.")
            else Screen(
                "Foto do dia",
                (if (p.first == iso(today)) "Hoje" else shortDate(LocalDate.parse(p.first))) + (p.third?.let { " · $it" } ?: ""),
                image = "photo",
            )
        }
        "leituras" -> {
            val r = reading(data, today.year)
            val rows = mutableListOf<Row>()
            if (r.reading.isNotEmpty()) {
                rows += Row("header", "Lendo agora")
                r.reading.forEach { rows += Row("text", "📖 $it") }
            }
            Screen(
                "Leituras",
                if (r.goalBooks > 0) "${r.finishedThisYear} de ${r.goalBooks} livros em ${today.year}" else "${r.finishedThisYear} livros lidos em ${today.year}",
                rows,
                empty = "Nenhum livro em leitura agora.",
            )
        }
        "mandarim" -> {
            val w = wordOfTheDay(resumo, today)
            if (resumo == null) Screen("Mandarim", empty = "Ligue o app de estudo em Configurações → Estudo de mandarim.")
            else Screen(
                "Mandarim · palavra do dia",
                nextStepLine(resumo),
                big = w?.zh ?: "学",
                bigSub = w?.let { "${it.pinyin} · ${it.pt}" } ?: "Continue a lição no app de estudo",
            )
        }
        "pausa" -> {
            val p = pauseDays(data)[iso(today)]
            Screen(
                "Dias de pausa",
                if (p == null) "Hoje é um dia normal" else "Hoje: pausa (${pauseLabel(p).lowercase()})",
                big = if (p == null) null else if (p == "doente") "🌡" else "📅",
                bigIcon = if (p == null) "sol" else null,
                bigSub = if (p == null) "Marque uma pausa se precisar. Tocar de novo desfaz."
                else "Suas ofensivas ficam guardadas. Hábitos feitos hoje contam normalmente.",
                buttons = listOf(Btn("Doente", "pause", "doente", p == "doente"), Btn("Compromisso", "pause", "compromisso", p == "compromisso")),
            )
        }
        "caixa" -> Screen(
            "Caixa de entrada",
            "\"sexta às 15h dentista\", \"comprar leite\", \"ler Duna\"…",
            buttons = listOf(Btn("✎  Escreva e vai para o lugar certo", "inbox")),
            big = "✦",
            bigSub = "Toque no campo para escrever",
        )
        else -> Screen("Life Hub", empty = "Segure o widget e toque em Configurar para escolher o que ele mostra.")
    }
}
