/* PURE HOME v16 · schválení recenze (stránka pro Ivanu, otevírá se z e-mailu „Nová recenze“)
   Odkaz z e-mailu: /recenze-schvalit?id=R…&k=podpis. Stránka si recenzi načte ze skriptu v Ivanině Google účtu
   bez přihlášení ke Googlu, takže funguje i v prohlížeči, kde je přihlášených víc Google účtů
   (stránka přímo na script.google.com tam padá s „soubor momentálně nelze otevřít“).
   Tlačítka: Zveřejnit na webu, Stáhnout z webu, Smazat recenzi, Uložit odpověď. Bez platného podpisu skript nic neudělá. */
(function (W, D) {
  'use strict';
  var P = W.PH, EP = P && P.booking && P.booking.endpoint, box = D.querySelector('[data-mod]');
  if (!box) return;
  var q = new URLSearchParams(W.location.search), id = q.get('id') || '', k = q.get('k') || '';
  var rev = null, busy = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function stars(n) { n = Math.max(0, Math.min(5, n | 0)); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
  function msg(html) { box.innerHTML = '<p class="mod__msg">' + html + '</p>'; }
  var ERR = {
    link: 'Odkaz nefunguje. Otevři ho prosím znovu z e-mailu „Nová recenze“, celý a beze změny.',
    gone: 'Tahle recenze už v tabulce není, nejspíš byla smazaná.',
    net: 'Nepodařilo se spojit s Google tabulkou. Zkontroluj připojení a zkus to prosím znovu.'
  };

  if (!EP) { msg('Ukázka: schvalování recenzí funguje jen na ostrém webu purehomeostrava.cz.'); return; }
  if (!/^R[0-9a-z]+$/.test(id) || !k) { msg(ERR.link); return; }

  /* volání skriptu bez přihlášení ke Googlu (fetch bez cookies) */
  function call(url, opt) {
    var ctl = W.AbortController ? new AbortController() : null, t = W.setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    if (ctl) opt.signal = ctl.signal;
    opt.credentials = 'omit';
    return fetch(url, opt).then(function (r) { W.clearTimeout(t); if (!r.ok) throw new Error('http'); return r.json(); });
  }
  function load() {
    call(EP + (EP.indexOf('?') < 0 ? '?' : '&') + 'action=recenze-detail&id=' + encodeURIComponent(id) + '&k=' + encodeURIComponent(k) + '&_=' + Date.now(), { method: 'GET' })
      .then(function (j) { if (j && j.ok) { rev = j; render(); } else msg(ERR[j && j.error] || ERR.net); })
      .catch(function () { msg(ERR.net + ' <button type="button" class="link" data-again>Načíst znovu</button>'); });
  }
  function render(note) {
    var r = rev;
    box.innerHTML =
      '<article class="mod__rev"><p class="mod__stars" aria-label="Hodnocení ' + r.r + ' z 5">' + stars(r.r) + '<span>' + r.r + ' z 5</span></p>' +
      '<blockquote class="mod__text">„' + esc(r.t) + '“</blockquote>' +
      '<p class="mod__who"><b>' + esc(r.n) + '</b>' + (r.p ? ', ' + esc(r.p) : '') + (r.d ? ' · přijato ' + esc(r.d) : '') + '</p>' +
      '<p class="mod__contact">Kontakt pro ověření: <b>' + esc(r.c || 'neuvedený') + '</b><small>Na webu se nezobrazí.</small></p></article>' +
      '<p class="mod__state">' + (r.pub ? 'Recenze je na webu.' : 'Recenze zatím na webu není.') + '</p>' +
      '<div class="mod__act">' + (r.pub ? '<button type="button" class="btn btn--ghost" data-co="skryt">Stáhnout z webu</button>' : '<button type="button" class="btn" data-co="zverejnit">Zveřejnit na webu</button>') +
      '<button type="button" class="btn btn--ghost mod__del" data-co="smazat">Smazat recenzi</button></div>' +
      '<p class="mod__note" role="status">' + (note ? esc(note) : '') + '</p>' +
      '<div class="mod__reply"><label class="fld"><span>Odpověď pod recenzí <em>(nepovinné)</em></span><textarea rows="4" maxlength="1000" data-reply>' + esc(r.a) + '</textarea></label>' +
      '<div><button type="button" class="btn btn--ghost" data-co="odpoved">Uložit odpověď</button></div></div>' +
      '<p class="mod__hint">Zveřejni ji, jen když jsi u tohoto zákazníka opravdu uklízela. Zveřejňuj kladné i kritické recenze a text neupravuj, tak to stojí na webu u recenzí.</p>' +
      '<p class="mod__links"><a href="./#recenze">Zobrazit recenze na webu</a></p>';
  }
  function act(co, btn) {
    if (busy) return;
    if (co === 'smazat' && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Opravdu smazat? Klepni znovu'; return; }
    busy = true;
    var note = box.querySelector('.mod__note'), text = co === 'odpoved' ? (box.querySelector('[data-reply]') || {}).value || '' : '';
    box.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    if (note) note.textContent = 'Ukládám…';
    call(EP, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'moderate', id: id, k: k, co: co, text: text }) })
      .then(function (j) {
        busy = false;
        if (!j || !j.ok) { if (j && (j.error === 'gone' || j.error === 'link')) { msg(ERR[j.error]); return; } throw new Error('server'); }
        if (co === 'smazat') { msg('Hotovo, recenze je smazaná. Na webu ani v tabulce už není.'); return; }
        if (co === 'zverejnit') rev.pub = true;
        if (co === 'skryt') rev.pub = false;
        if (co === 'odpoved') rev.a = text.trim();
        render(j.msg || 'Hotovo.');
      })
      .catch(function () {
        busy = false;
        box.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        if (note) note.textContent = ERR.net;
      });
  }
  box.addEventListener('click', function (e) {
    if (e.target.closest('[data-again]')) { msg('Načítám recenzi…'); load(); return; }
    var b = e.target.closest('button[data-co]');
    if (b) act(b.getAttribute('data-co'), b);
  });
  load();
})(window, document);
