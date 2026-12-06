// Controller check: plays a new company's first show with a fake gamepad only (D-pad, A, B, bumpers, Start).
// Run like tests/new-player.js:  python3 -m http.server 8080  (in the repo), then  node tests/controller.js   (VP=phone for a phone screen)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const vp = process.env.VP === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const p = await b.newPage({ viewport: vp });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    const btn = () => ({ pressed: false, value: 0, touched: false });
    window.__pad = { id: window.__padId || 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn), timestamp: 0, vibrationActuator: { playEffect: () => { window.__rumbles = (window.__rumbles || 0) + 1; return Promise.resolve('complete'); } } };
    navigator.getGamepads = () => [window.__pad, null, null, null];
  });
  await p.goto(process.env.BOOKIT_URL || 'http://localhost:8080/'); await p.waitForTimeout(1500);
  const K = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
  const press = async (k, hold = 70) => { const i = K[k]; await p.evaluate(i => { window.__pad.buttons[i].pressed = true; }, i); await p.waitForTimeout(hold); await p.evaluate(i => { window.__pad.buttons[i].pressed = false; }, i); await p.waitForTimeout(140); };
  await p.evaluate(() => { const e = new Event('gamepadconnected'); e.gamepad = window.__pad; window.dispatchEvent(e); });
  const foc = () => p.evaluate(() => { const a = document.activeElement; return a ? (a.tagName + '[' + (a.dataset.act || a.dataset.in || '') + '] ' + (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28)) : 'none'; });
  let moves = 0;
  // walk the D-pad to the first visible element matching sel, then press A
  async function reach(sel, name, max = 40) {
    for (let n = 0; n < max; n++) {
      const d = await p.evaluate(sel => {
        const t = [...document.querySelectorAll(sel)].find(e => e.getClientRects().length && !e.disabled && !e.closest('[inert]')); if (!t) return 'missing';
        const a = document.activeElement; if (a === t) return 'here';
        if (!a || a === document.body || !a.getClientRects().length || a.matches('main,.modal,.live,.modal-bg')) return 'DOWN';
        const r = t.getBoundingClientRect(), q = a.getBoundingClientRect();
        const dy = (r.top + r.bottom) / 2 - (q.top + q.bottom) / 2, dx = (r.left + r.right) / 2 - (q.left + q.right) / 2;
        if (r.bottom <= q.top + 2) return 'UP'; if (r.top >= q.bottom - 2) return 'DOWN';
        return dx > 0 ? 'RIGHT' : 'LEFT';
      }, sel);
      if (d === 'here') { console.log('  reached', name, 'in', n, 'moves'); return true; }
      if (d === 'missing') { await p.waitForTimeout(200); continue; }
      await press(d); moves++;
    }
    console.log('  !! could not reach', name, '| focus:', await foc()); errs.push('unreachable ' + name); return false;
  }
  const act = async (sel, name) => { if (await reach(sel, name)) { await press('A'); await p.waitForTimeout(250); } };
  await act('[data-act="wzStart"]', 'New company');
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p1.png' });
  await act('[data-act="wzQuickGo"]', 'Start my company');
  await act('[data-act="wzSet"][data-f="name"]', 'name chip'); await act('[data-act="wzQName"]', 'name next');
  await act('[data-act="wzQDraft"]', 'Go to draft');
  for (let i = 0; i < 4; i++) await act('[data-act="wzPick"]', 'pick ' + i);
  await act('[data-act="wzFinish"]', 'Open for business');
  for (let i = 0; i < 6; i++) { if (await p.locator('[data-act="tutNext"]').filter({ visible: true }).count()) await act('[data-act="tutNext"]', 'tut next'); else if (await p.locator('.modal [data-act="closeModal"]').filter({ visible: true }).count()) { await press('B'); } }
  console.log('in game:', await p.evaluate(() => !!window.__rb?.G), 'week', await p.evaluate(() => window.__rb?.G?.week));
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p2-game.png' });
  // tabs with bumpers
  for (const k of ['RB', 'RB', 'RB']) { await press(k); await p.waitForTimeout(150); console.log(k, '-> tab', await p.evaluate(() => document.querySelector('nav.tabs button.on')?.textContent.trim()), '| focus', await foc()); }
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p3-office.png' });
  for (const k of ['RT', 'RT', 'LT']) { await press(k); await p.waitForTimeout(150); console.log(k, '-> office tab', await p.evaluate(() => document.querySelector('.office-tabs button.on')?.textContent.trim()), '| focus', await foc()); }
  // Start opens menu, B closes
  await press('LB'); console.log('LB ->', await foc());
  await press('START'); await p.waitForTimeout(250); console.log('START modal:', await p.evaluate(() => !!document.querySelector('.modal-bg')), '| focus', await foc());
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p4-menu.png' });
  await press('B'); await p.waitForTimeout(250); console.log('B closes:', !(await p.evaluate(() => !!document.querySelector('.modal-bg'))));
  // back to Shows tab, auto-fill and run show
  await press('LB'); await press('LB'); await p.waitForTimeout(200);
  console.log('tab now', await p.evaluate(() => document.querySelector('nav.tabs button.on')?.textContent.trim()));
  await press('X'); console.log('X ->', await foc()); await press('A'); await p.waitForTimeout(400);
  await press('Y'); console.log('Y ->', await foc()); await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p5-run.png' }); await press('A'); await p.waitForTimeout(800);
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p6-live.png' });
  for (let t = 0; t < 40; t++) {
    const h = await p.evaluate(() => window.__rb.G?.history.length || 0); if (h > 0 && !(await p.evaluate(() => !!document.querySelector('.modal-bg, .live, .cs')))) break;
    const sel = ['[data-act="momPick"]', '[data-act="cutGo"]', '[data-act="afterShow"]', '[data-act="tutNext"]', '[data-act="liveRecap"]', '[data-act="liveSkip"]'];
    let did = false; for (const s of sel) if (await p.locator(s).filter({ visible: true }).count()) { await act(s, s); did = true; break; }
    if (!did) { await press('B'); }
    await p.waitForTimeout(300);
  }
  console.log('shows run:', await p.evaluate(() => window.__rb.G.history.length), 'rumbles', await p.evaluate(() => window.__rumbles || 0));
  // Roster: A on the search box opens the on-screen keyboard, right moves to the sort menu, A opens its list
  await press('RB'); await p.waitForTimeout(250);
  if (!(await p.evaluate(() => document.documentElement.classList.contains('padc') && !!document.querySelector('nav.tabs .pad-tb.l svg')))) errs.push('no LB / RB icons on the tab bar');
  await reach('input[data-in="rosterQ"]', 'roster search'); await press('A'); await p.waitForTimeout(200);
  if (!(await p.evaluate(() => !!document.querySelector('.pad-pop .pp-kbd')))) errs.push('A on a text box did not open the keyboard');
  await press('RIGHT'); await press('RIGHT'); await press('A'); // q w e -> "E"
  await press('X'); await press('A'); await press('Y'); // delete, type "e", space
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p9-keyboard.png' });
  await press('B'); await p.waitForTimeout(250);
  const q = await p.evaluate(() => document.querySelector('input[data-in="rosterQ"]')?.value);
  console.log('typed', JSON.stringify(q), '| focus', await foc()); if (q !== 'E ') errs.push('keyboard typed ' + JSON.stringify(q));
  await p.evaluate(() => { const i = document.querySelector('input[data-in="rosterQ"]'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await reach('input[data-in="rosterQ"]', 'roster search again');
  await press('RIGHT'); console.log('right from search ->', await foc());
  if (!(await p.evaluate(() => document.activeElement?.dataset.in === 'rosterSort'))) errs.push('right from the search box did not reach the sort menu');
  await press('A'); await p.waitForTimeout(200);
  if (!(await p.evaluate(() => !!document.querySelector('.pad-pop .pp-sel')))) errs.push('A on a menu did not open the list');
  await press('DOWN'); await press('DOWN');
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p10-list.png' });
  await press('A'); await p.waitForTimeout(250);
  const sv = await p.evaluate(() => document.querySelector('select[data-in="rosterSort"]')?.value); console.log('sort now', sv); if (sv !== 'mic') errs.push('list pick gave ' + sv);
  await press('LB'); await p.waitForTimeout(200);
  // settings: open menu, find Settings, Controller page, change label style with right
  await press('START'); await p.waitForTimeout(250);
  await act('[data-act="settings"], .modal [data-act="openSettings"]', 'Settings');
  await act('[data-act="stPage"][data-id="pad"]', 'Controller page');
  await reach('select[data-in="padStyle"]', 'label select'); await press('RIGHT'); await press('RIGHT');
  console.log('padStyle select', await p.evaluate(() => document.querySelector('select[data-in="padStyle"]')?.value));
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p7-settings.png' });
  // Settings has a Controller section with Button mapping: map Select to X, then X selects
  await press('B'); await p.waitForTimeout(250);
  await act('[data-act="stPage"][data-id="padmap"]', 'Button mapping');
  await act('[data-act="padListen"][data-id="a"]', 'Change Select');
  await press('X'); await p.waitForTimeout(300);
  const mp = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => { try { return 'padMap' in JSON.parse(localStorage.getItem(k)); } catch (e) { return false; } })) || '{}').padMap);
  console.log('mapping', JSON.stringify(mp));
  if (!mp || mp.a !== 2 || mp.x !== 0) errs.push('Select did not move to X');
  await p.screenshot({ path: require('os').tmpdir() + '/pad-' + (process.env.VP || 'd') + '-p8-mapping.png' });
  await reach('[data-act="stReset"][data-id="padmap"]', 'reset mapping'); await press('X'); await p.waitForTimeout(300);
  if (await p.evaluate(() => !!JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => { try { return 'padSeen' in JSON.parse(localStorage.getItem(k)); } catch (e) { return false; } })) || '{}').padMap)) errs.push('X (mapped to Select) did not reset the mapping');
  else console.log('X pressed Reset: mapping back to standard');
  // unplugging the controller hides the chip
  await p.evaluate(() => { const pad = window.__pad; navigator.getGamepads = () => []; const e = new Event('gamepaddisconnected'); e.gamepad = pad; dispatchEvent(e); });
  await p.waitForTimeout(200);
  if (await p.evaluate(() => { const b = document.querySelector('.pad-hints'); return b && b.getClientRects().length > 0; })) errs.push('hint chip still showing with no controller'); else console.log('chip hidden after unplugging');
  // touch hides hints
  await p.mouse.click(5, 5); console.log('pad after click:', await p.evaluate(() => document.documentElement.classList.contains('pad')));
  console.log('total D-pad moves', moves); await b.close(); console.log(errs.length ? 'FAILED: ' + errs.join('; ') : 'All controller checks passed.'); process.exit(errs.length ? 1 : 0);
})();
