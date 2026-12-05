/** Kleine Oberflächen-Helfer: Escaping, Datumsformat, Toast, Bottom-Sheet, Bestätigung, Foto. */
var UI = (function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function locale() { return { hr: 'hr-HR', en: 'en-GB', de: 'de-DE' }[I18n.lang()] || 'hr-HR'; }

  // input.valueAsDate = new Date() setzt das Datum nach UTC, nicht nach der lokalen Zeitzone —
  // nachts kann dadurch der falsche Tag erscheinen. Deshalb lokal zusammensetzen.
  function todayISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function nowLocalISO() {
    var d = new Date();
    return todayISO(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function parseISO(iso) { return iso ? new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso) : null; }
  /** Datum; ohne eigene Optionen: im laufenden Jahr ohne Jahreszahl („8.10.“), sonst mit („8.10.2025“). */
  function fmtDate(iso, opts) {
    var d = parseISO(iso);
    if (!d || isNaN(d)) return '';
    if (!opts) opts = d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'numeric', year: 'numeric' };
    return d.toLocaleDateString(locale(), opts);
  }
  /** Zeitraum kurz: „11.–14.10.“, „30.9.–2.10.“; über den Jahreswechsel mit Jahreszahlen. */
  function fmtRange(a, b) {
    var da = parseISO(a), db = parseISO(b);
    if (!da || isNaN(da)) return b ? fmtDate(b) : '';
    if (!db || isNaN(db)) return fmtDate(a);
    if (da.getFullYear() !== db.getFullYear() || da.getFullYear() !== new Date().getFullYear()) return fmtDate(a) + ' – ' + fmtDate(b);
    if (da.getMonth() === db.getMonth()) return (da.getDate() === db.getDate() ? '' : da.getDate() + '.–') + fmtDate(b);
    return fmtDate(a) + '–' + fmtDate(b);
  }
  function fmtDay(iso) { return fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'numeric' }); }
  function fmtLong(d) { return (d || new Date()).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }); }
  function fmtTime(d) { return d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '—'; }
  /** Zeitstempel: „heute 18:19“, „gestern 7:05“, sonst „8.10. 18:19“. */
  function fmtStamp(ms) {
    if (!ms) return '—';
    var d = new Date(ms), tage = daysSince(todayISO(d));
    var tag = tage === 0 ? I18n.t('today').toLowerCase() : tage === 1 ? I18n.t('yesterday').toLowerCase() : fmtDate(todayISO(d));
    return tag + ' ' + fmtTime(d);
  }
  /** Ganze Kalendertage zwischen dem Datum (YYYY-MM-DD…) und heute (lokal); heute = 0. */
  function daysSince(iso) {
    if (!iso) return null;
    var p = String(iso).slice(0, 10).split('-');
    if (p.length < 3) return null;
    var d0 = new Date(+p[0], +p[1] - 1, +p[2]), n = new Date();
    var t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    return Math.round((t0 - d0) / 864e5);
  }

  /** Im echten Vollbild (Karte am Mac) zeigt der Browser nur das Vollbild-Element — Blätter und Hinweise müssen dort hinein. */
  function wurzel() { return document.fullscreenElement || document.webkitFullscreenElement || document.body; }

  /* ---------- Toast ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg, opts) {
    opts = opts || {};
    if (toastEl) toastEl.remove();
    toastEl = document.createElement('div');
    toastEl.className = 'toast' + (opts.kind ? ' ' + opts.kind : '');
    toastEl.setAttribute('role', 'status');
    toastEl.innerHTML = '<span style="flex:1">' + esc(msg) + '</span>' + (opts.action ? '<button type="button" class="btn small">' + esc(opts.action) + '</button>' : '');
    wurzel().appendChild(toastEl);
    if (opts.action) toastEl.querySelector('button').onclick = function () { opts.onAction && opts.onAction(); hideToast(); };
    clearTimeout(toastTimer);
    if (!opts.sticky) toastTimer = setTimeout(hideToast, opts.timeout || 3500);
    wischbar(toastEl, opts);
  }
  /** Hinweis zur Seite oder nach unten wegwischen; folgt dem Finger, schnappt zurück, wenn es zu wenig war. */
  function wischbar(el, opts) {
    var x0 = null, y0 = null, dx = 0, dy = 0;
    el.addEventListener('touchstart', function (e) {
      if (e.target.closest('button')) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = dy = 0;
      clearTimeout(toastTimer); el.style.transition = 'none'; el.style.animation = 'none';
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (x0 == null) return;
      dx = e.touches[0].clientX - x0; dy = Math.max(0, e.touches[0].clientY - y0);
      var weg = Math.abs(dx) > dy ? 'translateX(' + dx + 'px)' : 'translateY(' + dy + 'px)';
      el.style.transform = weg; el.style.opacity = String(Math.max(.2, 1 - Math.max(Math.abs(dx), dy) / 220));
    }, { passive: true });
    el.addEventListener('touchend', function () {
      if (x0 == null) return;
      x0 = null;
      el.style.transition = 'transform .28s cubic-bezier(.22,1,.36,1), opacity .28s ease';
      if (Math.abs(dx) > 60 || dy > 40) {
        el.style.transform = Math.abs(dx) > dy ? 'translateX(' + (dx > 0 ? 120 : -120) + '%)' : 'translateY(140%)';
        el.style.opacity = '0';
        setTimeout(function () { if (toastEl === el) hideToast(); else el.remove(); }, 280);
        return;
      }
      el.style.transform = ''; el.style.opacity = '';
      if (!opts.sticky) toastTimer = setTimeout(hideToast, 2500);
    });
  }
  function hideToast() {
    if (!toastEl) return;
    var el = toastEl; toastEl = null;
    el.style.transition = 'opacity .25s ease, transform .25s ease';
    el.style.opacity = '0'; el.style.transform = el.style.transform || 'translateY(10px)';
    setTimeout(function () { el.remove(); }, 260);
  }

  /* ---------- Wischen zum Löschen (wie iOS) ----------
   * Zeile nach links: dahinter Rot mit Mülleimer. Kurz wischen und loslassen → Zeile bleibt offen stehen;
   * Mülleimer antippen oder weit durchwischen → onDelete. Tippen auf die offene Zeile schließt sie wieder.
   * li muss die Zeile (.row) enthalten; ICONS.trash als Symbol. */
  var wlOffen = null;
  function wlSchliessen(ausser) {
    if (wlOffen && wlOffen !== ausser) { wlOffen._wlSetze(0, true); wlOffen = null; }
  }
  function wischLoeschen(li, opts) {
    var row = li.querySelector('.row');
    if (!row || li._wl) return;
    li._wl = true;
    li.classList.add('wl');
    li.setAttribute('data-noswipe', '');
    var del = document.createElement('button');
    del.type = 'button'; del.className = 'wl-del';
    del.setAttribute('aria-label', opts.label || '');
    del.innerHTML = ICONS.trash;
    li.insertBefore(del, row);
    var OFFEN = 84, pos = 0, x0 = null, y0 = 0, start = 0, quer = null, bewegt = false;
    function setze(x, weich) {
      pos = x;
      row.style.transition = weich ? 'transform .32s cubic-bezier(.22,1,.36,1)' : 'none';
      row.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : '';
      del.style.width = Math.max(OFFEN, -x) + 'px';
      li.classList.toggle('wl-weit', -x > li.offsetWidth * 0.55);
    }
    li._wlSetze = setze;
    function loeschen() {
      wlOffen = null;
      var h = li.offsetHeight;
      row.style.transition = 'transform .25s ease'; row.style.transform = 'translate3d(' + (-li.offsetWidth) + 'px,0,0)';
      del.style.width = li.offsetWidth + 'px';
      li.style.height = h + 'px';
      setTimeout(function () { li.style.transition = 'height .25s ease, opacity .25s ease'; li.style.height = '0px'; li.style.opacity = '0'; }, 180);
      setTimeout(function () { opts.onDelete(); }, 430);
      if (haptic) haptic(12);
    }
    del.onclick = function (e) { e.stopPropagation(); loeschen(); };
    row.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      wlSchliessen(li);
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; start = pos; quer = null; bewegt = false;
    }, { passive: true });
    row.addEventListener('touchmove', function (e) {
      if (x0 == null) return;
      var dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (quer == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) quer = Math.abs(dx) > Math.abs(dy);
      if (!quer) return;
      bewegt = true;
      setze(Math.min(0, Math.max(-li.offsetWidth, start + dx)), false);
    }, { passive: true });
    row.addEventListener('touchend', function () {
      if (x0 == null) return;
      x0 = null;
      if (!quer) return;
      if (-pos > li.offsetWidth * 0.55) { loeschen(); return; }
      if (-pos > OFFEN / 2) { setze(-OFFEN, true); wlOffen = li; } else { setze(0, true); if (wlOffen === li) wlOffen = null; }
    });
    // Tipp auf eine offene Zeile schließt sie nur (öffnet nicht den Eintrag); nach einem Wisch kein Klick
    row.addEventListener('click', function (e) {
      if (bewegt || pos !== 0) { e.preventDefault(); e.stopImmediatePropagation(); bewegt = false; if (pos !== 0) { setze(0, true); wlOffen = null; } }
    }, true);
  }

  /* ---------- Bottom-Sheet ---------- */
  var current = null;
  function openSheet(html, onMount, opts) {
    closeSheet(true);
    var scrim = document.createElement('div');
    scrim.className = 'sheet-scrim';
    var sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML = '<div class="grip-zone"><div class="grip"></div>' +
      '<button type="button" class="sheet-x" aria-label="' + esc(I18n.t('close')) + '">' + ICONS.close + '</button></div>' + html;
    var w = wurzel();
    w.appendChild(scrim);
    w.appendChild(sheet);
    requestAnimationFrame(function () { scrim.classList.add('show'); sheet.classList.add('show'); });
    var api = { el: sheet, close: function () { closeSheet(); } };
    current = { scrim: scrim, sheet: sheet, onClose: opts && opts.onClose };
    scrim.addEventListener('click', function () { closeSheet(); });
    sheet.querySelector('.sheet-x').addEventListener('click', function () { closeSheet(); });
    swipeToClose(sheet);
    if (onMount) onMount(sheet, api);
    var focusable = sheet.querySelector('input,select,textarea,button');
    if (focusable && !(opts && opts.noFocus)) setTimeout(function () { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 60);
    return api;
  }
  var closedListeners = [];
  function closeSheet(immediate) {
    if (!current) return;
    var c = current; current = null;
    if (c.onClose) try { c.onClose(); } catch (e) {}
    closedListeners.forEach(function (fn) { try { fn(); } catch (e) {} });
    if (immediate) { c.scrim.remove(); c.sheet.remove(); return; }
    c.sheet.style.transform = '';
    c.scrim.classList.remove('show'); c.sheet.classList.remove('show');
    setTimeout(function () { c.scrim.remove(); c.sheet.remove(); }, 230);
  }

  /**
   * Nach unten wegwischen: am Griff/Kopf immer; im Inhalt nur, wenn er ganz oben steht (sonst wird gescrollt).
   * Das Sheet folgt dem Finger; ab 80 px oder schnellem Wisch zu, sonst federt es zurück.
   */
  function swipeToClose(sheet) {
    var startY = 0, startT = 0, dy = 0, active = false, fromTop = false;
    sheet.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var t = e.target;
      if (t.closest && t.closest('input,textarea,select,.chips,.leaflet-container')) { active = false; return; }
      fromTop = !!(t.closest && t.closest('.grip-zone'));
      startY = e.touches[0].clientY; startT = Date.now(); dy = 0;
      active = fromTop || sheet.scrollTop <= 0;
    }, { passive: true });
    sheet.addEventListener('touchmove', function (e) {
      if (!active) return;
      dy = e.touches[0].clientY - startY;
      if (dy <= 0) { if (!fromTop) active = false; sheet.style.transform = ''; return; }
      if (!fromTop && sheet.scrollTop > 0) { active = false; return; }
      e.preventDefault();
      sheet.style.transition = 'none';
      sheet.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    function end() {
      if (!active) return;
      active = false;
      sheet.style.transition = '';
      var fast = dy > 30 && dy / Math.max(1, Date.now() - startT) > 0.5;
      if (dy > 80 || fast) closeSheet();
      else sheet.style.transform = '';
    }
    sheet.addEventListener('touchend', end);
    sheet.addEventListener('touchcancel', end);
  }

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /** Bestätigung im Sheet — confirm() gibt es in manchen Ansichten nicht. */
  function confirmSheet(title, text, okLabel, danger) {
    return new Promise(function (resolve) {
      var done = false;
      openSheet('<h2>' + esc(title) + '</h2><p class="sheet-sub">' + esc(text) + '</p>' +
        '<div class="btn-row"><button type="button" class="btn" data-no>' + esc(I18n.t('cancel')) + '</button>' +
        '<button type="button" class="btn ' + (danger ? 'danger' : 'primary') + '" data-yes>' + esc(okLabel) + '</button></div>',
        function (el, api) {
          el.querySelector('[data-no]').onclick = function () { done = true; resolve(false); api.close(); };
          el.querySelector('[data-yes]').onclick = function () { done = true; resolve(true); api.close(); };
        }, { onClose: function () { if (!done) resolve(false); } });
    });
  }

  /** Foto verkleinern/komprimieren: spart Speicher in der Outbox und Upload bei schwachem Netz. */
  function readPhoto(file, maxDim) {
    return new Promise(function (resolve, reject) {
      if (!file) return resolve('');
      var reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function (e) {
        var img = new Image();
        img.onerror = reject;
        img.onload = function () {
          var m = maxDim || 1280;
          var scale = Math.min(1, m / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.72));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /** Foto eines gespeicherten Eintrags über die Schnittstelle holen (Fotos sind nicht öffentlich). */
  var photoCache = {};
  async function loadPhoto(url) {
    if (!url) return '';
    if (photoCache[url]) return photoCache[url];
    var code = await DB.get('code');
    var res = await API.call('photo', code, { url: url }, 45000);
    photoCache[url] = res.dataUrl;
    return res.dataUrl;
  }

  /** Reiter oben in einem Menübereich (z. B. Strecke: Liste · Plan · Kühlzelle). items = [[href, label, aktiv]] */
  function sectionTabs(items) {
    return '<nav class="section-tabs">' + items.map(function (it) {
      return '<a href="' + esc(it[0]) + '"' + (it[2] ? ' aria-current="page"' : '') + '>' + esc(it[1]) + '</a>';
    }).join('') + '</nav>';
  }

  /** Zurück-Link oben links („‹ Mehr“). Geht in der Verlaufsliste zurück, wenn man von innerhalb der App kam, sonst zu href. */
  function back(href, label) {
    return '<a class="back-link" href="' + esc(href) + '" data-back>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>' + esc(label) + '</a>';
  }

  /** Lade-Platzhalter: sanft aufleuchtende Balken statt „Laden …“ (Text bleibt für Screenreader). */
  function skel(lines) {
    var w = [92, 68, 80, 56];
    var out = '<div class="skel-wrap" role="status"><span class="sr-only">' + esc(I18n.t('loading')) + '</span>';
    for (var i = 0; i < (lines || 2); i++) out += '<span class="skel" style="width:' + w[i % w.length] + '%"></span>';
    return out + '</div>';
  }

  function emptyState(icon, title, text, actionHtml) {
    return '<div class="empty">' + (ICONS[icon] || '') + '<b>' + esc(title) + '</b><p>' + esc(text) + '</p>' + (actionHtml || '') + '</div>';
  }

  /** Spürbarer Impuls — nur Android (Safari auf dem iPhone kennt keine Vibration für Web-Apps). */
  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 25); } catch (e) {} }

  return {
    esc: esc, $: $, $$: $$, todayISO: todayISO, nowLocalISO: nowLocalISO, parseISO: parseISO,
    fmtDate: fmtDate, fmtRange: fmtRange, fmtDay: fmtDay, fmtLong: fmtLong, fmtTime: fmtTime, fmtStamp: fmtStamp, daysSince: daysSince,
    toast: toast, hideToast: hideToast, openSheet: openSheet, closeSheet: closeSheet, wischLoeschen: wischLoeschen,
    isSheetOpen: function () { return !!current; }, onSheetClosed: function (fn) { closedListeners.push(fn); }, confirm: confirmSheet,
    readPhoto: readPhoto, loadPhoto: loadPhoto, emptyState: emptyState, sectionTabs: sectionTabs, back: back, skel: skel,
    // Kurzer Impuls als Bestätigung. ms: 25 = gespeichert, 10 = großer Knopf angetippt
    haptic: haptic
  };
})();
