# Film studio

Source for the films and clips in `public/media`. `photos/` holds the cut-outs (`BOI.webp`), square crops (`BOIP.webp`) and the spinning $PUMP coin frames.

    python3 -m http.server 8123 &
    python3 audio.py                     # soundtracks into out/
    python3 render.py f1 f2 f3 pair trade cut pay
    ffmpeg -i out/f1.mp4 -i out/f1.wav -c:v copy -c:a aac ../public/media/launch.mp4

`f1` is launch, `f2` is bump, `f3` is paid. Needs Python Playwright, numpy, Chrome, ffmpeg and the Inter Display font.
