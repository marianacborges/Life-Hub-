// Service worker do Life Hub: permite instalar como app e abrir sem internet.
// Páginas: busca na rede primeiro (sempre a versão mais nova) e usa a cópia guardada se estiver offline.
// Arquivos de /assets/ têm nome com hash, então podem vir direto da cópia guardada.
// A prévia de teste (<site>/teste/) tem a própria cópia guardada, separada da do site normal.
const IS_TEST = self.registration.scope.endsWith("/teste/");
// O app de estudo é uma página separada, com a própria cópia: não pode ficar no lugar da do Life Hub.
const ESTUDO = "./estudo-chines.html";
const CACHE = IS_TEST ? "life-hub-teste-v1" : "life-hub-v1";

// precache.json (gerado na publicação) lista todos os arquivos do app, para todas as telas abrirem offline.
async function precache() {
  const c = await caches.open(CACHE);
  await c.addAll(["./", ESTUDO, "./manifest.webmanifest", "./favicon.png"]);
  try {
    const list = await (await fetch("./precache.json", { cache: "no-store" })).json();
    await c.addAll(list);
  } catch {
    /* sem a lista, as telas vão sendo guardadas conforme são abertas */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith(IS_TEST ? "life-hub-teste" : "life-hub-") && (IS_TEST || !k.startsWith("life-hub-teste"))).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // O site normal não mexe nas páginas da prévia de teste (ela tem o próprio service worker).
  if (!IS_TEST && url.pathname.startsWith(new URL("teste/", self.registration.scope).pathname)) return;

  if (req.mode === "navigate" && url.pathname === new URL(ESTUDO, self.registration.scope).pathname) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(ESTUDO, copy));
          }
          return res;
        })
        .catch(() => caches.match(ESTUDO)),
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./", copy));
          return res;
        })
        .catch(() => caches.match("./")),
    );
    return;
  }

  if (url.pathname.includes("/assets/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// Tocar no aviso de um compromisso abre (ou traz para frente) o app.
// Notificação mandada pelo servidor (avisos do planner), mesmo com o app fechado.
// O `tag` é o mesmo do aviso do app aberto, então um substitui o outro em vez de repetir.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const icon = new URL("icons/icon-192.png", self.registration.scope).href;
  event.waitUntil(
    self.registration.showNotification(data.title || "Life Hub", {
      body: data.body || "",
      tag: data.tag || undefined,
      icon,
      badge: icon,
      data: { url: self.registration.scope },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.registration.scope));
      return open ? open.focus() : self.clients.openWindow(self.registration.scope);
    }),
  );
});
