// Checks the practice field: points, rules and clear messages. Run: node field-test.js
const F = require('../field.js'); let bad = 0; const ok = (n, c, d = '') => { bad += !c; console.log(c ? 'PASS' : 'FAIL', n, d) };
const go = (s, set) => { const r = new F.Run(F.read(s), 0); if (set) set(r); while (!r.over) r.step(); return r }, err = s => { try { F.read(s); return '' } catch (e) { return e.msg } };
ok('map: 9 goals, 4 Toggles, 36 cups less the 4 under lying-down pins', F.goals().length === 9 && Object.keys(F.toggles()).length === 4 && F.things().filter(t => t.t === 'cup').length === 32);
const G = (r, x, y) => r.goals.find(g => g.x === x && g.y === y), P = up => ({ t: 'pin', up }), end = (x, y, f) => { const r = new F.Run([], 0); r.x = x; r.y = y; f(r); return r.score().total };
ok('nothing done = 0', end(-60, -5, () => {}) === 0); ok('touching the diamond = 8', end(-24, -12, () => {}) === 8); ok('just outside = 0', end(-40, -12, () => {}) === 0);
ok('yellow on middle, parked = 18', end(-12, 0, r => G(r, 0, 0).stack.push(P('yellow'))) === 18); ok('yellow on middle, not parked = 0', end(-60, 0, r => G(r, 0, 0).stack.push(P('yellow'))) === 0);
ok('yellow on a side goal needs the Toggle', end(-60, 0, r => G(r, -48, -24).stack.push(P('yellow'))) === 0 && end(-60, 0, r => { G(r, -48, -24).stack.push(P('yellow')); r.toggles.W.c = 'red' }) === 10);
ok('red counts on red sides, not on blue sides', end(-60, 0, r => G(r, -48, 24).stack.push(P('red'))) === 5 && end(-60, 0, r => G(r, 48, 24).stack.push(P('red'))) === 0);
ok('one yellow in every goal, all Toggles, parked = 98', end(-12, -5, r => { r.goals.forEach(g => g.stack.push(P('yellow'))); for (const k in r.toggles) r.toggles[k].c = 'WS'.includes(k) ? 'red' : 'blue' }) === 98);
const at = (h, item, stack) => go(`chassis.setPose(-10, 0, 90);\nliftTo(${h});\nclawOpen();`, r => { r.held = item; r.goals[0].stack = stack }).goals[0].stack.length;
ok('stack: pin, cup, pin works', at(200, P('yellow'), []) === 1 && at(250, { t: 'cup' }, [P('yellow')]) === 2 && at(320, P('yellow'), [P('yellow'), { t: 'cup' }]) === 3);
ok('pin on pin is refused', at(400, P('yellow'), [P('yellow')]) === 1); ok('cup on an empty goal is refused', at(400, { t: 'cup' }, []) === 0); ok('too low is refused', at(100, P('yellow'), []) === 0);
ok('stops at 60 seconds', go('chassis.setPose(-60,-5,90);\npros::delay(90000);').ms === 60000);
ok('60 seconds hold still at pc end', go('chassis.setPose(-60,-5,90);').ms < 1000);
for (const [s, w] of [['chassis.moveToPoint(1, 2);', '3 numbers'], ['chassis.moveToPoint(1, 2, 3000)', 'semicolon'], ['Chassis.movetopoint(1,2,3);', 'exactly'], ['drive(3);', "don't know"], ['chassis.moveToPose(1,2,3,4);', 'real LemLib'], ['chassis.moveToPoint(1, 2, 3);', '1000 means'], ['chassis.moveToPoint(1, 2, 3000, {.speed = 4});', '.maxSpeed']]) ok('says what is wrong: ' + s, err(s).includes(w), '-> ' + err(s));
ok('backward works', Math.abs(go('chassis.setPose(-40,0,90);\nchassis.moveToPoint(-55, 0, 3000, {.forwards = false});').x + 55) < 1);
console.log(bad ? 'SOME FAILED' : 'ALL PASSED'); process.exit(bad);
