/* Sample data, formatting, icons and charts shared by the three mockups in this folder,
   so all three show the same figures. Mockups only: the app builds these with React,
   Recharts and lucide-react (docs/spec.md section 2). "Today" is Thursday, Dec 17, 2026. */
(function () {
  'use strict';

  const TODAY = new Date(2026, 11, 17);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Stage colors and probabilities: docs/spec.md section 7.3.
  const STAGES = [
    { key: 'new', name: 'New', color: '#F78C6B', tint: '#FEEAE4', prob: 5, open: true },
    { key: 'qualified', name: 'Qualified', color: '#118AB2', tint: '#D4EAF1', prob: 20, open: true },
    { key: 'proposal', name: 'Proposal', color: '#FFC145', tint: '#FFF4DE', prob: 40, open: true },
    { key: 'negotiation', name: 'Negotiation', color: '#EF476F', tint: '#FCDEE5', prob: 70, open: true },
    { key: 'won', name: 'Won', color: '#06D6A0', tint: '#D2F8EE', prob: 100, open: false },
    { key: 'lost', name: 'Lost', color: '#8FA3AA', tint: '#EBEEF0', prob: 0, open: false },
  ];

  // Each pipeline column top to bottom: [deal, organization, value, close date].
  // Won lists its newest cards only; WON_BY_MONTH holds every won deal.
  const COLUMNS = {
    new: [
      ['Ashford Analytics Add-on', 'Ashford Capital', 60000, '2027-04-16'],
      ['Halcyon Annual Plan', 'Halcyon Packaging', 27500, '2027-03-05'],
      ['Copperleaf Data Migration', 'Copperleaf Pharmacy', 15000, '2027-01-22'],
      ['Larkspur Student Portal', 'Larkspur Academy', 24000, '2027-03-12'],
      ['Foxglove Store Pilot', 'Foxglove Home', 12500, '2027-02-05'],
      ['Westgate Annual Plan', 'Westgate Distribution', 48000, '2027-04-02'],
      ['Oakmont Scheduling Add-on', 'Oakmont Dental Group', 9500, '2027-01-29'],
      ['Meridian Annual Plan', 'Meridian Learning', 36000, '2027-03-26'],
      ['Riverbend Implementation', 'Riverbend Outfitters', 18000, '2027-02-19'],
    ],
    qualified: [
      ['Summit Ridge Annual Plan', 'Summit Ridge Credit Union', 96000, '2027-03-31'],
      ['Cedar Point Implementation', 'Cedar Point Medical', 18500, '2026-12-11'],
      ['Bluewater Fleet Plan', 'Bluewater Freight', 75000, '2027-03-19'],
      ['Granite Peak Branch Rollout', 'Granite Peak Bank', 42000, '2027-02-12'],
      ['Pinecrest District Plan', 'Pinecrest Schools', 30000, '2027-01-15'],
      ['Quarry Lane Second Site', 'Quarry Lane Foods', 12000, '2027-01-08'],
      ['Fieldstone Claims Team Plan', 'Fieldstone Insurance', 54000, '2027-02-26'],
      ['Silverline Implementation', 'Silverline Plastics', 22500, '2027-01-30'],
    ],
    proposal: [
      ['Kestrel Expansion Seats', 'Kestrel Manufacturing', 72000, '2026-12-23'],
      ['Brightline Enterprise Plan', 'Brightline Logistics', 110000, '2027-02-10'],
      ['Juniper Implementation', 'Juniper Labs', 28000, '2026-12-04'],
      ['Tallgrass Annual Plan', 'Tallgrass Logistics', 64000, '2027-01-20'],
      ['Harborview Expansion Seats', 'Harborview Health', 38000, '2027-01-28'],
      ['Redwood Onboarding', 'Redwood Community College', 16500, '2026-12-31'],
      ['Maple & Oak Store Rollout', 'Maple & Oak Retail', 45000, '2027-01-14'],
    ],
    negotiation: [
      ['Westgate Implementation', 'Westgate Distribution', 58000, '2027-01-06'],
      ['Ironvale Annual Plan', 'Ironvale Tooling', 88000, '2026-12-30'],
      ['Riverbend Annual Plan', 'Riverbend Outfitters', 34000, '2026-12-10'],
      ['Northgate Annual Plan', 'Northgate Health Partners', 125000, '2027-01-12'],
      ['Meridian Implementation', 'Meridian Learning', 52000, '2026-11-30'],
      ['Bluewater Data Migration', 'Bluewater Freight', 19500, '2026-12-22'],
    ],
    won: [
      ['Harborview Annual Plan', 'Harborview Health', 72000, '2026-12-16'],
      ['Quarry Lane Implementation', 'Quarry Lane Foods', 24000, '2026-12-08'],
      ['Summit Ridge Implementation', 'Summit Ridge Credit Union', 38500, '2026-11-24'],
      ['Pinecrest Annual Plan', 'Pinecrest Schools', 56000, '2026-11-13'],
      ['Ashford Annual Plan', 'Ashford Capital', 74000, '2026-11-05'],
      ['Tallgrass Implementation', 'Tallgrass Logistics', 29000, '2026-10-28'],
      ['Fieldstone Annual Plan', 'Fieldstone Insurance', 88000, '2026-10-21'],
      ['Oakmont Annual Plan', 'Oakmont Dental Group', 46000, '2026-10-09'],
      ['Copperleaf Annual Plan', 'Copperleaf Pharmacy', 40000, '2026-10-02'],
    ],
    lost: [
      ['Larkspur Annual Plan', 'Larkspur Academy', 48000, '2026-12-03'],
      ['Foxglove Implementation', 'Foxglove Home', 14000, '2026-11-19'],
      ['Brightline Pilot', 'Brightline Logistics', 9000, '2026-11-02'],
      ['Pinecrest Implementation', 'Pinecrest Schools', 21000, '2026-10-15'],
      ['Halcyon Implementation', 'Halcyon Packaging', 16000, '2026-09-29'],
      ['Cedar Point Annual Plan', 'Cedar Point Medical', 62000, '2026-09-10'],
      ['Redwood Annual Plan', 'Redwood Community College', 34000, '2026-08-12'],
      ['Granite Peak Implementation', 'Granite Peak Bank', 27000, '2026-07-02'],
      ['Kestrel Pilot', 'Kestrel Manufacturing', 8000, '2026-05-20'],
      ['Bluewater Implementation', 'Bluewater Freight', 33000, '2026-04-07'],
    ],
  };

  // Won deals by close-date month, Jan to Dec 2026: [deals, value].
  const WON_BY_MONTH = [
    [2, 64000], [3, 98500], [2, 71000], [4, 152000], [3, 118500], [3, 126000],
    [2, 87000], [4, 189500], [3, 141000], [4, 203000], [3, 168500], [2, 96000],
  ];

  // Follow-ups not done, due up to 7 days from today: [description, record, due date].
  const FOLLOW_UPS = [
    ['Send revised quote for 40 extra seats', 'Kestrel Expansion Seats', '2026-12-12'],
    ['Chase the signed order form', 'Riverbend Annual Plan', '2026-12-14'],
    ['Call back about the security questionnaire', 'Elena Ortiz', '2026-12-15'],
    ['Ask for feedback on the pilot', 'Juniper Implementation', '2026-12-16'],
    ['Confirm the kickoff date with IT', 'Ironvale Annual Plan', '2026-12-17'],
    ['Send the healthcare case study', 'Marcus Bell', '2026-12-17'],
    ['Book a demo for the finance team', 'Bluewater Data Migration', '2026-12-18'],
    ['Check on budget approval', 'Grace Liu', '2026-12-21'],
    ['Share the implementation timeline', 'Westgate Implementation', '2026-12-22'],
    ['Renewal check-in call', 'Samuel Okafor', '2026-12-23'],
    ['Send year-end pricing', 'Northgate Annual Plan', '2026-12-24'],
  ];

  // The 10 newest activities: [type, description, record, when].
  const ACTIVITIES = [
    ['stage', 'Moved from Proposal to Negotiation', 'Westgate Implementation', '2 hours ago'],
    ['call', 'Walked through the pricing tiers with their CFO', 'Northgate Annual Plan', '3 hours ago'],
    ['email', 'Sent the order form and data processing agreement', 'Ironvale Annual Plan', '5 hours ago'],
    ['status', 'Became a customer when Harborview Annual Plan was won', 'Priya Raman', '1 day ago'],
    ['stage', 'Moved from Negotiation to Won', 'Harborview Annual Plan', '1 day ago'],
    ['note', 'Procurement wants a three-year term with yearly billing', 'Brightline Enterprise Plan', '1 day ago'],
    ['stage', 'Moved from New to Qualified', 'Summit Ridge Annual Plan', '2 days ago'],
    ['call', 'Intro call with the head of operations', 'Hannah Kerr', '2 days ago'],
    ['email', 'Shared the security overview', 'Elena Ortiz', '3 days ago'],
    ['note', 'Budget is confirmed for the first quarter', 'Fieldstone Claims Team Plan', '4 days ago'],
  ];

  // ---- Formatting (docs/spec.md section 7.7) ----

  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const dayDiff = (s) => Math.round((parseDate(s) - TODAY) / 86400000);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);

  function short(v) {
    const one = (n) => String(Math.round(n * 10) / 10);
    if (v >= 1e6) return '$' + one(v / 1e6) + 'M';
    if (v >= 1e3) return '$' + one(v / 1e3) + 'k';
    return '$' + v;
  }

  function shortDate(s) {
    const d = parseDate(s);
    const year = d.getFullYear() !== TODAY.getFullYear() ? ', ' + d.getFullYear() : '';
    return MONTHS[d.getMonth()] + ' ' + d.getDate() + year;
  }

  function due(s) {
    const n = dayDiff(s);
    if (n < 0) return { kind: 'overdue', text: -n + (n === -1 ? ' day' : ' days') + ' overdue' };
    if (n === 0) return { kind: 'today', text: 'Today' };
    const d = parseDate(s);
    return { kind: 'soon', text: DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() };
  }

  const todayLong = DAYS_LONG[TODAY.getDay()] + ', ' + MONTHS_LONG[TODAY.getMonth()] + ' ' +
    TODAY.getDate() + ', ' + TODAY.getFullYear();

  // ---- Figures worked out from the data ----

  const columns = STAGES.map((stage) => {
    const deals = COLUMNS[stage.key].map(([name, org, value, close]) => ({
      name, org, value, close, stage,
      late: stage.open && dayDiff(close) < 0,
    }));
    let count = deals.length;
    let value = sum(deals, (d) => d.value);
    if (stage.key === 'won') {
      count = sum(WON_BY_MONTH, (m) => m[0]);
      value = sum(WON_BY_MONTH, (m) => m[1]);
    }
    const expected = stage.open ? sum(deals, (d) => (d.value * stage.prob) / 100) : null;
    return { stage, deals, count, value, expected };
  });

  const openCols = columns.filter((c) => c.stage.open);
  const followUps = FOLLOW_UPS.map(([text, record, date]) => ({ text, record, date, due: due(date) }));

  const totals = {
    openValue: sum(openCols, (c) => c.value),
    openCount: sum(openCols, (c) => c.count),
    expected: sum(openCols, (c) => c.expected),
    wonMonthCount: WON_BY_MONTH[11][0],
    wonMonthValue: WON_BY_MONTH[11][1],
    overdue: followUps.filter((f) => f.due.kind === 'overdue').length,
    dueSoon: followUps.filter((f) => f.due.kind !== 'overdue').length,
  };

  // Funnel (spec concern 6): value of deals at each stage or further along now,
  // open and won in the last 12 months, lost left out.
  const funnel = columns.slice(0, 5).map((c, i) => {
    const later = columns.slice(i, 5);
    return { stage: c.stage, value: sum(later, (x) => x.value), count: sum(later, (x) => x.count) };
  });

  const months = WON_BY_MONTH.map(([count, value], i) => ({
    label: MONTHS[i], year: i === 0 ? '2026' : '', long: MONTHS_LONG[i] + ' 2026',
    count, value, partial: i === 11,
  }));

  // ---- Icons (lucide shapes) ----

  const ICONS = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    kanban: '<path d="M6 5v11"/><path d="M12 5v6"/><path d="M18 5v14"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
    swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    won: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
  };
  const icon = (name, cls = '') =>
    `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  // ---- Shared markup; each mockup styles it ----

  const NAV = [['Dashboard', 'dashboard'], ['Organizations', 'building'], ['Contacts', 'users'],
    ['Deals', 'briefcase'], ['Pipeline', 'kanban']];

  const navItems = (current) => NAV.map(([label, ic]) => {
    const on = label === current;
    return `<li><a href="#" class="nav-link${on ? ' is-current' : ''}"${on ? ' aria-current="page"' : ''}>` +
      `${icon(ic)}<span>${label}</span></a></li>`;
  }).join('');

  const dueBadge = (d) => `<span class="due due--${d.kind}">${d.kind === 'overdue' ? icon('clock') : ''}${d.text}</span>`;

  // dueOutside puts the due label after the text instead of beside the record link.
  function followUp(f, { dueOutside = false } = {}) {
    return `<li class="fu fu--${f.due.kind}">` +
      `<input type="checkbox" class="check" aria-label="Mark done: ${esc(f.text)}">` +
      `<div class="fu-body"><p class="fu-text">${esc(f.text)}</p>` +
      `<p class="fu-meta">${dueOutside ? '' : dueBadge(f.due)}<a href="#">${esc(f.record)}</a></p></div>` +
      `${dueOutside ? dueBadge(f.due) : ''}</li>`;
  }

  const TYPE_ICON = { stage: 'swap', status: 'userCheck', call: 'phone', email: 'mail', note: 'note' };
  function activity([type, text, record, when]) {
    const auto = type === 'stage' || type === 'status';
    return `<li class="act${auto ? ' is-auto' : ''}">` +
      `<span class="act-icon act-icon--${type}">${icon(TYPE_ICON[type])}</span>` +
      `<div class="act-body"><p class="act-text">${esc(text)}</p>` +
      `<p class="act-meta"><a href="#">${esc(record)}</a><span>${when}</span>` +
      `${auto ? '<span class="act-auto">Automatic</span>' : ''}</p></div></li>`;
  }

  function card(d) {
    const label = `${d.name}, ${d.org}, ${money(d.value)}, closes ${shortDate(d.close)}${d.late ? ', late' : ''}`;
    return `<article class="card${d.late ? ' is-late' : ''}" tabindex="0" aria-label="${esc(label)}">` +
      `<div class="card-head"><h3 class="card-name">${esc(d.name)}</h3>` +
      `<button class="card-menu" type="button" aria-label="Move or open ${esc(d.name)}">${icon('more')}</button></div>` +
      `<p class="card-org">${esc(d.org)}</p>` +
      `${d.late ? `<p class="card-late"><span class="badge-late">${icon('clock')}Late</span></p>` : ''}` +
      `<div class="card-foot"><span class="card-value">${short(d.value)}</span>` +
      `<span class="card-date">${icon('calendar')}${shortDate(d.close)}</span></div></article>`;
  }

  // ---- Charts (docs/spec.md section 7.6) ----

  function niceStep(max, n) {
    const raw = max / n;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }

  function xLabels(cx, i, H, m, slot) {
    const d = months[i];
    if (slot < 34 && i % 2) return '';
    let s = `<text class="c-axis" x="${cx}" y="${H - m.b + 20}" text-anchor="middle">${d.label}</text>`;
    if (d.year) s += `<text class="c-axis" x="${cx}" y="${H - m.b + 35}" text-anchor="middle">${d.year}</text>`;
    return s;
  }

  // Revenue won by month: one Sea Green series, 2px line, 8px markers, a flat 10% tint under it.
  function lineChart(el, { height, color = '#06D6A0' } = {}) {
    const W = el.clientWidth, H = height || el.clientHeight, m = { l: 56, r: 56, t: 28, b: 44 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b, n = months.length, slot = pw / (n - 1);
    const max = Math.max(...months.map((d) => d.value));
    const step = niceStep(max, 5), top = Math.ceil(max / step) * step;
    const x = (i) => m.l + slot * i;
    const y = (v) => m.t + ph - (v / top) * ph;
    let s = '';
    for (let v = 0; v <= top; v += step) {
      s += `<line class="c-grid" x1="${m.l}" x2="${W - m.r + 12}" y1="${y(v)}" y2="${y(v)}"/>` +
        `<text class="c-axis num" x="${m.l - 12}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
    }
    months.forEach((d, i) => {
      const tip = `<b>${d.long}${d.partial ? ' so far' : ''}</b><br>${money(d.value)} won`;
      s += `<g class="c-col" data-tip="${tip}"><rect class="c-hit" x="${x(i) - slot / 2}" y="${m.t - 8}" ` +
        `width="${slot}" height="${ph + 8}" rx="6"/></g>` + xLabels(x(i), i, H, m, slot);
    });
    const pts = months.map((d, i) => [x(i), y(d.value)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
    s += `<path class="c-mark" d="${line}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="${color}" fill-opacity="0.1"/>`;
    s += `<path class="c-mark" d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    pts.forEach(([px, py]) => { s += `<circle class="c-mark" cx="${px}" cy="${py}" r="5" fill="${color}" stroke="#fff" stroke-width="2"/>`; });
    const iMax = months.findIndex((d) => d.value === max), last = n - 1;
    s += `<text class="c-label c-mark" x="${pts[iMax][0]}" y="${pts[iMax][1] - 14}" text-anchor="middle">${short(max)}</text>`;
    if (iMax !== last) s += `<text class="c-label c-mark" x="${pts[last][0] + 12}" y="${pts[last][1] + 4}">${short(months[last].value)}</text>`;
    const label = `Revenue won by month, January to December 2026. Highest in ${months[iMax].long} at ${money(max)}. ` +
      `${months[last].long} so far: ${money(months[last].value)}.`;
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${label}">${s}</svg>`;
  }

  // Deals won by month: Sea Green columns, at most 24px wide, rounded at the top only.
  function barChart(el, { height, color = '#06D6A0' } = {}) {
    const W = el.clientWidth, H = height || el.clientHeight, m = { l: 36, r: 8, t: 24, b: 44 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b, slot = pw / months.length;
    const max = Math.max(...months.map((d) => d.count));
    const step = niceStep(max, 4), top = Math.ceil(max / step) * step;
    const y = (v) => m.t + ph - (v / top) * ph;
    const bw = Math.min(24, slot * 0.56), r = 4, base = m.t + ph;
    let s = '';
    for (let v = 0; v <= top; v += step) {
      s += `<line class="c-grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>` +
        `<text class="c-axis num" x="${m.l - 12}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    }
    months.forEach((d, i) => {
      const cx = m.l + slot * i + slot / 2, bx = cx - bw / 2, by = y(d.count);
      const tip = `<b>${d.long}${d.partial ? ' so far' : ''}</b><br>${d.count} deals won`;
      s += `<g class="c-col" data-tip="${tip}"><rect class="c-hit" x="${m.l + slot * i + 1}" y="${m.t - 8}" ` +
        `width="${slot - 2}" height="${ph + 8}" rx="6"/>` +
        `<path class="c-mark" d="M${bx},${base}V${by + r}Q${bx},${by} ${bx + r},${by}H${bx + bw - r}` +
        `Q${bx + bw},${by} ${bx + bw},${by + r}V${base}Z" fill="${color}"/></g>` + xLabels(cx, i, H, m, slot);
    });
    const lastX = m.l + slot * (months.length - 0.5);
    s += `<text class="c-label c-mark" x="${lastX}" y="${y(months[11].count) - 8}" text-anchor="middle">${months[11].count}</text>`;
    const label = `Deals won by month, January to December 2026, between ${Math.min(...months.map((d) => d.count))} ` +
      `and ${max} a month. ${months[11].long} so far: ${months[11].count}.`;
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${label}">${s}</svg>`;
  }

  // ---- Tooltips and start-up ----

  function wireTooltips() {
    const tip = document.createElement('div');
    tip.className = 'tooltip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    document.addEventListener('mouseover', (e) => {
      const t = e.target.closest && e.target.closest('[data-tip]');
      if (t) { tip.innerHTML = t.getAttribute('data-tip'); tip.style.display = 'block'; } else tip.style.display = 'none';
    });
    document.addEventListener('mousemove', (e) => {
      tip.style.left = e.pageX + 14 + 'px';
      tip.style.top = e.pageY + 14 + 'px';
    });
  }

  // Runs the mockup's drawing once the fonts are in, then marks the page ready for screenshots.
  function ready(draw) {
    document.querySelectorAll('[data-nav]').forEach((ul) => { ul.innerHTML = navItems(ul.dataset.nav); });
    document.querySelectorAll('[data-icon]').forEach((el) => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)); });
    document.fonts.ready.then(() => {
      draw();
      wireTooltips();
      document.body.setAttribute('data-ready', '');
    });
  }

  window.MOCK = {
    STAGES, columns, totals, funnel, months, followUps, ACTIVITIES, todayLong,
    money, short, shortDate, esc, icon, navItems, followUp, activity, card, dueBadge,
    lineChart, barChart, ready,
  };
})();
