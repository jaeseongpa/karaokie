// Romanized Thai -> Thai script, for the web typing tool (site/type-thai/).
//
// clean, norm and translit are copied unchanged from the frozen web prototype (engine.js at the repository
// root, CLAUDE.md rule 3). The dictionary part follows the app's Swift engine, the reference implementation
// (ios/ThaiEngine/Sources/ThaiEngine/ThaiEngine.swift, ContextRules.swift, NextWords.swift,
// Romanization.swift typedVariants): frequency ranking, typing-habit variants, indexed typo tolerance and
// prediction, frequency-cost segmentation and the context rules. Expected behavior: tests/*.tsv, checked by
// tools/web-dict/check.js. No network, no storage: the page loads dict.txt and context.txt from its own folder.
(function (root) {
  'use strict';
  const clean = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

  // ---------- Copied from engine.js (frozen prototype) ----------
  function norm(input) {
    let s = clean(input);
    s = s.replace(/ck/g, 'k').replace(/x/g, 'ks').replace(/q/g, 'k').replace(/z/g, 's').replace(/v/g, 'w');
    s = s.replace(/ng/g, 'N');
    s = s.replace(/bp/g, 'p').replace(/dt/g, 't').replace(/[cs]h/g, 'c').replace(/j/g, 'c').replace(/g/g, 'k');
    s = s.replace(/([kpt])h/g, '$1').replace(/h(?![aeiouy])/g, '');
    s = s.replace(/uea|eua|uae/g, 'ua');
    s = s.replace(/eaw|iaw|iew|ieo|eao/g, 'iao');
    s = s.replace(/ie/g, 'ia');
    s = s.replace(/uu|eu/g, 'ue');
    s = s.replace(/ee+|ii+/g, 'i').replace(/oo+|ou/g, 'u').replace(/aa+/g, 'a');
    s = s.replace(/[eu]r(?![aeiou])/g, 'oe');
    s = s.replace(/r(?![aeiouy])/g, '');
    s = s.replace(/([kpt])[rl](?=[aeiou])/g, '$1');
    s = s.replace(/aew/g, 'aeo').replace(/aw(?![aeiou])/g, 'o').replace(/([aeiou])w(?![aeiou])/g, '$1o');
    s = s.replace(/([aeiou])y(?![aeiou])/g, '$1i');
    s = s.replace(/au/g, 'ao');
    s = s.replace(/[std]+d/g, 'd');
    s = s.replace(/b(?![aeiourlwy])/g, 'p').replace(/d(?![aeiourlwy])/g, 't');
    s = s.replace(/(.)\1+/g, '$1');
    s = s.replace(/[cs]$/, 't').replace(/l$/, 'n');
    s = s.replace(/(.)\1+/g, '$1');
    return s;
  }

  const INIT = [
    ['khr', 'คร'], ['khl', 'คล'], ['khw', 'คว'], ['phr', 'พร'], ['phl', 'พล'], ['thr', 'ทร'],
    ['kr', 'กร'], ['kl', 'กล'], ['kw', 'กว'], ['pr', 'ปร'], ['pl', 'ปล'], ['tr', 'ตร'],
    ['kh', 'ค'], ['ph', 'พ'], ['th', 'ท'], ['ch', 'ช'], ['sh', 'ช'], ['ng', 'ง'], ['bp', 'ป'], ['dt', 'ต'],
    ['k', 'ก'], ['g', 'ก'], ['j', 'จ'], ['c', 'ค'], ['q', 'ค'], ['s', 'ส'], ['z', 'ซ'], ['x', 'ซ'],
    ['d', 'ด'], ['t', 'ต'], ['n', 'น'], ['b', 'บ'], ['p', 'ป'], ['f', 'ฟ'], ['v', 'ว'], ['m', 'ม'],
    ['y', 'ย'], ['r', 'ร'], ['l', 'ล'], ['w', 'ว'], ['h', 'ห'],
  ];
  const VOWELS = [
    ['uea', 'เCือ', 'เCือF'], ['eua', 'เCือ', 'เCือF'],
    ['iao', 'เCียว', null], ['iew', 'เCียว', null], ['iaw', 'เCียว', null],
    ['aeo', 'แCว', null], ['aew', 'แCว', null],
    ['oei', 'เCย', null], ['oey', 'เCย', null], ['ery', 'เCย', null],
    ['ia', 'เCีย', 'เCียF'], ['ie', 'เCีย', 'เCียF'],
    ['ua', 'Cัว', 'CวF'],
    ['ai', 'ไC', null], ['ay', 'ไC', null],
    ['ao', 'เCา', null], ['au', 'เCา', null],
    ['oi', 'Cอย', null], ['oy', 'Cอย', null],
    ['ui', 'Cุย', null], ['uy', 'Cุย', null],
    ['aa', 'Cา', 'CาF'], ['ar', 'Cา', 'CาF'], ['ah', 'Cา', 'CาF'],
    ['ae', 'แC', 'แCF'],
    ['ee', 'Cี', 'CีF'], ['ii', 'Cี', 'CีF'],
    ['oo', 'Cู', 'CูF'],
    ['ue', 'Cือ', 'CึF'], ['eu', 'Cือ', 'CึF'],
    ['oe', 'เCอ', 'เCิF'], ['er', 'เCอ', 'เCิF'], ['ur', 'เCอ', 'เCิF'],
    ['or', 'Cอ', 'CอF'], ['aw', 'Cอ', 'CอF'],
    ['oh', 'โC', 'โCF'],
    ['a', 'Cา', 'CัF'], ['i', 'Cี', 'CิF'], ['u', 'Cู', 'CุF'], ['e', 'เC', 'เC็F'], ['o', 'โC', 'CF'],
  ];
  const FIN = [
    ['ng', 'ง'], ['ch', 'จ'], ['k', 'ก'], ['g', 'ก'], ['t', 'ด'], ['d', 'ด'], ['n', 'น'], ['l', 'น'],
    ['p', 'บ'], ['b', 'บ'], ['m', 'ม'], ['s', 'ส'], ['j', 'จ'],
  ];
  const isV = (c) => c !== undefined && 'aeiou'.includes(c);

  function translit(input) {
    const s = clean(input);
    let out = '', p = 0;
    while (p < s.length) {
      let C = 'อ', q = p;
      for (const [k, v] of INIT) if (s.startsWith(k, p)) { C = v; q = p + k.length; break; }
      let V = null;
      for (const v of VOWELS) {
        if (!s.startsWith(v[0], q)) continue;
        const nx = s[q + v[0].length];
        if ('rhwy'.includes(v[0].slice(-1)) && isV(nx)) continue;
        V = v; break;
      }
      if (!V) { out += C; p = q; continue; }
      q += V[0].length;
      let F = null;
      if (V[2]) {
        for (const [k, v] of FIN) {
          if (s.startsWith(k, q) && !isV(s[q + k.length])) { F = v; q += k.length; break; }
        }
      }
      out += (F ? V[2] : V[1]).replace('C', C).replace('F', F || '');
      p = q;
    }
    return out;
  }
  // ---------- End of the copy ----------

  // Typing-habit variants of the letters as typed (Romanization.typedVariants in the Swift engine).
  function typedVariants(s) {
    const out = [];
    if (!s) return out;
    const vowel = (c) => c !== undefined && 'aeiou'.includes(c);
    const at = (i) => (i >= 0 && i < s.length ? s[i] : undefined);
    const emit = (v, lr) => { if (v !== s && !out.some((o) => o.text === v)) out.push({ text: v, lr: !!lr }); };
    let v = '', k = 0;
    while (k < s.length) { // ow (not before a vowel) -> ao
      if (s[k] === 'o' && at(k + 1) === 'w' && !vowel(at(k + 2)) && !vowel(at(k - 1))) { v += 'ao'; k += 2; } else { v += s[k]; k += 1; }
    }
    emit(v);
    v = ''; k = 0;
    while (k < s.length) { // air (not before a vowel) -> ae
      if (s[k] === 'a' && at(k + 1) === 'i' && at(k + 2) === 'r' && !vowel(at(k + 3))) { v += 'ae'; k += 3; } else { v += s[k]; k += 1; }
    }
    emit(v);
    v = ''; k = 0;
    while (k < s.length) { // consonant + y (not before a vowel) -> ai
      if (s[k] === 'y' && k > 0 && !vowel(at(k - 1)) && at(k - 1) !== 'y' && !vowel(at(k + 1))) v += 'ai'; else v += s[k];
      k += 1;
    }
    emit(v);
    v = ''; k = 0;
    while (k < s.length) { // uu -> u
      if (s[k] === 'u' && at(k + 1) === 'u') { v += 'u'; k += 2; } else { v += s[k]; k += 1; }
    }
    emit(v);
    v = ''; k = 0;
    while (k < s.length) { // oo -> o (weak)
      if (s[k] === 'o' && at(k + 1) === 'o') { v += 'o'; k += 2; } else { v += s[k]; k += 1; }
    }
    emit(v, true);
    v = ''; k = 0;
    while (k < s.length) { // ee before a consonant -> e (weak)
      const c = at(k + 2);
      if (s[k] === 'e' && at(k + 1) === 'e' && c !== undefined && !vowel(c) && c !== 'y') { v += 'e'; k += 2; } else { v += s[k]; k += 1; }
    }
    emit(v, true);
    v = ''; k = 0;
    while (k < s.length) { // ue/eu not before a -> uea (weak)
      if (((s[k] === 'u' && at(k + 1) === 'e') || (s[k] === 'e' && at(k + 1) === 'u')) && at(k + 2) !== 'a' && at(k + 2) !== 'e') {
        v += 'uea'; k += 2;
        while (k < s.length && s[k] === 'e') k += 1;
      } else { v += s[k]; k += 1; }
    }
    emit(v, true);
    emit(s.replace(/l/g, 'r'), true); // l -> r (weak)
    return out;
  }

  // Weighted edit distance (ThaiEngine.lev): a repeated vowel letter costs `soft` to insert or delete.
  const isVowelCh = (c) => c === 'a' || c === 'e' || c === 'i' || c === 'o' || c === 'u';
  function indel(c, p, softH) {
    if (p === undefined) return 1;
    if (c === 'h') return isVowelCh(p) && p !== 'a' && p !== 'o' ? 1 : softH;
    if (isVowelCh(c) && c === p) return W.softVowel;
    return 1;
  }
  function wlev(a, b) {
    const m = a.length, n = b.length, softH = W.softH;
    if (m === 0 || n === 0) {
      let t = 0;
      if (m === 0) for (let j = 0; j < n; j++) t += indel(b[j], j > 0 ? b[j - 1] : undefined, softH);
      else for (let i = 0; i < m; i++) t += indel(a[i], i > 0 ? a[i - 1] : undefined, softH);
      return t;
    }
    let prev = new Array(n + 1), cur = new Array(n + 1);
    prev[0] = 0;
    for (let j = 1; j <= n; j++) prev[j] = prev[j - 1] + indel(b[j - 1], j > 1 ? b[j - 2] : undefined, softH);
    for (let i = 1; i <= m; i++) {
      const ai = a[i - 1];
      const del = indel(ai, i > 1 ? a[i - 2] : undefined, softH);
      cur[0] = prev[0] + del;
      for (let j = 1; j <= n; j++) {
        const bj = b[j - 1];
        const sub = prev[j - 1] + (ai === bj ? 0 : 1);
        const ins = cur[j - 1] + indel(bj, j > 1 ? b[j - 2] : undefined, softH);
        cur[j] = Math.min(prev[j] + del, ins, sub);
      }
      const t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }

  // Ranking weights: ThaiEngine.Weights defaults.
  const W = {
    distance: 2.0, softVowel: 0.5, softH: 1.0, keyKind: [0, 0, 0.3, 0.5, 1.5], cost: 1.0 / 40, noGloss: 0.05,
    segWord: 1.0, segShortWord: 1.5, segDistance: 0.3, segUnknownBase: 4.0, segUnknownPerLetter: 1.5,
    maxWordLength: 26, mergeMaxDistance: 1.0, mergeBonus: 1.0, predictions: 6, fuzzyResults: 3,
    fuzzyMinKeyLength: 4, typedVariant: 0.5, typedVariantLR: 1.5, uncommonCost: 80, segContext: 1.0,
  };
  const KINDS = { R: 0, M: 1, O: 2, V: 3, E: 4 };

  const VOCATIVES = new Set(['ครับ', 'คะ', 'ค่ะ', 'ขา', 'จ๋า', 'จ้า']);
  const CLAUSE_ENDER_WORDS = new Set(['ครับ', 'คะ', 'ค่ะ', 'นะ', 'จ้ะ', 'จ้า', 'ล่ะ', 'ไหม', 'มั้ย', 'แล้ว', 'เลย', 'ด้วย', 'อ่ะ', 'ป่ะ', 'ปะ', 'เหรอ', 'หรอ']);
  const FUNCTION_WORDS = new Set(['ให้', 'กับ', 'ของ', 'ที่', 'จะ', 'ได้', 'และ', 'หรือ', 'แต่', 'ก็', 'ว่า', 'ใน', 'จาก', 'เพื่อ', 'โดย', 'แล้ว']);
  const CLAUSE_ENDERS = new Set(['ครับ', 'คะ', 'ค่ะ', 'นะ', 'จ๊ะ', 'จ้ะ', 'จ้า', 'ล่ะ']);
  const MAI_QUESTION = ['ไหม', 'มั้ย'];

  // QWERTY neighbours (same row, and the touching keys of the rows above and below).
  const NEIGHBOURS = (() => {
    const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    const out = {};
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const n = [];
        if (i > 0) n.push(row[i - 1]);
        if (i + 1 < row.length) n.push(row[i + 1]);
        for (const rr of [r - 1, r + 1]) {
          if (rr < 0 || rr >= rows.length) continue;
          const lo = rr > r ? i - 1 : i, hi = rr > r ? i : i + 1;
          for (let j = lo; j <= hi; j++) if (j >= 0 && j < rows[rr].length) n.push(rows[rr][j]);
        }
        out[row[i]] = n;
      }
    });
    return out;
  })();
  const KEY_ALPHABET = 'abcdefghijklmnopqrstuvwxyzN';

  function lowerBound(arr, x) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] < x) lo = mid + 1; else hi = mid; }
    return lo;
  }

  function parseContext(text) {
    const t = { sets: new Map(), pairs: new Map(), fixes: new Map(), next: new Map() };
    const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    for (const line of text.split('\n')) {
      if (!line || line[0] === '#') continue;
      const f = line.split('\t');
      if (f.length !== 3) continue;
      if (f[0] === 'set') { if (!t.sets.has(f[1])) t.sets.set(f[1], new Set()); t.sets.get(f[1]).add(f[2]); }
      else if (f[0] === 'pair') push(t.pairs, f[1], f[2]);
      else if (f[0] === 'fix') push(t.fixes, f[2], f[1]);
      else if (f[0] === 'next') {
        t.next.set(f[1], f[2].split(',').map((x) => x.split(':')).filter((p) => p.length === 2).map(([th, roman]) => ({ th, roman })));
      }
    }
    t.has = (set, w) => { const s = t.sets.get(set); return !!s && s.has(w); };
    return t;
  }

  function createEngine(dictText, contextText) {
    // ---------- Dictionary (dict.txt from tools/web-dict/build.py) ----------
    const th = [], roman = [], spell = [], cost = [], gloss = [];
    const postings = new Map(); // key -> [id | kind << 24], ascending id
    let rareStart = -1;
    for (const line of dictText.split('\n')) {
      if (!line || line[0] === '#') continue;
      if (line[0] === '@') { const f = line.split('\t'); if (f[0] === '@rare') rareStart = +f[1]; continue; }
      const f = line.split('\t');
      const id = th.length;
      const c = f[1];
      th.push(f[0]);
      roman.push(f[2]);
      spell.push(f[3] ? f[3].split(',') : []);
      cost.push(parseInt(c, 10));
      gloss.push(!c.includes('!'));
      const add = (k, kind) => { let p = postings.get(k); if (!p) postings.set(k, (p = [])); p.push(id | (kind << 24)); };
      if (!c.includes('~')) add(norm(f[2]), 0);
      if (f[4]) for (const item of f[4].split(',')) add(item.slice(1), KINDS[item[0]]);
    }
    const size = th.length;
    if (rareStart < 0 || rareStart > size) rareStart = size;
    const sortedKeys = Array.from(postings.keys()).sort();
    const romOrder = Array.from({ length: size }, (_, i) => i)
      .sort((a, b) => (roman[a] < roman[b] ? -1 : roman[a] > roman[b] ? 1 : a - b));
    const romSorted = romOrder.map((i) => roman[i]);
    const T = parseContext(contextText || '');

    const entry = (id) => ({ id, th: th[id], cost: cost[id], isRare: id >= rareStart });
    const hasGloss = (id) => gloss[id];

    function distance(raw, id) {
      let best = wlev(raw, roman[id]);
      if (best === 0 || !spell[id].length) return best;
      for (const s of spell[id]) {
        best = Math.min(best, wlev(raw, s));
        if (best === 0) return 0;
      }
      return best;
    }
    const romanDistance = (raw, id) => wlev(raw, roman[id]);
    const score = (d, kind, id) => W.distance * d + W.keyKind[kind] + W.cost * cost[id] + (hasGloss(id) ? 0 : W.noGloss);
    const ranked = (hits) => hits.sort((a, b) => (a.score !== b.score ? a.score - b.score : a.id - b.id))
      .map((h) => ({ entry: entry(h.id), d: h.d, keyKind: h.kind, score: h.score }));

    function hitsForKey(plist, raw, out, seen, extra) {
      for (const p of plist) {
        const id = p & 0xffffff, kind = p >>> 24;
        if (seen.has(id)) continue;
        seen.add(id);
        const d = distance(raw, id) + (extra || 0);
        out.push({ id, kind, d, score: score(d, kind, id) });
      }
    }

    const lookupCache = new Map();
    function lookup(raw) {
      let m = lookupCache.get(raw);
      if (m) return m;
      m = lookupUncached(raw);
      if (lookupCache.size > 200) lookupCache.clear();
      lookupCache.set(raw, m);
      return m;
    }
    function lookupUncached(raw) {
      const key = norm(raw);
      if (!key) return [];
      const out = [], seen = new Set();
      const c = clean(raw);
      const pl = postings.get(key);
      if (pl) hitsForKey(pl, c, out, seen);
      if (W.typedVariant >= 0) {
        for (const v of typedVariants(c)) {
          const vk = norm(v.text);
          if (vk === key) continue;
          const vp = postings.get(vk);
          if (vp) hitsForKey(vp, v.text, out, seen, v.lr ? W.typedVariantLR : W.typedVariant);
        }
      }
      return ranked(out);
    }

    function fuzzy(raw) {
      const key = norm(raw);
      if (key.length < W.fuzzyMinKeyLength) return [];
      const variants = new Set();
      for (let i = 0; i < key.length; i++) {
        variants.add(key.slice(0, i) + key.slice(i + 1));
        if (i + 1 < key.length && key[i] !== key[i + 1]) variants.add(key.slice(0, i) + key[i + 1] + key[i] + key.slice(i + 2));
        for (const c of KEY_ALPHABET) if (c !== key[i]) variants.add(key.slice(0, i) + c + key.slice(i + 1));
      }
      for (let i = 0; i <= key.length; i++) for (const c of KEY_ALPHABET) variants.add(key.slice(0, i) + c + key.slice(i));
      const r = clean(raw), out = [], seen = new Set();
      for (const v of variants) { const pl = postings.get(v); if (pl) hitsForKey(pl, r, out, seen); }
      return ranked(out).slice(0, W.fuzzyResults);
    }

    function neighbourKeyTypos(raw) {
      if (raw.length < 2 || raw.length > 3) return [];
      const out = [], seen = new Set();
      for (let i = 0; i < raw.length; i++) {
        for (const c of NEIGHBOURS[raw[i]] || []) {
          const v = raw.slice(0, i) + c + raw.slice(i + 1);
          for (const m of lookup(v)) {
            if (m.entry.cost >= W.uncommonCost || seen.has(m.entry.id)) continue;
            seen.add(m.entry.id);
            out.push({ entry: m.entry, d: m.d + 1, keyKind: m.keyKind, score: m.score + W.distance });
          }
        }
      }
      return out.sort((a, b) => a.score - b.score).slice(0, W.fuzzyResults);
    }

    function predictions(raw) {
      const limit = W.predictions;
      const smallest = (k, skip, feed) => {
        const best = [];
        if (k <= 0) return best;
        feed((id) => {
          if (id < 0 || id >= rareStart || skip.includes(id)) return;
          if (best.length === k && id >= best[k - 1]) return;
          let i = best.length;
          while (i > 0 && best[i - 1] > id) i--;
          if (i > 0 && best[i - 1] === id) return;
          best.splice(i, 0, id);
          if (best.length > k) best.pop();
        });
        return best;
      };
      const byLetters = smallest(limit, [], (offer) => {
        for (let i = lowerBound(romSorted, raw); i < size && romSorted[i].startsWith(raw); i++) {
          const id = romOrder[i];
          if (roman[id].length > raw.length) offer(id);
        }
      });
      const key = norm(raw);
      if (byLetters.length >= limit || !key) return byLetters;
      const byKey = smallest(limit - byLetters.length, byLetters, (offer) => {
        let i = lowerBound(sortedKeys, key);
        if (i < sortedKeys.length && sortedKeys[i] === key) i++; // the exact key itself
        for (; i < sortedKeys.length && sortedKeys[i].startsWith(key); i++) {
          for (const p of postings.get(sortedKeys[i])) offer(p & 0xffffff);
        }
      });
      return byLetters.concat(byKey);
    }

    // ---------- Segmentation ----------
    const segCache = new Map();
    function segmentWord(sub, typedLength) {
      if (segCache.has(sub)) return segCache.get(sub);
      let result = null;
      const key = norm(sub);
      const pl = key ? postings.get(key) : null;
      if (pl) {
        const base = W.segWord + (typedLength <= 2 ? W.segShortWord : 0);
        let bestCost = Infinity;
        for (const p of pl) {
          const id = p & 0xffffff, kind = p >>> 24;
          if (id >= rareStart) break;
          const freq = W.cost * cost[id];
          if (base + freq >= bestCost) break;
          const d = distance(sub, id);
          const c = base + freq + W.segDistance * d + W.keyKind[kind] + (hasGloss(id) ? 0 : W.noGloss);
          if (c < bestCost) { bestCost = c; result = { id, cost: c }; }
        }
      }
      if (segCache.size > 2000) segCache.clear();
      segCache.set(sub, result);
      return result;
    }
    function segmentContextWord(sub, typedLength, want) {
      const key = norm(sub);
      const pl = key ? postings.get(key) : null;
      if (!pl) return null;
      const base = W.segWord + (typedLength <= 2 ? W.segShortWord : 0);
      let best = null;
      for (const p of pl) {
        const id = p & 0xffffff, kind = p >>> 24;
        if (id >= rareStart) break;
        if (!want.includes(th[id])) continue;
        const c = base + W.cost * cost[id] + W.segDistance * distance(sub, id) + W.keyKind[kind] + (hasGloss(id) ? 0 : W.noGloss);
        if (!best || c < best.cost) best = { id, cost: c };
      }
      return best;
    }

    function segment(rawInput) {
      const u = clean(rawInput), n = u.length;
      if (!n) return { th: '', parts: [], allKnown: true };
      const costs = new Array(n + 1).fill(Infinity);
      const back = Array.from({ length: n + 1 }, () => ({ i: 0, id: -1 }));
      costs[0] = 0;
      for (let i = 0; i < n; i++) {
        if (costs[i] === Infinity) continue;
        const want = W.segContext > 0 && back[i].id >= 0 ? T.pairs.get(th[back[i].id]) : undefined;
        for (let j = i + 1; j <= Math.min(n, i + W.maxWordLength); j++) {
          const sub = u.slice(i, j);
          const w = segmentWord(sub, j - i);
          if (w) { const c = costs[i] + w.cost; if (c < costs[j]) { costs[j] = c; back[j] = { i, id: w.id }; } }
          if (want) {
            const w2 = segmentContextWord(sub, j - i, want);
            if (w2) { const c = costs[i] + w2.cost - W.segContext; if (c < costs[j]) { costs[j] = c; back[j] = { i, id: w2.id }; } }
          }
          const c2 = costs[i] + W.segUnknownBase + W.segUnknownPerLetter * (j - i);
          if (c2 < costs[j]) { costs[j] = c2; back[j] = { i, id: -1 }; }
        }
      }
      const parts = [], pieces = [];
      for (let j = n; j > 0;) {
        const b = back[j];
        const sub = u.slice(b.i, j);
        parts.push(b.id >= 0 ? { th: th[b.id], known: true } : { th: translit(sub), known: false });
        pieces.push({ raw: sub, id: b.id });
        j = b.i;
      }
      parts.reverse(); pieces.reverse();
      contextPass(parts, pieces);
      return { th: parts.map((p) => p.th).join(''), parts, allKnown: parts.every((p) => p.known) };
    }

    function contextPass(parts, pieces) {
      let prev = null;
      for (let i = 0; i < parts.length; i++) {
        if (pieces[i].id < 0) { prev = null; continue; }
        let exact = lookup(pieces[i].raw).filter((m) => !m.entry.isRare);
        const k = exact.findIndex((m) => m.entry.id === pieces[i].id);
        if (k >= 0) { exact = exact.slice(); exact.unshift(exact.splice(k, 1)[0]); }
        else { prev = { raw: pieces[i].raw, th: parts[i].th, isDeliberate: false, before: null }; continue; }
        if (prev && i > 0) {
          const fixed = negationCorrection(prev, exact) || numberCorrection(prev, exact) || compoundCorrection(prev, exact);
          if (fixed) {
            const word = exact[0].entry.th;
            if (fixed.th.endsWith(word)) {
              const before = fixed.th.slice(0, fixed.th.length - word.length);
              const m = lookup(prev.raw).find((x) => x.entry.th === before);
              if (m) parts[i - 1] = { th: m.entry.th, known: true };
            }
          }
          exact = contextRules(contextRanked(exact, parts[i - 1].th),
            { raw: prev.raw, th: parts[i - 1].th, isDeliberate: false, before: prev.before });
        }
        const w = exact[0].entry;
        parts[i] = { th: w.th, known: true };
        prev = { raw: pieces[i].raw, th: w.th, isDeliberate: false,
          before: i > 0 && pieces[i - 1].id >= 0 ? { raw: pieces[i - 1].raw, th: parts[i - 1].th, isDeliberate: false } : null };
      }
    }

    // ---------- Context (ContextRules.swift, NextWords.swift) ----------
    const moveFirst = (m, pick) => {
      const i = m.findIndex(pick);
      if (i <= 0) return m;
      const out = m.slice();
      const x = out.splice(i, 1)[0];
      out.unshift(x);
      return out;
    };
    const contexts = (prev) => (prev.before ? [prev.th, prev.before.th + prev.th] : [prev.th]);

    function contextRules(exact, prev) {
      if (!prev || exact.length <= 1) return exact;
      const p = prev.th, ctx = contexts(prev);
      const tt = (m) => m.entry.th;
      let out = exact;
      if (ctx.some((c) => T.has('questionWords', c))) {
        const k = out.findIndex((m) => tt(m) === 'คะ'), f = out.findIndex((m) => tt(m) === 'ค่ะ');
        if (k >= 0 && f >= 0 && f < k) out = moveFirst(out, (m) => tt(m) === 'คะ');
      }
      if (tt(out[0]) === 'ไม่' && !T.has('negationLeads', p)) out = moveFirst(out, (m) => MAI_QUESTION.includes(tt(m)));
      if (T.has('numberWords', p) && !T.has('countingWords', tt(out[0]))) out = moveFirst(out, (m) => T.has('countingWords', tt(m)));
      if ((T.has('honorifics', p) || T.has('nameHonorifics', p)) && !T.has('names', tt(out[0])) && out.some((m) => T.has('names', tt(m)))) {
        out = moveFirst(out, (m) => T.has('names', tt(m)));
      }
      for (const c of ctx.slice().reverse()) {
        const want = T.pairs.get(c);
        if (!want) continue;
        if (!want.includes(tt(out[0]))) {
          const w = want.find((x) => out.some((m) => tt(m) === x));
          if (w !== undefined) out = moveFirst(out, (m) => tt(m) === w);
        }
        break;
      }
      return out;
    }

    function compoundCorrection(prev, exact) {
      if (prev.isDeliberate) return null;
      const p = prev.th;
      if (prev.before) {
        const bt = prev.before.th;
        if ((T.pairs.get(bt) || []).includes(p) || (T.fixes.get(p) || []).includes(bt)) return null;
      }
      for (const word of exact.slice(0, 5)) {
        const targets = T.fixes.get(word.entry.th);
        if (!targets || targets.includes(p)) continue;
        const homophones = lookup(prev.raw).filter((m) => m.keyKind <= 2);
        let m = null;
        for (const t of targets) { m = homophones.find((h) => h.entry.th === t); if (m) break; }
        if (!m) continue;
        return { th: m.entry.th + word.entry.th, row: m.entry.th + '+' + word.entry.th };
      }
      return null;
    }

    function honorificCorrection(prev, exact) {
      const p = prev.th;
      if (prev.isDeliberate || T.has('honorifics', p) || !exact.length) return null;
      const word = exact[0];
      const w = word.entry.th;
      const atStart = !prev.before;
      if (prev.before) {
        const bt = prev.before.th;
        if (T.has('numberWords', bt) || (T.pairs.get(bt) || []).includes(p)) return null;
      }
      if ((T.fixes.get(w) || []).includes(p) || (T.pairs.get(p) || []).includes(w)) return null;
      const vocative = atStart && VOCATIVES.has(w);
      if (!vocative) {
        for (const set of ['countingWords', 'numberWords', 'questionWords', 'clauseStarters']) if (T.has(set, w)) return null;
        if (CLAUSE_ENDER_WORDS.has(w)) return null;
      }
      const h = lookup(prev.raw).find((m) => m.keyKind <= 2 && T.has('honorifics', m.entry.th));
      if (!h) return null;
      if (h.entry.th === 'พี่' ? prev.th !== 'ปี' : !atStart) return null;
      const ht = h.entry.th;
      const w2 = exact.slice(0, 5).find((m) => (T.fixes.get(m.entry.th) || []).includes(ht))
        || exact.slice(0, 8).find((m) => T.has('names', m.entry.th)) || word;
      return { th: h.entry.th + w2.entry.th };
    }

    function repeatCorrection(prev, raw, exact) {
      if (prev.isDeliberate || clean(prev.raw) !== raw || !exact.length) return null;
      const word = exact[0];
      if (word.entry.th !== prev.th || prev.th.endsWith('ๆ')) return null;
      const w = word.entry.th;
      for (const set of ['questionWords', 'negationLeads', 'clauseStarters', 'numberWords', 'countingWords', 'honorifics']) {
        if (T.has(set, w)) return null;
      }
      if (CLAUSE_ENDER_WORDS.has(w) || FUNCTION_WORDS.has(w)) return null;
      const doubled = prev.th + 'ๆ';
      const m = lookup(prev.raw + raw).find((x) => x.entry.th === doubled);
      if (m && m.entry.cost >= W.uncommonCost) return null;
      return { th: doubled };
    }

    function numberCorrection(prev, exact) {
      if (prev.isDeliberate || T.has('numberWords', prev.th) || !exact.length) return null;
      const unit = exact[0];
      if (!T.has('numberFixUnits', unit.entry.th)) return null;
      const number = lookup(prev.raw).find((m) => m.keyKind <= 2 && T.has('numberFixTargets', m.entry.th));
      if (!number) return null;
      if (prev.th === 'หา' && ['คน', 'ที่', 'ที'].includes(unit.entry.th)) return null;
      return { th: number.entry.th + unit.entry.th };
    }

    function negationCorrection(prev, exact) {
      if (prev.isDeliberate || prev.th !== 'ไหม' || !exact.length) return null;
      const word = exact[0];
      if (exact.some((m) => CLAUSE_ENDERS.has(m.entry.th))) return null;
      if (T.has('clauseStarters', word.entry.th)) return null;
      return { th: 'ไม่' + word.entry.th };
    }

    function contextRanked(matches, previous) {
      if (previous == null) return matches;
      const followers = T.next.get(previous);
      if (!followers) return matches;
      const order = followers.map((f) => f.th);
      const rank = (m) => order.indexOf(m.entry.th);
      const listed = matches.filter((m) => rank(m) >= 0).sort((a, b) => rank(a) - rank(b));
      return listed.length ? listed.concat(matches.filter((m) => rank(m) < 0)) : matches;
    }

    // ---------- Candidates ----------
    /**
     * Candidates for the letters being typed.
     * prev: the previous committed word {raw, th, isDeliberate, before: {raw, th, isDeliberate} | null}.
     * Candidate: {th, consume (letters used), kind, mergeCount (previous words it replaces: 0, 1 or 2)}.
     */
    function candidates(rawInput, prev) {
      const raw = clean(rawInput);
      if (!raw) return [];
      const out = [], seen = new Set();
      const add = (t, consume, kind, mergeCount) => {
        if (!t) return;
        const mc = mergeCount || 0;
        const key = t + '|' + consume + '|' + mc;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ th: t, consume, kind, mergeCount: mc });
      };
      const n = raw.length;
      const exact = contextRules(contextRanked(lookup(raw), prev ? prev.th : null), prev);

      if (prev) {
        const fixed = honorificCorrection(prev, exact);
        if (fixed) add(fixed.th, n, 'merge', 1);
      }

      const lateMerges = [];
      if (prev && prev.raw) {
        const prevMatch = lookup(prev.raw).find((m) => m.entry.th === prev.th);
        const prevDR = prevMatch ? romanDistance(clean(prev.raw), prevMatch.entry.id) : 0;
        const exactDR = exact.length ? romanDistance(raw, exact[0].entry.id) : 0;
        const partsD = prevDR + exactDR;
        const maxD = W.mergeMaxDistance + partsD;
        const merged = lookup(prev.raw + raw).filter((m) => m.d <= maxD && !m.entry.isRare);
        const sep = prev.th + (exact.length ? exact[0].entry.th : '');
        const sepScore = (prevMatch ? prevMatch.score : 0) + (exact.length ? exact[0].score : 0) + W.mergeBonus;
        let belowSep = false;
        const keepsCommon = merged.some((m) => m.entry.th.startsWith(prev.th) && m.entry.cost < W.uncommonCost && m.entry.th !== sep);
        for (const m of merged) {
          if (m.entry.th === sep) { belowSep = true; continue; }
          const keepsPrev = m.entry.th.startsWith(prev.th);
          if (prev.isDeliberate && !keepsPrev) continue;
          if (!keepsPrev && keepsCommon) { lateMerges.push(m); continue; } // mergeDiscount 5
          const mergeScore = keepsPrev ? m.score - W.distance * (m.d - Math.max(0, m.d - partsD)) : m.score;
          if (belowSep || mergeScore > sepScore) lateMerges.push(m); else add(m.entry.th, n, 'merge', 1);
        }
      }
      if (prev && prev.before && prev.raw && prev.before.raw) {
        const before = prev.before;
        let partsD = 0, partsScore = 0;
        for (const [r, t] of [[before.raw, before.th], [prev.raw, prev.th]]) {
          const m = lookup(r).find((x) => x.entry.th === t);
          if (m) { partsD += romanDistance(clean(r), m.entry.id); partsScore += m.score; }
        }
        if (exact.length) { partsD += romanDistance(raw, exact[0].entry.id); partsScore += exact[0].score; }
        const sep = before.th + prev.th + (exact.length ? exact[0].entry.th : '');
        let altScore = Infinity;
        const b = lookup(before.raw).find((x) => x.entry.th === before.th);
        const two = lookup(prev.raw + raw).find((x) => !x.entry.isRare && x.entry.cost < W.uncommonCost);
        if (b && two) altScore = b.score + two.score + W.mergeBonus;
        const kept = before.isDeliberate || prev.isDeliberate ? before.th + prev.th : '';
        for (const m of lookup(before.raw + prev.raw + raw)) {
          if (m.entry.isRare || m.entry.cost >= W.uncommonCost || m.d > W.mergeMaxDistance + partsD
            || m.entry.th === sep || !m.entry.th.startsWith(kept)) continue;
          const mergeScore = m.score - W.distance * Math.min(m.d, partsD);
          if (mergeScore <= partsScore + 2 * W.mergeBonus && mergeScore <= altScore) add(m.entry.th, n, 'merge', 2);
        }
      }
      if (prev) {
        const neg = negationCorrection(prev, exact);
        if (neg) add(neg.th, n, 'merge', 1);
        const fixed = numberCorrection(prev, exact) || compoundCorrection(prev, exact) || repeatCorrection(prev, raw, exact);
        if (fixed) add(fixed.th, n, 'merge', 1);
      }
      const cut = W.uncommonCost;
      const uncommon = exact.slice(1).filter((m) => m.entry.cost >= cut);
      exact.forEach((m, i) => { if (i === 0 || m.entry.cost < cut) add(m.entry.th, n, 'word'); });
      for (const m of lateMerges) add(m.entry.th, n, 'merge', 1);

      const predicted = n >= 2 ? predictions(raw) : [];
      if (!exact.length) {
        const seg = segment(raw);
        if (seg.allKnown) add(seg.th, n, 'phrase');
        for (const m of fuzzy(raw)) add(m.entry.th, n, 'fuzzy');
        for (const m of neighbourKeyTypos(raw)) add(m.entry.th, n, 'fuzzy');
        for (const id of predicted) add(th[id], n, 'predict');
        if (!seg.allKnown) add(seg.th, n, 'guess');
        let partial = 0;
        for (let len = n - 1; len >= 2 && partial < 4; len--) {
          for (const m of lookup(raw.slice(0, len)).slice(0, 2)) { add(m.entry.th, len, 'partial'); partial++; }
        }
        add(translit(raw), n, 'guess');
      } else {
        for (const id of predicted) if (cost[id] < cut) add(th[id], n, 'predict');
        for (const m of uncommon) add(m.entry.th, n, 'word');
        for (const id of predicted) if (cost[id] >= cut) add(th[id], n, 'predict');
      }
      return out;
    }

    /** The previous-word state after committing candidate `c` typed as `typed` (ThaiEngine.after). */
    function after(c, typed, prev, deliberate) {
      const raw = clean(typed);
      if (c.mergeCount === 0) {
        return { raw, th: c.th, isDeliberate: deliberate,
          before: prev ? { raw: prev.raw, th: prev.th, isDeliberate: prev.isDeliberate } : null };
      }
      if (c.mergeCount === 1) {
        return { raw: (prev ? prev.raw : '') + raw, th: c.th, isDeliberate: deliberate, before: prev ? prev.before : null };
      }
      return { raw: (prev && prev.before ? prev.before.raw : '') + (prev ? prev.raw : '') + raw, th: c.th,
        isDeliberate: deliberate, before: null };
    }

    /** Converts a whole space-separated romanized sentence (first candidate for each word). */
    function convert(text) {
      let prev = null;
      const res = [];
      for (const tok of text.split(/\s+/).filter(Boolean)) {
        if (!/[a-z]/i.test(tok)) { res.push(tok); prev = null; continue; }
        const c = candidates(tok, prev)[0];
        prev = after(c, tok, prev, false);
        res.splice(res.length - Math.min(c.mergeCount, res.length), Math.min(c.mergeCount, res.length));
        res.push(c.th);
      }
      return res.join('');
    }

    return { candidates, convert, after, lookup, segment, size };
  }

  const api = { createEngine, norm, translit, clean, typedVariants };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThaiEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
