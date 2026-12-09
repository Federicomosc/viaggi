// Il "postino" dell'app: gira anche ad app chiusa, riceve le notifiche da Firebase e le mostra.
// Sta in public/ perché il browser lo vuole a un indirizzo fisso: /sw.js
self.addEventListener("push", (e) => {
  const { notification = {}, data = {} } = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(notification.title ?? "Kippu", {
    body: notification.body,
    icon: "/icona-512.png",
    data,
  }));
});

// Tocchi la notifica: si apre l'app, alla pagina indicata (es. /trips/7/spese) o alla home
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data?.link ?? "/"));
});
