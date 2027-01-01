import base64,subprocess,os,time
from playwright.sync_api import sync_playwright
C=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv'];N=240;S=60
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page();g.goto('http://localhost:8125/index.html');g.wait_for_function('window.ok',timeout=90000)
    for k in range(0,N,S):
        q=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=1920:928:out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','10',*C,f'c{k}.tmp.mp4'],stdin=subprocess.PIPE)
        for i in range(k,k+S):q.stdin.write(base64.b64decode(g.evaluate(f'frame({i/30})')))
        q.stdin.close();assert q.wait()==0;os.rename(f'c{k}.tmp.mp4',f'c{k}.mp4');print(k,flush=True)
open('done','w').write('1')
