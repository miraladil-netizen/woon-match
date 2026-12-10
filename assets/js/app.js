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
  stated:   ['From the landlord', 'The landlord filled this in on Kamernet.'],
  predicted:['AI estimate', 'A machine-learning model estimated this from other adverts.'],
  inferred: ['Auto-extracted', 'We found this in the advert text automatically. No one checked it by hand.'],
  hand:     ['Checked by our team', 'One of us read the advert and noted this.'],
  none:     ['Not in the advert', 'The advert does not say this.'],
  official: ['Government data', 'Looked up by postcode in a government dataset.'],
};
const EVI = {
  stated: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  predicted: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="M12 8.5 13.2 10.8 15.5 12l-2.3 1.2L12 15.5l-1.2-2.3L8.5 12l2.3-1.2Z"/>',
  inferred: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
  hand: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.4 2.8-5.5 5.5-5.5 1.3 0 2.4.4 3.3 1.2"/><path d="m14.5 17.5 2 2 4-4.5"/>',
  official: '<path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v8M9.7 10v8M14.3 10v8M19 10v8"/><path d="M3 20.5h18"/>',
  none: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4"/><path d="M12 16.8v.2"/>',
};
const ev = (k, text) => `<span class="ev ev-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${EVI[k]}</svg>${esc(text || EV[k][0])}</span>`;

/* ---------- facts ---------- */
const TYPE = {room: 'Room', studio: 'Studio', apartment: 'Apartment', 'anti-squat': 'Anti-squat home', 'student residence': 'Student residence'};
const TYPES = {room: 'Rooms', studio: 'Studios', apartment: 'Apartments', apst: 'Apartments and studios'};
const FURN = {kaal: 'Kaal (bare)', gestoffeerd: 'Gestoffeerd (floors, curtains)', gemeubileerd: 'Gemeubileerd (furnished)'};
const LIVE = ['', 'Very insufficient', 'Clearly insufficient', 'Insufficient', 'Weak', 'Sufficient', 'Amply sufficient', 'Good', 'Very good', 'Excellent'];
const BLUES = ['', '#e9eef3', '#d3dee9', '#bccddf', '#a5bcd4', '#8fabc5', '#7799b6', '#5f84a5', '#456c91', '#1d4a73'];
const DIMS = [['housing_stock', 'Housing in the neighbourhood'], ['physical_environment', 'Green space and surroundings'], ['facilities', 'Shops and services nearby'], ['social_cohesion', 'How close-knit the neighbours are'], ['nuisance_and_safety', 'Nuisance and safety']];
const cost = a => a.total ?? a.rent;
const title = a => `${TYPE[a.t] || 'Home'} of ${a.m2} m²`;
const area = a => AREAS[a.pc] || {};
const hood = a => area(a).hood || 'Amsterdam';
const hoodShort = a => hood(a).split(';')[0].replace(/\s*\([^)]*\)/, '').trim();
const RENTTAG = {below: 'Below similar homes', within: 'Within the range of similar homes', above: 'Above similar homes'};
const rentTag = a => a.est ? `<span class="rent ${a.est[2]}">${RENTTAG[a.est[2]]}</span>` : '';
const peopleTxt = n => n == null ? null : n === 1 ? '1 person' : n >= 6 ? 'More than 5 people' : `Up to ${n} people`;
function whoFor(a) {
  const g = {any: 'any gender', mixed: 'any gender', woman: 'a woman', man: 'a man'}[a.gender];
  let [lo, hi] = a.age || [];
  if (lo != null && lo <= 16) lo = null; if (hi != null && hi >= 65) hi = null;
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
  reg: {name: 'Registration', ev: 'inferred', evText: 'Key words + our team', desc: 'Whether you can register at this address (inschrijven). Found in the description, so ask the landlord before you rely on it.', unk: 'registration',
    opts: [['possible', 'Possible'], ['not possible', 'Not possible']], test: (a, v) => a.reg.v == null ? null : a.reg.v === v},
  stay: {name: 'Length of stay', ev: 'inferred', desc: 'Long-term means no stated end date or at least 12 months.', anyLabel: 'Any duration',
    opts: [['long-term', 'Long-term'], ['temporary', 'Temporary']], test: (a, v) => a.stay === v},
  intl: {name: 'International tenants', long: 'Open to internationals', ev: 'inferred', desc: 'Only when the advert says so in words.', unk: 'whether internationals are welcome',
    opts: [['yes', 'Welcome'], ['no', 'Not welcome']], test: (a, v) => a.intl == null ? null : (v === 'yes') === a.intl},
  furn: {name: 'Furnishing', ev: 'stated', unk: 'the furnishing', opts: Object.entries(FURN), test: (a, v) => a.furn == null ? null : a.furn === v},
  people: {name: 'Occupancy', long: 'Occupancy: how many people may live here', ev: 'stated', desc: 'How many people the landlord allows to live in the home. Not the same as how many can register there.', unk: 'how many people may live here', opts: [['1', 'At least 1 person'], ['2', 'At least 2 people'], ['3', 'At least 3 people']],
    test: (a, v) => a.people == null ? null : a.people >= +v},
  live: {name: 'Neighbourhood rating', long: 'How liveable the neighbourhood is (government rating, 2020)', ev: 'official', desc: 'The Dutch government’s liveability rating for the neighbourhood (by postcode) in 2020. It does not promise the neighbourhood is safe.',
    opts: [['5', 'Sufficient or above'], ['6', 'Amply sufficient or above'], ['7', 'Good or above'], ['8', 'Very good or above'], ['9', 'Excellent']], test: (a, v) => (area(a).cls || 0) >= +v},
  kb: {name: 'Kitchen and bathroom', ev: 'inferred', unk: 'whether the kitchen and bathroom are shared', opts: [['kitchen', 'Own kitchen'], ['bath', 'Own bathroom'], ['both', 'Own kitchen and bathroom']],
    test: (a, v) => {
      if (v === 'kitchen') return a.kitchen == null ? null : a.kitchen === 'own';
      if (v === 'bath') return a.shower === 'shared' || a.toilet === 'shared' ? false : a.shower == null || a.toilet == null ? null : true;
      return a.own == null ? null : a.own; }},
  dep: {name: 'Deposit (borg)', ev: 'stated', unk: 'the deposit', opts: [['500', 'Up to €500'], ['1000', 'Up to €1,000'], ['2000', 'Up to €2,000']], test: (a, v) => a.dep == null ? null : a.dep <= +v},
  size: {name: 'Size in m²', ev: 'stated', opts: [['10', '10 m² or more'], ['15', '15 m² or more'], ['25', '25 m² or more'], ['40', '40 m² or more'], ['60', '60 m² or more']], test: (a, v) => a.m2 == null ? null : a.m2 >= +v},
  energy: {name: 'Energy label', ev: 'stated', unk: 'the energy label', opts: [['A', 'A'], ['B', 'B or better'], ['C', 'C or better'], ['D', 'D or better']], test: (a, v) => a.energy == null ? null : a.energy <= v},
  from: {name: 'Available from', ev: 'stated', anyLabel: 'Any date', opts: ['2019-08', '2019-09', '2019-10', '2019-11', '2019-12', '2020-01', '2020-02', '2020-03', '2020-04'].map(m => [m, 'By ' + fmonth(m)]),
    test: (a, v) => a.from == null ? null : a.from.slice(0, 7) <= v},
  students: {name: 'Open to students', ev: 'inferred', unk: 'whether students can apply', opts: [['yes', 'Yes'], ['no', 'No']], test: (a, v) => a.students == null ? true : (v === 'yes') === a.students},
  gender: {name: 'Your gender', ev: 'stated', desc: 'Hides adverts that ask for someone of another gender.', anyLabel: 'Any', opts: [['woman', 'Woman'], ['man', 'Man']], test: (a, v) => a.gender === 'any' || a.gender === 'mixed' || a.gender === v},
  age: {name: 'Your age', ev: 'stated', desc: 'Hides adverts with an age range you fall outside.', anyLabel: 'Any', opts: ['18', '20', '22', '25', '27', '30', '35', '40'].map(x => [x, x + ' years old']), test: (a, v) => { const [lo, hi] = a.age || []; return (lo ?? 0) <= +v && +v <= (hi ?? 999); }},
  status: {name: 'Work or study', ev: 'stated', desc: 'Hides adverts that ask for students only, or for working people only.', anyLabel: 'Any', opts: [['Student', 'Student'], ['Working student', 'Working student'], ['Working', 'Working'], ['Looking for a job', 'Looking for a job']], test: (a, v) => !a.status || a.status.includes(v)},
  pets: {name: 'Pets', ev: 'stated', opts: [['yes', 'Allowed'], ['talk', 'Allowed or in overleg']], test: (a, v) => v === 'yes' ? a.pets === 'yes' : a.pets !== 'no'},
  mates: {name: 'Number of housemates', ev: 'stated', unk: 'the number of housemates', opts: [['0', 'None'], ['1', 'One'], ['2', 'Two'], ['3', 'Three or more']], test: (a, v) => a.mates == null ? null : +v === 3 ? a.mates >= 3 : a.mates === +v},
  matesG: {name: "Housemates' gender", ev: 'stated', unk: "the housemates' gender", opts: [['female', 'Women'], ['male', 'Men'], ['mixed', 'Mixed']], test: (a, v) => a.matesG == null ? null : a.matesG === v},
  lang: {name: 'Preferred language', ev: 'stated', unk: 'a language', opts: [['English', 'English'], ['Dutch', 'Dutch']], test: (a, v) => a.lang == null || a.lang.includes(v)},
  nearby: {name: 'Places nearby mentioned', ev: 'inferred', desc: 'The description mentions shops, public transport, parks, universities or the city centre nearby.', unk: 'places nearby', opts: [['yes', 'Yes']], test: a => a.nearby ? true : null},
  view: {name: 'View mentioned', ev: 'inferred', desc: 'The description says you can see something from the home.', unk: 'a view', opts: [['yes', 'Yes']], test: a => a.view ? true : null},
};
const SORT = [['cost', 'Lowest total cost'], ['-cost', 'Highest total cost'], ['size', 'Largest first']];
const DEFAULT_BAR = ['budget', 'type', 'reg', 'stay', 'intl', 'furn'];
const GROUPS = [
  ['Cost', ['budget', 'dep']], ['Home', ['type', 'size', 'furn', 'kb', 'energy']], ['Contract', ['reg', 'stay', 'from']],
  ['Who it’s for', ['intl', 'students', 'gender', 'age', 'status', 'people', 'pets']], ['Household', ['mates', 'matesG', 'lang']], ['Neighbourhood and surroundings', ['live', 'nearby', 'view']],
];
const PERSONAS = {
  lina: {name: 'Lina', tag: 'Lina · registration', who: 'an international student here for one year', set: {type: 'room', budget: '900', reg: 'possible', keep: 'reg'}, bar: ['budget', 'type', 'reg', 'stay', 'intl', 'furn']},
  sara: {name: 'Sara', tag: 'Sara · open to me', set: {type: 'room', stay: 'long-term', gender: 'woman', age: '27', status: 'Working', people: '1', live: '7', keep: 'people'}, bar: ['budget', 'type', 'gender', 'age', 'status', 'people', 'live']},
  daniel: {name: 'Daniel', tag: 'Daniel · for two', set: {type: 'apst', budget: '1800', people: '2', keep: 'people'}, bar: ['budget', 'type', 'people', 'kb', 'reg']},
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
const listLink = o => '#/listings' + qstr(o);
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
  const start = (p, img, h, t) => `<a class="start" href="${listLink({...PERSONAS[p].set, p})}"><div class="ill"><img src="assets/img/illustrations/${img}.png" alt=""></div><h3>${h} &nbsp;→</h3><p>${t}</p></a>`;
  const IC = {
    reg: '<rect x="12" y="8" width="30" height="40" rx="3" fill="#fff" stroke="#131312" stroke-width="2.5"/><path d="M18 18h18M18 25h18M18 32h10" stroke="#131312" stroke-width="2.5"/><circle cx="42" cy="42" r="10" fill="#d8c13c" stroke="#131312" stroke-width="2.5"/><path d="m37 42 3.5 3.5L47 39" fill="none" stroke="#131312" stroke-width="2.5"/>',
    silent: '<path d="M8 14a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H24l-10 9v-9a6 6 0 0 1-6-6z" fill="#fff" stroke="#131312" stroke-width="2.5" stroke-dasharray="5 4"/><circle cx="20" cy="23" r="2.5" fill="#131312"/><circle cx="28" cy="23" r="2.5" fill="#d8c13c" stroke="#131312" stroke-width="1.5"/><circle cx="36" cy="23" r="2.5" fill="#131312"/>',
    source: '<path d="M10 10h22l14 14-18 18L10 28z" fill="#d8c13c" stroke="#131312" stroke-width="2.5" stroke-linejoin="round"/><circle cx="19" cy="19" r="3.5" fill="#fff" stroke="#131312" stroke-width="2.5"/><circle cx="44" cy="44" r="5" fill="#131312"/><path d="M33 33l7 7" stroke="#131312" stroke-width="2.5"/>',
    terms: '<path d="M8 12c7-3 13-3 20 1v34c-7-4-13-4-20-1z" fill="#fff" stroke="#131312" stroke-width="2.5" stroke-linejoin="round"/><path d="M48 12c-7-3-13-3-20 1v34c7-4 13-4 20-1z" fill="#d8c13c" stroke="#131312" stroke-width="2.5" stroke-linejoin="round"/><path d="M13 21h9M13 28h9M34 21h9M34 28h9" stroke="#131312" stroke-width="2"/>',
    area: '<path d="M6 46h44" stroke="#131312" stroke-width="2.5"/><rect x="10" y="26" width="10" height="20" fill="#fff" stroke="#131312" stroke-width="2.5"/><rect x="23" y="16" width="10" height="30" fill="#d8c13c" stroke="#131312" stroke-width="2.5"/><rect x="36" y="22" width="10" height="24" fill="#fff" stroke="#131312" stroke-width="2.5"/><path d="M28 4c-4 0-6 3-6 6 0 4 6 9 6 9s6-5 6-9c0-3-2-6-6-6z" fill="#131312"/>',
    similar: '<path d="M6 28 14 21l8 7v18H6z" fill="#fff" stroke="#131312" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 24l8-8 8 8v22H20z" fill="#d8c13c" stroke="#131312" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 28l8-7 8 7v18H34z" fill="#fff" stroke="#131312" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 46h44" stroke="#131312" stroke-width="2.5"/>',
  };
  const six = [
    ['See if you can register', 'Every advert says possible, not possible or not mentioned.', ev('inferred'), 'reg'],
    ['Missing facts stay visible', 'If an advert doesn’t say, we tell you, and you can still see it.', ev('none'), 'silent'],
    ['Every fact says where it comes from', 'The landlord, automatic extraction, our team or government data.', ev('stated'), 'source'],
    ['Dutch renting terms explained', 'Tap a word like “kaal” or “borg” to see what it means.', ev('inferred'), 'terms'],
    ['How liveable the neighbourhood is', 'The government’s rating for the neighbourhood, and what it is made of.', ev('official'), 'area'],
  ];
  app().innerHTML = `
  <section class="hero"><div class="wrap">
    <div class="hero-top"><div>
      <h1>Amsterdam rental listings, with evidence for every fact</h1>
      <p>Explore ${n} Kamernet adverts from 2019–2020. Filter on what matters to you, see which adverts don’t say, and check where each fact comes from.</p>
    </div><img src="assets/img/illustrations/hero.png" alt="Canal houses, one window under a magnifying glass"></div>
    <form class="searchrow" id="homesearch" role="search">
      <label class="sr" for="hq">Search rental listings</label>
      <input id="hq" type="search" placeholder="Postcode, neighbourhood or a word from the advert">
      <button class="btn yellow">Search listings</button><a class="btn" href="#/filters">All filters</a>
    </form>
    <p style="font-weight:600">Or start from a common search</p>
    <div class="starts">
      ${start('lina', 'lina', 'A room where I can register', 'Registration sits in the advert text. We read it and make it a filter.')}
      ${start('sara', 'sara', 'A long-term room that is open to me', 'Say who you are and how long you want to stay, then check the neighbourhood.')}
      ${start('daniel', 'daniel', 'A home for a couple', 'See homes for two, plus adverts that don’t say how many people may live there.')}
    </div>
  </div></section>
  <section class="six"><div class="wrap"><h2>Five ways to understand an advert</h2><div class="sixgrid">
    ${six.map((s, i) => `<div><svg class="sixic" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">${IC[s[3]]}</svg><h3><span class="badge">${i + 1}</span>${s[0]}</h3><p>${s[1]}</p><div>${s[2]}</div></div>`).join('')}
  </div></div></section>`;
  $('#homesearch').onsubmit = e => { e.preventDefault(); location.hash = listLink({q: $('#hq').value.trim()}); };
}

/* ----- listings ----- */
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
    ${d.unk ? `<label class="toggle"><input type="checkbox" class="switch" data-keep="${k}" ${keeps().has(k) ? 'checked' : ''}>Also show adverts that don’t say</label>` : ''}
    <button class="btn yellow block" data-done style="margin-top:12px">Done</button></div>`;
}
function barHtml() {
  const dd = k => `<div class="dd" data-dd="${k}"><button class="ddb ${k !== 'sort' && F[k] ? 'on' : ''}" aria-expanded="${openMenu === k}"><span>${k === 'sort' ? 'Sort' : esc(FD[k].name)}<small>${k === 'sort' ? SORT.find(s => s[0] === (F.sort || 'cost'))[1] : esc(ddLabel(k))}</small></span>${icon.chev}</button>${openMenu === k ? menuHtml(k) : ''}</div>`;
  return barKeys().map(dd).join('') + dd('sort') + `<a class="ddb" href="#/filters${qstr(F)}" style="text-decoration:none;font-weight:600">${icon.sliders} All filters</a>`;
}
function keepsHtml() {
  const ks = activeKeys().filter(k => FD[k].unk);
  return ks.map(k => `<label class="toggle"><input type="checkbox" class="switch" data-keep="${k}" ${keeps().has(k) ? 'checked' : ''}><b>Also show adverts that don’t say ${esc(FD[k].unk)}</b><span class="mute">${keeps().has(k) ? 'On. Listed after the matches.' : 'Off. They are hidden.'}</span></label>`).join('');
}
function autoTitle() {
  if (!activeKeys().length) return F.q ? `Adverts matching “${esc(F.q)}”` : 'All rental listings';
  let t = F.type ? TYPES[F.type] : 'Homes';
  if (F.people === '2') t += ' for two';
  if (F.reg === 'possible') t += ' where you can register';
  if (F.reg === 'not possible') t += ' without registration';
  if (F.stay === 'long-term') t = 'Long-term ' + t[0].toLowerCase() + t.slice(1);
  if (F.live) t += ' in a ' + LIVE[F.live].toLowerCase() + ' neighbourhood or better';
  if (F.budget) t += ' under ' + eur(F.budget);
  return t;
}
// ---- Listing card: says whether the advert fits your choices; the details sit in a hover note and on the advert page ----
const CI = {
  size: '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2.5" y="2.5" width="13" height="13" rx="1"/><path d="M2.5 9h5v6.5M9.5 2.5v4h6"/></svg>',
  furn: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"/><path d="M2.5 9.5a1.5 1.5 0 0 1 3 0V11h7V9.5a1.5 1.5 0 0 1 3 0V14h-13z"/><path d="M4 14v1.5M14 14v1.5"/></svg>',
  fits: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M5.2 8.2l1.9 1.9 3.8-4"/></svg>',
  ask: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4" stroke-dasharray="2 2"/><path d="M6.4 6.3a1.7 1.7 0 0 1 3.2.6c0 1.1-1.6 1.4-1.6 2.4"/><circle cx="8" cy="11.4" r=".5"/></svg>',
};
const UNK_CARD = {reg: 'whether you can register', people: 'how many people may live here'};
// What the advert says for one of your choices, and where that answer comes from
function answerFor(a, k) {
  const ag = a.age || []; const lo = ag[0] != null && ag[0] > 16 ? ag[0] : null, hi = ag[1] != null && ag[1] < 65 ? ag[1] : null;
  const A = {
    budget: () => [eur(cost(a)) + (a.total != null ? ' a month, all in' : ' a month rent'), FD.budget.ev],
    type: () => [TYPE[a.t] || a.t, 'stated'],
    reg: () => [regTxt(a.reg).toLowerCase(), a.reg.ev],
    stay: () => [a.stay === 'temporary' ? 'temporary' : 'long-term', 'inferred'],
    intl: () => [a.intl ? 'welcome' : 'not welcome', 'inferred'],
    furn: () => [FURN[a.furn].split(' (')[0], 'stated'],
    people: () => [peopleTxt(a.people).toLowerCase(), 'stated'],
    live: () => [LIVE[area(a).cls].toLowerCase(), 'official'],
    rentvs: () => [RENTTAG[a.est[2]].toLowerCase(), 'predicted'],
    dep: () => [eur(a.dep), 'stated'],
    size: () => [a.m2 + ' m²', 'stated'],
    energy: () => ['label ' + a.energy, 'stated'],
    from: () => ['from ' + fmonth(a.from.slice(0, 7)), 'stated'],
    gender: () => [{any: 'any gender', mixed: 'any gender', woman: 'a woman', man: 'a man'}[a.gender], 'stated'],
    age: () => [lo && hi ? `${lo} to ${hi}` : lo ? `${lo} or older` : hi ? `up to ${hi}` : 'any age', 'stated'],
    status: () => { const l = (a.status || []).map(x => x.toLowerCase()); return [!l.length ? 'anyone' : l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1], 'stated']; },
    lang: () => [langTxt(a).toLowerCase(), 'stated'],
    nearby: () => ['mentioned', a.nearby.ev],
    view: () => ['mentioned', a.view.ev],
  };
  return A[k] ? A[k]() : ['yes', FD[k].ev];
}
const choiceTxt = k => {
  const o = (FD[k].opts || []).find(x => x[0] === F[k]); const lab = o ? o[1] : F[k];
  const S = {gender: `You are a ${F[k]}`, age: `You are ${F[k]}`, status: ({Student: 'You study', 'Working student': 'You study and work', Working: 'You work', 'Looking for a job': 'You are looking for a job'})[F[k]] || lab, type: lab, stay: lab, budget: lab, people: lab, live: `Neighbourhood ${lab.toLowerCase()}`, reg: `Registration ${lab.toLowerCase()}`};
  return S[k] || `${FD[k].name}: ${lab.toLowerCase()}`; };
// A dotted-underlined bit of text that shows a note on hover or keyboard focus
const tipped = (inner, note) => `<span class="tip" tabindex="0">${inner}<span class="tipbox" role="tooltip">${note}</span></span>`;
function fitLine(a, unknown) {
  const ks = activeKeys(); if (!ks.length) return '';
  const unk = unknown || [], fit = ks.filter(k => !unk.includes(k));
  let out = '';
  if (fit.length) {
    const rows = `<span class="tiphead">What the advert says</span>` + fit.map(k => { const [v, e] = answerFor(a, k); const src = e === 'none' ? 'inferred' : e;
      return `<span class="tiprow"><span><b>${esc(choiceTxt(k))}:</b> ${esc(v)}</span><span class="src src-${src}"><svg viewBox="0 0 24 24" aria-hidden="true">${EVI[src]}</svg>${esc(EV[src][0])}</span></span>`; }).join('');
    const txt = unk.length ? `Fits ${fit.length} of your ${ks.length} choices` : ks.length === 1 ? 'Fits your choice' : `Fits all ${ks.length} of your choices`;
    out += `<span class="fit"><svg class="ci" viewBox="0 0 16 16" aria-hidden="true">${CI.fits.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>${tipped(esc(txt), rows)}</span>`;
  }
  if (unk.length) {
    const what = unk.map(k => UNK_CARD[k] || FD[k].unk.replace(/ \(.*/, ''));
    const list = what.length > 1 ? what.slice(0, -1).join(', ') + ' or ' + what[what.length - 1] : what[0];
    out += `<span class="ask"><svg class="ci" viewBox="0 0 16 16" aria-hidden="true">${CI.ask.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>Doesn’t say ${esc(list)}. Ask the landlord.</span>`;
  }
  return out;
}
const POOL = {room: ['room-1', 'room-2', 'room-3', 'room-4', 'room-5'], studio: ['studio-1', 'studio-2'], apartment: ['apartment-1', 'apartment-2']};
function pic(a) {
  if (a.img) return {src: a.img, own: true};
  const pool = POOL[a.t] || POOL.room; let h = 0; for (const c of a.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return {src: `assets/img/homes/${pool[h % pool.length]}.jpg`, own: false};
}
const picNote = p => p.own ? 'AI image, not a photo' : 'AI image of a similar home';
// The advert's own photo loads from Kamernet when the link still works; otherwise the AI picture is shown (see the error listener below).
const KN = 'https://resources.kamernet.nl/image/';
function photo(a, big) {
  const p = pic(a);
  const aiAlt = p.own ? 'AI-generated picture based on this advert' : 'AI-generated picture of a similar home, not this one';
  const aiNote = big ? (p.own ? 'AI image made from this advert, not a photo' : 'AI image of a similar home, not a photo of this one') : picNote(p);
  if (a.photo) return `<img src="${KN}${esc(a.photo)}" alt="Photo from the original advert" referrerpolicy="no-referrer" loading="lazy" data-fb="${p.src}" data-fbalt="${aiAlt}" data-fbnote="${aiNote}"><span class="note">Photo from the advert</span>`;
  return `<img src="${p.src}" alt="${aiAlt}" loading="lazy"><span class="note">${aiNote}</span>`;
}
document.addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.fb) return;
  img.src = img.dataset.fb; img.alt = img.dataset.fbalt; delete img.dataset.fb;
  const note = img.parentElement.querySelector('.note'); if (note) note.textContent = img.dataset.fbnote;
}, true);
function card(a, unknown) {
  const p = (a.total != null ? `${eur(a.total)} <small>/month, all in</small>` : `${eur(a.rent)} <small>/month rent</small>`);
  const kf = [a.m2 != null ? `<span>${CI.size}${a.m2} m²</span>` : '', a.furn ? `<span>${CI.furn}${esc(cap(FURN[a.furn].split(' (')[0]))}</span>` : ''].join('');
  return `<a class="card" data-id="${a.id}" href="#/advert/${a.id}${pq()}">
    <div class="ph">${photo(a)}<div class="tags"><span class="tag ink">${esc(TYPE[a.t] || a.t)}</span><span class="tag">${a.stay === 'temporary' ? 'Temporary' : 'Long-term'}</span></div></div>
    <div class="cb"><h3>${esc(hoodShort(a))}</h3>${kf ? `<span class="kf">${kf}</span>` : ''}
      ${fitLine(a, unknown)}
      <div class="cfoot"><span></span><span class="price">${p}</span></div>
    </div></a>`;
}
function pageArchive() {
  app().innerHTML = `
  <section class="searchzone"><div class="wrap">
    <label class="h" for="aq">Search rental listings</label>
    <div class="searchbox">${icon.search}<input id="aq" type="search" placeholder="Postcode, neighbourhood or a word from the advert" value="${esc(F.q || '')}"></div>
    <div class="bar" id="bar"></div>
    <div class="keeps" id="keeps"></div>
  </div></section>
  <div class="wrap results">
    <div id="res"></div>
    <aside class="side"><div style="position:relative"><div id="map" role="region" aria-label="Map of the adverts shown"></div><div class="mapnote"><b>Monthly cost · € /month</b><br>Pins mark the homes shown on the left, where Kamernet placed them.</div></div>
      <h3 style="margin-top:16px;font-weight:500">Neighbourhoods</h3><p class="small mute" style="margin-top:6px">Each advert page shows the government’s liveability rating for its neighbourhood (Leefbaarometer 2020). The map does not show it.</p></aside>
  </div>`;
  let t; $('#aq').oninput = e => { clearTimeout(t); t = setTimeout(() => { F.q = e.target.value; refresh(true); }, 200); };
  initMap(); refresh();
}
function setF(k, v) { if (v) F[k] = v; else delete F[k]; refresh(true); }
function setKeep(k, on) { const s = keeps(); on ? s.add(k) : s.delete(k); F.keep = [...s].join(','); refresh(true); }
function refresh(resetPaging) {
  if (resetPaging) shown = {match: 12, unknown: 6};
  history.replaceState(null, '', listLink(F));
  $('#bar').innerHTML = barHtml(); $('#keeps').innerHTML = keepsHtml();
  const r = run();
  const keepNames = activeKeys().filter(k => keeps().has(k));
  const tot = r.match.length + r.unknown.length;
  const unkPhrase = keepNames.length === 1 ? `don’t say ${FD[keepNames[0]].unk.replace(/ \(.*/, '')}` : 'don’t say something you chose';
  $('#res').innerHTML = `
    <h1>${autoTitle()}</h1>
    <p class="mute small">${fmtN(tot)} homes${r.unknown.length ? `: ${fmtN(r.match.length)} match, ${fmtN(r.unknown.length)} ${unkPhrase}` : ''}. From ${fmtN(ADS.length)} Kamernet adverts, July 2019 to March 2020.</p>
    <span class="pill">Sorted by ${SORT.find(s => s[0] === (F.sort || 'cost'))[1].toLowerCase()}</span>
    <p class="small mute">Every fact says where it comes from · Read more in “<a href="#/labels">How we label adverts</a>”</p>
    ${!tot ? `<div class="empty-state" style="margin-top:24px"><h2>No adverts match</h2><p class="mute">${r.hidden ? `${fmtN(r.hidden)} adverts don’t say something you chose. Turn on “Also show adverts that don’t say” to see them, or ` : ''}clear a filter.</p><a class="btn yellow" href="#/listings">Clear all filters</a></div>` : ''}
    ${r.match.length ? `<div class="group"><h2>${activeKeys().length ? 'Match everything you chose' : 'All adverts'}</h2><p>${fmtN(r.match.length)} homes${activeKeys().length ? ' that fit every choice you made' : ''}.</p><div class="cards">${r.match.slice(0, shown.match).map(a => card(a)).join('')}</div>
      ${r.match.length > shown.match ? `<p style="margin-top:16px"><button class="btn yellow" data-more="match">Show more homes</button></p>` : ''}</div>` : ''}
    ${r.unknown.length ? `<div class="group"><h2>Doesn’t say ${keepNames.length === 1 ? esc(FD[keepNames[0]].unk.replace(/ \(.*/, '')) : ''}</h2><p>${fmtN(r.unknown.length)} homes that don’t say, shown because you asked to see them. Ask the landlord before you apply.</p><div class="cards">${r.unknown.slice(0, shown.unknown).map(x => card(x[0], x[1])).join('')}</div>
      ${r.unknown.length > shown.unknown ? `<p style="margin-top:16px"><button class="btn yellow" data-more="unknown">Show more homes</button></p>` : ''}</div>` : ''}
    ${(r.out || r.hidden) && activeKeys().length ? `<div class="excluded"><h2>Not shown</h2><p class="small mute">${r.out ? `${fmtN(r.out)} adverts don’t fit what you chose.` : ''} ${r.hidden ? `${fmtN(r.hidden)} adverts don’t say something you chose. Turn on “Also show adverts that don’t say” to see them.` : ''}</p></div>` : ''}`;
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
  if (ddb && ddb.closest('[data-dd]')) { const k = ddb.closest('[data-dd]').dataset.dd; openMenu = openMenu === k ? null : k; $('#bar').innerHTML = barHtml(); const mn = $('.menu'); if (mn && mn.getBoundingClientRect().right > innerWidth - 8) mn.classList.add('right'); const m = $('.menu input:checked'); if (m) m.focus(); return; }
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
  const box = ([g, ks]) => { const unk = ks.filter(k => FD[k].unk); return `<div class="fbox"><h2>${g}</h2>${ks.map(sel).join('')}${unk.length ? `<label class="check"><input type="checkbox" data-gkeep="${unk.join(',')}" ${unk.every(k => keeps().has(k)) ? 'checked' : ''}>Also show adverts that don’t say</label>` : ''}</div>`; };
  const col = [[GROUPS[0], GROUPS[3]], [GROUPS[1], GROUPS[4]], [GROUPS[2], GROUPS[5]]];
  app().innerHTML = `<div class="wrap"><a class="back" href="${listLink(F)}">‹ Back to results</a><h1>All filters</h1>
    <p class="mute" style="font-size:17px;margin:16px 0 24px;max-width:1100px">Choose what matters to you. Many adverts leave things out. Tick “Also show adverts that don’t say” to see those too, in their own list after the matches. An advert that doesn’t say is not the same as one that says no.</p>
    <div class="fgrid">${col.map(c => `<div class="fcol">${c.map(box).join('')}</div>`).join('')}</div>
    <div class="fend"><a class="btn" href="#/filters">Clear all</a><a class="btn yellow" id="showN" href="#"></a></div></div>`;
  const upd = () => { const r = run(); const n = r.match.length + r.unknown.length; $('#showN').textContent = `Show ${fmtN(n)} ${F.type === 'room' ? 'rooms' : 'homes'}`; $('#showN').href = listLink(F); history.replaceState(null, '', '#/filters' + qstr(F)); };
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
// Same home listed again at another time (data: a.home = id of the home's first advert)
const langAll = a => !!a.lang && a.lang.split('; ').length >= 18;
const langTxt = a => !a.lang || langAll(a) ? 'No preference' : a.lang.replace(/; /g, ', ');
function homeHistory(a) {
  if (!a.home) return '';
  const all = ADS.filter(x => x.home === a.home).sort((x, y) => x.seen[0] < y.seen[0] ? -1 : 1);
  if (all.length < 2) return '';
  const rents = [...new Set(all.map(x => x.rent))];
  const first = all[0].rent, last = all[all.length - 1].rent;
  const sum = rents.length === 1 ? `The rent stayed at ${eur(first)}.` : `The rent went from ${eur(first)} to ${eur(last)}.`;
  return `<section class="blk" id="history"><h2>This home was listed ${all.length} times</h2>
    <p class="small mute" style="margin:-6px 0 6px">${sum}</p>
    ${all.map(x => `<div class="crow${x.id === a.id ? ' here' : ''}"><span class="l">${fdate(x.seen[0])} to ${fdate(x.seen[1])}${x.id === a.id ? ' <span class="tag">This advert</span>' : ''}</span><b>${eur(x.rent)}${x.id === a.id ? '' : ` &nbsp;<a href="#/advert/${x.id}">See advert</a>`}</b></div>`).join('')}
    <p class="small mute" style="margin-top:10px">${ev('inferred')} We matched these adverts automatically: same landlord, street, postcode, type and size, online at different times. No one checked it by hand.</p>
  </section>`;
}
function pageAdvert(id) {
  const a = BYID[id];
  if (!a) { app().innerHTML = `<div class="wrap page"><h1>We can’t find this listing</h1><p style="margin-top:12px"><a href="#/listings">Back to rental listings</a></p></div>`; return; }
  const ar = area(a), inCmp = CMP.has(a.id);
  const crow = (k, e, v, cls = '') => `<div class="crow ${cls}"><span class="l">${k} ${e}</span><b>${v}</b></div>`;
  const hc = (k, v, e, s) => `<div class="hcard"><span class="k">${k}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}<span>${e}</span></div>`;
  const kb = kbTxt(a);
  const people = a.people != null ? esc(peopleTxt(a.people)) : a.occW ? `The description says “${esc(a.occW)}”. Check with the landlord.` : 'Not stated';
  const firstTerm = a.terms?.[0] || (a.reg.v ? 'Inschrijving' : a.furn ? cap(a.furn) : 'Borg');
  const labelledBy = ['the landlord', 'automatic extraction', a.est ? 'an AI estimate' : '', a.reg.ev === 'hand' ? 'our team’s hand checks' : '', 'government data'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
  app().innerHTML = `<div class="wrap" style="padding-bottom:64px">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${listLink(F.p ? {...PERSONAS[F.p].set, p: F.p} : {})}">Find a home</a> › <span>${esc(TYPES[a.t] || 'Homes')}</span> › <span>${esc(hoodShort(a))}</span> › <span>${a.pc}</span></nav>
  <div class="ahead"><div><div class="tags"><span class="tag ink">${esc(TYPE[a.t])}</span><span class="tag">${a.stay === 'temporary' ? 'Temporary' : 'Long-term'}</span>${a.reg.v ? `<span class="tag">Registration ${a.reg.v}</span>` : ''}</div>
    <h1>${esc(title(a))}</h1><p class="mute" style="margin-top:6px">${esc(hood(a))}, postcode ${a.pc}${kb ? ' · ' + esc(kb) : ''}</p></div>
    <div><div class="bigprice">${a.total != null ? eur(a.total) : eur(a.rent)} /month</div><p class="small mute" style="text-align:right">${a.util ? 'Utilities included' : a.total != null ? 'Rent plus the extra costs in the advert' : 'Rent only; the advert lists no extra costs'}</p></div></div>
  <div class="agrid">
    <div><div class="aphoto">${photo(a, true)}</div></div>
    <div class="stack">
      <a class="btn yellow block" href="#/apply/${a.id}${pq()}">Preview application</a>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="addcmp">${inCmp ? 'Remove from compare' : 'Add to compare'}</button></div>
      <div class="box" id="this-advert"><h3>This advert</h3>
        <div class="kv"><span>Source</span><span>Kamernet</span></div>
        <div class="kv"><span>Online</span><span>${a.seen ? `${fdate(a.seen[0])} to ${fdate(a.seen[1])}` : '2019–2020'}</span></div>
        <div class="kv"><span>Facts come from</span><span>${esc(labelledBy)}</span></div>
        <p class="small mute" style="margin-top:8px">This is a demo. Previewing an application sends nothing to the landlord.</p></div>
    </div>
  </div>
  <nav class="tabs" aria-label="On this page"><a href="#costs" data-jump>Costs</a><a href="#highlights" data-jump>Highlights</a><a href="#who" data-jump>Who it’s for</a><a href="#words" data-jump>Landlord’s description</a><a href="#area" data-jump>Neighbourhood</a><a href="#this-advert" data-jump>This advert</a></nav>
  <div class="agrid" style="margin-top:8px">
  <div>
    <section class="blk" id="costs"><h2>Costs</h2>
      ${crow('Rent', ev('stated'), eur(a.rent))}
      ${crow('Gas, water, electricity (<span class="term" role="button" tabindex="0" data-term="GWL">g/w/l</span>)', a.util ? ev('stated') : ev('none'), a.util ? 'Included' : 'Not stated as included')}
      ${a.extra != null ? crow('Extra costs per month', ev('stated'), eur(a.extra)) : ''}
      ${crow(`Total per month <span class="small mute">${a.util ? 'Rent, utilities included' : a.total != null ? 'Rent plus extra costs' : 'We can’t give a total: the advert doesn’t list the extra costs'}</span>`, a.total != null ? ev('inferred') : ev('none'), a.total != null ? eur(a.total) : 'Unknown', 'total')}
      ${a.est ? crow(`Similar homes ask <span class="small mute">our AI’s estimate for homes like this</span>`, rentTag(a), `${eur(a.est[0])} to ${eur(a.est[1])}`) : ''}
      ${crow('Deposit (<span class="term" role="button" tabindex="0" data-term="Borg">borg</span>)', a.dep != null ? ev('stated') : ev('none'), a.dep != null ? eur(a.dep) : 'Not stated')}
    </section>
    ${homeHistory(a)}
    <section class="blk" id="highlights"><h2>Highlights</h2><div class="hgrid">
      ${hc('Can you register at this address?', regTxt(a.reg), a.reg.ev === 'none' ? ev('none') : ev(a.reg.ev), a.reg.ev === 'inferred' ? (a.reg.w ? `The description mentions “${esc(a.reg.w)}”. Ask the landlord to confirm.` : 'Found in the description. Ask the landlord to confirm.') : a.reg.ev === 'hand' ? 'One of our team read this advert.' : 'The advert says nothing about registration.')}
      ${hc('Length of stay', esc(stayTxt(a)), ev('inferred'), 'From the dates the landlord gave.')}
      ${hc('Kitchen and bathroom', esc(kb || 'Not stated'), kb ? ev('inferred') : ev('none'))}
      ${hc('Furnishing', a.furn ? `<span class="term" role="button" tabindex="0" data-term="${cap(a.furn)}">${cap(a.furn)}</span> (${FURN[a.furn].split('(')[1].replace(')', '')})` : 'Not stated', a.furn ? ev('stated') : ev('none'))}
      ${hc('Available from', a.from ? fdate(a.from) : 'Not stated', ev(a.from ? 'stated' : 'none'))}
      ${hc('Pets', {yes: 'Allowed', no: 'Not allowed', 'by agreement': 'In overleg (by agreement)'}[a.pets], ev('stated'))}
      ${a.energy ? hc('Energy label', a.energy, ev('stated')) : ''}
      ${hc('Places nearby mentioned', a.nearby ? 'Yes' : 'Not mentioned', a.nearby ? ev(a.nearby.ev) : ev('none'), a.nearby?.w ? `The description mentions “${esc(a.nearby.w)}”.` : '')}
      ${hc('View mentioned', a.view ? 'Yes' : 'Not mentioned', a.view ? ev(a.view.ev) : ev('none'), a.view?.w ? `The description mentions “${esc(a.view.w)}”.` : '')}
    </div></section>
    <section class="blk" id="who"><h2>Who it’s for</h2><div class="hgrid">
      ${hc('Who it’s for', esc(whoFor(a)), ev('stated'))}
      ${hc('Occupancy', people, a.people != null ? ev('stated') : ev('none'), 'How many people may live here. This is not the same as how many can register at the address.')}
      ${hc('Open to internationals', a.intl == null ? 'Not mentioned' : a.intl ? 'Welcome' : 'Not welcome', a.intl == null ? ev('none') : ev('inferred'), a.intlW ? `The advert says “${esc(a.intlW)}”.` : '')}
      ${hc('Open to students', a.students == null ? 'Yes, any status' : a.students ? 'Yes' : 'No', a.students == null ? ev('stated') : ev('inferred'))}
      ${a.mates != null ? hc('Housemates', a.mates === 0 ? 'None' : `${a.mates}${a.matesG ? ', ' + {female: 'women', male: 'men', mixed: 'mixed'}[a.matesG] : ''}`, ev('stated')) : ''}
      ${hc('Preferred language', esc(langTxt(a)), ev('stated'), !a.lang ? 'The landlord chose “Not important”.' : langAll(a) ? 'The landlord ticked every language on the list.' : '')}
    </div></section>
    <section class="original" id="words"><h2>Landlord’s description</h2><div class="txt">${markText(a)}</div>
      <p class="small mute" style="margin-top:12px">The landlord’s own text. <span class="q">Red words</span> are the words we used for the facts above. Dotted words are Dutch renting terms: tap one to see what it means.</p></section>
  </div>
  <div class="stack" style="position:sticky;top:96px">
    <div class="box" id="area"><h3 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">Neighbourhood ${ev('official')}</h3>
      <div class="kv"><span>Postcode</span><span>${a.pc}</span></div>
      <div class="kv"><span>Neighbourhood</span><span>${esc(hood(a))}</span></div>
      <div class="kv"><span>Neighbourhood rating (2020)</span><span>${LIVE[ar.cls]}</span></div>
      <div class="scale" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i style="--c:${BLUES[i]}" class="${i === ar.cls ? 'on' : ''}"></i>`).join('')}</div>
      <div class="scalelab"><span>Very insufficient</span><span>${LIVE[ar.cls]}: ${ar.cls} of 9</span><span>Excellent</span></div>
      <div class="kv" style="margin-top:8px"><span>Compared with the Dutch average</span><span>${cap(ar.vs)}</span></div>
      ${DIMS.map(([k, n]) => `<div class="kv"><span>${n}</span><span>${cap(ar.dims[k])}</span></div>`).join('')}
      <p class="small mute" style="margin-top:8px">Looked up by postcode in the government’s Leefbaarometer 2020. Neighbourhood names come from Statistics Netherlands (CBS).</p></div>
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
  if ((persona === 'daniel' || F.people === '2') && a.people == null) items.push(['Occupancy', a.occW ? `Not filled in, but the description says “${a.occW}”` : 'Not stated in the advert', ev('none'),
    a.occW ? `Your advert says “${a.occW}”. Could you confirm whether two people may live here?` : 'The advert does not say how many people can live here. Could you confirm that two people may live here?']);
  if ((persona === 'daniel' || F.people === '2') && a.people === 1) items.push(['Occupancy', 'The landlord says one person', ev('stated'), 'The advert says one person. Would you consider a couple?']);
  if (a.reg.v === 'possible') items.push(['Registration', `Possible (${a.reg.ev === 'hand' ? 'checked by our team' : 'found in the description'})`, ev(a.reg.ev), 'The advert says registration is possible. Could you confirm that I can register at this address?']);
  else if (a.reg.v === 'not possible') items.push(['Registration', `Not possible (${a.reg.ev === 'hand' ? 'checked by our team' : 'found in the description'})`, ev(a.reg.ev), 'The advert also says registration is not possible. Could you confirm that?']);
  else items.push(['Registration', 'Not mentioned', ev('none'), 'The advert does not mention registration. Can I register with the municipality at this address?']);
  if (a.total == null) items.push(['Total per month', 'Extra costs not stated', ev('none'), 'The advert does not list what comes on top of the rent. What are the monthly costs for gas, water, electricity and service costs?']);
  if (persona === 'lina' && a.intl == null) items.push(['Open to internationals', 'Not mentioned', ev('none'), 'I am an international student. Is that a problem for you?']);
  if (a.dep == null) items.push(['Deposit', 'Not stated', ev('none'), 'How much is the deposit (borg)?']);
  if (a.terms?.includes('Kijkavond')) items.push(['Viewing', 'The advert mentions a kijkavond', ev('inferred'), 'When is the viewing evening, and can I come?']);
  return items;
}
function draftFor(a, persona) {
  const P = PERSONAS[persona];
  const what = `your ${(TYPE[a.t] || 'home').toLowerCase()} in ${hoodShort(a)}`;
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
  const conf = confirmList(a, persona).filter(i => !i[2].includes('ev-stated') || i[0] === 'Occupancy');
  app().innerHTML = `<div class="wrap"><a class="back" href="#/advert/${a.id}${pq()}">‹ Back to the advert</a>
  <h1>Application preview · nothing is sent</h1><p class="mute" style="font-size:17px;margin:14px 0 22px">${esc(title(a))}, ${esc(hoodShort(a))} · ${a.total != null ? eur(a.total) + ' /month, all in' : eur(a.rent) + ' /month rent'}</p>
  <div class="apply"><div class="stack" style="gap:16px">
    <div class="panel"><h2>What this advert tells you</h2><p class="sub">Each fact shows where it comes from.</p>${known.join('')}</div>
    <div class="panel"><h2>Details to confirm with the landlord</h2><p class="sub">Things the advert leaves out, or that we read from the text, are worth checking before you rely on them.</p>${conf.map(i => fr(i[0], esc(i[1]), i[2])).join('') || '<p class="small mute">Nothing important is missing.</p>'}</div>
  </div>
  <div class="panel"><h2>Your draft message</h2><p class="sub">Review and edit before using this draft.${persona ? ' Personal details come from the search you started from.' : ''}</p>
    <label class="sr" for="draft">Draft message</label><textarea id="draft" class="draft">${esc(draft)}</textarea>
    <a class="btn yellow block" href="#/sent/${a.id}${pq()}" id="prev">Preview message</a>
    <p class="small mute" style="margin-top:12px">This is a demo. No message is sent and nothing is shared with the landlord.</p></div></div></div>`;
  $('#draft').oninput = e => sessionStorage.setItem(key, e.target.value);
  $('#prev').onclick = () => sessionStorage.setItem(key, $('#draft').value);
}
function pageSent(id) {
  const a = BYID[id]; if (!a) return pageAdvert(id);
  const key = 'wm-draft-' + id + '-' + (F.p || '');
  const draft = sessionStorage.getItem(key) || draftFor(a, F.p);
  app().innerHTML = `<div class="wrap page" style="max-width:1200px"><h1>Message preview · nothing sent</h1><p style="margin:14px 0 22px">This is a demo. Nothing has been sent or shared with the landlord.</p>
    <h2 style="font-weight:500;margin-bottom:14px">Your draft</h2><div class="panel" style="white-space:pre-line;max-width:680px;border-color:var(--ink);font-size:14px">${esc(draft)}</div>
    <div class="stack" style="margin-top:20px"><a class="btn yellow block" href="#/apply/${id}${pq()}">Back to edit this draft</a><a class="btn block" href="#/advert/${id}${pq()}">Back to the advert</a></div></div>`;
}

/* ----- compare ----- */
function pageCompare() {
  const list = CMP.get().map(id => BYID[id]).filter(Boolean);
  const row = (k, v, s) => `<div class="row"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  app().innerHTML = `<div class="wrap page"><h1>Compare listings</h1><p style="margin:16px 0 28px">See the facts and the open questions side by side, with where each fact comes from.</p>
  ${!list.length ? `<div class="empty-state"><h2>Nothing to compare yet</h2><p class="mute">Open an advert and choose “Add to compare”. You can compare up to three.</p><a class="btn yellow" href="#/listings">Go to rental listings</a></div>` : `<div class="cmp">${list.map(a => `<div class="cmpcard"><p class="small" style="font-weight:600">Selected for comparison</p><h2 style="font-weight:500;margin:14px 0">${esc(title(a))}</h2><p class="mute" style="margin-bottom:14px">${esc(hoodShort(a))}, postcode ${a.pc}${kbTxt(a) ? ' · ' + esc(kbTxt(a)) : ''}</p>
    ${row('Monthly total', a.total != null ? `${eur(a.total)}${a.util ? ' · utilities included' : ''}` : `${eur(a.rent)} rent; extras not stated`, a.total != null ? ev('inferred') : ev('none'))}
    ${row('Registration', regTxt(a.reg), a.reg.ev === 'none' ? ev('none') : ev(a.reg.ev))}
    ${row('Occupancy', a.people != null ? esc(peopleTxt(a.people)) : 'Not stated', a.people != null ? ev('stated') : ev('none'))}
    ${row('Who it’s for', esc(whoFor(a)), ev('stated'))}
    ${row('Length of stay', esc(stayTxt(a)), ev('inferred'))}
    ${row('Deposit', a.dep != null ? eur(a.dep) : 'Not stated', a.dep != null ? ev('stated') : ev('none'))}
    ${row('Neighbourhood (2020)', LIVE[area(a).cls], ev('official'))}
    <div class="stack" style="margin-top:14px"><a class="btn block" href="#/advert/${a.id}">Read original advert</a><button class="btn block" data-rm="${a.id}">Remove from comparison</button></div></div>`).join('')}</div>
    <div class="stack" style="margin-top:20px"><button class="btn block" id="clr">Clear comparison</button><a class="btn block" href="#/listings">Back to rental listings</a></div>`}</div>`;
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
    <div class="draftnote"><b>WHERE THESE COME FROM</b><p style="margin-top:6px">Each definition links to its source and says when we checked it. Contract guidance links to current government rules; it does not change the terms of these 2019–2020 adverts.</p></div>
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
    ['From the landlord', 'The landlord filled this in on Kamernet.', 'Rent, size, furnishing, pets, dates, who the home is for, own or shared kitchen and bathroom.'],
    ['Auto-extracted', 'We worked this out from the advert automatically: by spotting key words in the description, or by calculating from the landlord’s fields. No one checked it by hand.', `Registration (${c(a => a.reg.ev === 'inferred')} adverts), places nearby (${c(a => a.nearby?.ev === 'inferred')}) and a view (${c(a => a.view?.ev === 'inferred')}) found by key words. Total monthly cost (${c(a => a.total != null)} adverts), open to students, open to internationals (${c(a => a.intl != null)} adverts say so in words), own kitchen and bathroom, length of stay. “Kaal” means no floors or curtains.`],
    ['Not in the advert', 'The advert does not say this.', 'The landlord may still mention it in the text, so read the full advert. Tick “Also show adverts that don’t say” to see these adverts.'],
    ['Checked by our team', 'One of us read the advert and noted this.', `Registration, places nearby and view, on 450 adverts (${c(a => a.reg.ev === 'hand')} of them are on this site). We used them to test the key words against two machine-learning models; the key words did best for all four labels.`],
    ['Government data', 'Looked up by postcode in a government dataset.', `Neighbourhood rating and its five parts from the Leefbaarometer 2020 for ${Object.keys(AREAS).length} postcode areas, neighbourhood names from CBS.`],
  ];
  const ex = ADS.find(a => a.id === 'room-1691596') || ADS.find(a => a.reg.ev === 'inferred' && a.reg.v === 'possible');
  const exq = quotes(ex)[0] || '';
  app().innerHTML = `<div class="wrap page"><h1>Every fact says how we know it</h1><p class="mute" style="font-size:17px;margin:16px 0 24px;max-width:1100px">Adverts describe homes in their own words. We turn each one into the same set of facts, and mark each fact with where it came from, so you can decide how much to trust it.</p>
  <div class="box" style="border:1px solid var(--line)"><h3>Limits</h3><p class="small mute">Adverts are from 2019–2020. Prices and contract law have changed since. Photos load from Kamernet where the advert’s photo still exists, and remain the property of the advertiser. When a photo is gone, we show an AI picture instead, labelled as such: nine were made from the text of nine adverts, and every other advert shows one of them as an example of a similar home.</p></div>
  <h2 style="margin:32px 0 16px;font-weight:500">Where each detail comes from</h2>
  <div class="lgrid">${L.map(([h, s, d], i) => `<div><h3>${ev(['stated', 'inferred', 'none', 'hand', 'official'][i], h)}</h3><p style="font-weight:500;font-size:14px">${s}</p><p class="small mute">${d}</p></div>`).join('')}</div>
  <div class="box" style="margin-top:16px"><h3>A label, in context</h3><div class="lgrid" style="margin-top:8px"><div style="background:none;padding:0"><span class="small mute">WORDS IN THE ADVERT</span><p style="font-size:18px;font-weight:500">“${esc(exq)}”</p></div>
    <div style="background:none;padding:0"><span class="small mute">LABEL SHOWN ON THE SITE</span><p class="small">Registration ${esc(ex.reg.v)}<br>${ev(ex.reg.ev, ex.reg.ev === 'hand' ? 'Checked by our team' : 'Found by key words in the description')}</p><a class="small" href="#/advert/${ex.id}">Open this advert →</a></div></div></div>
  <h2 style="margin:32px 0 16px;font-weight:500">From advert to label</h2>
  <div class="steps">${[['01', `${fmtN(ADS.length)} adverts`, 'Kamernet, July 2019 to March 2020, duplicates and price typos removed'], ['02', 'Hand labels', '450 adverts labelled by hand for registration, places nearby, quiet surroundings and view'], ['03', 'Key words', 'Key words beat logistic regression and a random forest on all four labels, so key words label the other adverts'], ['04', 'One shared structure', 'Every advert is stored the same way: the home, its terms, its neighbourhood and where each fact comes from'], ['05', 'This site', 'Every fact shown with its evidence']].map(s => `<div><b class="n">${s[0]}</b><b>${s[1]}</b><p class="small mute">${s[2]}</p></div>`).join('')}</div>
  <h2 style="margin:32px 0 16px;font-weight:500">Data sources</h2>
  <div class="lgrid"><div><h3>Netherlands Rent Properties</h3><p class="small mute">A scrape of kamernet.nl published on Kaggle by Juan Gesino, CC BY 4.0. Rooms dominate; one platform only.</p><a class="small" href="https://www.kaggle.com/datasets/juangesino/netherlands-rent-properties" target="_blank" rel="noopener">Open dataset and licence ↗</a></div>
  <div><h3>Leefbaarometer 2020</h3><p class="small mute">The government’s liveability score. We show its official class and five-part breakdown, looked up by 4-digit postcode. Neighbourhood names come from CBS.</p><a class="small" href="https://www.leefbaarometer.nl" target="_blank" rel="noopener">Open the Leefbaarometer ↗</a></div></div></div>`;
}

/* ---------- router ---------- */
function route() {
  const {parts, q} = parseHash();
  const view = parts[0] === 'archive' ? 'listings' : (parts[0] || '');
  F = {...q};
  if (view !== 'listings') { MAP = null; openMenu = null; }
  $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === view || (a.dataset.nav === 'listings' && ['listings', 'advert', 'apply', 'sent', 'filters'].includes(view))));
  $$('[data-nav][aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
  app().onchange = null; app().onclick = null;
  ({'': pageHome, listings: pageArchive, filters: pageFilters, advert: () => pageAdvert(parts[1]), apply: () => pageApply(parts[1]), sent: () => pageSent(parts[1]), compare: pageCompare, terms: () => pageTerms(q), labels: pageLabels}[view] || pageHome)();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
Promise.all([fetch('data/adverts.json').then(r => r.json()), fetch('data/terms.json').then(r => r.json())]).then(([d, t]) => {
  ADS = d.adverts; AREAS = d.areas; TERMS = t; ADS.forEach(a => BYID[a.id] = a);
  paintCmp(); route();
}).catch(() => { app().innerHTML = '<div class="wrap page"><h1>The adverts could not be loaded</h1><p class="mute" style="margin-top:12px">Open this site through a web server (for example GitHub Pages, or run <code>python3 -m http.server</code> in this folder), not by double-clicking index.html.</p></div>'; });
