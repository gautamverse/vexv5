{
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lab-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('lab-' + k, JSON.stringify(v)) } catch {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- robot state ---------- */
// real = port the cable is in, need = sign that makes this motor push forward, code = number written in the program
const fresh = () => [
  { n: 'Left front', s: 'L', real: 9, need: -1, code: -9, cable: true },
  { n: 'Left back', s: 'L', real: 10, need: 1, code: 10, cable: true },
  { n: 'Right front', s: 'R', real: 18, need: 1, code: 18, cable: true },
  { n: 'Right back', s: 'R', real: 19, need: -1, code: -19, cable: true }];
let M = fresh(), loose = { L: false, R: false }, mode = 'tank', stage = 1, sel = -1, broken = false, power = 127, roll1 = 0, turned = [0, 0, 0, 0];
const st = { L: { x: 0, y: 0 }, R: { x: 0, y: 0 } };
const bot = { x: 48, y: 48, a: 0, vl: 0, vr: 0 };
const ports = () => ({ L: M.filter(m => m.s === 'L').map(m => m.code), R: M.filter(m => m.s === 'R').map(m => m.code) });

// Same math LemLib 0.5.6 uses for arcade, so the numbers match the real robot.
function mix(fwd, turn) {
  if (stage === 2 && Math.abs(fwd) + Math.abs(turn) > 127) {
    const f = fwd, t = turn;
    fwd = Math.trunc(fwd * (1 - .5 * Math.abs(t / 127))); turn = Math.trunc(turn * (1 - .5 * Math.abs(f / 127)));
    // LemLib's sgn(0) is 1, so a turn that shrank to 0 still gets +1
    if (Math.abs(turn) + Math.abs(fwd) === 126) turn += turn < 0 ? -1 : 1;
  }
  return [clamp(fwd + turn, -127, 127), clamp(fwd - turn, -127, 127)];
}
const scale = v => Math.trunc(v * power / 127);
const command = () => mode === 'tank' ? [scale(st.L.y), scale(st.R.y)] : mix(scale(st.L.y), scale(st.R.x));
// what one motor does to its wheels: + forward, - backward, 0 nothing
function push(m, cl, cr) {
  if (!m.cable) return 0;
  let p = 0;
  for (const o of M) if (Math.abs(o.code) === m.real) p = (o.s === 'L' ? cl : cr) * Math.sign(o.code) * m.need;
  return p;
}
function side(s, cl, cr) {
  const f = M.filter(m => m.s === s).map(m => push(m, cl, cr));
  const fight = f[0] * f[1] < 0;
  let v = fight ? 0 : f[0] && f[1] ? (f[0] + f[1]) / 2 : (f[0] + f[1]) * .8;
  if (loose[s]) v = 0;
  return { v, fight, f };
}

/* ---------- field drawing ---------- */
const field = $('field');
{
  let g = '';
  for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) g += `<rect x="${x * 24}" y="${y * 24}" width="24" height="24" fill="var(${(x + y) % 2 ? '--tile' : '--tile2'})"/>`;
  g += '<path d="M48 0V66" stroke="#fff" stroke-width=".7" opacity=".8"/><path id="path" fill="none" stroke="#ffd23f" stroke-width=".8" stroke-linejoin="round"/>';
  const wheel = (s, x, y) => `<g><rect x="${x}" y="${y}" width="2.6" height="5" rx=".7" fill="#15171c"/><g id="w${s}${y > 0 ? 1 : 0}"></g></g>`;
  g += `<g id="bot"><rect x="-6.6" y="-6.9" width="15" height="15" rx="1" fill="#000" opacity=".22"/>
  <rect x="-5" y="-7.5" width="1.9" height="15" fill="#e8eaed"/><rect x="3.1" y="-7.5" width="1.9" height="15" fill="#e8eaed"/><rect x="-5" y="-5" width="10" height="1.5" fill="#c7cbd1"/><rect x="-5" y="4.6" width="10" height="1.5" fill="#c7cbd1"/>
  ${wheel('L', -7.8, -6.8)}${wheel('L', -7.8, 1.8)}${wheel('R', 5.2, -6.8)}${wheel('R', 5.2, 1.8)}
  <rect x="-3" y="-5.4" width="2.4" height="2.2" fill="#c8201f"/><rect x="-3" y="4.2" width="2.4" height="2.2" fill="#c8201f"/><rect x=".6" y="-5.4" width="2.4" height="2.2" fill="#1550c4"/><rect x=".6" y="4.2" width="2.4" height="2.2" fill="#1550c4"/>
  <rect x="-2.6" y="-2.4" width="5.2" height="4" rx=".4" fill="#2b2e35"/><rect x="-2" y="-1.9" width="4" height="2.6" fill="#8fe3ff"/>
  <path d="M0 -10.6l2 2.6h-4z" fill="#ffd23f"/><g id="arrows"></g></g>
  <g font-family="Lexend,sans-serif" font-size="3" fill="#fff"><text x="2" y="4.4">Yellow tip = front</text></g>`;
  field.innerHTML = g;
}
const trail = []; let roll = { L: 0, R: 0 };
function draw(a, b) {
  $('bot').setAttribute('transform', `translate(${bot.x} ${bot.y}) rotate(${bot.a * 180 / Math.PI})`);
  for (const s of ['L', 'R']) for (const i of [0, 1]) {
    const x = s === 'L' ? -7.8 : 5.2, y = i ? 1.8 : -6.8; let h = '';
    for (let k = 0; k < 3; k++) { const o = (((k * 1.67 - roll[s]) % 5) + 5) % 5; h += `<rect x="${x}" y="${(y + Math.min(o, 4.5)).toFixed(2)}" width="2.6" height=".5" fill="#9aa0aa"/>` }
    $('w' + s + i).innerHTML = h;
  }
  const arrow = (x, v, c) => Math.abs(v) < 4 ? '' : `<path d="M${x} 0V${(-v / 11).toFixed(2)}" stroke="${c}" stroke-width="1.5"/><path d="M${x - 1.8} ${(-v / 11).toFixed(2)}h3.6l-1.8 ${v > 0 ? -2.6 : 2.6}z" fill="${c}"/>`;
  const x = (x, on) => on ? `<text x="${x}" y="2" font-size="6" font-weight="700" text-anchor="middle" fill="#ffd23f" stroke="#15171c" stroke-width=".9" paint-order="stroke">!</text>` : '';
  $('arrows').innerHTML = arrow(-10.5, a.v, '#ff5a50') + arrow(10.5, b.v, '#69a3ff') + x(-10.5, a.fight) + x(10.5, b.fight);
  $('path').setAttribute('d', trail.length > 1 ? 'M' + trail.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') : '');
}

/* ---------- the real gear chain ---------- */
const GX = [24, 62.4, 100.8, 139.2, 168, 196.8, 235.2], GR = [24, 14.4, 24, 14.4, 14.4, 14.4, 24];
$('gears').innerHTML = GX.map((x, i) => `<g transform="translate(${x + 6} 58)"><g id="g${i}"><circle r="${GR[i] - 1.6}" fill="none" stroke="${i === 1 ? '#1f7a3f' : '#c8201f'}" stroke-width="4" stroke-dasharray="2.1 2.1"/><circle r="${GR[i] - 3}" fill="${i === 1 ? '#1f7a3f' : '#c8201f'}"/><path d="M0 ${-GR[i] + 5}V0" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g></g>`).join('')
  + `<g font-family="Lexend,sans-serif" font-size="8.5" font-weight="600" fill="currentColor" text-anchor="middle"><text x="30" y="97">wheel</text><text x="107" y="97">wheel</text><text x="241" y="97">wheel</text><text x="68.4" y="22">back motor</text><text x="174" y="22">front motor</text></g><g id="gpush"></g>`;
let ga = 0;
function drawGears(r, dt) {
  ga += r.v * dt * 1.4;
  GX.forEach((_, i) => $('g' + i).setAttribute('transform', `rotate(${(r.fight ? Math.random() * 5 - 2.5 : ga * 24 / GR[i]) * (i % 2 ? -1 : 1)})`));
  const arc = (x, d) => !d ? '' : `<path d="M${x - 9 * d} 36A12 12 0 0 ${d > 0 ? 1 : 0} ${x + 9 * d} 36" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M${x + 9 * d} 41l${-4 * d} -6h${7 * d}z" fill="currentColor"/>`;
  const f = Math.sign(r.f[0]), b = Math.sign(r.f[1]);  // + pushes the wheels forward
  $('gpush').innerHTML = arc(174, f) + arc(68.4, -b);
  $('gsay').textContent = r.fight ? 'Stuck! The two motors push the wheels opposite ways.' : r.v ? 'Working. See how the two motors turn opposite ways? That is right for these gears.' : 'Push the right stick to see the gears turn.';
}

/* ---------- joysticks ---------- */
const keysDown = new Set(), letGo = [];
function setStick(k, x, y) {
  const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d }
  const horiz = mode === 'arcade' && k === 'R';
  st[k].x = horiz ? Math.round(x * 127) : 0; st[k].y = horiz ? 0 : Math.round(y * 127);
  $('pad' + k).firstElementChild.style.transform = `translate(calc(-50% + ${st[k].x / 127 * 70}%),calc(-50% + ${-st[k].y / 127 * 70}%))`;
}
for (const k of ['L', 'R']) {
  const p = $('pad' + k); let id = null;
  const mv = e => { const r = p.getBoundingClientRect(); setStick(k, (e.clientX - r.left - r.width / 2) / (r.width * .36), -(e.clientY - r.top - r.height / 2) / (r.height * .36)) };
  p.addEventListener('pointerdown', e => { id = e.pointerId; p.setPointerCapture(id); mv(e) });
  p.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e) });
  const up = e => { if (e.pointerId === id) { id = null; if (!$('stay').checked) setStick(k, 0, 0) } };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(n, up);
  letGo.push(() => { id = null });
}
// Stop everything: sticks, held keys, the hand roll and any leftover speed.
const stop = () => { letGo.forEach(f => f()); keysDown.clear(); roll1 = 0; bot.vl = bot.vr = 0; setStick('L', 0, 0); setStick('R', 0, 0) };
$('center').onclick = stop;
$('stay').onchange = e => { if (!e.target.checked) stop() };
const KEYS = 'wsikjl';
function fromKeys() {
  const h = k => keysDown.has(k) ? 1 : 0;
  setStick('L', 0, h('w') - h('s')); setStick('R', h('l') - h('j'), h('i') - h('k'));
}
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || $('lab').hidden || !KEYS.includes(k) || k.length > 1 || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox') return; keysDown.add(k); fromKeys() });
addEventListener('keyup', e => { if (keysDown.delete(e.key.toLowerCase())) fromKeys() });
addEventListener('blur', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop() });

/* ---------- code panel ---------- */
let lines = [];
function drawCode() {
  lines = program(stage, mode, ports(), power);
  if (!lines[sel] || !lines[sel][0]) sel = lines.findIndex(l => l[2] === 'l');
  $('code').innerHTML = lines.map((l, i) => {
    if (l[0].startsWith('// -')) return `<li class="cm">${esc(l[0])}</li>`;
    if (!l[0]) return '<li aria-hidden="true" style="height:10px"></li>';
    const c = esc(l[0]).replace(/\b(leftMotors|leftY)\b/g, '<b class="l">$1</b>').replace(/\b(rightMotors|rightY)\b/g, '<b class="r">$1</b>');
    return `<li><button data-i="${i}" aria-pressed="${i === sel}">${c}${l[2] && l[2] !== 'p' && !l[0].startsWith('pros::') ? `<span class="v ${l[2] === 'a' || l[2] === 'l' ? 'l' : 'r'}" data-v="${l[2]}">0</span>` : ''}</button></li>`;
  }).join('');
  explain();
}
function explain() { $('explain').innerHTML = `<code>${esc(lines[sel][0].trim())}</code><p style="margin:8px 0 0">${esc(lines[sel][1])}</p>` }
$('code').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = +b.dataset.i; $('code').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); explain() };
function modes() {
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  document.querySelectorAll('[data-stage]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.stage === stage));
  $('padR').classList.toggle('x', mode === 'arcade');
  document.querySelectorAll('[data-pow]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.pow === power));
  $('keys').textContent = mode === 'tank' ? 'Keyboard: W and S for left, I and K for right' : 'Keyboard: W and S to drive, J and L to turn';
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; sel = -1; stop(); modes(); drawCode() });
document.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { stage = +b.dataset.stage; sel = -1; modes(); drawCode() });

document.querySelectorAll('[data-pow]').forEach(b => b.onclick = () => { power = +b.dataset.pow; modes(); drawCode() });
const copy = async (b, t) => { const o = b.dataset.o ??= b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied' } catch { b.textContent = 'Could not copy. Use the sample-code folder' } setTimeout(() => b.textContent = o, 2200) };
$('copydrive').onclick = e => copy(e.target, driveFile(stage, mode));

/* ---------- missions ---------- */
const MISS = ['Drive forward', 'Back up', 'Spin in place', 'Move only one side', 'Fix a broken robot'], done = new Set(store.get('miss', [])), hold = [0, 0, 0, 0];
const HOW = ['Mission 1: push both sticks up.', 'Mission 2: pull both sticks down.', 'Mission 3: push one stick up and the other down.', 'Mission 4: push only one stick.', 'Mission 5: tap Motors, then "Break my robot".'];
const drawMiss = () => { $('missions').innerHTML = MISS.map((m, i) => `<span class="${done.has(i) ? 'done' : ''}">${m}</span>`).join(''); const n = MISS.findIndex((_, i) => !done.has(i)); $('next').textContent = n < 0 ? 'All five missions done!' : HOW[n] };
const win = i => { if (!done.has(i)) { done.add(i); store.set('miss', [...done]); drawMiss(); path() } };

/* ---------- motor cards ---------- */
$('motors').innerHTML = M.map((m, i) => `<div class="m ${m.s === 'L' ? 'l' : 'r'}"><h3>${m.n}</h3><div><i class="led" id="led${i}"></i><span id="ledt${i}"></span></div><div>Cable is in Brain port <b>${m.real}</b></div>
<label>Number in the code<select id="code${i}">${Array.from({ length: 21 }, (_, p) => `<option value="${p + 1}"></option>`).join('')}</select></label><button id="sign${i}"></button><button id="cab${i}"></button></div>`).join('');
{ const mk = (s, n) => { const d = document.createElement('button'); d.id = 'tight' + s; d.textContent = `Tighten ${n} wheel shafts`; d.onclick = () => { if (!broken || loose[s] || !isGood()) $('bmsg').textContent = loose[s] ? `The ${n} wheel shafts were loose. Tight now.` : `The ${n} wheel shafts were already tight.`; loose[s] = false; changed() }; return d }; const row = document.createElement('div'); row.className = 'row'; row.append(mk('L', 'left'), mk('R', 'right')); $('tight').append(...row.children) }
function drawMotors() {
  M.forEach((m, i) => {
    $('led' + i).className = 'led' + (m.cable ? '' : ' off'); $('ledt' + i).textContent = m.cable ? 'Light is on' : 'Light is off';
    for (const o of $('code' + i).options) o.textContent = (m.code < 0 ? '-' : '') + o.value; $('code' + i).value = Math.abs(m.code); $('sign' + i).textContent = m.code < 0 ? 'Remove the minus' : 'Add a minus';
    $('cab' + i).textContent = m.cable ? 'Unplug cable' : 'Plug in cable';
  });
}
function drawChecker() {
  const rows = M.map((m, i) => ({ m, t: turned[i] })).filter(r => r.m.cable).sort((a, b) => a.m.real - b.m.real);
  $('brain').textContent = 'STEP 1: ROLL FORWARD by hand\n\n' + (rows.map(r => `Port ${String(r.m.real).padStart(2)}  ${String(Math.round(r.t)).padStart(5)}   ${r.t > 30 ? 'type ' + r.m.real : r.t < -30 ? 'type -' + r.m.real : 'did not turn'}`).join('\n') || 'No motors found');
  const dup = M.map(m => Math.abs(m.code)), d = dup.find((p, i) => dup.indexOf(p) !== i);
  $('dup').textContent = d ? `Port ${d} is in the code twice. Each motor needs its own port number.` : '';
}
$('roll').onclick = () => { stop(); turned = [0, 0, 0, 0]; roll1 = 1.4; drawChecker() };
function isGood() { return !loose.L && !loose.R && M.every(m => m.cable && m.code === m.real * m.need) }
function changed() {
  roll1 = 0; turned = [0, 0, 0, 0];
  drawMotors(); drawChecker(); drawCode();
  if (broken && isGood()) { broken = false; win(4); $('bmsg').textContent = 'You found it and fixed it. Drive it!' }
}
M.forEach((_, i) => {
  $('code' + i).onchange = e => { M[i].code = Math.sign(M[i].code) * +e.target.value; changed() };
  $('sign' + i).onclick = () => { M[i].code *= -1; changed() };
  $('cab' + i).onclick = () => { M[i].cable = !M[i].cable; changed() };
});
const FAULTS = [
  s => { s[Math.random() * 2 | 0].cable = false },
  s => { s[Math.random() * 2 | 0].code *= -1 },
  s => s.forEach(m => m.code *= -1),
  s => s.forEach((m, i) => m.code = Math.sign(m.code) * (11 + i)),
  s => { loose[s[0].s] = true },
  s => s.forEach(m => m.cable = false)];
let last = -1;
$('mybug').onclick = () => { $('reset').click(); M[2].code = 18; M[3].code = 19; broken = true; changed(); $('bmsg').textContent = 'Now push both sticks up. Only the left side moves! Then use the roll test and fix one sign.' };
$('break').onclick = () => {
  M = fresh(); loose = { L: false, R: false }; let f; do f = Math.random() * FAULTS.length | 0; while (f === last); last = f;
  const bad = Math.random() < .5 ? 'L' : 'R'; FAULTS[f](M.filter(m => m.s === bad)); broken = true;
  $('bmsg').textContent = 'Something is wrong. Drive it. Look at the lights. Roll it by hand. Then fix it.'; changed();
};
$('reset').onclick = () => { M = fresh(); loose = { L: false, R: false }; broken = false; Object.assign(bot, { x: 48, y: 48, a: 0, vl: 0, vr: 0 }); trail.length = 0; stop(); $('bmsg').textContent = 'Good as new.'; changed() };

/* ---------- main loop ---------- */
let prev = 0, said = '';
function talk(a, b, cl, cr) {
  if (roll1 > 0) return 'Someone is rolling the robot forward by hand. The motors are off. The roll test just counts how far each one turns.';
  if (!power && (st.L.y || st.R.x || st.R.y)) return 'POWER is 0, so nothing moves. That is the safe way to start. Tap Slow or Full to let it drive.';
  const w = v => v > 3 ? 'forward' : v < -3 ? 'backward' : 'stopped';
  for (const [s, r, c] of [['left', a, cl], ['right', b, cr]]) {
    if (r.fight) return `The two ${s} motors are fighting! One pushes forward, one pushes backward, so the wheels stay still. Check the minus signs.`;
    if (Math.abs(c) > 10 && Math.abs(r.v) < 3) return `The code is sending ${c} to the ${s} side, but its wheels are not moving. Something is wrong. Tap Motors to find it.`;
    if (Math.abs(c) > 10 && r.v * c < 0) return `The code says ${c > 0 ? 'forward' : 'backward'}, but the ${s} side goes the other way. Flip the sign on both of its motors.`;
    if (Math.abs(c) > 10 && (!r.f[0] || !r.f[1])) return `The ${s} side moves, but only one of its motors is working. It is slow and will get hot. Which one is not helping?`;
  }
  const l = w(a.v), r = w(b.v);
  if (l === 'stopped' && r === 'stopped') return mode === 'tank' ? 'Push both sticks up to go forward. Pull both down to back up.' : 'Push the left stick up to go forward. Move the right stick sideways to turn.';
  if (l === r) return Math.abs(a.v - b.v) < 12 ? `Both sides ${l}. The robot goes straight.` : `Both sides ${l}, but the ${Math.abs(a.v) > Math.abs(b.v) ? 'left' : 'right'} side is faster, so the robot curves.`;
  if (l === 'stopped' || r === 'stopped') return `Only the ${l === 'stopped' ? 'right' : 'left'} side is moving, so the robot swings around the side that is stopped.`;
  return `Left goes ${l}, right goes ${r}. The robot spins in place.`;
}
function tick(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
  const hand = roll1 > 0; if (hand) { roll1 -= dt; M.forEach((m, i) => { if (m.cable && !loose[m.s]) turned[i] += m.need * 420 * dt }); drawChecker() }
  const [cl, cr] = hand ? [0, 0] : command(), a = side('L', cl, cr), b = side('R', cl, cr), k = Math.min(1, dt * 7);
  bot.vl += (a.v / 127 * 26 - bot.vl) * k; bot.vr += (b.v / 127 * 26 - bot.vr) * k;
  if (hand) bot.vl = bot.vr = 11;
  {
    const v = (bot.vl + bot.vr) / 2; bot.a += (bot.vl - bot.vr) / 13 * dt;
    bot.x = clamp(bot.x + Math.sin(bot.a) * v * dt, 10, 86); bot.y = clamp(bot.y - Math.cos(bot.a) * v * dt, 10, 56);
    const p = trail[trail.length - 1]; if (!p || Math.hypot(p[0] - bot.x, p[1] - bot.y) > 1) { trail.push([bot.x, bot.y]); if (trail.length > 160) trail.shift() }
    const l = a.v, r = b.v, on = hand ? [] : [l > 20 && r > 20, l < -20 && r < -20, l * r < -400, (Math.abs(l) > 20) !== (Math.abs(r) > 20) && Math.min(Math.abs(cl), Math.abs(cr)) < 5];
    on.forEach((o, i) => { hold[i] = o ? hold[i] + dt : 0; if (hold[i] > .6) win(i) });
  }
  roll.L = (roll.L + bot.vl * dt) % 5; roll.R = (roll.R + bot.vr * dt) % 5;
  draw(a, b); if (!$('bench').hidden) drawGears(b, dt);
  const val = { a: scale(st.L.y), b: scale(mode === 'tank' ? st.R.y : st.R.x), l: cl, r: cr };
  document.querySelectorAll('[data-v]').forEach(e => { const t = String(val[e.dataset.v]); if (e.textContent !== t) e.textContent = t });
  $('vL').textContent = st.L.y; $('vR').textContent = mode === 'tank' ? st.R.y : st.R.x;
  const t = talk(a, b, cl, cr); if (t !== said) $('say').textContent = said = t;
  requestAnimationFrame(tick);
}

/* ---------- dead-side guide ---------- */
// [question, what to do, answers, what this tells you]. '!' marks an ending.
const T = {
  a: ['Is the robot safe to work on?', ['An adult is with you.', 'The lift is all the way <b>down</b> and tied or pinned so it can\'t fall.', 'The robot is on the <b>floor</b>, and no program is running.'], [['Yes, all three', 'which'], ['No', 'notsafe']]],
  which: ['Which one sounds like your robot?', ['Think about the side that doesn\'t move.'], [['Each motor works from the Brain, but the side won\'t move with the controller', 'string'], ['A motor doesn\'t work from the Brain either', 'b'], ['I\'m not sure', 'b']]],
  string: ['Look at the drive shafts on that side. Is any string or cable touching them?', ['Turn the Brain off and unplug the battery first.', 'In the video, a lift string came down to a drive shaft next to a red gear. It can wrap around the shaft and jam the wheels.', '<img src="img/string.jpg" alt="A dark lift string reaching the silver drive shaft beside a red gear" style="width:100%;max-width:420px;border-radius:8px">'], [['Yes, something touches it', 'stringfix'], ['No, all clear', 'pair'], ['I\'m not sure', 'ask']], 'The Brain, cables and motors can all work.'],
  pair: ['Do the one-cable test. Does that side move now?', ['Battery unplugged: unplug the cable from <b>one</b> of the two motors on the dead side. Tuck the cable away from the gears.', 'An adult puts the robot on a wide, <b>stable</b> stand with every wheel off the ground. Plug the battery back in.', 'Run the same program and push the stick gently.'], [['Yes! It moves now', 'signs'], ['Still doesn\'t move', 'e'], ['I\'m not sure', 'ask']], 'Each motor is fine alone. So the problem starts when both run together.'],
  signs: ['!You proved it: the two motors were fighting', ['The motors are fine. The green gear is fine too. A gear always turns the opposite way from the gear next to it.', 'On this side, the gears make the two motors turn <b>opposite</b> ways. So in the code, one motor needs a minus and the other doesn\'t.', 'Unplug the battery and plug the cable back in.', 'In your code, change the sign of only <b>one</b> motor on that side. In VEXcode, that is the <b>Reverse</b> switch for one motor.', 'Whole side goes backward now? Then flip <b>both</b> signs on that side.', 'The <a href="#check">roll test</a> tells you the exact signs.']],
  stringfix: ['!Fix the string first', ['Don\'t drive until it is fixed. The drive could wind up the string and pull on the lift.', 'With your team, move the string so it only touches lift parts. Cut off loose ends.', 'Turn the wheels gently by hand. They should turn freely.', 'Then start this guide again. There may be a second problem too.']],
  b: ['Turn the Brain on. Look at the red light in both motors on the dead side.', ['Each motor has a small red light where its cable plugs in.'], [['Both on and steady', 'c'], ['One is off', 'cable'], ['One blinks slowly', 'cable'], ['I\'m not sure', 'ask']]],
  c: ['Run the roll test. Are both motors from the dead side on the list?', ['The roll test never powers a motor. <a href="#check">Test the robot</a> shows how to get it on the Brain.', 'In the photo, the Brain had cables in ports <b>9, 10, 18 and 19</b>.', 'Follow the dead side\'s two cables with your finger to see which two are theirs.'], [['Yes, both', 'd'], ['One or both are missing', 'cable'], ['I don\'t have the roll test yet', 'getit'], ['I\'m not sure', 'ask']], 'Steady lights mean the cables and ports are good.'],
  d: ['Press A. Roll the robot forward about one foot by hand. Did both numbers change?', ['Push on the metal frame, low down. Keep fingers away from wheels and gears.', 'Go slowly. If it doesn\'t want to roll, don\'t force it.'], [['Yes, both changed', 'e'], ['One or both stayed near 0', 'mech'], ['It\'s hard to roll, or a wheel is stuck', 'jam'], ['I\'m not sure', 'again']], 'The Brain can see both motors.'],
  e: ['Look at your code. Does it match the roll test?', ['Each motor\'s port number is in the right team: left or right.', 'The roll test tells you exactly what to type, like <code>-9</code> or <code>18</code>.', 'No line in your code should still say port <b>11</b>. Nothing is plugged in there.'], [['Something is different', 'port'], ['It all matches', 'f'], ['I\'m not sure', 'ask']], 'The wheels, gears and motors on that side are joined together. That\'s a big part of the robot working.'],
  f: ['Now try driving slowly. What does the dead side do?', ['An adult puts the robot on a wide, <b>stable</b> stand with every wheel off the ground. If it wobbles, stop.', 'Set <code>POWER</code> to 40. Build, upload, run. Push the stick gently.', 'Let go right away if you hear grinding or feel heat.'], [['Nothing at all', 'line'], ['It hums, jerks or barely moves', 'fight'], ['It goes backward', 'back'], ['It works!', 'yay'], ['I\'m not sure', 'ask']], 'Your port numbers and signs are right.'],
  notsafe: ['!Stop here for now', ['Get an adult first. A lift can drop without warning.', 'While you wait, practice in <a href="#lab">Play</a>. Tap <b>Break my robot, I\'ll fix it</b>.']],
  ask: ['!That\'s okay. Get a second pair of eyes', ['Turn the Brain off.', 'Take a photo or write down exactly what you saw.', 'Show your coach or an adult, then start this guide again together. Guessing is slower than asking.']],
  again: ['!Try the roll one more time', ['Press A so every number goes to 0.', 'Roll the robot forward slowly, about one foot, in a straight line.', 'Read the numbers right away. More than 30 or less than -30 counts as "changed".', 'Then start over and answer again.']],
  getit: ['!Load the Robot Test first', ['First do <a href="#setup">Computer</a>. No robot needed. Then do <a href="#check">Test the robot</a>.', 'You can try a pretend roll test in <a href="#bench">Motors</a> right now.']],
  cable: ['!Look at the cable first, then the port, then the motor', ['Turn the Brain off and unplug the battery before each change. Change <b>one thing</b>, then look at the light again.', '<b>Click:</b> push both ends of the cable in until they click.', '<b>Cable:</b> use a cable that you know works. Same motor, same port.', '<b>Port:</b> keep that cable and motor. Move it to a different empty port. Skip port <b>11</b>. Someone crossed it out, so ask why.', '<b>Motor:</b> still no steady light? Try a motor you know works. If that one lights up, the old motor is bad.', 'If you changed the port, change the number in your code too.']],
  mech: ['!Found a clue: the wheel turns but the motor doesn\'t', ['Something between them is loose or slipping. Code can\'t fix this one.', 'Turn the Brain off and unplug the battery.', 'Is the square metal shaft pushed all the way into the motor?', 'Does the wheel or gear grip the shaft? It needs a <b>square</b> hole. A round hole just slips.', 'Does each gear touch the next one? Is the chain on?', 'Are the shaft collars tight? Is the colored cartridge pushed in?', 'Fix it with your team, then roll the robot again.']],
  jam: ['!Found a clue: something is stuck or rubbing', ['Don\'t push harder, and don\'t add power. That can hurt the motor.', 'Turn the Brain off and unplug the battery.', 'Look for a screw rubbing, a bent shaft, a collar squeezed too tight, or a wheel touching metal.', 'Compare it with the good side. Fix it with your team, then roll the robot again.']],
  port: ['!Found it: the code doesn\'t match the robot', ['Fix the number or the minus sign that is different. Leave the ones that match.', 'On this robot, the two motors on a side usually need <b>different</b> signs: one minus and one plain.', 'Save, build and upload. Then come back and answer "It all matches".']],
  line: ['!Check these four things in order', ['Is <code>POWER</code> still 0? Then nothing moves, on purpose.', 'Is the newest program running? Look at the POWER number on the Brain screen.', 'Do the stick numbers on the Brain change when you push the stick? If not, check the controller connection.', 'Is there a line that moves the <b>left</b> team and one that moves the <b>right</b> team?', 'All good and still nothing? The motor may be worn out. Try a motor you know works.']],
  fight: ['!Stop. The motors may be pushing against each other', ['Let go of the sticks and stop the program. Motors get hot fast when they fight.', 'Do the roll test again. Compare what it says to type with your code.', 'If the signs already match, something is rubbing. Go back and choose "hard to roll".']],
  back: ['!Easy one: the direction is flipped', ['Roll it with the roll test again to be sure. Roll toward the <b>front</b> of the robot.', 'Change only the signs that don\'t match the roll test.', 'Whole robot backward? You may be calling the back the front. Pick one end and put tape on it.']],
  yay: ['!You fixed your robot!', ['Tug each cable gently to check it is clicked in.', 'Tie cables down so they can\'t get pulled while driving.', 'Write in your notebook what was wrong and how you found it. That is real engineering.']]
};
// ---------- fix the lift ----------
Object.assign(T, {
  L: ['Is the lift safe to work on?', ['An adult is with you.', 'The lift is all the way <b>down</b>.', 'The Brain is off and the battery is <b>unplugged</b>.'], [['Yes, all three', 'Lhand'], ['No', 'Lnotsafe']], 'In your video, your hand moved the lift up. The motors didn\'t. So the job is to find out why the motors can\'t do it yet.'],
  Lnotsafe: ['!Make it safe first', ['Get an adult. Hold the lift and let it down slowly. Then turn the Brain off and unplug the battery.', 'Come back here after that.']],
  Lhand: ['Lift it a little with your hand. How does it feel?', ['Keep fingers out of the sliding parts.', 'Raise it a few inches, then let it down slowly.'], [['Easy and smooth', 'Lbat'], ['It sticks or scrapes', 'Lrub'], ['I\'m not sure', 'ask']]],
  Lrub: ['!Something is rubbing', ['Move it slowly and look for the spot where it sticks.', 'Look for a bent C-channel, a screw that touches, or a bearing that is too tight.', 'Loosen things a tiny bit until it slides by itself. Then start this guide again. Motors can\'t fix a lift that scrapes.']],
  Lbat: ['Now look at the battery. How full is it?', ['Plug the battery in and turn on the Brain. The home screen shows the battery level.'], [['More than half', 'Llight'], ['Half or less', 'Lcharge'], ['I\'m not sure', 'Lcharge']], 'It slides easily, and that is good news. Nothing is jammed.'],
  Lcharge: ['!Charge it first', ['Charge it all the way with the VEX V5 charger. Only that charger is allowed at events.', 'A weak battery makes a strong lift look broken. Always test lifts with a full battery.', 'Then come back and start again. Tell the guide "more than half" next time.']],
  Llight: ['Look at the red light on both lift motors.', ['It is where the cable plugs in.'], [['Both on and steady', 'Lpress'], ['One is off or blinks', 'cable'], ['I can\'t tell', 'ask']], 'The lift slides, and the battery is good.'],
  Lpress: ['Run the whole-robot program. What happens when you hold L1?', ['Use <b>LIFT_POWER = 40</b> and <b>LIFT_TOP = 200</b>. Start with the lift all the way down.', 'Hands and faces away. An adult is ready to stop the program.', 'Look at the <b>motors and the shaft</b>, not at the lift.'], [['Nothing turns, no sound', 'Lcode'], ['They hum but don\'t turn', 'Lfight'], ['They turn, but the lift stays down', 'Lspool'], ['It goes up, but slow, or it sinks', 'Lweak'], ['One side goes up first', 'Luneven'], ['It works!', 'Lyay']], 'Power gets to both lift motors.'],
  Lcode: ['!The code isn\'t asking the motors to move', ['Is <code>LIFT_POWER</code> still 0?', 'Do the port numbers in <code>liftMotors</code> match the real cables?', 'Was the lift all the way down when you pressed Run? If it started high, the code thinks that is the bottom.', 'Is the new program the one that is running?', 'Run the <a href="live.html">Robot Doctor</a>. It checks the ports for you.']],
  Lfight: ['!They push against each other', ['Let go and stop the program. Motors get hot fast like this.', 'If both motors turn the same shaft, one needs a minus sign and the other doesn\'t, or both are the same. It depends on which way they face.', 'Battery unplugged: turn the shaft by hand with the Robot Test on page 5, and copy the two signs it shows. <a href="#arm">Lift and claw, step 3</a> shows how.', 'If the signs match and it still hums, the lift is too heavy. Go back and pick "slow, or it sinks".']],
  Lspool: ['!The motors work. The string isn\'t pulling', ['Battery unplugged. Look at the spool, the part the string winds on.', '<b>Is the string tied to the spool?</b> If it only wraps around, it slips. Tie it or clamp it under a screw.', '<b>Does the spool turn with the shaft?</b> If the shaft spins inside it, use an insert that fits the square shaft.', '<b>Is the string tight when the lift is down?</b> If it hangs loose, the motor only winds up the loose part. Take out the slack.', 'The string must end at a lift motor. Wheel motors are not allowed to power the lift (rule R11).']],
  Lweak: ['!It needs more pull, or less weight', ['Charge the battery and try again.', '<b>Rubber bands help the lift.</b> Stretch them so they pull up. The motors then carry less. Add the same number on both sides.', '<b>Look at the cartridge color in the lift motors.</b> Red is strongest and slowest. Green is in the middle. Blue is fast but weak. The two lift motors must be the same color, and the code must say that color.', '<b>A thinner spool</b> pulls harder but slower.', 'Take off weight at the top that you don\'t need.', 'Sinks when you let go? Check that <code>LIFT_POWER</code> is not 0, because holding needs power too.']],
  Luneven: ['!The two sides are not the same', ['Stop. A crooked lift can jam or bend.', 'Lift all the way down, battery unplugged. Both strings should be the same length and just as tight.', 'Check that both spools are the same size.', 'Best fix: one long shaft that joins both spools, so they always turn together.']],
  Lyay: ['!Your lift works by itself!', ['Raise <code>LIFT_TOP</code> by 100 at a time. Stop adding before the string is at its end.', 'Measure how tall the robot is with the lift all the way up. The rule is <b>50 inches</b> at most (SG3).', 'The middle goal is under 9 inches tall. A short, quick lift scores more often than a tall, slow one.']]
});
let root = 'a', hist = ['a'];
function tree() {
  const n = T[hist[hist.length - 1]], end = !n[2];
  $('tree').innerHTML = `${n[3] ? `<p class="know"><b>What we know:</b> ${n[3]}</p>` : ''}<div class="q">${end ? n[0].slice(1) : n[0]}</div><ol>${n[1].map(s => `<li>${s}</li>`).join('')}</ol><div class="row">${end ? `<button class="go" data-go="${root}">Start over</button>` : n[2].map(o => `<button class="go" data-go="${o[1]}">${o[0]}</button>`).join('')}${hist.length > 1 ? '<button data-back>Go back</button>' : ''}</div>`;
}
$('tree').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('back' in b.dataset) hist.pop(); else if (b.dataset.go === root) hist = [root]; else hist.push(b.dataset.go); tree() };

/* ---------- setup ---------- */
const img = (f, a) => `<img src="img/${f}" alt="${a}" loading="lazy">`, ide = (rows, hit) => `<div class="ide"><div style="opacity:.7">PROS menu (drawing)</div>${rows.map(r => `<div class="${r === hit ? 'hit' : ''}">${r}</div>`).join('')}</div>`;
const SLOT = `<pre id="up">pros mu --slot 8 --after none</pre><button data-copy="up">Copy it</button>`;
const LOAD = '<a href="#load">Load and run code</a>';
const scr = (k, n) => brainPic(esc(SCREENS[k]), n || 'This is what the real program shows. Your numbers can be different.');
const MENU = hit => ide(['Upload &amp; Build', 'Build', 'Integrated Terminal', 'Create Project'], hit);
const USB = '<svg viewBox="0 0 320 170" role="img" aria-label="Computer connected to the V5 Brain by USB cable"><rect x="14" y="36" width="112" height="72" rx="5" fill="#2b2e35"/><rect x="21" y="43" width="98" height="58" fill="#8fe3ff"/><path d="M4 114h132l-8 10H12z" fill="#7d838d"/><path d="M136 118C170 150 170 76 200 90" fill="none" stroke="#ffd23f" stroke-width="5"/><rect x="200" y="42" width="108" height="78" rx="6" fill="#2b2e35"/><rect x="212" y="52" width="84" height="50" fill="#8fe3ff"/><g fill="currentColor" font-size="14" font-family="Lexend,sans-serif" text-anchor="middle"><text x="70" y="146">Computer</text><text x="254" y="146">V5 Brain</text></g></svg>';
const PAIR = '<svg viewBox="0 0 320 190" role="img" aria-label="Controller and radio each joined to the V5 Brain by a Smart Cable"><rect x="96" y="16" width="128" height="84" rx="6" fill="#2b2e35"/><rect x="110" y="28" width="100" height="52" fill="#8fe3ff"/><path d="M112 100C104 130 66 124 62 138M208 100C216 130 252 124 256 138" fill="none" stroke="#ffd23f" stroke-width="5"/><rect x="24" y="136" width="76" height="28" rx="13" fill="#7d838d"/><rect x="238" y="136" width="36" height="28" rx="4" fill="#c8201f"/><g fill="currentColor" font-size="14" font-family="Lexend,sans-serif" text-anchor="middle"><text x="62" y="184">Controller</text><text x="256" y="184">Radio</text></g><text x="160" y="59" font-size="14" text-anchor="middle" font-family="Lexend,sans-serif" fill="#15171c">V5 Brain</text></svg>';
const brainPic = (t, note) => `<pre class="brain">${t}</pre><small>${note}</small>`;
const WM = (w, m) => `<p><b>Windows:</b> ${w}<br><b>Mac:</b> ${m}</p>`;
// Each step: [key, title, what to do, how you know it worked, picture, if it didn't work]
const G = {
  setup: ['Get the computer ready', 'No robot needed. Do this part at a desk.', [
    ['vs', 'Install VS Code', `<p>This is the free app where you type code. Go to <a href="https://code.visualstudio.com/">code.visualstudio.com</a> and press the big Download button.</p>` + WM('open the file you downloaded and keep pressing Next.', 'open the file you downloaded, then drag Visual Studio Code into Applications.'), 'VS Code opens.', img('vscode.jpg', 'VS Code website with the Download button circled'), 'Look in your Downloads folder for the file. If the computer asks for a password, get an adult.'],
    ['ai', 'Turn off AI suggestions', '<p>Your team\'s code should come from you. Open Settings, search for <b>disable AI features</b>, and tick the box.</p>' + WM('press Ctrl and comma to open Settings.', 'press Cmd and comma to open Settings.'), 'No gray ghost text shows up when you type.', '<div class="ide"><div style="opacity:.7">Settings (drawing)</div><div>Search: disable AI features</div><div class="hit">☑ Chat: Disable AI Features</div></div>', 'You can also open Settings from the gear at the bottom left of VS Code.'],
    ['ext', 'Add PROS', '<p>PROS teaches VS Code how to talk to a V5 Brain. Click the four squares on the left. Search <b>pros</b>. Pick the one by <b>Purdue ACM SIGBots</b> and press Install.</p>', 'A new PROS icon shows up on the left.', img('pros.jpg', 'Extensions list in VS Code with the PROS Install button circled'), 'Check your internet. Then close VS Code, open it again and look for the icon.'],
    ['tools', 'Let PROS install its tools', '<p>A message pops up at the bottom right. Press the <b>Install</b> button on it. It is a big download, so take a break.</p>', 'The messages stop and there are no red errors.', img('toolchain.jpg', 'Pop-up asking to install the PROS tools, with the install button circled'), 'No message? Close VS Code, open it again and click the PROS icon. More help: <a href="https://pros.cs.purdue.edu/v5/getting-started/index.html">PROS getting started</a>.'],
    ['open', 'Open the ready-made project', '<p>The ZIP has a folder named <b>practice-bot</b>. It is a finished project with LemLib and the Robot Test already inside.</p><p>Move <b>practice-bot</b> into your Documents folder. In VS Code choose <b>File</b>, then <b>Open Folder</b>, and pick it. If it asks whether you trust the folder, say yes.</p>', 'You see src, include and project.pros on the left.', '<div class="ide"><div style="opacity:.7">What you should see (drawing)</div><div>PRACTICE-BOT</div><div>› firmware</div><div>› include</div><div class="hit">› src &nbsp; (main.cpp is in here)</div><div>project.pros</div></div>', 'Did you unzip first? On Windows, right-click the ZIP and choose Extract All. Pick the practice-bot folder itself, not the one around it. <details><summary>I don\'t have the ZIP</summary><p>In the PROS menu press Create Project. Pick v5 and kernel 4.2.3. Then open Integrated Terminal and run these two lines, one at a time:</p><pre>pros c add-depot LemLib https://raw.githubusercontent.com/LemLib/LemLib/depot/stable.json</pre><pre>pros c apply LemLib@0.5.6</pre><p>Then paste in the Robot Test: <button data-test>Copy the Robot Test</button></p></details>'],
    ['build', 'Press Build', '<p>Click the PROS icon, then <b>Build</b>. Build checks the code. It doesn\'t touch the robot. The first time is slow.</p>', 'The box at the bottom finishes with no red errors.', MENU('Build'), 'Read the <b>first</b> red line, then find it in "When you see an error" below.']]],
  check: ['Test the robot', 'Get an adult. One program tests the Brain, controller, ports, sensors and motors. You load it once and tap through its pages. <a href="TEST-DAY.pdf">Print the test sheet</a>', [
    ['safe', 'Make it safe', '<p>With an adult:</p><ol><li>Lift all the way <b>down</b>, tied or pinned.</li><li>No lift <b>string</b> near a drive shaft.</li><li>Robot on the <b>floor</b>.</li><li>Battery <b>unplugged</b> when you touch cables, gears or wheels.</li></ol>', 'The lift can\'t fall and the robot doesn\'t wobble.', '<p class="safe" style="margin:0"><b>Stop any time</b> you notice heat, grinding, a wobble, or something that doesn\'t feel right. Stopping is a smart move.</p>', 'If the lift won\'t stay down, don\'t go on. Fix that first with your team.'],
    ['trace', 'Follow the drive cables', '<ol><li>Battery unplugged.</li><li>Put a finger on a drive motor cable. Follow it to the Brain.</li><li>Read the port number there. Write it in the boxes at the bottom of this page.</li><li>Do all four drive motors.</li></ol><p>In the photo, your Brain has cables in <b>9, 10, 18 and 19</b>. Port <b>11</b> is crossed out, so ask your team why.</p>', 'You know the port of each drive motor.', '<div class="ph"><figure>' + img('ports-a.jpg', 'Your Brain with cables in ports 9 and 10') + '<figcaption>Cables in 9 and 10</figcaption></figure><figure>' + img('ports-b.jpg', 'Your Brain with cables in ports 18 and 19, and port 11 crossed out') + '<figcaption>Cables in 18 and 19. Port 11 is crossed out</figcaption></figure></div>', 'Did someone move a cable since the photo? Trust the robot, not the photo.'],
    ['pair', 'Turn on and connect', '<ol><li>Plug in the robot battery. Press the Brain\'s power button.</li><li>Press the controller\'s power button.</li><li>Wait a few seconds for them to connect.</li></ol><p><b>Not connecting?</b> Join the controller to an empty Brain port with a Smart Cable. Wait until it connects, then unplug that cable. The radio stays plugged in.</p>', 'The controller stays connected with no cable.', PAIR, 'Charge both batteries. Check that the radio cable clicks in. See the <a href="https://kb.vex.com/hc/en-us/articles/360035592532">VEX pairing guide</a>.'],
    ['send', 'Load the Robot Test', '<p>The program is already inside <b>practice-bot</b>. You don\'t have to paste anything.</p><ol><li>On the Brain, look at the 8 program slots. Is slot 8 <b>empty</b>? If not, pick another empty slot, so you don\'t erase your team\'s program.</li><li>Plug the USB cable into the computer and the Brain.</li><li>In VS Code, click the PROS icon, then <b>Integrated Terminal</b>.</li><li>Copy this line, paste it there and press Enter. Using another slot? Change the 8.</li></ol>' + SLOT + '<p>It builds the code and sends it to the Brain. The first time is slow.</p>', 'It finishes with no red error, and <b>practice-bot</b> is in the slot on the Brain.', USB, '<b>"No v5 ports were found!":</b> the computer can\'t see the Brain. Is it on? Try another USB cable, because some only charge. Close VEXcode.<br><b>Not a PROS project:</b> open the practice-bot folder in VS Code first.<br><b>Red error in the code:</b> look at "When you see an error" below.'],
    ['run', 'Run it', '<ol><li>Unplug the USB cable.</li><li>On the Brain, tap <b>practice-bot</b>.</li><li>Tap <b>Run</b>.</li></ol><p><b>To stop any program:</b> tap <b>Stop</b> at the top of the Brain screen, or hold the controller\'s <b>power</b> button. Try it now, then run it again.</p>', 'The Brain says PAGE 1 of 7, and you know two ways to stop.', scr('brain'), 'Screen stays gray or empty? Load it again. Still gray? Turn the Brain off and on, then load once more.'],
    ['p1', 'Page 1: the Brain', '<ol><li>Read the battery line.</li><li>Read the controller line.</li><li>Tap the <b>right</b> half of the Brain screen for the next page. The left half goes back.</li></ol>', 'Both lines end with OK.', scr('brain') + '<div style="height:10px"></div>' + scr('brainbad', 'Two problems. Can you see them?'), '<b>CHARGE IT:</b> stop here and charge the battery. A weak battery makes the lift look broken.<br><b>NOT CONNECTED:</b> go back two steps and connect the controller.'],
    ['p2', 'Page 2: the controller', '<ol><li>Press each button once. Its name goes away.</li><li>Push the sticks the way the screen tells you.</li><li>Let go of both sticks. Look at the four numbers.</li></ol>', 'It says CONTROLLER OK, and the four numbers are close to 0 when you let go.', scr('pad0', 'At the start') + '<div style="height:10px"></div>' + scr('pad1', 'When you are done'), '<b>One name won\'t go away:</b> press that button harder. Still there? That button is broken, so don\'t use it in your code.<br><b>A stick shows more than 10 when you let go:</b> calibrate the controller in its settings. Use "Gentler sticks" in <a href="#yours">Make it yours</a>.'],
    ['p3', 'Page 3: the ports', '<ol><li>Count your motors on the robot.</li><li>Count the motors on the screen.</li><li>Check that the port numbers match what you wrote down.</li></ol>', 'Every motor on the robot is on the list.', scr('ports'), '<b>A motor is missing:</b> battery unplugged, push its cable in at both ends. Try a cable that works on another motor. Then try another port.<br><b>HOT:</b> let that motor rest for 10 minutes.<br><b>No radio on the list:</b> check the radio cable.'],
    ['p4', 'Page 4: the sensors', '<p><b>No sensors?</b> That\'s fine. You don\'t need one to drive. Go to the next step.</p><p><b>Have an Inertial Sensor?</b></p><ol><li>Leave the robot still until it shows an angle.</li><li>Turn the whole robot <b>right</b>, a quarter turn.</li><li>The angle should be about <b>90</b>.</li></ol><p><b>Distance:</b> move your hand in front. <b>Rotation:</b> turn its shaft. <b>Optical:</b> hold a yellow pin in front, then a red one.</p>', 'The number changes when you move, and a quarter turn right is about 90.', scr('sens1', 'Pretend robot with four sensors') + '<div style="height:10px"></div>' + scr('sens0', 'No sensors'), '<b>It stays on KEEP STILL:</b> put the robot down, press A and don\'t touch it.<br><b>The angle goes the wrong way:</b> the sensor is upside down. Mount it flat, the other way up.<br><b>The angle moves by itself:</b> screw the sensor on tight, then press A.<br>Write down the port. You need it for autonomous.'],
    ['roll', 'Page 5: the roll test', '<p>This finds your minus signs. The motors are off.</p><ol><li>Press <b>A</b>.</li><li>Push the robot <b>forward</b> about one foot by hand.</li><li>Press <b>B</b>.</li><li>Turn the robot <b>right</b> by hand, a quarter turn.</li></ol><p>Hold the metal frame, not the wheels.</p>', 'The bottom two lines have two numbers each.', scr('roll2', 'Pretend example. Ports 7, 8 and 17 are the lift and claw, so they did not turn. That is fine.'), 'Did you mix it up? Press A and start over. If it won\'t roll, don\'t force it. Go to <a href="#fix">Fix a dead side</a>.'],
    ['write', 'Write down what it says', '<ol><li>Fill in the four boxes at the bottom of this page. The page makes your plan.</li><li>Tap to <b>page 7</b> and take a photo of it.</li></ol><p>A motor says <b>did not turn</b>, or isn\'t on the list? That\'s your clue. Go to <a href="#fix">Fix a dead side</a>, then roll again.</p>', 'All four drive motors have a number to type, and you have a photo.', scr('rep0') + '<div class="ide" style="margin-top:10px"><div style="opacity:.7">What the clues mean</div><div>type 10: use the number like it is</div><div>type -9: put a minus in front</div><div>did not turn: something is loose</div></div>', '<b>FIX</b> means something is wrong. <b>DO</b> means you skipped that page. Go back to it.'],
    ['motor', 'Page 6: one motor at a time', '<p>Now a motor really turns. An adult puts the robot on a wide, <b>stable</b> stand with every wheel off the ground. Lift <b>down</b>. Hands away.</p><ol><li>In main.cpp, near the top, change <code>MOTOR_POWER = 0</code> to <code>30</code>.</li><li>Save. Plug in the USB cable and load again with the same line.</li><li>Unplug the USB cable, run it and tap to page 6.</li><li>Press <b>Up</b> to pick a motor. <b>Hold A</b> to turn it, and let go to stop.</li></ol><p>Do the <b>four drive motors</b>. Skip the lift and claw for now.</p>', 'Each drive motor says "This motor works."', scr('motor1') + '<div style="height:10px"></div>' + scr('motor0', 'If you see this, MOTOR_POWER is still 0'), '<b>Pushing, but it doesn\'t turn:</b> let go. Battery unplugged, turn the wheel by hand. Is it stuck?<br><b>Turns here, but the side is dead when you drive:</b> the two motors fight. Your roll test signs fix that.<br>Other motors on that side turn too. That\'s right, because gears join them.']]],
  drive: ['Drive it', 'Do this after the roll test gives you all four numbers.', [
    ['paste', 'Put in the drive code', '<p>Pick one and copy it:</p><div class="row"><button class="go" data-code="1tank">Copy Tank</button><button data-code="1arcade">Copy Arcade</button></div><p style="margin-top:12px"><b>Tank:</b> one stick for each side. <b>Arcade:</b> one stick drives, one turns. In VS Code open <b>src</b>, then <b>main.cpp</b>. Select everything, then paste.</p>' + WM('Ctrl A, Ctrl V, then Ctrl S to save.', 'Cmd A, Cmd V, then Cmd S to save.'), 'The first line says TANK DRIVE or ARCADE DRIVE.', '<div class="ide"><div style="opacity:.7">On the left side of VS Code</div><div>› include</div><div>⌄ src</div><div class="hit">&nbsp; main.cpp</div></div>', 'Copy didn\'t work? The same code is in the ZIP, in the sample-code folder.'],
    ['nums', 'Type in your numbers', '<p>Near the top, find <b>leftMotors</b> and <b>rightMotors</b>. Change the numbers so they match your plan:</p><div id="plan2"></div>', 'Left ports are in leftMotors. Right ports are in rightMotors. Each number has the sign the roll test gave you.', '<div class="ide mono"><div style="opacity:.7">main.cpp, near the top</div><div>const int POWER = 0;</div><div class="hit">leftMotors({ left, left })</div><div class="hit">rightMotors({ right, right })</div></div>', 'Keep the curly braces { } and the comma. Practice first in <a href="#type">Type it</a>.'],
    ['zero', 'Send it with POWER at 0', '<p>Leave <b>POWER = 0</b>. Save. Plug in the USB cable. In the Integrated Terminal, run the same line as before. It builds and loads:</p>' + SLOT.replace(/up"/g, 'up2"'), 'It builds, the Brain says POWER 0, and no wheel moves.', brainPic('\nPOWER 0   leftY    0   rightY    0', 'Drawing. The numbers stay 0 because POWER is 0.'), 'Red error? Look at the line you just changed. Most mistakes are a missing comma or semicolon.'],
    ['slow', 'First drive, wheels in the air', '<p>An adult puts the robot on a wide, <b>stable</b> stand with every wheel off the ground. If it wobbles, stop.</p><p>Change POWER to <b>40</b>. Then ' + LOAD + '. Push each stick gently.</p>', 'Each side goes the right way, and stops when you let go.', '<div class="ide"><div style="opacity:.7">Check these in Tank</div><div>Left stick up: left side forward</div><div>Left stick down: left side backward</div><div>Right stick up: right side forward</div><div>Right stick down: right side backward</div><div class="hit">Let go: both sides stop</div></div>', 'Let go and stop the program. Then use <a href="#fix">Fix a dead side</a>.'],
    ['floor', 'Drive on the floor', '<p>Put the robot on the floor with lots of space. Drive slowly at 40 first. When that feels easy, try 80, and then <b>127</b> for full power.</p><p>Next, add the <a href="#arm">Lift and claw</a>.</p>', 'You drove your robot with code you can explain.', '<div class="ide"><div style="opacity:.7">POWER</div><div>0: off</div><div>40: slow</div><div>80: medium</div><div class="hit">127: full</div></div>', 'Doesn\'t move on the floor at 40, but did in the air? It may be too heavy for 40. Try 60.']]],
  arm: ['Lift and claw', 'Get an adult. Do this after the robot drives well.', [
    ['str', 'Check the string', '<p>Turn the Brain off and unplug the battery. The lift is all the way <b>down</b>.</p><p>Follow the lift string with your eyes, from one end to the other. It should touch only pulleys, the spool and the lift. It must <b>not</b> touch a drive shaft or gear.</p>', 'The string is clear, with no knots and no loose ends near gears.', img('string.jpg', 'A dark lift string reaching a silver drive shaft beside a red gear') + '<small>From your video. This string is too close to the drive shaft.</small>', 'Fix the string with your team before you go on. This is the most important step here.'],
    ['ports', 'Find the lift and claw ports', '<p>Battery still unplugged: follow each cable to the Brain. In the video I see what looks like two lift motors, one on each tower, and one claw motor.</p><p>Write down the ports. Every motor needs its own cable and its own port.</p>', 'You know the ports for both lift motors and the claw.', '<div class="ide"><div style="opacity:.7">Write these down</div><div>Lift motor, left tower: port ___</div><div>Lift motor, right tower: port ___</div><div>Claw motor: port ___</div></div>', 'A cable goes nowhere? Plug it into an empty port. Skip port 11.'],
    ['signs', 'Find the lift signs', '<p>Put the Robot Test back: <button data-test>Copy the Robot Test</button> Paste it into main.cpp. Then ' + LOAD + '. Tap to <b>page 5</b>. Keep the lift down. Press <b>A</b>.</p><p>With an adult, turn the long lift shaft by hand a tiny bit, the way that winds the string <b>up</b>. Read what it says to type for both lift motors.</p>', 'You have a number to type for each lift motor.', brainPic('PAGE 5 of 7: ROLL TEST\nSTEP 1: ROLL FORWARD by hand\nA = start over     B = step 2\nPort  7      62  type 7\nPort  8     -62  type -8\nPort  9       0  did not turn\nPort 10       0  did not turn', 'Pretend example. The ports are made up.'), 'Shaft won\'t turn by hand? Don\'t force it, and don\'t guess. Ask your coach to help you find which way each motor turns.'],
    ['code', 'Put in the whole-robot code', '<div class="row"><button class="go" data-full="tank">Copy whole robot, Tank</button><button data-full="arcade">Copy whole robot, Arcade</button></div><p style="margin-top:12px">Paste it into main.cpp. Type in your drive numbers, your lift numbers and your claw port. Leave all three POWER numbers at <b>0</b>. Then ' + LOAD + '.</p>', 'It builds, and nothing moves.', '<div class="ide mono"><div style="opacity:.7">main.cpp, near the top</div><div>const int LIFT_POWER = 0;</div><div>const int CLAW_POWER = 0;</div><div>const int LIFT_TOP = 200;</div><div class="hit">liftMotors({ your two numbers })</div><div class="hit">claw( your port )</div></div>', 'The same code is in the ZIP: sample-code, files 7 and 8.'],
    ['claw', 'Try the claw first', '<p>Fingers out of the claw! Change <b>CLAW_POWER</b> to 40. Then ' + LOAD + '.</p><p>Tap <b>R1</b> to close and <b>R2</b> to open. Short taps.</p>', 'R1 closes it and R2 opens it.', '<div class="ide"><div style="opacity:.7">Buttons on the front of the controller</div><div>L1: lift up</div><div>L2: lift down</div><div class="hit">R1: claw close</div><div class="hit">R2: claw open</div></div>', 'Backward? Put a minus in front of the claw port, or take it away.'],
    ['lift', 'Try the lift, a little at a time', '<p>Hands and faces away from the lift. Lift all the way <b>down</b> before you press Run. An adult is ready to stop the program.</p><p>Change <b>LIFT_POWER</b> to 40 and keep <b>LIFT_TOP</b> at 200. Then ' + LOAD + '. Tap <b>L1</b>. It should go up only a little and stop.</p><p>All smooth? Add 100 to LIFT_TOP and try again. Stop adding <b>before</b> the lift reaches its real top.</p>', 'It goes up, stops at LIFT_TOP, holds, and comes down with L2.', brainPic('\nPOWER 0   leftY    0   rightY    0\n\nLift   200 of 200', 'Drawing of the Brain screen'), 'It hums, or one side goes up first? Let go and stop the program. The two lift motors may be fighting: check their signs again. Goes down with L1? Flip both lift signs. Motors turn but the lift stays down? Go to <a href="#liftfix">Fix the lift</a>.']]],
  auto: ['Robot drives itself', 'Get an adult. Do this after the robot drives, lifts and grabs with the controller.', [
    ['meas', 'Measure your robot', '<p>LemLib needs three true numbers. Use a ruler.</p><p><b>TRACK_WIDTH:</b> inches from the middle of the left wheels to the middle of the right wheels.<br><b>Wheel size:</b> printed on the wheel. 4 inch is <code>NEW_4</code>. 3.25 inch is <code>NEW_325</code>.<br><b>WHEEL_RPM:</b> how fast the <b>wheels</b> turn. Your motors turn the wheels through gears. Count the teeth: cartridge speed × motor gear teeth ÷ wheel gear teeth.</p>', 'You wrote down three numbers.', '<img src="img/track.jpg" alt="Diagram of track width measured between left and right wheel centers"><div class="ide" style="margin-top:12px"><div style="opacity:.7">Cartridge speeds</div><div>Red: 100 &nbsp; Green: 200 &nbsp; Blue: 600</div></div>', 'Not sure about the cartridge? Unscrew the cap on the motor and look at the color inside, battery unplugged.'],
    ['where', 'Does it know where it is?', '<p>Put this program in main.cpp. It never powers a motor.</p><div class="row"><button class="go" data-file="where">Copy "Where am I?"</button></div><p style="margin-top:12px">Type in your drive ports and your three numbers. Then ' + LOAD + '. Put tape on the floor. Press <b>A</b>, then:</p><p><b>1.</b> Push the robot forward exactly 24 inches. <b>y</b> should say about 24.<br><b>2.</b> Press A. Turn it right a quarter turn. <b>angle</b> should say about 90.</p>', 'y is close to 24 and angle is close to 90.', brainPic('\nx    0.2   y   23.8   angle    0.4\n\nx = right and left, y = forward and back, inches\nA = make this spot 0, 0, 0', 'Drawing of the Brain screen'), 'y is <b>minus</b>? Flip all the drive signs. y is half or double? <code>WHEEL_RPM</code> or the wheel size is wrong. Angle too big? Make <code>TRACK_WIDTH</code> bigger. Too small? Make it smaller. An Inertial Sensor makes the angle much better: plug one in, type its port and change HAVE_INERTIAL to true.'],
    ['tune', 'Make the moves exact', '<div class="row"><button class="go" data-file="tune">Copy "Tune my moves"</button></div><p style="margin-top:12px">Same numbers again. Use a big open floor. Lift <b>down</b>. Change <b>TEST_SPEED</b> to 60. Then ' + LOAD + '.</p><p><b>A</b> drives 24 inches. <b>Y</b> turns right 90. <b>B stops it.</b> Try B first, so you know it works.</p><p>Change one number at a time, then test three times.</p>', 'It stops within one inch, three times in a row.', '<div class="ide"><div style="opacity:.7">linearSettings (drive) and angularSettings (turn)</div><div>Stops too early: first number a little <b>up</b></div><div>Goes past and comes back: third number a little <b>up</b></div><div>Shakes at the end: first number <b>down</b></div><div class="hit">Change one number, then test again</div></div>', 'Spins or drives off? Press B. Go back one step: "Where am I?" must be right first. In the last 7 inches LemLib may use speed 60 even if TEST_SPEED is lower.'],
    ['one', 'Your first real move', '<div class="row"><button class="go" data-file="auto">Copy "Autonomous practice"</button></div><p style="margin-top:12px">Type in all your numbers. Change <b>AUTO_SPEED</b> to 60. Then ' + LOAD + '. The robot already knows one move: forward 12 inches.</p><p>On the floor with lots of space: press <b>X</b> to go and <b>B</b> to stop.</p>', 'It drives 12 inches by itself and stops.', brainPic('\nx    0.0   y   12.1   angle    0.2\n\nX = run autonomous   B = STOP   ready', 'Drawing of the Brain screen'), 'Nothing happens? AUTO_SPEED is still 0. The code is in the ZIP too: sample-code, file 12.'],
    ['plan', 'Try your idea on the practice field', '<p>Open the <a href="#field">practice field</a>. Write your own lines there. It runs them on the real Override map with the same math LemLib uses. Nothing can break.</p><p>Do the first four goals. The fourth one is worth 18 points.</p>', 'You reached 18 points on the practice field.', '<div class="ide mono"><div style="opacity:.7">The words you can use</div><div>chassis.moveToPoint(x, y, time);</div><div>chassis.turnToHeading(angle, time);</div><div>chassis.waitUntilDone();</div><div>liftTo(height);</div><div>clawOpen();</div></div>', 'Tap the map to see the numbers of any spot.'],
    ['real', 'Try it on your robot', '<p>Put <b>one</b> of your lines into <code>autonomous()</code>, under the example. Test it. Then add the next one.</p><p>Start the robot in the same spot every time. Put tape on the floor. Your first line must be <code>chassis.setPose</code> with that spot.</p>', 'The robot did the same thing three times in a row.', '<div class="ide"><div style="opacity:.7">How real teams do it</div><div>1. Add one line</div><div>2. Run it three times</div><div>3. Fix that line</div><div class="hit">4. Only then add the next line</div></div>', 'It worked yesterday but not today? Check the battery first. A full battery and the same starting spot fix most of it.']]]
};
const ticks = new Set(store.get('steps3', [])), at = { setup: 0, check: 0, drive: 0, arm: 0, auto: 0 };
for (const g in G) { const i = G[g][2].findIndex(x => !ticks.has(x[0])); at[g] = i < 0 ? 0 : i }
let group = 'setup';
const doneIn = g => G[g][2].filter(x => ticks.has(x[0])).length;
function wizard(focus) {
  const [title, sub, list] = G[group], i = at[group], x = list[i], last = i === list.length - 1;
  $('wiz').innerHTML = `<h2>${title}</h2><p>${sub}</p><div class="dots" role="group" aria-label="Steps">${list.map((y, k) => `<button data-to="${k}" class="${ticks.has(y[0]) ? 'ok' : ''}" aria-pressed="${k === i}" aria-label="Step ${k + 1}: ${y[1]}">${ticks.has(y[0]) ? '✓' : k + 1}</button>`).join('')}</div>
  <div class="step"><div><h3 id="wt" tabindex="-1">Step ${i + 1} of ${list.length}: ${x[1]}</h3>${x[2]}<p class="see"><b>You did it when:</b> ${x[3]}</p><div class="row"><button class="go" id="did">I did it</button><button id="stuck" aria-expanded="false">It didn't work</button>${i ? '<button id="prev">Back</button>' : ''}</div><div id="tip" hidden>${x[5]}</div></div><div>${x[4]}</div></div>`;
  $('did').textContent = last ? (group === 'auto' ? 'I did it!' : 'I did it. Next part') : 'I did it. Next step';
  $('errbox').hidden = false; $('armlab').hidden = group !== 'arm';
  if ($('plan2')) $('plan2').innerHTML = $('plan').innerHTML;
  $('wiz').querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(b, $(b.dataset.copy).textContent));
  $('wiz').querySelectorAll('[data-code]').forEach(b => b.onclick = () => copy(b, driveFile(+b.dataset.code[0], b.dataset.code.slice(1))));
  $('wiz').querySelectorAll('[data-full]').forEach(b => b.onclick = () => copy(b, fullFile(b.dataset.full)));
  $('wiz').querySelectorAll('[data-checker]').forEach(b => b.onclick = () => copy(b, checkerFile()));
  $('wiz').querySelectorAll('[data-file]').forEach(b => b.onclick = () => copy(b, { doctor: doctorFile, where: whereFile, tune: tuneFile, auto: autoFile }[b.dataset.file]()));
  $('wiz').querySelectorAll('[data-test]').forEach(b => b.onclick = () => copy(b, testFile()));
  $('wiz').querySelectorAll('[data-to]').forEach(b => b.onclick = () => { at[group] = +b.dataset.to; wizard(true) });
  $('did').onclick = () => {
    ticks.add(x[0]); store.set('steps3', [...ticks]);
    if (!last) { at[group]++; wizard(true) } else if (group === 'auto') { wizard(); location.hash = 'score' } else location.hash = { setup: 'check', check: 'drive', drive: 'arm', arm: 'auto' }[group];
    path();
  };
  $('stuck').onclick = () => { const o = $('tip').hidden; $('tip').hidden = !o; $('stuck').setAttribute('aria-expanded', o) };
  if ($('prev')) $('prev').onclick = () => { at[group]--; wizard(true) };
  if (focus) $('wt').focus({ preventScroll: true });
}
$('loadcmd').onclick = e => copy(e.target, 'pros mu --slot 8 --after none');
$('words').innerHTML = [...WORDS, ...WORDS6].map(w => `<div><b>${w[0]}</b><span>${w[1]}</span></div>`).join('');
$('chk').innerHTML = CHECKER.filter(l => l[0]).map(l => `<div><code>${esc(l[0].trim())}</code><span>${esc(l[1])}</span></div>`).join('');
$('ups').innerHTML = UPGRADES.map(u => `<div><h3>${u[0]}</h3><p>${u[1]}</p><pre>${esc(u[2].replace(/^ {4,8}/gm, ''))}</pre><p><small>${u[3]}</small></p></div>`).join('');
$('errs').innerHTML = [
  ["expected ';'", 'You forgot a semicolon. Look at the end of the line <b>above</b> the one it names.'],
  ["'leftMotor' was not declared in this scope", 'The name is spelled differently from where you made it. Capital letters count: leftMotors and leftmotors are two different names.'],
  ['lemlib/api.hpp: No such file or directory', 'LemLib is not in this project yet. You may have the wrong folder open. Open practice-bot from the ZIP. LemLib is already inside.'],
  ['pros: command not found', 'You opened a normal terminal. Open it from the PROS menu with Integrated Terminal.'],
  ['LemLib won\'t apply, or mentions the kernel', 'LemLib 0.5.6 needs kernel 4.2.1 or a newer 4.2. The easy fix is to make a new project with kernel 4.2.3.'],
  ["unrecognized command-line option '--std=gnu++26'", 'Your PROS tools are too old for this kernel. Update the PROS extension and let it install the tools again.'],
  ["'pros::lcd' is deprecated", 'This is a yellow warning, not an error. Our code doesn\'t use it. You can ignore this one.'],
  ['No target / no Makefile / not a PROS project', 'You opened the wrong folder. Use File, Open Folder and pick practice-bot, the one with project.pros inside.'],
  ['No V5 device found', 'Check the Brain is on, the cable carries data, and try another USB port. Close any other VEX app that may be using the Brain.'],
  ['Weird errors about a path or a file it can\'t find', 'Spaces in a folder name can break Build. Try a short place with no spaces, like C:\\practice-bot on Windows.'],
  ['Twenty errors at once', 'Fix only the <b>first</b> one, then build again. One mistake often causes all the rest.']].map(e => `<details><summary><code>${esc(e[0])}</code></summary><p style="margin-top:8px">${e[1]}</p></details>`).join('');

/* ---------- typing practice ---------- */
const toks = s => (s.replace(/\/\/.*$/, '').match(/[A-Za-z_]\w*|\d+|::|\S/g) || []).join(' ');
// A cartridge color is allowed at the end of a motor group, the way the real code has it.
const noGear = t => t.replace(/ , pros :: MotorGearset :: (red|green|blue)(?= \))/, '');
const norm = s => noGear(toks(s)).replace(/ /g, '');
const EX = [
  ['Make the left team', 'The left motors are in ports <b>11</b> and <b>12</b>. Both are flipped, so both need a minus. Finish the line: what goes inside the curly braces?', 'pros::MotorGroup leftMotors({ ? });', '-11,-12', v => !/11/.test(v) || !/12/.test(v) ? 'Use the two port numbers, 11 and 12.' : (v.match(/-/g) || []).length < 2 ? 'Both motors are flipped. Each number needs its own minus.' : !v.includes(',') ? 'Put a comma between the two numbers.' : 'So close. It should look like two numbers with a comma between them.'],
  ['Make the whole right team', 'The right motors are in ports <b>9</b> and <b>10</b>, not flipped. Type the whole line and call it <b>rightMotors</b>.', 'Look at the leftMotors line above. Change the name and the numbers.', 'pros::MotorGroup rightMotors({9, 10});', v => !v.endsWith(';') ? 'Every instruction ends with a semicolon ;' : !v.startsWith('pros::MotorGroup') ? 'Start with pros::MotorGroup, with two colons and a capital M and G.' : !v.includes('rightMotors') ? 'The name should be rightMotors, with a capital M.' : !/\(\{.*\}\)/.test(v) ? 'The numbers go inside both kinds of brackets: ({ and })' : /-/.test(v) ? 'These motors are not flipped, so no minus.' : 'Check the numbers: 9, then a comma, then 10.'],
  ['Make the left side move', 'Send the number <b>leftY</b> to the left team.', 'The team\'s name, a dot, what to do, then the number in brackets.', 'leftMotors.move(leftY);', v => !v.endsWith(';') ? 'Don\'t forget the semicolon at the end.' : !v.includes('.move') ? 'Use a dot and the word move.' : !v.includes('(leftY)') ? 'Put leftY inside the round brackets. The Y is a capital.' : 'Check the name leftMotors. The M is a capital.'],
  ['Drive with LemLib', 'One line that drives both sides in tank mode, using <b>leftY</b> and <b>rightY</b>.', 'The robot is called chassis. The action is called tank.', 'chassis.tank(leftY,rightY);', v => !v.endsWith(';') ? 'Semicolon at the end.' : !v.startsWith('chassis.tank') ? 'Start with chassis.tank' : v.includes('rightY,leftY') ? 'Left comes first. This way your sticks would be swapped.' : 'Put leftY and rightY in the round brackets with a comma between them.'],
  ['Find the bug', 'The right side hums but won\'t move. Each motor works alone. The roll test says <b>type -11</b> and <b>type 12</b>. The code says <code>{11, 12}</code>. Type what should be inside the braces.', 'Copy what the roll test says: one has a minus and one does not.', '-11,12', v => v === '11,12' ? 'That is the broken one. Both have the same sign, so they fight.' : v === '-11,-12' ? 'Still the same sign on both, so they still fight. Change only one.' : v === '11,-12' ? 'They stop fighting, but the side drives backward. Look at the roll test again.' : 'You need both port numbers, with a comma between them.']];
$('exs').innerHTML = EX.map((e, i) => `<div class="ex"><h3>${e[0]}</h3><p>${e[1]}</p>${i === 0 ? `<p><code>${e[2]}</code></p>` : ''}<label for="ex${i}"><small>Type here, then press Enter</small></label><input id="ex${i}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><div class="row"><button class="go" id="ck${i}">Check it</button><button id="ht${i}">Give me a hint</button><span class="fb" id="fb${i}" role="status"></span></div></div>`).join('');
const PRAISE = ['Right! That is how the numbers go.', 'You wrote a whole line by yourself.', 'Yes. That line moves two motors.', 'Yes. One line, whole robot.', 'You just fixed a real robot bug.'];
EX.forEach((e, i) => {
  const inp = $('ex' + i), fb = $('fb' + i); inp.value = store.get('ex' + i, '');
  const check = () => { const v = norm(inp.value), ok = noGear(toks(inp.value)) === toks(e[3]), glued = !ok && v === norm(e[3]); fb.className = 'fb' + (ok ? ' ok' : ''); fb.textContent = ok ? PRAISE[i] : glued ? 'So close! Put a space between MotorGroup and the name.' : v ? e[4](v) : 'Type something first. A wrong guess is fine.' };
  $('ck' + i).onclick = check; inp.onkeydown = k => { if (k.key === 'Enter') check() }; inp.oninput = () => { store.set('ex' + i, inp.value); fb.textContent = '' };
  $('ht' + i).onclick = () => { fb.className = 'fb'; fb.textContent = i ? e[2] : 'Two numbers, a comma between them, and a minus in front of each.' };
});

/* ---------- my robot ---------- */
const W = ['Left front', 'Left back', 'Right front', 'Right back'], mine = store.get('mine2', W.map(() => ({ p: '', d: '' })));
$('mt').innerHTML = W.map((n, i) => `<fieldset class="${i < 2 ? 'l' : 'r'}"><legend>${n}</legend><label>Brain port<select id="mp${i}"><option value="">Pick</option>${Array.from({ length: 21 }, (_, k) => `<option>${k + 1}</option>`).join('')}</select></label><label>When rolled forward, the roll test says<select id="md${i}"><option value="">Pick</option><option value="f">a plain number</option><option value="b">a minus number</option><option value="n">did not turn</option><option value="x">not on the list</option></select></label></fieldset>`).join('');
function plan() {
  const o = [], ps = mine.map(m => m.p).filter(Boolean), dup = ps.find((p, i) => ps.indexOf(p) !== i);
  if (dup) o.push(`<b>Port ${dup} is written twice.</b> Two motors can't share a port. Look at the Brain again.`);
  W.forEach((n, i) => { const m = mine[i]; if (m.d && (m.p || m.d === 'x')) o.push(`<b>${n}:</b> ` + (m.d === 'x' ? 'the Brain can\'t see it. Go to <a href="#fix">Fix a dead side</a> and check its cable first.' : m.d === 'n' ? 'it isn\'t joined to its wheel. Go to <a href="#fix">Fix a dead side</a> before you write any code.' : `type <code>${m.d === 'b' ? '-' : ''}${m.p}</code> in ${i < 2 ? 'leftMotors' : 'rightMotors'}.`)) });
  if (ps.includes('11')) o.push('<b>Port 11 is crossed out on your Brain.</b> Ask why before you use it.');
  const full = mine.every(m => m.p && m.d) && !dup;
  if (full && mine.every(m => 'fb'.includes(m.d))) o.push('<b>All four are ready.</b> Next: <a href="#drive">Drive it</a>. Start with POWER = 0.');
  $('plan').innerHTML = `<h3>My plan</h3>${o.length ? `<ul style="margin:0;padding-left:20px">${o.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p style="margin:0">Nothing yet. Fill in the boxes on <a href="#mine">Test the robot</a> and your plan shows up here.</p>'}`;
}
W.forEach((_, i) => { for (const [k, f] of [['mp', 'p'], ['md', 'd']]) { const e = $(k + i); e.value = mine[i][f]; e.onchange = () => { mine[i][f] = e.value; store.set('mine2', mine); plan() } } });

/* ---------- lift and claw practice ---------- */
{
  let h = 0, open = 1, bad = false, top = 200; const btn = new Set();
  $('armcode').innerHTML = [...ARM_SET, ...ARM_START, ...ARM_LOOP].filter(l => l[0]).map(l => `<div><code>${esc(l[0].trim())}</code><span>${esc(l[1])}</span></div>`).join('');
  for (const k of ['L1', 'L2', 'R1', 'R2']) { const b = $('b' + k), up = () => btn.delete(k); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); btn.add(k) }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, up); b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) btn.add(k) }; b.onkeyup = up }
  addEventListener('blur', () => btn.clear()); addEventListener('hashchange', () => btn.clear());
  $('ltop').onchange = e => top = +e.target.value; $('lbad').onchange = e => bad = e.target.checked;
  let p = 0; const run = now => {
    const dt = Math.min(.05, (now - p) / 1000 || 0); p = now;
    if (!$('armlab').hidden) {
      const u = btn.has('L1') && h < top, d = btn.has('L2') && h > 0;
      if (!bad) h = u ? Math.min(top, h + 260 * dt) : d ? Math.max(0, h - 260 * dt) : h;
      if (btn.has('R1')) open = Math.max(0, open - 2 * dt); if (btn.has('R2')) open = Math.min(1, open + 2 * dt);
      const y = 190 - h / 800 * 140;
      $('lcar').setAttribute('transform', `translate(0 ${y})`); $('lstage').setAttribute('transform', `translate(0 ${-h / 800 * 70})`);
      $('cl').setAttribute('transform', `rotate(${-open * 28} 150 0)`); $('cr').setAttribute('transform', `rotate(${open * 28} 150 0)`);
      const m = h > 800 - 1 ? 'Snap! LIFT_TOP was too big. On a real robot, that could break the string.' : bad && (btn.has('L1') || btn.has('L2')) ? 'Stuck. The two lift motors have the same sign, so they fight.' : btn.has('L1') && h >= top ? 'It stopped at LIFT_TOP. The code is protecting the string.' : u ? 'Going up.' : btn.has('L2') && h <= 0 ? 'All the way down.' : d ? 'Going down.' : btn.has('R1') ? 'Closing the claw.' : btn.has('R2') ? 'Opening the claw.' : h > 0 ? 'Holding still, so it does not fall.' : 'Hold a button to try it.';
      const t = `Lift ${Math.round(h)} of ${top}. ${m}`; if ($('asay').textContent !== t) $('asay').textContent = t;
    }
    requestAnimationFrame(run);
  }; requestAnimationFrame(run);
}

/* ---------- one page at a time ---------- */
const VIEW = { lab: 'play', bench: 'play', fix: 'fix', setup: 'wiz', check: 'wiz', drive: 'wiz', arm: 'wiz', mine: 'wiz', type: 'type', yours: 'yours', words: 'yours', rules: 'rules', auto: 'wiz', field: 'field', load: 'load', score: 'score', lemlib: 'lemlib', liftfix: 'fix' };
function path() {
  const all = g => doneIn(g) + ' of ' + G[g][2].length;
  const P = [['lab', 'Play', done.size + ' of 5'], ['setup', 'Computer', all('setup')], ['check', 'Test the robot', all('check')], ['drive', 'Drive it', all('drive')], ['arm', 'Lift and claw', all('arm')], ['auto', 'Drives itself', all('auto')], ['score', 'Score more', 'Road to 100']];
  const now = location.hash.slice(1) || 'lab', cur = now === 'mine' ? 'check' : now === 'bench' ? 'lab' : now === 'field' ? 'auto' : now;
  $('way').innerHTML = P.map((p, i) => `<a href="#${p[0]}" ${cur === p[0] ? 'aria-current="page"' : ''}><b>${i + 1}. ${p[1]}</b><span>${p[2]}${p[2].includes(' of ') && p[2].split(' of ')[0] === p[2].split(' of ')[1] ? ' ✓' : ''}</span></a>`).join('');
  document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('data-on', a.hash === '#' + now));
}
function panel(p) { $('pcode').hidden = p !== 'code'; $('bench').hidden = p !== 'bench'; document.querySelectorAll('[data-panel]').forEach(b => b.setAttribute('aria-pressed', b.dataset.panel === p)) }
document.querySelectorAll('[data-panel]').forEach(b => b.onclick = () => panel(b.dataset.panel));
function show(first) {
  let h = location.hash.slice(1); if (!VIEW[h]) h = 'lab';
  stop();
  document.querySelectorAll('section[data-view]').forEach(x => x.hidden = x.dataset.view !== VIEW[h]);
  if (VIEW[h] === 'wiz') { group = G[h] ? h : 'check'; wizard(); $('mine').hidden = group !== 'check' }
  if (VIEW[h] === 'fix') { const w = h === 'liftfix' ? 'L' : 'a'; if (w !== root) { root = w; hist = [w]; tree() } $('fixh').textContent = w === 'L' ? 'Lift won\'t go up? Find it in minutes' : 'One side won\'t move? Find it in minutes' }
  if (h === 'bench') panel('bench'); else if (h === 'lab' && !first) panel('code');
  path();
  if (h === 'mine' || h === 'words') $(h === 'words' ? 'words-h' : h).scrollIntoView(); else if (!first) { scrollTo(0, 0); requestAnimationFrame(() => scrollTo(0, 0)) }
}
addEventListener('hashchange', () => show());
modes(); drawMotors(); drawCode(); drawMiss(); tree(); plan(); drawChecker();
$('clearmine').onclick = () => { mine.forEach((m, i) => { m.p = m.d = ''; $('mp' + i).value = $('md' + i).value = '' }); store.set('mine2', mine); plan() };
panel('code'); show(true);
requestAnimationFrame(tick);
}
