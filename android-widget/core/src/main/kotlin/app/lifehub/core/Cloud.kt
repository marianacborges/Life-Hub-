package app.lifehub.core

import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant

/**
 * Acesso à nuvem do Life Hub (Supabase), o mesmo que o site usa.
 * - Entra com e-mail e senha da conta do Life Hub (a chave pública é a mesma do site).
 * - Lê a linha `life_hub_state` da conta e grava com a mesma regra de versão do site:
 *   só grava se ninguém gravou antes (`version` igual); se mudou, lê de novo e repete.
 * O site, ao ver a versão nova, junta as mudanças com as dele (mergeData), então nada se perde.
 */
/** Envia um pedido HTTP. No Android: `HttpURLConnection` (aceita PATCH); nos testes dá para trocar. */
fun interface Http {
    fun send(method: String, url: String, headers: Map<String, String>, body: String?): Pair<Int, ByteArray>
}

val UrlConnectionHttp = Http { method, url, headers, body ->
    val c = URL(url).openConnection() as HttpURLConnection
    c.requestMethod = method
    c.connectTimeout = 15000
    c.readTimeout = 20000
    headers.forEach { (k, v) -> c.setRequestProperty(k, v) }
    if (body != null) {
        c.doOutput = true
        c.outputStream.use { it.write(body.toByteArray()) }
    }
    val status = c.responseCode
    val bytes = (if (status < 400) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
    c.disconnect()
    status to bytes
}

class Cloud(
    private val url: String = SUPABASE_URL,
    private val key: String = SUPABASE_KEY,
    private val http: Http = UrlConnectionHttp,
) {
    companion object {
        const val SUPABASE_URL = "https://oqmxvlwbqwkersgylgtq.supabase.co"
        const val SUPABASE_KEY = "sb_publishable_e7ZIG_v5R71gTsQpeSdhtg_0xrP9V-f"
        const val DEVICE = "widget-android"
        const val SITE_ENTRAR = "https://marianacborges.github.io/Life-Hub-/entrar"
        /** ID público do cliente "Aplicativo da Web" do Google (o mesmo configurado no Supabase). */
        const val GOOGLE_WEB_CLIENT = "627555464206-0gd2bem1fjum1djqiohtu4ooiebi3hji.apps.googleusercontent.com"
    }

    data class Session(val accessToken: String, val refreshToken: String, val expiresAt: Long, val userId: String, val email: String) {
        fun toJson(): String = JSONObject()
            .put("access_token", accessToken).put("refresh_token", refreshToken)
            .put("expires_at", expiresAt).put("user_id", userId).put("email", email).toString()

        companion object {
            fun fromJson(s: String): Session = JSONObject(s).let {
                Session(it.getString("access_token"), it.getString("refresh_token"), it.getLong("expires_at"), it.getString("user_id"), it.getString("email"))
            }
        }
    }

    class HttpError(val status: Int, val body: String) : IOException("HTTP $status: ${body.take(200)}")

    private fun request(method: String, path: String, token: String? = null, body: String? = null, prefer: String? = null): Pair<Int, ByteArray> {
        val headers = buildMap {
            put("apikey", key)
            put("Authorization", "Bearer ${token ?: key}")
            put("Accept", "application/json")
            if (body != null) put("Content-Type", "application/json")
            prefer?.let { put("Prefer", it) }
        }
        return http.send(method, url + path, headers, body)
    }

    private fun json(method: String, path: String, token: String? = null, body: String? = null, prefer: String? = null): String {
        val (status, bytes) = request(method, path, token, body, prefer)
        val text = String(bytes)
        if (status >= 400) throw HttpError(status, text)
        return text
    }

    private fun session(j: JSONObject): Session {
        val user = j.getJSONObject("user")
        return Session(
            j.getString("access_token"), j.getString("refresh_token"),
            Instant.now().epochSecond + j.optLong("expires_in", 3600),
            user.getString("id"), user.optString("email"),
        )
    }

    fun signIn(email: String, password: String): Session = session(
        JSONObject(json("POST", "/auth/v1/token?grant_type=password", body = JSONObject().put("email", email.trim()).put("password", password).toString())),
    )

    /** Entrar com o Google: troca o token do Google (do seletor de contas do Android) por uma sessão. */
    fun signInWithGoogle(idToken: String): Session = session(
        JSONObject(json("POST", "/auth/v1/token?grant_type=id_token", body = JSONObject().put("provider", "google").put("id_token", idToken).toString())),
    )

    /** Cria a conta. Devolve a sessão, ou null se for preciso confirmar o e-mail antes. */
    fun signUp(email: String, password: String, name: String?): Session? {
        val body = JSONObject().put("email", email.trim()).put("password", password)
        if (!name.isNullOrBlank()) body.put("data", JSONObject().put("display_name", name.trim()))
        val j = JSONObject(json("POST", "/auth/v1/signup?redirect_to=" + URLEncoder.encode(SITE_ENTRAR, "UTF-8"), body = body.toString()))
        return if (j.has("access_token")) session(j) else null
    }

    /** Manda o e-mail com o link para criar uma senha nova (abre a página /entrar do site). */
    fun recover(email: String) {
        json(
            "POST", "/auth/v1/recover?redirect_to=" + URLEncoder.encode("$SITE_ENTRAR?nova-senha=1", "UTF-8"),
            body = JSONObject().put("email", email.trim()).toString(),
        )
    }

    fun refresh(s: Session): Session = session(
        JSONObject(json("POST", "/auth/v1/token?grant_type=refresh_token", body = JSONObject().put("refresh_token", s.refreshToken).toString())),
    )

    /** Renova o acesso quando falta menos de 2 minutos para expirar. */
    fun fresh(s: Session): Session = if (s.expiresAt - Instant.now().epochSecond < 120) refresh(s) else s

    private fun eq(v: String) = "eq." + URLEncoder.encode(v, "UTF-8")

    /** Dados da conta e a versão; null se a conta ainda não tem nada salvo. */
    fun state(s: Session): Pair<JSONObject, Long>? {
        val arr = JSONArray(json("GET", "/rest/v1/life_hub_state?select=data,version&user_id=${eq(s.userId)}", s.accessToken))
        if (arr.length() == 0) return null
        val row = arr.getJSONObject(0)
        return row.getJSONObject("data") to row.getLong("version")
    }

    /** Grava só se a versão ainda for a lida. Devolve a versão nova, ou null se outro aparelho gravou antes. */
    fun write(s: Session, data: JSONObject, version: Long): Long? {
        val body = JSONObject()
            .put("data", data).put("version", version + 1)
            .put("updated_by", DEVICE).put("updated_at", Instant.now().toString())
        val arr = JSONArray(
            json(
                "PATCH", "/rest/v1/life_hub_state?user_id=${eq(s.userId)}&version=eq.$version",
                s.accessToken, body.toString(), prefer = "return=representation",
            ),
        )
        return if (arr.length() == 0) null else arr.getJSONObject(0).getLong("version")
    }

    /** Lê, muda e grava; se outro aparelho gravou no meio, repete com os dados novos. */
    data class Mutated<T>(val result: T, val data: JSONObject, val version: Long)

    fun <T> mutate(s: Session, change: (JSONObject) -> T): Mutated<T> {
        repeat(5) {
            val (data, version) = state(s) ?: throw IOException("A conta ainda não tem dados. Abra o Life Hub uma vez com essa conta.")
            val out = change(data)
            write(s, data, version)?.let { return Mutated(out, data, it) }
        }
        throw IOException("Não foi possível salvar agora. Tente de novo.")
    }

    /** Resumo do estudo de mandarim (ou null se não estiver ligado). */
    fun chinesResumo(s: Session): JSONObject? {
        val arr = JSONArray(json("GET", "/rest/v1/chines_resumo?select=resumo&user_id=${eq(s.userId)}", s.accessToken))
        return if (arr.length() == 0) null else arr.getJSONObject(0).optJSONObject("resumo")
    }

    /** Foto do dia guardada na nuvem (JPEG), ou null se não houver. */
    fun photo(s: Session, day: String, version: String): ByteArray? {
        val (status, bytes) = request("GET", "/storage/v1/object/authenticated/fotos-do-dia/${s.userId}/$day-$version.jpg", s.accessToken)
        return if (status == 200) bytes else null
    }
}
