/* Woon Match website. Plain JavaScript, no build step.
   Data: data/adverts.json and data/terms.json, made by build/build_data.py from the Woon Match package. */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = n => '€' + Math.round(n).toLocaleString('en-GB');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const fmtN = n => n.toLocaleString('en-GB');
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const fdate = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+dd} ${MONTHS[+m - 1]} ${y}`; };
const fmonth = d => { const [y, m] = d.split('-'); return `${MONTHS[+m - 1]} ${y}`; };

let ADS = [], AREAS = {}, TERMS = [], BYID = {};

/* ---------- evidence ---------- */
const EV = {
  stated:   ['Landlord-provided', 'The landlord filled in a field on Kamernet.'],
  predicted:['AI-estimated', 'A model read the advert text and chose a label.'],
  inferred: ['Derived from other details', 'A rule worked it out from other facts.'],
  hand:     ['Hand-labelled', 'One of us read the advert and labelled it.'],
  none:     ['Not specified in advert', 'This fact has not been provided in the cited source.'],
  official: ['Official data', 'Looked up in a government dataset by postcode.'],
};
const ev = (k, text) => `<span class="ev ev-${k}"><i></i>${esc(text || EV[k][0])}</span>`;

/* ---------- facts ---------- */
const TYPE = {room: 'Room', studio: 'Studio', apartment: 'Apartment', 'anti-squat': 'Anti-squat home', 'student residence': 'Student residence'};
const TYPES = {room: 'Rooms', studio: 'Studios', apartment: 'Apartments', apst: 'Apartments and studios'};
const FURN = {kaal: 'Kaal (bare)', gestoffeerd: 'Gestoffeerd (floors, curtains)', gemeubileerd: 'Gemeubileerd (furnished)'};
const LIVE = ['', 'Very insufficient', 'Clearly insufficient', 'Insufficient', 'Weak', 'Sufficient', 'Amply sufficient', 'Good', 'Very good', 'Excellent'];
const BLUES = ['', '#e9eef3', '#d3dee9', '#bccddf', '#a5bcd4', '#8fabc5', '#7799b6', '#5f84a5', '#456c91', '#1d4a73'];
const DIMS = [['housing_stock', 'Homes'], ['physical_environment', 'Physical environment'], ['facilities', 'Facilities'], ['social_cohesion', 'Social cohesion'], ['nuisance_and_safety', 'Nuisance and safety']];
const cost = a => a.total ?? a.rent;
const title = a => `${TYPE[a.t] || 'Home'} of ${a.m2} m²`;
const area = a => AREAS[a.pc] || {};
const hood = a => area(a).hood || 'Amsterdam';
const hoodShort = a => hood(a).split(';')[0].replace(/\s*\([^)]*\)/, '').trim();
const RENTTAG = {below: 'Below similar homes', within: 'Within the range of similar homes', above: 'Above similar homes'};
const rentTag = a => a.est ? `<span class="rent ${a.est[2]}">${RENTTAG[a.est[2]]}</span>` : '';
const peopleTxt = n => n == null ? null : n === 1 ? 'One person' : n >= 6 ? 'More than five people' : `Up to ${['', 'one', 'two', 'three', 'four', 'five'][n]} people`;
function whoFor(a) {
  const g = {any: 'any gender', mixed: 'any gender', woman: 'a woman', man: 'a man'}[a.gender];
  const [lo, hi] = a.age || [];
  const age = lo && hi ? `${lo} to ${hi}` : lo ? `${lo} or older` : hi ? `up to ${hi}` : '';
  const st = !a.status ? 'any status' : a.status.length >= 4 ? 'any status' : a.status.map(s => s.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1');
  return cap([g, age, st].filter(Boolean).join(', '));
}
function kbTxt(a) {
  const parts = {kitchen: a.kitchen, shower: a.shower, toilet: a.toilet};
  if (a.own === true) return 'Own kitchen, shower and toilet';
  const sh = Object.keys(parts).filter(k => parts[k] === 'shared'), ow = Object.keys(parts).filter(k => parts[k] === 'own');
  if (!sh.length && !ow.length) return null;
  return [sh.length ? 'Shared ' + sh.join(', ').replace(/, ([^,]*)$/, ' and $1') : '', ow.length ? 'own ' + ow.join(', ').replace(/, ([^,]*)$/, ' and $1') : ''].filter(Boolean).join('; ');
}
function stayTxt(a) {
  if (a.stay === 'temporary') return `Temporary, ${fdate(a.from)} to ${fdate(a.until)}`;
  return a.from ? `Long-term, from ${fdate(a.from)}, no end date` : 'Long-term, no end date';
}
const regTxt = r => r.v === 'possible' ? 'Possible' : r.v === 'not possible' ? 'Not possible' : 'Not mentioned';
const regEv = r => r.ev === 'none' ? 'none' : r.ev;

/* ---------- filters ---------- */
// test(advert, value) returns true (matches), false (conflicts) or null (the advert doesn't say)
const FD = {
  budget: {name: 'Budget', long: 'Budget, total per month', ev: 'inferred', desc: 'Rent plus service costs and utilities, when the advert lists them. Otherwise the rent.',
    opts: [['700', 'Up to €700'], ['900', 'Up to €900'], ['1200', 'Up to €1,200'], ['1500', 'Up to €1,500'], ['1800', 'Up to €1,800']], test: (a, v) => cost(a) <= +v, short: v => `Up to ${eur(v)} / month`},
  type: {name: 'Property type', ev: 'stated', opts: [['room', 'Room'], ['studio', 'Studio'], ['apartment', 'Apartment'], ['apst', 'Apartment or studio']],
    test: (a, v) => v === 'apst' ? (a.t === 'apartment' || a.t === 'studio') : a.t === v},
  reg: {name: 'Registration', ev: 'predicted', evText: 'Hand-labelled + AI', desc: 'Read from the advert text. Ask the landlord before relying on it.', unk: 'registration',
    opts: [['possible', 'Possible'], ['not possible', 'Not possible']], test: (a, v) => a.reg.v == null ? null : a.reg.v === v},
  stay: {name: 'Length of stay', ev: 'inferred', desc: 'Long-term means no stated end date or at least 12 months.', anyLabel: 'Any duration',
    opts: [['long-term', 'Long-term'], ['temporary', 'Temporary']], test: (a, v) => a.stay === v},
  intl: {name: 'International tenants', long: 'Open to internationals', ev: 'inferred', desc: 'Only when the advert says so in words.', unk: 'whether internationals are welcome',
    opts: [['yes', 'Welcome'], ['no', 'Not welcome']], test: (a, v) => a.intl == null ? null : (v === 'yes') === a.intl},
  furn: {name: 'Furnishing', ev: 'stated', unk: 'the furnishing', opts: Object.entries(FURN), test: (a, v) => a.furn == null ? null : a.furn === v},
  open: {name: 'Open to', ev: 'stated', desc: "Matches the landlord's stated gender, age and status. Not a promise of acceptance.", anyLabel: 'Anyone',
    opts: [['woman,27,Working', 'A woman, 27, working'], ['man,27,Working', 'A man, 27, working'], ['woman,22,Student', 'A woman, 22, student'], ['man,22,Student', 'A man, 22, student']],
    test: (a, v) => { const [g, age, st] = v.split(','); return FD.gender.test(a, g) && FD.age.test(a, age) && FD.status.test(a, st); }},
  people: {name: 'People moving in', ev: 'stated', unk: 'how many people', opts: [['1', 'One'], ['2', 'Two'], ['3', 'Three or more']],
    test: (a, v) => a.people == null ? null : a.people >= +v},
  live: {name: 'Area liveability', long: 'Area class (Leefbaarometer 2020)', ev: 'official', desc: 'Class for the postcode area in 2020. Not a safety guarantee.',
    opts: [['5', 'Sufficient or above'], ['6', 'Amply sufficient or above'], ['7', 'Good or above'], ['8', 'Very good or above'], ['9', 'Excellent']], test: (a, v) => (area(a).cls || 0) >= +v},
  kb: {name: 'Kitchen and bathroom', ev: 'inferred', unk: 'whether the kitchen and bathroom are shared', opts: [['kitchen', 'Own kitchen'], ['bath', 'Own bathroom'], ['both', 'Own kitchen and bathroom']],
    test: (a, v) => {
      if (v === 'kitchen') return a.kitchen == null ? null : a.kitchen === 'own';
      if (v === 'bath') return a.shower === 'shared' || a.toilet === 'shared' ? false : a.shower == null || a.toilet == null ? null : true;
      return a.own == null ? null : a.own; }},
  rentvs: {name: 'Rent vs similar homes', ev: 'predicted', desc: 'Compared with the AI-estimated range for similar homes.', unk: 'an estimate',
    opts: [['below', 'Below similar homes'], ['within', 'Within the range'], ['above', 'Above similar homes']], test: (a, v) => !a.est ? null : a.est[2] === v},
  dep: {name: 'Deposit (borg)', ev: 'stated', unk: 'the deposit', opts: [['500', 'Up to €500'], ['1000', 'Up to €1,000'], ['2000', 'Up to €2,000']], test: (a, v) => a.dep == null ? null : a.dep <= +v},
  size: {name: 'Size in m²', ev: 'stated', opts: [['10', '10 m² or more'], ['15', '15 m² or more'], ['25', '25 m² or more'], ['40', '40 m² or more'], ['60', '60 m² or more']], test: (a, v) => a.m2 == null ? null : a.m2 >= +v},
  energy: {name: 'Energy label', ev: 'stated', unk: 'the energy label', opts: [['A', 'A'], ['B', 'B or better'], ['C', 'C or better'], ['D', 'D or better']], test: (a, v) => a.energy == null ? null : a.energy <= v},
  from: {name: 'Available from', ev: 'stated', anyLabel: 'Any date', opts: ['2019-08', '2019-09', '2019-10', '2019-11', '2019-12', '2020-01', '2020-02', '2020-03', '2020-04'].map(m => [m, 'By ' + fmonth(m)]),
    test: (a, v) => a.from == null ? null : a.from.slice(0, 7) <= v},
  students: {name: 'Open to students', ev: 'inferred', unk: 'whether students can apply', opts: [['yes', 'Yes'], ['no', 'No']], test: (a, v) => a.students == null ? true : (v === 'yes') === a.students},
  gender: {name: 'Gender', ev: 'stated', opts: [['woman', 'A woman'], ['man', 'A man']], test: (a, v) => a.gender === 'any' || a.gender === 'mixed' || a.gender === v},
  age: {name: 'Age', ev: 'stated', opts: ['18', '22', '25', '27', '30', '35', '40'].map(x => [x, x + ' years old']), test: (a, v) => { const [lo, hi] = a.age || []; return (lo ?? 0) <= +v && +v <= (hi ?? 999); }},
  status: {name: 'Status', ev: 'stated', opts: [['Student', 'Student'], ['Working student', 'Working student'], ['Working', 'Working'], ['Looking for a job', 'Looking for a job']], test: (a, v) => !a.status || a.status.includes(v)},
  pets: {name: 'Pets', ev: 'stated', opts: [['yes', 'Allowed'], ['talk', 'Allowed or in overleg']], test: (a, v) => v === 'yes' ? a.pets === 'yes' : a.pets !== 'no'},
  mates: {name: 'Number of housemates', ev: 'stated', unk: 'the number of housemates', opts: [['0', 'None'], ['1', 'One'], ['2', 'Two'], ['3', 'Three or more']], test: (a, v) => a.mates == null ? null : +v === 3 ? a.mates >= 3 : a.mates === +v},
  matesG: {name: "Housemates' gender", ev: 'stated', unk: "the housemates' gender", opts: [['female', 'Women'], ['male', 'Men'], ['mixed', 'Mixed']], test: (a, v) => a.matesG == null ? null : a.matesG === v},
  lang: {name: 'Preferred language', ev: 'stated', unk: 'a language', opts: [['English', 'English'], ['Dutch', 'Dutch']], test: (a, v) => a.lang == null ? null : a.lang.includes(v)},
  nearby: {name: 'Nearby facilities mentioned', ev: 'hand', unk: 'nearby facilities (only 400 adverts are hand-labelled)', opts: [['yes', 'Yes']], test: a => a.nearby == null ? null : a.nearby},
  view: {name: 'View mentioned', ev: 'hand', unk: 'a view (only 400 adverts are hand-labelled)', opts: [['yes', 'Yes']], test: a => a.view == null ? null : a.view},
};
const SORT = [['cost', 'Lowest total cost'], ['-cost', 'Highest total cost'], ['size', 'Largest first']];
const DEFAULT_BAR = ['budget', 'type', 'reg', 'stay', 'intl', 'furn'];
const GROUPS = [
  ['Cost', ['budget', 'dep', 'rentvs']], ['Home', ['type', 'size', 'furn', 'kb', 'energy']], ['Contract', ['reg', 'stay', 'from']],
  ['Who it’s for', ['intl', 'students', 'gender', 'age', 'status', 'people', 'pets']], ['Household', ['mates', 'matesG', 'lang']], ['Area and surroundings', ['live', 'nearby', 'view']],
];
const PERSONAS = {
  lina: {name: 'Lina', tag: 'Lina · registration', who: 'an international student here for one year', set: {type: 'room', budget: '900', reg: 'possible', keep: 'reg'}, bar: ['budget', 'type', 'reg', 'stay', 'intl', 'furn']},
  sara: {name: 'Sara', tag: 'Sara · open to me', set: {type: 'room', stay: 'long-term', open: 'woman,27,Working', people: '1', live: '7', keep: 'people'}, bar: ['budget', 'type', 'stay', 'open', 'people', 'live']},
  daniel: {name: 'Daniel', tag: 'Daniel · for two', set: {type: 'apst', budget: '1800', people: '2', keep: 'people'}, bar: ['budget', 'type', 'people', 'kb', 'reg', 'rentvs']},
};

let F = {}; // current filters, from the URL
const keeps = () => new Set((F.keep || '').split(',').filter(Boolean));
const activeKeys = () => Object.keys(FD).filter(k => F[k]);
function evaluate(a) {
  const unknown = [];
  for (const k of activeKeys()) {
    const r = FD[k].test(a, F[k]);
    if (r === false) return {s: 'out'};
    if (r === null) { if (!keeps().has(k)) return {s: 'hidden', k}; unknown.push(k); }
  }
  return unknown.length ? {s: 'unknown', unknown} : {s: 'match'};
}
function searchHit(a, q) {
  if (!q) return true;
  const ql = q.toLowerCase().trim();
  return a.pc === ql || a.id === ql || hood(a).toLowerCase().includes(ql) || (a.text || '').toLowerCase().includes(ql);
}
function run() {
  const out = {match: [], unknown: [], hidden: 0, out: 0, searched: 0};
  for (const a of ADS) {
    if (!searchHit(a, F.q)) continue;
    out.searched++;
    const r = evaluate(a);
    if (r.s === 'match') out.match.push(a);
    else if (r.s === 'unknown') out.unknown.push([a, r.unknown]);
    else out[r.s === 'hidden' ? 'hidden' : 'out']++;
  }
  const s = F.sort || 'cost', key = s === 'size' ? a => -(a.m2 || 0) : s === '-cost' ? a => -cost(a) : a => cost(a);
  out.match.sort((x, y) => key(x) - key(y));
  out.unknown.sort((x, y) => key(x[0]) - key(y[0]));
  return out;
}

/* ---------- URL state ---------- */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return {parts: path.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs || ''))};
}
const qstr = o => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)); const s = p.toString(); return s ? '?' + s : ''; };
const archiveLink = o => '#/archive' + qstr(o);
const pq = () => F.p ? '?p=' + F.p : '';

/* ---------- compare (kept in this browser) ---------- */
const CMP = {get: () => { try { return JSON.parse(localStorage.getItem('wm-compare')) || []; } catch { return []; } },
  set: l => { localStorage.setItem('wm-compare', JSON.stringify(l.slice(-3))); paintCmp(); },
  has: id => CMP.get().includes(id),
  toggle: id => CMP.set(CMP.has(id) ? CMP.get().filter(x => x !== id) : [...CMP.get(), id])};
const paintCmp = () => { $('#cmpbtn').textContent = `Compare (${CMP.get().length})`; };

/* ---------- pages ---------- */
const app = () => $('#app');
const icon = {
  chev: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m12 12 4 4" stroke="currentColor" stroke-width="1.8"/></svg>',
  sliders: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.5"/><circle cx="5" cy="4" r="1.8" fill="#fff" stroke="currentColor" stroke-width="1.5"/><circle cx="11" cy="8" r="1.8" fill="#fff" stroke="currentColor" stroke-width="1.5"/><circle cx="7" cy="12" r="1.8" fill="#fff" stroke="currentColor" stroke-width="1.5"/></svg>',
  home: '<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><path d="M6 19 20 7l14 12v15H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M16 34v-9h8v9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

function pageHome() {
  const n = fmtN(ADS.length);
  const start = (p, img, h, t) => `<a class="start" href="${archiveLink({...PERSONAS[p].set, p})}"><div class="ill"><img src="img/${img}.png" alt=""></div><span class="tag persona" style="align-self:start">${PERSONAS[p].tag}</span><h3>${h} &nbsp;→</h3><p>${t}</p></a>`;
  const six = [
    ['Registration is a filter', 'Possible, not possible or not mentioned, on every advert.', ev('predicted')],
    ['Silent adverts stay visible', '“Not mentioned” is its own answer, shown in a separate group.', ev('none')],
    ['Every fact shows its source', 'Each fact carries one of six source labels.', ev('stated')],
    ['Dutch renting terms explained', 'Each term is defined once and linked from the advert.', ev('inferred')],
    ['The area in official terms', 'Liveability class and its breakdown per postcode area.', ev('official')],
    ['What similar homes ask', 'An estimated range for homes of this type, size and area.', ev('predicted')],
  ];
  app().innerHTML = `
  <section class="hero"><div class="wrap">
    <div class="hero-top"><div>
      <h1>Explore Amsterdam’s rental archive, with evidence for every fact</h1>
      <p>Explore ${n} Kamernet adverts from 2019–2020. Filter on the facts that matter, keep unknowns separate, and inspect each source. These homes are no longer available through this archive.</p>
    </div><img src="img/hero.png" alt="Canal houses, one window under a magnifying glass"></div>
    <form class="searchrow" id="homesearch" role="search">
      <label class="sr" for="hq">Search the archive</label>
      <input id="hq" type="search" placeholder="Postcode, area or a word from the advert">
      <button class="btn yellow">Search archive</button><a class="btn" href="#/filters">All filters</a>
    </form>
    <p style="font-weight:600">Or start from a common search</p>
    <div class="starts">
      ${start('lina', 'lina', 'A room where I can register', 'Registration sits in the advert text. We read it and make it a filter.')}
      ${start('sara', 'sara', 'A long-term room that is open to me', 'Filter on gender, age, status and length of stay, then check the area.')}
      ${start('daniel', 'daniel', 'A home for a couple', 'Keep the adverts that don’t say how many people, and see what similar homes ask.')}
    </div>
  </div></section>
  <section class="six"><div class="wrap"><h2>Six ways to understand an advert</h2><div class="sixgrid">
    ${six.map((s, i) => `<div><h3><span class="badge">${i + 1}</span>${s[0]}</h3><p>${s[1]}</p><div>${s[2]}</div></div>`).join('')}
  </div></div></section>`;
  $('#homesearch').onsubmit = e => { e.preventDefault(); location.hash = archiveLink({q: $('#hq').value.trim()}); };
}

/* ----- archive ----- */
let MAP = null, LAYER = null, openMenu = null, shown = {match: 12, unknown: 6};
function barKeys() {
  const base = F.p && PERSONAS[F.p] ? PERSONAS[F.p].bar : DEFAULT_BAR;
  return [...base, ...activeKeys().filter(k => !base.includes(k))];
}
function ddLabel(k) {
  const d = FD[k], v = F[k];
  if (!v) return d.anyLabel || 'Any';
  if (d.short) return d.short(v);
  return (d.opts.find(o => o[0] === v) || [, v])[1];
}
function menuHtml(k) {
  if (k === 'sort') return `<div class="menu right" role="dialog" aria-label="Sort results"><div class="mh"><b>Sort results</b></div><p class="md">Matches always come first, then adverts that don’t say.</p>
    ${SORT.map(o => `<label class="opt"><input type="radio" name="m-sort" value="${o[0]}" ${(F.sort || 'cost') === o[0] ? 'checked' : ''}>${o[1]}</label>`).join('')}<button class="btn yellow block" data-done style="margin-top:12px">Done</button></div>`;
  const d = FD[k];
  return `<div class="menu" role="dialog" aria-label="${esc(d.name)}"><div class="mh"><b>${esc(d.long || d.name)}</b>${ev(d.ev, d.evText)}</div>${d.desc ? `<p class="md">${esc(d.desc)}</p>` : '<div style="height:10px"></div>'}
    <label class="opt"><input type="radio" name="m-${k}" value="" ${!F[k] ? 'checked' : ''}>${esc(d.anyLabel || 'Any')}</label>
    ${d.opts.map(o => `<label class="opt"><input type="radio" name="m-${k}" value="${esc(o[0])}" ${F[k] === o[0] ? 'checked' : ''}>${esc(o[1])}</label>`).join('')}
    ${d.unk ? `<label class="toggle"><input type="checkbox" class="switch" data-keep="${k}" ${keeps().has(k) ? 'checked' : ''}>Keep adverts that don’t say, after matches</label>` : ''}
    <button class="btn yellow block" data-done style="margin-top:12px">Done</button></div>`;
}
function barHtml() {
  const dd = k => `<div class="dd" data-dd="${k}"><button class="ddb ${k !== 'sort' && F[k] ? 'on' : ''}" aria-expanded="${openMenu === k}"><span>${k === 'sort' ? 'Sort' : esc(FD[k].name)}<small>${k === 'sort' ? SORT.find(s => s[0] === (F.sort || 'cost'))[1] : esc(ddLabel(k))}</small></span>${icon.chev}</button>${openMenu === k ? menuHtml(k) : ''}</div>`;
  return barKeys().map(dd).join('') + dd('sort') + `<a class="ddb" href="#/filters${qstr(F)}" style="text-decoration:none;font-weight:600">${icon.sliders} All filters</a>`;
}
function keepsHtml() {
  const ks = activeKeys().filter(k => FD[k].unk);
  return ks.map(k => `<label class="toggle"><input type="checkbox" class="switch" data-keep="${k}" ${keeps().has(k) ? 'checked' : ''}><b>Include adverts that don’t say ${esc(FD[k].unk)}</b><span class="mute">${keeps().has(k) ? 'On. Shown after matches.' : 'Off. They are hidden.'}</span></label>`).join('');
}
function autoTitle() {
  if (!activeKeys().length) return F.q ? `Adverts matching “${esc(F.q)}”` : 'All archived homes';
  let t = F.type ? TYPES[F.type] : 'Homes';
  if (F.people === '2') t += ' for two';
  if (F.reg === 'possible') t += ' where you can register';
  if (F.reg === 'not possible') t += ' without registration';
  if (F.stay === 'long-term') t = 'Long-term ' + t[0].toLowerCase() + t.slice(1);
  if (F.open) t += ' open to ' + ddLabel('open').toLowerCase();
  if (F.live) t += ' in a ' + LIVE[F.live].toLowerCase() + ' area or better';
  if (F.budget) t += ' under ' + eur(F.budget);
  return t;
}
function cardFacts(a) {
  const out = [];
  const add = (k, v, e) => out.push(`<div>${esc(k)}${v}<div class="mute">${e}</div></div>`);
  const ks = activeKeys();
  if (ks.includes('people') || F.p === 'daniel') {
    if (a.people != null) add('', esc(a.people === 1 ? 'For 1 person' : `For ${a.people >= 6 ? 'more than 5' : a.people} people`), EV.stated[0]);
    else if (a.occW) add('', `Text: “${esc(a.occW)}”; confirm`, 'Occupancy field missing');
    else add('People: ', 'not specified', EV.none[0]);
  }
  if (ks.includes('reg') || F.p === 'lina' || !ks.length) add('Registration: ', regTxt(a.reg).toLowerCase(), a.reg.ev === 'none' ? EV.none[0] : EV[a.reg.ev][0]);
  if (ks.includes('open') || F.p === 'sara') add('', esc(whoFor(a)), EV.stated[0]);
  if (ks.includes('intl')) add('Internationals: ', a.intl == null ? 'not mentioned' : a.intl ? 'welcome' : 'not welcome', a.intl == null ? EV.none[0] : EV.inferred[0]);
  if (ks.includes('live') || F.p === 'sara') add('Area: ', LIVE[area(a).cls].toLowerCase(), EV.official[0]);
  if (a.est) add('Similar homes: ', `${eur(a.est[0])} to ${eur(a.est[1])}`, EV.predicted[0]);
  return out.slice(0, 4).join('');
}
function photo(a, big) {
  if (a.img) return `<img src="${a.img}" alt="AI-generated picture based on the advert text" loading="lazy">`;
  return big ? '' : `<div>${icon.home}No photo in the archive</div>`;
}
function card(a, unknown) {
  const kitchen = a.kitchen ? (a.kitchen === 'own' ? 'Own kitchen' : 'Shared kitchen') : '';
  const facts = [a.m2 + ' m²', a.furn ? cap(FURN[a.furn].split(' (')[0]) : '', kitchen].filter(Boolean).join(' · ');
  const p = a.total != null ? `${eur(a.total)} <small>/month, all in</small>` : `${eur(a.rent)} <small>/month rent</small>`;
  return `<article class="card" data-id="${a.id}">
    <div class="ph ${a.img ? '' : 'empty'}">${photo(a)}<div class="tags"><span class="tag ink">${esc(TYPE[a.t] || a.t)}</span><span class="tag">${a.stay === 'temporary' ? 'Temporary' : 'Long-term'}</span></div>${a.img ? '<span class="note">AI image, not a photo</span>' : ''}</div>
    <div class="cb"><span class="loc">${esc(hoodShort(a))}, ${a.pc}</span><h3>${esc(title(a))}</h3><span class="facts">${esc(facts)}</span>
      ${unknown ? `<span class="small"><span class="ev ev-none"><i></i>Doesn’t say ${esc(unknown.map(k => FD[k].unk.replace(/ \(.*/, '')).join(', '))}</span></span>` : ''}
      <div class="two">${cardFacts(a)}</div>
      <div>${rentTag(a)}</div>
      <div class="cfoot"><span class="small mute">${a.dep != null ? 'Deposit ' + eur(a.dep) : 'Deposit not stated'}</span><span class="price">${p}</span></div>
      <div class="cbtn"><a class="btn sm" href="#/advert/${a.id}${pq()}">View details</a><a class="btn sm yellow" href="#/apply/${a.id}${pq()}">Preview</a></div>
    </div></article>`;
}
function pageArchive() {
  app().innerHTML = `
  <section class="searchzone"><div class="wrap">
    <label class="h" for="aq">Search archive</label>
    <div class="searchbox">${icon.search}<input id="aq" type="search" placeholder="Postcode, area or a word from the advert" value="${esc(F.q || '')}"></div>
    <div class="bar" id="bar"></div>
    <div class="keeps" id="keeps"></div>
  </div></section>
  <div class="wrap results">
    <div id="res"></div>
    <aside class="side"><div style="position:relative"><div id="map" role="region" aria-label="Map of the adverts shown"></div><div class="mapnote"><b>Monthly cost · € /month</b><br>Pins mark the homes shown on the left, where Kamernet placed them.</div></div>
      <h3 style="margin-top:16px;font-weight:500">Area overview</h3><p class="small mute" style="margin-top:6px">Every postcode area has an official liveability class from the Leefbaarometer 2020. It is shown on each advert page; the map does not show it.</p></aside>
  </div>`;
  let t; $('#aq').oninput = e => { clearTimeout(t); t = setTimeout(() => { F.q = e.target.value; refresh(true); }, 200); };
  initMap(); refresh();
}
function setF(k, v) { if (v) F[k] = v; else delete F[k]; refresh(true); }
function setKeep(k, on) { const s = keeps(); on ? s.add(k) : s.delete(k); F.keep = [...s].join(','); refresh(true); }
function refresh(resetPaging) {
  if (resetPaging) shown = {match: 12, unknown: 6};
  history.replaceState(null, '', archiveLink(F));
  $('#bar').innerHTML = barHtml(); $('#keeps').innerHTML = keepsHtml();
  const r = run();
  const keepNames = activeKeys().filter(k => keeps().has(k));
  const tot = r.match.length + r.unknown.length;
  const unkPhrase = keepNames.length === 1 ? `don’t say ${FD[keepNames[0]].unk.replace(/ \(.*/, '')}` : 'don’t say something you filtered on';
  $('#res').innerHTML = `
    <h1>${autoTitle()}</h1>
    <p class="mute small">${fmtN(tot)} homes${r.unknown.length ? `: ${fmtN(r.match.length)} match, ${fmtN(r.unknown.length)} ${unkPhrase}` : ''}. From ${fmtN(ADS.length)} Kamernet adverts, July 2019 to March 2020.</p>
    <span class="pill">Matches first · ${SORT.find(s => s[0] === (F.sort || 'cost'))[1].toLowerCase()} within groups</span>
    <p class="small mute">Sources are labelled on every fact · About evidence in “<a href="#/labels">How we label adverts</a>”</p>
    ${!tot ? `<div class="empty-state" style="margin-top:24px"><h2>No adverts match</h2><p class="mute">${r.hidden ? `${fmtN(r.hidden)} adverts don’t say something you filtered on. Turn on “Include adverts that don’t say” to see them, or ` : ''}clear a filter.</p><a class="btn yellow" href="#/archive">Clear all filters</a></div>` : ''}
    ${r.match.length ? `<div class="group"><h2>${activeKeys().length ? 'Match your filters' : 'All adverts'}</h2><p>${fmtN(r.match.length)} homes${activeKeys().length ? ' where the landlord’s fields or our labels match every filter you set' : ''}.</p><div class="cards">${r.match.slice(0, shown.match).map(a => card(a)).join('')}</div>
      ${r.match.length > shown.match ? `<p style="margin-top:16px"><button class="btn yellow" data-more="match">Show more homes</button></p>` : ''}</div>` : ''}
    ${r.unknown.length ? `<div class="group"><h2>Doesn’t say ${keepNames.length === 1 ? esc(FD[keepNames[0]].unk.replace(/ \(.*/, '')) : ''}</h2><p>${fmtN(r.unknown.length)} homes kept because “Include adverts that don’t say” is on. Ask the landlord before you apply.</p><div class="cards">${r.unknown.slice(0, shown.unknown).map(x => card(x[0], x[1])).join('')}</div>
      ${r.unknown.length > shown.unknown ? `<p style="margin-top:16px"><button class="btn yellow" data-more="unknown">Show more homes</button></p>` : ''}</div>` : ''}
    ${(r.out || r.hidden) && activeKeys().length ? `<div class="excluded"><h2>Not shown</h2><p class="small mute">${r.out ? `${fmtN(r.out)} adverts say something that conflicts with your filters.` : ''} ${r.hidden ? `${fmtN(r.hidden)} adverts don’t say something you filtered on and are hidden; switch on “Include adverts that don’t say” to see them.` : ''}</p></div>` : ''}`;
  paintMap([...r.match.slice(0, shown.match), ...r.unknown.slice(0, shown.unknown).map(x => x[0])]);
}
function initMap() {
  if (!window.L) { $('#map').innerHTML = '<p class="small mute" style="padding:60px 20px;text-align:center">The map needs an internet connection.</p>'; return; }
  MAP = L.map('map', {scrollWheelZoom: false, zoomControl: false}).setView([52.36, 4.89], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19}).addTo(MAP);
  L.control.zoom({position: 'bottomleft'}).addTo(MAP);
  LAYER = L.layerGroup().addTo(MAP);
}
function paintMap(list) {
  if (!MAP) return;
  LAYER.clearLayers();
  const pts = [];
  for (const a of list) {
    if (a.lat == null) continue;
    const m = L.marker([a.lat, a.lon], {icon: L.divIcon({className: '', html: `<span class="pin" data-pin="${a.id}">${eur(cost(a))}</span>`, iconSize: [0, 0]}), title: title(a)});
    m.on('click', () => { location.hash = `#/advert/${a.id}${pq()}`; });
    m.addTo(LAYER); pts.push([a.lat, a.lon]);
  }
  setTimeout(() => MAP.invalidateSize(), 0);
  if (pts.length) MAP.fitBounds(pts, {padding: [30, 30], maxZoom: 14});
}
document.addEventListener('click', e => {
  const ddb = e.target.closest('.ddb');
  if (ddb && ddb.closest('[data-dd]')) { const k = ddb.closest('[data-dd]').dataset.dd; openMenu = openMenu === k ? null : k; $('#bar').innerHTML = barHtml(); const m = $('.menu input:checked'); if (m) m.focus(); return; }
  if (e.target.closest('[data-done]')) { openMenu = null; $('#bar').innerHTML = barHtml(); return; }
  const more = e.target.closest('[data-more]');
  if (more) { shown[more.dataset.more] += 12; refresh(); return; }
  if (openMenu && !e.target.closest('.menu')) { openMenu = null; if ($('#bar')) $('#bar').innerHTML = barHtml(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('.menu input[type=radio]')) { const k = t.name.slice(2); if (k === 'sort') { F.sort = t.value; refresh(); } else setF(k, t.value); return; }
  if (t.matches('[data-keep]') && $('#bar')) setKeep(t.dataset.keep, t.checked);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('term')) { e.preventDefault(); e.target.click(); } if (e.key === 'Escape' && openMenu) { openMenu = null; $('#bar').innerHTML = barHtml(); } });
document.addEventListener('mouseover', e => {
  const c = e.target.closest('.card'); $$('.pin.hl').forEach(p => p.classList.remove('hl'));
  if (c) { const p = $(`[data-pin="${c.dataset.id}"]`); if (p) p.classList.add('hl'); }
});

/* ----- all filters ----- */
function pageFilters() {
  const sel = k => { const d = FD[k]; return `<div class="frow2"><div><b>${esc(d.name)}</b>${ev(d.ev, d.evText)}</div><select data-f="${k}" class="${F[k] ? 'on' : ''}" aria-label="${esc(d.name)}"><option value="">${esc(d.anyLabel || 'Any')}</option>${d.opts.map(o => `<option value="${esc(o[0])}" ${F[k] === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`; };
  const box = ([g, ks]) => { const unk = ks.filter(k => FD[k].unk); return `<div class="fbox"><h2>${g}</h2>${ks.map(sel).join('')}${unk.length ? `<label class="check"><input type="checkbox" data-gkeep="${unk.join(',')}" ${unk.every(k => keeps().has(k)) ? 'checked' : ''}>Include unknowns in this group</label>` : ''}</div>`; };
  const col = [[GROUPS[0], GROUPS[3]], [GROUPS[1], GROUPS[4]], [GROUPS[2], GROUPS[5]]];
  app().innerHTML = `<div class="wrap"><a class="back" href="${archiveLink(F)}">‹ Back to results</a><h1>All filters</h1>
    <p class="mute" style="font-size:17px;margin:16px 0 24px;max-width:1100px">Choose a value for each filter. Each group’s “Include unknowns” keeps adverts that don’t state a selected fact in a separate group, but never keeps an advert that clearly conflicts with your choices. Unknown is not the same as no. Quiet area and quiet home are not labelled yet, so they are not filters here.</p>
    <div class="fgrid">${col.map(c => `<div class="fcol">${c.map(box).join('')}</div>`).join('')}</div>
    <div class="fend"><a class="btn" href="#/filters">Clear all</a><a class="btn yellow" id="showN" href="#"></a></div></div>`;
  const upd = () => { const r = run(); const n = r.match.length + r.unknown.length; $('#showN').textContent = `Show ${fmtN(n)} ${F.type === 'room' ? 'rooms' : 'homes'}`; $('#showN').href = archiveLink(F); history.replaceState(null, '', '#/filters' + qstr(F)); };
  app().onchange = e => {
    const t = e.target;
    if (t.dataset.f) { t.value ? F[t.dataset.f] = t.value : delete F[t.dataset.f]; t.classList.toggle('on', !!t.value); }
    if (t.dataset.gkeep) { const s = keeps(); t.dataset.gkeep.split(',').forEach(k => t.checked ? s.add(k) : s.delete(k)); F.keep = [...s].join(','); }
    upd();
  };
  upd();
}

/* ----- advert page ----- */
function quotes(a) {
  const q = [];
  if (a.reg.v && a.text) { const m = a.text.match(/[^.!?\n]*(registr|inschrij|BRP|register)[^.!?\n]*[.!?]?/i); if (m) q.push(m[0].trim()); }
  if (a.occW) q.push(a.occW);
  if (a.intlW) q.push(a.intlW);
  return q;
}
let TERMRE = null;
function termRegex() {
  if (TERMRE) return TERMRE;
  const labels = []; TERMS.forEach(t => [t.nl, ...t.alt].forEach(l => labels.push([l, t.id])));
  labels.sort((x, y) => y[0].length - x[0].length);
  TERMRE = {re: new RegExp('(^|[^a-zà-ÿ])(' + labels.map(l => l[0].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')(?=$|[^a-zà-ÿ])', 'gi'), map: Object.fromEntries(labels.map(l => [l[0].toLowerCase(), l[1]]))};
  return TERMRE;
}
function markText(a) {
  const text = a.text || '', ranges = [];
  for (const q of quotes(a)) { const i = text.toLowerCase().indexOf(q.toLowerCase()); if (i >= 0) ranges.push([i, i + q.length, 'q']); }
  const {re, map} = termRegex(); re.lastIndex = 0; let m;
  while ((m = re.exec(text))) { const s = m.index + m[1].length; ranges.push([s, s + m[2].length, 't', map[m[2].toLowerCase()]]); }
  ranges.sort((x, y) => x[0] - y[0]);
  let out = '', pos = 0;
  for (const r of ranges) {
    if (r[0] < pos) continue;
    out += esc(text.slice(pos, r[0]));
    const seg = esc(text.slice(r[0], r[1]));
    out += r[2] === 'q' ? `<span class="q">${seg}</span>` : `<span class="term" role="button" tabindex="0" data-term="${r[3]}">${seg}</span>`;
    pos = r[1];
  }
  return out + esc(text.slice(pos));
}
const termBox = id => { const t = TERMS.find(x => x.id === id); if (!t) return ''; return `<p class="small">Dutch term on this page</p><h3>${esc(t.nl)}</h3><p class="small">${esc(t.en)}. ${esc(t.def)}</p><p style="margin-top:10px"><a class="small" href="#/terms?t=${t.id}" style="font-weight:600">All renting terms →</a></p>`; };
function pageAdvert(id) {
  const a = BYID[id];
  if (!a) { app().innerHTML = `<div class="wrap page"><h1>This advert is not in the archive</h1><p style="margin-top:12px"><a href="#/archive">Back to the archive</a></p></div>`; return; }
  const ar = area(a), inCmp = CMP.has(a.id);
  const crow = (k, e, v, cls = '') => `<div class="crow ${cls}"><span class="l">${k} ${e}</span><b>${v}</b></div>`;
  const hc = (k, v, e, s) => `<div class="hcard"><span class="k">${k}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}<span>${e}</span></div>`;
  const kb = kbTxt(a);
  const people = a.people != null ? esc(peopleTxt(a.people)) : a.occW ? `Not specified in the landlord’s field. The text says “${esc(a.occW)}”: confirm` : 'Not specified';
  const firstTerm = a.terms?.[0] || (a.reg.v ? 'Inschrijving' : a.furn ? cap(a.furn) : 'Borg');
  const labelledBy = ['Landlord fields', 'rules', a.reg.ev === 'predicted' ? 'a model' : '', a.reg.ev === 'hand' ? 'hand labels' : '', a.est ? 'the rent model' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
  app().innerHTML = `<div class="wrap" style="padding-bottom:64px">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${archiveLink(F.p ? {...PERSONAS[F.p].set, p: F.p} : {})}">Find a home</a> › <span>${esc(TYPES[a.t] || 'Homes')}</span> › <span>${esc(hoodShort(a))}</span> › <span>${a.pc}</span></nav>
  <div class="ahead"><div><div class="tags"><span class="tag ink">${esc(TYPE[a.t])}</span><span class="tag">${a.stay === 'temporary' ? 'Temporary' : 'Long-term'}</span>${a.reg.v ? `<span class="tag">Registration ${a.reg.v}</span>` : ''}</div>
    <h1>${esc(title(a))}</h1><p class="mute" style="margin-top:6px">${esc(hood(a))}, postcode ${a.pc}${kb ? ' · ' + esc(kb) : ''}</p></div>
    <div><div class="bigprice">${a.total != null ? eur(a.total) : eur(a.rent)} /month</div><p class="small mute" style="text-align:right">${a.util ? 'Utilities included · rule-derived' : a.total != null ? 'Rent plus stated extra costs · rule-derived' : 'Rent only; extra costs not stated'}</p></div></div>
  <div class="agrid">
    <div>${a.img ? `<div class="aphoto"><img src="${a.img}" alt="AI-generated picture based on the advert text"><span class="note" style="position:absolute;right:12px;bottom:12px;background:var(--ink);color:#fff;border-radius:50px;padding:3px 10px;font-size:12px">AI image, not a photo</span></div>` : `<div class="nophoto"><h3>No property photo available</h3><p>Historical advert · original photos were not retained.<br>Use the facts and the original advert text below.</p></div>`}</div>
    <div class="stack">
      <div class="box"><h3>An advert, not a current offer</h3><p class="small mute">This archive contains text from 2019–2020. Photos are unavailable and the advert is offline.</p></div>
      <a class="btn yellow block" href="#/apply/${a.id}${pq()}">Preview application</a>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="addcmp">${inCmp ? 'Remove from compare' : 'Add to compare'}</button><span class="btn sm" style="cursor:default">Kamernet ${a.id}</span></div>
      <div class="box" id="this-advert"><h3>This advert</h3>
        <div class="kv"><span>Source</span><span>Kamernet</span></div><div class="kv"><span>Advert number</span><span>${a.id}</span></div>
        <div class="kv"><span>Online</span><span>${a.seen ? `${fdate(a.seen[0])} to ${fdate(a.seen[1])}, now offline` : '2019–2020, now offline'}</span></div>
        <div class="kv"><span>Labelled by</span><span>${esc(labelledBy)}</span></div>
        <p class="small mute" style="margin-top:8px">Historical proof of concept. Preview an application checklist; nothing is sent.</p></div>
    </div>
  </div>
  <nav class="tabs" aria-label="On this page"><a href="#costs" data-jump>Costs</a><a href="#highlights" data-jump>Highlights</a><a href="#who" data-jump>Who it’s for</a><a href="#words" data-jump>The advert, in the landlord’s words</a><a href="#area" data-jump>Area</a><a href="#this-advert" data-jump>This advert</a></nav>
  <div class="agrid" style="margin-top:8px">
  <div>
    <section class="blk" id="costs"><h2>Costs</h2>
      ${crow('Rent', ev('stated'), eur(a.rent))}
      ${crow('Gas, water, electricity (<span class="term" role="button" tabindex="0" data-term="GWL">g/w/l</span>)', a.util ? ev('stated') : ev('none'), a.util ? 'Included' : 'Not stated as included')}
      ${a.extra != null ? crow('Extra costs per month', ev('stated'), eur(a.extra)) : ''}
      ${crow(`Total per month <span class="small mute">${a.util ? 'Total = rent · utilities included' : a.total != null ? 'Total = rent + extra costs' : 'No total: we do not guess extra costs'}</span>`, a.total != null ? ev('inferred', 'rule-derived') : ev('none'), a.total != null ? eur(a.total) : 'Unknown', 'total')}
      ${a.est ? crow(`Similar homes ask <span class="small mute">AI-estimated from this home’s facts</span>`, rentTag(a), `${eur(a.est[0])} to ${eur(a.est[1])}`) : ''}
      ${crow('Deposit (<span class="term" role="button" tabindex="0" data-term="Borg">borg</span>)', a.dep != null ? ev('stated') : ev('none'), a.dep != null ? eur(a.dep) : 'Not stated')}
    </section>
    <section class="blk" id="highlights"><h2>Highlights</h2><div class="hgrid">
      ${hc('Registration', regTxt(a.reg), a.reg.ev === 'none' ? ev('none') : ev(a.reg.ev === 'hand' ? 'hand' : 'predicted'), a.reg.ev === 'predicted' ? `The model read the advert text (${Math.round(a.reg.p * 100)}% sure).` : a.reg.ev === 'hand' ? 'One of us read this advert.' : 'Neither our word rule nor the model found it in the text.')}
      ${hc('Length of stay', esc(stayTxt(a)), ev('inferred'), 'From the dates the landlord gave.')}
      ${hc('Kitchen and bathroom', esc(kb || 'Not stated'), kb ? ev('inferred') : ev('none'))}
      ${hc('Furnishing', a.furn ? `<span class="term" role="button" tabindex="0" data-term="${cap(a.furn)}">${cap(a.furn)}</span> (${FURN[a.furn].split('(')[1].replace(')', '')})` : 'Not stated', a.furn ? ev('stated') : ev('none'))}
      ${hc('Available from', a.from ? fdate(a.from) : 'Not stated', ev(a.from ? 'stated' : 'none'))}
      ${hc('Pets', {yes: 'Allowed', no: 'Not allowed', 'by agreement': 'In overleg (by agreement)'}[a.pets], ev('stated'))}
      ${a.energy ? hc('Energy label', a.energy, ev('stated')) : ''}
      ${a.nearby != null ? hc('Nearby facilities mentioned', a.nearby ? 'Yes' : 'Not mentioned', ev(a.nearby ? 'hand' : 'none')) : ''}
      ${a.view != null ? hc('View mentioned', a.view ? 'Yes' : 'Not mentioned', ev(a.view ? 'hand' : 'none')) : ''}
    </div></section>
    <section class="blk" id="who"><h2>Who it’s for</h2><div class="hgrid">
      ${hc('Who it’s for', esc(whoFor(a)), ev('stated'))}
      ${hc('People moving in', people, a.people != null ? ev('stated') : ev('none', a.occW ? 'Structured field missing' : undefined))}
      ${hc('Open to internationals', a.intl == null ? 'Not mentioned' : a.intl ? 'Welcome' : 'Not welcome', a.intl == null ? ev('none') : ev('inferred'), a.intlW ? `The advert says “${esc(a.intlW)}”.` : '')}
      ${hc('Open to students', a.students == null ? 'Yes, any status' : a.students ? 'Yes' : 'No', a.students == null ? ev('stated') : ev('inferred'))}
      ${a.mates != null ? hc('Housemates', a.mates === 0 ? 'None' : `${a.mates}${a.matesG ? ', ' + {female: 'women', male: 'men', mixed: 'mixed'}[a.matesG] : ''}`, ev('stated')) : ''}
      ${a.lang ? hc('Preferred language', esc(a.lang.split('; ').length > 6 ? 'Many languages' : a.lang.replace(/; /g, ', ')), ev('stated')) : ''}
    </div></section>
    <section class="original" id="words"><h2>The advert, in the landlord’s words</h2><div class="txt">${markText(a)}</div>
      <p class="small mute" style="margin-top:12px">Original archived text. <span class="q">Red words</span> are the words our labels rely on; dotted words are Dutch renting terms. Compare them with the source-labelled facts above.</p></section>
  </div>
  <div class="stack" style="position:sticky;top:96px">
    <div class="box" id="area"><h3>Area</h3>
      <div class="kv"><span>Postcode area</span><span>${a.pc}</span></div>
      <div class="kv"><span>Neighbourhood</span><span>${esc(hood(a))}</span></div>
      <div class="kv"><span>Liveability class (2020)</span><span>${LIVE[ar.cls]}</span></div>
      <div class="scale" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i style="--c:${BLUES[i]}" class="${i === ar.cls ? 'on' : ''}"></i>`).join('')}</div>
      <div class="scalelab"><span>Very insufficient</span><span>${LIVE[ar.cls]}: ${ar.cls} of 9</span><span>Excellent</span></div>
      <div class="kv" style="margin-top:8px"><span>Compared with the Dutch average</span><span>${cap(ar.vs)}</span></div>
      ${DIMS.map(([k, n]) => `<div class="kv"><span>${n}</span><span>${cap(ar.dims[k])}</span></div>`).join('')}
      <p class="small mute" style="margin-top:8px">${ev('official')} Looked up by postcode: class and breakdown from the Leefbaarometer 2020, neighbourhood names from CBS.</p></div>
    <div class="termbox" id="termbox">${termBox(firstTerm)}</div>
  </div></div></div>`;
  $('#addcmp').onclick = () => { CMP.toggle(a.id); $('#addcmp').textContent = CMP.has(a.id) ? 'Remove from compare' : 'Add to compare'; };
}
document.addEventListener('click', e => {
  const t = e.target.closest('.term');
  if (t && $('#termbox')) { $$('.term.on').forEach(x => x.classList.remove('on')); t.classList.add('on'); $('#termbox').innerHTML = termBox(t.dataset.term); }
  const j = e.target.closest('[data-jump]');
  if (j) { e.preventDefault(); document.getElementById(j.getAttribute('href').slice(1))?.scrollIntoView({behavior: 'smooth'}); }
});

/* ----- application preview ----- */
function confirmList(a, persona) {
  const items = [];
  if ((persona === 'daniel' || F.people === '2') && a.people == null) items.push(['People moving in', a.occW ? `Field missing; text says “${a.occW}”` : 'Field missing', ev('none', 'Structured field missing'),
    a.occW ? `The text says “${a.occW}”, although the occupancy field is empty. Could you confirm that two people may live here?` : 'The advert does not say how many people can live here. Could you confirm that two people may live here?']);
  if ((persona === 'daniel' || F.people === '2') && a.people === 1) items.push(['People moving in', 'The landlord’s field says one person', ev('stated'), 'The advert says one person. Would you consider a couple?']);
  if (a.reg.v === 'possible') items.push(['Registration', `Possible (${a.reg.ev === 'hand' ? 'hand-labelled' : 'AI-estimated'})`, ev(a.reg.ev), 'The advert says registration is possible. Could you confirm that I can register at this address?']);
  else if (a.reg.v === 'not possible') items.push(['Registration', `Not possible (${a.reg.ev === 'hand' ? 'hand-labelled' : 'AI-estimated'})`, ev(a.reg.ev), 'The advert also says registration is not possible. Could you confirm that?']);
  else items.push(['Registration', 'Not mentioned', ev('none'), 'The advert does not mention registration. Can I register with the municipality at this address?']);
  if (a.total == null) items.push(['Total per month', 'Extra costs not stated', ev('none'), 'The advert does not list what comes on top of the rent. What are the monthly costs for gas, water, electricity and service costs?']);
  if (persona === 'lina' && a.intl == null) items.push(['Open to internationals', 'Not mentioned', ev('none'), 'I am an international student. Is that a problem for you?']);
  if (a.dep == null) items.push(['Deposit', 'Not stated', ev('none'), 'How much is the deposit (borg)?']);
  if (a.terms?.includes('Kijkavond')) items.push(['Viewing', 'The advert mentions a kijkavond', ev('inferred'), 'When is the viewing evening, and can I come?']);
  return items;
}
function draftFor(a, persona) {
  const P = PERSONAS[persona];
  const what = `your ${(TYPE[a.t] || 'home').toLowerCase()} (Kamernet ${a.id})`;
  const intro = persona === 'daniel' ? `My partner and I are interested in ${what}.` : persona === 'sara' ? `I am 27 and working, and I am interested in ${what}.` : persona === 'lina' ? `I am an international student here for one year, and I am interested in ${what}.` : `I am interested in ${what}.`;
  const qs = confirmList(a, persona).slice(0, 3).map(i => i[3]);
  return `Hello,\n\n${intro}\n\n${qs.join('\n\n')}\n\nThank you,\n${P ? P.name : '[Your name]'}`;
}
function pageApply(id) {
  const a = BYID[id]; if (!a) return pageAdvert(id);
  const persona = F.p, key = 'wm-draft-' + id + '-' + (persona || '');
  const draft = sessionStorage.getItem(key) || draftFor(a, persona);
  const fr = (k, v, e) => `<div class="frow"><div><div class="k">${k}</div><div class="v">${v}</div></div>${e}</div>`;
  const known = [fr('Total per month', a.total != null ? `${eur(a.total)}${a.util ? ', utilities included' : ''}` : `${eur(a.rent)} rent; extra costs not stated`, a.total != null ? ev('inferred') : ev('none')),
    a.est ? fr('Similar homes ask', `${eur(a.est[0])} to ${eur(a.est[1])}`, ev('predicted')) : '', fr('Length of stay', esc(stayTxt(a)), ev('inferred')),
    fr('Registration', regTxt(a.reg), a.reg.ev === 'none' ? ev('none') : ev(a.reg.ev)), fr('Who it’s for', esc(whoFor(a)), ev('stated'))];
  const conf = confirmList(a, persona).filter(i => !i[2].includes('ev-stated') || i[0] === 'People moving in');
  app().innerHTML = `<div class="wrap"><a class="back" href="#/advert/${a.id}${pq()}">‹ Back to the advert</a>
  <h1>Application preview · nothing is sent</h1><p class="mute" style="font-size:17px;margin:14px 0 22px">${esc(title(a))}, ${esc(hoodShort(a))} · ${a.total != null ? eur(a.total) + ' /month, all in' : eur(a.rent) + ' /month rent'}</p>
  <div class="apply"><div class="stack" style="gap:16px">
    <div class="panel"><h2>What this advert tells you</h2><p class="sub">Each fact shows where it comes from.</p>${known.join('')}</div>
    <div class="panel"><h2>Details to confirm with the landlord</h2><p class="sub">Missing fields and labels read from the text are worth checking before you rely on them.</p>${conf.map(i => fr(i[0], esc(i[1]), i[2])).join('') || '<p class="small mute">Nothing important is missing.</p>'}</div>
  </div>
  <div class="panel"><h2>Your draft message</h2><p class="sub">Review and edit before using this draft.${persona ? ' Personal details come from the search you started from.' : ''}</p>
    <label class="sr" for="draft">Draft message</label><textarea id="draft" class="draft">${esc(draft)}</textarea>
    <a class="btn yellow block" href="#/sent/${a.id}${pq()}" id="prev">Preview message</a>
    <p class="small mute" style="margin-top:12px">Simulation only · the advert is offline. No message is sent and no information is shared with Kamernet.</p></div></div></div>`;
  $('#draft').oninput = e => sessionStorage.setItem(key, e.target.value);
  $('#prev').onclick = () => sessionStorage.setItem(key, $('#draft').value);
}
function pageSent(id) {
  const a = BYID[id]; if (!a) return pageAdvert(id);
  const key = 'wm-draft-' + id + '-' + (F.p || '');
  const draft = sessionStorage.getItem(key) || draftFor(a, F.p);
  app().innerHTML = `<div class="wrap page" style="max-width:1200px"><h1>Message preview · nothing sent</h1><p style="margin:14px 0 22px">This is a simulation for an offline historical advert. Nothing has been sent or shared with Kamernet.</p>
    <h2 style="font-weight:500;margin-bottom:14px">Your draft</h2><div class="panel" style="white-space:pre-line;max-width:680px;border-color:var(--ink);font-size:14px">${esc(draft)}</div>
    <div class="stack" style="margin-top:20px"><a class="btn yellow block" href="#/apply/${id}${pq()}">Back to edit this draft</a><a class="btn block" href="#/advert/${id}${pq()}">Back to the advert</a></div></div>`;
}

/* ----- compare ----- */
function pageCompare() {
  const list = CMP.get().map(id => BYID[id]).filter(Boolean);
  const row = (k, v, s) => `<div class="row"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  app().innerHTML = `<div class="wrap page"><h1>Compare archived adverts</h1><p style="margin:16px 0 28px">Compare known facts and unanswered questions side by side. Sources describe origin, not certainty. These are historical adverts, not available offers.</p>
  ${!list.length ? `<div class="empty-state"><h2>Nothing to compare yet</h2><p class="mute">Open an advert and choose “Add to compare”. You can compare up to three.</p><a class="btn yellow" href="#/archive">Go to the archive</a></div>` : `<div class="cmp">${list.map(a => `<div class="cmpcard"><p class="small" style="font-weight:600">Selected for comparison</p><h2 style="font-weight:500;margin:14px 0">${esc(title(a))}</h2><p class="mute" style="margin-bottom:14px">${esc(hoodShort(a))}, postcode ${a.pc}${kbTxt(a) ? ' · ' + esc(kbTxt(a)) : ''}</p>
    ${row('Monthly total', a.total != null ? `${eur(a.total)}${a.util ? ' · utilities included' : ''}` : `${eur(a.rent)} rent; extras not stated`, a.total != null ? EV.inferred[0] : EV.none[0])}
    ${row('Similar homes ask', a.est ? `${eur(a.est[0])} to ${eur(a.est[1])}` : 'No estimate', a.est ? RENTTAG[a.est[2]] + ' · ' + EV.predicted[0] : '')}
    ${row('Registration', regTxt(a.reg), a.reg.ev === 'none' ? EV.none[0] : EV[a.reg.ev][0])}
    ${row('Who it’s for', esc(cap((a.people ? peopleTxt(a.people) + ', ' : '') + whoFor(a).toLowerCase())), EV.stated[0])}
    ${row('Length of stay', esc(stayTxt(a)), EV.inferred[0])}
    ${row('Deposit', a.dep != null ? eur(a.dep) : 'Not stated', a.dep != null ? EV.stated[0] : EV.none[0])}
    ${row('Area (2020)', LIVE[area(a).cls], EV.official[0])}
    <div class="stack" style="margin-top:14px"><a class="btn block" href="#/advert/${a.id}">Read original advert</a><button class="btn block" data-rm="${a.id}">Remove from comparison</button></div></div>`).join('')}</div>
    <div class="stack" style="margin-top:20px"><button class="btn block" id="clr">Clear comparison</button><a class="btn block" href="#/archive">Back to the archive</a></div>`}</div>`;
  app().onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { CMP.set(CMP.get().filter(x => x !== r.dataset.rm)); pageCompare(); } if (e.target.id === 'clr') { CMP.set([]); pageCompare(); } };
}

/* ----- Dutch renting terms ----- */
const TGROUP = {GWL: 'Costs', KaleHuur: 'Costs', AllInHuur: 'Costs', Servicekosten: 'Costs', Borg: 'Costs', Kaal: 'Furnishing', Gestoffeerd: 'Furnishing', Gemeubileerd: 'Furnishing',
  Inschrijving: 'Contracts', VastHuurcontract: 'Contracts', TijdelijkHuurcontract: 'Contracts', Tussenhuur: 'Contracts', Kijkavond: 'Viewing and applying', Energielabel: 'The building'};
const TG = ['Costs', 'Furnishing', 'Contracts', 'Viewing and applying', 'The building'];
function pageTerms(q) {
  let grp = '', search = '';
  const utilShare = Math.round(100 * ADS.filter(a => a.util).length / ADS.length);
  const host = u => new URL(u).hostname.replace(/^www\./, '');
  const tcard = t => `<div class="tcard" id="t-${t.id}"><div class="th"><h3>${esc(t.nl)}</h3><span class="small mute">${TGROUP[t.id]}</span></div><span class="en">${esc(t.en)}</span><p class="d">${esc(t.def)}</p>
    ${t.hist ? `<p class="small" style="font-weight:500">${esc(t.hist.replace(/ ?\(wm[v]?:\w+\)/g, ''))}</p>` : ''}
    ${t.id === 'GWL' ? `<p class="small" style="font-weight:500">Landlords ticked “utilities incl.” on ${utilShare}% of our adverts.</p>` : ''}
    <p class="small" style="font-weight:500">${t.n ? `Found in the text of ${fmtN(t.n)} adverts` : 'Not found in the text of our adverts'}</p>
    <p class="src">Source: ${t.src.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join(', ')}. Checked ${fdate(t.date)}.</p></div>`;
  const draw = () => {
    const s = search.toLowerCase();
    const list = TERMS.filter(t => (!grp || TGROUP[t.id] === grp) && (!s || [t.nl, t.en, ...t.alt].some(x => x.toLowerCase().includes(s))));
    $('#tlist').innerHTML = list.length ? TG.filter(g => list.some(t => TGROUP[t.id] === g)).map(g => `<h2 style="font-weight:500;margin-top:10px">${g}</h2><div class="tgrid">${list.filter(t => TGROUP[t.id] === g).map(tcard).join('')}</div>`).join('')
      : `<div class="empty-state"><h2>No renting term matches “${esc(search)}”</h2><p class="mute">Try a Dutch word from an advert, such as kaal or borg.</p></div>`;
    $$('.chipbtn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.g === grp)));
  };
  app().innerHTML = `<div class="wrap page"><h1>Dutch renting terms, in plain English</h1><p class="mute" style="margin:14px 0 18px">Adverts assume you know how renting works here. Every term below is also explained where it appears in an advert.</p>
    <label class="small" for="tq" style="font-weight:600;display:block;margin-bottom:6px">Search renting terms</label><div class="searchbox">${icon.search}<input id="tq" type="search" placeholder="Search a term, e.g. kaal"></div>
    <div class="chips">${['', ...TG].map(g => `<button class="chipbtn" data-g="${g}">${g || 'All'}</button>`).join('')}</div>
    <div class="draftnote"><b>WHERE THESE COME FROM</b><p style="margin-top:6px">Each definition comes from our vocabulary, with its source and the date we checked it. Contract guidance links to current government rules; it does not change the terms of these historical adverts.</p></div>
    <div id="tlist"></div></div>`;
  $('#tq').oninput = e => { search = e.target.value; draw(); };
  app().onclick = e => { const b = e.target.closest('.chipbtn'); if (b) { grp = b.dataset.g; draw(); } };
  draw();
  if (q.t) setTimeout(() => { const el = document.getElementById('t-' + q.t); if (el) { el.scrollIntoView({block: 'center'}); el.style.outline = '2px solid var(--yellow)'; } }, 50);
}

/* ----- how we label adverts ----- */
function pageLabels() {
  const c = f => fmtN(ADS.filter(f).length);
  const L = [
    ['Landlord-provided', 'The landlord filled in a field on Kamernet.', 'Rent, size, furnishing, pets, dates, who the home is for, own or shared kitchen and bathroom.'],
    ['AI-estimated', 'A model read the advert text and chose a label.', `Registration (${c(a => a.reg.ev === 'predicted')} adverts) and the rent that similar homes ask (${c(a => a.est)} adverts). We show the words or facts it used. Estimates can be wrong; confirm registration and costs with the landlord.`],
    ['Derived from other details', 'A rule worked it out from other facts.', `Total monthly cost (${c(a => a.total != null)} adverts), open to students, open to internationals (${c(a => a.intl != null)} adverts say so in words), own kitchen and bathroom, length of stay. “Kaal” means no floors or curtains.`],
    ['Not specified in advert', 'This fact has not been provided in the cited source.', 'A missing field does not prove that the advert text is silent. Check the original text. Include unknowns to see them after matches.'],
    ['Hand-labelled', 'One of us read the advert and labelled it.', `Registration, nearby facilities and view, on 400 adverts (${c(a => a.reg.ev === 'hand')} of them are in this archive). These labels also teach and test the model.`],
    ['Official data', 'Looked up in a government dataset by postcode.', `Liveability class and breakdown from the Leefbaarometer 2020 for ${Object.keys(AREAS).length} postcode areas, neighbourhood names from CBS.`],
  ];
  const ex = ADS.find(a => a.id === 'room-1691596') || ADS.find(a => a.reg.ev === 'predicted' && a.reg.v === 'possible');
  const exq = quotes(ex)[0] || '';
  app().innerHTML = `<div class="wrap page"><h1>Every fact says how we know it</h1><p class="mute" style="font-size:17px;margin:16px 0 24px;max-width:1100px">Adverts describe homes in their own words. We turn each one into the same set of facts, and mark each fact with where it came from, so you can decide how much to trust it.</p>
  <div class="box" style="border:1px solid var(--line)"><h3>Limits</h3><p class="small mute">Adverts are from 2019–2020 and offline now. Prices and contract law have changed since. The few pictures are AI-generated from the advert text; there are no real photos.</p></div>
  <h2 style="margin:32px 0 16px;font-weight:500">Where each detail comes from</h2>
  <div class="lgrid">${L.map(([h, s, d], i) => `<div><h3>${ev(['stated', 'predicted', 'inferred', 'none', 'hand', 'official'][i], h)}</h3><p style="font-weight:500;font-size:14px">${s}</p><p class="small mute">${d}</p></div>`).join('')}</div>
  <div class="box" style="margin-top:16px"><h3>A label, in context</h3><div class="lgrid" style="margin-top:8px"><div style="background:none;padding:0"><span class="small mute">WORDS IN THE ADVERT</span><p style="font-size:18px;font-weight:500">“${esc(exq)}”</p></div>
    <div style="background:none;padding:0"><span class="small mute">LABEL SHOWN ON THE SITE</span><p class="small">Registration ${esc(ex.reg.v)}<br>${ev('predicted', 'AI-estimated from advert text')}</p><a class="small" href="#/advert/${ex.id}">Open this advert →</a></div></div></div>
  <h2 style="margin:32px 0 16px;font-weight:500">From advert to label</h2>
  <div class="steps">${[['01', `${fmtN(ADS.length)} adverts`, 'Kamernet, July 2019 to March 2020, duplicates removed'], ['02', 'Hand labels', '400 adverts labelled by hand for registration, nearby facilities and view'], ['03', 'Rules and models', 'A word rule finds registration best. A model estimates the rent that similar homes ask'], ['04', 'Ontology', 'Listing, Home, Terms, Area, Evidence, written in Turtle'], ['05', 'This site', 'Every fact shown with its evidence']].map(s => `<div><b class="n">${s[0]}</b><b>${s[1]}</b><p class="small mute">${s[2]}</p></div>`).join('')}</div>
  <h2 style="margin:32px 0 16px;font-weight:500">Data sources</h2>
  <div class="lgrid"><div><h3>Netherlands Rent Properties</h3><p class="small mute">A scrape of kamernet.nl published on Kaggle by Juan Gesino, CC BY 4.0. Rooms dominate; one platform only.</p><a class="small" href="https://www.kaggle.com/datasets/juangesino/netherlands-rent-properties" target="_blank" rel="noopener">Open dataset and licence ↗</a></div>
  <div><h3>Leefbaarometer 2020</h3><p class="small mute">The government’s liveability score. We show its official class and five-part breakdown, looked up by 4-digit postcode. Neighbourhood names come from CBS.</p><a class="small" href="https://www.leefbaarometer.nl" target="_blank" rel="noopener">Open the Leefbaarometer ↗</a></div></div></div>`;
}

/* ---------- router ---------- */
function route() {
  const {parts, q} = parseHash();
  const view = parts[0] || '';
  F = {...q};
  if (view !== 'archive') { MAP = null; openMenu = null; }
  $('#notice').classList.toggle('ink', view === '');
  $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === view || (a.dataset.nav === 'archive' && ['archive', 'advert', 'apply', 'sent', 'filters'].includes(view))));
  $$('[data-nav][aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
  app().onchange = null; app().onclick = null;
  ({'': pageHome, archive: pageArchive, filters: pageFilters, advert: () => pageAdvert(parts[1]), apply: () => pageApply(parts[1]), sent: () => pageSent(parts[1]), compare: pageCompare, terms: () => pageTerms(q), labels: pageLabels}[view] || pageHome)();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
Promise.all([fetch('data/adverts.json').then(r => r.json()), fetch('data/terms.json').then(r => r.json())]).then(([d, t]) => {
  ADS = d.adverts; AREAS = d.areas; TERMS = t; ADS.forEach(a => BYID[a.id] = a);
  paintCmp(); route();
}).catch(() => { app().innerHTML = '<div class="wrap page"><h1>The adverts could not be loaded</h1><p class="mute" style="margin-top:12px">Open this site through a web server (for example GitHub Pages, or run <code>python3 -m http.server</code> in this folder), not by double-clicking index.html.</p></div>'; });
