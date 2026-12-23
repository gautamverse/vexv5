// Practice field: runs LemLib-style lines on a pretend Override field. Same movement math as LemLib 0.5.6 moveToPoint and turnToHeading.
// Map, sizes and points: V5RC Override Game Manual v2.2. x = right, y = up, middle = 0, 0. Inches. Angle 0 looks up, 90 looks right.
(function (G) {
const rad = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => a - 360 * Math.round(a / 360);
const quad = (x, y) => Math.abs(x) + Math.abs(y) < 24 ? 'M' : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'W' : 'E') : y < 0 ? 'S' : 'N';
const COLOR = { W: 'red', S: 'red', N: 'blue', E: 'blue' }, HALF = 7.5, REACH = 10, UP = 0.05;   // robot is 15 x 15, claw is 10 in front of its middle, 100 degrees of lift = 5 inches
const goals = () => [[0, 0, 8.7, 'black'], [-48, -24, 3.25, 'red'], [-24, -48, 3.25, 'red'], [24, 48, 3.25, 'blue'], [48, 24, 3.25, 'blue'], [-48, 24, 5.8, 'black'], [-24, 48, 5.8, 'black'], [48, -24, 5.8, 'black'], [24, -48, 5.8, 'black']].map(g => ({ x: g[0], y: g[1], h: g[2], c: g[3], stack: [] }));
const toggles = () => ({ W: { x: -72, y: 0, look: 270, c: 'yellow' }, E: { x: 72, y: 0, look: 90, c: 'yellow' }, N: { x: 0, y: 72, look: 0, c: 'yellow' }, S: { x: 0, y: -72, look: 180, c: 'yellow' } });
function things() {
  const o = [], pin = (x, y, up) => { o.push({ t: 'cup', x, y, under: 1 }); o.push({ t: 'pin', x, y, up }) };
  for (const s of [-1, 1]) for (const k of [-1, 1]) { pin(24 * s, 69 * k, 'yellow'); pin(69 * k, 24 * s, 'yellow'); for (const d of [-8, 8]) { o.push({ t: 'cup', x: 24 * s + d, y: 69 * k }); o.push({ t: 'cup', x: 69 * k, y: 24 * s + d }) } }
  for (const v of [-48, -24, 24, 48]) pin(v, v, 'yellow');
  pin(-24, 0, 'red'); pin(0, -24, 'red'); pin(24, 0, 'blue'); pin(0, 24, 'blue');
  return o;
}
// ---------- reading the code ----------
const NUM = '\\s*(-?\\d+(?:\\.\\d+)?)\\s*', OPT = '(?:,\\s*\\{([^}]*)\\}\\s*)?';
const RULES = [
  ['setPose', 'chassis.setPose', 3, 'x, y, angle'], ['moveToPoint', 'chassis.moveToPoint', 3, 'x, y, most time'], ['turnToHeading', 'chassis.turnToHeading', 2, 'angle, most time'],
  ['turnToPoint', 'chassis.turnToPoint', 3, 'x, y, most time'], ['waitUntilDone', 'chassis.waitUntilDone', 0, ''], ['delay', 'pros::delay', 1, 'time'],
  ['liftTo', 'liftTo', 1, 'height'], ['clawClose', 'clawClose', 0, ''], ['clawOpen', 'clawOpen', 0, ''], ['flipToggle', 'flipToggle', 0, '']];
const LATER = /^chassis\.(moveToPose|swingTo\w+|follow|waitUntil|cancel\w+|resetLocalPosition|tank|arcade|curvature)\b/;
function read(src) {
  const out = [];
  src.split('\n').forEach((raw, i) => {
    const s = raw.replace(/\/\/.*$/, '').trim(), n = i + 1; if (!s) return;
    const fail = m => { throw { line: n, msg: m } };
    if (LATER.test(s) && !/^chassis\.waitUntilDone/.test(s)) fail('That is a real LemLib command, but this practice field can\'t show it. Use moveToPoint and turnToHeading here.');
    const name = s.split('(')[0].trim(), r = RULES.find(x => x[1] === name);
    if (!r) { const near = RULES.find(x => x[1].toLowerCase() === name.toLowerCase() || x[0].toLowerCase() === name.toLowerCase()); fail(near ? `Almost! Write it exactly like this: ${near[1]}` : `I don't know "${name}". Look at the buttons above the box for the names I know.`) }
    if (!s.includes('(') || !s.includes(')')) fail('The numbers go inside round brackets ( ).');
    if (!s.endsWith(';')) fail('Put a semicolon ; at the end of the line.');
    const m = s.match(new RegExp('^[\\w:.]+\\(' + Array(r[2]).fill(NUM).join(',') + OPT + '\\s*\\);$'));
    if (!m) fail(r[2] ? `This one needs ${r[2]} number${r[2] > 1 ? 's' : ''} with commas between: ${r[3]}.` : 'Nothing goes inside the brackets of this one.');
    const a = m.slice(1, 1 + r[2]).map(Number), p = { forwards: true, maxSpeed: 127 };
    if (m[1 + r[2]] !== undefined) for (const q of m[1 + r[2]].split(',').map(x => x.trim()).filter(Boolean)) {
      const k = q.match(/^\.(forwards|maxSpeed)\s*=\s*(true|false|\d+)$/); if (!k || !/^(moveToPoint|turnTo)/.test(r[0])) fail('Inside { } this field knows .forwards = false and .maxSpeed = 60.');
      p[k[1]] = k[2] === 'true' ? true : k[2] === 'false' ? false : cl(+k[2], 1, 127);
    }
    const time = { moveToPoint: a[2], turnToHeading: a[1], turnToPoint: a[2], delay: a[0] }[r[0]];
    if (time !== undefined && time < 50) fail('The last number is time. 1000 means one second.');
    out.push({ k: r[0], a, p, n });
  });
  return out;
}
// ---------- the run ----------
class PID { constructor(p, d) { this.p = p; this.d = d; this.prev = 0 } go(e) { const o = this.p * e + this.d * (e - this.prev); this.prev = e; return o } }
class Exit { constructor(r, t) { this.r = r; this.t = t; this.s = -1; this.done = false } go(e, now) { if (Math.abs(e) > this.r) this.s = -1; else if (this.s < 0) this.s = now; else if (now >= this.s + this.t) this.done = true } }
class Run {
  constructor(cmds, wobble = 0, rnd = Math.random) {
    this.cmds = cmds; this.pc = 0; this.ms = 0; this.goals = goals(); this.toggles = toggles(); this.things = things(); this.held = { t: 'pin', up: 'yellow' };
    this.x = -60; this.y = -5; this.a = 90; this.bx = this.x; this.by = this.y; this.ba = this.a;   // real place, and where the robot believes it is
    this.cmd = [0, 0]; this.rpm = [0, 0]; this.lift = 0; this.open = 0; this.motion = null; this.wait = null; this.log = []; this.over = false; this.trail = [];
    const w = () => (rnd() - .5) * 2 * wobble; this.slip = [1 - Math.abs(w()) * .03, 1 - Math.abs(w()) * .03]; this.miss = [w(), w(), w() * 2]; this.said = new Set();
  }
  say(m, bad) { this.log.push({ m, bad, t: this.ms }) }
  once(k, m) { if (!this.said.has(k)) { this.said.add(k); this.say(m, true) } }
  claw() { return [this.x + Math.sin(this.a * rad) * REACH, this.y + Math.cos(this.a * rad) * REACH] }
  inside(px, py, r = 0) { const dx = px - this.x, dy = py - this.y, s = Math.sin(this.a * rad), c = Math.cos(this.a * rad); return [dx * c - dy * s, dx * s + dy * c].every(v => Math.abs(v) < HALF + r) }
  parked() { const s = Math.sin(this.a * rad), c = Math.cos(this.a * rad); for (let i = -HALF; i <= HALF; i += .5) for (let j = -HALF; j <= HALF; j += .5) if (Math.abs(this.x + i * c + j * s) + Math.abs(this.y - i * s + j * c) < 23) return true; return false }
  score() {
    const park = this.parked(), o = { park: park ? 8 : 0, yellow: 0, color: 0, idle: 0 };
    for (const g of this.goals) { const q = quad(g.x, g.y); for (const p of g.stack) if (p.t === 'pin') { if (p.up === 'yellow') { if (q === 'M' ? park : this.toggles[q].c === COLOR[q]) o.yellow += 10; else o.idle++ } else if (q === 'M' || COLOR[q] === p.up) o.color += 5; else o.idle++ } }
    o.total = o.park + o.yellow + o.color; return o;
  }
  begin(c) {
    const m = this.motion = { c, end: this.ms + (c.k === 'turnToHeading' ? c.a[1] : c.a[2]), lat: new PID(10, 3), ang: new PID(2, 10), e: c.k === 'moveToPoint' ? [new Exit(1, 100), new Exit(3, 500)] : [new Exit(1, 100), new Exit(3, 500)], close: false, max: c.p.maxSpeed, pl: 0 };
    return m;
  }
  move() {
    const m = this.motion; if (!m) return; const c = m.c; let L, R, stop = this.ms >= m.end;
    if (stop) this.say(`Line ${c.n}: time ran out before the robot got there.`, true);
    if (c.k === 'moveToPoint') {
      const dx = c.a[0] - this.bx, dy = c.a[1] - this.by, d = Math.hypot(dx, dy), to = Math.atan2(dx, dy) / rad;
      if (d < 7.5 && !m.close) { m.close = true; m.max = Math.max(Math.abs(m.pl), 60) }
      const le = d * Math.cos(wrap(to - this.ba) * rad), ae = wrap(to - this.ba - (c.p.forwards ? 0 : 180));
      m.e.forEach(x => x.go(le, this.ms)); if (m.close && m.e.some(x => x.done)) stop = true;
      let lo = m.lat.go(le), ao = m.ang.go(ae); if (m.close) ao = 0;
      ao = cl(ao, -m.max, m.max); lo = cl(lo, -m.max, m.max);
      if (!m.close) { lo = cl(lo, m.pl - 20, m.pl + 20); lo = c.p.forwards ? Math.max(lo, 0) : Math.min(lo, 0) }
      m.pl = lo; L = lo + ao; R = lo - ao; const k = Math.max(Math.abs(L), Math.abs(R)) / m.max; if (k > 1) { L /= k; R /= k }
    } else {
      const t = c.k === 'turnToHeading' ? c.a[0] : Math.atan2(c.a[0] - this.bx, c.a[1] - this.by) / rad, e = wrap(t - this.ba);
      m.e.forEach(x => x.go(e, this.ms)); if (m.e.some(x => x.done)) stop = true;
      const o = cl(m.ang.go(e), -m.max, m.max); L = o; R = -o;
    }
    if (stop) { this.cmd = [0, 0]; this.motion = null } else this.cmd = [L, R];
  }
  drive() {
    const v = [0, 1].map(i => { const w = Math.abs(this.cmd[i]) < 6 ? 0 : Math.trunc(this.cmd[i]) / 127 * 200; this.rpm[i] += (w - this.rpm[i]) * .08; return this.rpm[i] / 60 * Math.PI * 4 * .01 });
    this.ba += (v[0] - v[1]) / 12 / rad; let d = (v[0] + v[1]) / 2; this.bx += Math.sin(this.ba * rad) * d; this.by += Math.cos(this.ba * rad) * d;
    const q = [v[0] * this.slip[0], v[1] * this.slip[1]], ox = this.x, oy = this.y, oa = this.a;
    this.a += (q[0] - q[1]) / 12 / rad; d = (q[0] + q[1]) / 2; this.x += Math.sin(this.a * rad) * d; this.y += Math.cos(this.a * rad) * d;
    const ext = HALF * (Math.abs(Math.sin(this.a * rad)) + Math.abs(Math.cos(this.a * rad))), hit = this.goals.some(g => this.inside(g.x, g.y, 1.5)), wall = Math.max(Math.abs(this.x), Math.abs(this.y)) + ext > 72.3;
    if (hit) { this.x = ox; this.y = oy; this.a = oa; this.once('goal' + this.pc, 'Bump! The robot is pushing on a goal. Stop about 10 inches away from its middle.') }
    else if (wall) { this.x = cl(this.x, -72.3 + ext, 72.3 - ext); this.y = cl(this.y, -72.3 + ext, 72.3 - ext); if (Math.abs(d) > .02) this.once('wall' + this.pc, 'Bump! That is the wall.') }
    if (Math.abs(d) > .005 || Math.abs(q[0] - q[1]) > .01) for (const o of this.things) if (this.inside(o.x, o.y, 1.2)) { o.x += this.x - ox + Math.sin(this.a * rad) * d; o.y += this.y - oy + Math.cos(this.a * rad) * d; this.once('push' + this.pc, `The robot is pushing a ${o.t}. That is allowed, but it can get in your way.`) }
  }
  act(c) {   // returns true when this line is finished
    const w = this.wait || (this.wait = { t: this.ms });
    switch (c.k) {
      case 'setPose': if (!this.placed) { this.placed = true; [this.bx, this.by, this.ba] = c.a; this.x = c.a[0] + this.miss[0]; this.y = c.a[1] + this.miss[1]; this.a = c.a[2] + this.miss[2];
          if (quad(c.a[0], c.a[1]) !== 'W' || Math.abs(c.a[0]) > 65) this.say('In a skills run you must start on the left side, next to the red team, with the whole robot on the field.', true); } else [this.bx, this.by, this.ba] = c.a; return true;
      case 'moveToPoint': case 'turnToHeading': case 'turnToPoint': if (this.motion) return false; this.begin(c); return true;
      case 'waitUntilDone': return !this.motion;
      case 'delay': return this.ms - w.t >= c.a[0];
      case 'liftTo': { const t = cl(c.a[0], 0, 800), d = t - this.lift; if (c.a[0] > 800 && !w.s) { w.s = 1; this.say('The lift stops at 800 here.', true) } if (Math.abs(d) < 15) return true; this.lift += Math.sign(d) * 3; return false }
      case 'clawClose': if (this.ms - w.t < 400) { this.open = Math.max(0, this.open - .03); return false } this.open = 0; this.grab(); return true;
      case 'clawOpen': if (this.ms - w.t < 400) { this.open = Math.min(1, this.open + .03); return false } this.open = 1; this.drop(); return true;
      case 'flipToggle': { if (this.ms - w.t < 700) return false; const q = Object.keys(this.toggles).find(k => { const g = this.toggles[k]; return Math.hypot(this.x - g.x, this.y - g.y) < 18 && Math.abs(wrap(this.a - g.look)) < 25 }); if (q) { this.toggles[q].c = COLOR[q]; this.say(`Toggle is ${COLOR[q]} now. Yellow pins in this part of the field count.`) } else this.say('No toggle here. Drive up to the middle of a wall and look at it.', true); return true }
    }
  }
  grab() {
    if (this.held) return; const [x, y] = this.claw(); if (this.lift > 60) return this.say('The claw closed up in the air. Use liftTo(0) first.', true);
    const near = this.things.filter(o => Math.hypot(o.x - x, o.y - y) < 3).sort((a, b) => (a.t === 'cup') - (b.t === 'cup'))[0];
    if (!near) return this.say('The claw closed on nothing. The claw is 10 inches in front of the middle of the robot.', true);
    this.things.splice(this.things.indexOf(near), 1); this.held = near; this.say(`Got a ${near.t}.`);
  }
  drop() {
    if (!this.held) return; const [x, y] = this.claw(), h = this.held, g = this.goals.find(g => Math.hypot(g.x - x, g.y - y) < 3), top = g && g.stack[g.stack.length - 1];
    this.held = null;
    if (!g) { this.things.push({ ...h, x, y }); return this.say(`Dropped the ${h.t} on the floor. The claw was not over a goal.`, true) }
    const need = Math.ceil((g.h + 3.25 * g.stack.length) / UP / 10) * 10;
    if (this.lift + 15 < need) { this.things.push({ ...h, x: x - 4, y: y - 4 }); return this.say(`Too low! It hit the side. This spot needs about liftTo(${need}).`, true) }
    if (h.t === 'pin' ? top && top.t === 'pin' : !top || top.t === 'cup') { this.things.push({ ...h, x: x - 4, y: y - 4 }); return this.say(h.t === 'pin' ? 'There is already a pin on top. A cup has to go between two pins.' : 'A cup goes on top of a pin, so the goal needs a pin first.', true) }
    g.stack.push(h); this.say(`Placed a ${h.t}!`);
  }
  step() {   // one hundredth of a second
    if (this.over) return; this.ms += 10;
    for (let i = 0; i < 20 && this.pc < this.cmds.length; i++) { if (!this.act(this.cmds[this.pc])) break; this.pc++; this.wait = null }
    this.move(); this.drive(); if (this.ms % 100 === 0) this.trail.push([this.x, this.y]);
    if (this.ms >= 60000) { this.over = true; this.say('60 seconds. Time is up!') } else if (this.pc >= this.cmds.length && !this.motion && Math.abs(this.rpm[0]) + Math.abs(this.rpm[1]) < 1) this.over = true;
  }
}
G.FIELD = { read, Run, goals, things, toggles, quad, REACH, HALF, RULES };
if (typeof module !== 'undefined') module.exports = G.FIELD;
})(typeof window === 'undefined' ? globalThis : window);
