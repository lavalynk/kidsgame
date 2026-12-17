"""Build arcade/band.js: the real recorded instruments the music plays (Dec 17, Keith: "can we upgrade the music?").

All sounds come from the Versilian Community Sample Library (VCSL), which is CC0 (public domain):
https://github.com/sgossner/VCSL . Nothing here is copyrighted; no credit is needed (we give it anyway in
arcade/LIBRARIES.md).

Run:  python3 tools/make_band.py /path/to/VCSL
It cuts each recording to a short note (leading silence off, a soft fade at the end), makes every note of an
instrument equally loud, finds its exact pitch, and puts them all in ONE small mp3 (a "sprite": one file to
download instead of 40) with a little silence between them, written into arcade/band.js as text (base64, like
piano/notes.js, so it also loads from a file:// page in the tests) with its table (name, start second, length,
pitch in Hz). shared.js (audio.loadBand) cuts the mp3 back into notes after it loads. Never edit band.js by hand.
"""
import subprocess, sys, os, json, math
import numpy as np
SR = 44100
GAP = 0.12            # silence between notes in the mp3
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
I = 'Idiophones/Struck Idiophones/'
M = 'Membranophones/Struck Membranophones/'
# (name in band.js, VCSL file, keep seconds, pitched?[, sounding midi note when the file name doesn't say it])
# The ocarina is held (a breath), so its notes are cut to the steady part and made to loop (LOOPED): a held note
# plays the middle over and over, with a cross-fade so the jump can't be heard. Its files sound an octave above
# their names, like the mallets.
# The kalimba's tines are hand-tuned and sit between our notes (each measured once, close enough for the search below).
SAMPLES = [
  ('marimba', I + 'Marimba/Marimba_hit_Outrigger_G2_med_01.wav', 1.5, True),
  ('marimba', I + 'Marimba/Marimba_hit_Outrigger_F3_med_01.wav', 1.4, True),
  ('marimba', I + 'Marimba/Marimba_hit_Outrigger_C4_med_01.wav', 1.3, True),
  ('marimba', I + 'Marimba/Marimba_hit_Outrigger_G4_med_01.wav', 1.1, True),
  ('marimba', I + 'Marimba/Marimba_hit_Outrigger_F5_med_01.wav', 0.9, True),
  ('marimba', I + 'Marimba/Marimba_hit_Outrigger_C6_med_01.wav', 0.8, True),
  ('glock', I + 'Glockenspiel/glock_medium_G4_01.wav', 1.4, True),
  ('glock', I + 'Glockenspiel/glock_medium_C5_01.wav', 1.4, True),
  ('glock', I + 'Glockenspiel/glock_medium_G5_01.wav', 1.3, True),
  ('glock', I + 'Glockenspiel/glock_medium_C6_01.wav', 1.2, True),
  ('glock', I + 'Glockenspiel/glock_medium_G6_01.wav', 1.0, True),
  ('xylo', I + 'Xylophone/Medium Mallets/Xylo_Medium_G3_ff_01_far.wav', 1.0, True),
  ('xylo', I + 'Xylophone/Medium Mallets/Xylo_Medium_C4_ff_01_far.wav', 1.0, True),
  ('xylo', I + 'Xylophone/Medium Mallets/Xylo_Medium_G4_ff_01_far.wav', 0.9, True),
  ('xylo', I + 'Xylophone/Medium Mallets/Xylo_Medium_C5_ff_01_far.wav', 0.8, True),
  ('xylo', I + 'Xylophone/Medium Mallets/Xylo_Medium_G5_ff_01_far.wav', 0.6, True),
  ('xylo', I + 'Xylophone/Medium Mallets/Xylo_Medium_C6_ff_01_far.wav', 0.5, True),
  ('vibes', I + 'Vibraphone/Soft Mallets/Vibes_soft_C3_v2_rr1_Main.wav', 1.7, True),
  ('vibes', I + 'Vibraphone/Soft Mallets/Vibes_soft_G3_v1_rr1_Main.wav', 1.7, True),
  ('vibes', I + 'Vibraphone/Soft Mallets/Vibes_soft_D4_v2_rr1_Main.wav', 1.7, True),
  ('vibes', I + 'Vibraphone/Soft Mallets/Vibes_soft_A4_v2_rr1_Main.wav', 1.8, True),
  ('vibes', I + 'Vibraphone/Soft Mallets/Vibes_soft_E5_v2_rr1_Main.wav', 1.6, True),
  ('harp', 'Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_C3_v2_RR1.wav', 1.3, True),
  ('harp', 'Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_F#3_v2_RR1.wav', 1.2, True),
  ('harp', 'Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_C4_v2_RR1.wav', 1.1, True),
  ('harp', 'Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_F#4_v2_RR1.wav', 1.0, True),
  ('harp', 'Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_C5_v2_RR1.wav', 0.9, True),
  ('harp', 'Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_F#5_v2_RR1.wav', 0.8, True),
  ('kalimba', 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/MBira3_pluck_Main_A#3_k18_50_100_rr2.wav', 1.2, True, 70.5),
  ('kalimba', 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/MBira3_pluck_Main_C#4_k5_50_100_rr2.wav', 1.1, True, 73.1),
  ('kalimba', 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/MBira3_pluck_Main_F4_k21_50_100_rr2.wav', 1.0, True, 77.5),
  ('kalimba', 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/MBira3_pluck_Main_A#4_k2_50_100_rr2.wav', 1.0, True, 82.5),
  ('kalimba', 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/MBira3_pluck_Main_E5_k25_50_100_rr2.wav', 0.9, True, 87.8),
  ('kalimba', 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/MBira3_pluck_Main_G#5_k26_50_100_rr2.wav', 0.8, True, 92.1),
  ('ocarina', 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/StdOcarina_Sus_A3.wav', 1.6, True, 69),
  ('ocarina', 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/StdOcarina_Sus_C#4.wav', 1.6, True, 73),
  ('ocarina', 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/StdOcarina_Sus_F#4.wav', 1.6, True, 78),
  ('ocarina', 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/StdOcarina_Sus_A4.wav', 1.6, True, 81),
  ('ocarina', 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/StdOcarina_Sus_C#5.wav', 1.6, True, 85),
  ('snare', M + 'Snare Drum, Modern 1/Snare2_HitSN_v7_rr1_Mid.wav', 0.45, False),
  ('snare', M + 'Snare Drum, Modern 1/Snare2_HitSN_v7_rr2_Mid.wav', 0.45, False),
  ('clap', I + 'Claps/Clap_rr1.wav', 0.3, False),
  ('clap', I + 'Claps/Clap_rr2.wav', 0.3, False),
  ('hat', I + 'Hi-Hat Cymbal/HiHat_HitC_v3_rr2_Mid.wav', 0.22, False),
  ('hat', I + 'Hi-Hat Cymbal/HiHat_Close_rr1_Mid.wav', 0.22, False),
  ('open', I + 'Hi-Hat Cymbal/HiHat_HitO_rr1_Mid.wav', 0.7, False),
  ('shaker', I + 'Shaker, Small/Mid_ShakerHighFaster_Up_rr1.wav', 0.18, False),
  ('shaker', I + 'Shaker, Small/Mid_ShakerHighFaster_Down_rr1.wav', 0.18, False),
  ('bells', I + 'Sleigh Bells/Sleighbells_Hit_rr1_Mid.wav', 0.6, False),
  ('bells', I + 'Sleigh Bells/Sleighbells_Hit_rr2_Mid.wav', 0.6, False),
  ('tamb', I + 'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav', 0.45, False),
  ('tom', M + 'Tom 1/Stick/TomH_HitS_v3_rr1_Mid.wav', 0.6, True),
  ('crash', I + 'Suspended Cymbal 1/susCymb1_hit_stick_f1.wav', 1.4, False),
]

def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

NOTES = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def named_midi(rel):
    """The note in the file name. VCSL names these mallet notes an octave below how they sound (checked by ear-free
    measuring: every one came out exactly 12 half steps higher), so the expected sounding note is that + 12."""
    import re
    m = re.search(r'_([A-G]#?)(\d)_', os.path.basename(rel))
    return (int(m.group(2)) + 1) * 12 + NOTES[m.group(1)] + 12

def f0_of(x, want):
    """The note's exact pitch: the biggest peak within a half step of the expected note, refined with a parabola."""
    seg = x[int(0.03 * SR):int(0.03 * SR) + 16384]
    seg = np.pad(seg, (0, 16384 - len(seg)))
    n = 1 << 17
    S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    hz = 440 * 2 ** ((want - 69) / 12)
    a, b = int(hz * 2 ** (-0.6 / 12) * n / SR), int(hz * 2 ** (0.6 / 12) * n / SR) + 1
    j = a + int(np.argmax(S[a:b]))
    y0, y1, y2 = np.log(S[j - 1] + 1e-12), np.log(S[j] + 1e-12), np.log(S[j + 1] + 1e-12)
    d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2)
    return (j + d) * SR / n

def below(y, hz):
    """Take out everything well under the note (a kalimba's other tines ring along, lower and out of tune, and would
    clash with the song once the note is moved to another pitch). A gentle slope from 0.7x to 0.9x the note."""
    n = len(y); S = np.fft.rfft(y); f = np.fft.rfftfreq(n, 1 / SR)
    S *= np.clip((f - 0.7 * hz) / (0.2 * hz), 0, 1) ** 2
    return np.fft.irfft(S, n)

LOOPED = {'ocarina'}
LOOP_A, XF, TAIL = 0.5, 0.1, 0.05     # loop from 0.5 s to (end - TAIL), cross-faded over XF seconds

def steady_start(x):
    """Where a held note reaches its full sound (an ocarina can take a quarter second to speak): the first 20 ms
    that are at least half as loud as the steady middle."""
    w = int(0.02 * SR)
    mid = np.sqrt(np.mean(x[int(0.4 * SR):int(1.6 * SR)] ** 2))
    for i in range(0, int(1.0 * SR), w // 2):
        if np.sqrt(np.mean(x[i:i + w] ** 2)) >= 0.5 * mid: return i
    return 0

def make_loop(y):
    """Blend the last XF seconds before the loop's end into what comes just before its start, so going back from the
    end to the start continues the sound without a click."""
    a, b, L = int(LOOP_A * SR), len(y) - int(TAIL * SR), int(XF * SR)
    w = np.linspace(0, np.pi / 2, L)
    y[b - L:b] = y[b - L:b] * np.cos(w) + y[a - L:a] * np.sin(w)
    y[b:] = y[a:a + (len(y) - b)] * np.linspace(1, 0, len(y) - b) ** 2   # (past the loop: a soft end)
    return round(a / SR, 4), round(b / SR, 4)

def main(vcsl):
    out, table, t = [], [], 0.0
    for name, rel, keep, pitched, *want in SAMPLES:
        x = load(os.path.join(vcsl, rel))
        pk = np.max(np.abs(x))
        on = int(np.argmax(np.abs(x) > pk * 0.03))
        on = max(0, on - int(0.002 * SR))                        # 2 ms before the hit
        if name in LOOPED: on = steady_start(x)
        y = x[on:on + int(keep * SR)].copy()
        loop = None
        if name in LOOPED:
            y[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))
        else:
            fade = min(len(y), int(min(0.25, keep * 0.35) * SR))
            y[-fade:] *= np.linspace(1, 0, fade) ** 2                 # a soft end
            y[:int(0.0015 * SR)] *= np.linspace(0, 1, int(0.0015 * SR))
        if pitched:   # same loudness for every note: the first 150 ms at the same level
            rms = np.sqrt(np.mean(y[:int(0.15 * SR)] ** 2)); y *= 0.25 / rms
        else:
            y *= 0.9 / np.max(np.abs(y))
        if np.max(np.abs(y)) > 0.95: y *= 0.95 / np.max(np.abs(y))
        hz = round(f0_of(y, want[0] if want else named_midi(rel) if name != 'tom' else 45), 2) if pitched else 0
        if name == 'kalimba':
            y = below(y, hz); y *= 0.25 / np.sqrt(np.mean(y[:int(0.15 * SR)] ** 2))
            if np.max(np.abs(y)) > 0.95: y *= 0.95 / np.max(np.abs(y))
        if name in LOOPED: loop = make_loop(y)
        table.append([name, round(t + GAP, 4), round(len(y) / SR, 4), hz] + (list(loop) if loop else []))
        out.append(np.zeros(int(GAP * SR))); out.append(y); t += GAP + len(y) / SR
        print(f'{name:8s} {os.path.basename(rel):44s} {len(y)/SR:5.2f}s  {hz:8.2f} Hz  ' +
              (f'(midi {69 + 12 * math.log2(hz / 440):6.2f})' if hz else ''), file=sys.stderr)
    out.append(np.zeros(int(0.3 * SR)))
    pcm = (np.clip(np.concatenate(out), -1, 1) * 32767).astype('<i2').tobytes()
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame',
                          '-b:a', '64k', '-f', 'mp3', '-'], input=pcm, capture_output=True, check=True).stdout
    import base64
    dst = os.path.join(ROOT, 'arcade', 'band.js')
    with open(dst, 'w') as f:
        f.write('// The music\'s real instruments (made by tools/make_band.py: never edit by hand).\n')
        f.write('// Recordings from the Versilian Community Sample Library (VCSL), CC0 / public domain. See arcade/LIBRARIES.md.\n')
        f.write('// index: [name, start second in the mp3, length in seconds, pitch in Hz (0 = a drum)[, loop start, loop end (held notes)]]\n')
        f.write('window.ARCADE_BAND = {\n  index: [\n    ' + ',\n    '.join(json.dumps(r) for r in table) + '\n  ],\n')
        f.write("  mp3: '" + base64.b64encode(mp3).decode() + "'\n};\n")
    print(f'{dst}: {os.path.getsize(dst) // 1024} KB ({len(mp3) // 1024} KB mp3), {t:.1f} s of sound', file=sys.stderr)

if __name__ == '__main__':
    main(sys.argv[1])
