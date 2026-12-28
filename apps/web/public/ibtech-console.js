/**
 * <ibtech-console api="/api/ibtech"> — bandeau d'abonnement et bouton « Assistance IBTech » (sans dépendance).
 * L'application sert ce fichier et ses routes /api/ibtech (voir ibtech-console.ts). Authentification :
 *   - cookies de session : rien à faire (credentials: include) ;
 *   - jeton : définir window.ibtechEntetes, fonction (éventuellement async) qui renvoie l'en-tête d'autorisation de la session.
 * Attributs : api (obligatoire), position-bouton="gauche|droite" (défaut droite), sans-bouton (bandeau seul),
 *   sans-cookies (API sur un autre domaine, authentification par jeton seulement).
 */
(() => {
  if (customElements.get('ibtech-console')) return;
  const CSS = `
  :host{all:initial;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14201c}
  .bandeau{position:fixed;left:0;right:0;top:0;z-index:2147483000;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;padding:8px 44px 8px 14px;font-size:13.5px;box-shadow:0 2px 8px rgba(0,0,0,.12)}
  .info{background:#e8f4f1;color:#0b4d3e}.alerte{background:#fff4d6;color:#6b4a00}.bloque{background:#b42318;color:#fff}
  .bandeau a{color:inherit;font-weight:700;text-decoration:underline}
  .fermer{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;color:inherit;font-size:18px;cursor:pointer;min-width:32px;min-height:32px}
  .bouton{position:fixed;bottom:18px;z-index:2147483000;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;background:#0f2a4a;color:#fff;padding:11px 16px;font:600 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(15,42,74,.3);min-height:44px}
  .bouton:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:3px solid #f2b705;outline-offset:2px}
  .panneau{position:fixed;bottom:76px;z-index:2147483001;width:min(400px,calc(100vw - 24px));max-height:min(620px,calc(100vh - 100px));display:flex;flex-direction:column;background:#fff;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.25);overflow:hidden}
  @media(max-width:520px){.panneau{left:12px!important;right:12px!important;width:auto;bottom:70px}}
  header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 16px;background:#0f2a4a;color:#fff}
  header b{font-size:15px}header button{background:none;border:0;color:#fff;font-size:20px;cursor:pointer;min-width:36px;min-height:36px}
  .corps{padding:14px 16px;overflow:auto;display:grid;gap:12px}
  label{display:grid;gap:4px;font-weight:600;font-size:13px}
  input,textarea,select{font:16px system-ui,sans-serif;padding:9px 10px;border:1px solid #cfd8d5;border-radius:8px;width:100%;box-sizing:border-box}
  textarea{min-height:110px;resize:vertical}
  .principal{background:#0f2a4a;color:#fff;border:0;border-radius:8px;padding:10px 14px;font:600 14px system-ui,sans-serif;cursor:pointer;min-height:44px}
  .lien{background:none;border:0;color:#0b6b56;font:600 13px system-ui,sans-serif;cursor:pointer;padding:6px 0;text-align:left}
  .ticket{display:block;width:100%;text-align:left;background:#f5f8f7;border:1px solid #e3eae7;border-radius:10px;padding:10px 12px;cursor:pointer;font:inherit;color:inherit}
  .ticket small,.doux{color:#5b6b66;font-size:12.5px}
  .statut{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:#e8f4f1;color:#0b4d3e;margin-left:6px}
  .msg{border-radius:10px;padding:9px 11px;background:#f5f8f7;white-space:pre-wrap}.msg.ibtech{background:#e9eef6}
  .erreur{background:#fdecea;color:#8a1c12;border-radius:8px;padding:9px 11px}
  .ok{background:#e8f4f1;color:#0b4d3e;border-radius:8px;padding:9px 11px}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const STATUTS = { OUVERT: 'Ouvert', NOUVEAU: 'Nouveau', EN_COURS: 'En cours', ATTENTE_CLIENT: 'Votre réponse attendue', RESOLU: 'Résolu', FERME: 'Fermé' };

  class IbtechConsole extends HTMLElement {
    connectedCallback() {
      this.api = (this.getAttribute('api') || '/api/ibtech').replace(/\/$/, '');
      this.r = this.attachShadow({ mode: 'open' });
      this.vue = null; this.etatAbo = null;
      this.r.innerHTML = `<style>${CSS}</style><div id="b"></div><div id="p"></div>`;
      if (!this.hasAttribute('sans-bouton')) this.dessinerBouton();
      this.charger();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.charger(); });
    }
    async appel(chemin, init = {}) {
      const ent = typeof window.ibtechEntetes === 'function' ? await window.ibtechEntetes() : {};
      const r = await fetch(this.api + chemin, { credentials: this.hasAttribute('sans-cookies') ? 'omit' : 'include', ...init, headers: { 'Content-Type': 'application/json', ...ent, ...(init.headers || {}) } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || j.message || j.erreur || `Erreur ${r.status}`);
      return j;
    }
    async charger() {
      try { this.etatAbo = await this.appel('/etat'); } catch { this.etatAbo = null; }
      this.dessinerBandeau();
    }
    dessinerBandeau() {
      const e = this.etatAbo, b = this.r.getElementById('b');
      const cle = e && e.alerte ? `ibtech-bandeau-${e.statut}-${e.fin}` : null;
      let masque = false; try { masque = !!cle && !e.bloque && sessionStorage.getItem(cle) === '1'; } catch { /* stockage indisponible */ }
      if (!e || !e.alerte || masque) { b.innerHTML = ''; document.documentElement.style.removeProperty('--ibtech-bandeau'); return; }
      const ton = e.bloque ? 'bloque' : e.statut === 'ESSAI' ? 'info' : 'alerte';
      b.innerHTML = `<div class="bandeau ${ton}" role="status">${esc(e.alerte)} <a href="${esc(e.lienAbonnement)}" target="_blank" rel="noopener">${e.statut === 'ESSAI' ? 'Choisir mon abonnement' : 'Renouveler'}</a>${e.bloque ? '' : '<button class="fermer" aria-label="Masquer">×</button>'}</div>`;
      document.documentElement.style.setProperty('--ibtech-bandeau', '40px');
      b.querySelector('.fermer')?.addEventListener('click', () => { try { sessionStorage.setItem(cle, '1'); } catch { /* */ } this.dessinerBandeau(); });
    }
    dessinerBouton() {
      const cote = this.getAttribute('position-bouton') === 'gauche' ? 'left:18px' : 'right:18px';
      const btn = document.createElement('button');
      btn.className = 'bouton'; btn.setAttribute('style', cote); btn.setAttribute('aria-haspopup', 'dialog');
      btn.innerHTML = '<span aria-hidden="true">?</span> Assistance IBTech';
      btn.addEventListener('click', () => (this.vue ? this.fermer() : this.ouvrir('liste')));
      this.r.appendChild(btn); this.btn = btn;
    }
    fermer() { this.vue = null; this.r.getElementById('p').innerHTML = ''; this.btn?.focus(); }
    panneau(titre, html) {
      const cote = this.getAttribute('position-bouton') === 'gauche' ? 'left:18px' : 'right:18px';
      const p = this.r.getElementById('p');
      p.innerHTML = `<div class="panneau" role="dialog" aria-modal="false" aria-label="${esc(titre)}" style="${cote}"><header><b>${esc(titre)}</b><button aria-label="Fermer">×</button></header><div class="corps">${html}</div></div>`;
      p.querySelector('header button').addEventListener('click', () => this.fermer());
      p.querySelector('.panneau').addEventListener('keydown', (ev) => { if (ev.key === 'Escape') this.fermer(); });
      return p.querySelector('.corps');
    }
    async ouvrir(vue, id) {
      this.vue = vue;
      if (vue === 'liste') {
        const c = this.panneau('Assistance IBTech', '<p class="doux">Chargement…</p>');
        try {
          const t = await this.appel('/tickets');
          c.innerHTML = `<button class="principal" data-n>Nouvelle demande</button>${t.length ? t.map((x) => `<button class="ticket" data-id="${esc(x.id)}"><b>${esc(x.objet)}</b><span class="statut">${esc(STATUTS[x.statut] || x.statut)}</span><br><small>${esc(x.numero || '')} · ${esc((x.dernierMessage || x.createdAt || '').slice(0, 10).split('-').reverse().join('/'))}${x.enAttenteDeVous ? ' · <b>réponse attendue</b>' : ''}</small></button>`).join('') : '<p class="doux">Aucune demande pour le moment. Décrivez votre souci : l’équipe IBTech vous répond ici et par e-mail.</p>'}`;
          c.querySelector('[data-n]').addEventListener('click', () => this.ouvrir('nouveau'));
          c.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => this.ouvrir('ticket', b.dataset.id)));
        } catch (e) { c.innerHTML = `<p class="erreur">${esc(e.message)}</p>`; }
      }
      if (vue === 'nouveau') {
        const c = this.panneau('Nouvelle demande', `<form><label>Objet<input name="objet" required minlength="3" maxlength="200"></label><label>Description<textarea name="description" required minlength="5" maxlength="8000" placeholder="Ce que vous faisiez, ce qui s’est passé, l’écran concerné…"></textarea></label><label>Urgence<select name="priorite"><option value="NORMALE">Normale</option><option value="HAUTE">Haute</option><option value="BLOQUANTE">Bloquante (je ne peux plus travailler)</option></select></label><div id="m"></div><button class="principal">Envoyer à IBTech</button><button type="button" class="lien">← Mes demandes</button></form>`);
        c.querySelector('.lien').addEventListener('click', () => this.ouvrir('liste'));
        c.querySelector('form').addEventListener('submit', async (ev) => {
          ev.preventDefault(); const f = new FormData(ev.target); const m = c.querySelector('#m'); const b = c.querySelector('.principal'); b.disabled = true;
          try { const t = await this.appel('/tickets', { method: 'POST', body: JSON.stringify(Object.fromEntries(f)) }); this.ouvrir('ticket', t.id); }
          catch (e) { m.innerHTML = `<p class="erreur">${esc(e.message)}</p>`; b.disabled = false; }
        });
        c.querySelector('input').focus();
      }
      if (vue === 'ticket') {
        const c = this.panneau('Ma demande', '<p class="doux">Chargement…</p>');
        try {
          const t = await this.appel(`/tickets/${encodeURIComponent(id)}`);
          const msgs = (t.messages || []).map((x) => `<div class="msg ${x.deIbtech ? 'ibtech' : ''}"><small class="doux">${esc(x.auteur || (x.deIbtech ? 'IBTech' : 'Vous'))} · ${esc((x.createdAt || '').slice(0, 16).replace('T', ' '))}</small><br>${esc(x.texte)}${x.lien && /^https:\/\//.test(x.lien) ? `<br><a href="${esc(x.lien)}" target="_blank" rel="noopener">Rejoindre</a>` : ''}</div>`).join('');
          c.innerHTML = `<div><b>${esc(t.objet)}</b><span class="statut">${esc(STATUTS[t.statut] || t.statut)}</span><br><small class="doux">${esc(t.numero || '')}</small></div><div class="msg">${esc(t.description)}</div>${msgs}${t.statut === 'FERME' ? '<p class="doux">Demande fermée. Ouvrez une nouvelle demande si besoin.</p>' : '<form><label>Répondre<textarea name="texte" required maxlength="8000"></textarea></label><div id="m"></div><button class="principal">Envoyer</button></form>'}<button type="button" class="lien">← Mes demandes</button>`;
          c.querySelector('.lien').addEventListener('click', () => this.ouvrir('liste'));
          c.querySelector('form')?.addEventListener('submit', async (ev) => {
            ev.preventDefault(); const f = new FormData(ev.target);
            try { await this.appel(`/tickets/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify({ texte: f.get('texte') }) }); this.ouvrir('ticket', id); }
            catch (e) { c.querySelector('#m').innerHTML = `<p class="erreur">${esc(e.message)}</p>`; }
          });
        } catch (e) { c.innerHTML = `<p class="erreur">${esc(e.message)}</p>`; }
      }
    }
  }
  customElements.define('ibtech-console', IbtechConsole);
})();
