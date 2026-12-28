/* Prozor online Titlomata: prima .txt, pita za jezik i sprema .srt. Sve ostaje u pregledniku. */
(() => {
  const english = document.documentElement.lang === "en", T = (hr, en) => english ? en : hr;
  const $ = id => document.getElementById(id);
  const zone = $("zone"), input = $("file"), view = $("view");
  let ready = [], failed = [], asking = [];

  const button = (text, click, main) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = text; b.className = main ? "main" : "";
    b.addEventListener("click", click);
    return b;
  };
  const item = text => { const li = document.createElement("li"); li.textContent = text; return li; };
  function show(head, text, kind, buttons) {
    $("head").textContent = head; $("head").className = kind || ""; $("text").textContent = text;
    $("choice").replaceChildren(); $("files").replaceChildren(); view.hidden = true;
    $("row").replaceChildren(...buttons);
    zone.classList.toggle("done", !!kind);
  }
  const choose = (text, main) => button(text, () => input.click(), main);

  function start() {
    ready = []; failed = []; asking = [];
    show(T("Dovucite .txt iz Sonioxa ovdje", "Drop a .txt from Soniox here"), T("ili ga odaberite na svom uređaju.", "or choose it on your device."), "", [choose(T("Odaberite .txt…", "Choose a .txt…"), true)]);
  }

  /** Kao u programu: UTF-8, a UTF-16 samo kad fajl to označi na početku. */
  async function read(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const code = bytes[0] === 0xFF && bytes[1] === 0xFE ? "utf-16le" : bytes[0] === 0xFE && bytes[1] === 0xFF ? "utf-16be" : "utf-8";
    return new TextDecoder(code).decode(bytes);
  }

  const MESSAGES = {
    vremena: T("U ovom fajlu nema vremena. U Sonioxu kliknite Download, uključite „Timestamps” i spremite kao „Plain text (.txt)”.", "This file has no times. In Soniox click Download, turn on “Timestamps” and save as “Plain text (.txt)”."),
    ista: T("Sva vremena u ovom fajlu su ista. U Sonioxu kliknite Download, pod „Languages to export” odaberite „Both” i spremite ponovno.", "All times in this file are the same. In Soniox click Download, choose “Both” under “Languages to export” and save again.")
  };

  async function take(files) {
    if (!files.length) return;
    ready = []; failed = []; asking = [];
    for (const f of files) {
      if (!/\.txt$/i.test(f.name)) { failed.push([f.name, T("Treba .txt fajl iz Sonioxa (Download, „Plain text”).", "A .txt file from Soniox is needed (Download, “Plain text”).")]); continue; }
      try {
        const blocks = Titlomat.parse(await read(f));
        if (Titlomat.hasTranslation(blocks)) asking.push([f.name, blocks]); else make(f.name, blocks, true);
      } catch (e) {
        failed.push([f.name, MESSAGES[e.message] || T("Fajl se nije mogao pročitati.", "The file could not be read.")]);
      }
    }
    if (asking.length) ask(); else finish();
  }

  function make(name, blocks, translation) {
    const cues = Titlomat.cues(blocks, translation);
    ready.push({ name: name.replace(/\.txt$/i, "") + ".srt", cues, srt: Titlomat.srt(cues) });
  }

  const sample = text => T("„", "“") + (text.length <= 50 ? text : text.slice(0, 50).trimEnd() + "…") + "”";
  function ask() {
    const b = asking[0][1].find(x => x.original !== x.translation);
    const pick = translation => () => { asking.forEach(([n, blocks]) => make(n, blocks, translation)); asking = []; finish(); };
    show(T("U fajlu su dva jezika", "The file has two languages"), T("Na kojem jeziku želite titlove?", "Which language do you want for the subtitles?"), "warn", [button(T("Prijevod", "Translation"), pick(true)), button(T("Izvorni govor", "Original speech"), pick(false))]);
    $("choice").append(item(T("Prijevod: ", "Translation: ") + sample(b.translation)), item(T("Izvorni govor: ", "Original speech: ") + sample(b.original)));
  }

  function save(r) {
    // Oznaka na početku: programi za video tada ispravno prikažu č, š i ž.
    const url = URL.createObjectURL(new Blob(["\uFEFF" + r.srt], { type: "application/x-subrip" }));
    const a = document.createElement("a");
    a.href = url; a.download = r.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function finish() {
    const buttons = [];
    if (ready.length === 1) buttons.push(button(T("Preuzmite titlove", "Download subtitles"), () => save(ready[0]), true));
    else ready.forEach(r => buttons.push(button(T("Preuzmite ", "Download ") + r.name, () => save(r), true)));
    buttons.push(button(T("Drugi .txt", "Another .txt"), start, !ready.length));
    show(ready.length ? T("Titlovi su spremni", "The subtitles are ready") : T("Nije uspjelo", "That did not work"), "", failed.length ? "warn" : "good", buttons);
    $("files").append(...failed.map(([n, m]) => item(n + ": " + m)), ...ready.map(r => item(r.name + T(" · broj titlova: ", " · number of subtitles: ") + r.cues.length)));
    if (ready.length !== 1) return;
    const clock = s => { s = Math.floor(s); const p = n => String(n).padStart(2, "0"); return (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + p(Math.floor(s / 60) % 60) + ":" + p(s % 60); };
    view.replaceChildren(...ready[0].cues.map(c => {
      const d = document.createElement("div"), t = document.createElement("span"), x = document.createElement("b");
      t.textContent = clock(c.start); x.textContent = c.text;
      d.append(t, x);
      return d;
    }));
    view.hidden = false; view.scrollTop = 0;
  }

  input.addEventListener("change", () => { const files = [...input.files]; input.value = ""; take(files); });
  // Fajl spušten pokraj okvira ne smije otvoriti novu stranicu, pa cijeli prozor prima fajl.
  let depth = 0;
  const isFile = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  const over = on => zone.classList.toggle("over", on);
  addEventListener("dragenter", e => { if (isFile(e)) { e.preventDefault(); depth++; over(true); } });
  addEventListener("dragover", e => { if (isFile(e)) e.preventDefault(); });
  addEventListener("dragleave", e => { if (isFile(e) && --depth <= 0) { depth = 0; over(false); } });
  addEventListener("drop", e => {
    if (!isFile(e)) return;
    e.preventDefault(); depth = 0; over(false);
    take([...e.dataTransfer.files]);
  });

  start();
})();
