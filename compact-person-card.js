/*
 * Compact Person Card for Home Assistant
 * Compact person tiles (picture, Home / Away / zone), optional toggle tiles
 * such as guest mode, and a down arrow that opens Home Assistant's own map
 * card with the person's recent trail.
 * Single file, no build step, no dependencies.
 */
const CARD_VERSION = '1.0.1';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const PALETTE = ['#3b82f6', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16'];
const colorFor = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const ARROW = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';

function haversineKm(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(b[0] - a[0]);
  const dLon = r(b[1] - a[1]);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

const STYLE = `
:host{display:block}
ha-card{overflow:hidden;container-type:inline-size;background:var(--ha-card-background,var(--card-background-color,transparent));color:var(--primary-text-color);line-height:1.4}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}
.tiles{--chip:var(--secondary-background-color,rgba(127,127,127,.15));display:grid;grid-template-columns:repeat(var(--cols,3),1fr);gap:6px;padding:8px 12px}
.tile{--c:var(--disabled-text-color,#9a9da6);display:flex;align-items:center;gap:6px;background:var(--chip);border-radius:12px;padding:6px 2px 6px 6px;min-width:0;cursor:pointer}
.bright .tile{--c:#9a9da6}
.tile.home{--c:var(--success-color,#2e9e5b)}.bright .tile.home{--c:#22c55e}
.tile.zone{--c:var(--info-color,#2b9af9)}.bright .tile.zone{--c:#38bdf8}
.tile.on{--c:var(--state-active-color,#a78bfa)}.bright .tile.on{--c:#a78bfa}
.av{position:relative;width:36px;height:36px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:700;font-size:13px;color:#fff;background:var(--a,#888);background-clip:padding-box;border:3px solid var(--c);box-sizing:border-box;overflow:hidden}
.av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.av.ic{background:var(--c);border:0;overflow:visible}
.av.ic ha-icon{--mdc-icon-size:20px;color:#111;display:inline-flex}
.t{min-width:0;flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:2px}
.name{font-size:14px;font-weight:700;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 8px;border-radius:999px;font-size:11px;line-height:17px;background:color-mix(in srgb,var(--c) 20%,transparent);color:var(--c)}
.bright .pill{background:var(--c);color:#111;font-weight:600}
.chev{width:22px;height:26px;flex:none;display:grid;place-items:center}
.chev svg{width:18px;height:18px;stroke:var(--secondary-text-color);fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;transition:transform .25s}
.chev.open svg{transform:rotate(180deg)}
.sp{width:8px;flex:none}
.xp{grid-column:1/-1;background:var(--chip);border-radius:12px;padding:8px;animation:pop .2s ease}
@keyframes pop{from{opacity:0;transform:translateY(-4px)}}
.mapslot{border-radius:10px;overflow:hidden;min-height:120px;--ha-card-box-shadow:none;--ha-card-border-width:0;--ha-card-border-radius:10px;--ha-card-background:transparent;background:var(--card-background-color,#fff);display:grid;place-items:center;color:var(--secondary-text-color)}
.mapslot>*{width:100%}
.info{display:flex;gap:6px;margin-top:6px}
.inf{flex:1;background:var(--card-background-color,#fff);border-radius:10px;padding:4px 8px;min-width:0}
.inf small{display:block;color:var(--secondary-text-color);font-size:10px;line-height:12px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
.inf b{display:block;font-size:13px;font-weight:500;line-height:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.empty{padding:12px;color:var(--secondary-text-color);text-align:center}
@container (max-width:410px){.tiles{padding-left:10px;padding-right:10px}}
.tiles.compact .tile{gap:4px;padding:5px 0 5px 5px}
.tiles.compact .av{width:30px;height:30px;font-size:12px;border-width:3px}
.tiles.compact .av.ic ha-icon{--mdc-icon-size:18px}
.tiles.compact .name{font-size:13px}
.tiles.compact .pill{padding:0 6px;font-size:10.5px}
.tiles.compact .chev{width:16px}
.tiles.compact .chev svg{width:16px;height:16px}
.tiles.compact .sp{width:4px}
`;

class CompactPersonCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._open = null;
    this._pend = {};
    this._timers = {};
    this._maps = {};
    this._w = 0;
    this._layoutKey = '';
    this.shadowRoot.addEventListener('click', (e) => this._onClick(e));
    this.shadowRoot.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
  }

  static getStubConfig(_hass, entities) {
    return { people: (entities || []).filter((e) => e.startsWith('person.')).slice(0, 2) };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: 'pill_style', selector: { select: { mode: 'dropdown', options: [{ value: 'bright', label: 'Bright' }, { value: 'soft', label: 'Soft' }] } } },
        { name: 'hours_to_show', selector: { number: { min: 1, max: 48, mode: 'box' } } },
        { name: 'show_since', selector: { boolean: {} } },
        { name: 'show_distance', selector: { boolean: {} } },
        {
          name: 'people',
          selector: { object: { multiple: true, label_field: 'name', fields: { entity: { label: 'Person', required: true, selector: { entity: { domain: 'person' } } }, name: { label: 'Name', selector: { text: {} } } } } },
        },
        {
          name: 'toggles',
          selector: { object: { multiple: true, label_field: 'name', fields: { entity: { label: 'Toggle', required: true, selector: { entity: { domain: ['input_boolean', 'switch'] } } }, name: { label: 'Name', selector: { text: {} } }, icon: { label: 'Icon', selector: { icon: {} } } } } },
        },
      ],
      computeLabel: (s) => s.label || s.name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
    };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    const norm = (list, what) => (list || []).map((e, i) => {
      const o = typeof e === 'string' ? { entity: e } : e;
      if (!o || !o.entity) throw new Error(`${what}[${i}] needs an "entity".`);
      return o;
    });
    const people = norm(config.people, 'people');
    const toggles = norm(config.toggles || (config.toggle ? [config.toggle] : []), 'toggles');
    if (!people.length && !toggles.length) throw new Error('Add at least one entry under "people".');
    this._config = { pill_style: 'bright', hours_to_show: 2, show_since: true, show_distance: true, home_zone: 'zone.home', ...config, people, toggles };
    this._open = null;
    this._maps = {};
    this._render();
  }

  getCardSize() { return 2; }

  connectedCallback() {
    this._ro = new ResizeObserver(() => {
      this._w = Math.round(this.getBoundingClientRect().width);
      if (!this._config) return;
      const { cols, compact } = this._layout();
      const key = `${cols}-${compact}`;
      if (key !== this._layoutKey) { this._layoutKey = key; this._render(); }
    });
    this._ro.observe(this);
  }

  disconnectedCallback() { this._ro?.disconnect(); }

  _ids() { return [...this._config.people, ...this._config.toggles].map((e) => e.entity); }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    Object.values(this._maps).forEach((m) => { if (m.el) m.el.hass = hass; });
    if (!this._config) return;
    let changed = !old;
    this._ids().concat(this._config.home_zone).forEach((id) => {
      if (old && old.states[id] === hass.states[id]) return;
      changed = true;
      delete this._pend[id];
    });
    if (changed) this._render();
  }

  /* ---------- events ---------- */
  _onClick(e) {
    if (!this._hass) return;
    const x = e.target.closest('[data-x]');
    if (x) {
      e.stopPropagation();
      this._open = this._open === x.dataset.x ? null : x.dataset.x;
      this._render();
      return;
    }
    if (e.target.closest('.xp')) return;
    const tog = e.target.closest('[data-g]');
    if (tog) {
      const id = tog.dataset.g;
      const st = this._hass.states[id];
      if (!st || ['unavailable', 'unknown'].includes(st.state)) return;
      const on = this._pend[id] !== undefined ? this._pend[id] : st.state === 'on';
      this._hass.callService(id.split('.')[0], on ? 'turn_off' : 'turn_on', { entity_id: id });
      this._pend[id] = !on;
      clearTimeout(this._timers[id]);
      this._timers[id] = setTimeout(() => { delete this._pend[id]; this._render(); }, 5000);
      this._render();
      return;
    }
    const p = e.target.closest('[data-p]');
    if (p) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: p.dataset.p }, bubbles: true, composed: true }));
  }

  /* ---------- helpers ---------- */
  _unitIsMiles() { return this._hass?.config?.unit_system?.length === 'mi'; }

  _since(st) {
    const d = new Date(st.last_changed);
    if (Number.isNaN(d.getTime())) return null;
    const lang = this._hass?.locale?.language;
    const time = d.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
    if (days <= 0) return time;
    if (days === 1) return `Yesterday ${time}`;
    if (days < 7) return `${d.toLocaleDateString(lang, { weekday: 'short' })} ${time}`;
    return d.toLocaleDateString(lang, { month: 'short', day: 'numeric' });
  }

  _distance(st) {
    const zone = this._hass.states[this._config.home_zone];
    const lat = num(st.attributes.latitude);
    const lon = num(st.attributes.longitude);
    const zl = num(zone?.attributes?.latitude);
    const zo = num(zone?.attributes?.longitude);
    if ([lat, lon, zl, zo].some((v) => v === null)) return null;
    let d = haversineKm([zl, zo], [lat, lon]);
    if (this._unitIsMiles()) d *= 0.621371;
    return `${d >= 100 ? d.toFixed(0) : d.toFixed(1)} ${this._unitIsMiles() ? 'mi' : 'km'}`;
  }

  // Three tiles per row whenever they fit (a compact tile on narrower cards), two per row on very narrow ones.
  _layout() {
    const n = this._config.people.length + this._config.toggles.length;
    const w = this._w || 999;
    const max = this._config.columns || (w < 345 ? 2 : 3);
    const cols = Math.max(1, Math.min(n, max));
    return { cols, compact: cols >= 3 && w < 420 };
  }

  async _ensureMap(id) {
    const slot = this._maps[id] || (this._maps[id] = {});
    if (slot.el || slot.loading) return;
    slot.loading = true;
    try {
      const helpers = await window.loadCardHelpers();
      slot.el = await helpers.createCardElement({
        type: 'map', entities: [{ entity: id }], hours_to_show: this._config.hours_to_show, auto_fit: true, theme_mode: 'auto', aspect_ratio: '2:1',
      });
      slot.el.hass = this._hass;
    } catch (err) {
      slot.failed = true;
    }
    slot.loading = false;
    this._attachMap();
  }

  _attachMap() {
    const host = this.shadowRoot.querySelector('.mapslot');
    if (!host || !this._open) return;
    const slot = this._maps[this._open];
    if (slot?.el) { if (host.firstChild !== slot.el) { host.textContent = ''; host.appendChild(slot.el); } }
    else if (slot?.failed) host.textContent = 'Map unavailable';
    else host.textContent = 'Loading map…';
  }

  /* ---------- rendering ---------- */
  _panel(entityId, st) {
    const chips = [];
    if (this._config.show_since) { const s = this._since(st); if (s) chips.push(['Since', s]); }
    if (this._config.show_distance) { const d = this._distance(st); if (d) chips.push(['Distance', d]); }
    return `<div class="xp"><div class="mapslot" data-slot="${esc(entityId)}"></div>${chips.length ? `<div class="info">${chips.map(([l, v]) => `<div class="inf"><small>${l}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}</div>`;
  }

  _render() {
    const c = this._config;
    if (!c || !this._hass) return;
    const { cols, compact } = this._layout();
    const items = [];
    c.people.forEach((p) => {
      const st = this._hass.states[p.entity];
      if (!st) { items.push({ html: `<div class="tile"><div class="empty">${esc(p.entity)} not found</div></div>` }); return; }
      const a = st.attributes || {};
      const name = p.name || a.friendly_name || p.entity;
      const na = ['unavailable', 'unknown'].includes(st.state);
      const tone = na ? '' : st.state === 'home' ? 'home' : st.state === 'not_home' ? '' : 'zone';
      const label = na ? 'Unknown' : st.state === 'home' ? 'Home' : st.state === 'not_home' ? 'Away' : st.state;
      const pic = a.entity_picture ? `<img src="${esc(a.entity_picture)}" alt="">` : '';
      items.push({
        id: p.entity, st,
        html: `<div class="tile ${tone}" data-p="${esc(p.entity)}"><div class="av" style="--a:${colorFor(name)}">${esc((name.trim()[0] || '?').toUpperCase())}${pic}</div><div class="t"><div class="name">${esc(name)}</div><span class="pill">${esc(label)}</span></div><button class="chev ${this._open === p.entity ? 'open' : ''}" data-x="${esc(p.entity)}" aria-label="Show map">${ARROW}</button></div>`,
      });
    });
    c.toggles.forEach((tg) => {
      const st = this._hass.states[tg.entity];
      if (!st) { items.push({ html: `<div class="tile"><div class="empty">${esc(tg.entity)} not found</div></div>` }); return; }
      const na = ['unavailable', 'unknown'].includes(st.state);
      const on = !na && (this._pend[tg.entity] !== undefined ? this._pend[tg.entity] : st.state === 'on');
      const name = tg.name || st.attributes.friendly_name || tg.entity;
      items.push({
        html: `<div class="tile ${on ? 'on' : ''}" data-g="${esc(tg.entity)}"><div class="av ic"><ha-icon icon="${esc(tg.icon || st.attributes.icon || 'mdi:account-plus')}"></ha-icon></div><div class="t"><div class="name">${esc(name)}</div><span class="pill">${na ? 'Unavailable' : on ? 'On' : 'Off'}</span></div><span class="sp"></span></div>`,
      });
    });
    const out = [];
    items.forEach((it, i) => {
      out.push(it.html);
      const rowEnd = i % cols === cols - 1 || i === items.length - 1;
      if (rowEnd) {
        const open = items.slice(i - (i % cols), i + 1).find((x) => x.id && x.id === this._open);
        if (open) out.push(this._panel(open.id, open.st));
      }
    });
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card class="${c.pill_style === 'soft' ? '' : 'bright'}"><div class="tiles ${compact ? 'compact' : ''}" style="--cols:${cols}">${out.join('')}</div></ha-card>`;
    if (this._open) { this._attachMap(); this._ensureMap(this._open); }
  }
}

if (!customElements.get('compact-person-card')) customElements.define('compact-person-card', CompactPersonCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'compact-person-card',
  name: 'Compact Person Card',
  description: 'Person tiles with Home / Away / zone status, toggle tiles and an expandable map with recent location history.',
  preview: true,
});

console.info(`%c COMPACT-PERSON-CARD %c ${CARD_VERSION}`, 'color:white;background:blue;font-weight:700', 'color:blue;background:white;font-weight:700');
