# ティザーの音楽と効果音（すべて合成・120BPM・1 拍 = 12 コマ）。python3 trailer/score.py out.wav
import sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; BPM = 120; B = 60 / BPM; END = 120
N = int(SR * END * B)
rng = np.random.default_rng(42195)
dry = np.zeros((2, N + SR * 4)); wet = np.zeros_like(dry); duck = np.ones(dry.shape[1])
def T(d): return np.arange(int(SR * d)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def filt(x, f, kind='low', o=2):
    return sosfilt(butter(o, np.array(f) / (SR / 2), kind, output='sos'), x)
def put(beat, x, g=1.0, pan=0.0, rev=0.15):
    i = int(round(beat * B * SR))
    if i < 0: x = x[-i:]; i = 0
    x = x[: dry.shape[1] - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for c, a in ((0, l), (1, r)):
        dry[c, i:i + len(x)] += x * g * a * 1.2
        wet[c, i:i + len(x)] += x * g * a * rev * 1.2
def env(t, a, d, s=0.0, r=0.05):
    L = t[-1] if len(t) else 0
    e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / d))
    return e * np.clip((L - t) / r, 0, 1)
def saw(f, t, n=5, det=0.006):
    return sum(2 * ((f * (1 + det * (k - (n - 1) / 2) / n * 2) * t + rng.random()) % 1) - 1 for k in range(n)) / n
def sq(f, t, duty=0.5): return np.where((f * t) % 1 < duty, 1.0, -1.0)
# ---- 楽器
def piano(m, d=2.2):
    t = T(d); f = hz(m)
    return sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 3e-4 * k * k) * t) * np.exp(-t * (1.2 + .8 * k)) / k ** 1.3 for k in range(1, 9)) * np.clip(t / .003, 0, 1) * .5 * np.clip((d - t) / .1, 0, 1)
def bell(m, d=2.5):
    t = T(d); f = hz(m)
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 1.8), (2.76, .5, 3), (5.4, .25, 5), (8.9, .12, 8))) * .4
def strings(m, d, a=.25, bright=2600):
    t = T(d); x = saw(hz(m), t, 7, .012)
    return filt(x, bright) * env(t, a, 9, .8, min(.3, d / 3)) * .5
def spic(m, d=.16, bright=3800): t = T(d); return filt(saw(hz(m), t, 5, .01), bright) * env(t, .006, .07, 0, .02) * .8
def brass(m, d, bright=1700):
    t = T(d); x = saw(hz(m), t, 5, .008)
    e = env(t, .04, 3, .7, min(.15, d / 3)); return (filt(x, bright) * e + filt(x, 500) * e) * .45
def chip(m, d=.12, duty=.25): t = T(d); return sq(hz(m), t, duty) * env(t, .002, .25, .3, .01) * .22
def tri(m, d=.2): t = T(d); return (np.abs(((hz(m) * t) % 1) * 4 - 2) - 1) * env(t, .002, 1, .6, .01) * .45
def choir(m, d):
    t = T(d); f = hz(m) * (1 + .004 * np.sin(2 * np.pi * 5 * t)); ph = np.cumsum(f) / SR
    x = sum(((ph * (1 + k * .003)) % 1) * 2 - 1 for k in range(-2, 3)) / 5
    return (filt(x, [600, 900], 'band') * 1.6 + filt(x, [2300, 2900], 'band')) * env(t, .3, 9, .9, min(.6, d / 3)) * .9
# ---- 打楽器・効果音
def kick(d=.35, f0=150, f1=45): t = T(d); return np.sin(2 * np.pi * (f1 * t + (f0 - f1) * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / .12)
def taiko(f=72, d=.9):
    t = T(d); n = filt(rng.standard_normal(len(t)), 900) * np.exp(-t / .03)
    return np.sin(2 * np.pi * (f * t + f * .02 * (1 - np.exp(-t / .02)))) * np.exp(-t / .22) + n * 1.2
def snare(d=.22): t = T(d); return filt(rng.standard_normal(len(t)), 1500, 'high') * np.exp(-t / .06) * .5 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / .05) * .5
def hat(d=.05): t = T(d); return filt(rng.standard_normal(len(t)), 7000, 'high') * np.exp(-t / .015) * .35
def boom(d=3.5):
    t = T(d); return np.sin(2 * np.pi * (31 * t + 70 * .12 * (1 - np.exp(-t / .12)))) * np.exp(-t / .9) + filt(rng.standard_normal(len(t)), 300) * np.exp(-t / .5) * 1.4 + filt(rng.standard_normal(len(t)), 5000) * np.exp(-t / .04) * .5
def braam(ms=(26, 38, 45, 50), d=3.0):
    t = T(d); x = sum(saw(hz(m), t, 7, .014) for m in ms); x = np.tanh(x * 1.1)
    lo, mid, hi = filt(x, 260), filt(x, 1100), filt(x, 4200)
    e = np.exp(-t / .55); return (lo * .7 + mid * .7 * e ** .5 + hi * .5 * e) * np.clip(t / .015, 0, 1) * np.exp(-t / 1.3) * np.clip((d - t) / .3, 0, 1)
def riser(d, f0=200, f1=3000):
    t = T(d); k = t / d; n = rng.standard_normal(len(t)); out = np.zeros(len(t)); seg = len(t) // 24 + 1
    for i in range(24):
        c = f0 * (f1 / f0) ** (i / 23); w = np.clip(1 - np.abs(np.arange(len(t)) / seg - i - .5) / 1.0, 0, 1)
        out += filt(n, [c * .8, min(c * 1.5, 20000)], 'band') * w
    f = 110 * 2 ** (k * 2); return (out * 1.2 + (2 * ((np.cumsum(f) / SR) % 1) - 1) * .12) * k ** 2.2
def suck(d): return riser(d, 400, 6000)
def whoosh(d=.5): t = T(d); x = filt(rng.standard_normal(len(t)), [500, 5000], 'band'); return x * np.sin(np.pi * t / d) ** 3 * .7
def crowd(d, a=.2, bright=1): 
    t = T(d); n = rng.standard_normal(len(t))
    x = filt(n, [350, 1100], 'band') + filt(n, [1100, 2800], 'band') * .5 * bright
    am = 1 + .35 * np.interp(t, np.arange(0, d + .2, .11), rng.standard_normal(len(np.arange(0, d + .2, .11))))
    return x * am * np.minimum(1, t / a) * np.clip((d - t) / (d * .5), 0, 1) * .55
def whistle(d=.5): t = T(d); return np.sin(2 * np.pi * (2700 * t + 6 * np.sin(2 * np.pi * 28 * t))) * env(t, .01, 9, .9, .05) * .3
def punch(): t = T(.3); return np.tanh((filt(rng.standard_normal(len(t)), 1400) * np.exp(-t / .03) * 3 + np.sin(2 * np.pi * (60 * t + 4 * (1 - np.exp(-t / .03)))) * np.exp(-t / .08) * 1.5)) 
def gong(): t = T(2); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in ((820, 2.2), (1370, 3), (2210, 4), (3050, 6))) * .22
def shutter(): 
    t = T(.16); n = filt(rng.standard_normal(len(t)), 2500, 'high'); return n * (np.exp(-t / .008) + np.exp(-np.abs(t - .07) / .008)) * .8
def ping(m=88): t = T(.35); return (np.sin(2 * np.pi * hz(m) * t) + .3 * np.sin(4 * np.pi * hz(m) * t)) * np.exp(-t / .08) * .3
def coin(): return np.concatenate([chip(83, .07, .5), chip(88, .4, .5) * np.exp(-T(.4) / .15)])
def glitch(d=.25):
    t = T(d); x = np.repeat(rng.standard_normal(len(t) // 40 + 1), 40)[: len(t)]; return x * (np.sin(2 * np.pi * 26 * t) > 0) * .35
def meow(): 
    t = T(.45); f = 620 + 380 * np.sin(np.pi * t / .45); x = 2 * ((np.cumsum(f) / SR) % 1) - 1; return filt(x, [700, 2600], 'band') * np.sin(np.pi * t / .45) * .6
def bark():
    t = T(.28); f = 130 * np.exp(-t / .25) + 60; x = 2 * ((np.cumsum(f) / SR) % 1) - 1; return np.tanh(filt(x + rng.standard_normal(len(t)) * .4, [200, 1500], 'band') * 5) * np.sin(np.pi * np.minimum(1, t / .28)) * .8
def type_(): t = T(.05); return filt(rng.standard_normal(len(t)), [1500, 6000], 'band') * np.exp(-t / .007)

CH = [(50, [62, 65, 69]), (46, [62, 65, 70]), (43, [62, 67, 70]), (45, [61, 64, 69])]  # Dm Bb Gm A
MOT = [(0, 62, 1), (1, 65, 1), (2, 69, 1), (3, 67, .5), (3.5, 65, .5), (4, 64, 1), (5, 65, 1), (6, 62, 2)]
def ch(b): return CH[int(b // 4) % 4]

def heart(b, g=.8): put(b, kick(.4, 90, 38), g); put(b + .45, kick(.35, 80, 36), g * .7)
def ost(b0, b1, g=.3, up=0, step=.25):
    b = b0; i = 0
    while b < b1 - 1e-6:
        r, c = ch(b); n = [r + 12, c[0], c[1], c[2], c[1], c[0]][i % 6] if step == .25 else c[i % 3]
        put(b, spic(n + up), g * (1.25 if i % 4 == 0 else .8), .35 * (1 if i % 2 else -1), .25); b += step; i += 1
def drums(b0, b1, g=.8, dense=1):
    for k in np.arange(b0, b1 - 1e-6, .5):
        h = k - b0
        if h % 2 == 0: put(k, taiko(66), g, 0, .3)
        elif h % 2 == 1.5: put(k, taiko(82), g * .55, -.4, .3)
        elif h % 1 == .5 and dense > 1: put(k, taiko(96), g * .4, .4, .3)
        if h % 2 == 1: put(k, snare(), g * .55, .1, .25)
        if dense > 1: put(k + .25, hat(), g * .6, .3, .1)
def bass(b0, b1, g=.45):
    for k in np.arange(b0, b1 - 1e-6, .5): put(k, filt(saw(hz(ch(k)[0] - 12), T(.24), 3, .006), 700) * env(T(.24), .004, .2, .3, .02), g, 0, .03)

# ============ 第 1 幕（0–16 拍）: まじめなスポーツ映画
t = T(8.0); put(0, filt(saw(hz(38), t, 5, .01) + saw(hz(26), t, 3, .008), 220) * np.clip(t / 4, 0, 1) * np.clip((7.75 - t) / .1, 0, 1), .55, 0, .3)
for b in range(0, 14, 2): heart(b, .45 + b * .03)
for b, m in ((1, 74), (2, 77), (3, 81), (5, 79), (6, 77), (7, 76), (9, 77), (10, 81), (11, 86)): put(b, piano(m, 3), .42, .15, .8)
for b, m in ((1, 50), (5, 46), (9, 43), (13, 45)): put(b, piano(m, 3), .4, -.15, .6)
for b, ms in ((4, (58, 62, 65)), (8, (55, 62, 67)), (12, (57, 61, 64, 69))):
    for m in ms: put(b, strings(m, 2.2 if b < 12 else 1.75, .6), .16 + b * .008, (m % 5 - 2) * .2, .6)
put(8, crowd(3.6, 2.5), .22, 0, .4)
put(10, riser(2.75), .5, 0, .2)
# ============ なのに。（16）
def slam(b, g=1.0): put(b, boom(), g * .9, 0, .35); put(b, braam(), g * .55, 0, .5)
slam(16, 1.15); put(16, glitch(.3), .5); put(17.2, suck(.4), .7)
# ============ 42.195km（18–32）
put(18, whistle(.25), .0); put(18, gong(), .0)
put(18, crowd(3), .4, 0, .3); drums(18, 20, .9); ost(18, 20); bass(18, 20)
for b, m, d in ((18, 62, 1), (19, 65, 1)): put(b, brass(m, d * B), .5, 0, .4); put(b, brass(m - 12, d * B), .5, 0, .4)
put(20, coin(), .5)                                                      # 横スクロール = チップチューン
for i, m in enumerate((74, 77, 81, 79, 77, 76, 77, 74, 81, 86, 84, 81)): put(20 + i * .25, chip(m, .11), .8, .1, .05)
for i in range(6): put(20 + i * .5, tri((50, 50, 46, 46, 45, 45)[i], .22), .7, 0, 0); put(20.25 + i * .5, hat(), .8)
put(21.45, chip(70, .2, .5) * np.linspace(1, 0, len(T(.2))), .6)
put(23, boom(2), .7, 0, .3); put(23, bark(), .8, 0, .5); put(24.5, bark(), .7, .2, .5); drums(23, 26, .85); bass(23, 26); ost(23, 26)
for b, m, d in ((23, 69, 1), (24, 67, .5), (24.5, 65, .5), (25, 64, 1)): put(b, brass(m, d * B), .5, 0, .4); put(b, brass(m - 12, d * B), .5, 0, .4)
put(25.4, suck(.3), .6)
x = braam((38, 45, 50, 53), 1.6)[::-1]; put(26, x[-int(1.45 * SR):], .4, 0, .4); put(26, boom(1.2), .6)   # 天地逆転 = 逆再生
for i, m in enumerate((74, 69, 65, 62, 69, 65)): put(26 + i * .5, piano(m, .45)[::-1], .5, (-1) ** i * .5, .5)
put(29, whoosh(.7), .6, 0, .5); put(29, bell(86), .35, .2, .8); put(30, bell(81), .3, -.2, .8); put(31, bell(89), .3, .2, .8)   # 雲の上
for m in (62, 69, 74, 77): put(29, choir(m, 1.5), .3, (m % 3 - 1) * .4, .8)
# ============ 1500m（32–40）
put(32, punch(), .7); put(32, crowd(1.6), .35); put(32, taiko(60), .9); drums(32, 38, .75); bass(32, 38, .4); ost(32, 38, .3)
put(34, whoosh(), .6); put(36, whoosh(), .6); put(36, glitch(.15), .3)
put(38, boom(1.5), .6); put(38, T(.35) * 0 + np.sin(2 * np.pi * np.cumsum(700 * np.exp(-T(.35) / .12)) / SR) * np.exp(-T(.35) / .15), .35)  # 停止
put(38.6, ping(69), .5, 0, .4)
# ============ 800m（40–48）
put(40, taiko(60), .9); put(40, crowd(1.4), .3); drums(40, 42, .8); bass(40, 42); ost(40, 42)
for i, m in enumerate((69, 74, 69, 77, 69, 76, 74, 72)): put(42 + i * .25, chip(m, .11, .5), .7, 0, .05); put(42 + i * .25, chip(m - 5, .11, .125), .45, .2, .05)
for i in range(4): put(42 + i * .5, tri((50, 53, 46, 45)[i], .22), .8)
drums(44, 48, .85, 2); bass(44, 48); ost(44, 48, .3, 12)
for b in (44, 45, 46, 47): put(b, whoosh(.3), .5); put(b, taiko(58), .7, 0, .3)
# ============ トランポリン（48–60）: 踏み込み → 空中だけスロー → 宇宙
put(48, crowd(1.2), .3); put(48, whoosh(.5), .3); put(49, boom(2), .9, 0, .2); put(49, np.sin(2 * np.pi * np.cumsum(90 + 500 * T(.5)) / SR) * np.exp(-T(.5) / .25), .35)
for i, m in enumerate((74, 78, 81, 78, 86, 85)): put(50 + i * (1 / 3), bell(m, 1), .32, .2, .5)      # 空中のワルツ
for b in (50, 51): put(b, piano(50 if b == 50 else 45, 1), .6, 0, .4)
for i in range(8): put(50 + i * .25, type_(), .55, .1, .05)
put(52, riser(.95, 300, 5000), .55); put(52, filt(saw(hz(33), T(1.0), 3), 180) * np.clip(T(1.0) / .3, 0, 1), .5); put(52, crowd(1.4, .8), .4, 0, .4)
put(54, boom(3), .9, 0, .4); put(54, whoosh(1), .9)
for m in (50, 57, 62, 66, 69, 74): put(56, choir(m, 2.0), .22, (m % 5 - 2) * .2, .9); 
for i, m in enumerate((86, 90, 93, 98)): put(56 + i, bell(m, 2), .22, (-1) ** i * .5, 1)
put(57, ping(93), .25, .5, .8); put(59, ping(93), .25, -.5, .8)
# ============ サッカー（60–70）: サンバ
put(60, crowd(5, .1), .55, 0, .3); put(60, whistle(.4), .5, .2, .4)
for k in np.arange(60, 67, .25):
    h = round((k - 60) * 4) % 8
    if h in (0, 3, 4, 7): put(k, kick(.25, 120, 55), .75)
    put(k, hat(.06), .7 if h % 2 else .4, .4, .05)
    if h in (0, 2, 5, 7): put(k, np.sin(2 * np.pi * (900 if h % 4 else 680) * T(.09)) * np.exp(-T(.09) / .03), .35, -.4, .1)
    if h in (2, 6): put(k, snare(.12), .4)
for i, m in enumerate((69, None, 69, 71, 72, None, 71, 69, 67, None, 69, None, 64, None)):
    if m: put(60 + i * .5, brass(m, .2), .4, .1, .2); put(60 + i * .5, brass(m - 5, .2), .3, -.1, .2)
put(66, ping(81), .6, 0, .3); put(66.25, ping(86), .7, 0, .3); put(67, punch(), .3)
put(67, crowd(2.2, .05), .85, 0, .3); put(68, taiko(50), .9); put(69, whistle(.18), .5, 0, .3); put(69.4, whistle(.3), .5, 0, .3)
# ============ ボクシング（70–80）
put(70, gong(), 1, 0, .4); put(70, gong(), .8, 0, .4); put(70, crowd(4), .3)
for k in np.arange(70, 80, 1): put(k, kick(.4, 160, 45), 1); put(k + .5, snare(), .75, 0, .2); put(k + .75, kick(.2), .5)
for k in np.arange(72, 80, 1): put(k, punch(), .95, (-1) ** int(k) * .15, .15)
for k in np.arange(70, 80, .5): put(k, np.tanh(3 * saw(hz((38, 38, 41, 38, 43, 38, 41, 36)[int((k - 70) * 2) % 8]), T(.2), 3)) * env(T(.2), .003, .15, .3, .02), .22, 0, .05)
for i, m in enumerate((74, 77, 81, 86)): put(75 + i * .25, chip(m, .1), .6)
put(79.3, suck(.35), .6)
# ============ 棒高跳び（80–89）: ピアノと弦
for b, m in ((80, 74), (81, 77), (82, 81), (83, 79), (83.5, 77), (84, 76), (85, 77)): put(b, piano(m, 2.5), .55, .1, .7)
for b, ms in ((80, (50, 57, 62, 65)), (82, (46, 58, 62, 65)), (84, (43, 55, 58, 62))):
    for m in ms: put(b, strings(m, 1.15, .2), .22, (m % 5 - 2) * .2, .6)
heart(84, .5); heart(85, .6)
put(85, suck(.48), .6); put(86, shutter(), 1.0); put(86, boom(2), .55, 0, .4); put(86.02, crowd(1.7, .05), .5, 0, .4)
for m in (50, 57, 62, 66, 69, 74, 78): put(86, choir(m, 1.45), .24, (m % 5 - 2) * .2, .8); put(86, strings(m, 1.45, .03, 4500), .16, 0, .5)
# ============ 競歩（89–98）: 配信の lo-fi
for k in np.arange(89, 98, .5):
    h = (k - 89) % 2
    if h in (0, 1.5): put(k, kick(.3, 110, 50), .8)
    if h == 1: put(k, snare(.15), .5)
    put(k + .29, hat(), .5, .2)
for b, ms in ((89, (62, 65, 69, 72)), (91, (58, 62, 65, 69)), (93, (55, 58, 62, 65)), (95, (57, 61, 64, 67)), (97, (57, 61, 64, 67))):
    for m in ms: put(b, piano(m, 1.0), .3, 0, .3)
for i, b in enumerate(np.concatenate([np.arange(91, 93, .5), np.arange(93, 95, .33), np.arange(95, 98, .17)])): put(b, ping(84 + (i * 5) % 12), .28, (-1) ** i * .6, .1)
put(93, punch(), 1); put(93, glitch(.15), .3); put(95, coin(), .8); put(95.5, coin(), .5, .3); put(96, coin(), .5, -.3); put(95, riser(1.45, 300, 6000), .5)
# ============ 畳みかけ（98–108）
put(98, boom(2), .8, 0, .3); put(98, braam((38, 45, 50, 53), 1.5), .4, 0, .4)
drums(98, 107, .95, 2); bass(98, 107, .5); ost(98, 107, .36); ost(98, 107, .22, 12)
for b, m, d in MOT:
    for o in (0, 12): put(98 + b, brass(m + o, d * B), .42, -.1, .4)
for m in (69, 73, 76, 81): put(106, brass(m, .48, 2600), .3, 0, .4)
for i, k in enumerate(np.concatenate([np.arange(102, 104, .25), np.arange(104, 107, .125)])): put(k, snare(), .16 + i * .017, 0, .2)
put(102, riser(2.5, 200, 8000), .8)
for k in (100, 101, 102, 103, 104, 104.5, 105, 105.5, 106, 106.25, 106.5, 106.75): put(k, taiko(56), .7, 0, .3)
# ============ 静寂（107–110）
put(107, boom(1.6), .5, 0, .8); heart(108, .8); heart(109, .9)
put(108, piano(74, 2), .35, 0, .9); put(109, piano(77, 1.2), .35, 0, .9); put(109.2, suck(.4), .75)
# ============ タイトル（110–117）
slam(110, 1.25); put(110, crowd(4.5, .05), .45, 0, .4)
for b, m, d in ((110, 74, 1), (111, 77, 1), (112, 81, 1), (113, 79, .5), (113.5, 77, .5), (114, 78, 3)):
    for o, g in ((0, .42), (-12, .4)): put(b, brass(m + o, d * B, 2400), g, 0, .5)
for m in (38, 50, 57, 62, 66 - 1, 69): put(110, strings(m, 2.0, .02, 3500), .2, (m % 5 - 2) * .2, .5)
for m in (38, 50, 57, 62, 66, 69, 74): put(114, strings(m, 1.6, .02, 3500), .2, (m % 5 - 2) * .2, .6); put(114, choir(m + 12 if m < 50 else m, 1.6), .14, 0, .8)
for b in (110, 111, 112, 113, 113.5, 114): put(b, taiko(58), .9, 0, .35)
put(114, boom(2.5), .6, 0, .4)
# ============ おまけ（117–120）
put(117.6, ping(81), .55, 0, .3); put(118.6, bark(), .35, .3, .4)

# ---- 仕上げ: 残響・無音の締め・リミッター
t = T(2.6); ir = np.stack([filt(rng.standard_normal(len(t)), 6000) * np.exp(-t / .55) * np.clip(t / .02, 0, 1) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
rv = np.stack([fftconvolve(wet[c], ir[c])[: dry.shape[1]] for c in range(2)])
mix = dry + rv * .9
def gate(b0, b1, g):  # 間を作る
    i, j = int(b0 * B * SR), int(b1 * B * SR); r = int(.012 * SR); e = np.ones(mix.shape[1]); e[i:j] = g; e[i - r:i] = np.linspace(1, g, r); e[j:j + 40] = np.linspace(g, 1, 40); mix[:] *= e
gate(15.5, 16, .0); gate(17.92, 18, .1); gate(109.8, 110, .0)
mix = mix[:, :N]
mix = np.stack([filt(c, 28, 'high') for c in mix])
mix *= 1.15 / np.percentile(np.abs(mix), 99.7)
mix = np.tanh(mix * .95) * .93
fade = int(.35 * SR); mix[:, -fade:] *= np.linspace(1, 0, fade)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1).T * 32767).astype('<i2').tobytes())
for a in range(0, 120, 8): print(a, f'{20*np.log10(np.sqrt((mix[:, int(a*B*SR):int((a+8)*B*SR)]**2).mean())+1e-9):.1f}dB', end='  ')
