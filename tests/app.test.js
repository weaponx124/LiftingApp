// The main screens and flows, driven like a person on a phone.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, startProgram, state } = require('./helpers');

let env;
before(async () => { env = await setup(); });
after(async () => { await env.close(); });
const noErrors = page => assert.deepEqual(page.errors, [], 'page errors');

test('start the Russian Squat Routine and check off a session', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  assert.equal((await p.textContent('.hero h2')).trim(), 'Week 1 · Day 1');
  assert.match(await p.textContent('.hero .w'), /^325/);
  await p.click('.hero [data-act="day"]');
  assert.equal((await p.textContent('.hero h2')).trim(), 'Week 1 · Day 2');
  const s = await state(p);
  assert.equal(Object.keys(s.cycles[0].done).length, 6);
  noErrors(p);
});

test('state is saved and survives a reload', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.locator('.hero .dot').first().click();
  await p.reload();
  assert.equal(await p.locator('.hero .dot.on').count(), 1);
  noErrors(p);
});

test('checking a set starts the rest timer, which can be adjusted and stopped', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.locator('.hero .dot').first().click();
  assert.ok(await p.locator('#rest').isVisible());
  assert.equal(await p.textContent('#rest .rt'), '3:00');
  await p.click('[data-act="rest-add"][data-v="15"]');
  assert.equal(await p.textContent('#rest .rt'), '3:15');
  await p.click('[data-act="rest-stop"]');
  assert.ok(await p.locator('#rest').isHidden());
  // A 1-second timer runs out and buzzes.
  await p.evaluate(() => { document.querySelector('details[data-keep="cset"]').open = true; });
  await p.fill('#c-rest', '1'); await p.press('#c-rest', 'Tab');
  await p.locator('.hero .dot').nth(1).click();
  await p.waitForSelector('#rest.up', { timeout: 4000 });
  assert.equal(await p.evaluate(() => window.__vibrations), 1);
  noErrors(p);
});

test('long press logs different reps and weight', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  const dot = p.locator('.hero .dot').first(), box = await dot.boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.waitForTimeout(600); await p.mouse.up();
  await p.fill('#ss-reps', '1'); await p.fill('#ss-wt', '315'); await p.click('[data-act="save-set"]');
  const s = await state(p);
  assert.deepEqual(Object.values(s.cycles[0].log), [{ reps: 1, wt: 315 }]);
  assert.equal(await p.locator('.hero .dot.miss').count(), 1);
  noErrors(p);
});

test('skip, unskip and "Do next"', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.click('.hero [data-act="skip"]');
  await p.click('[data-act="skip-why"][data-v="Sick"]');
  await p.click('[data-act="skip-save"]');
  assert.equal((await p.textContent('.hero h2')).trim(), 'Week 1 · Day 2');
  await p.evaluate(() => document.querySelectorAll('details.wk').forEach(d => d.open = true));
  assert.match(await p.textContent('.day.skip .skipt'), /Sick/);
  await p.locator('[data-act="pin"]').nth(5).click();
  assert.notEqual((await p.textContent('.hero h2')).trim(), 'Week 1 · Day 2');
  await p.evaluate(() => document.querySelectorAll('details.wk').forEach(d => d.open = true));
  await p.click('.day.skip [data-act="unskip"]');
  assert.equal(await p.locator('.day.skip').count(), 0);
  noErrors(p);
});

test('undo brings back a session marked done', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.click('.hero [data-act="day"]');
  await p.click('#toast [data-act="undo"]');
  assert.equal((await p.textContent('.hero h2')).trim(), 'Week 1 · Day 1');
  noErrors(p);
});

test('5/3/1 defaults to a 90% training max; switching back resets it', async () => {
  const p = await env.phone();
  await p.selectOption('#s-prog', '531-bbb');
  assert.equal(await p.inputValue('#s-tm'), '90');
  await p.selectOption('#s-prog', 'russian-squat');
  assert.equal(await p.inputValue('#s-tm'), '100');
  noErrors(p);
});

test('program preview: overview, chart, weights, start', async () => {
  const p = await env.phone();
  await p.click('[data-tab="programs"]');
  await p.click('[data-act="pv-prog"][data-id="russian-squat"]');
  assert.match(await p.textContent('.tags'), /6 weeks/);
  assert.equal(await p.locator('.wkch i').count(), 6);
  assert.ok(await p.locator('.about').count());
  await p.fill('[data-pvmax="Squat"]', '405'); await p.press('[data-pvmax="Squat"]', 'Tab');
  assert.equal(await p.locator('.pvl strong').first().textContent(), '325 lb');
  await p.click('[data-act="pv-start"]');
  assert.equal(await p.inputValue('[data-dmax="Squat"]'), '405');
  noErrors(p);
});

test('shared program view link opens on another phone with the numbers', async () => {
  const a = await env.phone();
  await startProgram(a, 'russian-squat', { Squat: 405 });
  await a.click('[data-act="pv-cycle"]');
  await a.click('[data-act="pv-share"]');
  await a.waitForFunction(() => window.__shared.length > 0);
  const url = await a.evaluate(() => window.__shared[0].url);
  assert.match(url, /#view=/);
  const b = await env.phone({ hash: url.slice(url.indexOf('#')) });
  await b.waitForSelector('.pvl strong');
  assert.equal(await b.textContent('h1'), 'Russian Squat Routine');
  assert.equal(await b.locator('.pvl strong').first().textContent(), '325 lb');
  noErrors(a); noErrors(b);
});

test('custom program: create, share link, import on another phone', async () => {
  const a = await env.phone();
  await a.click('[data-tab="programs"]');
  await a.click('[data-act="new-prog"]');
  await a.fill('#p-name', 'My block');
  await a.fill('#p-text', 'Week 1\nDay 1\nSquat: 5x5 @75%');
  await a.click('[data-act="save-prog"]');
  await a.click('[data-act="share-prog"]');
  await a.waitForFunction(() => window.__shared.length > 0);
  const url = await a.evaluate(() => window.__shared[0].url);
  const b = await env.phone({ hash: url.slice(url.indexOf('#')) });
  await b.waitForSelector('[data-act="import-prog"]');
  await b.click('[data-act="import-prog"]');
  const s = await state(b);
  assert.equal(s.programs.length, 1);
  assert.equal(s.programs[0].name, 'My block');
  noErrors(a); noErrors(b);
});

test('history: calendar, bodyweight with DOTS, tested max', async () => {
  const p = await env.phone();
  await startProgram(p, 'meet-peak', { Squat: 405, Bench: 275, Deadlift: 500 });
  await p.click('.hero [data-act="day"]');
  await p.click('[data-tab="history"]');
  assert.equal(await p.locator('.cal .tr').count(), 1);
  await p.fill('#bw-v', '220'); await p.click('[data-act="bw-add"]');
  const stats = await p.locator('h2:has-text("Bodyweight") + .card .stats').innerText();
  assert.match(stats, /1180/);
  assert.match(stats, /\d{3}\.\d/);
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await p.fill('#t-lift', 'Squat'); await p.fill('#t-val', '425'); await p.click('[data-act="add-test"]');
  const s = await state(p);
  assert.equal(s.tested[0].value, 425);
  noErrors(p);
});

test('goals forecast from recent maxes', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.evaluate(() => { const S = window.__t.S; S.tested = [{ lift: 'Squat', value: 385, unit: 'lb', date: '2026-01-01' }, { lift: 'Squat', value: 405, unit: 'lb', date: '2026-03-01' }]; S.cycles[0].started = '2026-03-01'; });
  await p.click('[data-tab="history"]');
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await p.fill('#g-lift', 'Squat'); await p.fill('#g-val', '450'); await p.click('[data-act="goal-add"]');
  const card = await p.locator('h2:has-text("Goals") + .card').innerText();
  assert.match(card, /45 lb to go/);
  assert.match(card, /Started at 405/);
  noErrors(p);
});

test('CSV export has one row per set, numbered across set groups', async () => {
  const p = await env.phone();
  await startProgram(p, '531-bbb', { Press: 150, Deadlift: 500, Bench: 275, Squat: 405 });
  await p.locator('.hero .dot').nth(0).click();
  await p.locator('.hero .dot').nth(1).click();
  const { txt, n } = await p.evaluate(() => window.__t.csvText());
  const rows = txt.split('\n');
  assert.equal(n, 2);
  assert.match(rows[0], /^Date,Type,Cycle,Week,Day,Lift,Set,/);
  assert.equal(rows[1].split(',')[6], '1');
  assert.equal(rows[2].split(',')[6], '2');
  assert.equal(rows[2].split(',')[9], '100');
  noErrors(p);
});

test('backup copies out and restores', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.click('.hero [data-act="day"]');
  const backup = await p.evaluate(() => localStorage.getItem(window.__t.KEY));
  const q = await env.phone();
  await q.click('[data-tab="backup"]');
  await q.fill('#imp', backup);
  await q.click('[data-act="import"]');
  if (await q.locator('[data-act="import"]').count()) await q.click('[data-act="import"]'); // confirm step, if any
  const s = await state(q);
  assert.equal(s.cycles.length, 1);
  assert.equal(Object.keys(s.cycles[0].done).length, 6);
  noErrors(p); noErrors(q);
});

test('every tab renders without errors', async () => {
  const p = await env.phone();
  await startProgram(p, 'sheiko-37', { Squat: 405, Bench: 275, Deadlift: 500 });
  for (const t of ['train', 'programs', 'history', 'crew', 'backup']) { await p.click(`[data-tab="${t}"]`); assert.ok(await p.locator('h1').count(), `${t} has a heading`); }
  noErrors(p);
});

test('works offline once loaded (service worker)', async () => {
  const p = await env.phone({ sw: true });
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {});
  await p.reload();
  await p.context().setOffline(true);
  await p.reload();
  assert.ok(await p.locator('h1').count());
  await p.context().setOffline(false);
  noErrors(p);
});

test('checking a heavier set than ever before shows a record', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.click('[data-tab="history"]');
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await p.fill('#t-lift', 'Squat'); await p.fill('#t-val', '300'); await p.click('[data-act="add-test"]'); // an older, lighter single
  await p.click('[data-tab="train"]');
  await p.locator('.hero .dot').first().click(); // 325 x 2
  assert.match(await p.textContent('#toast'), /New record: 2 reps at 325 lb on Squat/);
  await p.click('[data-tab="history"]');
  assert.match(await p.locator('h2:has-text("Records") ~ details').first().innerText(), /325/);
  noErrors(p);
});

test('program builder: build, preview and start', async () => {
  const p = await env.phone();
  await p.click('[data-tab="programs"]');
  await p.click('[data-act="build"]');
  await p.click('[data-act="b-set"][data-k="goal"][data-v="peak"]');
  await p.click('[data-act="b-lift"][data-v="Deadlift"]'); // turn deadlift off
  await p.click('[data-act="b-set"][data-k="weeks"][data-v="6"]');
  await p.click('[data-act="b-go"]');
  assert.match(await p.textContent('h1'), /^Peaking block · 6 weeks$/);
  assert.equal(await p.locator('.wkch i').count(), 6);
  await p.click('[data-act="pv-back"]');
  assert.equal(await p.textContent('h1'), 'Build a program');
  await p.click('[data-act="b-go"]');
  await p.click('[data-act="pv-start"]');
  assert.ok(await p.locator('[data-dmax="Squat"]').count());
  assert.equal((await state(p)).programs.length, 1);
  noErrors(p);
});

test('year in review shows totals and makes a share image', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.click('.hero [data-act="day"]');
  await p.click('[data-tab="history"]');
  await p.click('[data-act="year-open"]');
  assert.match(await p.textContent('h1'), /in lifting/);
  assert.match(await p.locator('.stats').first().innerText(), /1\s*sessions/);
  await p.evaluate(() => { navigator.canShare = () => true; });
  await p.click('[data-act="year-share"]');
  await p.waitForFunction(() => window.__shared.length > 0, null, { timeout: 8000 });
  const f = await p.evaluate(() => { const x = window.__shared[0].files[0]; return { name: x.name, type: x.type, big: x.size > 10000 }; });
  assert.equal(f.type, 'image/png'); assert.ok(f.big); assert.match(f.name, /^overload-\d{4}\.png$/);
  noErrors(p);
});

test('welcome: a new phone sets name, units and maxes, then gets a recommendation', async () => {
  const p = await env.phone({ welcome: true });
  assert.match(await p.textContent('.hero h1'), /get you set up/);
  await p.fill('#w-name', 'Sam');
  await p.fill('#w-Squat', '180'); await p.fill('#w-Bench', '120');
  await p.click('[data-act="w-unit"][data-v="kg"]');
  assert.equal(await p.inputValue('#w-Squat'), '180', 'maxes survive switching units');
  await p.click('[data-act="w-go"][data-to="quiz"]');
  for (const [k, v] of [['goal', 'squat'], ['days', '3'], ['len', 'mid'], ['exp', 'int'], ['meet', 'no']]) await p.click(`[data-act="qz-ans"][data-k="${k}"][data-v="${v}"]`);
  assert.match(await p.textContent('.qbest h2'), /Russian Squat Routine/);
  await p.click('.qbest [data-act="use-prog"]');
  assert.equal(await p.inputValue('[data-dmax="Squat"]'), '180');
  assert.match(await p.textContent('label[for="s-m-Squat"]'), /kg/);
  const s = await state(p);
  assert.equal(s.me.name, 'Sam'); assert.equal(s.unit, 'kg'); assert.equal(s.welcomed, true);
  // The welcome screen doesn't come back.
  await p.reload();
  assert.equal(await p.locator('[data-act="w-go"]').count(), 0);
  noErrors(p);
});

test('welcome: "Restore my data" goes to Backup; going back a question undoes the answer', async () => {
  const p = await env.phone({ welcome: true });
  await p.click('[data-act="w-go"][data-to="backup"]');
  assert.equal(await p.textContent('h1'), 'Backup');
  await p.click('[data-tab="programs"]');
  await p.click('[data-act="quiz"]');
  await p.click('[data-act="qz-ans"][data-k="goal"][data-v="bench"]');
  assert.match(await p.textContent('h2'), /days a week/);
  await p.click('[data-act="qz-back"]');
  assert.match(await p.textContent('h2'), /want most/);
  noErrors(p);
});

test('help me choose → look inside → back returns to the recommendations; build from answers', async () => {
  const p = await env.phone();
  await p.click('[data-tab="programs"]');
  await p.click('[data-act="quiz"]');
  for (const [k, v] of [['goal', 'all'], ['days', '4'], ['len', 'long'], ['exp', 'beg'], ['meet', 'no']]) await p.click(`[data-act="qz-ans"][data-k="${k}"][data-v="${v}"]`);
  await p.click('.qbest [data-act="pv-prog"]');
  assert.equal(await p.textContent('h1'), '5/3/1 Boring But Big');
  await p.click('[data-act="pv-back"]');
  assert.ok(await p.locator('.qbest').count());
  await p.click('[data-act="qz-build"]');
  assert.equal(await p.textContent('h1'), 'Build a program');
  assert.equal(await p.getAttribute('[data-act="b-set"][data-k="days"][data-v="4"]', 'aria-pressed'), 'true');
  await p.click('[data-act="quiz-return"]');
  assert.ok(await p.locator('.qbest').count());
  noErrors(p);
});

test('lift page: max, records, volume and recent sessions for one lift', async () => {
  const p = await env.phone();
  await startProgram(p, 'russian-squat', { Squat: 405 });
  await p.click('.hero [data-act="day"]');
  await p.click('.hero [data-act="day"]');
  await p.click('[data-tab="history"]');
  await p.click('.chips [data-act="lift-open"][data-l="Squat"]');
  assert.equal(await p.textContent('h1'), 'Squat');
  assert.match(await p.locator('.stats').innerText(), /405/);
  assert.ok(await p.locator('h3:has-text("Weekly volume")').count());
  assert.equal(await p.locator('.log li').count(), 2);
  assert.match(await p.locator('.log li').first().innerText(), /6 × 3 × 325 lb/);
  await p.click('[data-act="lift-back"]');
  assert.equal(await p.textContent('h1'), 'History');
  noErrors(p);
});
