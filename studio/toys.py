import base64,io,os
from playwright.sync_api import sync_playwright
from PIL import Image
os.makedirs('toy',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page();g.on('pageerror',lambda e:print('E',e));g.goto('http://localhost:8123/toys.html');g.wait_for_function('window.ok',timeout=60000)
    N=g.evaluate('names');o=Image.new('RGB',(7*320,640),'#e9eae4')
    for i,n in enumerate(N):
        g.evaluate(f"load('{n}')")
        for j in range(7):
            im=Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"shot({(j-3)*.16},{.05})"))));im.save(f'toy/{n}{j}.png')
            if j==(1 if i%2 else 5):
                s=im.resize((320,320));o.paste(s,((i%7)*320,(i//7)*320),s)
    o.save('toys.png')
