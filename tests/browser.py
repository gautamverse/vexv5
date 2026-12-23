# Usage: python3 browser.py   (needs: pip install playwright). Opens index.html from disk with the network blocked.
import pathlib, re
from playwright.sync_api import sync_playwright
U = (pathlib.Path(__file__).resolve().parent.parent/'index.html').as_uri(); OUT = pathlib.Path('/tmp')
bad = 0
def ok(n, c, d=''):
    global bad; bad += (not c); print('PASS' if c else 'FAIL', n, d)
with sync_playwright() as p:
    b = p.chromium.launch(); cx = b.new_context(viewport={'width':1360,'height':900}, offline=True); errs = []
    cx.grant_permissions(['clipboard-read','clipboard-write'])
    pg = cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(U, wait_until='domcontentloaded'); pg.wait_for_timeout(400)
    say = lambda: pg.inner_text('#say'); T = lambda: pg.get_attribute('#bot','transform')
    def keys(ks, t=800):
        for k in ks: pg.keyboard.down(k)
        pg.wait_for_timeout(t); s = say()
        for k in ks: pg.keyboard.up(k)
        pg.wait_for_timeout(250); return s
    ang = lambda: float(re.search(r'rotate\(([-\d.]+)', T())[1])
    ok('forward', 'Both sides forward' in keys('wi')); ok('back', 'Both sides backward' in keys('sk')); ok('spin', 'spins in place' in keys('wk')); ok('one side', 'Only the left' in keys('w'))
    go = lambda h: (pg.evaluate(f"location.hash='{h}'"), pg.wait_for_timeout(150))
    go('bench'); pg.click('#reset'); pg.click('#roll'); pg.wait_for_timeout(1700)
    t = pg.inner_text('#brain'); ok('checker healthy', t.count('type -')==2 and t.count('type ')==4); ok('hand roll does not turn robot', ang()==0, str(ang()))
    pg.click('#reset'); pg.click('#roll'); pg.wait_for_timeout(200); pg.click('#center'); a = T(); pg.wait_for_timeout(400); ok('Stop ends the hand roll', a==T() and 'rolling' not in say())
    pg.click('#cab0'); pg.click('#roll'); pg.wait_for_timeout(1600); ok('unplugged motor missing from list', 'Port  9' not in pg.inner_text('#brain'))
    pg.click('#cab0'); ok('old result cleared after plugging in', pg.inner_text('#brain').count('did not turn')==4)
    pg.click('#cab0'); ok('one missing motor: side still moves', 'only one of its motors' in keys('wi')); pg.click('#cab1'); ok('both missing: side dead', 'not moving' in keys('wi')); pg.click('#reset')
    pg.click('#sign0'); ok('fighting pair', 'fighting' in keys('wi')); pg.click('#reset')
    pg.select_option('#code1','9'); ok('duplicate port warning', 'twice' in pg.inner_text('#dup')); pg.click('#reset')
    pg.keyboard.down('w'); pg.wait_for_timeout(200); pg.click('#center'); pg.keyboard.down('w'); pg.wait_for_timeout(250); ok('held key does not restart after Stop', pg.inner_text('#vL')=='0'); pg.keyboard.up('w')
    pg.keyboard.down('w'); pg.wait_for_timeout(150); pg.evaluate("dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(100); ok('leaving the page stops it', pg.inner_text('#vL')=='0'); pg.keyboard.up('w')
    go('lab'); pg.click('[data-pow="0"]'); a=T(); s=keys('wi'); ok('POWER 0: nothing moves', a==T() and 'POWER is 0' in s); pg.click('[data-pow="40"]'); pg.keyboard.down('w'); pg.wait_for_timeout(100); ok('POWER 40 shows 40', pg.inner_text('[data-v="a"]')=='40'); pg.keyboard.up('w'); pg.click('[data-pow="127"]')
    for m in ('tank','arcade'):
        for s in ('1','2'):
            pg.click(f'[data-mode={m}]'); pg.click(f'[data-stage="{s}"]'); pg.click('#copydrive'); f={'tank1':'2-tank-motors','arcade1':'3-arcade-motors','tank2':'4-tank-lemlib','arcade2':'5-arcade-lemlib'}[m+s]
            ok('copied code = sample file '+f, pg.evaluate('navigator.clipboard.readText()').replace('\r','')==(pathlib.Path(__file__).resolve().parent.parent/f'sample-code/{f}.cpp').read_text())
            ok('drives '+m+s, 'Both sides forward' in keys('w' if m=='arcade' else 'wi'))
    go('bench')
    pg.click('#mybug'); s = keys('wi'); ok("my robot's problem: right side fights, left side moves", 'two right motors are fighting' in s, s); pg.screenshot(path=OUT/'bug.png')
    pg.click('#roll'); pg.wait_for_timeout(1500); ok('checker shows the fix', 'type -19' in pg.inner_text('#brain')); pg.click('#sign3'); ok('one flipped sign fixes it', 'Both sides forward' in keys('wi'))
    fixed = 0; P = [9, 10, 18, 19]
    for i in range(25):   # repair using only what the page shows
        pg.click('#break'); pg.click('#roll'); pg.wait_for_timeout(700); txt = pg.inner_text('#brain')
        for j in range(4):
            if 'Plug in' in pg.inner_text(f'#cab{j}'): pg.click(f'#cab{j}')
        pg.click('#roll'); pg.wait_for_timeout(700); txt = pg.inner_text('#brain')
        for j in range(4):
            line = [l for l in txt.split('\n') if l.startswith(f'Port {P[j]:>2}')][0]
            if 'did not turn' in line: pg.click('#tightL' if j<2 else '#tightR')
        pg.click('#roll'); pg.wait_for_timeout(700); txt = pg.inner_text('#brain')
        for j in range(4):
            line = [l for l in txt.split('\n') if l.startswith(f'Port {P[j]:>2}')][0]
            if pg.input_value(f'#code{j}')!=str(P[j]): pg.select_option(f'#code{j}', str(P[j]))
            if ('type -' in line) != ('Remove' in pg.inner_text(f'#sign{j}')): pg.click(f'#sign{j}')
        pg.click('#center'); fixed += 'Both sides forward' in keys('w', 350)
    ok('25 random breakdowns all repaired from the clues', fixed==25, str(fixed)); ok('five missions', pg.locator('#missions .done').count()==5)
    # every branch of the repair guide
    go('fix'); seen=set(); paths=0
    def walk(path):
        global paths
        pg.evaluate("document.querySelector('#tree [data-go=a]')?.click()")
        while pg.locator('#tree [data-back]').count(): pg.click('#tree [data-back]')
        for i in path: pg.locator('#tree [data-go]').nth(i).click()
        q = pg.inner_text('#tree .q'); seen.add(q)
        if 'Start over' in pg.inner_text('#tree'): return 1
        return sum(walk(path+[i]) for i in range(pg.locator('#tree [data-go]').count()))
    n = walk([]); ok('every repair path reaches an answer', n>10, f'{n} paths, {len(seen)} screens')
    good = {0:['-11, -12',' - 11 ,-12'],1:['pros::MotorGroup rightMotors({9, 10});','pros::MotorGroup  rightMotors( { 9,10 } ) ;','pros::MotorGroup rightMotors({9, 10}, pros::MotorGearset::green);'],2:['leftMotors.move(leftY);'],3:['chassis.tank(leftY, rightY);'],4:['-11, 12']}
    wrong = {0:['11, 12','-11 -12','-12'],1:['pros::MotorGrouprightMotors({9,10});','pros::MotorGroup rightMotors({9, 10})','pros::MotorGroup rightMotors({10, 9, 9});','pros::MotorGroup rightmotors({9, 10});','pros::MotorGroup rightMotors({-9, 10});'],2:['leftMotors.move(lefty);','leftMotors move(leftY);'],3:['chassis.tank(rightY, leftY);','chassis.tank(leftY rightY);'],4:['-11, -12','11, 12','11, -12']}
    go('type')
    for d,w in ((good,True),(wrong,False)):
        for i in d:
            for v in d[i]:
                pg.fill(f'#ex{i}', v); pg.click(f'#ck{i}'); k = 'ok' in pg.get_attribute(f'#fb{i}','class'); ok(('accepts ' if w else 'rejects ')+v, k==w, '' if w else '-> '+pg.inner_text(f'#fb{i}'))
    # the step-by-step path: every step, every "It didn't work", all the way to the end
    go('setup'); steps = 0
    for g, n in (('setup',6),('check',12),('drive',5),('arm',6),('auto',6)):
        for i in range(n):
            ok(f'{g} step {i+1}', f'Step {i+1} of {n}' in pg.inner_text('#wt') and pg.evaluate('location.hash')=='#'+g, pg.inner_text('#wt'))
            pg.click('#stuck'); assert len(pg.inner_text('#tip'))>20; pg.click('#did'); pg.wait_for_timeout(150)
    ok('path ends at the score page', pg.evaluate('location.hash')=='#score'); ok('path shows all done', pg.inner_text('#way').count('✓')==6, pg.inner_text('#way').replace('\n',' '))
    go('arm'); pg.click('[data-to="3"]'); pg.click('[data-full="tank"]'); ok('copies the whole-robot sample', pg.evaluate('navigator.clipboard.readText()')==(pathlib.Path(__file__).resolve().parent.parent/'sample-code/7-whole-robot-tank.cpp').read_text())
    def hold(i, t):
        pg.locator(i).scroll_into_view_if_needed(); pg.hover(i); pg.mouse.down(); pg.wait_for_timeout(t); x = pg.inner_text('#asay'); pg.mouse.up(); return x
    ok('lift stops at LIFT_TOP', 'Lift 200 of 200. It stopped' in hold('#bL1', 1300)); pg.wait_for_timeout(100); ok('lift holds', 'Holding' in pg.inner_text('#asay')); pg.screenshot(path=OUT/'arm.png', full_page=True); ok('lift comes down', 'All the way down' in hold('#bL2', 1300)); ok('claw closes', 'Closing' in hold('#bR1', 300))
    pg.check('#lbad'); ok('lift motors fighting', 'Lift 0' in hold('#bL1', 500)); pg.uncheck('#lbad')
    go('drive'); pg.click('[data-to="0"]'); pg.click('[data-code="1tank"]'); ok('wizard copies the tank sample', pg.evaluate('navigator.clipboard.readText()')==(pathlib.Path(__file__).resolve().parent.parent/'sample-code/2-tank-motors.cpp').read_text())
    go('check')
    for i,(pt,d) in enumerate([('9','b'),('10','f'),('18','f'),('19','b')]): pg.select_option(f'#mp{i}',pt); pg.select_option(f'#md{i}',d)
    pl = pg.inner_text('#plan'); ok('my robot plan', 'type -9 in leftMotors' in pl and 'type 10 in leftMotors' in pl and 'type -19 in rightMotors' in pl and 'All four' in pl); ok('practice robot unchanged', pg.input_value('#code0')=='9')
    pg.select_option('#mp1','11'); ok('port 11 warning', 'crossed out' in pg.inner_text('#plan')); pg.select_option('#mp1','9'); ok('my robot duplicate caught', 'written twice' in pg.inner_text('#plan') and 'All four' not in pg.inner_text('#plan')); pg.select_option('#mp1','10'); go('drive'); pg.click('[data-to="1"]'); ok('plan shows inside the drive step', 'type -9' in pg.inner_text('#plan2'))
    pg.reload(wait_until='domcontentloaded'); pg.wait_for_timeout(300); ok('answers survive refresh', pg.input_value('#mp0')=='9' and 'Step 1 of 5' in pg.inner_text('#wt') and pg.inner_text('#way').count('✓')==6 and pg.locator('#missions .done').count()==5)
    imgs = set()
    for g in ('setup','check','arm'):
        go(g)
        for i in range(6):
            pg.click(f'[data-to="{i}"]'); pg.wait_for_timeout(120)
            for s, w in pg.evaluate("[...document.querySelectorAll('#wiz img')].map(i=>[i.src,i.naturalWidth])"): assert w > 0, s; imgs.add(s)
    ok('pictures load', len(imgs)==6, str(len(imgs)))
    # version 6: lift guide, practice field, score page, commands
    go('liftfix'); n = 0; ends = set()
    def lift(path):
        while pg.locator('#tree [data-back]').count(): pg.click('#tree [data-back]')
        if 'Start over' in pg.inner_text('#tree') and path == []: pg.click('#tree [data-go]')
        for i in path: pg.locator('#tree [data-go]').nth(i).click()
        if 'Start over' in pg.inner_text('#tree'): ends.add(pg.inner_text('#tree .q')); return 1
        return sum(lift(path+[i]) for i in range(pg.locator('#tree [data-go]').count()))
    n = lift([]); ok('every lift path reaches an answer', n > 12, f'{n} paths, {len(ends)} answers'); ok('lift guide title', 'Lift' in pg.inner_text('#fixh')); go('fix'); ok('dead-side guide comes back', 'One side' in pg.inner_text('#fixh') and 'safe to work on' in pg.inner_text('#tree .q'))
    go('field'); pg.select_option('#ffast','4')
    def field(code, t=1500): pg.fill('#fcode', code); pg.click('#fgo'); pg.wait_for_timeout(t); return pg.inner_text('#fmsg')
    S = 'chassis.setPose(-60, -5, 90);\n'
    ok('field: no moves yet', 'no moves' in field(S, 500)); ok('field: bad line is named', 'Line 2' in field(S+'chassis.movetoPoint(0, 0, 2000);', 200) and 'moveToPoint' in pg.inner_text('#fmsg'), pg.inner_text('#fmsg')); ok('field: missing semicolon', 'semicolon' in field(S+'clawOpen()', 200))
    ok('field: first goal', 'Make it drive' in field(S+'chassis.moveToPoint(-36, -5, 3000);')); ok('field: bump is explained', 'Bump' in (field(S+'chassis.moveToPoint(0, 0, 3000);', 2500), pg.inner_text('#flog'))[1])
    pg.fill('#fcode', S); pg.locator('[data-chip="4"]').click(); ok('field: buttons add a line', pg.input_value('#fcode').endswith('liftTo(200);\n')); q = pg.locator('#fmap').bounding_box(); pg.mouse.click(q['x']+q['width']/2, q['y']+q['height']/2); ok('field: tapping the middle gives 0, 0', 'x 0, y 0' in pg.inner_text('#ftapt').replace('-0','0'), pg.inner_text('#ftapt')); pg.click('#fdrive'); ok('field: Drive here adds a line', 'chassis.moveToPoint(0, 0, 4000);' in pg.input_value('#fcode').replace('-0','0'))
    pg.fill('#fcode', S+'flipToggle();'); pg.click('#fcopy'); ok('field: copy marks what he must build', '// flipToggle();' in pg.evaluate('navigator.clipboard.readText()'))
    go('score'); pg.evaluate("for(const [i,v] of [['sy',10],['st',5]]){document.getElementById(i).value=v;document.getElementById(i).dispatchEvent(new Event('input'))}"); ok('score: ten yellow pins and parked is 108', pg.inner_text('#stot')=='108' and pg.inner_text('#stime')=='53')
    go('lemlib'); ok('all LemLib commands listed', pg.locator('.lem').count()==30, str(pg.locator('.lem').count()))
    go('auto')
    for k,(w,f) in enumerate([('where','10-where-am-i'),('tune','11-tune-my-moves'),('auto','12-autonomous-practice')]):
        pg.click(f'[data-to="{k+1}"]'); pg.click(f'[data-file="{w}"]'); ok('copies '+f, pg.evaluate('navigator.clipboard.readText()')==(pathlib.Path(__file__).resolve().parent.parent/f'sample-code/{f}.cpp').read_text())
    go('load'); pg.click('#loadcmd'); ok('load page copies the command', pg.evaluate('navigator.clipboard.readText()')=='pros mu --slot 8 --after none')
    go('check'); pg.click('[data-to="3"]'); pg.click('[data-copy="up"]'); ok('test step copies the same command', pg.evaluate('navigator.clipboard.readText()')=='pros mu --slot 8 --after none'); pg.click('[data-to="6"]'); ok('guide shows the real controller screen', 'L1 L2 R1 R2 Up Down' in pg.inner_text('.step'))
    go('arm'); pg.click('[data-to="2"]'); pg.click('[data-test]'); ok('copies the Robot Test', pg.evaluate('navigator.clipboard.readText()')==(pathlib.Path(__file__).resolve().parent.parent/'sample-code/0-robot-test.cpp').read_text())
    ok('ready-made project holds the Robot Test', (pathlib.Path(__file__).resolve().parent.parent/'practice-bot/src/main.cpp').read_text()==(pathlib.Path(__file__).resolve().parent.parent/'sample-code/0-robot-test.cpp').read_text())
    miss = set()
    for v in ('lab','bench','fix','setup','check','drive','arm','mine','type','yours','words','rules','auto','field','score','lemlib','liftfix','load'):
        go(v); ok('view '+v, pg.locator('section:visible').count()>=1, f"{len(pg.inner_text('body').split())} words, {pg.evaluate('document.documentElement.scrollHeight')} px tall")
        miss |= set(pg.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].map(a=>a.hash.slice(1)).filter(x=>!VIEWOK(x))".replace('VIEWOK(x)',"['lab','bench','fix','setup','check','drive','arm','mine','type','yours','words','rules','auto','field','score','lemlib','liftfix','load'].includes(x)")))
        if v not in ('mine','words'): ok('opens at the top: '+v, pg.evaluate('scrollY')==0)
        pg.screenshot(path=OUT/f'v_{v}.png', full_page=True)
    ok('links inside the page work', not miss, str(miss))
    # Live view: pretend robots, then a fake USB port that sends packets made by PROS's own code
    lv = cx.new_page(); lv.on('pageerror', lambda e: errs.append(str(e))); lv.goto(U.replace('index','live')); lv.select_option('#demo','ok'); lv.wait_for_timeout(900); ok('live view healthy', lv.locator('.bad').count()==0 and lv.locator('.c').count()==6 and lv.locator('.fine').count()==1)
    lv.select_option('#demo','sign'); lv.wait_for_timeout(900); ok('doctor names the stuck side', 'Ports 18 and 19 push' in lv.inner_text('#list'), lv.inner_text('#msg')); lv.screenshot(path=OUT/'live.png')
    pk = pathlib.Path(__file__).parent/'packets'
    for f, want in (('checker','type -19'),('fight','Ports 18 and 19'),('doctor','Ports 18 and 19 pull against each other')):
        lv.reload(); lv.evaluate('''d=>{const p={open:async()=>{},close:async()=>{},readable:null};p.readable=new ReadableStream({start(c){let n=0;const t=setInterval(()=>{for(let i=0;i<d.length;i+=7)c.enqueue(new Uint8Array(d.slice(i,i+7)));if(++n>60)clearInterval(t)},50)}});Object.defineProperty(navigator,'serial',{value:{requestPort:async()=>p},configurable:true})}''', list((pk/(f+'.bin')).read_bytes()))
        lv.click('#con'); lv.wait_for_timeout(1500); ok('live view reads real PROS packets: '+f, want in lv.inner_text('main'), lv.inner_text('#msg')[:60])
    lv.set_viewport_size({'width':390,'height':800}); ok('live view fits a phone', lv.evaluate('document.documentElement.scrollWidth')==390)
    c2 = b.new_context(viewport={'width':390,'height':800}, has_touch=True, is_mobile=True, offline=True, color_scheme='dark'); m = c2.new_page(); m.on('pageerror', lambda e: errs.append(str(e)))
    m.goto(U, wait_until='domcontentloaded'); m.wait_for_timeout(400); wide = []
    for v in ('lab','bench','fix','setup','check','drive','arm','auto','field','score','lemlib','liftfix','load','type','yours','rules'):
        m.evaluate(f"location.hash='{v}'"); m.wait_for_timeout(150)
        for k in range(m.locator('[data-to]:visible').count() if v in ('setup','check','drive','arm','auto') else 1):
            if v in ('setup','check','drive','arm','auto'): m.click(f'[data-to="{k}"]'); m.wait_for_timeout(60)
            if m.evaluate('document.documentElement.scrollWidth')>390: wide.append((v,k))
        m.screenshot(path=OUT/f'm_{v}.png', full_page=True)
    ok('phone: no sideways scroll on any page or step', not wide, str(wide)); m.evaluate("location.hash='lab'"); m.wait_for_timeout(200)
    bx = m.locator('#padL').bounding_box(); m.locator('#padL').scroll_into_view_if_needed(); bx = m.locator('#padL').bounding_box(); cd = c2.new_cdp_session(m); x=bx['x']+bx['width']/2; y=bx['y']+bx['height']/2
    cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]}); cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-50}]}); m.wait_for_timeout(200); v=int(m.inner_text('#vL')); cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); m.wait_for_timeout(100)
    ok('phone: touch drives and letting go stops', v>90 and m.inner_text('#vL')=='0', str(v))
    ok('no page errors', not errs, str(errs)); print('FAILED' if bad else 'ALL PASSED', bad)
