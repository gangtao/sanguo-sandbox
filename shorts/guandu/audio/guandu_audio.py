# Sound for the Guandu short: synthesized SFX + an original pentatonic score, built from the picture's own timeline
# (audio/timeline.json, dumped from story.ts). Uses the skill's dsp / instruments / sfx_gen modules.
# Output: audio/mix.wav (48 kHz, exact length, music + SFX; the music already ducks under the narration lines so a
# voice track can be laid on top), stems music.wav / sfx.wav, cues.md.
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import *
import instruments as I
import sfx_gen as G

TL = json.load(open(os.path.join(HERE, "timeline.json")))
FPS, TOTAL = TL["FPS"], TL["TOTAL"]
DUR = TOTAL / FPS
N = ns(DUR)
LINE, EV = TL["LINE"], TL["EV"]
SH = {s["id"]: (s["a"] / FPS, s["b"] / FPS) for s in TL["SHOTS"]}
FLASH = TL["FLASH"] / FPS
R = rng(200)
cues = []

def r_():
    return rng(int(R.integers(1 << 30)))

# ------------------------------------------------------------------ music
Q = 0.5                                  # quarter note (120 bpm)
PENTA = [62, 64, 66, 69, 71]             # D gong mode: D E F# A B
def deg(d):                              # scale degree (0 = D4), any octave
    return PENTA[d % 5] + 12 * (d // 5)
F = I.m2f
tracks = {k: np.zeros((2, N)) for k in ["pluck", "fife", "drum", "glock", "low", "pad", "cym"]}
def add(name, x, t, p=0.0, g=1.0):
    if 0 <= t < DUR:
        place(tracks[name], pan(x, p) if np.ndim(x) == 1 else x, t, g)

# the tune (degrees, quarter-note lengths): bright, march-like, 8 bars of 4/4
TUNE_A = [(5, 1), (7, .5), (8, .5), (9, 1), (8, .5), (7, .5), (5, 1), (4, .5), (5, .5), (7, 2),
          (9, 1), (10, .5), (9, .5), (8, 1), (7, .5), (5, .5), (4, 1), (3, .5), (4, .5), (5, 2)]
TUNE_B = [(7, .5), (7, .5), (9, 1), (10, 1), (9, .5), (8, .5), (7, 1), (5, 1), (4, 2),
          (5, .5), (5, .5), (7, 1), (8, 1), (7, .5), (5, .5), (4, 1), (3, 1), (5, 2)]
def play(tune, t0, t1, inst="pluck", vel=0.6, oct=0, p=0.0, tempo=1.0, gate=0.95):
    t = t0
    while t < t1 - 0.05:
        for d, q in tune:
            if t >= t1 - 0.05:
                break
            dur = q * Q / tempo
            f = F(deg(d) + 12 * oct)
            if inst == "pluck":
                add("pluck", I.pluck(f, vel * R.uniform(0.85, 1.0), r_(), dur=max(0.5, dur * 1.6), bright=0.62), t, p)
            elif inst == "fife":
                add("fife", I.fife(f, dur * gate, vel, r_()), t, p)
            elif inst == "glock":
                add("glock", I.glock(f * 2, vel, r_()), t, p)
            t += dur
def drums(t0, t1, pat="march", vel=0.6, tempo=1.0):
    step = Q / 2 / tempo
    k = 0
    t = t0
    while t < t1 - 0.02:
        b = k % 8
        if pat == "march":
            if b in (0, 4): add("drum", I.timpani(F(38), vel, r_(), dur=0.9), t, -0.1)
            if b in (2, 6): add("drum", I.timpani(F(45), vel * 0.7, r_(), dur=0.5), t, 0.15)
            if b in (3, 7): add("drum", I.snare(vel * 0.35, r_(), dur=0.14, tune=0.8, snappy=0.3), t, 0.25)
        elif pat == "war":
            if b in (0, 3, 4, 6): add("drum", I.timpani(F(36), vel, r_(), dur=0.8), t, -0.1)
            if b % 2 == 1: add("drum", I.snare(vel * 0.4, r_(), dur=0.12, tune=0.75, snappy=0.25), t, 0.2)
        elif pat == "sneak":
            if b in (0, 5): add("low", I.pluck(F(38), vel, r_(), dur=0.6, bright=0.25), t, -0.15)
            if b in (2, 7): add("low", I.pluck(F(45), vel * 0.8, r_(), dur=0.4, bright=0.25), t, 0.15)
        k += 1
        t += step
def bass(t0, t1, notes=(38, 45, 43, 45), vel=0.55):
    t, k = t0, 0
    while t < t1 - 0.05:
        add("low", I.pluck(F(notes[k % len(notes)]), vel, r_(), dur=0.8, bright=0.3), t, -0.05)
        t += Q; k += 1
def hit(t, vel=0.9):
    add("drum", I.timpani(F(38), vel, r_(), dur=2.0), t)
    add("cym", I.cymbal(vel * 0.6, r_(), dur=2.2), t)
    for m in (50, 57, 62, 66): add("low", I.brass(F(m), 0.28, vel * 0.8, r_(), "stab", scoop=-15), t, (m - 58) / 20)
def roll(t0, t1, v0, v1):
    t = t0
    while t < t1:
        u = (t - t0) / (t1 - t0)
        add("drum", I.timpani(F(38), v0 + (v1 - v0) * u, r_(), dur=0.3), t, R.uniform(-0.2, 0.2))
        t += 0.11 - 0.05 * u

s = SH
# hook: war drums + the tune's first phrase, cut by the flash with a hit on it
drums(0, FLASH - 0.05, "war", 0.75); play(TUNE_A[:10], 0.0, FLASH - 0.1, "pluck", 0.75); play(TUNE_A[:10], 0.0, FLASH - 0.1, "fife", 0.5, 1, 0.3)
hit(FLASH, 0.85); cues.append((0, "music: hook, war drums + theme, hit on the flash"))
# setting + siege (shots 2-6): the march tune, Yuan's side heavy, Cao's side lighter
t2 = s[2][0] + 0.35
drums(t2, s[6][1], "march", 0.5); bass(t2, s[6][1]); play(TUNE_A + TUNE_B, t2, s[6][1], "pluck", 0.62)
play(TUNE_B, s[4][0], s[6][1], "glock", 0.35, 0, -0.3); cues.append((t2, "music: march tune (pluck, drums, bass); glock joins for the siege"))
# two months later (7): slow, thin, a tired flute
t7 = s[7][0]
for k, d in enumerate([9, 8, 7, 5]): add("fife", I.fife(F(deg(d)), 0.95, 0.5, r_(), rel=0.2), t7 + k * 0.72, 0.2)
add("pad", I.pad([F(50), F(57), F(62)], s[7][1] - t7 + 0.5, 0.35, r_()), t7); cues.append((t7, "music: tired flute over a pad"))
# Xu You + Wuchao (8-9): sneaking pizzicato
drums(s[8][0], s[9][1], "sneak", 0.6); play([(5, .5), (None, .5)] and TUNE_B, EV["secret"], s[9][1], "pluck", 0.45, -1 + 1)
add("glock", I.glock(F(86), 0.6, r_()), EV["secret"], -0.3); cues.append((s[8][0], "music: sneaking bass; ding on the secret"))
# the raid (10): drums build, roll into the fire, big hit
drums(s[10][0], EV["fire"] - 1.0, "war", 0.55); roll(EV["fire"] - 1.0, EV["fire"], 0.3, 0.85); hit(EV["fire"], 1.0)
play(TUNE_A[:10], EV["fire"] + 0.4, s[10][1], "fife", 0.6, 1); drums(EV["fire"] + 0.5, s[10][1] - 0.2, "war", 0.7)
cues.append((s[10][0], "music: raid drums, roll, hit on the fire, fanfare"))
# good news / bad news (11-12): the band stops; a bright ding, then a sagging brass note
add("glock", I.glock(F(86), 0.7, r_()), s[11][0] + 0.15, -0.3); add("glock", I.glock(F(90), 0.6, r_()), s[11][0] + 0.4, 0.3)
add("low", I.brass(F(41), 1.0, 0.7, r_(), "tuba", fall=-3.0), EV["hungry"] - 0.05, 0.0)
add("low", I.brass(F(38), 1.2, 0.6, r_(), "tuba", fall=-4.0), EV["hungry"] + 0.75, 0.0); cues.append((s[11][0], "music: stop; ding (good news), sagging tuba (bad news)"))
# explanation (13): plodding bass + thin tune
bass(s[13][0], EV["drop"] - 0.2, (38, 38, 45, 38), 0.5); play(TUNE_B, s[13][0], EV["drop"] - 0.2, "glock", 0.4)
add("drum", I.timpani(F(36), 0.8, r_(), dur=1.2), EV["drop"] + 0.35); cues.append((s[13][0], "music: plodding explanation; drum on the fall"))
# surrender + rout (14): tune returns, doubles speed on the rout
play(TUNE_A, s[14][0] + 0.2, EV["rout"], "pluck", 0.55); bass(s[14][0] + 0.2, EV["rout"])
play(TUNE_A, EV["rout"], s[14][1], "pluck", 0.7, 0, 0, 2.0); play(TUNE_A, EV["rout"], s[14][1], "fife", 0.5, 1, 0.3, 2.0); drums(EV["rout"], s[14][1], "war", 0.7, 2.0)
cues.append((EV["rout"], "music: double-time for the rout"))
# the run (15): the fast tune thins out to a lone flute
play(TUNE_B, s[15][0], s[15][0] + 1.7, "pluck", 0.6, 0, 0, 2.0); drums(s[15][0], s[15][0] + 1.7, "war", 0.55, 2.0)
play(TUNE_B[:9], s[15][0] + 1.8, s[15][1], "fife", 0.45, 0, 0.2, 0.9)
# the letters (16): calm theme, pause before the toss, last hit on the fire
play(TUNE_A, s[16][0] + 0.2, LINE[16] - 0.2, "pluck", 0.5); bass(s[16][0] + 0.2, LINE[16] - 0.2, (38, 45, 43, 45), 0.45)
roll(EV["toss"] - 0.5, EV["whoosh"], 0.2, 0.7); hit(EV["whoosh"], 0.95)
for k, d in enumerate([5, 7, 9, 10]): add("glock", I.glock(F(deg(d)) * 2, 0.55, r_()), EV["whoosh"] + 0.35 + k * 0.16, 0.3 - 0.2 * k)
add("pluck", I.pluck(F(50), 0.8, r_(), dur=2.5, bright=0.5), EV["whoosh"] + 1.0); add("pluck", I.pluck(F(62), 0.7, r_(), dur=2.5, bright=0.6), EV["whoosh"] + 1.0, 0.2)
cues.append((s[16][0], "music: calm theme; roll + hit on the last fire; button"))

BAL = {"pluck": 0.0, "fife": -4.0, "drum": -3.0, "glock": -7.0, "low": -4.0, "pad": -8.0, "cym": -10.0}
hall = make_ir(1.3, 7, pre=0.018, hf=1.4)
music = np.zeros((2, N)); wet = np.zeros((2, N))
for k, x in tracks.items():
    if not np.any(x):
        continue
    x = x * dbg(-20 + BAL[k] - integrated(x))
    music += x; wet += (0.3 if k in ("fife", "glock", "pad") else 0.14) * x
music = hp(music + 0.7 * convolve_st(wet.mean(0), hall), 30, 2)

# ------------------------------------------------------------------ SFX
sfx = np.zeros((2, N))
def fx(x, t, db=0.0, p=0.0, name=None):
    if t < -0.5 or t >= DUR:
        return
    if isinstance(x, tuple): x = x[0]
    x = np.asarray(x)
    x = x / (np.max(np.abs(x)) + 1e-9)
    place(sfx, pan(x, p) if x.ndim == 1 else x, t, dbg(db - 12))
    assert x.ndim <= 2
    if name: cues.append((t, "sfx: " + name))
def fire_bed(t0, t1, db, name):
    n = ns(t1 - t0); r = r_()
    roar = lp(colored(n, r, 1.2), 500) * (0.6 + 0.4 * smooth_noise(n, r, 2.5))
    crack = hp(r.standard_normal(n), 2500) * (r.random(n) > 0.9993) * 6
    crack = np.convolve(crack, np.exp(-np.arange(ns(0.012)) / ns(0.003)), "same")
    y = fades(roar + 0.35 * crack + 0.15 * bp(colored(n, r, 0.5), 800, 3000), 0.25, 0.4)
    fx(y, t0, db, 0.0, name)
def crowd(t0, t1, db, voices, name, base=(95, 150)):
    y = np.zeros(ns(t1 - t0))
    for _ in range(voices):
        r = r_(); v = G.babble(t1 - t0, r, r.uniform(*base), r.uniform(0.95, 1.12))
        y[: len(v)] += v[: len(y)] * r.uniform(0.5, 1.0)
    fx(fades(lp(y, 2600), 0.3, 0.3), t0, db, 0.0, name)
def steps(t0, t1, rate, db, name, boots=14):
    t, k = t0, 0
    while t < t1:
        fx(G.column_stomp(r_(), 0.8, k % 2, boots=boots, boom_gain=0.3), t, db, R.uniform(-0.2, 0.2), name if k == 0 else None)
        t += 1 / rate; k += 1
def whoosh(t, db=-8, dur=0.45, name=None):
    fx(G.whoosh(dur, r_(), peak=dur * 0.45), t - dur * 0.45, db, R.uniform(-0.3, 0.3), name)

# camera: a soft whoosh on every cut inside a shot and on every shot change
for i, (a, b) in s.items():
    if i > 1: whoosh(a, -11, 0.4)
# 1 hook: the depot burning
fire_bed(0, FLASH + 0.1, -5, "hook: fire roar + crackle"); crowd(0.3, FLASH, -14, 5, "hook: men laughing")
fx(G.whoosh(0.5, r_(), peak=0.3, f_lo=200, f_hi=4000), FLASH - 0.12, -6, 0, "flash whoosh")
# 2 Yuan's host
crowd(s[2][0], s[2][1], -13, 9, "Yuan's camp murmur"); steps(s[2][0] + 0.3, s[2][0] + 2.3, 2, -15, "distant ranks stamping", 30)
fx(G.flag_flutter(2.5, r_()), s[2][0] + 0.2, -15, 0.4, "banners")
# 3 Cao's camp: wind, an empty bowl
fx(G.breeze(s[3][1] - s[3][0], r_(), 0.8), s[3][0], -14, 0, "thin wind in Cao's camp")
fx(G.clink(r_(), 900, 0.2, 0.5), (s[3][0] + s[3][1]) / 2 + 0.25, -9, -0.2, "spoon in an empty bowl")
# 4 arrows
for n in range(10):
    fx(G.whoosh(0.22, r_(), peak=0.08, f_lo=1800, f_hi=6000, width=0.5, tail=0.08), EV["arrows"] - 0.2 + n * 0.11, -9, R.uniform(-0.7, 0.7), "arrow volley" if n == 0 else None)
    fx(G.boot(r_(), 0.5), EV["arrows"] + 0.7 + n * 0.11, -12, R.uniform(-0.6, 0.6), "arrows thud in" if n == 0 else None)
for n in range(3): fx(G.whoa(r_()), EV["arrows"] + 0.5 + 0.2 * n, -10, -0.3 + 0.3 * n, "Cao men yelp" if n == 0 else None)
# 5 stone thrower
fx(G.creak(0.6, r_(), 70, 130, G.TIMBER), EV["throwAt"] - 0.55, -7, 0.2, "thrower creaks back")
fx(G.whoosh(0.5, r_(), peak=0.12, f_lo=150, f_hi=1800), EV["throwAt"] - 0.02, -4, 0.2, "arm swings")
fx(G.whoosh(EV["hitAt"] - EV["throwAt"], r_(), peak=(EV["hitAt"] - EV["throwAt"]) * 0.8, f_lo=500, f_hi=1500, width=0.4, tail=0.05), EV["throwAt"] + 0.1, -12, 0.0, "boulder in the air")
fx(G.wood_crack(r_()), EV["hitAt"], 0, -0.2, "tower smashed"); fx(G.timber_tear(r_(), 0.8), EV["hitAt"] + 0.08, -4, -0.1)
for n in range(3): fx(G.oof(r_(), "ow"), EV["hitAt"] + 0.25 + 0.14 * n, -8, -0.4 + 0.4 * n, "archers yell" if n == 0 else None)
# 6 tunnel
for n in range(7): fx(bp(r_().standard_normal(ns(0.18)), 400, 2500) * np.exp(-tt(0.18) / 0.05), s[6][0] + 0.3 + n * 0.38, -12, R.uniform(-0.3, 0.3), "digging under the ground" if n == 0 else None)
fx(G.push_thump(r_()), EV["pop"], -3, 0, "digger pops out"); fx(G.oof(r_(), "oh"), EV["pop"] + 0.6, -8, 0.1, "digger: oh")
# 7 worn out
fx(G.crickets(s[7][1] - s[7][0], r_()), s[7][0], -15, 0, "evening crickets"); fx(G.oof(r_(), "ugh", 90), s[7][0] + 0.8, -11, 0, "tired groan")
# 8 Xu You
t, k = EV["xuIn"], 0
while t < EV["xuStop"]:
    fx(G.stroll_step(r_(), 0.6), t, -12, 0.3 - 0.2 * k / 6, "Xu You's steps" if k == 0 else None); t += 0.36; k += 1
fx(G.babble(0.9, r_(), 150, 1.05, rate=7), EV["secret"] - 0.1, -11, 0.25, "whisper"); fx(G.whoa(r_(), 120), EV["secret"] + 0.55, -9, -0.25, "Cao Cao gasps")
# 9 Wuchao asleep
fx(G.crickets(s[9][1] - s[9][0], r_()), s[9][0], -14, 0, "crickets at the depot")
for n in range(3): fx(lp(colored(ns(0.9), r_(), 1.5), 300) * np.sin(np.pi * np.linspace(0, 1, ns(0.9))) ** 2, s[9][0] + 0.5 + n * 1.1, -10, -0.3 + 0.3 * n, "snoring" if n == 0 else None)
# 10 raid
steps(s[10][0], EV["fire"] - 0.2, 2, -9, "raid column marching (soft, quick)", 12)
fx(G.whoosh(0.9, r_(), peak=0.25, f_lo=120, f_hi=3000, tail=0.5), EV["fire"] - 0.2, 0, 0, "fire catches (whoomp)")
fire_bed(EV["fire"], s[10][1] + 0.15, -3, "depot burning")
for n in range(4): fx(G.whoa(r_()), EV["fire"] + 0.35 + 0.17 * n, -8, -0.5 + 0.33 * n, "guards wake" if n == 0 else None)
# 11 / 12
crowd(s[11][0], s[11][1], -15, 6, "ranks murmur")
for n in range(6): fx(lp(colored(ns(0.7), r_(), 2.0), 220) * (0.5 + 0.5 * np.sin(TAU * 9 * tt(0.7))) * np.sin(np.pi * np.linspace(0, 1, ns(0.7))), EV["hungry"] + n * 0.3, -6, R.uniform(-0.6, 0.6), "stomachs growl" if n == 0 else None)
fx(G.whoa(r_(), 110), EV["hungry"] + 0.35, -9, 0, "Yuan Shao: huh?")
# 13
for n in range(5): fx(lp(colored(ns(0.7), r_(), 2.0), 220) * (0.5 + 0.5 * np.sin(TAU * 9 * tt(0.7))) * np.sin(np.pi * np.linspace(0, 1, ns(0.7))), s[13][0] + 0.4 + n * 0.8, -8, R.uniform(-0.6, 0.6), "more growling" if n == 0 else None)
fx(G.clink(r_(), 700, 0.25, 0.5), s[13][0] + 1.0, -10, 0.3, "empty bowls")
fx(G.creak(0.35, r_(), 150, 90), EV["drop"], -9, -0.2, "he keels over"); fx(G.push_thump(r_()), EV["drop"] + 0.35, -3, -0.2, "thud"); fx(G.clink(r_(), 1400, 0.3), EV["drop"] + 0.4, -8, -0.1, "spear clatters")
# 14
t, k = s[14][0] + 0.2, 0
while t < EV["rout"] - 0.2:
    fx(G.stroll_step(r_(), 0.4), t, -12, 0.1, "the generals walk over" if k == 0 else None); t += 0.33; k += 1
for n in range(14): fx(G.whoa(r_()), EV["rout"] + n * 0.19 + R.uniform(0, 0.1), -9, R.uniform(-0.8, 0.8), "the camp panics" if n == 0 else None)
steps(EV["rout"], s[14][1], 5.5, -9, "stampede", 20)
# 15
t, k = s[15][0], 0
while t < s[15][0] + 1.8:
    fx(G.stroll_step(r_(), 0.8), t, -8, 0.25 * (-1) ** k, "running feet" if k == 0 else None); t += 0.15; k += 1
fx(G.oof(r_(), "ugh"), s[15][0] + 0.4, -9, 0.2, "panting")
tb = (s[15][0] + (s[15][1] - s[15][0]) * 0.55)
fx(G.water_bed(s[15][1] - tb + 0.2, r_(), 0.8), tb, -8, 0, "river, oar splashes")
# 16 letters
fire_bed(s[16][0], EV["whoosh"], -15, "brazier crackle")
for n in range(4): fx(hp(r_().standard_normal(ns(0.12)), 3000) * np.exp(-tt(0.12) / 0.03), s[16][0] + 0.8 + n * 0.5, -13, -0.3, "bamboo slips rattle" if n == 0 else None)
fx(G.whoosh(0.35, r_(), peak=0.15, f_lo=800, f_hi=3000), EV["toss"], -9, 0.2, "the toss")
fx(G.whoosh(1.0, r_(), peak=0.2, f_lo=120, f_hi=3000, tail=0.6), EV["whoosh"] - 0.1, 0, 0.2, "letters go up (whoomp)")
fire_bed(EV["whoosh"], DUR, -7, "last fire")
for n in range(2): fx(G.whoa(r_()), EV["whoosh"] + 0.4 + 0.2 * n, -11, -0.5 + n, "guards gasp" if n == 0 else None)
room = make_ir(0.7, 9, pre=0.008, hf=1.8)
sfx = hp(sfx + 0.25 * convolve_st(sfx.mean(0), room), 35, 2)

# ------------------------------------------------------------------ mix
# standard mix of the skill: music +3 dB, SFX -6 dB relative to the voice reference; music ducks under each line
env = np.zeros(N)
for i in range(len(LINE) - 1):
    a, b = ns(LINE[i] - 0.08), ns(LINE[i + 1] - 0.25)
    env[max(0, a): min(N, b)] = 1
k = ns(0.25); env = np.convolve(env, np.hanning(2 * k) / k, "same")
duck = dbg(-3.0 * np.clip(env, 0, 1))
VOICE_REF = -16.0
music = music * dbg(VOICE_REF - 10 + 3 - integrated(music)) * duck[None, :]
sfx = sfx * dbg(VOICE_REF - 8 - 6 + 6 - integrated(sfx))
mix = music + sfx
mix = mix * dbg(-16.0 - integrated(mix))
peak = np.max(np.abs(mix))
if peak > dbg(-1.2):
    mix = np.tanh(mix / peak * 1.6) / np.tanh(1.6) * dbg(-1.2)
fade = ns(0.35); mix[:, -fade:] *= np.linspace(1, 0, fade)[None, :]
for name, x in [("mix", mix), ("music", music), ("sfx", sfx)]:
    write_wav(os.path.join(HERE, name + ".wav"), x)
with open(os.path.join(HERE, "cues.md"), "w") as f:
    f.write("# Guandu short: sound cues\n\n| t (s) | cue |\n|---|---|\n")
    for t, c in sorted(cues):
        f.write(f"| {t:6.2f} | {c} |\n")
print("mix", round(integrated(mix), 1), "LUFS  peak", round(20 * np.log10(np.max(np.abs(mix))), 1), "dB  dur", mix.shape[1] / SR, "cues", len(cues))
