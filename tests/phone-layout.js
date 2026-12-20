// Phone layout check: opens the main screens at iPhone width and fails if anything spills off
// the right edge or a match card row stops stacking (the PR #210 break: rows squashed into one line).
// Screenshots of every screen go to tests/shots/ so a person can look before a release.
// Run before every release:  python3 -m http.server 8080  (in the repo), then  node tests/phone-layout.js
// Optional: BOOKIT_URL=http://localhost:8080/
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const URL = process.env.BOOKIT_URL || 'http://localhost:8080/';
const OUT = path.join(__dirname, 'shots');
const fails = [];

// visible elements that reach past the screen's right edge, unless a sideways scroller or a clipping box holds them
function spills() {
  const vw = document.documentElement.clientWidth, bad = [];
  const held = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX) && p.getBoundingClientRect().right <= vw + 1) return true; } return false; };
  for (const el of document.querySelectorAll('#root *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.right <= vw + 1) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.position === 'fixed') continue;
    if (el.closest('.sr-only, [aria-hidden="true"]') || held(el)) continue;
    bad.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent || '').trim().slice(0, 30)}" ends at ${Math.round(r.right)}px (screen ${vw}px)`);
    if (bad.length > 5) break;
  }
  return bad;
}
// each match row: the header line, then the wrestlers, then the chips, one under the other
function rowsStack() {
  const bad = [];
  document.querySelectorAll('.mcard .mrow').forEach((row, n) => {
    const h = row.querySelector('.mrow-h'), body = row.querySelector('.mvs, .mmulti'), chips = row.querySelector('.mchips');
    if (!h) return;
    const hb = h.getBoundingClientRect();
    if (body && body.getBoundingClientRect().top < hb.bottom - 2) bad.push(`row ${n + 1}: the wrestlers sit beside the header instead of under it`);
    if (chips && body && chips.getBoundingClientRect().top < body.getBoundingClientRect().bottom - 2) bad.push(`row ${n + 1}: the chips sit beside the wrestlers instead of under them`);
    if (getComputedStyle(row).display !== 'block') bad.push(`row ${n + 1}: .mrow is display ${getComputedStyle(row).display}, not block`);
  });
  return bad;
}

async function look(p, name, extra) {
  await p.waitForTimeout(400);
  if ((await p.locator('text=Something went wrong').count()) > 0) { fails.push(`${name}: crash screen`); return; }
  await p.screenshot({ path: path.join(OUT, name.replace(/\W+/g, '-').toLowerCase() + '.png'), fullPage: false });
  for (const b of await p.evaluate(spills)) fails.push(`${name}: spills off the screen: ${b}`);
  if (extra) for (const b of await p.evaluate(extra)) fails.push(`${name}: ${b}`);
  console.log('  ' + name);
}
async function tap(p, sel) { const el = p.locator(sel).filter({ visible: true }).first(); await el.click({ timeout: 4000 }); await p.waitForTimeout(300); }

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  p.on('pageerror', e => fails.push('page error: ' + e.message));
  try {
    await p.goto(URL); await p.waitForTimeout(1500);
    await p.getByText('New company', { exact: true }).click(); await p.waitForTimeout(400);
    await tap(p, '[data-act="wzQuick"]');
    await p.evaluate(() => { const G = window.__rb.G; if (G.tut) G.tut.on = false; window.__rb.render?.(); });
    await tap(p, '[data-act="autoFill"]');
    await p.locator('.mcard').first().scrollIntoViewIfNeeded();
    await look(p, 'Shows - opener on top', rowsStack);
    await tap(p, '[data-act="topDown"][data-id="1"]');
    await p.locator('.mcard').first().scrollIntoViewIfNeeded();
    await look(p, 'Shows - main event on top', rowsStack);
    for (const t of ['roster', 'stories', 'office', 'notes']) {
      if (!(await p.locator(`[data-act="tab"][data-id="${t}"]`).count())) continue;
      await tap(p, `[data-act="tab"][data-id="${t}"]`); await look(p, t[0].toUpperCase() + t.slice(1));
    }
  } catch (e) { fails.push('could not finish: ' + e.message.split('\n')[0]); }
  await b.close();
  if (fails.length) { console.error('\nFAILED\n' + fails.map(f => ' - ' + f).join('\n')); process.exit(1); }
  console.log(`\nPhone layout looks right. Screenshots in ${path.relative(process.cwd(), OUT) || OUT}/`);
})();
