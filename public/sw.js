const CACHE_NAME = "amin-admin-shell-v4";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k !== CACHE_NAME)
              .map((k) => caches.delete(k))
          )
        )
        .catch(() => undefined),
    ])
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Bypass HTTP cache for page navigations and scripts so Admin deploys appear immediately
  const isNav = event.request.mode === "navigate" || url.pathname === "/sw.js";
  event.respondWith(
    fetch(event.request, isNav ? { cache: "no-store" } : undefined).catch(() =>
      caches.match(event.request)
    )
  );
});

self.addEventListener("push", (event) => {
  let data = {
    title: "AMIN Perfumes — Alert",
    body: "New customer checkout or order activity.",
    url: "/orders",
    type: "PAYMENT_EVENT",
    tag: `amin-admin-${Date.now()}`,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      try {
        const text = event.data.text();
        if (text) data.body = text;
      } catch {
        // fallback to default body
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag || `amin-admin-${Date.now()}`,
      renotify: true,
      vibrate: [220, 100, 220],
      data: { url: data.url || "/orders" },
      requireInteraction: true,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/orders";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientsArr) => {
        for (const client of clientsArr) {
          if ("focus" in client) {
            client.focus();
            if ("navigate" in client) {
              return client.navigate(targetUrl);
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
