package app.lifehub.widget

import app.lifehub.core.countdowns
import app.lifehub.core.lists
import app.lifehub.core.trackers
import org.json.JSONObject
import java.time.LocalDate

/** Uma opção da tela "O que este widget mostra?". `pick` = precisa escolher lista / tracker / contagem. */
data class Kind(
    val id: String,
    val group: String,
    val label: String,
    val hint: String,
    val path: String,
    val pick: String? = null,
)

val KINDS = listOf(
    Kind("hoje", "Dia a dia", "Hoje", "Compromissos, tarefas e hábitos de hoje", "painel"),
    Kind("semana", "Dia a dia", "Agenda da semana", "Os próximos 7 dias do planner", "planner"),
    Kind("caixa", "Dia a dia", "Caixa de entrada", "Escreva uma frase e ela vai para o lugar certo", "painel"),
    Kind("lembretes", "Dia a dia", "Lembretes", "Uma lista de lembretes (você escolhe)", "lembretes", pick = "lembretes"),
    Kind("lista", "Dia a dia", "Uma lista", "Mercado, rotina… (você escolhe)", "listas", pick = "lista"),
    Kind("habitos", "Hábitos", "Hábitos de hoje", "Marcar os hábitos e ver a ofensiva", "habitos/hoje"),
    Kind("tracker", "Hábitos", "Habit tracker", "Um tracker em quadradinhos (você escolhe)", "habitos/habit-tracker", pick = "tracker"),
    Kind("metas", "Objetivos", "Metas em foco", "As metas ativas e quanto falta", "metas"),
    Kind("contagem", "Objetivos", "Contagem regressiva", "Quantos dias faltam (você escolhe)", "contagens", pick = "contagem"),
    Kind("vitorias", "Objetivos", "Vitórias", "Quantas metas você concluiu no ano", "vitorias"),
    Kind("foto", "Diário", "Foto do dia", "A foto mais recente do seu diário", "diario/foto-do-dia"),
    Kind("leituras", "Diário", "Leituras", "O que você está lendo e a meta do ano", "leituras"),
    Kind("mandarim", "Diário", "Mandarim", "Palavra do dia e próximo passo", "chines"),
    Kind("pausa", "Outros", "Dias de pausa", "Pausa hoje: Doente ou Compromisso", "configuracoes#pausa"),
)

fun kind(id: String?): Kind? = KINDS.firstOrNull { it.id == id }

const val SITE = "https://marianacborges.github.io/Life-Hub-/"

/** Opções para a escolha de lista / tracker / contagem: (id, nome). */
fun choices(pick: String, data: JSONObject?): List<Pair<String, String>> {
    if (data == null) return emptyList()
    return when (pick) {
        "lembretes" -> lists(data, LocalDate.now()).filter { it.reminders }.map { it.id to it.title }
        "lista" -> lists(data, LocalDate.now()).filter { !it.reminders }.map { it.id to it.title }
        "tracker" -> trackers(data).map { it.id to "${it.emoji} ${it.name}".trim() }
        "contagem" -> countdowns(data, LocalDate.now()).filter { !it.ended }.map { it.id to it.label }
        else -> emptyList()
    }
}
