const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

let a;
beforeEach(() => { a = loadApp(); });

describe('dates', () => {
  test('pad / iso / parseISO round-trip', () => {
    assert.strictEqual(a.pad(5), '05');
    assert.strictEqual(a.pad(12), '12');
    assert.strictEqual(a.iso(a.parseISO('2026-03-09')), '2026-03-09');
  });
  test('addDays crosses month and year boundaries', () => {
    assert.strictEqual(a.addDays('2026-12-31', 1), '2027-01-01');
    assert.strictEqual(a.addDays('2026-03-01', -1), '2026-02-28');
    assert.strictEqual(a.addDays('2028-02-28', 1), '2028-02-29'); // leap year
  });
  test('diffDays is signed', () => {
    assert.strictEqual(a.diffDays('2026-11-30', '2026-11-23'), 7);
    assert.strictEqual(a.diffDays('2026-11-23', '2026-11-30'), -7);
  });
  test('wdIndex is Monday-based', () => {
    assert.strictEqual(a.wdIndex('2026-11-30'), 0); // Monday
    assert.strictEqual(a.wdIndex('2026-12-06'), 6); // Sunday
  });
  test('dayDate / weekSunday put Sunday first', () => {
    assert.strictEqual(a.weekSunday('2026-11-30'), '2026-11-29');
    assert.strictEqual(a.dayDate('2026-11-30', 6), '2026-11-29'); // Sunday
    assert.strictEqual(a.dayDate('2026-11-30', 0), '2026-11-30'); // Monday
    assert.strictEqual(a.dayDate('2026-11-30', 5), '2026-12-05'); // Saturday
  });
  test('weekMonday / nextMonday', () => {
    assert.strictEqual(a.weekMonday('2026-12-03'), '2026-11-30');
    // weeks run Sunday -> Saturday: a Sunday belongs to the week of the following Monday
    assert.strictEqual(a.weekMonday('2026-11-29'), '2026-11-30');
    assert.strictEqual(a.weekMonday('2026-12-05'), '2026-11-30');
    assert.strictEqual(a.nextMonday('2026-11-30'), '2026-11-30');
    assert.strictEqual(a.nextMonday('2026-12-01'), '2026-12-07');
  });
});

describe('helpers', () => {
  test('num parses numbers, commas, and junk', () => {
    assert.strictEqual(a.num('12.5'), 12.5);
    assert.strictEqual(a.num('12,5'), 12.5);
    assert.strictEqual(a.num(''), 0);
    assert.strictEqual(a.num('abc'), 0);
    assert.strictEqual(a.num(undefined), 0);
  });
  test('esc escapes HTML', () => {
    assert.strictEqual(a.esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
    assert.strictEqual(a.esc(null), '');
  });
  test('clone deep-copies', () => {
    const o = { x: { y: 1 } };
    const c = a.clone(o);
    c.x.y = 2;
    assert.strictEqual(o.x.y, 1);
  });
  test('fmtNum abbreviates thousands', () => {
    assert.strictEqual(a.fmtNum(950), '950');
    assert.strictEqual(a.fmtNum(1000), '1k');
    assert.strictEqual(a.fmtNum(12345), '12.3k');
  });
  test('normKey normalises exercise names', () => {
    assert.strictEqual(a.normKey('DB Bench Press'), 'dumbbell-bench-press');
    assert.strictEqual(a.normKey('KB  Swing!'), 'kettlebell-swing');
  });
  test('fmtSets shows bodyweight as BW', () => {
    assert.strictEqual(a.fmtSets([{ w: '25', r: '10' }, { w: '', r: '8' }]), '25×10, BW×8');
  });
  test('topWeight / totalReps', () => {
    const sets = [{ w: '20', r: '10' }, { w: '30', r: '5' }, { w: '', r: '12' }];
    assert.strictEqual(a.topWeight(sets), 30);
    assert.strictEqual(a.totalReps(sets), 27);
  });
});

describe('program and logs', () => {
  test('program has months in order with consistent weeks', () => {
    const ms = a.getMonths();
    assert.ok(ms.length >= 1);
    ms.forEach((m, i) => { if (i) assert.ok(m.n >= ms[i - 1].n); assert.ok(m.weeks > 0); });
  });
  test('getMonth falls back to the last month for unknown ids', () => {
    const ms = a.getMonths();
    assert.strictEqual(a.getMonth('nope').id, ms[ms.length - 1].id);
  });
  test('monthForDate finds the month and week, or null', () => {
    const m = a.getMonths().find((x) => x.start);
    const hit = a.monthForDate(a.addDays(m.start, 8));
    assert.strictEqual(hit.m.id, m.id);
    assert.strictEqual(hit.week, 1);
    assert.strictEqual(a.monthForDate('1999-01-01'), null);
  });
  test('a month runs from the Sunday before its first Monday to a Saturday', () => {
    const m = a.getMonths().find((x) => x.start);
    const sun = a.addDays(m.start, -1);
    assert.strictEqual(a.monthForDate(sun).m.id, m.id);
    assert.strictEqual(a.monthForDate(sun).week, 0);
    assert.strictEqual(a.monthForDate(a.addDays(m.start, 6)).week, 1); // the Sunday after week 1's Monday starts week 2
    assert.strictEqual(a.monthEnd(m), a.addDays(m.start, m.weeks * 7 - 2));
    assert.strictEqual(a.slotDate(m, 0, 6), sun);
  });
  test('sessKey distinguishes training and rest days', () => {
    assert.strictEqual(a.sessKey(2, 0), 'w2-' + a.DAYS[0].k);
    assert.strictEqual(a.sessKey(2, 5), 'w2-r5');
  });
  test('setIsDone needs done flag and positive reps', () => {
    assert.strictEqual(a.setIsDone({ d: true, r: '8' }), true);
    assert.strictEqual(a.setIsDone({ d: true, r: '0' }), false);
    assert.strictEqual(a.setIsDone({ d: false, r: '8' }), false);
    assert.strictEqual(a.setIsDone(null), false);
  });
  test('sessionStats totals completed sets only', () => {
    const sess = { ex: { e1: { sets: [{ d: true, r: '10', w: '20' }, { d: true, r: '5', w: '40' }, { d: false, r: '9', w: '99' }] } } };
    assert.deepStrictEqual({ ...a.sessionStats(sess) }, { sets: 2, vol: 400, reps: 15 });
    assert.deepStrictEqual({ ...a.sessionStats(null) }, { sets: 0, vol: 0, reps: 0 });
  });
  test('restDone is true if any rest activity is on', () => {
    assert.strictEqual(a.restDone({ walk: { on: true } }), true);
    assert.strictEqual(a.restDone({ yoga: { on: false } }), false);
    assert.strictEqual(a.restDone(null), false);
  });
  test('restDone counts movements, and an emptied movement list is not done', () => {
    assert.strictEqual(a.restDone({ moves: [{ d: 'Pilates', m: 30 }] }), true);
    assert.strictEqual(a.restDone({ moves: [] }), false);
    assert.strictEqual(a.restDone({ moves: [], walk: { on: true } }), false);
  });
  test('restMoves turns older walk and yoga entries into movements', () => {
    const r = { walk: { on: true, min: '20' }, yoga: { on: true, session: 'Yoga flow', min: '30' }, med: { on: true } };
    assert.deepStrictEqual(JSON.parse(JSON.stringify(a.restMoves(r))), [{ d: 'Walk', m: '20' }, { d: 'Yoga \u2013 Yoga flow', m: '30' }]);
    assert.strictEqual(a.restMoves(null).length, 0);
  });
  test('monthStats counts finished sessions and sets', () => {
    const m = a.getMonths()[0];
    a.S.logs[m.id] = { [a.sessKey(0, 0)]: { done: true, ex: { e: { sets: [{ d: true, r: '10', w: '10' }] } } } };
    const st = a.monthStats(m);
    assert.strictEqual(st.sess, 1);
    assert.strictEqual(st.sets, 1);
    assert.strictEqual(st.vol, 100);
  });
  test('phOfDay maps cycle day to phase (1-7 M, 8-13 F, 14-20 O, 21+ L)', () => {
    assert.deepStrictEqual([1, 7, 8, 13, 14, 20, 21, 40].map(a.phOfDay), ['m', 'm', 'f', 'f', 'o', 'o', 'l', 'l']);
  });
  test('phaseFor counts forward from the last picked phase start', () => {
    a.S.meta.cycle = { '2026-12-01': 1 };
    assert.strictEqual(a.phaseFor('2026-12-08').k, 'f');
    assert.strictEqual(a.phaseFor('2026-12-14').k, 'o');
    assert.strictEqual(a.phaseFor('2026-12-20').day, 20);
    assert.strictEqual(a.phaseFor('2026-12-21').k, 'l');
    assert.strictEqual(a.phaseFor('2026-11-30'), null);
  });
  test('phaseFor counts back from a later pick: Day 20 on 12/7 makes 12/6 Day 19', () => {
    a.S.meta.cycle = { '2026-12-07': 20 };
    assert.strictEqual(a.phaseFor('2026-12-06').day, 19);
    assert.strictEqual(a.phaseFor('2026-12-01').day, 14);
    assert.strictEqual(a.phaseFor('2026-12-08').day, 21);
    assert.strictEqual(a.phaseFor('2026-11-18').day, 1);
    assert.strictEqual(a.phaseFor('2026-11-17'), null); // would be Day 0: there is no Day 0
  });
  test('phaseFor prefers the nearer pick over a stale earlier one', () => {
    a.S.meta.cycle = { '2026-10-16': 1, '2026-12-07': 20 };
    assert.strictEqual(a.phaseFor('2026-12-06').day, 19); // not Day 52
    assert.strictEqual(a.phaseFor('2026-12-07').day, 20);
    assert.strictEqual(a.phaseFor('2026-10-20').day, 5);  // still counts forward near the earlier pick
  });
  test('phaseFor never counts back below Day 1 (a new cycle starts cleanly)', () => {
    a.S.meta.cycle = { '2026-12-01': 1, '2026-12-20': 1 };
    assert.strictEqual(a.phaseFor('2026-12-19').day, 19); // previous cycle continues, no Day 0
    assert.strictEqual(a.phaseFor('2026-12-20').day, 1);
  });
});

describe('pages', () => {
  test('every tab has a page, a label and an icon', () => {
    assert.deepStrictEqual([...a.TABS], ['today', 'cycle', 'month', 'progress', 'settings']);
    a.TABS.forEach((id) => {
      assert.strictEqual(typeof a.PAGES[id].view, 'function', id);
      assert.ok(a.PAGES[id].label, id);
      assert.ok(a.ICON[id], id);
    });
  });
  test('the Data page is now Settings', () => {
    assert.strictEqual(a.PAGES.settings.label, 'Settings');
    assert.strictEqual(a.PAGES.data, undefined);
  });
});

describe('rest timer', () => {
  test('rest options run 15s to 90s in 15s steps', () => {
    assert.deepStrictEqual([...a.REST_OPTIONS], [15, 30, 45, 60, 75, 90]);
  });
  test('clampRest snaps to the allowed range and falls back to 60s', () => {
    assert.strictEqual(a.clampRest(10), 15);
    assert.strictEqual(a.clampRest(50), 45);
    assert.strictEqual(a.clampRest(120), 90);
    assert.strictEqual(a.clampRest(''), 60);
    assert.strictEqual(a.clampRest(undefined), 60);
  });
  test('restFor prefers the saved choice, then the plan, then 60s', () => {
    assert.strictEqual(a.restFor('squat', {}), 60);
    assert.strictEqual(a.restFor('squat', { r: 90 }), 90);
    a.S.meta.rest = { squat: 30 };
    assert.strictEqual(a.restFor('squat', { r: 90 }), 30);
  });
  test('fmtClock formats m:ss', () => {
    assert.strictEqual(a.fmtClock(90), '1:30');
    assert.strictEqual(a.fmtClock(5), '0:05');
    assert.strictEqual(a.fmtClock(-3), '0:00');
  });
});

describe('recall last weight', () => {
  const last = { sets: [{ w: '20', r: '10' }, { w: '25', r: '8' }] };
  test('recallSet returns the matching set, extra rows reuse the final set', () => {
    assert.strictEqual(a.recallSet(last, 0).w, '20');
    assert.strictEqual(a.recallSet(last, 1).w, '25');
    assert.strictEqual(a.recallSet(last, 4).w, '25');
    assert.strictEqual(a.recallSet(null, 0), null);
    assert.strictEqual(a.recallSet({ sets: [] }, 0), null);
  });
  test('recallCount follows last time when nothing is logged yet', () => {
    assert.strictEqual(a.recallCount(3, 0, last), 2);          // set removed last time
    assert.strictEqual(a.recallCount(2, 0, { sets: [{}, {}, {}, {}] }), 4); // sets added last time
    assert.strictEqual(a.recallCount(3, 0, null), 3);          // no history: the plan
    assert.strictEqual(a.recallCount(3, 5, last), 5);          // already logged wins
    assert.strictEqual(a.recallCount(3, 1, last), 3);
  });
});

describe('calendar week and plan week stay together', () => {
  const dated = () => a.getMonths().find((x) => x.start);
  test('moving the calendar week moves the plan week (a log is never shown on another date)', () => {
    const m = dated();
    a.S.calWeek = a.weekMonday(a.addDays(m.start, 0));
    a.syncPlanToCal();
    assert.strictEqual(a.S.monthId, m.id); assert.strictEqual(a.S.week, 0);
    a.S.calWeek = a.weekMonday(a.addDays(m.start, 7));
    a.syncPlanToCal();
    assert.strictEqual(a.S.week, 1);
    assert.strictEqual(a.S.outOfPlan, false);
  });
  test('a week outside every month is flagged instead of reusing another week', () => {
    a.S.calWeek = '1999-01-04';
    a.syncPlanToCal();
    assert.strictEqual(a.S.outOfPlan, true);
  });
  test('choosing a plan week moves the calendar to that week', () => {
    const m = dated();
    a.setPlanWeek(m.id, 2);
    assert.strictEqual(a.S.week, 2);
    assert.strictEqual(a.S.calWeek, a.weekMonday(a.addDays(m.start, 14)));
  });
});

describe('choosing a month sticks', () => {
  test('startMonthNow makes the chosen month current for this week and it survives a reload', () => {
    const target = a.getMonths().filter((x) => !x.id.startsWith('u'))[2];
    a.startMonthNow(target.id);
    const hit = a.monthForDate(a.iso(new Date()));
    assert.strictEqual(hit.m.id, target.id);
    assert.strictEqual(hit.week, 0);
    assert.ok(a.S.meta.planStart, 'plan start is saved so a reload keeps it');
    assert.strictEqual(a.S.monthId, target.id);
  });
  test('the month after it follows in order', () => {
    const ms = a.getMonths().filter((x) => !x.id.startsWith('u'));
    a.startMonthNow(ms[1].id);
    const next = a.getMonths().find((x) => x.n === ms[1].n + 1 || x.id === ms[2].id);
    assert.strictEqual(next.start, a.addDays(a.getMonth(ms[1].id).start, ms[1].weeks * 7));
  });
});

describe('set checkbox is manual', () => {
  test('typing reps or weight no longer ticks the set', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../js/pages/today.js'), 'utf8');
    assert.ok(!/s\.d\s*=\s*want/.test(src) && !/want&&!s\.d/.test(src), 'no auto-tick in onSetInput');
  });
});

describe('supersets', () => {
  const items = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ k }));
  test('links join consecutive exercises into groups of two or more', () => {
    const g = a.ssGroups(items, (it) => ({ a: 1, b: 1, d: 1 })[it.k]);
    assert.strictEqual(JSON.stringify(g.map((x) => x.map((i) => i.k))), '[["a","b","c"],["d","e"]]');
  });
  test('no links means every exercise stands alone', () => {
    assert.strictEqual(a.ssGroups(items, () => false).length, 5);
  });
  test('a saved tap overrides the plan; otherwise the plan flag decides', () => {
    a.S.meta.ss = { m1: { push: { x: true, y: false } } };
    assert.strictEqual(a.ssSaved('m1', 'push', 'x'), true);
    assert.strictEqual(a.ssSaved('m1', 'pull', 'x'), undefined);
    assert.strictEqual(a.ssIsLinked('m1', 'push', { k: 'x' }), true);
    assert.strictEqual(a.ssIsLinked('m1', 'push', { k: 'y', ss: true }), false); // tapped unlink wins
    assert.strictEqual(a.ssIsLinked('m1', 'push', { k: 'z', ss: true }), true);  // plan flag
    assert.strictEqual(a.ssIsLinked('m1', 'push', { k: 'z' }), false);
  });
});

describe('edit plan: superset selection', () => {
  const rows = () => ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({ _id: i + 1, n, s: 3 }));
  const names = (ex) => ex.map((e) => e.n + (e.ss ? '+' : '')).join(' ');
  test('1 selected + Superset is an error asking for 2 or more', () => {
    const r = a.edMakeSuperset(rows(), { 2: true });
    assert.strictEqual(r.ok, false);
    assert.match(r.msg, /2 or more/);
    assert.strictEqual(a.edMakeSuperset(rows(), {}).ok, false);
  });
  test('2+ selected become one superset, brought together where the first one sits', () => {
    const r = a.edMakeSuperset(rows(), { 2: true, 4: true });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(names(r.ex), 'A B+ D C E');
    assert.strictEqual(JSON.stringify(a.edUnits(r.ex)), '[{"start":0,"len":1},{"start":1,"len":2},{"start":3,"len":1},{"start":4,"len":1}]');
  });
  test('selecting a member of an existing superset adds the whole superset', () => {
    let ex = a.edMakeSuperset(rows(), { 1: true, 2: true }).ex;      // A+ B C D E
    const r = a.edMakeSuperset(ex, { 2: true, 5: true });             // B (in A+B) and E
    assert.strictEqual(names(r.ex), 'A+ B+ E C D');
  });
  test('selecting only movements already in one superset says so', () => {
    const ex = a.edMakeSuperset(rows(), { 1: true, 2: true }).ex;
    const r = a.edMakeSuperset(ex, { 1: true, 2: true });
    assert.strictEqual(r.ok, false);
    assert.match(r.msg, /already one superset/);
  });
  test('Ungroup on a movement that is not in a superset is an error', () => {
    const r = a.edUngroup(rows(), { 3: true });
    assert.strictEqual(r.ok, false);
    assert.match(r.msg, /not a superset/);
    assert.strictEqual(a.edUngroup(rows(), {}).ok, false);
  });
  test('Ungroup splits the whole superset into single movements', () => {
    const ex = a.edMakeSuperset(rows(), { 1: true, 2: true, 3: true }).ex;
    assert.strictEqual(names(ex), 'A+ B+ C D E');
    const r = a.edUngroup(ex, { 2: true });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(names(r.ex), 'A B C D E');
  });
  test('a superset moves and is removed as one unit', () => {
    const ex = a.edMakeSuperset(rows(), { 2: true, 3: true }).ex;     // A B+ C D E
    assert.strictEqual(names(a.edMoveUnit(ex, 1, 1)), 'A D B+ C E');
    assert.strictEqual(names(a.edMoveUnit(ex, 1, -1)), 'B+ C A D E');
    assert.strictEqual(names(a.edRemoveUnit(ex, 1)), 'A D E');
  });
});

describe('timed movements', () => {
  test('timed flag, with legacy "sec" unit still counted as timed', () => {
    assert.strictEqual(a.isTimed({ timed: true }), true);
    assert.strictEqual(a.isTimed({ u: 'sec', t: '30 sec' }), true);
    assert.strictEqual(a.isTimed({ u: 'reps' }), false);
  });
  test('timer length comes from d, then an old "30 sec" range, then 30', () => {
    assert.strictEqual(a.timedDur({ timed: true, d: 60 }), 60);
    assert.strictEqual(a.timedDur({ u: 'sec', t: '45 sec' }), 45);
    assert.strictEqual(a.timedDur({ timed: true }), 30);
  });
  test('timer length snaps to an allowed option', () => {
    assert.strictEqual(a.snapTimed(50), 45);
    assert.strictEqual(a.snapTimed(500), 120);
  });
});

describe('timed reps text', () => {
  test('hides an old "30 sec" range on timed movements only', () => {
    assert.strictEqual(a.repsText({ u: 'sec', t: '30 sec' }), '');
    assert.strictEqual(a.repsText({ timed: true, t: '12-15' }), '12-15');
    assert.strictEqual(a.repsText({ u: 'reps', t: '15 reps' }), '15 reps');
  });
});
