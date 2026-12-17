'use strict';
const $ = id => document.getElementById(id), API = 'https://api.fda.gov/food/enforcement.json', SIZE = 20;
let skip = 0, total = 0, run = 0;

// openFDA query syntax: keep letters, digits and spaces so user text cannot change the query.
function buildQuery(text, cls, status) {
  const words = text.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]+/g, ' ').trim().replace(/\s+/g, ' ');
  if (!words) return '';
  let q = `(product_description:"${words}" OR recalling_firm:"${words}")`;
  if (cls) q += ` AND classification.exact:"${cls}"`;
  if (status) q += ` AND status:"${status}"`;
  return q;
}
function date(s) {
  if (!/^\d{8}$/.test(s || '')) return 'not given';
  return new Date(Date.UTC(+s.slice(0, 4), s.slice(4, 6) - 1, +s.slice(6))).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });
}
function el(tag, text, cls) { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
function line(label, text) { const p = el('p', '', 'meta'); p.append(el('span', label + ': ', 'k'), text || 'not given'); return p; }
const cut = (s, n) => (s = (s || '').trim()).length > n ? s.slice(0, n).replace(/\s\S*$/, '') + '…' : s;

async function load(first) {
  const q = buildQuery($('q').value, $('c').value, $('s').value), me = ++run;
  if (first) { skip = 0; $('r').replaceChildren(); $('more').hidden = true; }
  if (!q) { $('sum').textContent = 'Type at least one word or number.'; return; }
  $('sum').textContent = 'Searching FDA records…';
  try {
    const res = await fetch(`${API}?search=${encodeURIComponent(q)}&sort=report_date:desc&limit=${SIZE}&skip=${skip}`);
    if (me !== run) return;
    if (res.status === 404) { $('sum').textContent = 'No matching records. Try one word, or another spelling. No result does not prove a product is safe.'; return; }
    if (res.status === 429) throw new Error('too many searches right now, wait a minute and try again');
    if (!res.ok) throw new Error('openFDA answered with error ' + res.status);
    const d = await res.json();
    if (me !== run) return;
    total = d.meta.results.total;
    for (const r of d.results) {
      const li = el('li', '', 'rec');
      li.append(el('h3', cut(r.product_description, 220)), line('Reason', cut(r.reason_for_recall, 500)), line('Company', [r.recalling_firm, r.city, r.state].filter(Boolean).join(', ')),
        line('Class and status', `${r.classification}, ${(r.status || '').toLowerCase()}`), line('Recall started', date(r.recall_initiation_date)), line('Lot codes', cut(r.code_info, 300)), line('FDA recall number', r.recall_number));
      $('r').append(li);
    }
    skip += d.results.length;
    $('sum').textContent = `${total.toLocaleString('en-US')} matching record${total === 1 ? '' : 's'}, showing ${skip.toLocaleString('en-US')}. FDA data last updated ${d.meta.last_updated}.`;
    $('more').hidden = skip >= total || skip >= 25000;
  } catch (e) { if (me === run) $('sum').textContent = 'Could not load records: ' + e.message + '.'; }
}
function search() {
  const p = new URLSearchParams({ q: $('q').value }); if ($('c').value) p.set('c', $('c').value); if ($('s').value) p.set('s', $('s').value);
  history.replaceState(null, '', '?' + p); load(true);
}
$('f').addEventListener('submit', e => { e.preventDefault(); search(); });
$('more').addEventListener('click', () => load(false));
document.querySelectorAll('.try button').forEach(b => b.addEventListener('click', () => { $('q').value = b.textContent; search(); }));
const p0 = new URLSearchParams(location.search);
if (p0.get('q')) { $('q').value = p0.get('q').slice(0, 80); $('c').value = p0.get('c') || ''; $('s').value = p0.get('s') || ''; load(true); }
