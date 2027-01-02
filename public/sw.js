const prefix = "foldpress-shell-",
  name = prefix + "v10";
const asset = (u) =>
  u.origin === self.location.origin &&
  (u.pathname.startsWith("/_next/static/") ||
    ["/icon.svg", "/google-sign-in.png", "/app192.png", "/app512.png"].includes(
      u.pathname,
    ));
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name),
        r = await fetch("/", { cache: "reload", credentials: "omit" });
      if (!r.ok || !r.headers.get("content-type")?.includes("text/html"))
        throw new Error("Shell unavailable");
      const markup = await r.clone().text();
      const paths = new Set(
        [...markup.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map(
          (m) => m[1].replaceAll("&amp;", "&"),
        ),
      );
      await cache.addAll([...paths, "/app192.png", "/app512.png", "/icon.svg"]);
      await cache.put("/", r);
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== self.location.origin ||
    r.headers.has("authorization")
  )
    return;
  if (r.mode === "navigate" && u.pathname === "/" && !u.search) {
    event.respondWith(
      fetch(r).catch(async () => (await caches.match("/")) || Response.error()),
    );
    return;
  }
  if (!asset(u)) return;
  event.respondWith(
    (async () => {
      const c = await caches.open(name),
        hit = await c.match(r);
      if (hit) return hit;
      const response = await fetch(r);
      if (
        response.ok &&
        response.type === "basic" &&
        !response.headers.has("set-cookie")
      )
        await c.put(r, response.clone());
      return response;
    })(),
  );
});
