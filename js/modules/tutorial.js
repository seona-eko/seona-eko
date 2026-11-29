/**
 * Tour für das Team (nicht für Gäste): geht in jede Seite hinein und zeigt dort die einzelnen Knöpfe.
 * Ein „Lichtkegel" (dunkler Rahmen mit Loch) liegt über dem gezeigten Element, die Karte mit dem Text sitzt
 * oben oder unten — je nachdem, wo das Element ist. Einmal nach der ersten Anmeldung, jederzeit überspringbar,
 * erneut über Više → Tour. Texte: tour_<key>_t / tour_<key>_x in i18n.js.
 */
var Tutorial = (function () {
  var esc = UI.esc, t = I18n.t;
  // [Seite, Element (leer = ohne Markierung), Text-Schlüssel]
  // Kurz halten: eine Karte je Hauptsache (früher 31 Schritte, zu lang für eine kurze Einführung)
  var STEPS = [
    ['#/home', '', 'start'],
    ['#/home', '.home-cta', 'homeNew'],
    ['#/karta', '#bottomnav [data-nav="karta"]', 'karta'],
    ['#/karta', '#fab-layers', 'kartaEbenen'],
    ['#/karta', '#fab-locate', 'kartaGps'],
    ['#/karta', '#fab-measure', 'kartaMessen'],
    ['#/karta', '#fab-add', 'kartaAdd'],
    ['#/odstrjel?tab=popis', '#bottomnav [data-nav="odstrjel"]', 'strecke'],
    ['#/odstrjel?tab=popis', '#view .list .row', 'storno'],
    ['#/hladnjaca', '.section-tabs a[aria-current="page"]', 'cold'],
    ['#/lovovi', '#bottomnav [data-nav="lovovi"]', 'jagden'],
    ['#/gosti', '#new-gost', 'gast'],
    ['#/home', '', 'ende']
  ];
  // Bereich über dem Text (welche Seite gerade gezeigt wird)
  var BEREICH = { home: 'navHome', karta: 'navKarta', odstrjel: 'navOdstrjel', hladnjaca: 'tileCold', lovovi: 'navLovovi', gosti: 'tabGuests', vise: 'navVise' };

  var el = null, hole = null, i = 0, dir = 1, target = null, token = 0;

  function vars() {
    return { neu: t('newOdstrjel'), storno: t('storno'), raus: t('next_out'), gast: t('newGuest') };
  }

  function bereich(route) {
    if (/^#\/odstrjel\/novi/.test(route)) return t('newOdstrjel');
    var name = route.replace(/^#\//, '').split(/[/?]/)[0];
    return t(BEREICH[name] || 'navHome');
  }

  /** Element suchen; die Seite rendert evtl. noch (Karte lädt asynchron) → kurz warten. */
  function find(sel) {
    return new Promise(function (resolve) {
      if (!sel) return resolve(null);
      var n = 0;
      (function look() {
        var x = document.querySelector(sel);
        if (x && x.isConnected && x.getBoundingClientRect().width) return resolve(x);
        if (++n > 8) return resolve(null);
        setTimeout(look, 60);
      })();
    });
  }

  function place() {
    if (!el) return;
    var card = el.querySelector('.tut-card');
    if (!target) {
      hole.style.display = 'none';
      el.classList.add('dim');
      card.className = 'tut-card mid';
      return;
    }
    el.classList.remove('dim');
    var r = target.getBoundingClientRect(), pad = 6;
    hole.style.display = 'block';
    hole.style.transform = 'translate3d(' + Math.round(r.left - pad) + 'px,' + Math.round(r.top - pad) + 'px,0)';
    hole.style.width = Math.round(r.width + 2 * pad) + 'px'; hole.style.height = Math.round(r.height + 2 * pad) + 'px';
    card.className = 'tut-card ' + (r.top + r.height / 2 > window.innerHeight / 2 ? 'top' : 'bottom');
  }

  async function show() {
    var my = ++token;
    var s = STEPS[i], last = i === STEPS.length - 1;
    if (location.hash !== s[0]) {
      await new Promise(function (r) {
        var fertig = function () { window.removeEventListener('hashchange', fertig); clearTimeout(nt); requestAnimationFrame(function () { r(); }); };
        var nt = setTimeout(fertig, 400);
        window.addEventListener('hashchange', fertig);
        App.go(s[0]);
      });
    }
    var x = await find(s[1]);
    if (my !== token || !el) return;
    if (s[1] && !x) { // Element gibt es gerade nicht (z. B. noch keine Einträge) → Schritt auslassen
      i += dir;
      if (i < 0) i = 0;
      if (i >= STEPS.length) return close();
      return show();
    }
    target = x;
    if (target && !target.closest('#bottomnav') && target.id !== 'sync-pill') {
      try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
    var v = vars();
    var card = el.querySelector('.tut-card');
    card.innerHTML =
      '<div class="tut-top"><span class="tut-count">' + esc(bereich(s[0])) + ' · ' + (i + 1) + '/' + STEPS.length + '</span>' +
      (last ? '' : '<button type="button" class="tut-skip" data-skip>' + esc(t('tutSkip')) + '</button>') + '</div>' +
      '<h2 id="tut-title">' + esc(t('tour_' + s[2] + '_t', v)) + '</h2>' +
      '<p>' + esc(t('tour_' + s[2] + '_x', v)) + '</p>' +
      '<div class="tut-bar"><i style="width:' + Math.round((i + 1) / STEPS.length * 100) + '%"></i></div>' +
      '<div class="btn-row">' + (i ? '<button type="button" class="btn" data-back>' + esc(t('back')) + '</button>' : '') +
      '<button type="button" class="btn primary" data-next>' + esc(last ? t('btnDone') : t('tutNext')) + '</button></div>';
    var skip = card.querySelector('[data-skip]'); if (skip) skip.onclick = close;
    var back = card.querySelector('[data-back]'); if (back) back.onclick = function () { dir = -1; i--; show(); };
    card.querySelector('[data-next]').onclick = function () { if (last) close(); else { dir = 1; i++; show(); } };
    place();
    setTimeout(place, 80); // nach dem Scrollen
    try { card.querySelector('[data-next]').focus({ preventScroll: true }); } catch (e) {}
  }

  var rafId = 0;
  function onResize() { if (rafId) return; rafId = requestAnimationFrame(function () { rafId = 0; place(); }); }

  // Hintergrund sperren (auch am iPhone, wo „overflow:hidden“ allein das Scrollen nicht stoppt)
  function sperre(e) { e.preventDefault(); }
  function nurTour(e) {
    if (!el) return;
    if (e.type === 'keydown') { if (!el.contains(e.target) && !/^(Tab|Enter| |Escape)$/.test(e.key)) e.preventDefault(); return; }
    if (!el.querySelector('.tut-card').contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }

  function open() {
    if (el) return;
    i = 0; dir = 1; target = null;
    UI.closeSheet(true);
    el = document.createElement('div');
    el.className = 'tut-scrim';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'tut-title');
    el.innerHTML = '<div class="tut-hole"></div><div class="tut-card"></div>';
    hole = el.querySelector('.tut-hole');
    // Hintergrund sperren: kein Scrollen, Zoomen oder Wischen hinter der Tour
    document.addEventListener('wheel', sperre, { passive: false, capture: true });
    document.addEventListener('touchmove', sperre, { passive: false, capture: true });
    ['click', 'pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, nurTour, true); });
    document.body.appendChild(el);
    document.body.classList.add('tut-open');
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, { passive: true });
    show();
  }

  async function close() {
    token++;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onResize);
    document.removeEventListener('wheel', sperre, { passive: false, capture: true });
    document.removeEventListener('touchmove', sperre, { passive: false, capture: true });
    ['click', 'pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, nurTour, true); });
    document.body.classList.remove('tut-open');
    if (el) { el.remove(); el = null; hole = null; }
    target = null;
    App.go('#/home');
    await DB.set('tourDone', Date.now());
  }

  /** Einmal automatisch zeigen: nur Team, nur wenn noch nicht gesehen und gerade keine Einrichtung offen ist. */
  async function maybeShow() {
    if (!App.isUprava() || el) return;
    if (await DB.get('tourDone')) return;
    if (document.getElementById('setup').classList.contains('show')) return;
    if (document.querySelector('.overlay.install')) return; // erst nach dem Installationshinweis
    App.go('#/home');
    open();
  }

  return { open: open, maybeShow: maybeShow, steps: function () { return STEPS.map(function (s) { return s[2]; }); } };
})();
