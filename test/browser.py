"""Smoke test the built Pages site using a temporary profile and a real service worker."""
import os
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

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

def exercise(browser, base):
    errors = []
    context = browser.new_context(viewport={'width':390, 'height':844}, locale='zh-TW')
    t = context.new_page()
    t.set_default_timeout(4500)
    t.on('pageerror',lambda error: errors.append(str(error)))
    t.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    sel = t.locator
    def click(action, scope=''):
        sel(scope+' [data-do="'+action+'"]').first.click()
    def stored(key):
        return t.evaluate("key=>JSON.parse(localStorage.getItem('yixi.translation.v1.'+key))",key)
    def shot(name):
        if os.getenv('YIXI_SCREENSHOTS'):
            t.screenshot(path=os.path.join(os.environ['YIXI_SCREENSHOTS'],name+'.png'))

    def check_review(blocked=False):
        before=t.url
        review=sel('#grade details.teacher')
        if not review.evaluate('el=>el.open'):
            review.locator(':scope > summary').click()
        panel=review.locator('.handoff')
        field=panel.locator('textarea[readonly]')
        prompt=field.input_value()
        assert all(sel('#ans'+str(i)).input_value() in prompt for i in range(2))
        assert not any(s in prompt for s in ('外掛','KB01','plugin','Draft in progress.','A new draft.'))
        link=panel.locator('a')
        expect(link).to_have_count(1)
        expect(link).to_have_attribute('href','https://chatgpt.com/')
        if blocked:
            t.evaluate("""Object.defineProperty(navigator.clipboard,'writeText',{
                configurable:true,value:()=>Promise.reject(new DOMException('Denied','NotAllowedError'))
            })""")
        else:
            context.grant_permissions(['clipboard-read','clipboard-write'],origin=t.evaluate('location.origin'))
        try:
            panel.locator('[data-do=copyReview]').click()
            expect(panel.locator('[role=status]')).to_contain_text('已選取' if blocked else '已複製')
            if blocked:
                expect(field).to_be_visible()
                expect(field).to_be_focused()
                assert field.evaluate('el=>el.value.slice(el.selectionStart,el.selectionEnd)')==prompt
            else:
                assert t.evaluate('navigator.clipboard.readText()')==prompt
            assert t.url==before and len(context.pages)==1
        finally:
            if blocked:
                t.evaluate('delete navigator.clipboard.writeText')
            else:
                context.clear_permissions()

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
    expect(sel('.qid')).to_have_text('#257')
    click('next','.actions')
    expect(sel('.qid')).to_have_text('#258')
    click('all')
    t.click('nav a[href="#bank"]')
    click('reset')
    click('previewBank')
    click('select','#list')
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
    check_review()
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
    check_review(blocked=True)
    print('Standalone ChatGPT prompt, full clipboard copy and manual fallback passed.')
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
    expect(sel('.vocab small')).to_have_text('1 / 10 題')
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
    click('print')
    sel('#printStart').fill('1')
    sel('#printEnd').fill('4')
    sel('[data-do=printNow][data-v=answers]').click()
    t.emulate_media(media='print')
    expect(sel('#sheet article')).to_have_count(4)
    expect(sel('#sheet')).to_contain_text('大考中心')
    expect(sel('#sheet')).to_contain_text('proficiency')
    t.emulate_media(media='screen')
    t.evaluate("window.dispatchEvent(new Event('afterprint'))")
    assert stored('draft.exam115')['help'] is True

    t.click('nav a[href="#custom"]')
    t.locator('[name=en0]').fill('She have a book.')
    t.get_by_role('button',name='檢查譯文').click()
    expect(sel('#customError')).to_contain_text('中文原題')
    t.locator('[name=zh0]').fill('她有一本書。')
    t.locator('[name=zh1]').fill('她還有一本雜誌。')
    t.locator('[name=en1]').fill('She have a magazine.')
    t.get_by_role('button',name='檢查譯文').click()
    expect(sel('.customIssue')).to_have_count(2)
    expect(sel('#customScore')).to_be_empty()
    for box in sel('.customIssue input').all():
        box.check()
    t.get_by_role('button',name='確認自評分數').click()
    expect(sel('#customScore')).to_contain_text('7.5 / 8')
    t.locator('[name=extra1]').fill('1')
    expect(sel('#customScore')).to_be_empty()
    t.get_by_role('button',name='確認自評分數').click()
    expect(sel('#customScore')).to_contain_text('7 / 8')
    t.locator('[name=en1]').fill('She also has a magazine.')
    expect(sel('#customResult')).to_have_count(0)
    click('settings')
    sel('#large').check()
    sel('#theme').select_option('dark')
    click('close','dialog')
    for route in ('bank','review','notes','profile','practice','custom'):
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
    print('Question and answer print, custom marking and 54 large-text dark layouts passed.')

if __name__=='__main__':
    os.chdir(ROOT)
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
        try:
            exercise(browser,'http://127.0.0.1:'+str(server.server_port)+PREFIX)
        finally:
            browser.close()
            server.shutdown()
