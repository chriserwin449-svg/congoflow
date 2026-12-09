(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var state = { page: 1, perPage: 50, code: '', serverCount: -1 };
  var rows = [];      // copie locale : TOUT ce que cette page a déjà affiché
  var deleting = null;

  // ——— Copie locale : les inscriptions restent visibles dans CE navigateur ———
  // même si le serveur redémarre et perd sa mémoire entre-temps.
  function loadLocal() {
    try { rows = JSON.parse(localStorage.getItem('cfwl_rows') || '[]') || []; } catch (e) { rows = []; }
  }
  function saveLocal() {
    try { localStorage.setItem('cfwl_rows', JSON.stringify(rows)); } catch (e) {}
  }
  function sortRows() {
    rows.sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
  }
  function mergeRows(serverRows) {
    if (serverRows && serverRows.length) {
      var byEmail = {};
      rows.forEach(function (r) { byEmail[r.email] = r; });
      // le serveur fait foi pour les lignes qu'il a encore (contacté, etc.) ;
      // celles qu'il a perdues restent dans notre copie.
      serverRows.forEach(function (r) { byEmail[r.email] = r; });
      rows = Object.keys(byEmail).map(function (k) { return byEmail[k]; });
      saveLocal();
    }
    sortRows();
  }

  // le code d'accès part dans le header X-Admin-Code à CHAQUE requête admin
  function ah(extra) { return Object.assign({ 'X-Admin-Code': state.code }, extra || {}); }
  function showLogin(msg) {
    state.code = '';
    try { sessionStorage.removeItem('cfwl_code'); } catch (e) {}
    $('dash').classList.remove('show');
    $('login').style.display = '';
    $('loginErr').textContent = msg || '';
  }

  // ——— Connexion ———
  $('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('loginBtn'); btn.disabled = true;
    $('loginErr').textContent = '';
    try {
      var r = await fetch('/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: $('code').value })
      });
      if (r.ok) {
        state.code = $('code').value;
        try { sessionStorage.setItem('cfwl_code', state.code); } catch (e2) {}
        enterDash();
      }
      else if (r.status === 429) {
        var d = await r.json();
        $('loginErr').textContent = 'Trop d\u2019essais. Réessaie dans ' + Math.ceil((d.retryAfter || 900) / 60) + ' min.';
      } else if (r.status === 401) {
        $('loginErr').textContent = 'Code incorrect.';
      } else {
        $('loginErr').textContent = 'Erreur inattendue (' + r.status + ').';
      }
    } catch (err) {
      $('loginErr').textContent = 'Connexion impossible. Vérifie ton réseau.';
    }
    btn.disabled = false;
  });

  function enterDash() {
    $('login').style.display = 'none';
    $('dash').classList.add('show');
    load();
  }

  $('logout').addEventListener('click', function () { showLogin(); });

  // ——— Chargement : on prend TOUT côté serveur, on complète la copie locale ———
  async function load() {
    var r = await fetch('/api/admin/signups?page=1&perPage=1000', { headers: ah() });
    if (r.status === 401) { showLogin('Code à saisir à nouveau.'); return; }
    var d = await r.json();
    if (!d.ok) return;
    state.serverCount = d.grandTotal;
    mergeRows(d.rows);
    render();
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  // ——— Filtres appliqués sur la copie locale (réponse immédiate) ———
  function filtered() {
    var q = $('fq').value.toLowerCase(), c = $('fcontacted').value;
    var out = rows.filter(function (r) {
      var okq = !q || (r.name + ' ' + r.email + ' ' + (r.whatsapp || r.phone)).toLowerCase().indexOf(q) >= 0;
      var okc = !c || (c === 'yes' ? r.contacted : !r.contacted);
      return okq && okc;
    });
    var cmp = {
      newest: function (a, b) { return a.created_at < b.created_at ? 1 : -1; },
      oldest: function (a, b) { return a.created_at < b.created_at ? -1 : 1; },
      name: function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); },
      city: function (a, b) { return String(a.city || '').localeCompare(String(b.city || ''), 'fr'); },
    };
    return out.sort(cmp[$('fsort').value] || cmp.newest);
  }

  function render() {
    var view = filtered();
    var pages = Math.max(1, Math.ceil(view.length / state.perPage));
    if (state.page > pages) state.page = pages;
    var slice = view.slice((state.page - 1) * state.perPage, state.page * state.perPage);

    // total + mention discrète si la copie locale garde des lignes perdues côté serveur
    $('grandTotal').innerHTML = rows.length + ' inscription' + (rows.length > 1 ? 's' : '') +
      (state.serverCount >= 0 && state.serverCount < rows.length
        ? ' <span style="font-weight:400">· ' + (rows.length - state.serverCount) + ' gardée(s) par ce navigateur</span>' : '');

    // stats — calculées sur la copie locale, donc complètes en toutes circonstances
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var week = Date.now() - 7 * 864e5;
    var stToday = 0, stWeek = 0, stContacted = 0;
    rows.forEach(function (r) {
      var t = new Date(r.created_at).getTime();
      if (t >= today.getTime()) stToday++;
      if (t >= week) stWeek++;
      if (r.contacted) stContacted++;
    });
    $('stTotal').textContent = rows.length;
    $('stToday').textContent = stToday;
    $('stWeek').textContent = stWeek;
    $('stContacted').textContent = stContacted;

    // langues (barres)
    var byLang = {};
    rows.forEach(function (r) { byLang[r.lang] = (byLang[r.lang] || 0) + 1; });
    var langs = Object.keys(byLang).map(function (k) { return { lang: k, n: byLang[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var maxC = Math.max.apply(null, langs.map(function (c) { return c.n; }).concat([1]));
    $('langChart').innerHTML = langs.map(function (c) {
      return '<div class="brow"><span class="lab">' + c.lang.toUpperCase() + '</span>' +
        '<span class="bar" style="width:' + Math.round(c.n / maxC * 100) * 3 + 'px"></span>' +
        '<span class="n">' + c.n + '</span></div>';
    }).join('');
    // jours (barres, 14 derniers)
    var byDay = {};
    rows.forEach(function (r) { var d = r.created_at.slice(0, 10); byDay[d] = (byDay[d] || 0) + 1; });
    var days = Object.keys(byDay).map(function (k) { return { day: k, n: byDay[k] }; })
      .sort(function (a, b) { return a.day < b.day ? 1 : -1; }).slice(0, 14).reverse();
    var maxD = Math.max.apply(null, days.map(function (d) { return d.n; }).concat([1]));
    $('dayChart').innerHTML = days.map(function (d) {
      return '<div class="brow"><span class="lab">' + d.day.slice(5) + '</span>' +
        '<span class="bar" style="width:' + Math.max(3, Math.round(d.n / maxD * 100) * 1.6) + 'px"></span>' +
        '<span class="n">' + d.n + '</span></div>';
    }).join('');

    // table desktop
    $('tbody').innerHTML = slice.map(function (r) {
      return '<tr>' +
        '<td>' + esc(r.name) + '</td>' +
        '<td>' + esc(r.email) + '</td>' +
        '<td class="phone">' + esc(r.whatsapp || r.phone) + '</td>' +
        '<td>' + String(r.lang || '').toUpperCase() + '</td>' +
        '<td>' + esc(r.source) + '</td>' +
        '<td><span class="badge ' + (r.contacted ? 'yes' : 'no') + '">' + (r.contacted ? 'oui' : 'non') + '</span></td>' +
        '<td>' + fmtDate(r.created_at) + '</td>' +
        '<td><button class="rowbtn ' + (r.contacted ? 'on' : '') + '" data-toggle="' + r.id + '">' + (r.contacted ? '✓ contacté' : 'marquer contacté') + '</button> ' +
        '<button class="rowbtn" data-copy="' + r.id + '">Copier</button> ' +
        '<button class="rowbtn" data-del="' + r.id + '" data-name="' + esc(r.name) + '">Suppr.</button></td>' +
        '</tr>';
    }).join('') || '<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">Aucun inscrit avec ces filtres.</td></tr>';

    // cartes mobile
    $('cardsList').innerHTML = slice.map(function (r) {
      return '<div class="scard">' +
        '<div class="name"><span>' + esc(r.name) + '</span><span class="badge ' + (r.contacted ? 'yes' : 'no') + '">' + (r.contacted ? 'contacté' : 'non contacté') + '</span></div>' +
        '<div class="phone-big">' + esc(r.whatsapp || r.phone) + '</div>' +
        '<div class="meta">' + esc(r.email) + ' · ' + String(r.lang || '').toUpperCase() + '<br>' + esc(r.source) + ' · ' + fmtDate(r.created_at) + '</div>' +
        '<div class="actions">' +
        '<button class="rowbtn ' + (r.contacted ? 'on' : '') + '" data-toggle="' + r.id + '">' + (r.contacted ? '✓ contacté' : 'marquer contacté') + '</button> ' +
        '<button class="rowbtn" data-copy="' + r.id + '">Copier</button> ' +
        '<button class="rowbtn" data-del="' + r.id + '" data-name="' + esc(r.name) + '">Supprimer</button>' +
        '</div></div>';
    }).join('') || '<p class="muted">Aucun inscrit avec ces filtres.</p>';

    // pagination
    $('pageInfo').textContent = 'Page ' + state.page + ' / ' + pages + ' · ' + view.length + ' résultat' + (view.length > 1 ? 's' : '');
    $('prev').disabled = state.page <= 1;
    $('next').disabled = state.page >= pages;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ——— Actions sur les lignes ———
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-toggle],[data-copy],[data-del]') : null;
    if (!t) return;
    if (t.hasAttribute('data-toggle')) {
      var id = parseInt(t.getAttribute('data-toggle'), 10);
      var row = null;
      rows.forEach(function (r) { if (r.id === id) row = r; });
      if (row) { row.contacted = !row.contacted; saveLocal(); render(); }
      // prévenir le serveur au mieux (il garde l'info tant qu'il est réveillé)
      fetch('/api/admin/signups', {
        method: 'POST', headers: ah({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'toggle', id: id })
      }).catch(function () {});
    } else if (t.hasAttribute('data-copy')) {
      var cid = t.getAttribute('data-copy');
      var crow = null;
      rows.forEach(function (r) { if (r.id === +cid) crow = r; });
      if (crow) {
        var txt = crow.name + ' · WhatsApp ' + (crow.whatsapp || crow.phone) + ' · ' + crow.email;
        navigator.clipboard.writeText(txt).then(
          function () { flash(t, 'Copié ✓'); },
          function () { prompt('Copie manuelle :', txt); }
        );
      }
    } else if (t.hasAttribute('data-del')) {
      deleting = { id: +t.getAttribute('data-del'), name: t.getAttribute('data-name') };
      $('delName').textContent = deleting.name;
      $('delInput').value = '';
      $('delDialog').showModal();
    }
  });
  function flash(btn, txt) {
    var old = btn.textContent; btn.textContent = txt;
    setTimeout(function () { btn.textContent = old; }, 1200);
  }

  $('delCancel').addEventListener('click', function () { $('delDialog').close(); deleting = null; });
  $('delConfirm').addEventListener('click', async function () {
    if (!deleting) return;
    if ($('delInput').value.trim().toLowerCase() !== deleting.name.toLowerCase()) return;
    var id = deleting.id;
    try {
      await fetch('/api/admin/signups', {
        method: 'POST', headers: ah({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'delete', id: id, name: $('delInput').value.trim() })
      });
    } catch (e) {}
    // retirer AUSSI de la copie locale
    rows = rows.filter(function (r) { return r.id !== id; });
    saveLocal();
    $('delDialog').close(); deleting = null;
    render();
  });

  // ——— Filtres + pagination (côté navigateur : immédiat) ———
  var deb;
  $('fq').addEventListener('input', function () {
    clearTimeout(deb); deb = setTimeout(function () { state.page = 1; render(); }, 200);
  });
  ['fcontacted', 'fsort'].forEach(function (id) {
    $(id).addEventListener('change', function () { state.page = 1; render(); });
  });
  $('prev').addEventListener('click', function () { if (state.page > 1) { state.page--; render(); } });
  $('next').addEventListener('click', function () {
    if (state.page < Math.max(1, Math.ceil(filtered().length / state.perPage))) { state.page++; render(); }
  });

  // ——— Export CSV : la copie locale COMPLÈTE (tout ce qui a été affiché) ———
  function csvCell(v) {
    var s = v === null || v === undefined ? '' : String(v);
    var first = s.trim().charAt(0);
    if (['=', '+', '-', '@', '\t', '\r'].indexOf(first) >= 0) s = "'" + s;
    s = s.replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
    return '"' + s + '"';
  }
  $('exportCsv').addEventListener('click', function () {
    sortRows();
    var head = ['id', 'nom', 'email', 'telephone', 'whatsapp', 'ville', 'langue', 'source', 'contacte', 'date'];
    var lines = [head.join(',')];
    rows.forEach(function (r) {
      lines.push([
        csvCell(r.id), csvCell(r.name), csvCell(r.email), csvCell(r.phone), csvCell(r.whatsapp),
        csvCell(r.city), csvCell(r.lang), csvCell(r.source), csvCell(r.contacted ? 'oui' : 'non'),
        csvCell(r.created_at),
      ].join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'congoflow-waitlist.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });

  // ——— Au chargement : code mémorisé dans cet onglet ? On entre directement ———
  loadLocal();
  (async function () {
    var saved = '';
    try { saved = sessionStorage.getItem('cfwl_code') || ''; } catch (e) {}
    if (!saved) return;
    state.code = saved;
    try {
      var r = await fetch('/api/admin/signups?page=1', { headers: ah() });
      if (r.ok) enterDash();
      else if (r.status === 401) showLogin();
    } catch (e) {}
  })();

  // ——— Affichage automatique : les nouvelles inscriptions apparaissent seules ———
  setInterval(function () {
    if ($('dash').classList.contains('show')) load();
  }, 15000);
})();
