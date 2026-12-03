/* PURE HOME v14 · recenze
   Sekce se zveřejněnými recenzemi (průměr, seznam, odpovědi Ivany) a okno „Napsat recenzi“.
   Recenze se ukládají do Ivaniny Google tabulky přes stejný Apps Script jako rezervace (booking.js, PHB.reviews/review).
   Na web jde jen recenze, kterou Ivana ověří (uklízela u toho zákazníka) a zveřejní. Kontakt pro ověření se nikdy nezobrazí.
   Sekce je vidět vždy (v16): bez zveřejněné recenze výzva k napsání první, s recenzemi průměr a seznam.
   Okno jde otevřít odkudkoli odkazem #napsat-recenzi
   (patička, odkaz nebo QR kód, který Ivana pošle zákazníkovi po úklidu). */
(function (W, D) {
  'use strict';
  var C = W.PHC, P = W.PH, B = W.PHB; if (!C || !P || !B || !P.reviews) return;
  var R = P.reviews, CT = P.contact, esc = C.esc, H = D.documentElement, HASH = '#napsat-recenzi';
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.9l2.8 5.7 6.3.92-4.55 4.43 1.07 6.27L12 17.26 6.38 20.22l1.07-6.27L2.9 9.52l6.3-.92z"/></svg>';
  var WORDS = ['', 'Špatné', 'Slabé', 'Průměrné', 'Dobré', 'Výborné'];

  /* hvězdičky; u průměru i půlka (4,5 = čtyři a půl) */
  function stars(n) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += i <= n ? '<i class="on">' + STAR + '</i>' : i - .5 <= n ? '<i class="half">' + STAR + STAR + '</i>' : '<i>' + STAR + '</i>';
    return '<span class="stars" aria-hidden="true">' + s + '</span>';
  }
  function month(d) { if (!/^\d{4}-\d{2}$/.test(d || '')) return ''; return new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, 15).toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' }); }
  function ofN(n) { return 'z ' + n + ' ' + (n === 1 ? 'recenze' : 'recenzí'); }   /* „z 1 recenze“, „z 12 recenzí“ */
  function hvezd(n) { return n === 1 ? 'hvězdička' : n < 5 ? 'hvězdičky' : 'hvězdiček'; }

  /* ================= SEKCE ================= */
  var host = C.$('[data-render="reviews"]'), list = [], shown = 0, isDemo = false;
  function item(r) {
    var meta = [r.p, month(r.d)].filter(Boolean).map(esc).join(' · ');
    return '<li class="rev"><p class="rev__stars">' + stars(r.r) + '<span class="sr">Hodnocení ' + r.r + ' z 5</span>' + (isDemo ? '<span class="rev__tag">Ukázka</span>' : '') + '</p>' +
      '<blockquote class="rev__text is-clamp"><p>' + esc(r.t) + '</p></blockquote>' +
      '<p class="rev__who"><b>' + esc(r.n) + '</b>' + (meta ? ' · ' + meta : '') + '</p>' +
      (r.a ? '<div class="rev__reply"><b>Odpověď Ivany</b><p>' + esc(r.a) + '</p></div>' : '') + '</li>';
  }
  function more() {
    var ul = C.$('.revs__list', host), next = list.slice(shown, shown + (R.per || 6));
    ul.insertAdjacentHTML('beforeend', next.map(item).join('')); shown += next.length;
    var rest = list.length - shown, mb = C.$('.revs__more', host);
    mb.hidden = rest <= 0; if (rest > 0) C.$('[data-rev-more]', host).innerHTML = 'Další recenze (' + rest + ')';
    /* dlouhá recenze se zkrátí na pár řádků a jde rozbalit */
    C.$$('.rev__text.is-clamp', ul).forEach(function (q) {
      if (q._chk) return; q._chk = true;
      if (q.scrollHeight > q.clientHeight + 4) q.insertAdjacentHTML('afterend', '<button type="button" class="rev__full" data-rev-full>Celá recenze</button>');
      else q.classList.remove('is-clamp');
    });
  }
  /* bez zveřejněné recenze: výzva k napsání první (vidí se hned při načtení stránky) */
  function empty() {
    host.innerHTML = '<div class="wrap revs__empty"><div class="revs__intro"><h2 class="h2" id="recenze-t" data-split>' + esc(R.emptyTitle) + '</h2>' +
      '<p class="lead revs__lead" data-rv>' + esc(R.emptyLead) + '</p></div>' +
      '<div class="revs__cta" data-rv><a class="btn" href="' + HASH + '">' + esc(R.formTitle) + '</a></div>' +
      '<p class="revs__verify" data-rv><b>Jak recenze ověřujeme.</b> ' + esc(R.verify) + '</p></div>';
    C.reveal(host);
  }
  function render(j) {
    if (!host) return;
    isDemo = !!j.demo;
    list = (j.reviews || []).filter(function (r) { return r && r.r >= 1 && r.r <= 5 && r.t; });
    if (!list.length) return;                        /* bez zveřejněné recenze zůstane výzva */
    var sum = 0; list.forEach(function (r) { sum += r.r; });
    var avg = sum / list.length, avgT = avg.toFixed(1).replace('.', ',');
    var html = '<div class="wrap"><div class="revs__head"><h2 class="h2" id="recenze-t" data-split>' + esc(R.title) + '</h2>' +
      '<p class="revs__sum" data-rv><span class="num" aria-hidden="true">' + avgT + '</span><span class="revs__of" aria-hidden="true">' + stars(Math.round(avg * 2) / 2) + '<span>průměr ' + ofN(list.length) + '</span></span>' +
      '<span class="sr">Průměrné hodnocení ' + avgT + ' z 5, ' + ofN(list.length) + '.</span></p></div>' +
      (isDemo ? '<p class="revs__demo" data-rv>' + esc(R.demo) + '</p>' : '') +
      '<ul class="revs__list" data-rv></ul><div class="revs__more" hidden><button type="button" class="link" data-rev-more></button></div>' +
      '<div class="revs__foot" data-rv><p class="revs__verify"><b>Jak recenze ověřujeme.</b> ' + esc(R.verify) + '</p>' +
      '<a class="btn btn--ghost" href="' + HASH + '">' + esc(R.formTitle) + '</a></div></div>';
    /* recenze přibudou až po načtení: když už čtenář je pod sekcí (třeba přišel odkazem na #rezervace), obsah v obraze nesmí poskočit */
    var nextSec = host.nextElementSibling, y0 = nextSec ? nextSec.getBoundingClientRect().top : 0, keep = nextSec && y0 < W.innerHeight * .5;
    H.style.overflowAnchor = 'none';
    host.innerHTML = html; shown = 0; more();
    if (keep) { var y1 = nextSec.getBoundingClientRect().top; if (Math.abs(y1 - y0) > 1) W.scrollBy(0, y1 - y0); }
    W.requestAnimationFrame(function () { H.style.overflowAnchor = ''; });
    C.reveal(host);
    C.Scroll.later();
  }
  if (host) {
    host.addEventListener('click', function (e) {
      if (e.target.closest('[data-rev-more]')) { more(); return; }
      var f = e.target.closest('[data-rev-full]');
      if (f) { var q = f.previousElementSibling; if (q) q.classList.remove('is-clamp'); f.remove(); }
    });
    empty();
    B.reviews().then(render).catch(function () {});   /* když se recenze nenačtou, zůstane výzva k napsání */
  }

  /* ================= OKNO „NAPSAT RECENZI“ ================= */
  var dlg = null, t0 = 0, rate = 0, sending = false;
  function fld(k, label, opt) {
    var attrs = ' data-rf="' + k + '" maxlength="' + opt.max + '"' + (opt.ph ? ' placeholder="' + esc(opt.ph) + '"' : '') + (opt.req ? ' required aria-required="true"' : '');
    var input = opt.area ? '<textarea rows="5"' + attrs + '></textarea>' : '<input type="text" autocomplete="' + (opt.ac || 'off') + '"' + (opt.im ? ' inputmode="' + opt.im + '"' : '') + attrs + '>';
    return '<label class="fld' + (opt.full ? ' fld--full' : '') + '"><span>' + esc(label) + (opt.req ? '' : ' <em>(nepovinné)</em>') + '</span>' + input +
      (opt.hint ? '<small class="fld__hint">' + esc(opt.hint) + '</small>' : '') + '<i class="fld__err" aria-live="polite"></i></label>';
  }
  function build() {
    dlg = D.createElement('dialog');
    dlg.className = 'sheet sheet--rev'; dlg.setAttribute('aria-labelledby', 'rev-t');
    var radios = [1, 2, 3, 4, 5].map(function (i) { return '<label><input type="radio" name="rev-r" value="' + i + '"><span class="sr">' + i + ' ' + hvezd(i) + ' z 5</span>' + STAR + '</label>'; }).join('');
    dlg.innerHTML = '<div class="sheet__in"><button type="button" class="sheet__close" data-rev-close>Zavřít</button>' +
      '<div class="rv__form" data-rev-form><h2 id="rev-t">' + esc(R.formTitle) + '</h2><p>' + esc(R.formLead) + '</p>' +
      '<fieldset class="rate" data-rate><legend>Jak jste byli spokojení?</legend><div class="rate__stars">' + radios + '</div>' +
      '<span class="rate__t" data-rate-t aria-hidden="true"></span><i class="fld__err" data-err-r aria-live="polite"></i></fieldset>' +
      '<div class="form form--rev">' +
      fld('text', 'Vaše zkušenost', { area: true, req: true, max: 1000, full: true, ph: 'Jak úklid dopadl? Co se vám líbilo, co by Ivana mohla zlepšit?' }) +
      fld('name', 'Jméno pod recenzí', { req: true, max: 60, ac: 'name', ph: 'např. Petra K.', hint: 'Takhle se zobrazí na webu.' }) +
      fld('place', 'Obec nebo část Ostravy', { max: 60, ph: 'např. Poruba' }) +
      fld('contact', 'Telefon nebo e-mail', { req: true, max: 100, ac: 'tel', full: true, hint: 'Jen pro ověření, že u vás Ivana uklízela. Na webu se nezobrazí.' }) +
      '<label class="hp" aria-hidden="true">Nevyplňujte <input data-rf="web" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="form__err" data-rev-err role="alert" hidden></div>' +
      '<p class="form__legal">Odesláním souhlasíte se zveřejněním recenze se jménem a obcí, které jste uvedli. Kontakt Ivana použije jen k ověření. Víc v <a href="osobni-udaje.html#recenze">informacích o zpracování osobních údajů</a>.</p>' +
      '<div class="sheet__actions"><button type="button" class="btn" data-rev-send>Odeslat recenzi</button></div></div>' +
      '<div class="rv__done" data-rev-done hidden><svg class="done__check" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M20 33l8 8 17-18" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
      '<h2 tabindex="-1" data-rev-done-t>' + esc(R.thanks) + '</h2><p>' + esc(R.thanksText) + '</p>' +
      (B.demo ? '<p class="revs__demo">Ukázka: recenze se nikam neodeslala.</p>' : '') +
      '<div class="sheet__actions"><button type="button" class="btn" data-rev-close>Zavřít</button></div></div></div>';
    D.body.appendChild(dlg);

    var box = C.$('[data-rate]', dlg), labs = C.$$('.rate__stars label', dlg), word = C.$('[data-rate-t]', dlg);
    function paint(n) { labs.forEach(function (l, i) { l.classList.toggle('is-on', i < n); }); word.textContent = n ? WORDS[n] : ''; }
    box.addEventListener('change', function (e) { rate = Number(e.target.value) || 0; paint(rate); C.$('[data-err-r]', dlg).textContent = ''; });
    labs.forEach(function (l, i) { l.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') paint(i + 1); }); });
    box.addEventListener('pointerleave', function () { paint(rate); });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-rev-close]')) { close(); return; }   /* klik vedle okna nebo na Zavřít */
      if (e.target.closest('[data-rev-send]')) send();
    });
    dlg.addEventListener('input', function (e) { var l = e.target.closest('.fld.is-bad'); if (l) check(e.target.dataset.rf); });
    dlg.addEventListener('close', function () {
      H.style.overflow = '';
      if (W.location.hash === HASH && W.history.replaceState) W.history.replaceState(null, '', W.location.pathname + W.location.search);
    });
  }
  function val(k) { var el = C.$('[data-rf="' + k + '"]', dlg); return el ? el.value.trim() : ''; }
  function okContact(v) { return v.replace(/\D/g, '').length >= 9 || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v); }
  var MSG = { text: 'Napište prosím aspoň pár slov.', name: 'Vyplňte prosím jméno.', contact: 'Zadejte telefon (aspoň 9 číslic) nebo e-mail.' };
  function check(k) {
    var v = val(k), ok = k === 'text' ? v.length >= 10 : k === 'name' ? v.length >= 2 : k === 'contact' ? okContact(v) : true;
    var el = C.$('[data-rf="' + k + '"]', dlg); if (!el) return ok;
    var lab = el.closest('.fld'); lab.classList.toggle('is-bad', !ok); el.setAttribute('aria-invalid', String(!ok));
    C.$('.fld__err', lab).textContent = ok ? '' : MSG[k];
    return ok;
  }
  function setErr(html) { var el = C.$('[data-rev-err]', dlg); el.innerHTML = html; el.hidden = !html; }
  function reset() {
    rate = 0; sending = false;
    C.$$('input, textarea', dlg).forEach(function (i) { if (i.type === 'radio') i.checked = false; else i.value = ''; });
    C.$$('.fld.is-bad', dlg).forEach(function (l) { l.classList.remove('is-bad'); });
    C.$$('.fld__err', dlg).forEach(function (e) { e.textContent = ''; });
    C.$$('.rate__stars label', dlg).forEach(function (l) { l.classList.remove('is-on'); }); C.$('[data-rate-t]', dlg).textContent = '';
    setErr(''); C.$('[data-rev-form]', dlg).hidden = false; C.$('[data-rev-done]', dlg).hidden = true;
    var b = C.$('[data-rev-send]', dlg); b.disabled = false; b.textContent = 'Odeslat recenzi';
  }
  function open() {
    if (!dlg) build();
    if (dlg.open) return;
    if (!C.$('[data-rev-done]', dlg).hidden) reset();   /* po odeslané recenzi začne nová prázdná */
    t0 = Date.now();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    H.style.overflow = 'hidden';
    dlg.scrollTop = 0;
  }
  function close() {
    if (!dlg) return;
    if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); dlg.dispatchEvent(new Event('close')); }
  }
  function send() {
    if (sending) return;
    var bad = ['text', 'name', 'contact'].filter(function (k) { return !check(k); });
    if (!rate) C.$('[data-err-r]', dlg).textContent = 'Vyberte prosím, kolik hvězdiček dáváte.';
    if (!rate || bad.length) {
      var first = !rate ? C.$('.rate__stars input', dlg) : C.$('[data-rf="' + bad[0] + '"]', dlg);
      if (first) { first.focus({ preventScroll: true }); first.closest('fieldset, .fld').scrollIntoView({ block: 'center', behavior: C.RM ? 'auto' : 'smooth' }); }
      return;
    }
    sending = true; setErr('');
    var btn = C.$('[data-rev-send]', dlg); btn.disabled = true; btn.textContent = 'Odesílám…';
    var data = { r: rate, text: val('text'), name: val('name'), place: val('place'), contact: val('contact'), web: val('web'), t: Date.now() - t0 };
    B.review(data).then(function (j) {
      sending = false; btn.disabled = false; btn.textContent = 'Odeslat recenzi';
      if (j && j.ok) {
        C.$('[data-rev-form]', dlg).hidden = true; C.$('[data-rev-done]', dlg).hidden = false;
        dlg.scrollTop = 0; var h = C.$('[data-rev-done-t]', dlg); if (h) h.focus({ preventScroll: true });
        return;
      }
      fail(j && j.error, data);
    }).catch(function () { sending = false; btn.disabled = false; btn.textContent = 'Odeslat recenzi'; fail('network', data); });
  }
  function fail(er, d) {
    var txt = 'Dobrý den, Ivano, posílám recenzi (' + d.r + ' z 5): ' + d.text + ' ' + d.name + (d.place ? ', ' + d.place : '');
    var wa = 'https://wa.me/' + CT.whatsapp + '?text=' + encodeURIComponent(txt);
    setErr(er === 'limit' ? '<p>Z tohoto kontaktu už dnes přišlo několik recenzí. Zkuste to prosím zítra, nebo napište Ivaně přímo na <a href="' + C.tel(CT.phone) + '">' + esc(CT.phone) + '</a>.</p>'
      : er === 'invalid' ? '<p>Zkontrolujte prosím hvězdičky, text, jméno a kontakt.</p>'
      : '<p>Recenzi se nepodařilo odeslat. Zkuste to prosím znovu, nebo ji pošlete Ivaně přes <a href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>.</p>');
  }

  /* odkazy na #napsat-recenzi kdekoli na stránce (sekce, patička), přímý odkaz od Ivany i změna adresy */
  D.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href$="' + HASH + '"]');
    if (!a || a.pathname !== W.location.pathname) return;
    e.preventDefault(); open();
  });
  W.addEventListener('hashchange', function () { if (W.location.hash === HASH) open(); });
  if (W.location.hash === HASH) W.setTimeout(open, 350);
})(window, document);
