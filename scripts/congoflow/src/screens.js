// CongoFlow — écrans plein écran (V1.3 section 8) :
// - photoView : photo de profil agrandie (transition depuis la photo, fond
//   assombri, fermeture clic-à-côté / glisser-bas / Échap, « Changer la photo »
//   sur mon profil, accessible au clavier) ;
// - openConvFullscreen : messagerie plein écran (dock masqué, flèche retour,
//   bulles + heures + lu, envoi, bloquer / signaler, états vide et hors
//   connexion ; ordinateur : liste + conversation en deux colonnes).
import { t, tx, state, save, userById, avatarHTML, icon, uid, relTime } from './core.js';
import { sheet, reportSheet } from './feed.js';

// ————————————————— Photo de profil plein écran —————————————————
export function photoView(u, isMe, onChange) {
  // fermer une éventuelle visionneuse ouverte
  document.querySelector('.pv-layer')?.remove();

  const layer = document.createElement('div');
  layer.className = 'pv-layer';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', t('common.photoView'));
  layer.innerHTML = `
    <button class="icon-btn pv-close" aria-label="${t('common.close')}">${icon('close', 19)}</button>
    <img class="pv-img" src="${u.photo || ''}" alt="${(u.name || '?')}" tabindex="0">
    <strong class="pv-name">${u.name || ''}</strong>
    ${isMe ? `<button class="btn btn-primary btn-sm pv-change">${icon('edit', 13)} ${t('common.changePhoto')}</button>` : ''}`;
  document.body.appendChild(layer);
  document.body.style.overflow = 'hidden';                 // verrouiller le défilement
  requestAnimationFrame(() => layer.classList.add('show'));
  const img = layer.querySelector('.pv-img');
  img.focus();

  // attention au focus : jamais piégé (le bouton fermer reste atteignable)
  function close() {
    layer.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(() => layer.remove(), 260);
  }
  layer.addEventListener('click', e2 => { if (e2.target === layer) close(); });  // clic à côté
  layer.querySelector('.pv-close').addEventListener('click', close);

  // glisser vers le bas (image suit le doigt, relâcher = fermer)
  let sy = null;
  img.addEventListener('pointerdown', e2 => { sy = e2.clientY; img.classList.add('dragging'); });
  img.addEventListener('pointermove', e2 => {
    if (sy == null) return;
    const dy = Math.max(0, e2.clientY - sy);
    img.style.transform = `scale(1) translateY(${dy / 2}px)`; img.style.opacity = String(1 - dy / 500);
  });
  const endDrag = e2 => {
    if (sy == null) return;
    const dy = Math.max(0, (e2.clientY || sy) - sy);
    img.classList.remove('dragging'); img.style.transform = ''; img.style.opacity = '';
    sy = null;
    if (dy > 110) close();                                  // glissé assez bas → fermer
  };
  img.addEventListener('pointerup', endDrag);
  img.addEventListener('pointercancel', () => { sy = null; img.classList.remove('dragging'); });

  // clavier : Échap ferme
  layer.addEventListener('keydown', e2 => { if (e2.key === 'Escape') close(); });

  // « Changer la photo » (mon profil) : même logique que la fiche d'édition
  layer.querySelector('.pv-change')?.addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.addEventListener('change', () => {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        u.photo = rd.result; save();
        img.src = u.photo;
        document.querySelectorAll('.prof-avatar img, .ah-me img, .ev-avatar img').forEach(i2 => { if (i2.closest('[aria-label]') || true) i2.src = u.photo; });
        onChange?.();
      };
      rd.readAsDataURL(f);
    });
    inp.click();
  });
}

// ————————————————— Messagerie plein écran —————————————————
export function openConvFullscreen(c, nav, onClose) {
  const s = state();
  const u = userById(c.user);

  // dock de navigation masqué pendant la conversation
  const dock = document.getElementById('appNav');
  const header = document.getElementById('appHeader');
  dock && (dock.style.display = 'none');
  header && (header.style.display = 'none');

  const layer = document.createElement('div');
  layer.className = 'msg-screen';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', (u?.name || '') + ' — ' + t('activity.tabMessages'));
  document.body.appendChild(layer);
  document.body.style.overflow = 'hidden';

  const renderList = () => `
    <div class="msg-list-col">
      <div class="msg-head">
        <strong class="flex-1">${t('activity.tabMessages')}</strong>
      </div>
      <div class="stack-list" style="padding:10px;overflow-y:auto;flex:1">
        ${s.convs.map(cv => {
          const cu = userById(cv.user);
          const last = cv.messages[cv.messages.length - 1];
          const on = cv.id === c.id;
          return `<button class="conv-item card ${on ? 'sel' : ''}" data-conv="${cv.id}" style="${on ? 'outline:2px solid var(--red)' : ''}">
            ${avatarHTML(cu, 'big')}
            <div class="ci-body"><strong>${cu?.name}</strong>
            <span class="t-small">${tx(last?.text).slice(0, 40)}</span></div>
          </button>`;
        }).join('')}
      </div>
    </div>`;

  const renderConv = () => `
    <div class="msg-conv-col">
      <div class="msg-head">
        <button class="icon-btn" id="msgBack" aria-label="${t('common.msgBack')}">${icon('chevL', 19)}</button>
        ${avatarHTML(u, 'big')}
        <div class="flex-1"><strong>${u?.name}</strong><br>
          <span class="t-small">${t('common.typing')}</span></div>
        <div class="flex gap-8">
          <button class="icon-btn" id="msgReport" aria-label="${t('activity.msgReport')}" title="${t('activity.msgReport')}">${icon('warn', 17)}</button>
          <button class="icon-btn" id="msgBlock" aria-label="${t('activity.msgBlock')}" title="${t('activity.msgBlock')}">${icon('block', 17)}</button>
        </div>
      </div>
      <div class="msg-body" id="msgBody">
        ${c.messages.length ? c.messages.map(m => `
        <div class="cm ${m.from === 'me' ? 'me' : ''}">
          <span>${tx(m.text)}</span>
          <small>${m.from === 'me' ? (m.seen ? t('activity.seen') : t('activity.sent')) : ''}</small>
        </div>`).join('') : `<div class="state-box card"><p class="t-body">${t('common.msgEmptyTitle')}</p></div>`}
      </div>
      <div class="msg-input-row">
        <input id="msgInput" placeholder="${t('activity.msgPlaceholder')}" maxlength="300">
        <button class="btn btn-primary btn-sm" id="msgSend" aria-label="${t('common.send')}">${icon('send', 16)}</button>
      </div>
    </div>`;

  function render(twoCols) {
    layer.innerHTML = twoCols ? renderList() + renderConv() : renderConv();
    bind();
  }
  render(matchMedia('(min-width: 900px)').matches);

  function close() {
    layer.remove();
    document.body.style.overflow = '';
    dock && (dock.style.display = '');
    header && (header.style.display = '');
    onClose?.();
  }

  function bind() {
    layer.querySelector('#msgBack').addEventListener('click', close);
    layer.querySelector('#msgSend').addEventListener('click', send);
    layer.querySelector('#msgInput').addEventListener('keydown', e2 => { if (e2.key === 'Enter') send(); });
    layer.querySelector('#msgBlock')?.addEventListener('click', () => {
      const c2 = sheet(`<h2 class="t-h3">${t('activity.msgBlock')}</h2><p class="t-body mt-8">${t('activity.msgBlockConfirm')}</p>
        <div class="flex gap-12 mt-16"><button class="btn btn-ghost" style="flex:1" id="bNo">${t('common.cancel')}</button><button class="btn btn-primary" style="flex:1" id="bYes">${t('activity.msgBlock')}</button></div>`);
      [...document.querySelectorAll('.sheet-backdrop')].pop().querySelector('#bNo').addEventListener('click', c2);
      [...document.querySelectorAll('.sheet-backdrop')].pop().querySelector('#bYes').addEventListener('click', () => {
        s.blocked.push(c.user); s.convs = s.convs.filter(x => x.id !== c.id); save();
        c2(); close(); toast(t('activity.msgBlocked'), 'ok');
      });
    });
    layer.querySelector('#msgReport')?.addEventListener('click', () => reportSheet('message', c.id));
    // deux colonnes : cliquer une autre conversation la charge
    layer.querySelectorAll('[data-conv]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.conv === c.id) return;
      c = s.convs.find(x => x.id === b.dataset.conv);
      render(true);
    }));
    // messages non lus → lus
    const body = layer.querySelector('#msgBody');
    body.scrollTop = body.scrollHeight;
  }

  function send() {
    const inp = layer.querySelector('#msgInput');
    const v = (inp.value || '').trim();
    if (!v) return;
    if (!navigator.onLine) {
      // hors connexion : message marqué non envoyé + bouton réessayer
      const body = layer.querySelector('#msgBody');
      body.insertAdjacentHTML('beforeend', `<div class="cm me err"><span>${v.replace(/</g, '&lt;')}</span>
        <small>${t('common.msgNotSent')} · <button class="link-btn" data-retry style="color:inherit">${t('common.msgRetry')}</button></small></div>`);
      body.scrollTop = body.scrollHeight;
      toast(t('common.msgOffline'));
      return;
    }
    c.messages.push({ id: uid('m'), from: 'me', text: { fr: v, en: v, ln: v }, t: 0, seen: false });
    save();
    const body = layer.querySelector('#msgBody');
    body.insertAdjacentHTML('beforeend', `<div class="cm me"><span>${v.replace(/</g, '&lt;')}</span><small>${t('activity.sent')}</small></div>`);
    inp.value = ''; body.scrollTop = body.scrollHeight;
    // réponse simulée + indicateur « vu »
    setTimeout(() => {
      c.messages.push({ id: uid('m'), from: c.user, text: { fr: '👍', en: '👍', ln: '👍' }, t: 0 });
      c.messages.forEach(m => { if (m.from === 'me') m.seen = true; }); save();
      const b2 = layer.querySelector('#msgBody');
      if (b2) {
        b2.insertAdjacentHTML('beforeend', `<div class="cm"><span>👍</span><small></small></div>`);
        b2.scrollTop = b2.scrollHeight;
      }
    }, 1400);
  }
}

// clic/toucher sur une photo de profil (la mienne ou celle d'un autre) → agrandie
export function bindAvatarZoom(container, isMe, onChange) {
  container.querySelectorAll('.prof-avatar, .ah-me .ev-avatar').forEach(el => {
    if (el.dataset.pvBound) return;
    el.dataset.pvBound = '1';
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', t('common.photoView'));
    el.style.cursor = 'zoom-in';
    const u = isMe ? state().user : null;
    el.addEventListener('click', e2 => {
      e2.preventDefault(); e2.stopPropagation();
      const s = state();
      photoView(u || s.user, isMe, onChange);
    });
    el.addEventListener('keydown', e2 => { if (e2.key === 'Enter') { e2.preventDefault(); el.click(); } });
  });
}
