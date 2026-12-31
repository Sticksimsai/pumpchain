import base64,subprocess,sys,os
from playwright.sync_api import sync_playwright
os.makedirs('out',exist_ok=True)
C=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    g=b.new_page();g.goto('http://localhost:8123/film.html');g.wait_for_function('window.ok',timeout=60000)
    for n in sys.argv[1:]:
        film=n[0]=='f';fps=60 if film else 30;N=round(g.evaluate(f"dur('{n}')")*fps)
        vf='scale=%s:out_color_matrix=bt709:out_range=tv,format=yuv420p'%('1920:1080' if film else '1120:630:flags=lanczos')
        q=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',str(fps),'-i','-','-vf',vf,'-c:v','libx264','-preset','medium','-crf','20' if film else '24',*C,'-movflags','+faststart',f'out/{n}.tmp.mp4'],stdin=subprocess.PIPE)
        for i in range(N):q.stdin.write(base64.b64decode(g.evaluate(f"draw('{n}',{i/fps})")))
        q.stdin.close();assert q.wait()==0;os.rename(f'out/{n}.tmp.mp4',f'out/{n}.mp4');print(n,N,flush=True)
