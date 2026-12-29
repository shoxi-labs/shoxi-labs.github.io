// „Novo u Sonioxu”: prima obavijesti. Poruka ne nosi tekst, pa se zadnja objava dohvati s Workera.
const EN = self.registration.scope.includes("/en/");
const BASE = EN ? { title: "New in Soniox", body: "There is a new update." } : { title: "Novo u Sonioxu", body: "Izašla je nova objava." };

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  e.waitUntil(
    fetch("https://sluh-novosti.shoxilabs-dev.workers.dev/latest?list=soniox", { cache: "no-store" })
      .then((r) => r.json()).then((m) => (EN ? m.en : m) || BASE).catch(() => BASE)
      .then((m) => self.registration.showNotification(m.title || BASE.title, {
        body: m.body || BASE.body,
        icon: "/soniox-novosti/ikona-192.png",
        lang: EN ? "en" : "hr",
        tag: "novo-u-sonioxu",
        renotify: true,
        vibrate: [300, 150, 300, 150, 300], // gluhi ne čuju zvuk obavijesti
      }))
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(self.registration.scope));
});
