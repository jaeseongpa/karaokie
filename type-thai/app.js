// The typing box of the web tool, usable on any page of the site:
//
//   <link rel="stylesheet" href="/type-thai/tool.css">        (relative path from the page)
//   <div class="card tool" data-thai-typer data-examples="khit thueng na|aroi mak" data-try></div>
//   <script src=".../type-thai/engine.js"></script><script src=".../type-thai/app.js"></script>
//
// Options (data attributes on the box): data-examples (example buttons, `|`-separated), data-demo (one
// romanized phrase: placeholder and a "Type it for me" button), data-try (fill and type the `try` query
// parameter of the address, e.g. ?try=khit%20thueng%20na).
//
// Everything runs in the browser. The only requests are dict.txt and context.txt next to this script, loaded
// once per page and shared by every box; every page uses the same addresses, so the browser cache serves them
// across pages. Nothing typed is sent or stored (no cookies, no localStorage).
(function () {
  'use strict';
  // The free keyboard shows the first suggestions; the full list of a sound is a Karaokie Plus feature.
  const MAX_THAI = 9;
  const base = (document.currentScript && document.currentScript.src) || location.href;
  const dataUrl = (f) => new URL(f, base).href;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let enginePromise = null;
  function loadEngine() {
    if (!enginePromise) {
      enginePromise = Promise.all(['dict.txt', 'context.txt'].map((f) => fetch(dataUrl(f)).then((r) => {
        if (!r.ok) throw new Error(f + ' ' + r.status);
        return r.text();
      }))).then(([d, c]) => ThaiEngine.createEngine(d, c));
    }
    return enginePromise;
  }

  let counter = 0;
  function mount(root) {
    const id = 'tt' + (++counter);
    const demo = root.dataset.demo || '';
    root.innerHTML =
      `<label for="${id}-out">Your Thai text</label>` +
      `<textarea id="${id}-out" class="tt-out" lang="th" rows="${demo ? 2 : 3}" placeholder="Thai appears here" autocomplete="off" spellcheck="false"></textarea>` +
      '<div class="actions"><button type="button" class="tt-copy">Copy</button><button type="button" class="tt-clear">Clear</button></div>' +
      `<label for="${id}-typing">Type the sound here</label>` +
      `<input id="${id}-typing" class="tt-typing" type="text" lang="en" placeholder="e.g. ${esc(demo || 'sawasdee krub')}" ` +
      `autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="enter" aria-describedby="${id}-hint">` +
      '<div class="tt-cands" aria-label="Suggestions"><span class="note">Loading the dictionary…</span></div>' +
      `<p class="hint" id="${id}-hint">Space picks the first word. Tap another word to pick it instead. Enter keeps the letters as you typed them.</p>` +
      '<div class="examples"></div>';
    const q = (c) => root.querySelector(c);
    const out = q('.tt-out'), typing = q('.tt-typing'), cands = q('.tt-cands'), ex = q('.examples');
    let engine = null;
    let buf = '';        // letters being typed (lowercase a-z)
    let typed = '';      // the same letters as typed (case kept), for the keep-as-typed suggestion
    let last = null;     // the previous committed word (ThaiEngine.Previous)
    let list = [];       // shown candidates

    // The previous word counts only while it is still at the end of the text (the user may edit the text).
    function mergeablePrevious() {
      if (!last || !out.value.endsWith(last.th)) return null;
      const p = Object.assign({}, last);
      if (p.before && !out.value.endsWith(p.before.th + p.th)) p.before = null;
      return p;
    }

    function render() {
      if (!engine) return;
      list = [];
      if (buf) {
        const thai = engine.candidates(buf, mergeablePrevious()).slice(0, MAX_THAI);
        // The letters as typed: right after a sound guess when the dictionary has no word, else last.
        const onlyGuesses = thai.every((c) => c.kind === 'guess' || c.kind === 'partial');
        const raw = { th: typed.toLowerCase() === buf ? typed : buf, consume: buf.length, kind: 'raw', mergeCount: 0 };
        list = thai.slice();
        list.splice(thai.length && onlyGuesses ? 1 : thai.length, 0, raw);
      }
      cands.innerHTML = list.length
        ? list.map((c, i) => `<button type="button" class="cand${i === 0 ? ' first' : ''}${c.kind === 'raw' ? ' raw' : ''}" data-i="${i}"` +
            (c.kind === 'raw' ? ` lang="en" aria-label="Keep ${esc(c.th)} as typed"` : ' lang="th"') + '>' +
            (i < 9 ? `<sup>${i + 1}</sup>` : '') + esc(c.th) + '</button>').join('')
        : '<span class="note">Suggestions appear here as you type.</span>';
      cands.scrollLeft = 0;
    }

    function append(text) {
      out.value += text;
      out.scrollTop = out.scrollHeight;
    }

    // Commits candidate i of the current list. deliberate: picked by the user, so later words leave it alone.
    function choose(i, deliberate) {
      const c = list[i];
      if (!c) return;
      if (c.kind === 'raw') { append(c.th); last = null; buf = ''; return; }
      const raw = buf, rawUsed = raw.slice(0, c.consume);
      const prev = mergeablePrevious();
      let merged = 0;
      if (c.mergeCount > 0 && prev && (c.mergeCount === 1 || prev.before)) {
        const replaced = (c.mergeCount >= 2 ? prev.before.th : '') + prev.th;
        if (out.value.endsWith(replaced)) {
          out.value = out.value.slice(0, out.value.length - replaced.length);
          merged = c.mergeCount >= 2 ? 2 : 1;
        }
      }
      append(c.th);
      last = engine.after(Object.assign({}, c, { mergeCount: merged }), rawUsed, prev, deliberate);
      buf = raw.slice(c.consume);
    }

    function commitFirst() { if (buf) { render(); choose(0, false); } }

    // Reads the typing field: letters stay in it as the word being typed; a space, digit or punctuation
    // commits the word first (a digit 1-9 right after letters picks that suggestion, as on a computer).
    function onInput() {
      if (!engine) return;
      let v = typing.value;
      for (;;) {
        const m = /[^A-Za-z]/.exec(v);
        if (!m) break;
        const word = v.slice(0, m.index), ch = m[0];
        v = v.slice(m.index + 1);
        buf = word.toLowerCase();
        typed = word;
        if (buf && /[1-9]/.test(ch)) {
          render();
          if (list[+ch - 1]) { choose(+ch - 1, true); v = buf + v; buf = ''; continue; }
        }
        if (buf) {
          commitFirst();
          // Space commits one word (Thai has no spaces between words); letters it did not use stay typed.
          if (ch === ' ' || ch === ' ') { v = buf + v; buf = ''; continue; }
          for (let guard = 0; buf && guard < 50; guard++) { typed = buf; commitFirst(); }
        }
        append(ch === ' ' ? ' ' : ch);
        last = null;
      }
      buf = v.toLowerCase();
      typed = v;
      if (typing.value !== v) typing.value = v;
      render();
    }

    function deleteBack() {
      const chars = Array.from(out.value);
      chars.pop();
      out.value = chars.join('');
    }

    function reset() { out.value = ''; typing.value = ''; buf = typed = ''; last = null; render(); }

    let handledDelete = 0;
    typing.addEventListener('keydown', (e) => {
      if (!engine || e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (typing.value) { append(typing.value); last = null; buf = typed = ''; typing.value = ''; render(); }
        else append('\n');
      } else if (e.key === 'Escape') {
        typing.value = ''; buf = typed = ''; render();
      } else if (e.key === 'Backspace' && typing.value === '') {
        e.preventDefault();
        handledDelete = e.timeStamp;
        deleteBack();
      }
    });
    // Some phone keyboards report backspace on an empty field only as an input event.
    typing.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'deleteContentBackward' && typing.value === '' && e.timeStamp - handledDelete > 50) {
        e.preventDefault();
        deleteBack();
      }
    });
    typing.addEventListener('input', onInput);

    // Keep the phone keyboard up: a tap on a suggestion must not take the focus from the typing field.
    cands.addEventListener('pointerdown', (e) => { if (e.target.closest('.cand')) e.preventDefault(); });
    cands.addEventListener('mousedown', (e) => { if (e.target.closest('.cand')) e.preventDefault(); });
    cands.addEventListener('click', (e) => {
      const b = e.target.closest('.cand');
      if (!b) return;
      choose(+b.dataset.i, true);
      typing.value = typed = buf;
      render();
      typing.focus();
    });

    q('.tt-clear').addEventListener('click', () => { reset(); typing.focus(); });
    const copy = q('.tt-copy');
    copy.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(out.value); ok = true; } catch (_) {
        out.select();
        try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      }
      copy.textContent = ok ? 'Copied' : 'Select the text and copy it';
      setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
    });

    // Typed into the field letter by letter, the same path as real typing.
    let run = 0;
    function autoType(text) {
      if (!engine) return;
      const n = ++run;
      reset();
      const chars = (text + ' ').split('');
      (function step() {
        if (n !== run || !chars.length) return;
        typing.value += chars.shift();
        onInput();
        setTimeout(step, 60);
      })();
    }
    const examples = (root.dataset.examples || '').split('|').filter(Boolean);
    if (demo) examples.unshift(demo);
    if (examples.length) {
      ex.insertAdjacentHTML('beforeend', `<span>${demo ? '' : 'Try:'}</span>`);
      examples.forEach((x, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = demo && i === 0 ? 'Type it for me' : x;
        b.dataset.text = x;
        ex.appendChild(b);
      });
      ex.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') autoType(e.target.dataset.text); });
    }

    loadEngine().then((e) => {
      engine = e;
      onInput();
      const tryText = 'try' in root.dataset ? new URLSearchParams(location.search).get('try') : null;
      if (tryText && /^[A-Za-z ]{1,80}$/.test(tryText)) autoType(tryText.trim().toLowerCase());
    }).catch(() => {
      cands.innerHTML = '<span class="note">The dictionary could not be loaded. Please reload the page.</span>';
    });
  }

  document.querySelectorAll('[data-thai-typer]').forEach(mount);
  // Copy buttons for fixed text: <button data-copy="คิดถึงนะ">Copy</button>
  document.querySelectorAll('button[data-copy]').forEach((b) => {
    const label = b.textContent;
    b.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(b.dataset.copy); ok = true; } catch (_) { ok = false; }
      b.textContent = ok ? 'Copied' : 'Select the text and copy it';
      setTimeout(() => { b.textContent = label; }, 1500);
    });
  });
  window.ThaiTyper = { mount };
})();
