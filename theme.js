// Svijetli / tamni način: prati uređaj dok korisnik sam ne odabere. Učitava se u <head>, prije crtanja stranice.
(() => {
  const root = document.documentElement, mq = matchMedia("(prefers-color-scheme: light)");
  const hr = root.lang === "hr";
  let saved = null;
  try { saved = localStorage.getItem("theme"); } catch {}
  if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  const light = () => (root.dataset.theme || (mq.matches ? "light" : "dark")) === "light";
  const sun = '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>';
  const moon = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>';
  addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector(".lang");
    if (!nav) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "theme-btn";
    const draw = () => {
      const l = light();
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (l ? moon : sun) + "</svg>";
      b.title = hr ? (l ? "Tamni način" : "Svijetli način") : (l ? "Dark mode" : "Light mode");
      b.setAttribute("aria-label", b.title);
    };
    const flip = () => {
      root.dataset.theme = light() ? "dark" : "light";
      try { localStorage.setItem("theme", root.dataset.theme); } catch {}
      draw();
    };
    // blag prijelaz boja; bez njega u starijim preglednicima i kad su animacije isključene
    b.addEventListener("click", () => {
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return flip();
      document.startViewTransition(flip).ready.catch(() => {});
    });
    mq.addEventListener("change", draw);
    draw();
    nav.append(b);
  });
})();

// Godina na dnu stranice (<span data-year>) uvijek je tekuća.
addEventListener("DOMContentLoaded", () => {
  for (const e of document.querySelectorAll("[data-year]")) e.textContent = new Date().getFullYear();
});
