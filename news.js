// Naslovnica: tri najnovije vijesti iz Hrvatske s portala Sluh novosti (vlastiti RSS, ista domena).
// Bez JS-a, ili ako se feed ne učita, popis ostaje skriven, a poveznice na portal rade.
(async () => {
  const box = document.getElementById("news");
  if (!box) return;
  const abroad = ["Regija", "Europa i svijet"];
  try {
    const res = await fetch("/sluh-novosti/feed.xml");
    if (!res.ok) return;
    const xml = new DOMParser().parseFromString(await res.text(), "application/xml");
    const text = (item, tag) => item.querySelector(tag)?.textContent.trim() ?? "";
    const items = [...xml.querySelectorAll("item")]
      .filter(i => !abroad.includes(text(i, "category")) && /^https?:\/\//.test(text(i, "link")))
      .slice(0, 3);
    if (!items.length) return;
    box.querySelector("ul").append(...items.map(i => {
      const li = document.createElement("li"), a = document.createElement("a"), meta = document.createElement("span");
      a.href = text(i, "link");
      a.textContent = text(i, "title");
      const date = new Date(text(i, "pubDate"));
      // opis je "Izvor: sažetak" ili samo "Izvor"
      meta.textContent = [
        isNaN(date) ? "" : date.toLocaleDateString("hr-HR", { day: "numeric", month: "long", year: "numeric" }),
        text(i, "description").split(": ")[0]
      ].filter(Boolean).join(" · ");
      li.append(a, meta);
      return li;
    }));
    box.hidden = false;
  } catch { /* popis ostaje skriven */ }
})();
