// Program parsing and the maths behind every weight. Runs the app's own functions in a browser.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

let env, page;
before(async () => { env = await setup(); page = await env.phone(); });
after(async () => { await env.close(); });
const run = (fn, ...args) => page.evaluate(fn, ...args);

test('every built-in program parses with no errors', async () => {
  const r = await run(() => window.__t.BUILTIN.map(b => { const p = window.__t.parse(b.text); return { id: b.id, errors: p.errors, weeks: p.weeks.length, lifts: p.lifts }; }));
  assert.ok(r.length >= 9);
  for (const p of r) {
    assert.deepEqual(p.errors, [], `${p.id} has parse errors`);
    assert.ok(p.weeks > 0, `${p.id} has no weeks`);
    assert.ok(p.lifts.length > 0, `${p.id} needs no 1RMs`);
  }
});

test('built-in program lengths and lifts', async () => {
  const r = await run(() => Object.fromEntries(window.__t.BUILTIN.map(b => { const p = window.__t.parse(b.text); return [b.id, { weeks: p.weeks.length, days: p.weeks.map(w => w.days.length).join(''), lifts: p.lifts.join('/'), tm: p.tm || 0 }]; })));
  assert.deepEqual(r['russian-squat'], { weeks: 6, days: '333333', lifts: 'Squat', tm: 0 });
  assert.deepEqual(r['smolov-jr-squat'], { weeks: 3, days: '444', lifts: 'Squat', tm: 0 });
  assert.equal(r['coan-phillipi-deadlift'].weeks, 10);
  assert.equal(r['sheiko-37'].weeks, 4);
  assert.deepEqual(r['531-bbb'], { weeks: 4, days: '4444', lifts: 'Press/Deadlift/Bench/Squat', tm: 90 });
  assert.equal(r['texas-method'].weeks, 6);
  assert.equal(r['meet-peak'].weeks, 4);
  assert.deepEqual(r['candito-6-week'], { weeks: 6, days: '554434', lifts: 'Squat/Deadlift/Bench', tm: 0 });
});

test('parser reads sets, reps, AMRAP, percentages, additions, fixed weights, RPE and notes', async () => {
  const p = await run(() => window.__t.parse(`# A description line
# Train off: 85
Week 1
Day 1
Squat: 5x5 @80% keep it fast, 1x3+ @90%+10lb
Pause squat [Squat]: 3x3 @70%-2.5kg
Bench: 3x8 @135
Row: 4x10 @RPE 8
Curls: 3x12`));
  assert.deepEqual(p.errors, []);
  assert.deepEqual(p.desc, ['A description line']);
  assert.equal(p.tm, 85);
  const [sq, ps, bn, row, curl] = p.weeks[0].days[0].items;
  assert.equal(sq.groups[0].sets, 5); assert.equal(sq.groups[0].reps, 5); assert.equal(sq.groups[0].pct, 80); assert.equal(sq.groups[0].note, 'keep it fast');
  assert.equal(sq.groups[1].amrap, true); assert.equal(sq.groups[1].add, 10); assert.equal(sq.groups[1].addUnit, 'lb');
  assert.equal(ps.ref, 'Squat'); assert.equal(ps.groups[0].add, -2.5); assert.equal(ps.groups[0].addUnit, 'kg');
  assert.equal(bn.groups[0].abs, 135);
  assert.ok(String(row.groups[0].rpe).includes('8'));
  assert.equal(curl.groups[0].pct, undefined);
  assert.deepEqual(p.lifts, ['Squat']); // fixed-weight bench needs no 1RM; the variation uses the squat max
});

test('parser reports lines it cannot read', async () => {
  const p = await run(() => window.__t.parse('Week 1\nDay 1\nthis is not a lift line'));
  assert.equal(p.errors.length, 1);
});

test('weights: percentage, training max, rounding, unit conversion, fixed weights', async () => {
  const r = await run(() => {
    const { weightOf } = window.__t, it = { name: 'Squat', ref: '' };
    const c = (o = {}) => ({ maxes: { Squat: 405 }, unit: 'lb', inc: 5, tm: 100, ...o });
    return {
      pct80: weightOf(c(), it, { pct: 80 }),                         // 324 -> 325
      tm90: weightOf(c({ tm: 90 }), it, { pct: 65 }),                // 236.9 -> 235
      plus10: weightOf(c(), it, { pct: 70, add: 10, addUnit: 'lb' }), // 283.5+10 -> 295
      kgAdd: weightOf(c({ maxes: { Squat: 200 }, unit: 'kg', inc: 2.5 }), it, { pct: 80, add: 10, addUnit: 'lb' }), // 160+4.54 -> 165
      fixed: weightOf(c(), it, { abs: 135 }),
      fixedKg: weightOf(c(), it, { abs: 60, absUnit: 'kg' }),         // 132.3 -> 130
      noMax: weightOf(c({ maxes: {} }), it, { pct: 80 }),
      none: weightOf(c(), it, {}),
    };
  });
  assert.deepEqual(r, { pct80: 325, tm90: 235, plus10: 295, kgAdd: 165, fixed: 135, fixedKg: 130, noMax: null, none: null });
});

test('5/3/1 week 1 press weights from a 150 lb max', async () => {
  const w = await run(() => {
    const { parse, weightOf, BUILTIN } = window.__t, p = parse(BUILTIN.find(b => b.id === '531-bbb').text), it = p.weeks[0].days[0].items[0];
    const c = { maxes: { Press: 150 }, unit: 'lb', inc: 5, tm: p.tm };
    return it.groups.map(g => weightOf(c, it, g));
  });
  assert.deepEqual(w, [90, 100, 115]);
});

test('estimated 1RM (Epley)', async () => {
  const r = await run(() => [window.__t.e1rm(300, 1), Math.round(window.__t.e1rm(300, 5)), Math.round(window.__t.e1rm(200, 10))]);
  assert.deepEqual(r, [300, 350, 267]);
});

test('DOTS matches the official formula', async () => {
  const r = await run(() => [window.__t.dots(700, 100, 'm').toFixed(1), window.__t.dots(400, 60, 'f').toFixed(1)]);
  assert.deepEqual(r, ['430.9', '443.4']);
});

test('program share links survive encoding, with and without numbers', async () => {
  const r = await run(async () => {
    const { encodeProg, decodeProg } = window.__t;
    const plain = await decodeProg(await encodeProg({ name: 'Test, "quoted"', text: 'Week 1\nDay 1\nSquat: 5x5 @80%' }));
    const withNums = await decodeProg(await encodeProg({ name: 'Mine', text: 'Week 1\nDay 1\nSquat: 5x5 @80%', extra: { m: { Squat: 405, Bad: -5 }, u: 'kg', tm: 90, inc: 2.5 } }));
    let broken = false; try { await decodeProg('zNOTREAL'); } catch (e) { broken = true; }
    return { plain, withNums, broken };
  });
  assert.equal(r.plain.name, 'Test, "quoted"');
  assert.equal(r.plain.text, 'Week 1\nDay 1\nSquat: 5x5 @80%');
  assert.deepEqual(r.plain.maxes, {});
  assert.deepEqual(r.withNums.maxes, { Squat: 405 });
  assert.equal(r.withNums.unit, 'kg'); assert.equal(r.withNums.tm, 90); assert.equal(r.withNums.inc, 2.5);
  assert.equal(r.broken, true);
});

test('program stats for the preview chart', async () => {
  const st = await run(() => window.__t.planStats(window.__t.parse(window.__t.BUILTIN[0].text)));
  assert.deepEqual(st.dpw, [3]);
  assert.deepEqual(st.main, ['Squat']);
  assert.equal(st.sessions, 18);
  assert.equal(st.top, 105);
  assert.equal(st.wk[0].reps, 6 * 2 + 6 * 3 + 6 * 2);
});
