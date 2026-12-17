const $ = s => document.querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => n == null ? '—' : '$' + n.toLocaleString(undefined, { maximumFractionDigits: 0 });

const VERDICTS = [['grail', 'Grail'], ['confirmed', 'Confirmed'], ['likely', 'Likely'], ['plans', 'Plans'], ['maybe', 'Maybe']];
const VERDICT_LABEL = Object.fromEntries(VERDICTS);

const FAMILIES = [
  ['Sawing & Cutting', [
    'Zig Zag Girl', 'Thin Model Sawing', 'Clearly Impossible', 'Table of Death', 'Buzz Saw',
    'Chainsaw Illusion', 'Sawing in Half', 'Mismade Girl', 'Wakeling Sawing', 'Bow Sawing',
    'Modern Art', 'Girl Without a Middle', 'Disecto', 'Head Chopper / Guillotine', 'Interlude',
  ]],
  ['Penetrations', [
    'Blade Box', 'Sword Box', 'Sword Basket', 'Basket of India', 'Chamber of Fu Manchu',
    'Spiker', 'Impaled', 'Dagger Chest', 'Indian Basket', 'Origami', 'Twister',
  ]],
  ['Appearances & Vanishes', [
    'Production Box', 'Square Circle', 'Crystal Casket', 'Shadow Box', 'Doll House',
    'Vanishing Cabinet', 'Arabian Tent', 'Pagoda', 'Elevator', 'Cremation',
    'Temple of Benares', 'Sands of Egypt',
  ]],
  ['Transpositions', [
    'Substitution Trunk', 'Costume Trunk', 'Tip Over Trunk', 'Quantum Leap',
    "Assistant's Revenge", 'Backstage',
  ]],
  ['Levitations & Suspensions', [
    'Asrah Levitation', 'Super X Levitation', 'Broom Suspension', 'Chair Suspension',
    'Aga Levitation', 'Levitation', 'Losander Floating Table',
  ]],
  ['Escapes', [
    "Lion's Cage", 'Water Torture Cell', 'Milk Can Escape', 'Packing Crate Escape', 'Straitjacket',
  ]],
];
const ILL_FAMILY = new Map(FAMILIES.flatMap(([f, names]) => names.map(n => [n, f])));
const FAMILY_ORDER = [...FAMILIES.map(([f]) => f), 'More illusions'];

const state = {
  verdict: new Set(['grail', 'confirmed', 'likely']),
  source: new Set(),
  deals: false, saved: false, forsale: true, jev: true,
  type: 'all', priceBand: '', fulfil: '', overseas: false,
  seeAll: null, gridLimit: 60, moreOpen: false,
  sort: 'deal', q: '', min: '', max: '',
  sources: {}, scanning: false, running: null,
  list: [], total: 0,
};

const ICONS = {
  crate: '<svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="7" width="30" height="26" rx="1"/><path d="M5 12h30M5 28h30M10 12v16M30 12v16M10 12l20 16M30 12L10 28"/></svg>',
  save: '<svg class="i" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2.5h8a.5.5 0 0 1 .5.5v10.5L8 10.5l-4.5 3V3a.5.5 0 0 1 .5-.5z"/></svg>',
  ext: '<svg class="i" width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5l7-7M5.5 4.5h6v6"/></svg>',
  close: '<svg class="i" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
};

/* ── Derived fields ────────────────────────────────── */
function family(l) {
  for (const ill of l.illusions || []) {
    const f = ILL_FAMILY.get(ill.name);
    if (f) return f;
  }
  const c = l.category || '';
  if (/levitation/i.test(c)) return 'Levitations & Suspensions';
  if (/escape/i.test(c)) return 'Escapes';
  if (/production|vanish|transposition/i.test(c)) return 'Appearances & Vanishes';
  if (/mutilation|cut-restored|sawing/i.test(c)) return 'Sawing & Cutting';
  return 'More illusions';
}

const KEEP_CAPS = new Set(['USA', 'UK', 'LED', 'II', 'III', 'IV', 'VI', 'ATA', 'DVD', 'VHS', 'PK']);
function cleanName(l) {
  if (l.illusions?.[0]?.name) {
    return l.illusions[0].name.replace(/\s*\/\s*Guillotine$/i, '');
  }
  let s = String(l.title || '')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F]/gu, '')
    .replace(/^\s*new\s+listing[:\s-]*/i, '')
    .replace(/\b(?:L@@K|WOW|FREE\s+SHIPPING|LOCAL\s+PICK\s*UP(?:\s+ONLY)?|NO\s+RESERVE|NR)\b/gi, '')
    .replace(/-\s*eBay\b/gi, '')
    .replace(/!{2,}|\*{2,}/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:|,•·]+|[\s\-–—:|,•·]+$/g, '')
    .trim();
  const letters = s.match(/[a-zA-Z]/g) || [];
  const upper = s.match(/[A-Z]/g) || [];
  if (letters.length && upper.length / letters.length > 0.6) {
    s = s.replace(/\b([A-Za-z][A-Za-z']*)\b/g, w => {
      const u = w.toUpperCase();
      if (KEEP_CAPS.has(u)) return u;
      return u[0] + u.slice(1).toLowerCase();
    });
  }
  if (s.length > 46) {
    const cut = s.slice(0, 45).replace(/\s+\S*$/, '').replace(/[\s\-–—:|,&/]+$/, '');
    s = (cut || s.slice(0, 45)) + '…';
  }
  return s || 'Stage Illusion';
}

function fulfil(l) {
  const t = [l.shipping, l.title, l.location].join(' ');
  if (/local pick-?up|pick-?up only|pickup only|pick up only|local pickup/i.test(t)) return 'Pickup';
  if (/freight/i.test(t)) return 'Ships freight';
  if (/free (shipping|delivery)/i.test(t)) return 'Free shipping';
  const m = String(l.shipping || '').match(/\$[\d,.]+/);
  if (m) return `Ships · ${m[0]}`;
  if (l.source === 'alibaba' || l.source === 'aliexpress') return 'Ships from China';
  return '';
}

const CL_CITIES = {
  newyork: 'New York', losangeles: 'Los Angeles', sandiego: 'San Diego', sfbay: 'SF Bay Area',
  lasvegas: 'Las Vegas', stlouis: 'St. Louis', kansascity: 'Kansas City', sanantonio: 'San Antonio',
  neworleans: 'New Orleans', saltlakecity: 'Salt Lake City', okc: 'Oklahoma City',
};
function place(l) {
  const loc = String(l.location || '').replace(/^(?:located\s+in|from)\s+/i, '').trim();
  if (loc) return loc.replace(/^United States$/i, 'USA');
  if (l.city) {
    const k = String(l.city).toLowerCase();
    return CL_CITIES[k] || (k[0].toUpperCase() + k.slice(1));
  }
  const c = l.category || '';
  if (/located-outside-the-usa/i.test(c)) return 'Outside USA';
  if (/located-inside-the-usa/i.test(c)) return 'USA';
  return '';
}

function overseas(l) {
  if (l.source === 'alibaba' || l.source === 'aliexpress') return true;
  if (/located-outside-the-usa/i.test(l.category || '')) return true;
  return /China|Canada|United Kingdom|\bUK\b|Germany|France|Italy|Spain|Australia|Japan|Netherlands|Mexico|Outside USA/i.test(place(l));
}

function logistics(l) {
  return [fulfil(l), place(l)].filter(Boolean).join(' · ');
}

function age(l) {
  if (!l.firstSeen) return l.stale ? 'not re-seen' : '';
  const days = Math.max(0, Math.floor((Date.now() - new Date(l.firstSeen).getTime()) / 864e5));
  const base = days < 1 ? 'Today'
    : days >= 60 ? `${Math.floor(days / 30)}mo`
    : days >= 14 ? `${Math.floor(days / 7)}w`
    : `${days}d`;
  return l.stale ? `${base} · not re-seen` : base;
}

const builder = l => l.builders?.[0]?.name || '';
const isNewThisWeek = l => Boolean(l.isNew || (l.firstSeen && (Date.now() - new Date(l.firstSeen).getTime()) <= 7 * 864e5));

/* ── Filter chips ──────────────────────────────────── */
const DEFAULT_VERDICTS = ['grail', 'confirmed', 'likely'];

function countMoreFilters() {
  let n = 0;
  if (state.min) n++;
  if (state.max) n++;
  if (state.source.size) n++;
  if (state.verdict.size !== DEFAULT_VERDICTS.length || DEFAULT_VERDICTS.some(v => !state.verdict.has(v))) n++;
  if (!state.forsale) n++;
  if (!state.jev) n++;
  return n;
}

function chips(host, items, set, onChange) {
  host.innerHTML = '';
  for (const [id, label] of items) {
    const on = set.has(id);
    const c = el('button', 'tog', esc(label));
    c.type = 'button';
    c.dataset.k = id;
    c.setAttribute('aria-pressed', String(on));
    c.onclick = () => {
      set.has(id) ? set.delete(id) : set.add(id);
      chips(host, items, set, onChange);
      onChange();
    };
    host.appendChild(c);
  }
}

function setChipState(btn, on) {
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(on));
  if (btn.id === 'f-more') btn.setAttribute('aria-expanded', String(on));
}

function syncBarChips() {
  document.querySelectorAll('#price-chips button').forEach(b => setChipState(b, b.dataset.price === state.priceBand));
  document.querySelectorAll('#fulfil-chips button').forEach(b => setChipState(b, b.dataset.fulfil === state.fulfil));
  setChipState($('#f-overseas'), state.overseas);
  setChipState($('#f-deals'), state.deals);
  setChipState($('#f-saved'), state.saved);
  const moreBtn = $('#f-more');
  setChipState(moreBtn, state.moreOpen);
  if (moreBtn) {
    const n = countMoreFilters();
    moreBtn.innerHTML = n > 0 ? `More filters <span class="n">${n}</span>` : 'More filters';
  }
  setChipState($('#f-forsale'), state.forsale);
  setChipState($('#f-jev'), state.jev);
}

function renderTypeChips(preTypeList) {
  const host = $('#type-chips');
  const counts = new Map();
  for (const l of preTypeList) {
    const f = family(l);
    counts.set(f, (counts.get(f) || 0) + 1);
  }
  host.innerHTML = '';
  const allBtn = el('button', 'tab', `All <span class="cnt">${preTypeList.length}</span>`);
  allBtn.type = 'button';
  allBtn.setAttribute('role', 'tab');
  allBtn.setAttribute('aria-selected', String(state.type === 'all'));
  allBtn.onclick = () => {
    state.type = 'all';
    state.seeAll = null;
    state.gridLimit = 60;
    render();
  };
  host.appendChild(allBtn);

  for (const fam of FAMILY_ORDER) {
    const cnt = counts.get(fam) || 0;
    if (cnt < 1 && state.type !== fam) continue;
    const on = state.type === fam;
    const btn = el('button', 'tab', `${esc(fam)} <span class="cnt">${cnt}</span>`);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(on));
    btn.onclick = () => {
      state.type = state.type === fam ? 'all' : fam;
      state.seeAll = null;
      state.gridLimit = 60;
      render();
    };
    host.appendChild(btn);
  }
}

/* ── Static mode ───────────────────────────────────── */
// Served from GitHub Pages there is no API. Fall back to a published snapshot and
// run the same filtering/sorting in the browser.
let SNAPSHOT = null;
let SNAP_WHEN = '';
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const toggleLocal = (key, id) => {
  const cur = lsGet(key);
  lsSet(key, cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]);
};

const RANKS = { grail: 5, confirmed: 4, likely: 3, plans: 2, maybe: 1, rejected: 0 };
function applyFilters(all) {
  const saved = new Set(lsGet('gir.saved')), hidden = new Set(lsGet('gir.hidden'));
  let out = all.filter(l => !hidden.has(l.id));
  if (state.saved) out = out.filter(l => saved.has(l.id));
  if (state.verdict.size) out = out.filter(l => state.verdict.has(l.verdict));
  if (state.source.size) out = out.filter(l => state.source.has(l.source));
  if (state.deals) out = out.filter(l => l.deal);
  if (state.forsale) out = out.filter(l => l.buyable !== false && l.offer !== 'lead');
  if (state.jev) out = out.filter(l => l.jev?.band !== 'not-stage');
  if (state.min) out = out.filter(l => (l.price ?? 0) >= +state.min);
  if (state.max) out = out.filter(l => l.price != null && l.price <= +state.max);
  if (state.q) {
    const rx = new RegExp(state.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    out = out.filter(l => rx.test(l.title) || rx.test(l.sourceLabel || ''));
  }
  const by = state.sort;
  out.sort((a, b) => {
    if (by === 'deal') return (b.deal?.score ?? -1) - (a.deal?.score ?? -1)
      || (RANKS[b.verdict] - RANKS[a.verdict]) || b.score - a.score;
    if (by === 'price-low') return (a.price ?? 9e9) - (b.price ?? 9e9);
    if (by === 'price-high') return (b.price ?? -1) - (a.price ?? -1);
    if (by === 'new') return Number(b.isNew) - Number(a.isNew) || b.score - a.score;
    return (RANKS[b.verdict] - RANKS[a.verdict]) || b.score - a.score;
  });
  return out.map(l => ({ ...l, saved: saved.has(l.id) }));
}

/* ── Data ──────────────────────────────────────────── */
async function load() {
  try {
    if (SNAPSHOT) {
      const l = applyFilters(SNAPSHOT.listings);
      state.list = l;
      state.total = l.length;
      render();
      return;
    }
    const p = new URLSearchParams({ sort: state.sort });
    if (state.verdict.size) p.set('verdict', [...state.verdict].join(','));
    if (state.source.size) p.set('source', [...state.source].join(','));
    if (state.deals) p.set('deals', '1');
    if (state.forsale) p.set('forsale', '1');
    if (state.jev) p.set('jev', '1');
    if (state.saved) p.set('saved', '1');
    if (state.q) p.set('q', state.q);
    if (state.min) p.set('min', state.min);
    if (state.max) p.set('max', state.max);
    const res = await fetch('/api/listings?' + p);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const r = await res.json();
    state.list = r.listings || [];
    state.total = r.total ?? state.list.length;
    render();
  } catch {
    renderError();
  }
}

function filterClient(list) {
  return list.filter(l => {
    if (state.priceBand === 'u1k' && !(l.price != null && l.price < 1000)) return false;
    if (state.priceBand === '1k-5k' && !(l.price != null && l.price >= 1000 && l.price <= 5000)) return false;
    if (state.priceBand === '5k+' && !(l.price != null && l.price >= 5000)) return false;
    if (state.fulfil === 'pickup' && fulfil(l) !== 'Pickup') return false;
    if (state.fulfil === 'ships') {
      const f = fulfil(l);
      if (!f.startsWith('Ships') && !f.startsWith('Free')) return false;
    }
    if (state.overseas && overseas(l)) return false;
    return true;
  });
}

function stats(list) {
  const head = $('#headline');
  const host = $('#stats');
  const whenHTML = SNAP_WHEN ? `<span class="when">${esc(SNAP_WHEN)}</span>` : '';
  if (!list.length) {
    head.innerHTML = 'Nothing on the bill';
    host.innerHTML = whenHTML;
    return;
  }
  const dealsList = list.filter(l => l.deal);
  const steals = dealsList.filter(l => l.deal.pct >= 40).length;
  const deals = dealsList.length;
  const fresh = list.filter(isNewThisWeek).length;
  const best = dealsList.reduce((m, l) => Math.max(m, l.deal.pct || 0), 0);

  const noun = list.length === 1 ? 'illusion' : 'illusions';
  const em = steals > 0
    ? `, <em>${steals} ${steals === 1 ? 'steal' : 'steals'}</em>`
    : deals > 0
      ? `, <em>${deals} under comps</em>`
      : '';
  head.innerHTML = `${list.length} ${noun} on the bill${em}`;

  const parts = [
    `<span><b>${deals}</b> under comps</span>`,
    `<span><b>${fresh}</b> new this week</span>`,
  ];
  if (best) parts.push(`<span>best <b>${best}%</b> under</span>`);
  if (whenHTML) parts.push(whenHTML);
  host.innerHTML = parts.join('');
}

/* ── Render: Sections & Wall ───────────────────────── */
const SECTION_LIMIT = 6;
const STEALS_LIMIT = 9;

function renderSkeletons() {
  const skel = '<div class="tk skel" aria-hidden="true"><div class="ph"></div><div class="body"><div class="bar" style="width:70%"></div><div class="bar" style="width:45%"></div><div class="bar" style="width:55%"></div></div><div class="stub"></div></div>';
  $('#stage').innerHTML = `<div class="wall">${skel.repeat(6)}</div>`;
}

function renderNotice(title, body) {
  const stage = $('#stage');
  stage.innerHTML = `<div class="notice"><h2>${esc(title)}</h2><p>${esc(body)}</p><button type="button" class="btn primary" id="empty-reset">Reset filters</button></div>`;
  stage.querySelector('#empty-reset').onclick = resetAll;
}

function renderError() {
  const stage = $('#stage');
  stage.innerHTML = '<div class="notice"><h2>The radar lost the house</h2><p>Could not load listings. Check that the server is running, then try again.</p><button type="button" class="btn primary">Try again</button></div>';
  stage.querySelector('button').onclick = () => {
    renderSkeletons();
    load();
  };
}

function renderSection({ key, title, sub, items, limit }) {
  const sec = el('section', 'sec');
  const head = el('div', 'sec-head');
  const info = el('div', '',
    `<h2>${esc(title)} <span class="cnt">${items.length}</span></h2>` +
    (sub ? `<p>${esc(sub)}</p>` : ''));
  head.appendChild(info);

  if (items.length > limit) {
    const seeAllBtn = el('button', 'link', `See all ${items.length}`);
    seeAllBtn.type = 'button';
    seeAllBtn.onclick = () => {
      state.seeAll = key;
      state.gridLimit = 60;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    head.appendChild(seeAllBtn);
  }

  const wall = el('div', 'wall');
  for (const l of items.slice(0, limit)) wall.appendChild(ticket(l));

  sec.append(head, wall);
  return sec;
}

function render() {
  syncBarChips();
  const preType = filterClient(state.list);
  stats(preType);
  renderTypeChips(preType);

  const filtered = state.type === 'all'
    ? preType
    : preType.filter(l => family(l) === state.type);

  const stage = $('#stage');
  stage.innerHTML = '';

  const inGrid = Boolean(state.q || state.type !== 'all' || state.seeAll);
  if (!inGrid) {
    const sections = [];
    const steals = filtered.filter(l => l.deal && l.deal.pct >= 40)
      .sort((a, b) => (b.deal?.score ?? 0) - (a.deal?.score ?? 0));
    if (steals.length) {
      sections.push({ key: 'steals', title: 'Steals', sub: 'Asking 40% or more under comps', items: steals, limit: STEALS_LIMIT });
    }
    const fresh = filtered.filter(isNewThisWeek);
    if (fresh.length) {
      sections.push({ key: 'new', title: 'New this week', sub: 'First seen in the last seven days', items: fresh, limit: SECTION_LIMIT });
    }
    const byFam = new Map();
    for (const l of filtered) {
      const f = family(l);
      if (!byFam.has(f)) byFam.set(f, []);
      byFam.get(f).push(l);
    }
    for (const fam of FAMILY_ORDER) {
      const items = byFam.get(fam);
      if (items?.length) sections.push({ key: fam, title: fam, sub: '', items, limit: SECTION_LIMIT });
    }
    if (!sections.length) {
      renderNotice('No seats match', 'Nothing on the bill fits these filters.');
      return;
    }
    const frag = document.createDocumentFragment();
    for (const s of sections) frag.appendChild(renderSection(s));
    stage.appendChild(frag);
    return;
  }

  let title, items;
  if (state.seeAll === 'steals') {
    title = 'Steals';
    items = filtered.filter(l => l.deal && l.deal.pct >= 40)
      .sort((a, b) => (b.deal?.score ?? 0) - (a.deal?.score ?? 0));
  } else if (state.seeAll === 'new') {
    title = 'New this week';
    items = filtered.filter(isNewThisWeek);
  } else if (state.seeAll) {
    title = state.seeAll;
    items = filtered.filter(l => family(l) === state.seeAll);
  } else if (state.type !== 'all') {
    title = state.type;
    items = filtered;
  } else {
    title = `Results for “${state.q}”`;
    items = filtered;
  }

  if (!items.length) {
    if (state.q) renderNotice(`No match for “${state.q}”`, 'Try a builder, an illusion or a shorter word.');
    else renderNotice('No seats match', 'Nothing on the bill fits these filters.');
    return;
  }

  const sec = el('section', 'sec');
  if (state.seeAll || state.q) {
    const back = el('button', 'link back', '← All sections');
    back.type = 'button';
    back.onclick = () => {
      state.seeAll = null;
      state.type = 'all';
      state.gridLimit = 60;
      if (state.q) {
        state.q = '';
        $('#q').value = '';
        load();
      } else {
        render();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    sec.appendChild(back);
  }

  const head = el('div', 'sec-head', `<div><h2>${esc(title)} <span class="cnt">${items.length}</span></h2></div>`);
  const wall = el('div', 'wall');
  for (const l of items.slice(0, state.gridLimit)) wall.appendChild(ticket(l));
  sec.append(head, wall);

  const remaining = items.length - state.gridLimit;
  if (remaining > 0) {
    const moreWrap = el('div', 'more-btn');
    const moreBtn = el('button', 'btn', `Show ${Math.min(60, remaining)} more`);
    moreBtn.type = 'button';
    moreBtn.onclick = () => { state.gridLimit += 60; render(); };
    moreWrap.appendChild(moreBtn);
    sec.appendChild(moreWrap);
  }

  stage.appendChild(sec);
}

/* ── Save & Hide actions ───────────────────────────── */
async function toggleSave(l) {
  l.saved = !l.saved;
  if (SNAPSHOT) {
    toggleLocal('gir.saved', l.id);
    return;
  }
  await fetch('/api/user/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: l.id }),
  });
}

async function hideListing(l) {
  if (SNAPSHOT) {
    toggleLocal('gir.hidden', l.id);
    return load();
  }
  await fetch('/api/user/hide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: l.id }),
  });
  await load();
}

/* ── Ticket & Price Stub ───────────────────────────── */
const isAuction = l => l.kind === 'auction' || l.kind === 'lot' || l.saleType === 'auction' || l.offer === 'auction';

function stubHTML(l) {
  const tag = (l.deal?.provisional || isAuction(l)) ? 'Current bid'
    : (l.deal && l.deal.pct >= 40) ? 'Steal'
    : l.deal ? 'Under comps'
    : 'Asking';

  const priceStr = l.price != null ? money(l.price) : '';
  const priceHTML = l.price != null
    ? `<div class="st-price${priceStr.length > 7 ? ' small' : ''}">${esc(priceStr)}</div>`
    : '<div class="st-price small">On request</div>';

  let metaHTML = '';
  if (l.deal) {
    const vs = l.deal.basis === 'typical new price'
      ? 'new'
      : (l.deal.comps ? `median of ${esc(l.deal.comps)} comps` : esc(l.deal.basis || 'comps'));
    metaHTML = `<div class="st-off">${esc(l.deal.pct)}% under</div>` +
      `<div class="st-vs">vs ${esc(money(l.deal.ref))} ${vs}</div>`;
  } else if (l.price != null) {
    metaHTML = '<div class="st-vs">No comp yet</div>';
  }

  return `<div class="st-tag">${esc(tag)}</div>${priceHTML}${metaHTML}`;
}

function ticket(l) {
  const tier = l.deal ? (l.deal.pct >= 40 ? 'steal' : 'deal') : '';
  const tk = el('article', tier ? `tk ${tier}` : 'tk');
  const name = cleanName(l);
  const priceLabel = l.price != null ? money(l.price) : 'Price on request';

  const stamps = [];
  if (isNewThisWeek(l)) stamps.push('<span class="stamp new">New</span>');
  if (isAuction(l)) stamps.push('<span class="stamp">Auction</span>');
  if (l.kind === 'lead' || l.offer === 'lead') stamps.push('<span class="stamp">Lead</span>');
  if (l.priceDropped) stamps.push('<span class="stamp cut">Price cut</span>');
  if (l.stale) stamps.push('<span class="stamp">Not re-seen</span>');
  const stampsHTML = stamps.length ? `<div class="stamps">${stamps.join('')}</div>` : '';

  const phHTML = l.image
    ? `<div class="ph"><img loading="lazy" decoding="async" src="${esc(l.image)}" alt=""><span class="none">${ICONS.crate}No photo</span></div>`
    : `<div class="ph empty"><span class="none">${ICONS.crate}No photo</span></div>`;

  const bld = builder(l);
  const bldHTML = bld ? `<div class="bld">${esc(bld)}</div>` : '';
  const log = logistics(l);
  const logHTML = log
    ? `<div class="lg">${esc(log)}</div>`
    : '<div class="lg dim">Pickup or shipping not listed</div>';
  const srcText = [l.sourceLabel || l.source, age(l)].filter(Boolean).join(' · ');
  const held = Boolean(l.saved);

  const hitBtn = el('button', 'hit');
  hitBtn.type = 'button';
  hitBtn.setAttribute('aria-label', `${name}, ${priceLabel}${l.deal ? `, ${l.deal.pct}% under comps` : ''}`);
  hitBtn.onclick = () => openSheet(l, hitBtn);

  tk.innerHTML = `${phHTML}<div class="body">${stampsHTML}<h3 class="nm">${esc(name)}</h3>${bldHTML}${logHTML}<div class="foot"><span class="src">${esc(srcText)}</span><button type="button" class="hold" aria-pressed="${held}" aria-label="${held ? 'Held' : 'Hold'}" title="Hold for later">${ICONS.save}</button></div></div><div class="stub">${stubHTML(l)}</div>`;
  tk.prepend(hitBtn);

  const imgEl = tk.querySelector('.ph img');
  if (imgEl) {
    imgEl.addEventListener('error', () => {
      imgEl.parentElement.classList.add('empty');
      imgEl.remove();
    }, { once: true });
  }

  const holdBtn = tk.querySelector('.hold');
  holdBtn.onclick = async e => {
    e.stopPropagation();
    await toggleSave(l);
    holdBtn.setAttribute('aria-pressed', String(Boolean(l.saved)));
    holdBtn.setAttribute('aria-label', l.saved ? 'Held' : 'Hold');
    if (state.saved && !l.saved) load();
  };

  return tk;
}

/* ── Detail Sheet ──────────────────────────────────── */
let lastTrigger = null;

function openSheet(l, triggerEl) {
  lastTrigger = triggerEl || null;
  const sheet = $('#sheet');
  const tier = l.deal ? (l.deal.pct >= 40 ? 'steal' : 'deal') : '';
  const fam = family(l);
  const verdictLabel = VERDICT_LABEL[l.verdict] || l.verdict || '';
  const name = cleanName(l);
  const log = logistics(l) || 'Pickup or shipping not listed';

  const flags = [];
  if (l.isNew) flags.push('New');
  if (l.priceDropped) flags.push('Price cut');
  if (l.stale) flags.push('Not re-seen');
  if (l.jev?.band === 'review') flags.push('Jev unsure');
  if (l.jev?.band === 'not-stage') flags.push('Jev: not stage');

  const mediaHTML = l.image
    ? `<div class="sh-media"><img decoding="async" src="${esc(l.image)}" alt="${esc(name)}"><span class="none">${ICONS.crate}No photo</span></div>`
    : `<div class="sh-media empty"><span class="none">${ICONS.crate}No photo</span></div>`;

  const rows = [
    ['Source', l.sourceLabel || l.source || '—'],
    ['Builder(s)', (l.builders || []).map(b => b.name).join(', ') || '—'],
    ['Illusions', (l.illusions || []).map(i => i.name).join(', ') || '—'],
    ['Provenance', (l.provenance || []).length ? l.provenance.map(p => `ex ${p}`).join(', ') : '—'],
    ['First seen', l.firstSeen ? new Date(l.firstSeen).toLocaleDateString() : '—'],
    ['Last seen', l.lastSeen ? new Date(l.lastSeen).toLocaleDateString() : '—'],
    ['Flags', flags.length ? flags.join(' · ') : '—'],
  ].filter(([k, v]) => k === 'Source' || v !== '—');

  const held = Boolean(l.saved);
  sheet.innerHTML = `<div class="sh${tier ? ' ' + tier : ''}">
    <button type="button" class="sh-close" aria-label="Close">${ICONS.close}</button>
    <div class="sh-main">
      ${mediaHTML}
      <div class="sh-info">
        <div class="sh-fam">${esc(fam)}${verdictLabel ? ` · ${esc(verdictLabel)}` : ''}</div>
        <h2 class="sh-title" id="sh-title">${esc(name)}</h2>
        <p class="sh-log">${esc(log)}</p>
        <p class="sh-raw"><span>As listed</span>${esc(l.title)}</p>
        <dl class="kv">
          ${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
        </dl>
        <div class="sh-act">
          <a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener">Open listing ${ICONS.ext}</a>
          <button type="button" class="btn" id="sheet-save" aria-pressed="${held}">${ICONS.save}<span>${held ? 'Held' : 'Hold'}</span></button>
          <button type="button" class="btn hide" id="sheet-hide">Hide this listing</button>
        </div>
      </div>
    </div>
    <aside class="sh-stub" aria-label="Price">
      ${stubHTML(l)}
      ${l.deal?.provisional ? '<div class="st-vs">Live auction: the bid will climb.</div>' : ''}
      <div class="serial">No. ${esc(l.id)}</div>
    </aside>
  </div>`;

  const imgEl = sheet.querySelector('.sh-media img');
  if (imgEl) {
    imgEl.addEventListener('error', () => {
      imgEl.parentElement.classList.add('empty');
      imgEl.remove();
    }, { once: true });
  }

  sheet.querySelector('.sh-close').onclick = () => sheet.close();
  const saveBtn = sheet.querySelector('#sheet-save');
  saveBtn.onclick = async () => {
    await toggleSave(l);
    saveBtn.querySelector('span').textContent = l.saved ? 'Held' : 'Hold';
    saveBtn.setAttribute('aria-pressed', String(Boolean(l.saved)));
    render();
  };
  sheet.querySelector('#sheet-hide').onclick = async () => {
    sheet.close();
    await hideListing(l);
  };

  if (!sheet.open) sheet.showModal();
  sheet.querySelector('.sh-close').focus({ preventScroll: true });
  sheet.querySelector('.sh-main').scrollTop = 0;
}

/* ── Source health ─────────────────────────────────── */
function health(h) {
  const host = $('#health');
  host.innerHTML = '';
  for (const [id, meta] of Object.entries(state.sources)) {
    const s = h?.[id];
    const cls = state.running === id ? 'run' : (s?.status || 'idle');
    const n = el('div', 'src-row');
    n.innerHTML = `<i class="dot ${esc(cls)}"></i><b>${esc(meta.label)}</b>` +
      (s ? `<span class="n">${esc(s.raw ?? 0)}</span>` : '') +
      (s?.note ? `<span class="note" title="${esc(s.note)}">${esc(s.note)}</span>` : '') +
      (s?.manualUrl && s.status !== 'ok' ? `<a href="${esc(s.manualUrl)}" target="_blank" rel="noopener">Open</a>` : '');
    host.appendChild(n);
  }
}

const MANUAL = [
  ['Alibaba · stage illusions', 'https://www.alibaba.com/trade/search?SearchText=stage+magic+illusion+props'],
  ['Alibaba · YW Power storefront', 'https://ywpower.en.alibaba.com/productgrouplist-959990819/Stage_Magic_Illusions.html'],
  ['Potter & Potter auctions', 'https://auction.potterauctions.com/auctions'],
  ['Used Magic Illusions (Facebook)', 'https://www.facebook.com/usedmagicillusions/'],
];
function manual() {
  $('#manual').innerHTML = '<span class="lbl">Open by hand</span>' +
    MANUAL.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ${ICONS.ext}</a>`).join('') +
    '<span class="n">Alibaba and Facebook need a signed-in browser, so these open in yours.</span>';
}

/* ── Scanning ──────────────────────────────────────── */
let scanNoticeTimer = null;

function flashScanMessage(msg) {
  clearTimeout(scanNoticeTimer);
  const bar = $('#scanbar');
  $('#scanlog').textContent = msg;
  bar.classList.add('on');
  bar.classList.remove('indet');
  scanNoticeTimer = setTimeout(() => {
    if (!state.scanning) bar.classList.remove('on');
  }, 6000);
}

function setScanning(on) {
  state.scanning = on;
  const bar = $('#scanbar');
  bar.classList.toggle('on', on);
  bar.classList.toggle('indet', on);
  $('#quick').disabled = on;
  $('#deep').disabled = on;
  if (!on) {
    state.running = null;
    $('#barfill').style.width = '0%';
  }
}

async function scan(deep) {
  if (state.scanning) return;
  clearTimeout(scanNoticeTimer);
  setScanning(true);
  $('#scanlog').textContent = deep
    ? 'Deep sweep starting. This takes several minutes.'
    : 'Quick scan starting…';
  try {
    const r = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deep }),
    });
    if (!r.ok) throw new Error('scan failed');
  } catch {
    setScanning(false);
    flashScanMessage('Could not start the scan. Is the server still running?');
  }
}

function events() {
  if (SNAPSHOT) return; // static build has no server to stream from
  const es = new EventSource('/api/events');
  let lastHealth = {};
  es.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.type === 'source:start') {
      state.running = d.source;
      $('#scanbar').classList.add('indet');
      $('#barfill').style.width = '0%';
      $('#scanlog').textContent = `Sweeping ${d.label}…`;
      health(lastHealth);
    }
    if (d.type === 'progress') {
      const label = state.sources[d.source]?.label || d.source;
      $('#scanbar').classList.remove('indet');
      $('#scanlog').textContent = `${label} · ${d.label} ${d.step}/${d.total}`;
      $('#barfill').style.width = Math.round(d.step / d.total * 100) + '%';
    }
    if (d.type === 'source:done') {
      lastHealth[d.source] = { ...(lastHealth[d.source] || {}), status: d.status, raw: d.raw, note: d.note };
      state.running = null;
      health(lastHealth);
    }
    if (d.type === 'done') {
      lastHealth = d.summary.health;
      health(lastHealth);
      $('#scanbar').classList.remove('indet');
      $('#barfill').style.width = '100%';
      $('#scanlog').textContent = `Swept ${d.summary.raw} listings, kept ${d.summary.kept} · ${(d.summary.ms / 1000).toFixed(0)}s`;
    }
    if (d.type === 'refresh') load();
    if (d.type === 'idle') setScanning(false);
    if (d.type === 'error') {
      setScanning(false);
      flashScanMessage('Error: ' + d.message);
    }
  };
  es.onerror = () => {};
}

/* ── Deep link: #l=<listing id> opens that listing's sheet (used by the deal emails) ── */
function openFromHash() {
  const m = location.hash.match(/^#l=(.+)$/);
  if (!m) return;
  const id = decodeURIComponent(m[1]);
  const l = (SNAPSHOT?.listings || state.list || []).find(x => x.id === id) || state.list.find(x => x.id === id);
  if (l) openSheet(l, null);
  else flashScanMessage('That listing is not in this snapshot yet. Refresh in a minute.');
}

function resetAll() {
  state.verdict = new Set(['grail', 'confirmed', 'likely']);
  state.source.clear();
  state.deals = state.saved = false;
  state.forsale = state.jev = true;
  state.type = 'all';
  state.priceBand = '';
  state.fulfil = '';
  state.overseas = false;
  state.seeAll = null;
  state.gridLimit = 60;
  state.sort = 'deal';
  state.q = state.min = state.max = '';
  $('#q').value = '';
  $('#min').value = '';
  $('#max').value = '';
  $('#sort').value = 'deal';
  syncBarChips();
  chips($('#verdicts'), VERDICTS, state.verdict, load);
  chips($('#sources'), Object.entries(state.sources).map(([k, v]) => [k, v.label]), state.source, load);
  load();
}

function syncTopOffset() {
  const top = $('#top');
  if (top) document.documentElement.style.setProperty('--top-h', top.offsetHeight + 'px');
}

/* ── Boot ──────────────────────────────────────────── */
(async function init() {
  renderSkeletons();
  let st;
  try {
    const r = await fetch('/api/state');
    if (!r.ok) throw new Error('no api');
    st = await r.json();
    SNAP_WHEN = 'Live from this Mac';
  } catch {
    // No server: published snapshot on GitHub Pages.
    try {
      const r = await fetch('./data.json');
      if (!r.ok) throw new Error('no snapshot');
      SNAPSHOT = await r.json();
    } catch {
      renderError();
      return;
    }
    st = { sources: SNAPSHOT.sources, health: SNAPSHOT.health, scanning: false };
    document.body.classList.add('static');
    const when = new Date(SNAPSHOT.generatedAt);
    SNAP_WHEN = `Snapshot swept ${when.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
    $('#scanlog').textContent = '';
  }
  state.sources = st.sources || {};
  health(st.health);
  chips($('#verdicts'), VERDICTS, state.verdict, load);
  chips($('#sources'), Object.entries(state.sources).map(([k, v]) => [k, v.label]), state.source, load);

  $('#quick').onclick = () => scan(false);
  $('#deep').onclick = () => scan(true);
  $('#sort').onchange = e => { state.sort = e.target.value; state.gridLimit = 60; load(); };
  let t;
  $('#q').oninput = e => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.q = e.target.value.trim();
      state.gridLimit = 60;
      load();
    }, 220);
  };
  $('#min').onchange = e => { state.min = e.target.value; state.gridLimit = 60; load(); };
  $('#max').onchange = e => { state.max = e.target.value; state.gridLimit = 60; load(); };

  document.querySelectorAll('#price-chips button').forEach(btn => {
    btn.onclick = () => {
      state.priceBand = btn.dataset.price;
      state.gridLimit = 60;
      render();
    };
  });
  document.querySelectorAll('#fulfil-chips button').forEach(btn => {
    btn.onclick = () => {
      state.fulfil = btn.dataset.fulfil;
      state.gridLimit = 60;
      render();
    };
  });

  $('#f-overseas').onclick = () => {
    state.overseas = !state.overseas;
    state.gridLimit = 60;
    render();
  };
  $('#f-more').onclick = () => {
    state.moreOpen = !state.moreOpen;
    $('#more').classList.toggle('hidden', !state.moreOpen);
    syncBarChips();
  };

  const toggle = (sel, key) => {
    $(sel).onclick = () => {
      state[key] = !state[key];
      state.gridLimit = 60;
      syncBarChips();
      load();
    };
  };
  toggle('#f-deals', 'deals');
  toggle('#f-saved', 'saved');
  toggle('#f-forsale', 'forsale');
  toggle('#f-jev', 'jev');

  $('#clear').onclick = resetAll;

  const sheet = $('#sheet');
  sheet.addEventListener('click', e => {
    if (e.target === sheet) sheet.close();
  });
  sheet.addEventListener('close', () => {
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  });

  manual();
  if (st.scanning) setScanning(true);
  events();
  syncTopOffset();
  addEventListener('resize', syncTopOffset);
  await load();
  openFromHash();
  addEventListener('hashchange', openFromHash);
})();
