/* PURE HOME v17 · rezervace úklidu
   Průvodce po krocích: druh, četnost, velikost domova (odhad času na ciferníku podle Ivaniných časů),
   znečištění (sazba podle četnosti a znečištění), doplňky, fotky, místo (adresa na mapě, doprava se spočítá
   sama podle vzdálenosti od hranice Ostravy), termín v kalendáři s obsazeností (dopoledne / odpoledne,
   delší úklid celý den; v neděli zavřeno, v sobotu +25 % z celkové ceny) a kontakt. Vedle se živě skládá lístek s cenou.
   Odeslání jde přes booking.js: v živém režimu do Ivanina Kalendáře Google, v ukázce jen do prohlížeče.
   v17: fotky se přidají přímo v průvodci, zmenší se v prohlížeči a odejdou s rezervací (Ivaně přijdou v e-mailu).
   Na telefonu je každý krok na jednu obrazovku a tlačítka Zpět a Pokračovat jsou vždy vidět dole. */
(function (W, D) {
  'use strict';
  var C = W.PHC, P = W.PH, B = W.PHB, esc = C.esc, kc = C.kc;
  var host = C.$('[data-render="order"]'); if (!host || !P || !B) return;
  var PR = P.pricing, CT = P.contact, BK = P.booking;

  function fresh() {
    var c = { type: null, freq: null, size: null, hours: PR.hourly.start, level: null, addons: {}, travel: null, town: '', addr: null, km: null, manual: false,
      photos: [], date: null, part: null, noSlot: false, f: { name: '', phone: '', email: '', address: '', note: '', web: '' }, t0: 0 };
    PR.addons.forEach(function (a) { c.addons[a.id] = { on: false, hours: 1 }; });
    return c;
  }
  var calc = fresh();
  function lvl(id) { return PR.levels.filter(function (l) { return l.id === id; })[0]; }
  function freqOf(id) { return PR.frequencies.filter(function (f) { return f.id === id; })[0]; }
  function sizeOf(id) { return PR.sizes.filter(function (z) { return z.id === id; })[0]; }
  function trOf(id) { return PR.travel.filter(function (x) { return x.id === id; })[0]; }
  function partOf(id) { return BK.parts.filter(function (x) { return x.id === id; })[0]; }
  function n1(v) { return String(v).replace('.', ','); }
  function hrs(h) { return n1(h) + ' h'; }
  function span(r) { return n1(r[0]) + '–' + n1(r[1]) + ' h'; }
  function mid(r) { return Math.round((r[0] + r[1]) / 2 / PR.hourly.step) * PR.hourly.step; }
  function range(z) { return calc.type === 'general' ? z.general : z.regular; }
  function hWord(h) { return h === 1 ? 'hodina' : (h % 1 === 0 && h < 5) ? 'hodiny' : 'hodin'; }
  function trPrice(t) { return t.price === null ? 'individuálně' : t.price === 0 ? 'zdarma' : kc(t.price); }
  function rateOf(type, f, l) { return type === 'general' ? l.general : l.regular[f]; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  var WD = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
  function dLabel(iso) { var d = new Date(iso + 'T12:00:00'); return WD[d.getDay()] + ' ' + d.getDate() + '. ' + (d.getMonth() + 1) + '.'; }
  function dLong(iso) { return cap(new Date(iso + 'T12:00:00').toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long' })); }
  function isSat(iso) { return new Date(iso + 'T12:00:00').getDay() === 6; }
  var SAT = Math.round(PR.saturday * 100) + ' %';
  /* čas úklidu i s doplňky po hodinách: delší úklid zabere celý den */
  function totalHours() { var h = calc.hours; PR.addons.forEach(function (a) { if (a.unit === 'hour' && calc.addons[a.id].on) h += calc.addons[a.id].hours; }); return h; }
  function needDay() { return totalHours() > BK.halfDay; }
  function slotOn() { return !calc.noSlot && calc.date && calc.part; }

  /* ---------- výpočet ---------- */
  function compute() {
    var type = calc.type || 'regular', l = lvl(calc.level || 'bezna');
    var rate = rateOf(type, calc.freq || 'weekly', l), work = rate * calc.hours;
    var services = work, from = false, adds = [];
    PR.addons.forEach(function (a) {
      var s = calc.addons[a.id]; if (!s.on) return;
      if (a.unit === 'fixed') { services += a.price; adds.push([a.label, kc(a.price)]); }
      else if (a.unit === 'from') { services += a.price; from = true; adds.push([a.label + ' (podle fotky)', 'od ' + kc(a.price)]); }
      else if (a.unit === 'hour') { services += a.price * s.hours; adds.push([a.label + ', ' + hrs(s.hours), kc(a.price * s.hours)]); }
      else { from = true; adds.push([a.label, 'individuálně']); }
    });
    var tr = trOf(calc.travel || 't0');
    /* sobotní příplatek se počítá z celkové ceny: úklid, doplňky, doplatek do minima i doprava (Ivana, 26. 11.) */
    var base = Math.max(services, PR.minimum) + (tr.price || 0);
    var sat = slotOn() && isSat(calc.date), satExtra = sat ? Math.round(base * PR.saturday) : 0;
    return { rate: rate, work: work, sat: sat, satExtra: satExtra, adds: adds, services: services, min: services < PR.minimum, tr: tr, total: base + satExtra, from: from || tr.price === null };
  }

  /* ---------- obsah kroků ---------- */
  function choice(k, v, title, sub, extra, cls) {
    return '<button type="button" class="choice ' + (cls || '') + '" data-k="' + k + '" data-v="' + v + '" aria-pressed="false"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + (extra ? '<small>' + extra + '</small>' : '') + '</button>';
  }
  function fld(name, label, type, ac, req, max, ph) {
    return '<label class="fld"><span>' + label + (req ? '' : ' <em>(nepovinné)</em>') + '</span><input data-f="' + name + '" type="' + type + '" autocomplete="' + ac + '" maxlength="' + max + '"' +
      (type === 'tel' ? ' inputmode="tel"' : '') + (req ? ' required aria-required="true"' : '') + (ph ? ' placeholder="' + ph + '"' : '') + '><i class="fld__err" aria-live="polite"></i></label>';
  }
  var DIAL = '<div class="dial"><div class="dial__face" role="slider" tabindex="0" aria-label="Odhad času v hodinách" aria-valuemin="' + PR.hourly.min + '" aria-valuemax="' + PR.hourly.max + '" aria-valuenow="' + PR.hourly.start + '">' +
    '<svg viewBox="0 0 230 230" aria-hidden="true"><circle cx="115" cy="115" r="95" fill="none" stroke="rgba(18,18,20,.12)" stroke-width="2"/>' +
    (function () { var t = ''; for (var h = PR.hourly.min; h <= PR.hourly.max; h++) { var a = (h - PR.hourly.min) / (PR.hourly.max - PR.hourly.min) * 330 - 90, rr = a * Math.PI / 180; t += '<line x1="' + (115 + Math.cos(rr) * 104).toFixed(1) + '" y1="' + (115 + Math.sin(rr) * 104).toFixed(1) + '" x2="' + (115 + Math.cos(rr) * 110).toFixed(1) + '" y2="' + (115 + Math.sin(rr) * 110).toFixed(1) + '" stroke="rgba(18,18,20,.35)" stroke-width="1"/>'; } return t; })() +
    '<circle class="dial__arc" cx="115" cy="115" r="95" fill="none" stroke="#121214" stroke-width="2" transform="rotate(-90 115 115)" stroke-dasharray="596.9" stroke-dashoffset="596.9"/>' +
    '<g class="dial__knob"><circle cx="115" cy="20" r="11" fill="#121214"/><circle cx="115" cy="20" r="4" fill="#F6F4F0"/></g></svg>' +
    '<div class="dial__val"><span class="num" data-h>3</span><small data-hw>hodiny</small></div></div>' +
    '<div class="dial__side"><p class="dial__est" data-est>Vyberte velikost a čas odhadneme.</p><div class="dial__btns"><button type="button" data-d="-1" aria-label="Méně času">−</button><button type="button" data-d="1" aria-label="Více času">+</button></div></div></div>';
  var L0 = PR.levels[0], MORE = 4, MAXPH = 8;
  var STEPS = {
    type: '<h3 class="ws__title">Jaký úklid potřebujete?</h3><div class="choices choices--2">' +
      choice('type', 'regular', 'Běžný úklid', 'Udržíme domácnost v pořádku. Pravidelně, nebo jednorázově.', 'od ' + kc(L0.regular.weekly) + '/h', 'choice--big') +
      choice('type', 'general', 'Generální úklid', 'Do hloubky a do detailu, včetně dveří, lišt, parapetů a horních ploch skříní.', 'od ' + kc(L0.general) + '/h', 'choice--big') + '</div>',
    freq: '<h3 class="ws__title">Jak často?</h3><p class="ws__hint">Pravidelný úklid vychází levněji. Ceny jsou za hodinu práce.</p><div class="choices">' +
      PR.frequencies.map(function (f) { return choice('freq', f.id, esc(f.label), '', kc(L0.regular[f.id]) + '/h'); }).join('') + '</div>',
    size: '<h3 class="ws__title">Jak velký je váš domov?</h3><p class="ws__hint">Podle velikosti odhadneme, jak dlouho bude úklid trvat.</p>' +
      '<div class="sizes"><div class="choices">' + PR.sizes.map(function (z) { return choice('size', z.id, esc(z.label), z.hint ? esc(z.hint) : '', '<em data-sz="' + z.id + '"></em>'); }).join('') + '</div>' + DIAL + '</div>',
    level: '<h3 class="ws__title">Jak moc je potřeba uklidit?</h3><p class="ws__hint">Odhadněte to sami, Ivana to potvrdí podle fotek.</p><div class="choices choices--3">' +
      PR.levels.map(function (l) { return choice('level', l.id, esc(l.label), '<i data-lt="' + l.id + '">' + esc(l.regularText) + '</i>', '<em data-lr="' + l.id + '"></em>'); }).join('') + '</div>',
    /* v17: na telefonu jsou vidět první čtyři doplňky, další po klepnutí na Zobrazit další (vybrané zůstanou vidět) */
    extra: '<h3 class="ws__title">Něco navíc?</h3><p class="ws__hint">Doplňky k hlavnímu úklidu, klidně přeskočte.</p><div class="toggles">' +
      PR.addons.map(function (a, i) {
        var pr = a.unit === 'fixed' ? '+ ' + kc(a.price) : a.unit === 'from' ? 'od ' + kc(a.price) : a.unit === 'hour' ? kc(a.price) + '/h' : 'individuálně';
        return '<div class="tg' + (i >= MORE ? ' tg--more' : '') + '" role="button" tabindex="0" aria-pressed="false" data-a="' + a.id + '"><b>' + esc(a.label) + '</b><span>' + pr + '</span>' + (a.note ? '<small>' + esc(a.note) + '</small>' : '') +
          (a.unit === 'hour' ? '<div class="tg__hrs">Odhad času <span><i data-d="-1" role="button" aria-label="Méně">−</i><output>1 h</output><i data-d="1" role="button" aria-label="Více">+</i></span></div>' : '') + '</div>';
      }).join('') + '</div>' + (PR.addons.length > MORE ? '<button type="button" class="more-btn" data-more aria-expanded="false">Zobrazit další (' + (PR.addons.length - MORE) + ')</button>' : '') +
      '<p class="ws__no">' + esc(PR.addonsNo) + ' neděláme.</p>',
    /* v17: fotky přímo v rezervaci (Johnny: musí tam být). Zmenší se v prohlížeči a odejdou Ivaně s rezervací. */
    photos: '<h3 class="ws__title">Pošlete Ivaně fotky.</h3><p class="ws__hint">Podle nich potvrdí rozsah a cenu. Stačí 5 až 8 fotek.</p>' +
      '<p class="ph__what"><span>Co vyfotit</span> kuchyň, sporák, koupelnu, toaletu, podlahu a celkový pohled</p>' +
      '<div class="ph__grid" data-photos><label class="ph__add"><input type="file" accept="image/*" multiple data-file><i aria-hidden="true"></i><span>Přidat fotky</span></label></div>' +
      '<p class="ph__count" data-pcount aria-live="polite"></p>',
    /* v17: adresa s našeptávačem, mapa s pásmy a cena dopravy se spočítá sama (Johnny: ať to zákazník nepočítá) */
    place: '<h3 class="ws__title">Kde se bude uklízet?</h3>' +
      '<div class="addr"><label class="sr" for="addrIn">Adresa úklidu</label><input id="addrIn" class="addr__in" type="text" data-addr role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="addrList"' +
      ' autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search" maxlength="160" placeholder="Ulice a číslo domu, obec">' +
      '<ul class="addr__list" id="addrList" role="listbox" aria-label="Nalezené adresy" hidden></ul><p class="addr__state" data-addrstate aria-live="polite"></p></div>' +
      '<div class="place2"><div class="map" data-map></div><div class="place2__res"><div data-placeres aria-live="polite"></div>' +
      '<div class="zones" data-zones hidden><p class="zones__t">Vyberte vzdálenost od hranice Ostravy:</p>' + PR.travel.map(function (t) { return choice('travel', t.id, esc(t.pick), '', trPrice(t)); }).join('') + '</div>' +
      '<p class="place2__note">Vzdálenost se počítá vzdušnou čarou od hranice Ostravy. ' + esc(PR.parking.join(' ')) + '.</p>' +
      '<button type="button" class="place2__manual" data-manual>Adresu nemůžu najít</button><p class="map__osm">Mapa © přispěvatelé OpenStreetMap</p></div></div>',
    when: '<h3 class="ws__title">Kdy se vám to hodí?</h3><p class="ws__hint ws__hint--desk">V kalendáři vidíte volná dopoledne a odpoledne. V sobotu je příplatek ' + SAT + ' z celkové ceny, v neděli je zavřeno.</p>' +
      '<div class="when2"><div class="cal" aria-label="Kalendář volných termínů"><div class="cal__head"><button type="button" data-m="-1" aria-label="Předchozí měsíc">‹</button><b data-month></b><button type="button" data-m="1" aria-label="Další měsíc">›</button></div>' +
      '<div class="cal__wd" aria-hidden="true"><span>po</span><span>út</span><span>st</span><span>čt</span><span>pá</span><span class="is-sat">so</span><span class="is-sun">ne</span></div>' +
      '<div class="cal__body"><div class="cal__grid" data-grid></div><div class="cal__state" data-calstate aria-live="polite"></div></div>' +
      '<ul class="cal__legend" aria-hidden="true"><li><i class="lg"><b class="f"></b><b class="f"></b></i>volno dopoledne i odpoledne</li><li><i class="lg"><b class="f"></b><b class="x"></b></i>volno jen dopoledne</li>' +
      '<li><i class="lg lg--full">12</i>obsazeno</li><li><i class="lg lg--sat">so</i>+' + SAT + '</li><li><i class="lg lg--sun">ne</i>zavřeno</li></ul>' +
      (B.demo ? '<p class="cal__demo">Ukázka: obsazenost je vymyšlená a vaše rezervace se uloží jen v tomto prohlížeči. <button type="button" data-demoreset>Smazat ukázkové rezervace</button></p>' : '') + '</div>' +
      '<div class="when2__side" data-side aria-live="polite"></div></div>',
    contact: '<h3 class="ws__title">Kam se vám Ivana ozve?</h3><p class="ws__hint">Zavolá nebo napíše a potvrdí termín i cenu.</p>' +
      '<div class="form">' + fld('name', 'Jméno a příjmení', 'text', 'name', true, 80) + fld('phone', 'Telefon', 'tel', 'tel', true, 30) +
      fld('email', 'E-mail', 'email', 'email', false, 100) +
      '<label class="fld fld--full"><span>Poznámka <em>(nepovinné)</em></span><textarea data-f="note" rows="2" maxlength="1000" placeholder="např. patro, zvonek, zvíře doma, předání klíčů"></textarea></label>' +
      '<label class="hp" aria-hidden="true">Nevyplňujte <input data-f="web" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="form__err" data-err role="alert" hidden></div>' +
      '<p class="form__legal">Údaje použije Ivana jen k domluvě a provedení úklidu, víc v <a href="osobni-udaje.html">informacích o zpracování osobních údajů</a>. Rezervace je nezávazná, smlouva vznikne až po potvrzení termínu a ceny.</p>'
  };
  var ORDER = ['type', 'freq', 'size', 'level', 'extra', 'photos', 'place', 'when', 'contact'];

  var STAMP = '<svg class="stamp" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="stampPath" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0"/></defs>' +
    '<circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" stroke-width="1"/>' +
    '<text font-size="12" letter-spacing="3.35" fill="currentColor" data-stamp><textPath href="#stampPath">PURE HOME · OSTRAVA · TERMÍN REZERVOVÁN · </textPath></text>' +
    '<path d="M78 101l15 15 30-32" fill="none" stroke="currentColor" stroke-width="4"/></svg>';

  host.innerHTML = '<div class="wrap"><div class="order__head"><h2 class="h2" id="rezervace-t" data-split>Sestavte si úklid.</h2><p class="lead" data-rv>Za minutu máte orientační cenu i volný termín v Ivanině kalendáři. Rezervace je nezávazná, Ivana vám ji potvrdí.</p></div>' +
    '<div class="order__grid"><div class="wiz" data-rv><div class="wiz__top"><div class="wiz__steps" aria-hidden="true"></div><span class="wiz__count" aria-live="polite"></span></div>' +
    '<div class="wiz__view">' + ORDER.map(function (k) { return '<section class="ws" data-s="' + k + '" aria-hidden="true">' + STEPS[k] + '</section>'; }).join('') +
    '<section class="ws ws--done" data-s="done" aria-hidden="true"></section></div>' +
    '<div class="wiz__nav"><button type="button" class="btn btn--ghost" data-prev>Zpět</button><button type="button" class="btn" data-next>Pokračovat</button></div></div>' +
    '<aside class="ticket" aria-label="Lístek s rezervací"><div class="ticket__card">' +
    '<div class="tk tk--front"><div class="tk__top"><img src="assets/img/logo-word.svg" alt="PURE HOME Ostrava" width="1080" height="196"><small>Rezervace úklidu<br>' + new Date().toLocaleDateString('cs-CZ') + '</small></div>' +
    '<ul class="tk__lines"></ul><div class="tk__total"><span>Orientačně</span><span class="odo"><small data-from></small><span class="odo__n" aria-hidden="true"></span><small>Kč</small><span class="sr" data-sr></span></span></div>' +
    '<p class="tk__fine">' + PR.notes.map(esc).join(' ') + '</p></div>' +
    '<div class="tk tk--back"><div class="tk__top"><img src="assets/img/logo-word.svg" alt="" width="1080" height="196"><small data-no></small></div>' +
    '<p class="tk__ready" data-ready>Termín je rezervovaný</p><div class="tk__big"><span class="odo2"></span></div><ul class="tk__keys" data-keys></ul>' + STAMP +
    (B.demo ? '<button type="button" class="tk__back" data-again>Zkusit ukázku znovu</button>' : '') + '</div>' +
    '</div></aside></div>' + ratesHTML() + '</div>';

  /* ---------- platba (ikony kreslené čarou) ---------- */
  function payHTML(lead) {
    var ICO = {
      cash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6.5" width="19" height="11" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 9.5v5M18.5 9.5v5" stroke="currentColor" stroke-width="1.3"/></svg>',
      qr: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 3.5h6v6h-6zM14.5 3.5h6v6h-6zM3.5 14.5h6v6h-6z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6 6h1v1H6zM17 6h1v1h-1zM6 17h1v1H6z" fill="currentColor" stroke="currentColor"/><path d="M14.5 14.5h2.5v2.5h-2.5zM18 18h2.5v2.5H18zM18 14.5h2.5M14.5 20.5H17" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'
    };
    /* v14: obě možnosti platby drží pohromadě v jednom řádku, i na telefonu (Ivana) */
    return '<div class="pay"><span class="pay__lead">' + esc(lead) + '</span><span class="pay__its">' + CT.pay.map(function (p) { return '<span class="pay__it">' + ICO[p[0]] + esc(p[1]) + '</span>'; }).join('') + '</span></div>';
  }
  C.payHTML = payHTML;

  /* ---------- ceník pod průvodcem ---------- */
  function ratesHTML() {
    var F = PR.frequencies, LV = PR.levels;
    /* v14: řádky = druh a četnost úklidu, sloupce = znečištění. Dlouhé popisky jsou v řádcích, kde je na telefonu
       místo, nahoře jen tři krátké sloupce. Běžný úklid má nadpis nad svými třemi řádky, generální je jeden řádek. */
    /* v17: u každé ceny je „Kč/h“ a nad tabulkou výrazně „cena za 1 hodinu práce“, pod ní příklad výpočtu (Ivana: ceny mátly) */
    function ph(v) { return C.fmt(v) + '<small> Kč/h</small>'; }
    var ex = PR.sizes.filter(function (z) { return z.id === 's2'; })[0] || PR.sizes[0], exH = mid(ex.regular), exR = LV[0].regular.weekly;
    var matrix = '<table class="rtab"><caption>Ceník <span class="rtab__unit">Cena za 1 hodinu práce</span></caption>' +
      '<thead><tr><td class="rtab__corner"></td>' + LV.map(function (l) { return '<th scope="col">' + esc(l.row) + ' znečištění</th>'; }).join('') + '</tr></thead>' +
      '<tbody><tr class="rtab__h"><th scope="rowgroup" colspan="' + (LV.length + 1) + '">Běžný úklid</th></tr>' +
      F.map(function (f, i) { return '<tr class="rtab__f' + (i === F.length - 1 ? ' is-last' : '') + '"><th scope="row">' + esc(f.label) + '</th>' + LV.map(function (l) { return '<td>' + ph(l.regular[f.id]) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '<tr class="rtab__gen"><th scope="row">Generální úklid</th>' + LV.map(function (l) { return '<td>' + ph(l.general) + '</td>'; }).join('') + '</tr></tbody></table>' +
      '<p class="rtab__ex"><b>Příklad:</b> byt ' + esc(ex.label.split(' nebo ')[0]) + ', běžný úklid jednou týdně při běžném znečištění trvá zhruba ' + hrs(exH) + '. Zaplatíte ' + n1(exH) + ' × ' + kc(exR) + ' = <b>' + kc(exH * exR) + '</b>.</p>' +
      '<dl class="rtab__key">' + LV.map(function (l) { return '<div><dt>' + esc(l.row) + ' znečištění</dt><dd>' + esc(l.regularText) + '</dd></div>'; }).join('') + '</dl>';
    var time = '<table><caption>Kolik času to zabere</caption><thead><tr><th scope="col">Byt nebo dům</th><th scope="col">Běžný</th><th scope="col">Generální</th></tr></thead><tbody>' +
      PR.sizes.map(function (z) { return '<tr><th scope="row">' + esc(z.label) + (z.hint ? '<small>' + esc(z.hint) + '</small>' : '') + '</th><td>' + span(z.regular) + '</td><td>' + span(z.general) + '</td></tr>'; }).join('') + '</tbody></table>';
    var travel = '<table><caption>Doprava</caption><thead><tr><th scope="col">Kam</th><th scope="col">Cena</th></tr></thead><tbody>' +
      PR.travel.map(function (t) { return '<tr><th scope="row">' + esc(t.pick) + '</th><td>' + trPrice(t) + '</td></tr>'; }).join('') +
      '<tr><th scope="row">' + esc(PR.parking[0]) + '</th><td class="is-txt">' + esc(PR.parking[1]) + '</td></tr></tbody></table>';
    var hours = '<table><caption>Pracovní doba</caption><tbody>' + CT.hours.map(function (h) { return '<tr><th scope="row">' + esc(h[0]) + '</th><td class="is-txt">' + esc(h[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
    return '<div class="order__rates" id="cenik"><div class="rates__main" data-rv>' + matrix +
      '<p class="order__note">Ceny jsou konečné, Ivana není plátce DPH. Minimální cena návštěvy je ' + kc(PR.minimum) + '. Biologické nečistoty, plísně, škůdce ani nebezpečný odpad neuklízíme.</p>' +
      payHTML('Platba až po úklidu') + '</div>' +
      '<div data-rv>' + time + '<p class="order__note">' + esc(PR.sizesNote) + '</p></div>' +
      '<div data-rv style="--d:100ms">' + travel + '<p class="order__note">' + esc(PR.travelNote) + '</p></div>' +
      '<div data-rv style="--d:200ms">' + hours + '<p class="order__note">Volná dopoledne a odpoledne uvidíte v kalendáři. Přesný čas začátku domluví Ivana s vámi.</p></div></div>';
  }

  var root = host, wiz = C.$('.wiz', root), steps = C.$$('.ws', root), doneEl = C.$('.ws--done', root);
  var view = C.$('.wiz__view', root), backT, sending = false;   /* skryté kroky čekají vpravo mimo pole: pohled se nesmí posunout do strany */
  view.addEventListener('scroll', function () { if (view.scrollLeft) view.scrollLeft = 0; });
  var bars = C.$('.wiz__steps', root), count = C.$('.wiz__count', root), prev = C.$('[data-prev]', root), next = C.$('[data-next]', root), nav = C.$('.wiz__nav', root);
  var ticket = C.$('.ticket', root), lines = C.$('.tk__lines', root), odoN = C.$('.odo__n', root), odoFrom = C.$('[data-from]', root), odoSr = C.$('[data-sr]', root);

  function active() { return ORDER.filter(function (k) { return k !== 'freq' || calc.type !== 'general'; }); }
  var cur = 'type';
  function canNext() {
    if (cur === 'type') return !!calc.type;
    if (cur === 'freq') return !!calc.freq;
    if (cur === 'size') return !!calc.size;
    if (cur === 'level') return !!calc.level;
    if (cur === 'photos') return !phBusy;
    if (cur === 'place') return !!calc.travel && calc.f.address.trim().length >= 3;
    if (cur === 'when') return !!slotOn() || calc.noSlot;
    return true;
  }
  function stepDone(k) { return k === 'contact' ? formOk() : k === cur ? canNext() : true; }
  function show(k, dir) {
    var list = active(), i = list.indexOf(k); cur = k;
    steps.forEach(function (s) {
      var on = s.dataset.s === k;
      s.classList.toggle('is-back', !on && dir < 0);
      s.classList.toggle('is-on', on); s.setAttribute('aria-hidden', String(!on));
    });
    nav.hidden = k === 'done';
    if (k === 'done') { bars.innerHTML = list.map(function () { return '<i class="done"></i>'; }).join(''); count.textContent = 'Hotovo'; return; }
    if (k === 'when') { validateSel(); if (!avail) loadAvail(); else { renderCal(0); renderSide(); } }
    if (k === 'contact' && !calc.t0) calc.t0 = Date.now();
    if (k === 'place') placeInit();
    bars.innerHTML = list.map(function (_, j) { return '<i class="' + (j < i || (j === i && stepDone(k)) ? 'done' : '') + '"></i>'; }).join('');
    prev.disabled = i === 0;
    sync();
  }
  /* na telefonu se krok vždy zarovná pod hlavičku, takže volby i tlačítka dole jsou vidět najednou */
  function scrollToWiz() {
    var t = wiz.getBoundingClientRect().top, m = C.mobile(), off = m ? hdrH() + 6 : 100;
    if (m ? Math.abs(t - off) > 4 : (t < 0 || t > W.innerHeight * .35)) W.scrollTo({ top: W.pageYOffset + t - off, behavior: C.RM ? 'auto' : 'smooth' });
  }
  function hdrH() { var h = C.$('.hdr'); return h ? h.offsetHeight : 64; }
  function go(d) {
    var list = active(), i = list.indexOf(cur);
    if (d > 0 && i === list.length - 1) { submit(); return; }
    show(list[C.clamp(i + d, 0, list.length - 1)], d);
    if (C.mobile()) scrollToWiz();
  }
  prev.addEventListener('click', function () { if (!sending) go(-1); });
  next.addEventListener('click', function () { go(1); });

  /* ---------- volby ---------- */
  root.addEventListener('click', function (e) {
    var ch = e.target.closest('.choice');
    if (ch && ch.dataset.k) {
      var k = ch.dataset.k;
      calc[k] = ch.dataset.v;
      C.$$('.choice[data-k="' + k + '"]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b === ch)); });
      if (k === 'type') { sizeHints(); levelSync(); }
      if (k === 'freq') levelSync();
      if (k === 'travel') { calc.manual = true; calc.km = null; placeSync(); }
      if (k === 'size') { setHours(mid(range(sizeOf(calc.size))), true); estimate(); }
      sync();
      if (k === 'type' || k === 'freq') setTimeout(function () { if (canNext()) go(1); }, 380);
      return;
    }
    var st = e.target.closest('.tg__hrs i');
    if (st) { e.stopPropagation(); var id = st.closest('.tg').dataset.a, s = calc.addons[id]; s.hours = C.clamp(s.hours + Number(st.dataset.d), 1, 8); st.parentNode.querySelector('output').textContent = hrs(s.hours); sync(); return; }
    var tg = e.target.closest('.tg'); if (tg) { toggleAddon(tg); return; }
    var mb = e.target.closest('[data-more]');
    if (mb) { var tgs = C.$('.toggles', root); tgs.classList.add('is-all'); mb.hidden = true; mb.setAttribute('aria-expanded', 'true'); var f1 = C.$('.tg--more', tgs); if (f1) f1.focus({ preventScroll: true }); return; }
    var sug = e.target.closest('[data-sug]'); if (sug) { pickAddr(Number(sug.dataset.sug)); return; }
    if (e.target.closest('[data-manual]')) { showZones(true); return; }
    var m = e.target.closest('[data-m]'); if (m) { month = C.clamp(month + Number(m.dataset.m), 0, 2); renderCal(Number(m.dataset.m)); return; }
    var day = e.target.closest('[data-date]'); if (day && !day.disabled) { pickDate(day.dataset.date); return; }
    var sl = e.target.closest('[data-slot]'); if (sl && !sl.disabled) { calc.part = sl.dataset.slot; renderSide(); renderCal(0); sync(); return; }
    if (e.target.closest('[data-noslot]')) { calc.noSlot = !calc.noSlot; if (calc.noSlot) { calc.date = null; calc.part = null; } renderCal(0); renderSide(); sync(); return; }
    if (e.target.closest('[data-retry]')) { loadAvail(true); return; }
    if (e.target.closest('[data-demoreset]')) { B.reset(); calc.date = null; calc.part = null; loadAvail(true); C.toast('Ukázkové rezervace jsou smazané.'); return; }
    if (e.target.closest('[data-again]')) { resetAll(); return; }
    var rm = e.target.closest('[data-rmphoto]'); if (rm) { var gone = calc.photos.splice(Number(rm.dataset.rmphoto), 1)[0]; if (gone) URL.revokeObjectURL(gone.url); renderPhotos(); sync(); return; }
  });
  root.addEventListener('keydown', function (e) { var tg = e.target.closest('.tg'); if (tg && e.target === tg && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); toggleAddon(tg); } });
  root.addEventListener('input', function (e) {
    if (e.target.matches('[data-addr]')) { onAddr(e.target.value); return; }
    var f = e.target.dataset && e.target.dataset.f;
    if (f) { calc.f[f] = e.target.value; if (e.target.closest('.fld.is-bad')) checkField(f); if (cur === 'contact') { C.$$('.wiz__steps i', root)[active().length - 1].classList.toggle('done', formOk()); } }
  });
  root.addEventListener('focusout', function (e) { var f = e.target.dataset && e.target.dataset.f; if (f && calc.f[f]) checkField(f); });
  function toggleAddon(tg) { var s = calc.addons[tg.dataset.a]; s.on = !s.on; tg.setAttribute('aria-pressed', String(s.on)); sync(); }
  /* u znečištění se ukazuje sazba pro zvolený druh a četnost úklidu */
  function levelSync() {
    var type = calc.type || 'regular', f = calc.freq || 'weekly';
    PR.levels.forEach(function (l) {
      var t = C.$('[data-lt="' + l.id + '"]', root), r = C.$('[data-lr="' + l.id + '"]', root);
      if (t) t.textContent = type === 'general' ? l.generalText : l.regularText;
      if (r) r.textContent = kc(rateOf(type, f, l)) + '/h';
    });
  }
  function sizeHints() { PR.sizes.forEach(function (z) { var el = C.$('[data-sz="' + z.id + '"]', root); if (el) el.textContent = span(range(z)); }); if (calc.size) { setHours(mid(range(sizeOf(calc.size))), true); estimate(); } }
  function estimate() {
    var el = C.$('[data-est]', root), z = sizeOf(calc.size); if (!el || !z) return;
    var r = range(z), e = mid(r);
    el.innerHTML = calc.hours === e ? '<b>' + esc(z.label) + '</b>: ' + (calc.type === 'general' ? 'generální' : 'běžný') + ' úklid trvá zhruba ' + span(r) + (z.hint ? ', ' + esc(z.hint) : '') + '. Do odhadu jsme dali ' + hrs(e) + ', ciferníkem ho můžete změnit.'
      : 'Upravili jste odhad na <b>' + hrs(calc.hours) + '</b>. Ivana ho potvrdí podle fotek.';
  }
  /* ---------- místo: adresa, mapa, doprava (v17) ---------- */
  var MAP = W.PHMAP, mapEl = null, sugs = [], sugI = -1, sugT = 0, sugCtl = null, addrIn = C.$('[data-addr]', root), addrList = C.$('.addr__list', root), addrState = C.$('[data-addrstate]', root);
  function placeInit() {
    if (!mapEl && MAP) { var host = C.$('[data-map]', root); host.innerHTML = MAP.svg(); mapEl = C.$('svg', host); }
    placeSync();
  }
  function trText(t, km) { return t.id === 't0' ? 'V Ostravě' : (km != null ? String(km).replace('.', ',') + ' km od hranice Ostravy' : t.pick); }
  function placeSync() {
    var res = C.$('[data-placeres]', root), t = calc.travel ? trOf(calc.travel) : null;
    C.$$('.choice[data-k="travel"]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === calc.travel)); });
    if (mapEl && MAP) {
      if (calc.addr && !calc.manual) MAP.pin(mapEl, MAP.locate(calc.addr.lat, calc.addr.lon, calc.addr.city));
      else { MAP.pin(mapEl, null); if (t) mapEl.classList.add('is-' + t.id); }
    }
    if (res) res.innerHTML = !t ? '<p class="pres__hint">Napište adresu a doprava se spočítá sama. V Ostravě je zdarma.</p>'
      : '<p class="pres__where">' + esc((calc.addr && !calc.manual ? calc.addr.city + ' · ' : '') + trText(t, calc.manual ? null : calc.km)) + '</p>' +
        '<p class="pres__price">' + (t.price === 0 ? 'Doprava zdarma' : t.price === null ? 'Doprava individuálně' : 'Doprava ' + kc(t.price)) + '</p>' +
        (t.price === null ? '<p class="pres__sub">Ivana vám cenu dopravy napíše předem.</p>' : '');
    sync();
  }
  function showZones(on) { var z = C.$('[data-zones]', root); z.hidden = !on; C.$('[data-manual]', root).hidden = on; if (on) { calc.manual = true; placeSync(); } }
  function setState(t) { addrState.textContent = t || ''; }
  function closeList() { addrList.hidden = true; addrIn.setAttribute('aria-expanded', 'false'); addrIn.removeAttribute('aria-activedescendant'); sugI = -1; }
  function renderList() {
    if (!sugs.length) { closeList(); return; }
    addrList.innerHTML = sugs.map(function (it, i) { return '<li role="option" id="sug' + i + '" data-sug="' + i + '" aria-selected="' + (i === sugI) + '"><b>' + esc(it.main) + '</b>' + (it.sub ? '<span>' + esc(it.sub) + '</span>' : '') + '</li>'; }).join('');
    addrList.hidden = false; addrIn.setAttribute('aria-expanded', 'true');
    if (sugI >= 0) addrIn.setAttribute('aria-activedescendant', 'sug' + sugI); else addrIn.removeAttribute('aria-activedescendant');
  }
  function onAddr(v) {
    calc.f.address = v;
    if (v.trim().length < 3) { if (!v.trim()) { calc.addr = null; calc.km = null; if (!calc.manual) calc.travel = null; placeSync(); } sugs = []; closeList(); setState(''); sync(); return; }
    /* přepsaná adresa jinde (bez obce z vybrané adresy): pásmo se spočítá znovu až po výběru ze seznamu */
    if (calc.addr && !calc.manual && calc.addr.city && v.toLowerCase().indexOf(calc.addr.city.toLowerCase()) < 0) { calc.addr = null; calc.km = null; calc.travel = null; placeSync(); }
    sync();
    clearTimeout(sugT); sugT = setTimeout(function () { find(v); }, 260);
  }
  function find(v) {
    if (!MAP) return;
    if (sugCtl) sugCtl.abort(); sugCtl = 'AbortController' in W ? new AbortController() : null;
    setState('Hledám adresu…');
    MAP.search(v, sugCtl && sugCtl.signal).then(function (list) {
      if (addrIn.value !== v) return;
      sugs = list; sugI = -1; renderList();
      setState(list.length ? '' : 'Adresu jsme nenašli. Zkontrolujte ji, nebo vyberte vzdálenost ručně.');
      if (!list.length) showZones(true);
    }).catch(function (er) {
      if (er && er.name === 'AbortError') return;
      setState('Vyhledávání adres teď nejde. Napište adresu a vyberte vzdálenost ručně.'); showZones(true);
    });
  }
  function pickAddr(i) {
    var it = sugs[i]; if (!it || !MAP) return;
    var r = MAP.locate(it.lat, it.lon, it.city);
    calc.addr = it; calc.manual = false; calc.travel = r.zone; calc.km = r.zone === 't0' ? null : r.km;
    calc.town = it.city === 'Ostrava' && it.district ? 'Ostrava-' + it.district : it.city;
    addrIn.value = it.label; calc.f.address = it.label;
    closeList(); C.$('[data-zones]', root).hidden = true; C.$('[data-manual]', root).hidden = false;
    setState(it.house ? '' : 'Doplňte prosím číslo domu, ať Ivana ví, kam přijet.');
    if (!it.house) { addrIn.focus(); try { addrIn.setSelectionRange(it.main.length, it.main.length); } catch (x) {} }
    else if (C.mobile()) addrIn.blur();
    placeSync();
  }
  addrIn.addEventListener('keydown', function (e) {
    if (addrList.hidden || !sugs.length) { if (e.key === 'Enter') e.preventDefault(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugI = (sugI + (e.key === 'ArrowDown' ? 1 : -1) + sugs.length) % sugs.length; renderList(); }
    else if (e.key === 'Enter') { e.preventDefault(); pickAddr(sugI >= 0 ? sugI : 0); }
    else if (e.key === 'Escape') closeList();
  });
  addrIn.addEventListener('blur', function () { setTimeout(closeList, 180); });
  addrIn.addEventListener('focus', function () { if (sugs.length && !calc.addr) renderList(); });
  /* klepnutí do seznamu nesmí nejdřív schovat seznam (blur) */
  addrList.addEventListener('pointerdown', function (e) { e.preventDefault(); });

  /* ---------- ciferník ---------- */
  var face = C.$('.dial__face', root), dialEl = C.$('.dial', root), arc = C.$('.dial__arc', root), knob = C.$('.dial__knob', root), hv = C.$('[data-h]', root), hw = C.$('[data-hw]', root);
  var MIN = PR.hourly.min, MAX = PR.hourly.max, STEP = PR.hourly.step, SPAN = 330;
  function setHours(h, auto) {
    calc.hours = C.clamp(Math.round(h / STEP) * STEP, MIN, MAX);
    var f = (calc.hours - MIN) / (MAX - MIN);
    dialEl.classList.toggle('is-auto', !!auto);
    arc.style.strokeDashoffset = (596.9 * (1 - f * SPAN / 360)).toFixed(1);
    knob.style.transform = 'rotate(' + (f * SPAN).toFixed(1) + 'deg)';
    hv.textContent = n1(calc.hours); hw.textContent = hWord(calc.hours);
    face.setAttribute('aria-valuenow', calc.hours); face.setAttribute('aria-valuetext', hrs(calc.hours));
    if (!auto) estimate();
    sync();
  }
  function fromPointer(e) {
    var b = face.getBoundingClientRect(), x = e.clientX - (b.left + b.width / 2), y = e.clientY - (b.top + b.height / 2);
    var a = Math.atan2(y, x) * 180 / Math.PI + 90; if (a < 0) a += 360;
    if (a > SPAN) a = a > SPAN + (360 - SPAN) / 2 ? 0 : SPAN;
    setHours(MIN + a / SPAN * (MAX - MIN));
  }
  face.addEventListener('pointerdown', function (e) { dialEl.classList.add('is-drag'); face.setPointerCapture(e.pointerId); fromPointer(e); });
  face.addEventListener('pointermove', function (e) { if (dialEl.classList.contains('is-drag')) fromPointer(e); });
  face.addEventListener('pointerup', function () { dialEl.classList.remove('is-drag'); });
  face.addEventListener('pointercancel', function () { dialEl.classList.remove('is-drag'); });
  face.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setHours(calc.hours + STEP); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setHours(calc.hours - STEP); }
  });
  C.$$('.dial__btns button', root).forEach(function (b) { b.addEventListener('click', function () { setHours(calc.hours + Number(b.dataset.d) * STEP); }); });

  /* ---------- kalendář s obsazeností ---------- */
  var month = 0, today = new Date(), avail = null, availErr = false;
  today.setHours(12, 0, 0, 0);
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function slotsOf(id) { return avail && avail.slots[id] || ''; }
  function fits(s) { return needDay() ? s === 'vv' : s.indexOf('v') >= 0; }
  function stateText(s) { return s === 'vv' ? 'volno dopoledne i odpoledne' : s === 'vx' ? 'volno jen dopoledne' : s === 'xv' ? 'volno jen odpoledne' : 'obsazeno'; }
  function loadAvail(force) {
    availErr = false; if (force) avail = null; renderCal(0); renderSide();
    B.load(force).then(function (j) { avail = j; validateSel(); renderCal(0); renderSide(); sync(); })
      .catch(function () { avail = null; availErr = true; renderCal(0); renderSide(); sync(); });
  }
  /* výběr musí sedět na aktuální obsazenost i délku úklidu (delší úklid zabere celý den) */
  function validateSel() {
    if (!calc.date || !avail) return;
    var s = slotsOf(calc.date), nd = needDay(), was = calc.part;
    if (!s || !fits(s)) { calc.date = null; calc.part = null; }
    else if (nd) calc.part = 'day';
    else if (calc.part === 'day' || (calc.part && s.charAt(calc.part === 'am' ? 0 : 1) !== 'v')) calc.part = s === 'vx' ? 'am' : s === 'xv' ? 'pm' : null;
    if (was && !calc.part) C.toast('Vybraný termín už nesedí, vyberte prosím jiný.');
  }
  function renderCal(dir) {
    var base = new Date(today.getFullYear(), today.getMonth() + month, 1, 12);
    C.$('[data-month]', root).textContent = base.toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' });
    C.$('[data-m="-1"]', root).disabled = month === 0; C.$('[data-m="1"]', root).disabled = month === 2;
    var lead = (base.getDay() + 6) % 7, dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate(), html = '';
    for (var i = 0; i < lead; i++) html += '<span></span>';
    for (var d = 1; d <= dim; d++) {
      var dt = new Date(base.getFullYear(), base.getMonth(), d, 12), id = iso(dt), wd = dt.getDay(), s = slotsOf(id);
      var closed = BK.closed.indexOf(wd) >= 0 || s === 'zz', ok = !!s && !closed && fits(s), sel = !calc.noSlot && calc.date === id;
      var cls = 'd' + (wd === 6 ? ' is-sat' : '') + (closed ? ' is-closed' : '') + (s && !closed && !ok ? ' is-full' : '') + (sel ? ' is-sel' : '');
      var bar = s && !closed ? '<i class="d__s" aria-hidden="true"><b class="' + (s.charAt(0) === 'v' ? 'f' : 'x') + '"></b><b class="' + (s.charAt(1) === 'v' ? 'f' : 'x') + '"></b></i>' : '';
      var lab = dt.toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + (closed ? 'zavřeno' : !s ? 'nelze rezervovat' : ok ? stateText(s) : 'obsazeno') + (wd === 6 && ok ? ', příplatek ' + SAT : '');
      html += '<button type="button" class="' + cls + '" data-date="' + id + '"' + (ok ? '' : ' disabled') + ' aria-pressed="' + sel + '" aria-label="' + lab + '"><span>' + d + '</span>' + bar + '</button>';
    }
    var g = C.$('[data-grid]', root); g.innerHTML = html;
    if (dir && !C.RM) { g.style.transition = 'none'; g.style.opacity = 0; g.style.transform = 'translateX(' + (dir * 24) + 'px)'; void g.offsetWidth; g.style.transition = ''; g.style.opacity = 1; g.style.transform = 'none'; }
    var stt = C.$('[data-calstate]', root);
    stt.innerHTML = avail ? '' : availErr ? '<p>Volné termíny se teď nepodařilo načíst.</p><button type="button" class="btn btn--ghost btn--sm" data-retry>Zkusit znovu</button>' : '<p class="is-load">Načítám volné termíny…</p>';
    stt.classList.toggle('is-on', !avail);
  }
  function renderSide() {
    var side = C.$('[data-side]', root), html = '', nd = needDay();
    if (calc.noSlot) html += '<h4>Termín domluvíte s Ivanou</h4><p class="side__p">Ozve se vám a domluvíte termín, který vám oběma sedne.</p>';
    else if (!calc.date) html += '<h4 class="side__pick">Vyberte den</h4><p class="side__p">' + (avail ? 'Klepněte v kalendáři na den, kde je volno.' : availErr ? 'Kalendář se nenačetl. Zkuste to znovu, nebo termín domluvte s Ivanou.' : 'Načítám volné termíny…') + '</p>';
    else {
      var s = slotsOf(calc.date) || 'xx';
      var opts = nd ? [['day', s === 'vv']] : [['am', s.charAt(0) === 'v'], ['pm', s.charAt(1) === 'v']];
      html += '<h4 class="side__day">' + esc(dLong(calc.date)) + '</h4><div class="slots">' + opts.map(function (o) {
        var on = calc.part === o[0];
        return '<button type="button" class="slot" data-slot="' + o[0] + '" aria-pressed="' + on + '"' + (o[1] ? '' : ' disabled') + '><b>' + esc(partOf(o[0]).label) + '</b><span>' + (o[1] ? (on ? 'vybráno' : 'volno') : 'obsazeno') + '</span></button>';
      }).join('') + '</div>' + (isSat(calc.date) ? '<p class="side__sat">Sobota: příplatek ' + SAT + ' z celkové ceny.</p>' : '');
    }
    if (nd && !calc.noSlot) html += '<p class="side__p">Úklid zabere zhruba ' + hrs(totalHours()) + ', proto se rezervuje celý den.</p>';
    if (!calc.noSlot) html += '<p class="side__p side__time">Přesný čas začátku domluví Ivana s vámi.</p>';
    html += '<button type="button" class="side__no" data-noslot>' + (calc.noSlot ? 'Vybrat termín v kalendáři' : 'Žádný termín mi nevyhovuje') + '</button>';
    side.innerHTML = html;
  }
  function pickDate(id) {
    var s = slotsOf(id), nd = needDay();
    calc.noSlot = false; calc.date = id;
    calc.part = nd ? 'day' : s === 'vx' ? 'am' : s === 'xv' ? 'pm' : (calc.part === 'am' || calc.part === 'pm') ? calc.part : null;
    renderCal(0); renderSide(); sync();
    /* na telefonu dojede výběr dopoledne a odpoledne nad tlačítka dole, jen když je opravdu schovaný */
    if (C.mobile()) { var sd = C.$('[data-side]', root), r = sd.getBoundingClientRect(), nt = nav.getBoundingClientRect().top; if (r.bottom > nt - 4) W.scrollBy({ top: r.bottom - nt + 12, behavior: C.RM ? 'auto' : 'smooth' }); }
  }

  /* ---------- kontakt ---------- */
  function okName() { return calc.f.name.trim().length >= 2; }
  function okPhone() { return calc.f.phone.replace(/\D/g, '').length >= 9; }
  function okEmail() { var v = calc.f.email.trim(); return !v || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v); }
  function formOk() { return okName() && okPhone() && okEmail(); }
  var MSG = { name: 'Vyplňte prosím jméno.', phone: 'Zadejte prosím telefon, aspoň 9 číslic.', email: 'Tenhle e-mail nevypadá správně.' };
  function checkField(f) {
    var ok = f === 'name' ? okName() : f === 'phone' ? okPhone() : f === 'email' ? okEmail() : true;
    var inp = C.$('[data-f="' + f + '"]', root); if (!inp) return ok;
    var lab = inp.closest('.fld'); lab.classList.toggle('is-bad', !ok); inp.setAttribute('aria-invalid', String(!ok));
    var er = C.$('.fld__err', lab); if (er) er.textContent = ok ? '' : MSG[f];
    return ok;
  }

  /* ---------- lístek ---------- */
  var lastKeys = '';
  function whenText() {
    if (calc.noSlot) return '';
    if (!calc.date) return '';
    return dLabel(calc.date) + (calc.part ? ', ' + partOf(calc.part).label.toLowerCase() : '');
  }
  function sync() {
    var res = compute(), L = [];
    if (calc.type) L.push([calc.type === 'regular' ? 'Běžný úklid' : 'Generální úklid', calc.type === 'regular' && calc.freq ? freqOf(calc.freq).label : '']);
    if (calc.size) L.push([sizeOf(calc.size).label, '', 'is-muted']);
    if (calc.level) L.push(['Znečištění: ' + lvl(calc.level).row.toLowerCase(), '']);
    if (calc.type) L.push([hrs(calc.hours) + ' × ' + kc(res.rate), kc(res.work)]);
    res.adds.forEach(function (a) { L.push(a); });
    if (res.min && calc.type) L.push(['Doplatek do minima ' + kc(PR.minimum), '+ ' + kc(PR.minimum - res.services), 'is-muted']);
    if (calc.photos.length) L.push(['Fotky pro Ivanu: ' + calc.photos.length, '', 'is-muted']);
    if (calc.travel) L.push(['Doprava ' + res.tr.label + (calc.town ? ' (' + calc.town + ')' : ''), trPrice(res.tr)]);
    if (calc.type && res.sat) L.push(['Sobota, příplatek ' + SAT, '+ ' + kc(res.satExtra)]);
    if (whenText()) L.push(['Termín: ' + whenText(), '', 'is-term']);
    else if (calc.noSlot) L.push(['Termín domluvíte s Ivanou', '', 'is-muted']);
    if (!L.length) L.push(['Vyberte druh úklidu', '', 'is-muted']);
    var keys = L.map(function (x) { return x[0]; }).join('|');
    lines.innerHTML = L.map(function (x) { return '<li class="' + (x[2] || '') + '"' + (keys === lastKeys ? ' style="animation:none"' : '') + '><span>' + esc(x[0]) + '</span><span>' + esc(x[1]) + '</span></li>'; }).join('');
    lastKeys = keys;
    odoFrom.textContent = res.from ? 'od' : ''; setOdo(odoN, calc.type ? res.total : PR.minimum); odoSr.textContent = (res.from ? 'od ' : '') + kc(res.total);
    if (cur && cur !== 'done') {
      var list = active(), i = list.indexOf(cur);
      C.$$('.wiz__steps i', root).forEach(function (b, j) { b.classList.toggle('done', j < i || (j === i && stepDone(cur))); });
      next.disabled = !canNext() || sending;
      if (!sending) next.textContent = i === list.length - 1 ? (calc.noSlot ? 'Odeslat poptávku' : 'Rezervovat termín')
        : cur === 'photos' ? (phBusy ? 'Připravuji fotky…' : calc.photos.length ? 'Pokračovat' : 'Pokračovat bez fotek') : 'Pokračovat';
      count.textContent = 'Krok ' + (i + 1) + ' z ' + list.length + (C.mobile() && calc.type ? ' · ' + (res.from ? 'od ' : '') + kc(res.total) : '');
    }
  }
  function setOdo(el, v) {
    var s = C.fmt(v).replace(/ /g, ' ');
    if (el.dataset.len !== String(s.length)) {
      el.innerHTML = s.split('').map(function (ch) { return ch === ' ' ? '<span class="odo__s"></span>' : '<span class="odo__d"><i>' + '0123456789'.split('').map(function (n) { return '<b>' + n + '</b>'; }).join('') + '</i></span>'; }).join('');
      el.dataset.len = String(s.length); void el.offsetWidth;
    }
    var ds = C.$$('.odo__d i', el), k = 0;
    s.split('').forEach(function (ch) { if (ch === ' ') return; var d = ds[k++]; if (d) d.style.transform = 'translateY(' + (-Number(ch)) + 'em)'; });
  }

  /* ---------- zpráva a shrnutí ---------- */
  /* v17: adresa a pásmo, třeba „Mírová 12, Hlučín (3,6 km od hranice Ostravy)“ nebo „… (v Ostravě)“ */
  function placeText(cap1) {
    var t = compute().tr, a = calc.f.address.trim();
    var zone = !calc.manual && calc.km != null && t.id !== 't0' ? String(calc.km).replace('.', ',') + ' km od hranice Ostravy' : t.place;
    return a ? a + ' (' + zone + ')' : cap1 ? cap(zone) : zone;
  }
  function rows() {
    var res = compute(), z = calc.size ? sizeOf(calc.size) : null;
    return [['Úklid', (calc.type === 'regular' ? 'Běžný' : 'Generální') + (calc.type === 'regular' && calc.freq ? ', ' + freqOf(calc.freq).label.toLowerCase() : '')],
      ['Domov', z ? z.label + ', odhad ' + hrs(calc.hours) : hrs(calc.hours)], ['Znečištění', lvl(calc.level).row],
      ['Navíc', res.adds.length ? res.adds.map(function (a) { return a[0]; }).join(', ') : 'nic'],
      ['Místo', placeText(true)], ['Fotky', calc.photos.length ? calc.photos.length + ', odeslané s rezervací' : 'žádné'], ['Termín', whenText() || 'domluvíte s Ivanou'],
      ['Orientační cena', (res.from ? 'od ' : '') + kc(res.total) + (res.sat ? ', včetně sobotního příplatku' : '')]];
  }
  function plain(s) { return s.replace(/ /g, ' '); }
  function message() {
    var res = compute(), l = lvl(calc.level || 'bezna'), f = freqOf(calc.freq || 'weekly'), z = calc.size ? sizeOf(calc.size) : null;
    var adds = PR.addons.filter(function (a) { return calc.addons[a.id].on; }).map(function (a) { return a.label.toLowerCase() + (a.unit === 'hour' ? ' (' + hrs(calc.addons[a.id].hours) + ')' : ''); });
    return plain('Dobrý den, Ivano,\nmám zájem o ' + (calc.type === 'regular' ? 'běžný úklid (' + f.label.toLowerCase() + ')' : 'generální úklid') + '.\n' +
      (z ? 'Domov: ' + z.label + ', odhad ' + hrs(calc.hours) + '.\n' : '') +
      'Znečištění podle mě: ' + l.row.toLowerCase() + '.\n' +
      (adds.length ? 'Navíc: ' + adds.join(', ') + '.\n' : '') +
      'Místo: ' + placeText() + ' (doprava ' + (res.tr.price === null ? 'po domluvě' : res.tr.price === 0 ? 'zdarma' : res.tr.price + ' Kč') + ').\n' +
      (whenText() ? 'Termín: ' + whenText() + '.\n' : 'Termín bych domluvil(a) s vámi.\n') +
      'Orientační cena z webu: ' + (res.from ? 'od ' : '') + kc(res.total) + (res.sat ? ' (včetně sobotního příplatku ' + SAT + ')' : '') + '.');
  }
  /* krátká zpráva k fotkám po odeslání rezervace */
  function photoMsg() {
    return plain('Dobrý den, Ivano, posílám fotky ' + (whenText() ? 'k rezervaci na ' + whenText() : 'k poptávce úklidu') + '.' + (calc.f.name.trim() ? ' ' + calc.f.name.trim() : ''));
  }

  /* ---------- odeslání ---------- */
  function submit() {
    if (sending) return;
    var bad = ['name', 'phone', 'email'].filter(function (f) { return !checkField(f); });
    if (bad.length) { var first = C.$('[data-f="' + bad[0] + '"]', root); if (first) first.focus(); return; }
    if (!calc.noSlot && !slotOn()) { show('when', -1); return; }
    sending = true; next.disabled = true; prev.disabled = true; next.textContent = calc.photos.length ? 'Odesílám i s fotkami…' : 'Odesílám…'; setErr('');
    var res = compute();
    var data = { date: slotOn() ? calc.date : '', part: slotOn() ? calc.part : '', when: whenText(),
      name: calc.f.name.trim(), phone: calc.f.phone.trim(), email: calc.f.email.trim(), address: calc.f.address.trim(), note: calc.f.note.trim(),
      lines: rows().map(function (r) { return plain(r[0] + ': ' + r[1]); }), message: message(), total: plain((res.from ? 'od ' : '') + kc(res.total)),
      web: calc.f.web, t: Date.now() - (calc.t0 || Date.now()),
      km: calc.manual ? null : calc.km, photos: calc.photos.map(function (ph, i) { return { n: 'foto-' + (i + 1) + '.jpg', b: ph.b64 }; }) };
    B.book(data).then(function (j) {
      sending = false; prev.disabled = false;
      if (j && j.ok) { finish(); return; }
      var er = j && j.error;
      if (er === 'taken' || er === 'closed') { calc.date = null; calc.part = null; sync(); show('when', -1); loadAvail(true); C.toast('Tento termín si mezitím někdo rezervoval. Vyberte prosím jiný.'); return; }
      fail(er);
    }).catch(function () { sending = false; prev.disabled = false; fail('network'); });
  }
  function setErr(html) { var el = C.$('[data-err]', root); el.innerHTML = html; el.hidden = !html; }
  function fail(er) {
    sync();
    var wa = 'https://wa.me/' + CT.whatsapp + '?text=' + encodeURIComponent(message()), ml = 'mailto:' + CT.email + '?subject=' + encodeURIComponent('Rezervace úklidu') + '&body=' + encodeURIComponent(message());
    setErr(er === 'limit' ? '<p>Z tohoto čísla už přišlo několik rezervací za sebou. Ozvěte se prosím Ivaně přímo na <a href="' + C.tel(CT.phone) + '">' + esc(CT.phone) + '</a>.</p>'
      : er === 'invalid' ? '<p>Zkontrolujte prosím jméno a telefon.</p>'
      : '<p>Rezervaci se nepodařilo odeslat. Zkuste to prosím znovu, nebo pošlete poptávku přes <a href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a> či <a href="' + ml + '">e-mail</a>.</p>');
  }
  function finish() {
    var res = compute(), booked = slotOn();
    done(booked); show('done', 1);
    C.$('[data-no]', root).textContent = (booked ? 'Rezervace ' : 'Poptávka ') + new Date().toLocaleDateString('cs-CZ');
    C.$('[data-ready]', root).textContent = booked ? 'Termín je rezervovaný' : 'Poptávka je odeslaná';
    C.$('.odo2', root).innerHTML = (res.from ? '<small>od</small>' : '') + '<span class="odo__n" data-big></span><small>Kč</small>';
    C.$('[data-keys]', root).innerHTML = [[calc.type === 'regular' ? 'Běžný úklid' : 'Generální úklid', hrs(calc.hours)], ['Termín', whenText() || 'domluvíte s Ivanou'], ['Místo', placeText(true)]]
      .map(function (k) { return '<li><span>' + esc(k[0]) + '</span><span>' + esc(k[1]) + '</span></li>'; }).join('');
    clearTimeout(backT); ticket.classList.add('is-back', 'is-flip');
    stampText(booked ? 'PURE HOME · OSTRAVA · TERMÍN REZERVOVÁN · ' : 'PURE HOME · OSTRAVA · POPTÁVKA ODESLÁNA · ');   /* až když je zadní strana vidět, jinak nejde změřit */
    setTimeout(function () { setOdo(C.$('[data-big]', root), res.total); ticket.classList.add('is-stamped'); }, C.RM ? 0 : 850);
    scrollToWiz();
  }
  /* text razítka se natáhne přesně po obvodu kruhu */
  function stampText(t) {
    var tx = C.$('[data-stamp]', root), tp = tx && tx.firstChild; if (!tp) return;
    tp.textContent = t; tx.setAttribute('letter-spacing', '0');
    try { var len = tx.getComputedTextLength(), ls = (2 * Math.PI * 72 - len) / t.length; tx.setAttribute('letter-spacing', Math.max(0, ls).toFixed(2)); } catch (e) { tx.setAttribute('letter-spacing', '3.2'); }
  }
  function done(booked) {
    var phone = calc.f.phone.trim(), n = calc.photos.length;
    doneEl.innerHTML = '<div class="done"><svg class="done__check" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M20 33l8 8 17-18" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
      '<h3 class="ws__title">' + (booked ? 'Termín je rezervovaný.' : 'Poptávka je odeslaná.') + '</h3>' +
      '<p class="ws__hint">' + (booked ? 'Rezervace čeká na potvrzení. ' : '') + 'Ivana se vám ozve' + (phone ? ' na ' + esc(phone) : '') + ' a potvrdí ' + (booked ? 'cenu i přesný čas začátku.' : 'termín i cenu.') + '</p>' +
      '<dl class="done__sum">' + rows().map(function (r, i) { return '<div style="--k:' + i + '"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      payHTML('Platíte až po úklidu') +
      '<p class="done__tip">' + (n ? 'Fotky dostala Ivana spolu s rezervací. ' : '') + 'Další fotky nebo video můžete poslat přes <a href="https://wa.me/' + CT.whatsapp + '?text=' + encodeURIComponent(photoMsg()) + '" target="_blank" rel="noopener">WhatsApp</a>.</p>' +
      '<p class="done__legal">Potřebujete něco změnit? Zavolejte nebo napište Ivaně na <a href="' + C.tel(CT.phone) + '">' + esc(CT.phone) + '</a>. <a href="podminky.html">Obchodní podmínky</a> · <a href="osobni-udaje.html">Osobní údaje</a></p>' +
      (B.demo ? '<p class="done__demo">Ukázka: nic se neodeslalo, termín se jen označil jako obsazený v tomto prohlížeči. Po napojení na Ivanin Kalendář Google se rezervace zapíše přímo k ní a přijde jí e-mail' + (n ? ' i s fotkami' : '') + '. <button type="button" data-again>Zkusit znovu</button></p>' : '') + '</div>';
  }

  /* ---------- fotky (v17): zmenšení v prohlížeči (delší strana 1600 px, JPEG), náhledy, odeslání s rezervací.
     Přepočet přes plátno zahodí i údaje z fotky (třeba polohu GPS). ---------- */
  var phGrid = C.$('[data-photos]', root), phAdd = C.$('.ph__add', root), phCount = C.$('[data-pcount]', root), phBusy = 0, phQueue = Promise.resolve();
  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 1600 / Math.max(w, h));
          var cv = D.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
          var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          cv.toBlob(function (bl) {
            if (!bl) { rej(new Error('blob')); return; }
            var fr = new FileReader();
            fr.onload = function () { res({ blob: bl, b64: String(fr.result).split(',')[1] || '' }); };
            fr.onerror = function () { rej(new Error('read')); };
            fr.readAsDataURL(bl);
          }, 'image/jpeg', .72);
        } catch (er) { URL.revokeObjectURL(url); rej(er); }
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode')); };
      im.src = url;
    });
  }
  function renderPhotos() {
    C.$$('.ph__it', phGrid).forEach(function (f) { f.parentNode.removeChild(f); });
    var busy = ''; for (var i = 0; i < phBusy; i++) busy += '<figure class="ph__it is-busy" aria-hidden="true"><i></i></figure>';
    phGrid.insertAdjacentHTML('afterbegin', calc.photos.map(function (p, i) { return '<figure class="ph__it"><img src="' + p.url + '" alt="Fotka ' + (i + 1) + '"><button type="button" data-rmphoto="' + i + '" aria-label="Odebrat fotku ' + (i + 1) + '"><i aria-hidden="true"></i></button></figure>'; }).join('') + busy);
    phAdd.hidden = calc.photos.length + phBusy >= MAXPH;
    phCount.textContent = phBusy ? 'Připravuji fotky…' : calc.photos.length ? calc.photos.length + ' z ' + MAXPH + ' fotek, odešlou se s rezervací' : '';
  }
  root.addEventListener('change', function (e) {
    if (!e.target.matches('[data-file]')) return;
    var files = Array.prototype.slice.call(e.target.files || []).filter(function (f) { return /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name); });
    e.target.value = '';
    var room = MAXPH - calc.photos.length - phBusy;
    if (files.length > room) C.toast('Přidat jde nejvýš ' + MAXPH + ' fotek.');
    files.slice(0, Math.max(0, room)).forEach(function (f) {
      phBusy++;
      phQueue = phQueue.then(function () { return shrink(f); }).then(function (r) { calc.photos.push({ url: URL.createObjectURL(r.blob), b64: r.b64 }); },
        function () { C.toast('Fotku se nepodařilo načíst. Zkuste jinou, nebo ji pošlete Ivaně přes WhatsApp.'); })
        .then(function () { phBusy--; renderPhotos(); sync(); });
    });
    renderPhotos(); sync();
  });

  /* ---------- znovu od začátku (ukázka) ---------- */
  function resetAll() {
    calc.photos.forEach(function (p) { URL.revokeObjectURL(p.url); });
    calc = fresh(); lastKeys = ''; month = 0; sugs = []; closeList(); setState('');
    var tgs = C.$('.toggles', root), mb = C.$('[data-more]', root); tgs.classList.remove('is-all'); if (mb) { mb.hidden = false; mb.setAttribute('aria-expanded', 'false'); }
    C.$$('[aria-pressed="true"]', root).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    C.$$('input, textarea', root).forEach(function (i) { if (i.type !== 'file') i.value = ''; });
    C.$$('.fld.is-bad', root).forEach(function (l) { l.classList.remove('is-bad'); });
    C.$$('.tg__hrs output', root).forEach(function (o) { o.textContent = hrs(1); });
    C.$('[data-est]', root).textContent = 'Vyberte velikost a čas odhadneme.';
    ticket.classList.remove('is-flip', 'is-stamped');
    clearTimeout(backT); backT = setTimeout(function () { if (!ticket.classList.contains('is-flip')) ticket.classList.remove('is-back'); }, C.RM ? 0 : 1150);
    setErr(''); setHours(PR.hourly.start, true); sizeHints(); levelSync(); renderPhotos(); C.$('[data-zones]', root).hidden = true; C.$('[data-manual]', root).hidden = false; placeSync();
    show('type', -1); loadAvail(true); scrollToWiz();
  }

  setHours(PR.hourly.start, true);
  sizeHints(); levelSync();
  renderCal(0); renderSide();
  show('type', 1);
  sync();
  /* obsazenost se načte s předstihem, než zákazník dojde ke kalendáři */
  if ('IntersectionObserver' in W) {
    var pre = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { pre.disconnect(); if (!avail) loadAvail(); } }, { rootMargin: '100% 0px 100% 0px' });
    pre.observe(host);
  } else loadAvail();
})(window, document);
