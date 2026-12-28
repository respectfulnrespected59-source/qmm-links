/* The real GPT-2 cutter, rebuilt in the browser from its own 50,000-round merge list. A piece's ID = 256 + (its round - 1). */
(function (root) {
  const order = []; for (let i = 33; i <= 126; i++) order.push(i); for (let i = 161; i <= 172; i++) order.push(i); for (let i = 174; i <= 255; i++) order.push(i);
  const chars = order.map(b => String.fromCharCode(b)); let extra = 0;
  for (let b = 0; b < 256; b++) if (!order.includes(b)) { order.push(b); chars.push(String.fromCharCode(256 + extra++)); }
  const byteChar = {}, charByte = {}, id = new Map(); order.forEach((b, i) => { byteChar[b] = chars[i]; charByte[chars[i]] = b; id.set(chars[i], i); });
  const rank = new Map(), SPLIT = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu, enc = new TextEncoder();
  function load(text) { text.split('\n').forEach((line, i) => { rank.set(line, i); id.set(line.replace(' ', ''), 256 + i); }); }
  const toChars = s => Array.from(enc.encode(s), b => byteChar[b]);
  function read(piece) {
    const s = new TextDecoder().decode(Uint8Array.from(piece, c => charByte[c]));
    return s.includes('\ufffd') ? null : s;
  }
  /* Glue the best-ranked pair until nothing is left to glue. steps: [{round, parts}] */
  function glue(word) {
    let parts = toChars(word); const steps = [{ round: 0, parts: parts.slice() }];
    while (parts.length > 1) {
      let best = Infinity, at = -1;
      for (let i = 0; i < parts.length - 1; i++) { const r = rank.get(parts[i] + ' ' + parts[i + 1]); if (r !== undefined && r < best) { best = r; at = i; } }
      if (at < 0) break;
      const a = parts[at], b = parts[at + 1], next = [];
      for (let i = 0; i < parts.length; i++) if (i < parts.length - 1 && parts[i] === a && parts[i + 1] === b) { next.push(a + b); i++; } else next.push(parts[i]);
      parts = next; steps.push({ round: best + 1, parts: parts.slice(), made: a + b });
    }
    return steps;
  }
  const memo = new Map();
  function cut(text) {
    const out = [];
    for (const w of text.match(SPLIT) || []) {
      if (!memo.has(w)) memo.set(w, glue(w).at(-1).parts.map(p => ({ id: id.get(p), text: read(p) })));
      out.push(...memo.get(w));
    }
    return out;
  }
  root.BPE = { load, cut, glue, read, idOf: p => id.get(p) };
})(typeof window === 'undefined' ? globalThis : window);
