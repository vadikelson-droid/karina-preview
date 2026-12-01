/* Каріна Захараш — behaviour only. Every page is pre-rendered by build/build.mjs (texts, photos, links);
   this file adds: fit-to-width giant lines, reveal on scroll, the lightbox (scoped to the sheet of the page,
   #f14 links, swipe, filmstrip, end card), booking sheet (only when WhatsApp is set), sticky CTA, series
   top bar + menu, "show more", language links that keep the current #section, and the ?for=karina surprise.
   Vanilla ES5-ish, no dependencies. Page data comes from <script type="application/json" id="kz">. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  root.classList.add('js');
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  var CFG = {};
  try { CFG = JSON.parse(($('#kz') || {}).textContent || '{}'); } catch (e) { CFG = {}; }
  var UI = CFG.ui || {}, F = CFG.frames || [], BASE = CFG.base || '/';
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hasIO = 'IntersectionObserver' in window;
  var WIDE = window.matchMedia ? matchMedia('(min-width: 900px)') : { matches: false };

  /* ---------- old single-URL links (?lang=en) → the real page of that language ---------- */
  var lq = /[?&]lang=(ua|uk|en)(?:&|$)/i.exec(location.search);
  if (lq) {
    var want = lq[1].toLowerCase() === 'en' ? 'en' : 'ua', other = $('[data-lang-link]');
    if (want !== CFG.lang && other) { location.replace(other.getAttribute('href') + location.hash); return; }
  }

  /* ---------- giant fit-to-width lines ---------- */
  function fitAll() {
    var wide = window.innerWidth >= 900, maxPx = wide ? 160 : 9999, vh = wide ? .16 : .42;
    $$('.fit').forEach(function (el) {
      var box = el.closest('.fitbox'); if (!box) return;
      var w = box.clientWidth; if (!w) return;            // hidden (e.g. "show more" group): keep the CSS guess
      el.style.fontSize = '100px';
      var tw = el.getBoundingClientRect().width;
      if (tw > 0) el.style.fontSize = Math.min(Math.floor(100 * w / tw * .995 * 10) / 10, maxPx, window.innerHeight * vh) + 'px';
    });
  }
  fitAll();
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(fitAll, 120); });
  if (d.fonts) {
    if (d.fonts.ready) d.fonts.ready.then(fitAll);
    if (d.fonts.addEventListener) d.fonts.addEventListener('loadingdone', fitAll); // Cyrillic/Latin subsets arrive separately
  }

  /* ---------- reveal on scroll ---------- */
  var ioRv = null, ioMk = null;
  function mkIO(opts) {
    return new IntersectionObserver(function (es, o) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } });
    }, opts);
  }
  function reveal(scope) {
    var els = $$('.rv', scope), marks = $$('[data-mark]', scope);
    if (RM || !hasIO) { els.concat(marks).forEach(function (el) { el.classList.add('in'); }); return; }
    if (!ioRv) { ioRv = mkIO({ rootMargin: '0px 0px -8% 0px', threshold: .06 }); ioMk = mkIO({ threshold: .5 }); }
    els.forEach(function (el) { ioRv.observe(el); });
    marks.forEach(function (el) { ioMk.observe(el); });
  }

  /* ---------- the ?for=karina surprise (never shown to normal visitors, never indexed) ---------- */
  var SURPRISE = /[?&]for=karina(?:&|$)/i.test(location.search);
  var GIFT = {
    ua: { you: 'Це ти — найкращий кадр', note: 'Каріно, це твій новий дім в інтернеті. Знімай — ми подбаємо про решту.', sign: '— Вадим' },
    en: { you: "That's you. The best frame.", note: "Karina, this is your new home online. You shoot; we'll take care of the rest.", sign: '— Vadim' }
  };
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  if (SURPRISE && CFG.gift) {
    var g = GIFT[CFG.lang] || GIFT.ua, grid = $('#homeGrid');
    var meta = el('meta'); meta.name = 'robots'; meta.content = 'noindex'; d.head.appendChild(meta);
    var font = el('link'); font.rel = 'stylesheet'; font.href = BASE + 'fonts/caveat.css'; d.head.appendChild(font);
    if (grid) {
      var you = el('div', 'fr fr--you'); you.setAttribute('data-mark', ''); you.setAttribute('aria-label', g.you);
      you.innerHTML = '<span class="ed" aria-hidden="true"><b>KODAK 400TX</b></span><picture><source type="image/webp"><img loading="lazy" decoding="async"></picture>' +
        '<span class="no" aria-hidden="true"><b>★</b><b>▸ ★A</b></span>' +
        '<svg class="mk" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M62 8C34 4 8 18 6 48c-2 30 22 46 46 46 26 0 44-18 43-46C94 22 74 6 48 9 38 10 30 14 24 19"/></svg>';
      $('source', you).srcset = CFG.gift.webp;
      var im = $('img', you); im.src = CFG.gift.jpg; im.width = CFG.gift.w; im.height = CFG.gift.h; im.alt = g.you;
      you.appendChild(el('span', 'you-note', g.you));
      grid.appendChild(you);
    }
    var box = el('section', 'gift'); box.id = 'gift';
    var card = el('div', 'card rv'); card.appendChild(el('span', 'tape')).setAttribute('aria-hidden', 'true');
    card.appendChild(el('p', 'gift-note', g.note)); card.appendChild(el('p', 'gift-sign', g.sign));
    box.appendChild(card);
    var foot = $('#footer'); foot.parentNode.insertBefore(box, foot);
  }
  reveal(d);

  /* ---------- language links: same page in the other language, same #section ---------- */
  function currentSection() {
    if (/^#[\w-]+$/.test(location.hash) && !/^#f\d+$/.test(location.hash)) return location.hash.slice(1);
    var list = $$('#top, #statements > section[id], #main > section[id], #archive, #footer');
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.height && r.bottom > window.innerHeight * .25) return list[i].id === 'top' ? '' : list[i].id;
    }
    return '';
  }
  function langHref(a) {
    var s = currentSection(), h = a.getAttribute('href').split('#')[0];
    a.setAttribute('href', s ? h + '#' + s : h);
  }
  ['pointerdown', 'focusin', 'click'].forEach(function (t) {
    d.addEventListener(t, function (e) { var a = e.target.closest && e.target.closest('[data-lang-link]'); if (a) langHref(a); }, true);
  });

  /* ---------- dialogs ---------- */
  function lock(on) { root.style.overflow = on ? 'hidden' : ''; }
  function openDlg(dl) { if (typeof dl.showModal === 'function') dl.showModal(); else dl.setAttribute('open', ''); lock(true); }
  function closeDlg(dl) { if (dl.close) dl.close(); else { dl.removeAttribute('open'); dl.dispatchEvent(new Event('close')); } }

  /* ---------- lightbox: scope = the sheet of this page (home: 18 frames, series: the whole roll) ---------- */
  var lb = $('#lb');
  if (lb && F.length) (function () {
    var stage = $('.lb-stage', lb), big = $('img', stage), srcEl = $('source', stage), num = $('.lb-n', lb), cap = $('.lb-cap', lb),
        end = $('.lb-end', lb), strip = $('.lb-strip', lb), prog = $('.lb-prog i', lb);
    var cur = 0, atEnd = false, pushed = false, opener = null, want = -1;
    var fast = !(navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || '')));
    var HASH = /^#f(\d+)$/;

    function preload(i) { if (F[i]) { var p = new Image(); p.src = F[i].l; } }
    function setHash(i) { if (history.replaceState) history.replaceState(history.state, '', location.pathname + location.search + '#f' + (i + 1)); }
    function caption(f, i) {
      cap.textContent = '';
      var t = f.cap || (CFG.seriesName ? CFG.seriesName + ' · ' + (UI.frame || '') + ' ' + (i + 1) : '');
      if (t) cap.appendChild(d.createTextNode(t));
      if (f.ser && f.href) {
        var a = el('a', 'lb-ser', (UI.seriesOf || '') + ': ' + f.ser + ' →'); a.href = f.href;
        cap.appendChild(a);
      }
    }
    function filmstrip(i) {
      if (!strip || !WIDE.matches) return;
      strip.textContent = '';
      for (var j = Math.max(0, i - 6); j <= Math.min(F.length - 1, i + 6); j++) {
        var b = el('button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('data-to', j);
        if (j === i) b.setAttribute('aria-current', 'true');
        var t = el('img'); t.src = F[j].s; t.alt = ''; t.decoding = 'async';
        b.appendChild(t); strip.appendChild(b);
      }
    }
    function show(i) {
      cur = (i + F.length) % F.length; atEnd = false; if (end) end.hidden = true;
      var f = F[cur], k = cur;
      num.textContent = '▸ ' + (cur + 1) + 'A · ' + (cur + 1) + ' / ' + F.length;
      if (CFG.seriesName) num.appendChild(el('span', 'lb-sn', ' · ' + CFG.seriesName));
      caption(f, cur);
      if (prog) prog.style.width = ((cur + 1) / F.length * 100) + '%';
      filmstrip(cur);
      big.style.opacity = 0; want = k;
      var pre = new Image();
      pre.onload = pre.onerror = function () {
        if (want !== k) return;
        srcEl.srcset = f.l; big.src = f.j; big.width = f.w; big.height = f.h; big.alt = f.alt || '';
        big.style.opacity = 1;
      };
      pre.src = f.l;
      preload(cur + 1); preload(cur - 1);
      if (fast) { preload(cur + 2); preload(cur - 2); }
      if (lb.open) setHash(cur);
    }
    function showEnd() {
      if (!end) { show(0); return; }
      atEnd = true; end.hidden = false;
      num.textContent = '■ · ' + F.length + ' / ' + F.length; cap.textContent = '';
      if (prog) prog.style.width = '100%';
      var n = $('a', end); if (n) n.focus({ preventScroll: true });
    }
    function go(delta) {
      if (atEnd) { show(delta > 0 ? 0 : F.length - 1); return; }
      var n = cur + delta;
      if (n >= F.length) showEnd(); else show(n < 0 ? F.length - 1 : n);
    }
    function open(i, from, push) {
      opener = from || null;
      if (push && history.pushState) { history.pushState({ kzlb: 1 }, '', location.pathname + location.search + '#f' + (i + 1)); pushed = true; }
      openDlg(lb); show(i);
    }
    function close() {
      if (!lb.open) return;
      if (pushed) { pushed = false; history.back(); return; }  // popstate closes it
      if (HASH.test(location.hash) && history.replaceState) history.replaceState(history.state, '', location.pathname + location.search);
      closeDlg(lb);
    }
    window.addEventListener('popstate', function () {
      var m = HASH.exec(location.hash);
      if (lb.open && !m) { pushed = false; closeDlg(lb); }
      else if (!lb.open && m && F[m[1] - 1]) open(m[1] - 1, null, false);
    });
    lb.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    lb.addEventListener('close', function () {
      lock(false);
      // the sheet scrolls so the last viewed frame is visible (instant), focus goes back to it
      var t = $('.grid [data-i="' + cur + '"]') || $('[data-i="' + cur + '"]');
      if (opener && +opener.getAttribute('data-i') === cur) t = opener;
      if (t) {
        var r = t.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) t.scrollIntoView({ block: 'center', behavior: 'instant' });
        t.focus({ preventScroll: true });
      }
    });
    $('.lb-x', lb).addEventListener('click', close);
    lb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-go]'); if (b) { go(+b.getAttribute('data-go')); return; }
      var s = e.target.closest('[data-to]'); if (s) { show(+s.getAttribute('data-to')); return; }
      var a = e.target.closest('.lb-ser, .lb-end__next'); if (a) { pushed = false; } // leaving the page: keep history simple
    });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    });
    // swipe: the frame follows the finger; 25% of the width or a flick changes it; swipe down closes
    var x0 = null, y0 = 0, t0 = 0, dx = 0, dy = 0;
    stage.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); dx = dy = 0; big.style.transition = 'none'; }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      dx = e.touches[0].clientX - x0; dy = e.touches[0].clientY - y0;
      if (!atEnd && Math.abs(dx) > Math.abs(dy)) big.style.transform = 'translateX(' + dx + 'px)';
    }, { passive: true });
    stage.addEventListener('touchend', function () {
      if (x0 === null) return;
      x0 = null; big.style.transition = ''; big.style.transform = '';
      var flick = Date.now() - t0 < 250 && Math.abs(dx) > 30;
      if (Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > stage.clientWidth * .25 || flick)) go(dx < 0 ? 1 : -1);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
    });

    d.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[data-i]');
      if (!a || lb.contains(a)) return;
      e.preventDefault();
      open(+a.getAttribute('data-i'), a, true);
    });
    var m0 = HASH.exec(location.hash);
    if (m0 && F[m0[1] - 1]) open(m0[1] - 1, null, false);
  })();

  /* ---------- booking sheet (only rendered when WhatsApp is set) ---------- */
  var book = $('#book'), bookOpener = null;
  if (book) {
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-book][data-wa]');
      if (!a || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); bookOpener = a;
      $('#bookPkg').textContent = a.getAttribute('data-pkg') || '';
      var tg = $('#bookTg'); if (tg) tg.href = a.href;
      $('#bookWa').href = a.getAttribute('data-wa');
      openDlg(book);
    });
    book.addEventListener('close', function () { lock(false); if (bookOpener && bookOpener.isConnected) bookOpener.focus({ preventScroll: true }); });
    $('.book__x', book).addEventListener('click', function () { closeDlg(book); });
    book.addEventListener('click', function (e) {
      if (e.target === book) closeDlg(book);
      else if (e.target.closest('a')) setTimeout(function () { closeDlg(book); }, 300);
    });
  }

  /* ---------- sticky CTA (phones): hidden on the first screen and next to the other CTAs ---------- */
  var sticky = $('.sticky');
  if (sticky) {
    var hide = $$('#top, #contact, #next');
    if (!hasIO) sticky.classList.add('on');
    else {
      var vis = hide.map(function () { return false; });
      var upd = function () { sticky.classList.toggle('on', vis.indexOf(true) < 0); };
      hide.forEach(function (h, i) {
        new IntersectionObserver(function (es) { vis[i] = es[0].isIntersecting; upd(); }, { threshold: h.id === 'top' ? .2 : .08 }).observe(h);
      });
    }
  }

  /* ---------- series page: top bar, menu, "show more", full sheet ---------- */
  var bar = $('.sbar');
  if (bar) {
    var lastY = window.pageYOffset, tick = false;
    window.addEventListener('scroll', function () {
      if (tick) return; tick = true;
      requestAnimationFrame(function () {
        var y = window.pageYOffset;
        if (Math.abs(y - lastY) > 6) { bar.classList.toggle('is-up', y > lastY && y > 120); lastY = y; }
        tick = false;
      });
    }, { passive: true });
    bar.addEventListener('focusin', function () { bar.classList.remove('is-up'); });
  }
  var menu = $('#smenu');
  if (menu) {
    var menuBtn = $('.sbar__menu');
    menuBtn.addEventListener('click', function () { openDlg(menu); });
    $('.smenu__x', menu).addEventListener('click', function () { closeDlg(menu); });
    menu.addEventListener('close', function () { lock(false); menuBtn.focus({ preventScroll: true }); });
    menu.addEventListener('click', function (e) { if (e.target === menu) closeDlg(menu); });
  }
  $$('[data-more-btn]').forEach(function (b) {
    b.addEventListener('click', function () {
      var g = $('[data-more][hidden]');
      if (g) { g.hidden = false; fitAll(); reveal(g); var f = $('a[data-i]', g); if (f) f.focus({ preventScroll: true }); }
      if (!$('[data-more][hidden]')) b.remove();
    });
  });
  $$('[data-sheet-all]').forEach(function (b) {
    b.addEventListener('click', function () {
      var gr = $('.grid[data-collapse]'); if (gr) gr.classList.add('is-open');
      var f = gr && gr.children[12]; if (f) f.focus({ preventScroll: true });
      b.remove();
    });
  });

  /* ---------- light image protection ---------- */
  d.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('img,.ph,.fr,.lb-stage')) e.preventDefault(); });
  d.addEventListener('dragstart', function (e) { if (e.target.tagName === 'IMG') e.preventDefault(); });
})();
