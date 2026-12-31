import base64,io
from playwright.sync_api import sync_playwright
from PIL import Image
P='''<svg viewBox="0 0 100 100"><rect x="-60" width="220" height="100" fill="#fff"/><circle cx="50" cy="50" r="42" fill="#35c46f"/><circle cx="50" cy="50" r="34" fill="#86efac"/><g transform="translate(24 21) scale(1.18)"><path fill="#10231a" d="M12.800 4h15.800a15.500 15.500 0 0 1 -2.400 31h-6.200l-1.500 9H6.500Z"/><path fill="#ffffff" d="M26 10.500 16.500 20h5l-1.200 7.500h7.500L29 20h5Z"/></g></svg>'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page();g.on('pageerror',lambda e:print('E',e))
    g.goto('http://localhost:8123/toys.html');g.wait_for_function('window.ok',timeout=60000)
    g.evaluate("s=>{ART.COIN=s;load('COIN')}",P)
    for j in range(16):Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"shot({-1.45+j*.1933},.1)")))).resize((500,500)).save(f'toy/COIN{j}.png')
