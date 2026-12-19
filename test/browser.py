"""Smoke test the built Pages site using a temporary profile and a real service worker."""
import os
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect, Error

ROOT = Path(__file__).resolve().parents[1]
PREFIX = '/Pain-is-the-integrand/'
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith(PREFIX):
            return self.send_error(404)
        self.path = self.path[len(PREFIX)-1:]
        return super().do_GET()

    def log_message(self, *args):
        pass

def portable(browser, path):
    context=browser.new_context(offline=True, viewport={'width':375,'height':812})
    t=context.new_page()
    t.set_default_timeout(7000)
    requests=[]
    errors=[]
    mock='https://portable.invalid/yixi-offline.html'
    t.on('request',lambda r: requests.append(r.url) if r.url.startswith(('http:', 'https:')) and r.url!=mock else None)
    t.on('pageerror',lambda e: errors.append(str(e)))
    t.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    try:
        t.goto(path.as_uri())
    except Error as e:
        if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e):
            raise
        # Managed Chromium may forbid file URLs. Supply just the HTML from
        # memory on a synthetic origin with all networking still disabled.
        print('file: unavailable, testing standalone bytes in memory.')
        t.route(mock,lambda route: route.fulfill(body=path.read_bytes(),content_type='text/html; charset=utf-8'))
        t.goto(mock)
    expect(t.locator('#offline')).to_have_text('離線可用')
    t.locator('[data-do=settings]').first.click()
    expect(t.locator('#aiToggle')).to_have_count(0)
    t.locator('dialog [data-do=close]').click()
    t.fill('#ans0','Last month, our school installed a book swap shelf at the entrance to the library.')
    t.fill('#ans1','Students may drop off books that they have read and take one that appeals to them.')
    t.click('[data-do=grade]')
    expect(t.locator('#grade .score')).to_contain_text('8 / 8')
    t.fill('#ans0','My cat likes to eat fish.')
    t.click('[data-do=grade]')
    expect(t.locator('#grade .score')).to_contain_text('4 / 8')
    expect(t.locator('#grade')).to_contain_text('找不到能連到原題')
    t.locator('.alignment summary').first.click()
    assert t.evaluate('document.documentElement.scrollWidth <= innerWidth')
    t.reload()
    expect(t.locator('#ans0')).to_have_value('My cat likes to eat fish.')
    assert not requests and not errors,(requests,errors)
    context.close()
    print('Portable HTML cold start, local grades and reload without networking passed.')

def exercise(browser, base):
    errors = []
    context = browser.new_context(viewport={'width':390, 'height':844}, locale='zh-TW')
    t = context.new_page()
    t.set_default_timeout(4500)
    t.on('pageerror',lambda error: errors.append(str(error)))
    t.on('pageerror',lambda error: print(error.stack))
    t.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    sel = t.locator
    def click(action, scope=''):
        sel(scope+' [data-do="'+action+'"]').first.click()
    def stored(key):
        return t.evaluate("key=>JSON.parse(localStorage.getItem('yixi.translation.v1.'+key))",key)
    def shot(name):
        if os.getenv('YIXI_SCREENSHOTS'):
            t.screenshot(path=os.path.join(os.environ['YIXI_SCREENSHOTS'],name+'.png'))

    external=[]
    t.on('request',lambda req: external.append(req.url) if not req.url.startswith(base) else None)
    t.goto(base+'#practice')
    expect(sel('#offline')).to_have_text('離線可用',timeout=12000)
    expect(sel('.titleline')).to_contain_text('共享書架')
    t.click('a[href="#featured"]')
    expect(sel('#list [role=status]')).to_have_text('共 15 組')
    click('previewBank')
    expect(sel('.bankPreview').first).to_contain_text('每週三')
    expect(sel('.bankPreview').first).not_to_contain_text('Every Wednesday')
    sel('#level').select_option('挑戰')
    expect(sel('#list .listrow')).to_have_count(5)
    click('select','#list')
    expect(sel('main')).to_have_attribute('data-page','practice')
    expect(sel('.qid')).to_have_text('#257')
    click('next','.actions')
    expect(sel('.qid')).to_have_text('#258')
    click('all')
    t.click('nav a[href="#bank"]')
    click('reset')
    click('previewBank')
    click('select','#list')
    expect(sel('main')).to_have_attribute('data-page','practice')
    expect(sel('.qid')).to_have_text('#001')
    print('Featured questions, Chinese preview and filtered navigation passed.')
    click('goal')
    sel('[data-do=saveGoal][data-i="2"]').click()
    click('tip')
    expect(sel('.segments span')).to_have_count(3)
    expect(sel('#hint0')).not_to_contain_text('our school')
    sel('#hint0 [data-do=tip]').click()
    expect(sel('#hint0')).to_contain_text('Last month')
    click('fold')
    sel('#ans0').fill('Draft in progress.')
    click('timer')
    sel('[data-do=start][data-i="6"]').click()
    context.set_offline(True)
    t.reload()
    expect(sel('#ans0')).to_have_value('Draft in progress.')
    expect(sel('#timer')).to_have_attribute('aria-label','停止計時')
    expect(sel('[data-do=tip]')).to_have_count(0)
    expect(sel('.actions [data-do=refs]')).to_be_disabled()
    click('timer')
    expect(sel('#goal')).to_contain_text('0 / 2')
    print('Offline refresh, draft, timer, hint steps and goal passed.')
    t.click('a[href="#exam-115"]')
    first='Nowadays, more and more senior high school English teachers have increased the percentage of English use in class.'
    second='They divide students into different groups based on their English ability and conduct various listening and speaking activities.'
    expect(sel('.qid')).to_have_text('#123')
    sel('#ans0').fill(first)
    sel('#ans1').fill(second.replace('various listening and ',''))
    click('grade')
    expect(sel('#grade .score')).to_contain_text('2 處待核對')
    expect(sel('#goal')).to_contain_text('1 / 2')
    shot('result')
    expect(sel('#grade .score')).to_contain_text('7 / 8')
    expect(sel('#grade .uncertain')).to_have_count(2)
    expect(sel('#grade .alignment')).to_have_count(1)
    sel('#grade .uncertain [data-v=miss]').first.click()
    expect(sel('#grade .score')).to_contain_text('1 處待核對')
    initial=stored('attempts')[0]['when']
    assert stored('attempts')[0]['score'] is None
    sel('#ans1').fill('A new draft.')
    t.reload()
    expect(sel('#ans1')).to_have_value('A new draft.')
    click('pending')
    expect(sel('#list .listrow')).to_have_count(1)
    click('inspect','#list')
    expect(sel('dialog .score')).to_contain_text('1 處待核對')
    shot('checking')
    sel('dialog .uncertain[data-open=true] [data-v=miss]').click()
    expect(sel('dialog .score')).to_contain_text('7 / 8')
    assert len(stored('attempts'))==1 and stored('attempts')[0]['when']==initial
    assert stored('attempts')[0]['score']==7 and not stored('attempts')[0]['help']
    click('close','dialog')
    expect(sel('#list .listrow')).to_have_count(0)
    t.click('nav a[href="#practice"]')
    expect(sel('#ans1')).to_have_value('A new draft.')
    print('Pending review after reload retained timestamp, grade and newer draft.')
    sel('#ans1').fill(second)
    sel('#ans0').press('Control+Enter')
    expect(sel('#grade .score')).to_contain_text('8 / 8')
    assert len(stored('attempts'))==2 and stored('attempts')[1]['help']
    assert not external,external
    print('Offline estimates, local corrections and no external requests passed.')
    t.reload()
    click('grade')
    assert len(stored('attempts'))==2
    click('retry','#grade')
    sel('#ans0').fill(first)
    sel('#ans1').fill(second)
    click('grade')
    assert len(stored('attempts'))==3 and not stored('attempts')[2]['help']
    click('keepSentence','#grade')
    assert first in sel('#nx').input_value()
    click('storeNote')
    click('keepSentence','#grade')
    click('storeNote')
    expect(sel('#ntStatus')).to_contain_text('相同')
    click('close','dialog')
    expect(sel('#grade')).to_be_visible()
    assert len(stored('notes'))==1
    sel('#refs summary').filter(has_text='意群練習').first.click()
    chunk=sel('#refs .chunks details').first
    expect(chunk.locator('p')).not_to_be_visible()
    chunk.locator('summary').click()
    expect(chunk.locator('p')).to_be_visible()
    click('next','.actions')
    expect(sel('.qid')).to_have_text('#124')
    click('save')
    click('vocabStart')
    click('vocabPick','dialog')
    expect(sel('dialog')).to_contain_text('線索與選項解析')
    click('close','dialog')
    click('settings')
    with t.expect_download() as download:
        click('export','dialog')
    path=download.value.path()
    backup=json.loads(path.read_text())
    assert backup['goal']==2 and backup['vocabSession']['answers']=={'credit':0}
    click('close','dialog')
    click('accounts')
    sel('#nickname').fill('第二個帳號')
    click('createUser')
    expect(sel('main h1')).to_have_text('個人學習')
    t.click('nav a[href="#practice"]')
    expect(sel('#goal')).to_contain_text('0 / 3')
    expect(sel('#ans0')).to_have_value('')
    click('settings')
    sel('#file').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':path.read_bytes()})
    click('merge','dialog')
    expect(sel('#goal')).to_contain_text('1 / 2')
    expect(sel('.vocab small')).to_have_text('1 / 110 題')
    print('Explicit retry, repeated submit, accounts, backup and vocabulary passed.')
    t.click('nav a[href="#bank"]')
    sel('[data-do=category][data-v=exam]').click()
    expect(sel('.listrow')).to_have_count(4)
    click('print')
    sel('#printEnd').fill('5')
    click('printNow')
    expect(sel('#printError')).not_to_be_empty()
    sel('#printEnd').fill('2')
    t.evaluate('window.print=()=>{}')
    click('printNow')
    t.emulate_media(media='print')
    expect(sel('#sheet article')).to_have_count(2)
    expect(sel('main')).to_be_hidden()
    expect(sel('#sheet')).not_to_contain_text('They divide')
    if os.getenv('YIXI_SCREENSHOTS'):
        t.pdf(path=os.path.join(os.environ['YIXI_SCREENSHOTS'],'sheet.pdf'),prefer_css_page_size=True)
    t.emulate_media(media='screen')
    t.evaluate("window.dispatchEvent(new Event('afterprint'))")
    click('settings')
    sel('#large').check()
    sel('#theme').select_option('dark')
    click('close','dialog')
    for route in ('bank','review','notes','profile','practice'):
        t.click('nav a[href="#'+route+'"]')
        expect(sel('main')).to_have_attribute('data-page',route)
        for w in [320,375,390,430,660,768,820,1024,1440]:
            t.set_viewport_size({'width':w,'height':890})
            delta=t.evaluate('document.documentElement.scrollWidth - innerWidth')
            assert delta<=0,(route,w,delta)
            bad=t.evaluate('''[...document.querySelectorAll('button,nav a')].filter(e=>e.offsetWidth && e.scrollWidth>e.clientWidth+3).map(e=>e.textContent)''')
            assert not bad,(route,w,bad)
        shot(route+'-dark')
    assert not errors,errors
    context.close()
    print('Filtered print and 45 large-text dark layouts passed.')


def extended(browser, base):
    context=browser.new_context(viewport={'width':390,'height':844})
    context.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
    calls=[]
    errors=[]
    t=context.new_page()
    t.set_default_timeout(5000)
    t.on('pageerror',lambda e: errors.append(str(e)))
    t.on('request',lambda r: calls.append(r.url))
    loc=t.locator
    def click(action):
        loc('[data-do="'+action+'"]').first.click()
    t.goto(base+'#vocab')
    expect(loc('#vocabSet option')).to_have_count(11)
    loc('#vocabSet').select_option('10')
    expect(loc('dialog .free')).to_have_count(0)
    click('vocabPick')
    expect(loc('dialog .free p')).to_have_count(1)
    expect(loc('dialog')).to_contain_text('歷屆解題方法')
    t.reload()
    click('vocabStart')
    expect(loc('#vocabSet')).to_have_value('10')
    expect(loc('dialog h3').first).to_contain_text('第 2 / 10')
    loc('#vocabSet').select_option('0')
    expect(loc('dialog h3').first).to_contain_text('第 1 / 10')
    loc('dialog [data-do=close]').click()
    t.fill('#ans0','Our school put up a shelf for exchanging books by the library entrance last month.')
    t.fill('#ans1','Students can bring in books they have finished reading and take home a book that catches their interest.')
    click('grade')
    expect(loc('#grade .score')).to_contain_text('8 / 8')
    expect(loc('#refs .free')).to_have_count(2)
    t.fill('#ans0','Last month, our school set up an book exchange shelf at the library entrance.')
    click('grade')
    loc('#grade [data-do=repairStart]').first.click()
    t.fill('#repairAnswer','Last month, our school set up a book exchange shelf at the library entrance.')
    click('repairSubmit')
    expect(loc('dialog')).to_contain_text('完整正確句子')
    loc('dialog [data-do=close]').click()
    t.fill('#ans0','I have an idea.')
    click('grade')
    expect(loc('.diffChip').first).to_be_visible()
    expect(loc('[data-do=aiCheck]')).to_have_count(0)
    assert not [u for u in calls if '/ai/' in u]
    click('settings')
    loc('#aiToggle').check()
    expect(loc('#aiStatus')).to_contain_text('不支援')
    loc('dialog [data-do=close]').click()
    click('aiCheck')
    expect(loc('#grade .aiBox').first).to_contain_text('差異卡')
    assert not [u for u in calls if not u.startswith(base) or 'vendor' in u or 'worker.mjs' in u]
    assert not errors,errors
    print('New rounds, independent scores, free translations, repair and GPU fallback passed.')
    t.evaluate("""() => {
      const r={};
      for(const group of ['school','local','life','world'])for(let i=0;i<25;i++){
        const entry={a:['They also wants food.',''],score:3.5,when:Date.now()-100+i,choices:{}};
        r[group+i]={last:entry,wrong:entry,review:true};
      }
      localStorage.setItem('yixi.translation.v1.records',JSON.stringify(r));
    }""")
    t.reload()
    expect(loc('#ans0')).to_be_visible()
    t.wait_for_timeout(2000)
    elapsed=t.evaluate("""() => {
      const start=performance.now();
      history.replaceState(null,'','#review');
      dispatchEvent(new HashChangeEvent('hashchange'));
      return performance.now()-start;
    }""")
    expect(loc('main')).to_contain_text('近 15 題反覆失分')
    assert not errors,errors
    print('100 wrong answers, cached review (ms):',elapsed)
    context.close()

if __name__=='__main__':
    os.chdir(ROOT)
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
        try:
            if (ROOT/'yixi-offline.html').exists():
                portable(browser,ROOT/'yixi-offline.html')
            extended(browser,'http://127.0.0.1:'+str(server.server_port)+PREFIX)
            exercise(browser,'http://127.0.0.1:'+str(server.server_port)+PREFIX)
        finally:
            browser.close()
            server.shutdown()
