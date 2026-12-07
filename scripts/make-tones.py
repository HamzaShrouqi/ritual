"""Makes the reminder tones in public/ (short, soft .wav files iOS can play).

Run:  python3 scripts/make-tones.py
Each tone is a few gentle notes built from sine waves that fade out, so they
sound calm rather than alarming. iOS requires notification sounds under 30 s.
"""
import math
import os
import struct
import wave

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'public')


def render(name, notes, dur, decay, partials, peak=0.85):
    """notes: (start seconds, frequency Hz, loudness). partials: (multiple, level, extra decay)."""
    n = int(SR * dur)
    buf = [0.0] * n
    for start, f, amp in notes:
        for i in range(int(start * SR), n):
            t = i / SR - start
            env = min(1.0, t / 0.005) * math.exp(-t * decay)
            if t > 0.05 and env < 1e-4:  # stop once the note has faded (not at its first instant)
                break
            buf[i] += amp * env * sum(lvl * math.exp(-t * extra) * math.sin(2 * math.pi * f * mult * t) for mult, lvl, extra in partials)
    top = max(abs(x) for x in buf)
    assert top > 0, f"{name}: tone came out silent"
    fade = int(0.2 * SR)
    with wave.open(os.path.join(OUT, f'tone-{name}.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(32767 * peak * buf[i] / top * min(1.0, (n - i) / fade))) for i in range(n)))


# Chime: two soft bell notes, rising.
render('chime', [(0, 880.0, 0.5), (0.22, 1318.5, 0.42)], 1.9, 2.6, [(1, 1, 0), (2.0, 0.35, 3), (3.01, 0.15, 5)])
# Bell: one warm, slow bell.
render('bell', [(0, 659.3, 0.6)], 2.4, 1.7, [(1, 1, 0), (2.76, 0.3, 2), (5.4, 0.1, 4), (0.5, 0.2, 1)])
# Harp: three quick notes going up.
render('harp', [(0, 523.3, 0.45), (0.12, 659.3, 0.45), (0.24, 784.0, 0.45), (0.36, 1046.5, 0.4)], 1.9, 3.2, [(1, 1, 0), (2, 0.25, 4), (3, 0.1, 6)])
# Glass: two light, high taps.
render('glass', [(0, 1567.98, 0.5), (0.16, 2093.0, 0.4)], 1.4, 4.5, [(1, 1, 0), (2.4, 0.2, 6)])
# Marimba: two round, wooden notes.
render('marimba', [(0, 392.0, 0.55), (0.18, 587.3, 0.5)], 1.3, 6.0, [(1, 1, 0), (4.0, 0.25, 14), (10.0, 0.05, 25)])
print('Tones written to public/')
