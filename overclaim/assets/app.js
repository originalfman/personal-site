import { analyse, encodeState, decodeState, EXAMPLE, VERDICTS, MAX_CHANNELS } from './engine.js';
import { config } from './config.js';
import './site.js';

const $ = (s) => document.querySelector(s);
const FIELDS = ['revenue', 'orders', 'marginPct', 'newPct', 'baselinePct'];
const gbp = (n) => (n < 0 ? '−' : '') + '£' + Math.abs(Math.round(n)).toLocaleString('en-GB');
const pct = (n) => (Number.isFinite(n) ? Math.round(n * 100) + '%' : 'over 999%');
const ratio = (n) => n.toFixed(2).replace(/\.?0+$/, '');

const copy = (s) => ({ ...s, channels: s.channels.map((c) => ({ ...c })) });
const shared = decodeState(location.hash);
let state = shared || copy(EXAMPLE);
let isExample = !shared;

const rowsEl = $('#channels');
const claimsBar = $('#claims-bar');
const tip = $('#tip');

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

// People paste "£60,000" as often as they type 60000.
function parseMoney(raw) {
  const s = raw.replace(/[£,\s]/g, '');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function bindNumber(input, set) {
  input.addEventListener('input', () => {
    const v = parseMoney(input.value);
    const bad = v === undefined || (input.dataset.max && v > Number(input.dataset.max));
    input.setAttribute('aria-invalid', String(bad));
    if (bad) { showError(input.dataset.max ? `Enter a number from 0 to ${input.dataset.max}.` : 'Enter a positive number, for example 60,000.'); return; }
    showError('');
    set(v);
    touched();
  });
  input.addEventListener('blur', () => {
    const v = parseMoney(input.value);
    if (v !== undefined && v !== null) input.value = v.toLocaleString('en-GB');
  });
}

function showError(msg) { $('#input-error').textContent = msg; }

function touched() {
  if (isExample) { isExample = false; $('#example-note').textContent = 'These are your figures. They stay in this browser.'; }
  render();
}

function buildRows() {
  rowsEl.replaceChildren(...state.channels.map((c, i) => {
    const tr = el('tr');
    const cell = (label, ...kids) => { const td = el('td'); td.dataset.label = label; td.append(...kids); return td; };
    const input = (key, label, money) => {
      const n = el('input', money ? 'num' : '');
      n.type = 'text';
      n.value = money ? (c[key] ?? '').toLocaleString('en-GB') : c[key];
      n.setAttribute('aria-label', `${label}, channel ${i + 1}`);
      if (money) { n.inputMode = 'decimal'; bindNumber(n, (v) => { c[key] = v; }); }
      else { n.maxLength = 40; n.addEventListener('input', () => { c.name = n.value; touched(); }); }
      return n;
    };
    const name = el('div', 'chan');
    name.append(el('span', `swatch c${i + 1}`), input('name', 'Channel name'));
    const meter = el('div', 'meter');
    meter.append(el('span', `fill c${i + 1}`), el('span', 'mark'));
    const need = el('div', 'need');
    need.append(el('b', 'need-num'), meter);
    const v = el('div', 'verdict');
    v.append(el('strong'), el('span'));
    const rm = el('button', 'remove', 'Remove');
    rm.type = 'button';
    rm.setAttribute('aria-label', `Remove ${c.name || 'channel ' + (i + 1)}`);
    rm.disabled = state.channels.length === 1;
    rm.addEventListener('click', () => { state.channels.splice(i, 1); buildRows(); touched(); $('#add').focus(); });
    tr.append(
      cell('Channel', name),
      cell('Ad spend', input('spend', 'Ad spend in pounds', true)),
      cell('Sales it claims', input('claimed', 'Sales it claims in pounds', true)),
      cell('Must be real to break even', need),
      cell('Verdict', v),
      cell('', rm),
    );
    return tr;
  }));
  $('#add').disabled = state.channels.length >= MAX_CHANNELS;
}

function fillFields() {
  FIELDS.forEach((f) => { $('#' + f).value = (state[f] ?? '').toLocaleString('en-GB'); });
  $('#vat').checked = state.claimsIncludeVat;
}

function headline(r) {
  if (!r.revenue || !r.claimed) return ['Add your sales and at least one channel.', ''];
  if (r.impossible > 0) return [gbp(r.impossible), 'in claimed sales that cannot be real. Your platforms claim more than you sold in total.'];
  if (r.overCeiling > 0) return [gbp(r.overCeiling), 'claimed beyond what ads could have driven, once you allow for sales you would have made anyway.'];
  return ['No overclaim found', 'The claims fit inside your sales. That makes them possible, not proven.'];
}

function render() {
  const r = analyse(state);
  const [big, rest] = headline(r);
  const bigEl = $('#big');
  bigEl.textContent = big;
  bigEl.dataset.kind = /^£/.test(big) ? 'number' : 'words';
  // The figure gets physically wider the more the platforms overstate.
  const stretch = r.claimRatio ? Math.min(125, Math.max(62, 62 + (r.claimRatio - 0.7) * 80)) : 90;
  bigEl.style.fontStretch = stretch + '%';
  $('#big-rest').textContent = rest;

  const max = Math.max(r.claimed, r.revenue, 1);
  let start = 0;
  claimsBar.replaceChildren(...r.channels.flatMap((c, i) => {
    if (!c.claimed) return [];
    const crossed = r.impossible > 0 && start < r.revenue && start + c.claimed > r.revenue;
    start += c.claimed;
    const seg = el('div', `seg c${i + 1}`);
    seg.style.width = (c.claimed / max) * 100 + '%';
    seg.tabIndex = 0;
    const text = `${c.name} claims ${gbp(c.claimed)}` + (c.roas ? `, a reported return of ${ratio(c.roas)}` : '');
    seg.setAttribute('role', 'img');
    seg.setAttribute('aria-label', text);
    if (c.claimed / max > 0.13 && !crossed) seg.append(el('span', '', c.name));
    const show = () => { tip.textContent = text; tip.hidden = false; tip.style.left = Math.min(seg.offsetLeft, claimsBar.offsetWidth - 230) + 'px'; };
    seg.addEventListener('pointerenter', show);
    seg.addEventListener('focus', show);
    seg.addEventListener('pointerleave', () => { tip.hidden = true; });
    seg.addEventListener('blur', () => { tip.hidden = true; });
    return [seg];
  }));
  $('#legend').replaceChildren(...r.channels.map((c, i) => {
    const li = el('li'); li.append(el('span', `swatch c${i + 1}`), document.createTextNode(`${c.name} ${gbp(c.claimed)}`)); return li;
  }));
  $('#sold-bar').style.width = (r.revenue / max) * 100 + '%';
  $('#excess').style.left = (r.revenue / max) * 100 + '%';
  $('#excess').hidden = r.impossible === 0;
  $('#claimed-total').textContent = gbp(r.claimed);
  $('#sold-total').textContent = gbp(r.revenue);

  [...rowsEl.rows].forEach((tr, i) => {
    const c = r.channels[i];
    tr.dataset.verdict = c.verdict;
    tr.querySelector('.need-num').textContent = c.needed === null ? '' : pct(c.needed);
    tr.querySelector('.fill').style.width = Math.min(100, (c.needed || 0) * 100) + '%';
    const mark = tr.querySelector('.mark');
    mark.hidden = r.possibleShare === null;
    mark.style.left = (r.possibleShare || 0) * 100 + '%';
    tr.querySelector('.verdict strong').textContent = VERDICTS[c.verdict].label;
    tr.querySelector('.verdict span').textContent = VERDICTS[c.verdict].detail;
  });
  $('#possible').textContent = r.possibleShare === null ? '' :
    r.possibleShare < 1
      ? `On average, at most ${pct(r.possibleShare)} of what your platforms claim can be real. The dark marker shows that limit.`
      : 'Your claims fit inside the limit, so all of them could be real. Only a test can show how many are.';

  const facts = [];
  if (r.spend && r.revenue && state.marginPct) facts.push([gbp(r.keptAfterAds), 'left after product costs and ad spend']);
  if (r.breakEvenRoas) facts.push([ratio(r.breakEvenRoas), 'return on ad spend needed to break even, if every claim is real']);
  if (r.costPerNew && r.firstOrderMargin) {
    const gap = r.firstOrderMargin - r.costPerNew;
    facts.push([gbp(r.costPerNew), `in ads per new customer. The average order leaves ${gbp(r.firstOrderMargin)}, so you ${Math.round(gap) >= 0 ? `make ${gbp(gap)}` : `lose ${gbp(-gap)}`} on a first order.`]);
  }
  $('#facts').replaceChildren(...facts.map(([n, t]) => { const li = el('li'); li.append(el('b', '', n), document.createTextNode(' ' + t)); return li; }));
}

FIELDS.forEach((f) => bindNumber($('#' + f), (v) => { state[f] = v; }));
$('#vat').addEventListener('change', (e) => { state.claimsIncludeVat = e.target.checked; touched(); });
$('#add').addEventListener('click', () => {
  state.channels.push({ name: '', spend: null, claimed: null });
  buildRows(); touched();
  rowsEl.rows[rowsEl.rows.length - 1].querySelector('input').focus();
});
$('#clear').addEventListener('click', () => {
  state = { revenue: null, orders: null, marginPct: null, newPct: null, baselinePct: 25, claimsIncludeVat: false,
    channels: [{ name: 'Meta', spend: null, claimed: null }, { name: 'Google Ads', spend: null, claimed: null }] };
  showError(''); fillFields(); buildRows(); touched(); $('#revenue').focus();
});
$('#share').addEventListener('click', async () => {
  const url = location.href.split('#')[0] + '#' + encodeState(state);
  try { await navigator.clipboard.writeText(url); $('#share-status').textContent = 'Link copied. Anyone with it can see these figures.'; }
  catch { history.replaceState(null, '', url); $('#share-status').textContent = 'Copy the link from the address bar. Anyone with it can see these figures.'; }
});
$('#print').addEventListener('click', () => window.print());

const form = $('#lead');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const status = $('#lead-status');
  const button = form.querySelector('button');
  if (form.website.value) return; // honeypot
  button.disabled = true;
  status.textContent = 'Sending…';
  try {
    const res = await fetch(`${config.supabase.url}/rest/v1/leads`, {
      method: 'POST',
      headers: { apikey: config.supabase.publishableKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        email: form.email.value.trim(),
        company: form.company.value.trim() || null,
        question: form.question.value.trim() || null,
        figures: form.include.checked && !isExample ? state : null,
      }),
    });
    if (!res.ok) throw new Error(String(res.status));
    form.reset();
    status.textContent = 'Request sent. You will get a reply by email.';
  } catch {
    status.textContent = 'That did not send. Check your connection and try again' + (config.email ? `, or email ${config.email}.` : '.');
  } finally { button.disabled = false; }
});

if (shared) $('#example-note').textContent = 'You opened a shared result. Change any figure to explore it.';
fillFields();
buildRows();
render();
