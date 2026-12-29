// Obavijesti (Web Push) za stranicu „Novo u Sonioxu” / “New in Soniox”. Bez e-maila, računa i kolačića.
// Pretplate čuva Cloudflare Worker portala Sluh novosti, na zasebnom popisu (?list=soniox).
(() => {
  const URL_ = "https://sluh-novosti.shoxilabs-dev.workers.dev", LIST = "?list=soniox";
  const box = document.getElementById("push"), btn = document.getElementById("bell"), msg = document.getElementById("push-msg");
  const T = document.documentElement.lang === "hr" ? {
    off: "Uključi obavijesti", on: "Obavijesti uključene", start: "Javimo vam kad izađe nova objava. Bez e-maila i računa.",
    yes: "Gotovo. Javimo vam kad izađe nova objava. Za isključivanje ponovno dodirnite gumb.", no: "Obavijesti su isključene.",
    denied: "Obavijesti nisu dopuštene. Možete ih dopustiti u postavkama preglednika.",
    ios: "Na iPhoneu i iPadu prvo dodajte stranicu na početni zaslon (Dijeli, pa Dodaj na početni zaslon) i otvorite je odande.",
    none: "Ovaj preglednik ne podržava obavijesti.", fail: "Uključivanje nije uspjelo. Pokušajte ponovno kasnije."
  } : {
    off: "Turn on notifications", on: "Notifications are on", start: "We let you know when there is news. No email, no account.",
    yes: "Done. We will let you know when there is news. To turn it off, press the button again.", no: "Notifications are off.",
    denied: "Notifications are blocked. You can allow them in your browser settings.",
    ios: "On iPhone and iPad, first add this page to your home screen (Share, then Add to Home Screen) and open it from there.",
    none: "This browser does not support notifications.", fail: "That did not work. Please try again later."
  };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const set = (on) => { btn.setAttribute("aria-pressed", String(on)); btn.querySelector("span").textContent = on ? T.on : T.off; };
  const post = (path, sub) => fetch(URL_ + path + LIST, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
  const bytes = (b64) => Uint8Array.from(atob((b64 + "====".slice(b64.length % 4 || 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

  msg.textContent = T.start;
  box.hidden = false;
  // sw.js je u mapi svake inačice, pa hrvatska i engleska stranica imaju zasebnu pretplatu
  const reg = can ? navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready) : null;
  if (reg) reg.then((r) => r.pushManager.getSubscription()).then((s) => set(!!s)).catch(() => {});

  btn.addEventListener("click", async () => {
    if (!can) { msg.textContent = ios ? T.ios : T.none; return; }
    btn.disabled = true;
    try {
      const r = await reg, old = await r.pushManager.getSubscription();
      if (old) {
        await post("/unsubscribe", old).catch(() => {});
        await old.unsubscribe();
        set(false); msg.textContent = T.no;
        return;
      }
      if (await Notification.requestPermission() !== "granted") { msg.textContent = T.denied; return; }
      const k = await (await fetch(URL_ + "/key" + LIST)).json();
      if (k.list !== "soniox") throw new Error("Worker"); // stari Worker ne poznaje popise
      const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(k.key) });
      if (!(await post("/subscribe", sub)).ok) { await sub.unsubscribe(); throw new Error("subscribe"); }
      set(true); msg.textContent = T.yes;
    } catch {
      msg.textContent = T.fail;
    } finally {
      btn.disabled = false;
    }
  });
})();
