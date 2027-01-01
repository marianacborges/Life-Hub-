package app.lifehub.core

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Teste contra a nuvem de verdade, só quando as variáveis LIFEHUB_TEST_EMAIL e LIFEHUB_TEST_PASSWORD
 * apontam para uma conta de teste (criada e apagada pelo próprio teste manual). Sem elas, não roda.
 */
class LiveCloudTest {
    private val email = System.getenv("LIFEHUB_TEST_EMAIL")
    private val password = System.getenv("LIFEHUB_TEST_PASSWORD")

    @Test fun entraLeGravaERespeitaAVersao() {
        if (email == null || password == null) return
        val cloud = Cloud(http = JdkHttp)
        val s = cloud.signIn(email, password)
        assertEquals(email, s.email)
        val (data, v) = cloud.state(s)!!
        assertEquals("Teste", data.getString("display_name"))

        // grava uma marcação de hábito
        val day = LocalDate.parse("2027-01-06")
        val (added, after) = cloud.mutate(s) { toggleHabit(it, "h1", day) }
        assertTrue(added)
        val (data2, v2) = cloud.state(s)!!
        assertEquals(v + 1, v2)
        assertTrue(habitsToday(data2, day).first().doneToday)
        assertEquals(after.toString().length, data2.toString().length)

        // versão antiga não grava (outro aparelho gravou antes)
        assertNull(cloud.write(s, data, v))

        // lista, tracker, renovar o acesso
        cloud.mutate(s) { toggleListItem(it, "l1", "i1", day) }
        cloud.mutate(s) { setTrackerDay(it, "t1", day, "s1", "agora") }
        val fresh = cloud.refresh(s)
        val (data3, v3) = cloud.state(fresh)!!
        assertEquals(v + 3, v3)
        assertTrue(lists(data3, day).first().items.first().checked)
        assertEquals("s1", trackers(data3).first().days["2027-01-06"])

        // sem mandarim e sem foto nessa conta
        assertNull(cloud.chinesResumo(fresh))
        assertNull(cloud.photo(fresh, "2027-01-06", "x"))
        assertNotNull(fresh.accessToken)
    }
}
