// The practice field page, the score page and the LemLib command list.
{
const $ = id => document.getElementById(id), F = window.FIELD, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('lab-' + k)) ?? d } catch { return d } }, set = (k, v) => { try { localStorage.setItem('lab-' + k, JSON.stringify(v)) } catch {} };
const START = '// The robot starts here, looking right.\nchassis.setPose(-60, -5, 90);\n\n// Write your moves under this line.\n';
const GOALS = [
  ['Make it drive', 'Use moveToPoint to drive about 24 inches to the right. The robot starts at x -60, so what is 24 more?', r => r.x > -40 && r.moved],
  ['Make it turn', 'Drive somewhere, then use turnToHeading to look up. Up is 0.', r => r.cmds.some(c => c.k.startsWith('turn')) && r.moved],
  ['8 points', 'End with any part of the robot inside the white diamond in the middle.', (r, s) => s.total >= 8],
  ['18 points', 'You start with a pin in the claw, yellow side up. Put it on the middle goal and stay there. The lift has to be up first: try liftTo(200).', (r, s) => s.total >= 18],
  ['28 points', 'Get one more yellow pin to count. Way 1: stack a cup and then a pin on the middle goal. Way 2: use a goal near a wall, but flip that wall\'s Toggle first.', (r, s) => s.total >= 28],
  ['48 points', 'Make every trip short. Pick the pin closest to the next goal.', (r, s) => s.total >= 48],
  ['100 points', 'The big one. Every goal with one yellow pin is only 98, so you need to stack: pin, cup, pin.', (r, s) => s.total >= 100]];
const won = new Set(get('auto', []));
const C = { red: '#e0382f', blue: '#2f7de0', yellow: '#ffd23f', black: '#15171c' }, sx = x => x + 78, sy = y => 78 - y;
let run = null, playing = false, speed = 1, last = 0, best = get('best', 0);
// ---------- drawing ----------
function scene(r) {
  const pin = (x, y, up, k = 1) => `<circle cx="${sx(x)}" cy="${sy(y)}" r="${2 * k}" fill="${C[up]}" stroke="#15171c" stroke-width=".5"/>`, cup = (x, y) => `<circle cx="${sx(x)}" cy="${sy(y)}" r="3" fill="#6d737d" stroke="#fff" stroke-width=".5"/>`;
  let g = '';
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) g += `<rect x="${6 + i * 24}" y="${6 + j * 24}" width="24" height="24" fill="var(${(i + j) % 2 ? '--tile' : '--tile2'})"/>`;
  g += '<path d="M78 54L102 78L78 102L54 78ZM18 18L66 66M20 16L68 64M138 18L90 66M18 138L66 90M138 138L90 90M136 140L88 92" fill="none" stroke="#fff" stroke-width="1"/>';
  for (const k in r.toggles) { const t = r.toggles[k], v = k === 'W' || k === 'E'; g += `<rect x="${sx(t.x) - (v ? 2 + (k === 'W' ? 2 : -2) : 13)}" y="${sy(t.y) - (v ? 13 : 2 + (k === 'N' ? 2 : -2))}" width="${v ? 4 : 26}" height="${v ? 26 : 4}" fill="${C[t.c]}" stroke="#15171c" stroke-width=".5"/>` }
  for (const [a, b] of [[-48, 48], [-24, 24], [24, -24], [48, -48]]) g += `<g opacity=".75"><path d="M${sx(a)} ${sy(b) - 7}V${sy(b)}M${sx(a)} ${sy(b)}H${sx(a) + 7}" stroke="${C.blue}" stroke-width="2.6"/><path d="M${sx(a)} ${sy(b)}V${sy(b) + 7}M${sx(a) - 7} ${sy(b)}H${sx(a)}" stroke="${C.red}" stroke-width="2.6"/><circle cx="${sx(a)}" cy="${sy(b)}" r="3" fill="${C.yellow}"/></g>`;
  for (const o of r.goals) { g += `<path d="M-1.8 -4h3.6l2.2 2.2v3.6l-2.2 2.2h-3.6l-2.2 -2.2v-3.6z" transform="translate(${sx(o.x)} ${sy(o.y)})" fill="${C[o.c]}" stroke="#fff" stroke-width=".5"/>`; const top = o.stack[o.stack.length - 1]; if (top) g += (top.t === 'cup' ? cup(o.x, o.y) : pin(o.x, o.y, top.up, 1.2)) + (o.stack.length > 1 ? `<text x="${sx(o.x) + 5}" y="${sy(o.y) - 4}" font-size="6" fill="#fff" stroke="#15171c" stroke-width="1.2" paint-order="stroke" font-weight="700">${o.stack.length}</text>` : '') }
  for (const o of r.things) g += o.t === 'cup' ? cup(o.x, o.y) : pin(o.x, o.y, o.up);
  if (r.trail.length > 1) g += `<path d="M${r.trail.map(p => sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('L')}" fill="none" stroke="${C.yellow}" stroke-width="1" stroke-linejoin="round"/>`;
  const w = 1.2 + r.open * 2, hi = r.lift / 800;
  return g + `<g id="fbot" transform="translate(${sx(r.x).toFixed(2)} ${sy(r.y).toFixed(2)}) rotate(${r.a.toFixed(1)})"><rect x="-7.5" y="-7.5" width="15" height="15" rx="1" fill="#e8eaed" stroke="#15171c" stroke-width=".6"/><rect x="-7.5" y="-7" width="2.4" height="14" fill="${C.red}"/><rect x="5.1" y="-7" width="2.4" height="14" fill="${C.blue}"/><rect x="-3.6" y="4.6" width="7.2" height="1.6" fill="#b9bdc4"/><rect x="-3.6" y="4.6" width="${7.2 * hi}" height="1.6" fill="#0b7a3b"/><path d="M${-w} -5L${-w} -11.5M${w} -5L${w} -11.5" stroke="#15171c" stroke-width="1.3"/>${r.held ? `<circle cx="0" cy="-10" r="2" fill="${r.held.t === 'cup' ? '#6d737d' : C[r.held.up]}" stroke="#15171c" stroke-width=".5"/>` : ''}</g>`;
}
function paint() {
  const r = run || preview(); $('fmap').innerHTML = scene(r);
  const s = r.score(); $('fscore').textContent = s.total; $('ftime').textContent = (r.ms / 1000).toFixed(1);
  $('fparts').textContent = `Parked ${s.park} + yellow pins ${s.yellow} + red and blue pins ${s.color}` + (s.idle ? `. ${s.idle} pin${s.idle > 1 ? 's do' : ' does'} not count yet: ${r.goals[0].stack.some(p => p.up === 'yellow') && !s.park ? 'end in the diamond' : 'flip that Toggle, or use the right color'}.` : '');
  const l = run ? run.log.slice(-4) : []; $('flog').innerHTML = l.map(x => `<li class="${x.bad ? 'oops' : ''}">${(x.t / 1000).toFixed(1)}s: ${esc(x.m)}</li>`).join('');
}
let pv = null; function preview() { if (!pv) { pv = new F.Run([], 0); try { const c = F.read($('fcode').value)[0]; if (c && c.k === 'setPose') [pv.x, pv.y, pv.a] = c.a } catch {} } return pv }
function mine() { $('fgoals').innerHTML = GOALS.map((g, i) => `<li class="${won.has(i) ? 'done' : ''}"><b>${g[0]}.</b> ${g[1]}</li>`).join(''); $('fbest').textContent = best }
function hint(m, bad) { $('fmsg').textContent = m; $('fmsg').classList.toggle('oops', !!bad) }
// ---------- running ----------
function start() {
  let c; try { c = F.read($('fcode').value) } catch (e) { if (!e.line) throw e; run = null; playing = false; pv = null; paint(); hint(`Line ${e.line}: ${e.msg}`, true); mark(e.line); return }
  if (!c.length || c[0].k !== 'setPose') return hint('The first line should be chassis.setPose, so the robot knows where it starts.', true);
  run = new F.Run(c, $('freal').checked ? 1 : 0); run.x0 = c[0].a[0]; run.y0 = c[0].a[1]; playing = true; last = 0; hint('Running. Watch the robot, then look at the notes.'); requestAnimationFrame(loop); $('fgo').textContent = 'Run it again';
}
function mark(n) { const t = $('fcode'), l = t.value.split('\n'), a = l.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); t.focus({ preventScroll: true }); t.setSelectionRange(a, a + l[n - 1].length) }
function finish() {
  playing = false; const s = run.score(); run.moved = Math.hypot(run.x - run.x0, run.y - run.y0) > 15; const fresh = GOALS.map((g, i) => i).filter(i => !won.has(i) && GOALS[i][2](run, s));
  fresh.forEach(i => won.add(i)); set('auto', [...won]); if (s.total > best) set('best', best = s.total); mine();
  const next = GOALS.findIndex((g, i) => !won.has(i));
  hint(run.cmds.length < 2 ? 'The robot has no moves yet. Tap a button below, or type a line.' : (fresh.length ? `You did it: ${GOALS[fresh[fresh.length - 1]][0]}! ` : `Done. ${s.total} points. `) + (next < 0 ? 'You finished every goal.' : 'Next goal: ' + GOALS[next][0] + '.'));
}
function loop(t) {
  if (!playing) return; const dt = last ? Math.min(60, t - last) : 16; last = t;
  for (let i = 0; i < Math.round(dt * speed / 10) && !run.over; i++) run.step(); paint(); if (run.over) finish(); else requestAnimationFrame(loop);
}
// ---------- writing lines ----------
function add(s) { const t = $('fcode'); t.value = t.value.replace(/\n*$/, '\n') + s + '\n'; t.scrollTop = t.scrollHeight; changed() }
function changed() { set('fcode', $('fcode').value); playing = false; run = null; pv = null; paint() }
const CHIPS = [['Drive to a spot', 'chassis.moveToPoint(-36, -5, 3000);'], ['Turn to an angle', 'chassis.turnToHeading(0, 2000);'], ['Look at a spot', 'chassis.turnToPoint(0, 0, 2000);'], ['Wait for the move', 'chassis.waitUntilDone();'], ['Lift', 'liftTo(200);'], ['Open claw', 'clawOpen();'], ['Close claw', 'clawClose();'], ['Flip a Toggle', 'flipToggle();'], ['Wait a bit', 'pros::delay(500);']];
$('fchips').innerHTML = CHIPS.map((c, i) => `<button data-chip="${i}">${c[0]}</button>`).join('');
$('fchips').onclick = e => { const b = e.target.closest('[data-chip]'); if (b) { add(CHIPS[b.dataset.chip][1]); hint('Added at the bottom. Now change the numbers to the ones you want.') } };
$('fcode').value = get('fcode', START); $('fcode').oninput = changed;
$('fgo').onclick = start; $('fstop').onclick = () => { if (playing) { playing = false; hint('Stopped.') } else { run = null; pv = null; paint(); hint('Back at the start.') } };
$('ffast').onchange = e => speed = +e.target.value;
$('fclear').onclick = () => { if ($('fclear').dataset.sure) { $('fcode').value = START; changed(); hint('Fresh start.'); delete $('fclear').dataset.sure; $('fclear').textContent = 'Erase my code' } else { $('fclear').dataset.sure = 1; $('fclear').textContent = 'Really erase? Tap again'; setTimeout(() => { delete $('fclear').dataset.sure; $('fclear').textContent = 'Erase my code' }, 4000) } };
$('fcopy').onclick = async () => { const s = $('fcode').value.replace(/^(\s*)(flipToggle\(\);.*)$/gm, '$1// $2   <- you still have to build and write this one') + '\n'; try { await navigator.clipboard.writeText(s); $('fcopy').textContent = 'Copied' } catch { $('fcode').select(); $('fcopy').textContent = 'Press Ctrl C or Cmd C' } setTimeout(() => $('fcopy').textContent = 'Copy my code', 2500) };
let tap = null;
$('fmap').onclick = e => { const b = $('fmap').getBoundingClientRect(), x = Math.round((e.clientX - b.left) / b.width * 156 - 78), y = Math.round(78 - (e.clientY - b.top) / b.height * 156); if (Math.abs(x) > 72 || Math.abs(y) > 72) return; tap = [x, y]; $('ftap').hidden = false; $('ftapt').textContent = `This spot is x ${x}, y ${y}.` };
$('fdrive').onclick = () => { add(`chassis.moveToPoint(${tap[0]}, ${tap[1]}, 4000);`); hint('Added. Press Run it.') }; $('flook').onclick = () => { add(`chassis.turnToPoint(${tap[0]}, ${tap[1]}, 2000);`); hint('Added. Press Run it.') };
addEventListener('hashchange', () => { if (location.hash !== '#field') playing = false });
mine(); paint(); hint('Do the goals below in order. Goal 1 needs just one line.');
// ---------- score page ----------
function sum() {
  const y = +$('sy').value, c = +$('sc').value, p = $('sp').checked, sec = +$('st').value, total = y * 10 + c * 5 + (p ? 8 : 0), time = Math.max(0, y + c - 1) * sec + 8;
  $('syv').textContent = y; $('scv').textContent = c; $('stv').textContent = sec;
  $('stot').textContent = total; $('stime').textContent = time;
  $('smsg').textContent = time > 60 ? `That plan needs about ${time} seconds. You have 60. Make each trip faster, or place fewer pins.` : `That fits in 60 seconds with about ${60 - time} to spare.` + (y + c > 9 ? ' More than 9 pins means you must stack with cups.' : '');
}
for (const i of ['sy', 'sc', 'sp', 'st']) $(i).oninput = sum; sum();
// ---------- LemLib commands ----------
const WHEN = { now: ['Use it now', 'Driving'], auto: ['Use it for autonomous', 'Next'], extra: ['Extra', 'Later'] };
const groups = [...new Set(LEM.map(l => l[0]))];
$('lemlist').innerHTML = groups.map(g => `<h3>${g}</h3>` + LEM.filter(l => l[0] === g).map(l => `<div class="lem"><b>${l[1]}</b><span>${l[2]}<code>${esc(l[3])}</code></span><i class="w-${l[4]}">${WHEN[l[4]][0]}</i></div>`).join('')).join('');
}
