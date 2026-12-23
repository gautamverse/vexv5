# Uses the Learn page like a student does: every lesson, wrong code, steps, sticks, buttons, reader and quiz. Run: python3 learn-browser.py [folder for pictures]
import sys, pathlib
from playwright.sync_api import sync_playwright
H = pathlib.Path(__file__).resolve().parent.parent; OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None; bad = 0
def ok(n, c, d=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', n, '' if c else d, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(); err = []
    c = b.new_context(viewport={'width': 1360, 'height': 900}, offline=True); pg = c.new_page(); pg.on('pageerror', lambda e: err.append(str(e)))
    pg.goto((H / 'learn.html').as_uri(), wait_until='domcontentloaded'); N = pg.evaluate('LEARN.LESSONS.length'); ok('32 lessons', N == 32); pg.select_option('#pace', '60')
    T = lambda: pg.inner_text('#now')
    pg.click('#run'); pg.wait_for_timeout(500); ok('first run explains what is next', 'change it' in T(), T()); ok('Brain shows the words', 'Hello robot!' in pg.inner_text('#scr'))
    fails = []
    for i in range(N):
        pg.click(f'[data-l="{i}"]'); L = pg.evaluate(f'(({{t,ans,live,pad,hold,sticks,buttons,guess}})=>({{t,ans,live,pad,hold,sticks,buttons,r:guess.r}}))(LEARN.LESSONS[{i}])'); pg.click(f'[data-g="{L["r"]}"]')
        if 'Yes!' not in pg.inner_text('#gwhy'): fails.append(L['t'] + ' guess')
        pg.fill('#src', L['ans']); pg.click('#run')
        if L['live']:
            pg.wait_for_timeout(1300)
            if L.get('sticks'): pg.evaluate("document.querySelectorAll('[data-ax]').forEach(i=>{i.value=110;i.dispatchEvent(new Event('input'))})")
            if L.get('hold'): x = pg.locator(f'[data-b="{L["hold"][0]}"]').bounding_box(); pg.mouse.move(x['x'] + 9, x['y'] + 9); pg.mouse.down()
        try: pg.wait_for_function("document.getElementById('now').className==='win'", timeout=16000)
        except Exception: fails.append(L['t'] + ' ' + T())
        if L.get('hold'): pg.mouse.up()
        if i in (4, 18, 30) and OUT: pg.screenshot(path=OUT / f'learn{i}.png')
    ok('every answer wins its lesson on the page', not fails, str(fails)); ok('all 32 are ticked', pg.locator('.grp .done').count() == 32); pg.reload(); ok('ticks and code stay after closing the page', pg.locator('.grp .done').count() == 32)
    pg.select_option('#pace', '60'); pg.click('[data-l="5"]'); pg.click('#again'); pg.click('#step'); pg.wait_for_timeout(200); ok('step 1 stops on line 1', pg.inner_text('#view li.on').startswith('1') and 'Line 1' in T()); pg.click('#step'); pg.wait_for_timeout(200); ok('step 2 shows the box with 40', pg.inner_text('.bx b') == '40', pg.inner_text('#boxes')); pg.click('#step'); pg.wait_for_timeout(200); ok('step 3 shows the box with 50', pg.inner_text('.bx b') == '50'); pg.click('#step'); pg.wait_for_timeout(300); ok('last step finishes', 'change it' in T(), T())
    ok('the code can be changed right after a run', pg.is_visible('#src')); pg.fill('#src', 'int speed = 4\nspeed = 5;'); pg.click('#run'); ok('a mistake names the line in red', pg.inner_text('#view li.bad').startswith('1') and 'semicolon' in T()); pg.click('#view li'); ok('tapping the red line lets you fix it', pg.is_visible('#src')); pg.click('#hint'); ok('hint shows', pg.is_visible('#hintt')); pg.click('#ans'); ok('answer shows', '25' in pg.input_value('#src'))
    pg.click('[data-l="0"]'); pg.fill('#src', '<img src=x onerror=alert(1)>'); pg.click('#run'); ok('odd text is only text', pg.locator('#view img, #now img, #means img').count() == 0)
    pg.click('#view li'); pg.fill('#src', 'if (true) {'); pg.focus('#src'); pg.keyboard.press('Control+End'); pg.keyboard.press('Enter'); ok('Enter after { moves in', pg.input_value('#src').endswith('\n    ')); pg.fill('#src', 'while (true) { int a = 1; }'); pg.click('#run'); pg.wait_for_timeout(4500); ok('endless loop is caught', 'never rests' in T(), T())
    pg.click('[data-tab="read"]'); empty = []; odd = []
    for i in range(9):
        pg.select_option('#prog', str(i))
        for x in pg.evaluate("[...document.querySelectorAll('#rl button:not([disabled])')].map(b=>{b.click();const t=document.querySelector('#rx p').textContent;const bad=[...document.querySelectorAll('#chips button')].filter(w=>{w.click();return document.getElementById('wm').textContent.length<8}).length;return [b.textContent,t,bad]})"):
            if len(x[1]) < 5: empty.append(x[0])
            if x[2]: odd.append(x[0])
    ok('every line of 9 programs has an explanation', not empty, str(empty[:4])); ok('every word has one too', not odd, str(odd[:4]))
    pg.select_option('#prog', '4'); pg.click('#quiz'); tot = 0
    for i in range(12):
        o = pg.locator('[data-q]'); tot += o.count() == 3 and len(set(o.all_inner_texts())) == 3; o.nth(i % 3).click(); pg.click('#more')
    ok('quiz: 12 questions, each with 3 different choices', tot == 12); ok('quiz keeps score', 'out of 12' in pg.inner_text('#rx'))
    if OUT: pg.click('#quiz'); pg.click('#rl button:not([disabled]) >> nth=30'); pg.screenshot(path=OUT / 'read.png')
    pg.click('.top a'); ok('link back to the lab', 'index.html' in pg.url); ok('lab links to the lessons', pg.locator('header a[href="learn.html"]').count() == 2)
    m = b.new_context(viewport={'width': 390, 'height': 800}, offline=True, color_scheme='dark', has_touch=True).new_page(); m.on('pageerror', lambda e: err.append(str(e))); m.goto((H / 'learn.html').as_uri(), wait_until='domcontentloaded'); wide = []
    for i in range(N): m.click(f'[data-l="{i}"]'); wide += [i] if m.evaluate('document.documentElement.scrollWidth') > 390 else []
    ok('phone: nothing sticks out', not wide, str(wide)); m.click('[data-l="19"]')
    a, z = m.locator('#run').bounding_box(), m.locator('#task').bounding_box(); f = m.locator('#floor').bounding_box(); ok('phone: robot is between Run and the task', a['y'] < f['y'] < z['y'])
    if OUT: m.screenshot(path=OUT / 'phone.png', full_page=True)
    m.click('[data-tab="read"]'); ok('phone: reader fits', m.evaluate('document.documentElement.scrollWidth') <= 390)
    ok('no page errors', not err, str(err[:3])); b.close()
print('SOME FAILED' if bad else 'ALL PASSED'); sys.exit(bad > 0)
