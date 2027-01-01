package app.lifehub.core

import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest

/** Nos testes (Java de computador) o PATCH vai pelo HttpClient, que aceita todos os métodos. */
val JdkHttp = Http { method, url, headers, body ->
    val b = HttpRequest.newBuilder(URI(url))
    headers.forEach { (k, v) -> b.header(k, v) }
    b.method(method, if (body != null) HttpRequest.BodyPublishers.ofString(body) else HttpRequest.BodyPublishers.noBody())
    val r = HttpClient.newHttpClient().send(b.build(), java.net.http.HttpResponse.BodyHandlers.ofByteArray())
    r.statusCode() to r.body()
}
