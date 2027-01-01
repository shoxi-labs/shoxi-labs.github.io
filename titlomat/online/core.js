/* Pretvaranje .txt iz Sonioxa u .srt. Isti postupak kao Core.cs u Windows programu; promjene raditi na oba mjesta. */
const Titlomat = (() => {
  const LINE = 42, CUE = 84, MIN_SHOWN = 1.2, DASH = "– ", MOST_EARLY = 2.5, MOST_PAUSE = 1, MAX = Number.MAX_VALUE;
  const HEADER = /^\[(?:(\d+):)?(\d{1,3}):(\d\d)\](?:\s+([^\r\n]*?):?)?\s*$/;
  const LABEL = /^\[(?!\d)[^\[\]]{2,40}\]\s+/;
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  const wide = c => c >= "\u1100" && c <= "\u11FF" || c >= "\u3000" && c <= "\u9FFF" || c >= "\uAC00" && c <= "\uD7AF" || c >= "\uFF00" && c <= "\uFF60";
  // Znakovi se broje kao u programu, po UTF-16 jedinicama.
  const size = text => { let n = 0; for (let i = 0; i < text.length; i++) n += wide(text[i]) ? 2.6 : 1; return n; };
  const trimEnd = (s, set) => { let n = s.length; while (n && set.includes(s[n - 1])) n--; return s.slice(0, n); };
  const trimStart = (s, set) => { let n = 0; while (n < s.length && set.includes(s[n])) n++; return s.slice(n); };

  /** Čita .txt: vrijeme, izgovoreni tekst i ispod njega prijevod. Greška ima oznaku "vremena" ili "ista". */
  function parse(text) {
    const blocks = [];
    let lines = [], current = null;
    const close = () => { if (current && lines.length) { fill(current, lines); blocks.push(current); } lines = []; };
    for (const raw of text.replace(/^\uFEFF+/, "").replace(/\r\n?/g, "\n").split("\n")) {
      const line = raw.trim(), m = HEADER.exec(line);
      if (m) {
        close();
        current = { start: (m[1] ? +m[1] : 0) * 3600 + +m[2] * 60 + +m[3], speaker: m[4] || null };
      } else if (line && current) lines.push(line);
    }
    close();
    if (!blocks.length) throw new Error("vremena");
    if (blocks.length > 1 && blocks.every(b => b.start === blocks[0].start)) throw new Error("ista");
    for (let i = 1; i < blocks.length; i++) if (blocks[i].start < blocks[i - 1].start) blocks[i].start = blocks[i - 1].start;
    // Bez imena govornika svaki je odlomak drugi govornik.
    if (blocks.every(b => b.speaker === null)) blocks.forEach((b, i) => { b.speaker = "#" + i; });
    return blocks;
  }

  /** Redci dolaze u parovima, izvorni i prevedeni. Redak bez para već je na ciljnom jeziku. */
  function fill(b, lines) {
    const clean = lines.map(l => l.replace(LABEL, "")).filter(l => l !== "");
    if (!clean.length) clean.push(lines[0]);
    const odd = clean.length % 2 === 1;
    if (odd) { b.original = b.translation = clean.join(" "); if (clean.length === 1) return; }
    const labels = lines.map(l => (LABEL.exec(l) || [""])[0].trim());
    if (odd && (labels.includes("") || clean.length !== lines.length)) return;
    const spoken = [], translated = [];
    for (let i = 0; i < clean.length; i++) {
      spoken.push(clean[i]);
      const pair = i + 1 < clean.length && (!odd || labels[i] !== labels[i + 1]);
      translated.push(pair ? clean[i + 1] : clean[i]);
      if (pair) i++;
    }
    b.original = spoken.join(" ");
    b.translation = translated.join(" ");
  }

  const hasTranslation = blocks => blocks.some(b => b.original !== b.translation);

  function cues(blocks, translation) {
    const speed = rate(blocks);
    let list = [];
    for (let i = 0; i < blocks.length;) {
      let n = i + 1;
      while (n < blocks.length && blocks[n].start === blocks[i].start) n++;
      const group = blocks.slice(i, n), weight = b => Math.max(16, size(b.original)), total = sum(group, weight);
      const free = n < blocks.length ? blocks[n].start - blocks[i].start : MAX;
      const spoken = Math.min(free, total / speed * 1.25 + 0.5);
      let at = blocks[i].start;
      for (const b of group) {
        const part = spoken * weight(b) / total;
        spread(list, b, at, part, translation);
        at += part;
      }
      i = n;
    }
    list = dialogue(list);
    list.forEach((c, i) => {
      const next = i + 1 < list.length ? list[i + 1].start : MAX;
      c.end = Math.min(next, Math.max(c.end, c.start + needed(size(c.text))));
    });
    return list;
  }

  const needed = length => Math.max(MIN_SHOWN, length / 15);

  /** Dvije kratke replike različitih govornika dijele titl, svaka u svom retku s crtom. */
  function dialogue(list) {
    const n = list.length, cost = new Array(n + 1).fill(0), pair = new Array(n).fill(false);
    const hurry = (from, to) => {
      const shown = to < n ? list[to].start - list[from].start : MAX, need = needed(sum(list.slice(from, to), c => size(c.text)));
      return Math.max(0, need - shown) / need;
    };
    for (let i = n - 1; i >= 0; i--) {
      cost[i] = hurry(i, i + 1) + cost[i + 1];
      if (i + 1 >= n || !canShare(list[i], list[i + 1])) continue;
      const together = hurry(i, i + 2) + 0.15 + cost[i + 2];
      if (together < cost[i]) { cost[i] = together; pair[i] = true; }
    }
    const result = [];
    for (let i = 0; i < n; i++) {
      if (!pair[i]) { result.push(list[i]); continue; }
      result.push({ start: list[i].start, end: list[i + 1].end, text: DASH + list[i].text + "\r\n" + DASH + list[i + 1].text });
      i++;
    }
    return result;
  }

  const canShare = (a, b) => a.speaker !== b.speaker && !a.text.includes("\n") && !b.text.includes("\n")
    && size(a.text) + DASH.length <= LINE && size(b.text) + DASH.length <= LINE
    && b.start - a.start <= MOST_EARLY && b.start - a.end <= MOST_PAUSE;

  /** Uobičajen broj izgovorenih znakova u sekundi. */
  function rate(blocks) {
    const rates = [];
    for (let i = 0; i + 1 < blocks.length; i++) {
      const d = blocks[i + 1].start - blocks[i].start, s = size(blocks[i].original);
      if (d >= 4 && s >= 40) rates.push(s / d);
    }
    // Malo odlomaka: jedna stanka ili glazba pokvari izračun, pa vrijedi uobičajena brzina.
    if (rates.length < 5) return 14;
    rates.sort((a, b) => a - b);
    return Math.max(8, Math.min(25, rates[Math.floor(rates.length / 2)]));
  }

  function spread(list, b, start, length, translation) {
    const parts = words(translation ? b.translation : b.original);
    if (!parts.length) return;
    const here = sentenceEnds(parts), there = translation ? sentenceEnds(words(b.original)) : here, pairs = here.length === there.length;
    const time = x => {
      if (!pairs) return x;
      let a = 0, c = 0;
      for (let i = 0; i < here.length; i++) {
        if (x <= here[i]) return here[i] === a ? c : c + (x - a) / (here[i] - a) * (there[i] - c);
        a = here[i]; c = there[i];
      }
      return 1;
    };
    const all = sum(parts, size);
    let done = 0;
    for (const part of split(parts)) {
      const from = done / all;
      done += sum(part, size);
      list.push({ start: start + length * time(from), end: start + length * time(Math.min(1, done / all)), text: wrap(part), speaker: b.speaker });
    }
  }

  const noSpaces = c => c >= "\u0E00" && c <= "\u0E7F" || c >= "\u3040" && c <= "\u30FF" || c >= "\u3400" && c <= "\u9FFF";

  /** Riječi s razmakom ispred. Kineski, japanski i tajlandski mogu se lomiti iza svakog znaka. */
  function words(text) {
    const list = [];
    for (const w of text.trim().split(/\s+/).filter(Boolean)) {
      const space = list.length ? " " : "";
      if (![...w].some(noSpaces) && size(w) <= LINE) { list.push(space + w); continue; }
      let piece = space;
      for (let i = 0; i < w.length; i++) {
        piece += w[i];
        const stays = i + 1 < w.length && /[\uDC00-\uDFFF]|\p{P}|\p{Mn}/u.test(w[i + 1]);
        if (!stays && (noSpaces(w[i]) || size(piece) + 2.6 > LINE)) { list.push(piece); piece = ""; }
      }
      if (piece) list.push(piece);
    }
    return list;
  }

  const SHORT = new Set(["dr.", "mr.", "mrs.", "ms.", "sv.", "st.", "prof.", "ing.", "tzv.", "npr.", "gđa.", "gosp.", "br."]);
  const JOINS = new Set(["i", "a", "ali", "ili", "da", "koji", "koja", "koje", "kako", "jer", "što", "kad", "kada", "ako", "nego", "and", "but", "or", "that", "which", "who", "because", "when", "if", "so"]);
  const digit = c => /\p{Nd}/u.test(c);

  function endsSentence(list, i) {
    if (i === list.length - 1) return true;
    const bare = trimEnd(list[i].trim(), "\"”“»'’)");
    if (!bare || !".!?…。！？؟۔।".includes(bare[bare.length - 1])) return false;
    const next = trimStart(list[i + 1].trim(), "\"„“«»'(-–¿¡");
    if (bare.endsWith(".") && !bare.endsWith("...")) {
      if (SHORT.has(bare.toLowerCase())) return false;
      if (next && /\p{Ll}/u.test(next[0])) return false;
      if (digit(bare[0]) && next && digit(next[0])) return false;
    }
    return true;
  }

  function sentenceEnds(list) {
    const all = sum(list, size), ends = [];
    let done = 0;
    list.forEach((w, i) => {
      done += size(w);
      if (endsSentence(list, i)) ends.push(i === list.length - 1 ? 1 : done / all);
    });
    return ends;
  }

  /** Koliko je loše prelomiti iza ove riječi. */
  function breakCost(list, i) {
    if (endsSentence(list, i)) return 0;
    const w = list[i].trim();
    if (",;:–—、，،؛".includes(w[w.length - 1])) return 25;
    if (JOINS.has(w.toLowerCase())) return 110;
    return JOINS.has(list[i + 1].trim().toLowerCase()) ? 45 : w.length <= 3 ? 95 : 70;
  }

  /** Najbolja podjela na titlove od najviše dva retka. */
  function split(list) {
    const n = list.length, best = new Array(n + 1).fill(0), from = new Array(n + 1).fill(0);
    for (let end = 1; end <= n; end++) {
      best[end] = MAX;
      const last = breakCost(list, end - 1);
      let length = 0, inside = false;
      for (let s = end - 1; s >= 0; s--) {
        length += size(list[s]);
        const shown = length - (list[s].startsWith(" ") ? 1 : 0);
        if (s < end - 1) {
          if (shown > CUE) break;
          if (shown > LINE && lineBreak(list, s, end) < 0) continue;
          if (endsSentence(list, s)) inside = true;
        }
        const cost = best[s] + last + 12 + (shown < 25 ? (25 - shown) * 2.5 : 0) + (inside ? 15 : 0);
        if (cost < best[end]) { best[end] = cost; from[end] = s; }
      }
    }
    const parts = [];
    for (let end = n; end > 0; end = from[end]) parts.unshift(list.slice(from[end], end));
    return parts;
  }

  /** Prva riječ drugog retka, ili -1 kad tekst ne stane u dva retka. */
  function lineBreak(list, start, end) {
    const lead = i => list[i].startsWith(" ") ? 1 : 0;
    let total = 0, first = 0, found = -1, best = MAX;
    for (let i = start; i < end; i++) total += size(list[i]);
    total -= lead(start);
    for (let i = start; i < end - 1; i++) {
      first += size(list[i]) - (i === start ? lead(i) : 0);
      const second = total - first - lead(i + 1);
      if (first > LINE) break;
      if (second > LINE) continue;
      const cost = Math.abs(first - second) + breakCost(list, i) / 4;
      if (cost < best) { best = cost; found = i + 1; }
    }
    return found;
  }

  function wrap(part) {
    const one = part.join("").trim();
    if (size(one) <= LINE) return one;
    const k = lineBreak(part, 0, part.length);
    return k < 0 ? one : part.slice(0, k).join("").trim() + "\r\n" + part.slice(k).join("").trim();
  }

  const srt = list => list.map((c, i) => `${i + 1}\r\n${time(c.start)} --> ${time(c.end)}\r\n${directed(c.text)}\r\n\r\n`).join("");

  /** Arapski i hebrejski redci dobiju nevidljive oznake, da crte i točke ostanu na pravoj strani. */
  const directed = text => text.split("\r\n").map(l => {
    const rtl = (l.match(/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/g) || []).length;
    let letters = 0;
    for (let i = 0; i < l.length; i++) if (/\p{L}/u.test(l[i])) letters++;
    return rtl * 2 > letters ? "\u200F" + l + "\u200F" : l;
  }).join("\r\n");

  function time(seconds) {
    const x = seconds * 1000, low = Math.floor(x), half = x - low;
    const ms = half < 0.5 || half === 0.5 && low % 2 === 0 ? low : low + 1; // zaokruživanje kao u programu
    const two = n => String(n).padStart(2, "0");
    return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`;
  }

  return { parse, hasTranslation, cues, srt };
})();
if (typeof module !== "undefined") module.exports = Titlomat;
