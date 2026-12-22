#!/usr/bin/env python3
"""The test window's other pages: the site's own, as someone sees them before signing in, saved as they are.

Free periods, Networking and Mahjong club say nothing until you sign in, so those get made-up people and scores, in the site's
own markup. Nothing real is in here, and nothing is fetched from the live site.

MAKES tools/lab/theme-lab-pages.js      {page: {css, html}}
RUN   python3 -m http.server 8777 &   then   python3 tools/lab/snap.py        (playwright, Chrome)
"""
import asyncio, json, pathlib, re
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]; AT = 'http://localhost:8777/'
OURS = set(re.findall(r'\bid="([\w-]+)"', (ROOT / 'tools/lab/theme-lab.html').read_text())) | {'mine'}      # names the window uses itself: a page's own get p- in front
NAMES = ['Ava', 'Noah', 'Mina', 'Leo', 'Ivy', 'Omar', 'Zoe', 'Kai']

FREE = '''(() => { const D = ['Mon','Tue','Wed','Thu','Fri'], P = ['9:00','10:30','11:40','1:25'], w = {'0-2':['all','All free','Ava, Noah and Mina'],'1-1':['free','You’re free','Library'],'2-0':['some','2 free','Noah, Leo'],'2-3':['all','All free','Ava, Noah and Mina'],'3-1':['some','1 free','Mina'],'3-2':['free','You’re free','Study room'],'4-0':['some','2 free','Ava, Leo'],'4-3':['free','You’re free','']};
 const S = ['Physics','English','Mathematics','Engineering','Software'];
 document.getElementById('stat').textContent = ''; document.getElementById('main').hidden = false; document.getElementById('nowweek').textContent = 'It’s Week A';
 document.querySelectorAll('#weeks button').forEach((b, i) => b.setAttribute('aria-pressed', !i));
 document.getElementById('years').innerHTML = ['All','7','8','9','10','11','12'].map((y, i) => '<button type="button" aria-pressed="' + (i === 6) + '">' + y + '</button>').join('');
 document.getElementById('grid').innerHTML = '<div class="fh"></div>' + D.map((d, i) => '<div class="fh' + (i === 1 ? ' today' : '') + '">' + d + '</div>').join('') + P.map((t, r) => '<div class="fp">P' + (r + 1) + '<small>' + t + '</small></div>' + D.map((_, c) => { const x = w[c + '-' + r]; return x ? '<button type="button" class="fc ' + x[0] + '"><b>' + x[1] + '</b><span class="w">' + x[2] + '</span></button>' : '<button type="button" class="fc busy"><span class="s">' + S[(c * 2 + r) % 5] + '</span></button>'; }).join('')).join('');
 const g = document.getElementById('group'); g.innerHTML = '<h2>Your group</h2><p class="fhint">Made-up people, so there’s something here.</p><div class="fwho">' + ['Ava','Noah','Mina'].map(n => '<button type="button" aria-pressed="true">' + n + '</button>').join('') + '</div>'; })()'''
FIND = '''((names) => { document.getElementById('msg').textContent = 'Made-up people, so there’s something here.'; const C = ['#e5484d','#0090ff','#30a46c','#8e4ec6','#f76b15','#12a594','#d6409f','#ffb224'], L = ['Year 12 · Study partner','Year 11 · Chess','Year 12 · Mahjong','Year 10 · Tennis','Year 12 · Study partner','Year 11 · Music','Year 9 · Drawing','Year 12 · Four-unit maths'];
 document.getElementById('years').innerHTML = ['All','7','8','9','10','11','12'].map((y, i) => '<button type="button" aria-pressed="' + !i + '">' + y + '</button>').join('');
 document.getElementById('cardbar').hidden = false; document.getElementById('mylook').innerHTML = ['Study partner','Friends','Games','Sport'].map((t, i) => '<button type="button" aria-pressed="' + !i + '">' + t + '</button>').join('');
 document.getElementById('list').innerHTML = names.map((n, i) => '<li class="frow"><span class="fav" style="background:' + C[i] + ';color:#fff">' + n[0] + '</span><button type="button" class="fname">' + n + '</button><p class="fsub">' + L[i] + '</p></li>').join(''); })''' + '(' + json.dumps(NAMES) + ')'


def scores():
    import random
    r = random.Random(4); now = 1797000000000; people = [{'id': i + 1, 'name': n} for i, n in enumerate(NAMES[:5])]; rounds = []
    for k in range(9):
        four = r.sample([1, 2, 3, 4, 5], 4); v = r.choice([32, 64, 128, 256]); rounds.append({'t': now - (9 - k) * 86400000 * 3, 'd': {four[0]: v * 2, four[1]: -v, four[2]: -v // 2, four[3]: -v // 2}})
    return {'players': people, 'rounds': rounds}


async def main():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); c = await b.new_context(viewport={'width': 1100, 'height': 1000})
        async def local(r): await (r.continue_() if r.request.url.startswith(AT) else r.abort())
        await c.route('**/*', local); await c.add_init_script("localStorage.setItem('tt.themes2_note','1');localStorage.setItem('tt.skin','\"plain\"');localStorage.setItem('tt.mode','\"light\"')")
        mj = 'TT.signedIn = () => true; TT.api = async () => ({ state:' + json.dumps(scores()) + ' });\n' + (ROOT / 'mahjong.js').read_text(); await c.route('**/mahjong.js*', lambda r: r.fulfill(body=mj, content_type='text/javascript'))
        for name in ('calendar', 'free', 'finder', 'revision', 'resources', 'games', 'themes', 'mahjong'):
            g = await c.new_page(); g.on('pageerror', lambda e: print(name, 'error', str(e)[:160])); await g.goto(AT + name + '.html'); await g.wait_for_timeout(2200)
            if name == 'free': await g.evaluate(FREE)
            if name == 'finder': await g.evaluate(FIND)
            await g.wait_for_timeout(300)
            css, html = await g.evaluate('''() => { const w = document.querySelector('.wrap').cloneNode(true); w.querySelectorAll('script,dialog,[hidden].gamestage').forEach(e => e.remove()); w.querySelectorAll('select').forEach(e => e.options.length || e.remove()); w.querySelectorAll('[srcset]').forEach(e => e.removeAttribute('srcset'));
              return [[...document.querySelectorAll('style')].map(s => s.textContent).join('\\n'), w.innerHTML]; }''')
            html = re.sub(r'<a class="btn icon" href="home.html"[^>]*>', '<a class="btn icon" href="#" data-act="home" aria-label="Home">', html); html = re.sub(r'<a class="btn icon" href="\./"[^>]*>', '<a class="btn icon" href="#" data-act="timetable" aria-label="Timetable">', html)
            html = html.replace('id="themebtn"', 'data-act="settings"'); html = re.sub(r'\s(?:for|aria-controls|aria-labelledby|aria-describedby)="[^"]*"', '', html)      # labels that point at what's left behind
            html = re.sub(r'href="(?:https?:|home\.html|\./)[^"]*"', 'href="#"', html).replace(' target="_blank"', '')
            if name == 'themes': html = html[:html.index('<section class="tfsec"')] + '<section class="tfsec"><h2 class="tfh">In this window</h2><div class="tfgrid" id="mine"></div></section>'      # the window lists its own
            ids = OURS & set(re.findall(r' id="([\w-]+)"', html)); html = re.sub(r' id="([\w-]+)"', lambda m: f' id="p-{m[1]}"' if m[1] in ids else m[0], html); css = re.sub(r'#([\w-]+)', lambda m: '#p-' + m[1] if m[1] in ids else m[0], css); out[name] = {'css': css, 'html': html}; print(name, len(css), len(html)); await g.close()
        await b.close()
    (ROOT / 'tools/lab/theme-lab-pages.js').write_text('/* made by tools/lab/snap.py */\nwindow.LAB_PAGES = ' + json.dumps(out, ensure_ascii=False).replace('</', '<\\/') + ';\n')
asyncio.run(main())
