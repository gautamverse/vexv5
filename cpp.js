// A small C++ runner for the Learn page. It understands the part of C++, PROS and LemLib that the lessons use, and it can stop after every line.
// It is a teaching tool, not a full C++ compiler. The robot moves with the same math as the practice field (field.js).
(function (G) {
const F = G.FIELD || require('./field.js');
class Oops extends Error { constructor(line, msg) { super(msg); this.line = line; this.msg = msg } }
const oops = (line, msg) => { throw new Oops(line, msg) };
// ---------- words ----------
const PUNCT = ['<<=', '>>=', '...', '::', '->', '++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '^', '~', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];
function words(src) {
  const t = []; let i = 0, line = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue }
    if (/\s/.test(c)) { i++; continue }
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue }
    if (src.startsWith('/*', i)) { const e = src.indexOf('*/', i); if (e < 0) oops(line, 'This comment starts with /* but never ends. Add */ after it.'); line += src.slice(i, e).split('\n').length - 1; i = e + 2; continue }
    if (c === '#') { const e = src.indexOf('\n', i), s = src.slice(i, e < 0 ? undefined : e); if (!/^#include\s+("[\w./]+"|<[\w./]+>)\s*(\/\/.*)?$/.test(s)) oops(line, 'An include line looks like this: #include "main.h"'); i += s.length; continue }
    if ('“”‘’'.includes(c)) oops(line, 'Those are fancy quotes from another app. Delete them and type plain " quotes.');
    if (c === '"') { let s = '', j = i + 1; for (; src[j] !== '"'; j++) { if (j >= src.length || src[j] === '\n') oops(line, 'The words start with " but there is no " at the end.'); if (src[j] === '\\') { j++; s += { n: '\n', t: '\t' }[src[j]] || src[j] } else s += src[j] } t.push({ k: 'str', v: s, line }); i = j + 1; continue }
    if (c === "'") oops(line, 'Words need double quotes " in C++, not single quotes.');
    const n = /^(\d+\.\d*|\.\d+|\d+)f?/.exec(src.slice(i, i + 30)); if (n) { t.push({ k: 'num', v: parseFloat(n[0]), real: /[.f]/.test(n[0]), line }); i += n[0].length; continue }
    const w = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 80)); if (w) { t.push({ k: 'id', v: w[0], line }); i += w[0].length; continue }
    const p = PUNCT.find(p => src.startsWith(p, i)); if (!p) oops(line, `I don't know what ${c} means here.`);
    t.push({ k: p, v: p, line }); i += p.length;
  }
  t.push({ k: 'end', v: 'the end of the code', line }); return t;
}
// ---------- sentences ----------
const TYPES = new Set(['int', 'double', 'float', 'bool', 'void', 'auto', 'std::string', 'std::vector', 'pros::MotorGroup', 'pros::Motor', 'pros::Controller', 'pros::Imu', 'lemlib::Drivetrain', 'lemlib::ControllerSettings', 'lemlib::OdomSensors', 'lemlib::Chassis', 'lemlib::Pose']);
const NEAR = { Int: 'int', Double: 'double', Bool: 'bool', string: 'std::string', String: 'std::string', If: 'if', While: 'while', For: 'for', Void: 'void', True: 'true', False: 'false', TRUE: 'true', FALSE: 'false', Else: 'else', Const: 'const', Return: 'return', boolean: 'bool', function: 'void', let: 'int', var: 'int' };
function parse(src) {
  const t = words(src); let i = 0;
  const at = (k, n = 0) => t[i + n].k === k, id = (v, n = 0) => t[i + n].k === 'id' && t[i + n].v === v, prev = () => t[i - 1] || t[0];
  const eat = (k, why) => { if (at(k)) return t[i++]; if (k === ';') oops(prev().line, `Line ${prev().line} needs a semicolon ; at the end.`); if (at('end') && k === '}') oops(prev().line, 'A { was opened but never closed. Add a } at the end.'); oops(t[i].line, why || `I expected ${k} here, but I found ${t[i].v}.`) };
  const name = () => { let s = t[i++].v; while (at('::')) { i++; if (!at('id')) oops(t[i].line, 'A name has to come after ::'); s += '::' + t[i++].v } return s };
  const peekName = () => { const k = i, s = at('id') ? name() : ''; const e = i; i = k; return [s, e] };
  const isType = () => { if (id('const') || id('static')) return true; if (!at('id')) return false; const [s, e] = peekName(); return TYPES.has(s) && t[e].k !== '(' && t[e].k !== '.' };
  function type() { let c = false; while (id('const') || id('static')) { c = c || id('const'); i++ } const l = t[i].line; if (!at('id')) oops(l, 'After const I expected a kind, like int.'); const s = name(); if (!TYPES.has(s)) oops(l, NEAR[s] ? `C++ cares about big and small letters. Write ${NEAR[s]}, not ${s}.` : `"${s}" is not a kind of box I know. Try int, double, bool or std::string.`); let of; if (s === 'std::vector') { eat('<'); of = type().s; eat('>') } while (at('&') || at('*')) i++; return { s, c, of } }
  function block() { eat('{'); const b = []; while (!at('}')) { if (at('end')) eat('}'); b.push(stmt()) } const e = t[i++].line; return { k: 'block', b, end: e } }
  function decl(ty) {
    const list = [], line = t[i].line;
    do { const l = t[i].line; if (!at('id')) oops(l, 'The box needs a name here.'); if (TYPES.has(t[i].v) || ['if', 'while', 'for', 'return', 'true', 'false', 'const'].includes(t[i].v)) oops(l, `"${t[i].v}" is a C++ word, so it can't be the name of a box. Pick another name.`);
      const n = t[i++].v; let init = null, args = null; if (at('=')) { i++; init = expr() } else if (at('(')) { i++; args = list2(')') } else if (at('{')) init = brace(); else if (at('num')) oops(l, `Put = between ${n} and ${t[i].v}.`); else if (at('id')) oops(l, `A name can't have a space in it. Try ${n}${t[i].v[0].toUpperCase()}${t[i].v.slice(1)}.`); list.push({ n, init, args, line: l }) } while (at(',') && ++i);
    eat(';'); return { k: 'decl', ty, list, line };
  }
  const list2 = end => { const a = []; while (!at(end)) { a.push(expr()); if (at(',')) i++; else if (!at(end)) eat(end, end === ')' ? `Close the bracket with ) on line ${prev().line}.` : undefined) } i++; return a };
  function brace() { const line = eat('{').line, a = [], o = {}; let named = false; while (!at('}')) { if (at('end') || at(';')) oops(line, 'A { was opened but never closed. Add a }.'); if (at('.')) { i++; named = true; const n = t[i++].v; eat('=', 'Write it like this: {.maxSpeed = 60}'); o[n] = expr() } else a.push(expr()); if (at(',')) i++; else if (!at('}')) eat('}', 'Put a comma between the numbers.') } i++; return named ? { k: 'named', o, line } : { k: 'list', a, line } }
  function stmt() {
    const line = t[i].line;
    if (at('{')) return block(); if (at(';')) { i++; return { k: 'none', line } }
    if (id('if')) { i++; eat('(', 'After if, put the question in round brackets ( ).'); const c = expr(); eat(')', 'Close the question with ).'); if (at(';')) oops(line, 'Take away the ; right after the if. It cuts the if in half.'); const a = stmt(); let b = null; if (id('else')) { i++; b = stmt() } return { k: 'if', c, a, b, line } }
    if (id('else')) oops(line, 'This else has no if before it. Look at the } above.');
    if (id('while')) { i++; eat('(', 'After while, put the question in round brackets ( ).'); const c = expr(); eat(')', 'Close the question with ).'); if (at(';')) oops(line, 'Take away the ; right after the while. It makes the loop empty.'); return { k: 'while', c, b: stmt(), line } }
    if (id('for')) { i++; eat('(', 'After for, open a round bracket (.'); if (isType()) { const s = i, ty = type(); if (at('id') && at(':', 1)) { const n = t[i].v; i += 2; const l = expr(); eat(')'); return { k: 'each', n, ty, l, b: stmt(), line } } i = s } const a = at(';') ? (i++, null) : isType() ? decl(type()) : (() => { const e = expr(); eat(';'); return { k: 'expr', e, line } })(); const c = at(';') ? null : expr(); eat(';', 'A for loop has three parts with ; between them.'); const s = at(')') ? null : expr(); eat(')', 'Close the for with ).'); if (at(';')) oops(line, 'Take away the ; right after the for. It makes the loop empty.'); return { k: 'for', a, c, s, b: stmt(), line } }
    if (id('return')) { i++; const e = at(';') ? null : expr(); eat(';'); return { k: 'return', e, line } }
    if (id('break') || id('continue')) { const k = t[i++].v; eat(';'); return { k, line } }
    if (isType()) { const ty = type(); if (at('id') && at('(', 1) && !ty.s.includes('::')) { const k = i; i += 2; const f = at(')') || isType(); i = k; if (f && ty.s === 'void') oops(line, 'You can\'t make a function inside another function. Is a } missing above?') } return decl(ty) }
    if (at('id') && NEAR[t[i].v] && !at('.', 1) && !at('=', 1)) oops(line, `C++ doesn't know "${t[i].v}". Write ${NEAR[t[i].v]}.`);
    if (at('id') && at('id', 1)) oops(line, `I don't understand "${t[i].v} ${t[i + 1].v}". Check the spelling.`);
    const e = expr(); eat(';'); return { k: 'expr', e, line };
  }
  // expressions, weakest first
  const LV = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
  function expr() { const a = tern(); for (const o of ['=', '+=', '-=', '*=', '/=', '%=']) if (at(o)) { const line = t[i++].line, b = expr(); if (!['id', 'index'].includes(a.k)) oops(line, 'Only a box can go on the left side of =.'); return { k: 'set', o, a, b, line } } return a }
  function tern() { const c = bin(0); if (!at('?')) return c; const line = t[i++].line, a = expr(); eat(':'); return { k: 'tern', c, a, b: expr(), line } }
  function bin(l) { if (l === LV.length) return un(); let a = bin(l + 1); while (LV[l].some(o => at(o))) { const o = t[i++]; a = { k: 'bin', o: o.k, a, b: bin(l + 1), line: o.line } } return a }
  function un() { const line = t[i].line; for (const o of ['!', '-', '+', '&']) if (at(o)) { i++; return { k: 'un', o, a: un(), line } } for (const o of ['++', '--']) if (at(o)) { i++; return { k: 'inc', o, a: un(), pre: true, line } } if (at('(') && (id('int', 1) || id('double', 1) || id('float', 1)) && at(')', 2)) { const ty = t[i + 1].v; i += 3; return { k: 'cast', ty, a: un(), line } } return post() }
  function post() {
    let e = prim();
    for (;;) { const line = t[i].line;
      if (at('.') || at('->')) { i++; if (!at('id')) oops(line, 'After the dot I expected a name, like move.'); const n = t[i++].v; if (at('(')) { i++; e = { k: 'method', o: e, n, a: list2(')'), line } } else e = { k: 'part', o: e, n, line } }
      else if (at('(')) { i++; e = { k: 'call', f: e, a: list2(')'), line } } else if (at('[')) { i++; const x = expr(); eat(']'); e = { k: 'index', o: e, x, line } }
      else if (at('++') || at('--')) { e = { k: 'inc', o: t[i++].k, a: e, line } } else return e }
  }
  function prim() { const w = t[i], line = w.line; if (w.k === 'num') { i++; return { k: 'num', v: w.v, real: w.real, line } } if (w.k === 'str') { i++; return { k: 'str', v: w.v, line } } if (w.k === '(') { i++; const e = expr(); eat(')', 'Close the bracket with ).'); return { k: 'group', e, line } } if (w.k === '{') return brace(); if (w.k === 'id') { if (['if', 'while', 'for', 'return', 'int', 'double', 'void'].includes(w.v)) oops(prev().line, `Something is missing before "${w.v}". Look at line ${prev().line}.`); return { k: 'id', n: name(), line } }
    if (w.k === 'end') oops(prev().line, 'The code stops too early here.'); if (w.k === '=') oops(line, 'Something is missing before the =.'); oops(w.k === ';' || w.k === ')' ? prev().line : line, w.k === ')' || w.k === ';' ? `Something is missing before the ${w.k}` : `I didn't expect ${w.v} here.`) }
  // top level: functions, or just lines
  const top = [], funs = {};
  while (!at('end')) {
    if (at('}')) oops(t[i].line, 'There is one } too many.');
    const s = i; if (isType()) { const ty = type(); if (at('id') && at('(', 1)) { const n = t[i].v, line = t[s].line; i += 2; if ((at(')') && (at('{', 1) || (ty.s === 'void'))) || isType()) { const ps = []; while (!at(')')) { const pt = type(); if (!at('id')) oops(t[i].line, 'Each input needs a kind and a name, like int speed.'); ps.push({ ty: pt, n: t[i++].v }); if (at(',')) i++; else if (!at(')')) eat(')') } i++; if (at(';')) oops(line, `Take away the ; after ${n}(). The { } part must come next.`); if (funs[n]) oops(line, `There are two functions named ${n}.`); funs[n] = { n, ty, ps, b: block(), line }; continue } } i = s }
    top.push(stmt());
  }
  return { top, funs };
}
// ---------- values ----------
const V = (t, v) => ({ t, v }), INT = v => V('int', v | 0), DBL = v => V('double', v), BOOL = v => V('bool', !!v), STR = v => V('string', v), NIL = V('void');
const num = x => x.t === 'bool' ? +x.v : x.v;
function into(ty, x, line) {   // put a value into a box of this kind
  if (ty === 'auto') return x; const n = ['int', 'double', 'float', 'bool'].includes(x.t);
  if (ty === 'int') { if (!n) oops(line, x.t === 'string' ? 'An int box holds a whole number, not words.' : 'That doesn\'t fit in an int box.'); return INT(Math.trunc(num(x))) }
  if (ty === 'double' || ty === 'float') { if (!n) oops(line, 'This box holds a number.'); return V(ty, ty === 'float' ? Math.fround(num(x)) : num(x)) }
  if (ty === 'bool') { if (!n) oops(line, 'A bool box holds only true or false.'); return BOOL(num(x)) }
  if (ty === 'std::string') { if (x.t !== 'string') oops(line, 'A std::string box holds words. Put them in " quotes.'); return x }
  return x;
}
function print(f, a, line) {
  let k = 0; const s = f.replace(/%(-?)(0?)(\d*)(?:\.(\d+))?([dsfc%])/g, (m, left, zero, w, p, c) => { if (c === '%') return '%'; const x = a[k++]; if (!x) oops(line, `The words have ${m}, but there is no value for it after the comma.`);
    let s; if (c === 's') { if (x.t !== 'string') oops(line, `${m} is for words, but this is a number. Use %d for a whole number.`); s = x.v } else if (c === 'd') { if (x.t !== 'int' && x.t !== 'bool') oops(line, x.t === 'string' ? `${m} is for whole numbers, but this is words. Use %s.` : `${m} is for whole numbers. This one has a decimal point, so use %.1f`); s = String(num(x)) } else { if (x.t !== 'double' && x.t !== 'float') oops(line, `${m} is for numbers with a decimal point. Use %d for a whole number.`); s = num(x).toFixed(p === undefined ? 6 : +p) }
    return left ? s.padEnd(+w) : s.padStart(+w, zero || ' ') });
  if (k < a.length) oops(line, 'You gave a value, but the words have no % spot for it. Add %d where the number should show.'); return s;
}
// ---------- the pretend robot ----------
const SIGN = { 9: -1, 10: 1, 18: 1, 19: -1, 7: 1, 8: -1, 17: 1 }, TEAM = { 9: 'left', 10: 'left', 18: 'right', 19: 'right', 7: 'lift', 8: 'lift', 17: 'claw' };
const CTRL = { L1: 0, L2: 0, R1: 0, R2: 0, UP: 0, DOWN: 0, LEFT: 0, RIGHT: 0, X: 0, B: 0, Y: 0, A: 0 };
class World {
  constructor() { const r = this.r = new F.Run([], 0, () => .5); r.goals = []; r.things = []; r.x = r.y = r.a = r.bx = r.by = r.ba = 0; r.held = null; r.trail = [[0, 0]]; this.ms = 0; this.screen = {}; this.pad = { LEFT_X: 0, LEFT_Y: 0, RIGHT_X: 0, RIGHT_Y: 0 }; this.hold = new Set(); this.fresh = new Set(); this.motor = { left: 0, right: 0, lift: 0, claw: 0 }; this.lift = 0; this.liftZero = 0; this.claw = 0; this.log = []; this.notes = []; this.graph = []; this.maxY = 0; this.moves = 0; this.lat = [10, 3]; this.ang = [2, 10] }
  note(m) { if (!this.notes.includes(m)) this.notes.push(m) }
  press(b) { this.hold.add(b); this.fresh.add(b) } release(b) { this.hold.delete(b) }
  send(team, v) { this.motor[team] = v; this.log.push([team, v, this.ms]); if (team === 'left' || team === 'right') { if (!this.r.motion) this.r.cmd = [this.motor.left, this.motor.right] } }
  start(k, a, p) { const r = this.r; r.begin({ k, a, p: { forwards: true, maxSpeed: 127, ...p }, n: 0 }); const m = r.motion; m.lat.p = this.lat[0]; m.lat.d = this.lat[1]; m.ang.p = this.ang[0]; m.ang.d = this.ang[1]; this.moves++; this.motor.left = this.motor.right = 0 }
  tick() { const r = this.r; this.ms += 10; r.ms += 10; const n = r.log.length; if (r.motion) r.move(); r.drive(); for (const l of r.log.slice(n)) this.note(l.m.replace(/^Line 0: t/, 'T')); this.lift = Math.max(0, Math.min(800, this.lift + this.motor.lift * .03)); this.claw = Math.max(0, Math.min(1, this.claw + this.motor.claw * .0006)); this.maxY = Math.max(this.maxY, r.y); if (this.ms % 50 === 0) { r.trail.push([r.x, r.y]); this.graph.push(Math.hypot(r.x, r.y)); if (r.trail.length > 3000) r.trail.shift() } }
  get stopped() { return !this.r.motion && Math.abs(this.r.rpm[0]) + Math.abs(this.r.rpm[1]) < 1 }
}
function motors(ports, line) {
  const p = ports.map(Math.abs); for (const x of p) if (!TEAM[x]) oops(line, x > 21 || x < 1 ? 'Brain ports go from 1 to 21.' : `The pretend robot has no motor in port ${x}. Its drive motors are in 9, 10, 18 and 19.`);
  const team = TEAM[p[0]]; if (p.some(x => TEAM[x] !== team)) oops(line, 'Those ports are not on the same side of the pretend robot. Left is 9 and 10. Right is 18 and 19.');
  const s = ports.map(x => Math.sign(x) * SIGN[Math.abs(x)]); return { k: 'motors', team, dir: s.every(x => x === s[0]) ? s[0] : 0, ports };
}
const OBJ = {   // methods: [how many inputs, what it does]. A function may yield to wait.
  motors: { move: [1, 1, (o, a, w) => { const v = Math.trunc(num(a[0])); if (Math.abs(v) > 127) w.note('Motors go from -127 to 127. Bigger numbers don\'t make it faster.'); if (!o.dir && v) w.note('The two motors push against each other! One of them needs the other sign.'); w.send(o.team, cl(v) * o.dir); return INT(1) }],
    brake: [0, 0, (o, a, w) => { w.send(o.team, 0); return INT(1) }], get_position: [0, 0, (o, a, w) => DBL(o.team === 'lift' ? w.lift - w.liftZero : 0)], tare_position_all: [0, 0, (o, a, w) => { w.liftZero = w.lift; return INT(1) }], set_brake_mode_all: [1, 1, () => INT(1)], set_brake_mode: [1, 1, () => INT(1)], set_encoder_units_all: [1, 1, () => INT(1)] },
  controller: { get_analog: [1, 1, (o, a, w, l) => { const k = String(a[0].v).replace('pros::E_CONTROLLER_ANALOG_', ''); if (!(k in w.pad)) oops(l, 'For a stick, use a name like pros::E_CONTROLLER_ANALOG_LEFT_Y.'); return INT(w.pad[k]) }], get_digital: [1, 1, (o, a, w, l) => INT(w.hold.has(btn(a[0], l)) ? 1 : 0)], get_digital_new_press: [1, 1, (o, a, w, l) => INT(w.fresh.delete(btn(a[0], l)) ? 1 : 0)] },
  chassis: { calibrate: [0, 1, function* (o, a, w) { yield { wait: 300 }; return NIL }], setPose: [3, 3, (o, a, w) => { const r = w.r;[r.bx, r.by, r.ba] = a.map(num); r.x = r.bx; r.y = r.by; r.a = r.ba; r.trail = [[r.x, r.y]]; return NIL }],
    getPose: [0, 1, (o, a, w) => V('obj', { k: 'pose', x: DBL(w.r.bx), y: DBL(w.r.by), theta: DBL(w.r.ba) })],
    moveToPoint: [3, 5, go('moveToPoint', 2)], turnToHeading: [2, 4, go('turnToHeading', 1)], turnToPoint: [3, 5, go('turnToPoint', 2)],
    waitUntilDone: [0, 0, function* (o, a, w) { while (w.r.motion) yield { wait: 10 }; return NIL }], isInMotion: [0, 0, (o, a, w) => BOOL(w.r.motion)], cancelAllMotions: [0, 0, (o, a, w) => { w.r.motion = null; w.r.cmd = [0, 0]; return NIL }], cancelMotion: [0, 0, (o, a, w) => { w.r.motion = null; w.r.cmd = [0, 0]; return NIL }],
    tank: [2, 3, (o, a, w) => { w.send('left', cl(num(a[0]) | 0)); w.send('right', cl(num(a[1]) | 0)); return NIL }],
    arcade: [2, 4, (o, a, w) => { let t = Math.max(-127, Math.min(127, num(a[0]) | 0)), u = Math.max(-127, Math.min(127, num(a[1]) | 0)); if (Math.abs(t) + Math.abs(u) > 127) { const ot = t, ou = u; t = Math.trunc(t * (1 - .5 * Math.abs(ou / 127))); u = Math.trunc(u * (1 - .5 * Math.abs(ot / 127))); if (Math.abs(t) + Math.abs(u) === 126) u += Math.sign(u) } w.send('left', t + u); w.send('right', t - u); return NIL }] },
  list: { size: [0, 0, o => INT(o.a.length)], push_back: [1, 1, (o, a, w, l) => { o.a.push(into(o.of, a[0], l)); return NIL }] },
  string: { size: [0, 0, o => INT(o.v.length)], c_str: [0, 0, o => o] }, pose: {}, imu: {}, thing: {} };
const cl = v => Math.max(-127, Math.min(127, v));
const btn = (x, l) => { const k = String(x.v).replace('pros::E_CONTROLLER_DIGITAL_', ''); if (!(k in CTRL)) oops(l, 'For a button, use a name like pros::E_CONTROLLER_DIGITAL_R1.'); return k };
function go(k, ti) { return function* (o, a, w, line) { const p = {}; const n = a.slice(0, ti + 1).map(x => { if (x.t === 'named') oops(line, 'The time number is missing. 1000 means one second.'); return num(x) }); if (n[ti] < 50) w.note('The last number is time. 1000 means one second.'); if (a[ti + 1]) { if (a[ti + 1].t !== 'named') oops(line, 'Extra settings go in curly braces, like {.maxSpeed = 60}'); for (const [q, x] of Object.entries(a[ti + 1].v)) { if (!['forwards', 'maxSpeed', 'minSpeed', 'earlyExitRange'].includes(q)) oops(line, `I don't know the setting .${q}. Try .maxSpeed or .forwards.`); p[q] = q === 'forwards' ? !!x.v : num(x) } } while (w.r.motion) yield { wait: 10 }; w.start(k, n, p); return NIL } }
const ENUM = /^(pros::E_(CONTROLLER|TEXT|MOTOR)_\w+|pros::MotorGearset::(green|red|blue)|pros::MotorBrake::\w+|pros::MotorUnits::\w+|lemlib::Omniwheel::(NEW|OLD)_\d+)$/;
const FREE = { 'pros::delay': [1, 1], 'pros::screen::print': [3, 20], abs: [1, 1], 'std::abs': [1, 1], 'std::to_string': [1, 1], 'pros::millis': [0, 0] };
const MADE = { controller: ['pros::Controller', { k: 'controller' }], leftMotors: ['pros::MotorGroup', { k: 'motors', team: 'left', dir: 1 }], rightMotors: ['pros::MotorGroup', { k: 'motors', team: 'right', dir: 1 }], liftMotors: ['pros::MotorGroup', { k: 'motors', team: 'lift', dir: 1 }], claw: ['pros::Motor', { k: 'motors', team: 'claw', dir: 1 }], chassis: ['lemlib::Chassis', { k: 'chassis' }] };
const closest = (n, all) => { const d = (a, b) => { const m = [...Array(a.length + 1).keys()]; for (let j = 1; j <= b.length; j++) { let p = m[0]; m[0] = j; for (let i = 1; i <= a.length; i++) { const q = m[i]; m[i] = Math.min(m[i] + 1, m[i - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q } } return m[a.length] }; let best = null, bd = 99; for (const x of all) { const k = x.toLowerCase() === n.toLowerCase() ? 0 : d(n, x); if (k < bd) { bd = k; best = x } } return bd <= Math.max(1, Math.floor(n.length / 4)) ? best : null };
const KIND = { 'pros::Controller': 'controller', 'pros::MotorGroup': 'motors', 'pros::Motor': 'motors', 'lemlib::Chassis': 'chassis', 'lemlib::Pose': 'pose', 'std::vector': 'list', 'std::string': 'string', 'pros::Imu': 'imu' };
// Look for mistakes before running, the way a C++ build does.
function check(ast) {
  const names = [new Map(Object.entries(MADE).map(([k, v]) => [k, { ty: v[0] }]))]; const push = () => names.push(new Map()), pop = () => names.pop();
  const find = n => { for (let i = names.length - 1; i >= 0; i--) if (names[i].has(n)) return names[i].get(n) };
  const all = () => [...names.flatMap(m => [...m.keys()]), ...Object.keys(ast.funs), ...Object.keys(FREE)];
  const unknown = (n, line) => { const c = NEAR[n] || closest(n, all()); oops(line, `I don't know "${n}". ` + (c ? `Did you mean ${c}? Big and small letters matter.` : 'Did you make this box first? Check the spelling.')) };
  const count = (n, a, lo, hi, line) => { if (a.length < lo || a.length > hi) oops(line, `${n} needs ${lo === hi ? lo : 'at least ' + lo} thing${lo === 1 && hi === 1 ? '' : 's'} in its brackets, but it has ${a.length}.`) };
  const E = e => { if (!e) return; switch (e.k) {
    case 'id': if (ast.funs[e.n]) oops(e.line, `To use the function, add brackets: ${e.n}();`); if (!['true', 'false', 'nullptr'].includes(e.n) && !ENUM.test(e.n) && !find(e.n)) unknown(e.n, e.line); break;
    case 'set': { E(e.a); E(e.b); const v = e.a.k === 'id' && find(e.a.n); if (v && v.c) oops(e.line, `${e.a.n} is const, so it can never change. Take away const, or don't change it.`); break }
    case 'inc': { E(e.a); const v = e.a.k === 'id' && find(e.a.n); if (v && v.c) oops(e.line, `${e.a.n} is const, so it can never change.`); break }
    case 'call': { const n = e.f.k === 'id' ? e.f.n : ''; if (ast.funs[n]) count(n, e.a, ast.funs[n].ps.length, ast.funs[n].ps.length, e.line); else if (FREE[n]) count(n, e.a, ...FREE[n], e.line); else if (find(n)) oops(e.line, `${n} is a box, not a function. Did you forget a dot, like ${n}.move(...)?`); else unknown(n, e.line); e.a.forEach(E); break }
    case 'method': { E(e.o); e.a.forEach(E); const v = e.o.k === 'id' && find(e.o.n), m = v && OBJ[KIND[v.ty]]; if (v && !m) oops(e.line, `${e.o.n} is a plain ${v.ty} box. It can't do .${e.n}`); if (m) { if (!m[e.n]) { const c = closest(e.n, Object.keys(m)); oops(e.line, `${e.o.n} doesn't know how to "${e.n}". ` + (c ? `Did you mean ${c}?` : 'Check the spelling.')) } count(`${e.o.n}.${e.n}`, e.a, m[e.n][0], m[e.n][1], e.line) } break }
    case 'named': Object.values(e.o).forEach(E); break; case 'list': e.a.forEach(E); break; default: for (const k of ['a', 'b', 'c', 'e', 'o', 'x']) if (e[k] && e[k].k) E(e[k]) } };
  const S = (s, loop) => { if (!s) return; switch (s.k) {
    case 'block': push(); s.b.forEach(x => S(x, loop)); pop(); break;
    case 'decl': for (const d of s.list) { if (d.init) E(d.init); if (d.args) d.args.forEach(E); const m = names[names.length - 1]; if (m.has(d.n) && !(names.length === 1 && MADE[d.n] && !m.get(d.n).mine)) oops(d.line, `There is already a box named ${d.n}. To change it, leave out ${s.ty.s}: ${d.n} = ...`); if (s.ty.c && !d.init && !d.args) oops(d.line, 'A const box needs its value right away.'); m.set(d.n, { ty: s.ty.s, c: s.ty.c, mine: true }) } break;
    case 'if': E(s.c); if (s.c.k === 'set') oops(s.line, 'One = puts a value in a box. To ask "is it the same?", use two: =='); push(); S(s.a, loop); pop(); push(); S(s.b, loop); pop(); break;
    case 'while': E(s.c); if (s.c.k === 'set') oops(s.line, 'One = puts a value in a box. To ask "is it the same?", use two: =='); push(); S(s.b, true); pop(); break;
    case 'for': push(); S(s.a); E(s.c); E(s.s); push(); S(s.b, true); pop(); pop(); break; case 'each': E(s.l); push(); names[names.length - 1].set(s.n, { ty: s.ty.s, c: s.ty.c }); S(s.b, true); pop(); break;
    case 'break': case 'continue': if (!loop) oops(s.line, `${s.k} only works inside a loop.`); break; case 'return': E(s.e); break; case 'expr': E(s.e); if (s.e.k === 'bin' && s.e.o === '==') oops(s.line, 'Two == only asks a question. To put a value in the box, use one ='); } };
  ast.top.forEach(s => S(s));
  for (const f of Object.values(ast.funs)) { push(); f.ps.forEach(p => names[names.length - 1].set(p.n, { ty: p.ty.s, c: p.ty.c })); S(f.b); pop() }
}
// ---------- running, one line at a time ----------
class Program {
  constructor(src) { this.ast = parse(src); check(this.ast); this.w = new World(); this.scopes = [new Map(Object.entries(MADE).map(([k, v]) => [k, { ty: v[0], v: V('obj', { ...v[1] }), made: true }]))]; this.frames = [this.scopes]; this.line = 0; this.done = false; this.steps = 0; this.idle = 0; this.last = {}; this.seen = new Set(); this.it = this.main() }
  *main() { const { top, funs } = this.ast; for (const s of top) yield* this.S(s); if (funs.initialize) yield* this.run(funs.initialize, []); if (funs.opcontrol) yield* this.run(funs.opcontrol, []); else if (funs.autonomous) yield* this.run(funs.autonomous, []) }
  // Goes on until the next line. Returns what happened: {line}, {wait} or {done}.
  next() { if (this.done) return { done: true }; const r = this.it.next(); if (r.done) { this.done = true; this.line = 0; return { done: true } } if (r.value.line) { this.line = r.value.line; this.seen.add(this.line); this.steps++; if (++this.idle > 5000) oops(this.line, 'This loop never rests, so the Brain gets stuck. Add pros::delay(20); inside the loop.') } else this.idle = 0; return r.value }
  find(n) { for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(n)) return this.scopes[i].get(n) }
  boxes() { const o = []; this.scopes.forEach(m => m.forEach((b, n) => { if (!b.made && b.v && ['int', 'double', 'float', 'bool', 'string', 'list'].includes(b.v.t === 'obj' ? b.v.v.k : b.v.t)) o.push([n, b.ty, show(b.v), b.c]) })); return o }
  put(n, ty, v, c) { this.scopes[this.scopes.length - 1].set(n, { ty, v, c }); this.last[n] = v.t === 'obj' ? v : v.v }
  *run(f, a) { const keep = this.scopes; this.scopes = [keep[0], new Map()]; f.ps.forEach((p, i) => this.put(p.n, p.ty.s, into(p.ty.s, a[i], f.line), p.ty.c)); yield { line: f.line }; const r = yield* this.S(f.b); this.scopes = keep; if (r && r.r) return f.ty.s === 'void' ? NIL : into(f.ty.s, r.r, f.line); if (f.ty.s !== 'void') oops(f.line, `${f.n} promises to give back a ${f.ty.s}, but it has no return.`); return NIL }
  *S(s) {
    if (s.k === 'block') { this.scopes.push(new Map()); for (const x of s.b) { const r = yield* this.S(x); if (r) { this.scopes.pop(); return r } } this.scopes.pop(); return }
    if (s.k === 'none') return; yield { line: s.line };
    switch (s.k) {
      case 'decl': for (const d of s.list) { let v; const ty = s.ty.s; if (d.args) { const a = []; for (const x of d.args) a.push(yield* this.E(x)); v = this.make(ty, a, d.line) } else if (d.init) { v = yield* this.E(d.init); if (v.t === 'items') v = ty === 'std::vector' ? V('obj', { k: 'list', of: s.ty.of, a: v.v.map(x => into(s.ty.of, x, d.line)) }) : KIND[ty] === 'motors' ? this.make(ty, [v], d.line) : v.v.length === 1 ? v.v[0] : oops(d.line, 'Only a list can hold many values.'); v = into(ty, v, d.line) } else v = ty === 'std::string' ? STR('') : ty === 'bool' ? BOOL(0) : ty === 'std::vector' ? V('obj', { k: 'list', of: s.ty.of, a: [] }) : into(ty, INT(0), d.line); this.put(d.n, ty, v, s.ty.c) } return;
      case 'expr': yield* this.E(s.e); return;
      case 'if': if (num(yield* this.E(s.c))) return yield* this.S(s.a); if (s.b) return yield* this.S(s.b); return;
      case 'while': for (;;) { if (!num(yield* this.E(s.c))) return; const r = yield* this.S(s.b); if (r && r.break) return; if (r && r.r) return r; yield { line: s.line } }
      case 'for': { this.scopes.push(new Map()); if (s.a) yield* this.S(s.a); for (;;) { if (s.c && !num(yield* this.E(s.c))) break; const r = yield* this.S(s.b); if (r && r.break) break; if (r && r.r) { this.scopes.pop(); return r } yield { line: s.line }; if (s.s) yield* this.E(s.s) } this.scopes.pop(); return }
      case 'each': { const l = yield* this.E(s.l); if (l.t !== 'obj' || l.v.k !== 'list') oops(s.line, 'After the : I expected a list.'); for (const x of [...l.v.a]) { this.scopes.push(new Map()); this.put(s.n, s.ty.s, into(s.ty.s, x, s.line)); const r = yield* this.S(s.b); this.scopes.pop(); if (r && r.break) return; if (r && r.r) return r; yield { line: s.line } } return }
      case 'return': return { r: s.e ? yield* this.E(s.e) : NIL };
      case 'break': return { break: 1 }; case 'continue': return { continue: 1 };
    }
  }
  make(ty, a, line) {
    if (ty === 'pros::MotorGroup') { if (!a[0] || a[0].t !== 'items') oops(line, 'Put the ports in curly braces, like ({-9, 10})'); return V('obj', motors(a[0].v.map(num), line)) }
    if (ty === 'pros::Motor') { if (!a[0]) oops(line, 'Put the port number in the brackets.'); return V('obj', motors([num(a[0])], line)) }
    if (ty === 'pros::Controller') return V('obj', { k: 'controller' }); if (ty === 'pros::Imu') return V('obj', { k: 'imu' });
    if (ty === 'lemlib::Drivetrain') { if (a.length < 6) oops(line, `Drivetrain needs 6 things: left team, right team, track width, wheel, speed and drift. I see ${a.length}.`); if (num(a[2]) <= 0) oops(line, 'The track width must be more than 0 inches.'); return V('obj', { k: 'thing' }) }
    if (ty === 'lemlib::ControllerSettings') { if (a.length < 9) oops(line, `These settings need 9 numbers. I see ${a.length}.`); return V('obj', { k: 'settings', p: num(a[0]), d: num(a[2]) }) }
    if (ty === 'lemlib::OdomSensors') { if (a.length !== 5) oops(line, `This needs 5 things. Use nullptr for "I don't have one". I see ${a.length}.`); return V('obj', { k: 'thing' }) }
    if (ty === 'lemlib::Chassis') { if (a.length < 4) oops(line, `Chassis needs 4 things: drivetrain, straight settings, turn settings and sensors. I see ${a.length}.`); const [, l, g] = a; if (l.v.k !== 'settings' || g.v.k !== 'settings') oops(line, 'The second and third things must be the two settings.'); this.w.lat = [l.v.p, l.v.d]; this.w.ang = [g.v.p, g.v.d]; return V('obj', { k: 'chassis' }) }
    return a.length ? a[0] : INT(0);
  }
  *E(e) {
    const line = e.line;
    switch (e.k) {
      case 'num': return e.real ? DBL(e.v) : INT(e.v); case 'str': return STR(e.v); case 'group': return yield* this.E(e.e);
      case 'id': if (e.n === 'true' || e.n === 'false') return BOOL(e.n === 'true'); if (e.n === 'nullptr') return V('null'); if (ENUM.test(e.n)) return V('enum', e.n); return this.find(e.n).v;
      case 'list': { const a = []; for (const x of e.a) a.push(yield* this.E(x)); return V('items', a) } case 'named': { const o = {}; for (const k in e.o) o[k] = yield* this.E(e.o[k]); return V('named', o) }
      case 'cast': return into(e.ty, yield* this.E(e.a), line); case 'tern': return num(yield* this.E(e.c)) ? yield* this.E(e.a) : yield* this.E(e.b);
      case 'un': { if (e.o === '&') return yield* this.E(e.a); const a = yield* this.E(e.a); if (e.o === '!') return BOOL(!num(a)); if (typeof num(a) !== 'number') oops(line, 'Only numbers can have a minus sign.'); return e.o === '-' ? V(a.t === 'bool' ? 'int' : a.t, -num(a)) : a }
      case 'inc': { const b = this.find(e.a.n), old = b.v; b.v = into(b.ty, V(old.t, num(old) + (e.o === '++' ? 1 : -1)), line); this.last[e.a.n] = b.v.v; return e.pre ? b.v : old }
      case 'set': { let v = yield* this.E(e.b); if (e.a.k === 'index') { const o = yield* this.E(e.a.o), x = num(yield* this.E(e.a.x)); this.at(o, x, line); o.v.a[x] = into(o.v.of, e.o === '=' ? v : this.math(e.o[0], o.v.a[x], v, line), line); return o.v.a[x] } const b = this.find(e.a.n); if (e.o !== '=') v = this.math(e.o[0], b.v, v, line); b.v = into(b.ty, v, line); this.last[e.a.n] = b.v.t === 'obj' ? b.v : b.v.v; return b.v }
      case 'bin': { const a = yield* this.E(e.a); if (e.o === '&&') return num(a) ? BOOL(num(yield* this.E(e.b))) : BOOL(0); if (e.o === '||') return num(a) ? BOOL(1) : BOOL(num(yield* this.E(e.b))); return this.math(e.o, a, yield* this.E(e.b), line) }
      case 'index': { const o = yield* this.E(e.o), x = num(yield* this.E(e.x)); return this.at(o, x, line) }
      case 'part': { const o = yield* this.E(e.o); if (o.t !== 'obj' || !(e.n in o.v) || o.v.k !== 'pose') oops(line, `There is no .${e.n} here. A spot has .x, .y and .theta`); return o.v[e.n] }
      case 'call': { const a = []; for (const x of e.a) a.push(yield* this.E(x)); const n = e.f.n; if (this.ast.funs[n]) { if (this.scopes.length > 60) oops(line, 'This function keeps calling itself.'); const back = this.line, r = yield* this.run(this.ast.funs[n], a); this.line = back; return r }
        if (n === 'pros::delay') { const t = num(a[0]); if (t < 0) oops(line, 'Time can\'t be less than 0.'); yield { wait: Math.max(1, t) }; return NIL } if (n === 'pros::millis') return INT(this.w.ms); if (n === 'std::to_string') return STR(a[0].t === 'int' ? String(a[0].v) : num(a[0]).toFixed(6)); if (n.endsWith('abs')) return V(a[0].t, Math.abs(num(a[0])));
        if (a[0].t !== 'enum' || a[2].t !== 'string') oops(line, 'print needs a size, a row number, and then words in " quotes.'); const row = num(a[1]); if (row < 0 || row > 11) oops(line, 'The screen has rows 0 to 11.'); this.w.screen[row] = print(a[2].v, a.slice(3), line); return INT(1) }
      case 'method': { const o = yield* this.E(e.o), a = []; for (const x of e.a) a.push(yield* this.E(x)); const k = o.t === 'string' ? 'string' : o.t === 'obj' ? o.v.k : '', m = OBJ[k] && OBJ[k][e.n]; if (!m) oops(line, `This can't do .${e.n}`); let r = m[2](o.t === 'string' ? o : o.v, a, this.w, line); if (r && r.next) r = yield* r; return r }
    }
  }
  at(o, x, line) { if (o.t !== 'obj' || o.v.k !== 'list') oops(line, 'Only a list has numbered spots.'); if (x < 0 || x >= o.v.a.length) oops(line, `The list has ${o.v.a.length} things, numbered 0 to ${o.v.a.length - 1}. There is no number ${x}.`); return o.v.a[x] }
  math(o, a, b, line) {
    if (a.t === 'string' && b.t === 'string') { if (o === '+') return STR(a.v + b.v); if (o === '==') return BOOL(a.v === b.v); if (o === '!=') return BOOL(a.v !== b.v) }
    const x = num(a), y = num(b); if (typeof x !== 'number' || typeof y !== 'number') oops(line, a.t === 'string' || b.t === 'string' ? 'You can\'t mix words and numbers here.' : 'That math doesn\'t work here.');
    const c = { '==': x === y, '!=': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[o]; if (c !== undefined) return BOOL(c);
    const real = ['double', 'float'].includes(a.t) || ['double', 'float'].includes(b.t); if ((o === '/' || o === '%') && y === 0 && !real) oops(line, 'You can\'t divide by 0.');
    if (o === '%') { if (real) oops(line, '% only works with whole numbers.'); return INT(x % y) } const r = o === '+' ? x + y : o === '-' ? x - y : o === '*' ? x * y : x / y;
    return real ? (a.t === 'double' || b.t === 'double' ? DBL(r) : V('float', Math.fround(r))) : INT(Math.trunc(r));
  }
}
const show = v => v.t === 'string' ? `"${v.v}"` : v.t === 'bool' ? String(v.v) : v.t === 'obj' ? '{' + v.v.a.map(show).join(', ') + '}' : v.t === 'int' ? String(v.v) : String(+v.v.toFixed(3)) + (Number.isInteger(+v.v.toFixed(3)) ? '.0' : '');
// Run to the end without a screen: used by the tests and by nothing else.
function quick(src, { max = 20000, pad, hold } = {}) { const p = new Program(src); if (pad) Object.assign(p.w.pad, pad); (hold || []).forEach(b => p.w.press(b)); while (p.w.ms < max) { const r = p.next(); if (r.done) break; if (r.wait) for (let t = 0; t < r.wait; t += 10) { p.w.tick(); if (p.w.ms >= max) break } } let k = 0; if (p.done) while (!p.w.stopped && k++ < 1000) p.w.tick(); return p }
G.CPP = { Program, Oops, parse, words, quick };
if (typeof module !== 'undefined') module.exports = G.CPP;
})(typeof window === 'undefined' ? globalThis : window);
