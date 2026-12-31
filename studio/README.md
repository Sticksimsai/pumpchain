# Film studio

Source for the character art and the films in `public/media`.

    npm i three@0.160.0
    python3 -m http.server 8123 &
    python3 toys.py && python3 coin.py   # 3D characters and $PUMP coin into toy/
    python3 audio.py                     # soundtracks into out/
    python3 render.py f1 f2 f3 pair trade cut pay
    ffmpeg -i out/f1.mp4 -i out/f1.wav -c:v copy -c:a aac ../public/media/launch.mp4

`f1` is launch, `f2` is bump, `f3` is paid. Needs Python Playwright, Pillow, numpy, Chrome, ffmpeg and the Inter Display font.
