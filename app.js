/* Каріна Захараш — сайт. Увесь текст і фото беруться з content.json (див. CONTENT.md).
   Vanilla JS, без збірки. Мови: "ua" | "en". */
(function () {
  'use strict';

  /* ===== Деплой: префікси папок з фото — змінювати лише тут ===== */
  var PHOTO_BASE = 'photos/full/';   // великі фото (hero, серії, лайтбокс)
  var THUMB_BASE = 'photos/thumb/';  // мініатюри контактного листа
  var CONTENT_URL = 'content.json';
  var STORE_KEY = 'kz_lang';

  var d = document, root = d.documentElement, body = d.body;
  root.classList.add('js');
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hasIO = 'IntersectionObserver' in window;
  var DATA = null, LANG = pickLang();

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  // Escaped text with {em}…{/em} → <em>…</em> (content is admin-editable, so never trust raw HTML)
  function rich(s) { return esc(s).replace(/\{em\}/g, '<em>').replace(/\{\/em\}/g, '</em>'); }
  // Plain text for screen readers / aria: drop {em}, "-|" joins a hyphenated word, "|" becomes a space
  function plain(s) { return String(s == null ? '' : s).replace(/\{\/?em\}/g, '').replace(/-\|/g, '').replace(/\s*\|\s*/g, ' ').trim(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function L(o) { return (o && o[LANG]) || {}; }                       // language block of an item
  function U(k) { var u = DATA.ui && DATA.ui[LANG]; return u && u[k] != null ? u[k] : ''; }  // UI string
  function P(k) { return L(DATA.profile)[k] || ''; }                    // profile: name / city / tagline
  function fill(s, map) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; }); }
  function fileName(f) { return String(f || '').replace(/[^\w.\-]/g, ''); }
  function src(f, thumb) { return (thumb ? THUMB_BASE : PHOTO_BASE) + fileName(f); }
  function store(v) { try { if (v) localStorage.setItem(STORE_KEY, v); return localStorage.getItem(STORE_KEY); } catch (e) { return null; } }
  function paras(list) { return (list || []).map(function (p) { return '<p>' + rich(p) + '</p>'; }).join(''); }
  function no(a, b) { return '<p class="st__no meta"><span>' + esc(a) + '</span><span>' + esc(b) + '</span></p>'; }
  function img(f, alt, thumb) {
    return '<img src="' + esc(src(f, thumb)) + '" width="' + (thumb ? 600 : 800) + '" height="' + (thumb ? 750 : 1000) +
      '" loading="lazy" decoding="async" alt="' + esc(alt) + '">';
  }

  /* ---------- language ---------- */
  // ?lang= → saved choice → browser (uk/ru → UA, anything else → EN)
  function pickLang() {
    var m = /[?&]lang=(ua|uk|en)(?:&|$)/i.exec(location.search);
    if (m) { var q = m[1].toLowerCase() === 'en' ? 'en' : 'ua'; store(q); return q; }
    var s = store(); if (s === 'ua' || s === 'en') return s;
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    if (!list[0]) return 'ua';
    for (var i = 0; i < list.length; i++) if (/^(uk|ru)(-|$)/i.test(list[i])) return 'ua';
    return 'en';
  }
  function langSwitch() {
    function b(code, txt, label) {
      return '<button type="button" data-lang="' + code + '" aria-pressed="' + (LANG === code) + '" aria-label="' + esc(label) + '">' + txt + '</button>';
    }
    return '<div class="lang" role="group" aria-label="' + esc(U('langGroup')) + '">' +
      b('ua', 'UA', U('langUa')) + '<i aria-hidden="true">|</i>' + b('en', 'EN', U('langEn')) + '</div>';
  }

  /* ---------- giant fit-to-width lines ----------
     "|" in a title = explicit line break. Without it:
     'words' — one word per line (1–2 letter words stick to the next one),
     'flow'  — greedy lines of ~11 characters (used for the quote),
     'one'   — the whole string on one line. A final "." is painted as the accent dot. */
  function units(raw, shortMax) {
    var out = [], carry = '';
    String(raw).trim().split(/\s+/).forEach(function (w) {
      var p = plain(w);
      if (/^[—–-]$/.test(p) && out.length && !carry) { out[out.length - 1] += ' ' + w; return; } // dash stays with previous word
      if (carry) { w = carry + ' ' + w; carry = ''; }
      if (p.length <= shortMax && !/[.,!?;:…—–]$/.test(p)) { carry = w; return; }               // short word joins next
      out.push(w);
    });
    if (carry) out.push(carry);
    return out;
  }
  function greedy(list) {
    var max = 11, lines = [], cur = '';
    list.forEach(function (u) { max = Math.max(max, plain(u).length); });
    list.forEach(function (u) {
      if (!cur) cur = u;
      else if (plain(cur).length + 1 + plain(u).length <= max) cur += ' ' + u;
      else { lines.push(cur); cur = u; }
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function splitLines(raw, mode) {
    raw = String(raw || '');
    if (raw.indexOf('|') > -1) return raw.split('|');
    if (mode === 'one') return [raw];
    return mode === 'flow' ? greedy(units(raw, 3)) : units(raw, 2);
  }
  function balance(lines) { // keep {em} valid when it spans several lines
    var open = false;
    return lines.map(function (l) {
      if (open) l = '{em}' + l;
      open = (l.match(/\{em\}/g) || []).length > (l.match(/\{\/em\}/g) || []).length;
      return open ? l + '{/em}' : l;
    });
  }
  function fitLines(raw, mode) {
    return balance(splitLines(raw, mode)).map(function (l) {
      return '<span class="fit">' + rich(l.trim()).replace(/([^.])\.$/, '$1<span class="dot">.</span>') + '</span>';
    }).join('');
  }
  function heading(tag, raw, mode, attrs) {
    return '<' + tag + ' class="fitbox rv"' + (attrs || '') + '><span class="sr">' + esc(plain(raw)) + '</span>' +
      '<span class="fitlines" aria-hidden="true">' + fitLines(raw, mode) + '</span></' + tag + '>';
  }
  function fitAll() {
    var wide = window.innerWidth >= 900, maxPx = wide ? 160 : 9999, vh = wide ? .16 : .42;
    $$('.fit').forEach(function (el) {
      var box = el.closest('.fitbox'); if (!box) return;
      var w = box.clientWidth;
      el.style.fontSize = '100px';
      var tw = el.getBoundingClientRect().width;
      if (tw > 0) el.style.fontSize = Math.min(Math.floor(100 * w / tw * .995 * 10) / 10, maxPx, window.innerHeight * vh) + 'px';
    });
  }

  /* ---------- booking links ---------- */
  function handle(s) { return String(s || '').replace(/^@/, '').replace(/[^\w.]/g, ''); }
  function waDigits() { return String(DATA.settings.whatsapp || '').replace(/\D/g, ''); }
  function greeting(pkg) { return pkg ? fill(U('greetPkg'), { pkg: pkg }) : U('greet'); }
  function tgUrl(text) { var h = handle(DATA.settings.telegram); return h ? 'https://t.me/' + h + '?text=' + encodeURIComponent(text) : '#contact'; }
  function waUrl(text) { return 'https://wa.me/' + waDigits() + '?text=' + encodeURIComponent(text); }

  /* ---------- sections ---------- */
  function setMeta(sel, val) { var m = $(sel); if (m && val) m.setAttribute('content', val); }
  function rMeta() {
    var s = L(DATA.seo), st = DATA.settings;
    root.lang = LANG === 'en' ? 'en' : 'uk';
    if (s.title) d.title = s.title;
    setMeta('meta[name="description"]', s.description);
    setMeta('meta[property="og:title"]', s.title);
    setMeta('meta[property="og:description"]', s.description);
    setMeta('meta[property="og:locale"]', LANG === 'en' ? 'en_US' : 'uk_UA');
    var ld = {
      '@context': 'https://schema.org', '@type': 'Person', name: P('name'), jobTitle: s.jobTitle || '',
      description: s.description || '', url: location.href.split(/[?#]/)[0],
      address: { '@type': 'PostalAddress', addressLocality: P('city'), addressCountry: 'UA' }, sameAs: []
    };
    if (st.instagram) ld.sameAs.push('https://instagram.com/' + handle(st.instagram) + '/');
    if (st.telegram) ld.sameAs.push('https://t.me/' + handle(st.telegram));
    if (st.email) ld.email = String(st.email);
    var tag = $('#ld');
    if (!tag) { tag = d.createElement('script'); tag.type = 'application/ld+json'; tag.id = 'ld'; d.head.appendChild(tag); }
    tag.textContent = JSON.stringify(ld);
  }

  function rStatic() { // fixed elements in index.html: data-t → text, data-t-aria → aria-label
    $$('[data-t]').forEach(function (el) { el.textContent = U(el.getAttribute('data-t')); });
    $$('[data-t-aria]').forEach(function (el) { el.setAttribute('aria-label', U(el.getAttribute('data-t-aria'))); });
  }

  function rHero() {
    var h = DATA.hero || {}, im = $('#heroImg');
    $('[data-lang-switch="hero"]').innerHTML = langSwitch();
    $('#heroTag').textContent = P('tagline');
    $('#heroTitle').innerHTML = '<span class="sr">' + esc(U('heroH1')) + '</span><span class="fitlines" aria-hidden="true">' + fitLines(P('name'), 'words') + '</span>';
    if (h.photo && im.getAttribute('src') !== src(h.photo)) im.setAttribute('src', src(h.photo)); // set once → no flicker on switch
    im.alt = L(h).alt || '';
    $('#heroFoot').innerHTML = '<b>' + esc(P('city')) + '</b>' + esc(U('heroLine'));
    $('#heroBook').innerHTML = esc(U('book')) + ' <span aria-hidden="true">→</span>';
  }

  function galleryAlt(f) { var g = (DATA.gallery || []).filter(function (x) { return x.file === f; })[0]; return g ? g[LANG] || '' : ''; }
  function fig(p, cls) {
    if (typeof p === 'string') p = { file: p };
    var x = L(p);
    return '<figure class="' + (cls ? cls + ' ' : '') + 'ph rv">' + img(p.file, x.alt || galleryAlt(p.file)) +
      (x.cap ? '<figcaption>' + esc(x.cap) + '</figcaption>' : '') + '</figure>';
  }
  function rStatements() {
    var list = DATA.statements || [], total = list.length + (DATA.quote ? 1 : 0);
    $('#statements').innerHTML = list.map(function (s, i) {
      var x = L(s), ph = s.photos || [], pairs = '';
      for (var j = 1; j < ph.length; j += 2) pairs += '<div class="pair">' + ph.slice(j, j + 2).map(function (p) { return fig(p); }).join('') + '</div>';
      return '<section class="st ' + (i % 2 ? 'ink' : 'bone') + '" id="st-' + (i + 1) + '" aria-label="' + esc(plain(x.title)) + '">' +
        '<div class="st__text">' + no(U('manifest'), pad(i + 1) + ' / ' + pad(total)) + heading('h2', x.title, 'words') +
        '<p class="st__lede rv">' + rich(x.text) + '</p></div>' +
        '<div class="st__media">' + (ph[0] ? fig(ph[0], 'full') : '') + pairs + '</div></section>';
    }).join('');
  }

  function rQuote() {
    var el = $('#quote'), q = DATA.quote && DATA.quote[LANG], n = (DATA.statements || []).length + 1;
    el.hidden = !q;
    if (!q) return;
    el.setAttribute('aria-label', U('manifest'));
    el.innerHTML = no(U('manifest'), pad(n) + ' / ' + pad(n)) + heading('blockquote', q, 'flow') +
      '<p class="quote__attr meta">— ' + esc(P('name')) + '</p>';
  }

  var MARKS = { // grease-pencil marks on the contact sheet
    circle: 'M62 8C34 4 8 18 6 48c-2 30 22 46 46 46 26 0 44-18 43-46C94 22 74 6 48 9 38 10 30 14 24 19',
    circle2: 'M30 12C52 2 90 12 93 44c3 30-20 50-47 49C20 92 5 72 8 46 10 26 26 12 46 10c10-1 20 1 26 4',
    tick: 'M58 78l12 12c6-16 14-30 26-42'
  };
  /* ---------- сюрприз для Каріни: только по ссылке ?for=karina, обычные посетители его не видят ---------- */
  var SURPRISE = /[?&]for=karina(?:&|$)/i.test(location.search);
  var GIFT = {
    ua: { you: 'Це ти — найкращий кадр', note: 'Каріно, це твій новий дім в інтернеті. Знімай — ми подбаємо про решту.', sign: '— Вадим' },
    en: { you: "That's you — the best shot", note: "Karina, this is your new home on the internet. You shoot — we'll take care of the rest.", sign: '— Vadim' }
  };
  function youFrame() {
    if (!SURPRISE) return '';
    var g = GIFT[LANG] || GIFT.ua, photo = (DATA.gift && DATA.gift.photo) || (DATA.about && DATA.about.photo) || 'karina_about.jpg';
    return '<div class="fr fr--you" data-mark aria-label="' + esc(g.you) + '">' +
      '<span class="ed" aria-hidden="true"><b>KODAK 400TX</b></span>' + img(photo, g.you, true) +
      '<span class="no" aria-hidden="true"><b>★</b><b>▸ ★A</b></span>' +
      '<svg class="mk" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="' + MARKS.circle + '"/></svg>' +
      '<span class="you-note">' + esc(g.you) + '</span></div>';
  }
  function rGift() {
    var box = $('#gift');
    if (!SURPRISE) { if (box) box.remove(); return; }
    if (!box) {
      box = d.createElement('section'); box.id = 'gift'; box.className = 'gift';
      $('#footer').parentNode.insertBefore(box, $('#footer'));
      var f = d.createElement('link'); f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap'; d.head.appendChild(f);
    }
    var g = GIFT[LANG] || GIFT.ua;
    box.innerHTML = '<div class="card rv"><span class="tape" aria-hidden="true"></span><p class="gift-note">' + esc(g.note) + '</p><p class="gift-sign">' + esc(g.sign) + '</p></div>';
  }

  function rWork() {
    var g = DATA.gallery || [], n = 0, any = false;
    var frames = g.map(function (f, i) {
      var mk = '';
      if (f.circled) {
        any = true;
        mk = '<svg class="mk" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="' +
          (MARKS[f.mark] || (n % 2 ? MARKS.circle2 : MARKS.circle)) + '"/></svg>';
        n++;
      }
      return '<button class="fr" type="button" data-i="' + i + '" aria-haspopup="dialog"' + (f.circled ? ' data-mark' : '') + '>' +
        '<span class="ed" aria-hidden="true"><b>' + (i % 2 ? '▸ 5063' : 'KODAK 400TX') + '</b></span>' + img(f.file, f[LANG], true) +
        '<span class="no" aria-hidden="true"><b>' + (i + 1) + '</b><b>▸ ' + (i + 1) + 'A</b></span>' + mk + '</button>';
    }).join('');
    $('#work').innerHTML =
      '<div class="st__text">' + no(U('portfolio'), U('sheetNo')) + heading('h2', U('workTitle'), 'words', ' id="pf-h"') +
      '<p class="st__lede rv">' + rich(U('workLede')) + '</p></div>' +
      '<div class="st__media pd"><div class="sheet rv"><div class="sheet-info"><span>' + esc(P('name')) + '</span><span>Kodak 400TX · ' + esc(P('city')) + '</span></div>' +
      '<div class="grid">' + frames + youFrame() + '</div></div>' +
      (any ? '<p class="legend"><svg viewBox="0 0 34 22" aria-hidden="true"><path d="M22 2C10 0 2 5 2 11s7 9 15 9 15-3 15-9S26 1 15 3"/></svg>' + esc(U('legend')) + '</p>' : '') +
      '</div>';
  }

  function rAbout() {
    var a = DATA.about || {}, x = L(a), j = L(DATA.journey);
    $('#about').innerHTML = heading('h2', U('aboutTitle'), 'words') +
      (a.photo ? '<figure class="about__photo ph rv">' + img(a.photo, x.alt) + '</figure>' : '') +
      '<div class="about__body rv">' + paras(x.p) + '<p class="meta about__sign">' + esc(P('name')) + ' · ' + esc(P('tagline')) + '</p></div>' +
      (j.title ? '<div class="journey">' + heading('h2', j.title, 'words') + '<div class="rv journey__body">' + paras(j.p) + '</div></div>' : '');
  }

  function rServices() {
    $('#services').innerHTML = heading('h2', U('servicesTitle'), 'words') + '<ul class="svc">' +
      (DATA.services || []).map(function (s) { var x = L(s); return '<li class="rv"><h3>' + esc(x.name) + '</h3><p>' + esc(x.desc) + '</p></li>'; }).join('') +
      '</ul>';
  }

  // UA: "6 000 ₴" · EN: "₴6,000"
  function money(v) {
    var s = String(Math.round(+v || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, LANG === 'ua' ? ' ' : ','), c = DATA.prices.currency || '';
    return LANG === 'ua' ? s + (c ? ' ' + c : '') : c + s;
  }
  function rPrices() {
    var p = DATA.prices || {}, el = $('#prices'), items = p.items || [];
    el.hidden = !p.show || !items.length;
    if (el.hidden) { el.innerHTML = ''; return; }
    var note = p.note && p.note[LANG];
    el.innerHTML = no(U('pricesLabel'), pad(items.length)) + heading('h2', U('pricesTitle'), 'words') +
      '<ul class="pk">' + items.map(function (it) {
        var x = L(it);
        return '<li class="rv"><h3>' + esc(x.name) + '</h3>' +
          '<p class="pk__price"><small>' + esc(U('priceFrom')) + '</small> <b>' + esc(money(it.from)) + '</b></p>' +
          '<p class="pk__det">' + esc(x.details) + '</p>' +
          '<a class="pk__btn" href="#contact" data-book data-pkg="' + esc(x.name) + '" aria-label="' + esc(fill(U('pickPkgAria'), { pkg: x.name })) + '">' +
          esc(U('pickPkg')) + ' <span aria-hidden="true">→</span></a></li>';
      }).join('') + '</ul>' +
      (note ? '<p class="pk__note rv">' + rich(note) + '</p>' : '');
  }

  function stepWord(n) {
    var f = U('stepForms') || [];
    if (LANG === 'ua') {
      var a = n % 10, b = n % 100;
      return f[(a === 1 && b !== 11) ? 0 : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 1 : 2] || '';
    }
    return f[n === 1 ? 0 : 1] || '';
  }
  function rProcess() {
    var st = DATA.process || [];
    $('#process').innerHTML = '<div class="st__text">' + no(U('processLabel'), st.length + ' ' + stepWord(st.length)) +
      heading('h2', U('processTitle'), 'words', ' id="pr-h"') + '</div>' +
      '<div class="st__media pd"><ol class="steps">' + st.map(function (s, i) {
        var x = L(s);
        return '<li class="rv"><span class="n" aria-hidden="true">' + pad(i + 1) + '</span><div><h3>' + rich(x.title) + '</h3><p>' + rich(x.text) + '</p></div></li>';
      }).join('') + '</ol></div>';
  }

  function rFaq() {
    var el = $('#faq'), open = $$('details', el).map(function (x) { return x.open; }), q = DATA.faq || [];
    el.innerHTML = '<div class="st__text">' + no(U('faqLabel'), pad(q.length)) + heading('h2', U('faqTitle'), 'words', ' id="fq-h"') + '</div>' +
      '<div class="st__media pd"><div class="qa">' + q.map(function (f, i) {
        var x = L(f);
        return '<details class="rv"' + (open[i] ? ' open' : '') + '><summary>' + esc(x.q) + '</summary><p>' + rich(x.a) + '</p></details>';
      }).join('') + '</div></div>';
  }

  function rContact() {
    var s = DATA.settings, tg = handle(s.telegram), ig = handle(s.instagram), wa = waDigits(), g = greeting(''),
        mail = String(s.email || '').replace(/[^\w.+@\-]/g, ''), links = [];
    if (tg) links.push(['Telegram', '@' + tg, tgUrl(g), 1]);
    if (wa) links.push(['WhatsApp', U('whatsappText'), waUrl(g), 1]);
    if (ig) links.push(['Instagram', '@' + ig, 'https://instagram.com/' + ig + '/', 1]);
    if (mail) links.push([U('emailLabel'), mail, 'mailto:' + mail + '?subject=' + encodeURIComponent(U('emailSubject')), 0]);
    function ext(on) { return on ? ' target="_blank" rel="noopener"' : ''; }
    $('#contact').innerHTML = heading('h2', U('contactTitle'), 'words') +
      '<div class="rv"><p class="contact__lead">' + rich(U('contactLead')) + '</p><div class="contact__btns">' +
      (tg ? '<a class="btn" href="' + esc(tgUrl(g)) + '"' + ext(1) + '>' + esc(U('bookTelegram')) + ' <span aria-hidden="true">→</span></a>' : '') +
      (wa ? '<a class="btn btn--line" href="' + esc(waUrl(g)) + '"' + ext(1) + '>' + esc(U('bookWhatsapp')) + ' <span aria-hidden="true">→</span></a>' : '') +
      '</div></div>' +
      '<ul class="links rv">' + links.map(function (l) {
        return '<li><a href="' + esc(l[2]) + '"' + ext(l[3]) + '><div><small>' + esc(l[0]) + '</small><span>' + esc(l[1]) + '</span></div><i aria-hidden="true">→</i></a></li>';
      }).join('') + '</ul>';
  }

  function rFooter() {
    $('#footer').innerHTML =
      '<div class="fitbox"><span class="sr">' + esc(P('name')) + '</span><span class="fitlines" aria-hidden="true">' + fitLines(P('name'), 'one') + '</span></div>' +
      '<div class="foot__row"><p>' + esc(P('tagline')) + ' · ' + esc(P('city')) + '</p><div data-lang-switch="foot">' + langSwitch() + '</div></div>' +
      '<p>© ' + new Date().getFullYear() + ' ' + esc(P('name')) + '</p>';
  }

  function rBookLinks() { // every [data-book]: Telegram link by default; opens the sheet when WhatsApp is set (see click handler)
    var tg = handle(DATA.settings.telegram), wa = waDigits();
    $$('[data-book]').forEach(function (a) {
      a.href = tgUrl(greeting(a.getAttribute('data-pkg') || ''));
      if (tg) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); }
      if (wa) a.setAttribute('aria-haspopup', 'dialog'); else a.removeAttribute('aria-haspopup');
    });
  }

  function render() {
    rMeta(); rStatic(); rHero(); rStatements(); rQuote(); rWork(); rAbout();
    rServices(); rPrices(); rProcess(); rFaq(); rContact(); rGift(); rFooter(); rBookLinks();
    fitAll();
  }

  /* ---------- reveal on scroll ---------- */
  var ioRv = null, ioMk = null;
  function mkIO(opts) {
    return new IntersectionObserver(function (es, o) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } });
    }, opts);
  }
  function setupReveal(instant) { // instant: after a language switch, show what is already on/above the screen
    var els = $$('.rv'), marks = $$('[data-mark]');
    if (RM || !hasIO) { els.concat(marks).forEach(function (el) { el.classList.add('in'); }); return; }
    if (!ioRv) { ioRv = mkIO({ rootMargin: '0px 0px -8% 0px', threshold: .06 }); ioMk = mkIO({ threshold: .5 }); }
    else { ioRv.disconnect(); ioMk.disconnect(); }
    function go(io) { return function (el) { if (instant && el.getBoundingClientRect().top < window.innerHeight) el.classList.add('in'); else io.observe(el); }; }
    els.forEach(go(ioRv)); marks.forEach(go(ioMk));
  }

  /* ---------- language switch: re-render in place, keep scroll position ---------- */
  function blocks() { return $$('#top, #statements > section, #main > section, #footer'); }
  function setLang(code, btn) {
    if ((code !== 'ua' && code !== 'en') || code === LANG || !DATA) return;
    var where = btn && btn.closest('[data-lang-switch]'), list = blocks(), idx = -1, top = 0;
    where = where && where.getAttribute('data-lang-switch');
    for (var i = 0; i < list.length; i++) { var r = list[i].getBoundingClientRect(); if (r.height && r.bottom > 0) { idx = i; top = r.top; break; } }
    LANG = code; store(code);
    if (/[?&]lang=/.test(location.search) && window.history && history.replaceState && window.URL) {
      var u = new URL(location.href); u.searchParams.set('lang', code); history.replaceState(null, '', u.toString());
    }
    root.classList.add('switching');
    try { render(); } catch (e) { return fail(e); }
    var el = idx > -1 && blocks()[idx];
    if (el) {
      var sb = root.style.scrollBehavior; root.style.scrollBehavior = 'auto';
      window.scrollTo(0, window.pageYOffset + el.getBoundingClientRect().top - top);
      root.style.scrollBehavior = sb;
    }
    setupReveal(true);
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove('switching'); }); });
    var f = where && $('[data-lang-switch="' + where + '"] [data-lang="' + code + '"]');
    if (f) f.focus({ preventScroll: true });
  }

  /* ---------- dialogs ---------- */
  function lock(on) { root.style.overflow = on ? 'hidden' : ''; }
  function openDlg(dl) { if (typeof dl.showModal === 'function') dl.showModal(); else dl.setAttribute('open', ''); lock(true); }
  function closeDlg(dl) { if (dl.close) dl.close(); else { dl.removeAttribute('open'); dl.dispatchEvent(new Event('close')); } }

  // Lightbox (contact sheet)
  var lb = $('#lb'), big = $('.lb-stage img', lb), num = $('.lb-n', lb), cap = $('.lb-cap', lb), cur = 0, lbOpener = null;
  function showFrame(i) {
    var g = DATA.gallery || []; if (!g.length) return;
    cur = (i + g.length) % g.length;
    var f = g[cur], s = src(f.file), alt = f[LANG] || '', want = cur;
    num.textContent = '▸ ' + (cur + 1) + 'A · ' + (cur + 1) + ' / ' + g.length;
    cap.textContent = alt;
    big.style.opacity = 0;
    var pre = new Image();
    pre.onload = pre.onerror = function () { if (cur !== want) return; big.src = s; big.alt = alt; big.style.opacity = 1; };
    pre.src = s;
  }
  lb.addEventListener('close', function () { lock(false); if (lbOpener && lbOpener.isConnected) lbOpener.focus({ preventScroll: true }); });
  $('.lb-x', lb).addEventListener('click', function () { closeDlg(lb); });
  $$('.lb-nav', lb).forEach(function (b) { b.addEventListener('click', function () { showFrame(cur + (+b.getAttribute('data-go'))); }); });
  lb.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') showFrame(cur + 1);
    if (e.key === 'ArrowLeft') showFrame(cur - 1);
  });
  var lbStage = $('.lb-stage', lb), lx = null, ly = 0;
  lbStage.addEventListener('touchstart', function (e) { lx = e.touches[0].clientX; ly = e.touches[0].clientY; }, { passive: true });
  lbStage.addEventListener('touchend', function (e) {
    if (lx === null) return;
    var dx = e.changedTouches[0].clientX - lx, dy = e.changedTouches[0].clientY - ly; lx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) showFrame(cur + (dx < 0 ? 1 : -1));
    else if (dy > 90) closeDlg(lb);
  });

  // Booking sheet (only when WhatsApp is set; otherwise booking links go straight to Telegram)
  var book = $('#book'), bookOpener = null;
  function openBook(pkg, opener) {
    bookOpener = opener;
    var g = greeting(pkg);
    $('#bookPkg').textContent = pkg ? fill(U('bookPkg'), { pkg: pkg }) : '';
    $('#bookTg').href = tgUrl(g);
    $('#bookWa').href = waUrl(g);
    $('#bookTg').hidden = !handle(DATA.settings.telegram);
    openDlg(book);
  }
  book.addEventListener('close', function () { lock(false); if (bookOpener && bookOpener.isConnected) bookOpener.focus({ preventScroll: true }); });
  $('.book__x', book).addEventListener('click', function () { closeDlg(book); });
  book.addEventListener('click', function (e) {
    if (e.target === book) closeDlg(book);                                            // backdrop
    else if (e.target.closest('a')) setTimeout(function () { closeDlg(book); }, 300); // chosen a messenger
  });

  /* ---------- global events ---------- */
  // Касание пальцем: язык меняем сразу на отпускании, не дожидаясь click (он мог уйти в заголовок под кнопкой).
  d.addEventListener('pointerup', function (e) {
    if (!DATA || !e.target.closest) return;
    var el = e.target.closest('[data-lang]');
    if (el) setLang(el.getAttribute('data-lang'), el);
  });
  d.addEventListener('click', function (e) {
    if (!DATA || !e.target.closest) return;
    var t = e.target, el;
    if ((el = t.closest('[data-lang]'))) { setLang(el.getAttribute('data-lang'), el); return; }
    if ((el = t.closest('[data-book]')) && waDigits()) { e.preventDefault(); openBook(el.getAttribute('data-pkg') || '', el); return; }
    if ((el = t.closest('.fr'))) { lbOpener = el; showFrame(+el.getAttribute('data-i')); openDlg(lb); }
  });
  // Light image protection
  d.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('img,.ph,.fr,.lb-stage')) e.preventDefault(); });
  d.addEventListener('dragstart', function (e) { if (e.target.tagName === 'IMG') e.preventDefault(); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (DATA) fitAll(); }, 120); });
  if (d.fonts) {
    if (d.fonts.ready) d.fonts.ready.then(function () { if (DATA) fitAll(); });
    if (d.fonts.addEventListener) d.fonts.addEventListener('loadingdone', function () { if (DATA) fitAll(); }); // Cyrillic/Latin subsets
  }

  // Sticky CTA: hidden on the hero and inside the contact section
  function initSticky() {
    var sticky = $('.sticky'), hero = $('#top'), contact = $('#contact');
    if (!hasIO) { sticky.classList.add('on'); return; }
    var hv = true, cv = false;
    function upd() { sticky.classList.toggle('on', !hv && !cv); }
    new IntersectionObserver(function (es) { hv = es[0].isIntersecting; upd(); }, { threshold: .2 }).observe(hero);
    new IntersectionObserver(function (es) { cv = es[0].isIntersecting; upd(); }, { threshold: .08 }).observe(contact);
  }

  /* ---------- load ---------- */
  var ERR = {
    ua: ['Сторінка не завантажилась.', 'Перевірте з’єднання та спробуйте ще раз.', 'Оновити'],
    en: ["The page didn't load.", 'Please check your connection and try again.', 'Refresh']
  };
  function fail(err) {
    if (window.console) console.error('[site] could not load/render content.json:', err);
    var m = ERR[LANG] || ERR.ua, box = $('#loadError');
    root.lang = LANG === 'en' ? 'en' : 'uk';
    body.classList.add('is-error');
    box.innerHTML = '<div><h1>' + esc(m[0]) + '</h1><p>' + esc(m[1]) + '</p><button type="button" class="btn">' + esc(m[2]) + '</button></div>';
    box.hidden = false;
    $('button', box).addEventListener('click', function () { location.reload(); });
  }
  function init(json) {
    if (!json || !json.ui || !json.ui.ua || !json.ui.en) throw new Error('content.json: "ui.ua" / "ui.en" missing');
    DATA = json; DATA.settings = DATA.settings || {};
    render();
    setupReveal(false);
    initSticky();
  }
  try {
    fetch(CONTENT_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(init)
      .catch(fail);
  } catch (e) { fail(e); }
})();
