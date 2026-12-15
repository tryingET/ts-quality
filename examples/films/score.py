#!/usr/bin/env python3
"""Paper Circuits — four instrumental cues; 120 bpm, 4/4, no samples.

python3 score.py 9 path/to/mix.wav   # NumPy + SciPy; also 8 / 7 / 6
Instrument and foley times in seconds. Charts use sixteenths, MIDI pitches.
"""

import argparse
import wave
from pathlib import Path

import numpy as np
from numpy import exp, pi, sin
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48_000
TAU = 2 * pi
BARS = {9: 18, 8: 12, 7: 12, 6: 12}


def timebase(duration):
    return np.arange(round(duration * SR)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def window(t, attack, release):
    # Smooth both edges, including choked cymbals and cut bass notes.
    return sin(pi / 2 * np.minimum(1, t / attack)) ** 2 * sin(
        pi / 2 * np.minimum(1, (t[-1] - t) / release)) ** 2


class Studio:
    def __init__(self, film):
        self.film = film
        self.rng = np.random.default_rng(413 + film)
        self.mix = np.zeros((2, SR * BARS[film] * 2))
        self.room = np.zeros_like(self.mix)
        self.bass = np.zeros_like(self.mix)
        self.duck = np.ones(self.mix.shape[1])

    def noise(self, t, lo, hi):
        bp = butter(2, (lo, hi), btype='bandpass', fs=SR, output='sos')
        return sosfilt(bp, self.rng.normal(size=len(t))) * np.sqrt(SR / (2 * (hi - lo)))

    def place(self, at, x, gain, pan=0, send=.12, low=False):
        i = round(at * SR)
        j = min(i + len(x), self.mix.shape[1])
        if i >= j:
            return
        k = gain * np.sqrt([1 - pan, 1 + pan])[:, None]
        pair = k * x[:j - i]
        bus = self.bass if low else self.mix
        bus[:, i:j] += pair
        self.room[:, i:j] += send * pair

    def kick(self, at, gain=1):
        t = timebase(.34)
        p = TAU * (50*t + 1.65*(1-exp(-t/.017)) + .92*(1-exp(-t/.002)))
        x = np.tanh(1.7*sin(p)) * exp(-t*12) + .21*self.noise(t, 600, 5100)*exp(-t*310)
        self.place(at, x * window(t, .0005, .03), .445*gain, send=.02)
        i = round(at * SR)
        region = self.duck[i:i+len(t)]
        region *= 1 - .72*exp(-t[:len(region)]*19)

    def snare(self, at, gain=1, brush=False):
        t = timebase(.29)
        skin = sin(TAU*(188*t + .88*(1-exp(-t/.007)))) + .65*sin(TAU*342*t)
        snap = .56*self.noise(t, 1900, 11500) + .36*self.noise(t, 580, 2800)
        x = .7*skin*exp(-t*33) + snap*exp(-t*(13 if brush else 20))
        self.place(at, x * window(t, .009 if brush else .001, .04), .28*gain, -.06, .25)

    def hat(self, at, gain, open_hat=False):
        t = timebase(.26 if open_hat else .079)
        hiss = self.noise(t, 6400, 13200) + .32*self.noise(t, 3800, 5900)
        self.place(at, hiss * exp(-t/(t[-1]*.26)) * window(t, .001, .022),
                   .075*gain, .32 if open_hat else self.rng.uniform(-.42, -.14))

    def thump(self, at, note, duration, gain):
        t = timebase(duration)
        phase = TAU * hz(note) * (t + .0007*(1-exp(-t/.008)))
        x = (.73*sin(phase) + .65*sin(2*phase)*exp(-3*t) + .41*sin(3*phase)*exp(-5*t)
             + .17*sin(5*phase)*exp(-12*t) + .075*self.noise(t, 750, 2600)*exp(-80*t))
        x = np.tanh(1.25*x) * exp(-t*1.7) * window(t, .003, .03)
        self.place(at, x, .29*gain, send=0, low=True)

    def key(self, at, note, duration, gain, pan, mallet=False):
        # Tines: a woody onset, slight inharmonic bell, beating strings behind it.
        t = timebase(duration)
        p = TAU*hz(note)*(t + .00011*sin(TAU*4.9*t))
        attack, send = .01, .37
        if mallet:
            attack = .003
            if self.film == 9:    # steel tongue
                x = sin(p + 1.23*exp(-13*t)*sin(2.01*p)) + .36*sin(4.05*p)*exp(-14*t)
                x += .18*sin(7.82*p)*exp(-33*t) + .15*self.noise(t, 900, 2600)*exp(-143*t)
                x *= exp(-3*t)
            elif self.film == 8:  # frosted glass
                send = .61
                x = (.86*sin(p) + .42*sin(2.009*p) + .21*sin(5.03*p)*exp(-6*t))*exp(-2.2*t)
            elif self.film == 7:  # dry picked strings
                send = .2
                x = np.tanh(1.45*(sin(p)+.42*sin(2*p)+.33*sin(5*p)*exp(-8*t)))
                x += .24*self.noise(t, 1300, 3900)*exp(-105*t)
                x *= exp(-4.4*t)
            else:                 # breathy reed
                attack = .021
                x = .79*sin(p) + .33*sin(3*p) + .19*sin(5*p) + .12*sin(7*p)
                x = (x + .049*self.noise(t, 850, 3300))*exp(-2.5*t)
        else:
            x = .72*sin(p) + .33*sin(1.004*p) + .22*sin(2.002*p)*exp(-3*t)
            x += .15*sin(3.017*p)*exp(-9*t) + .13*sin(5*p)*exp(-20*t)
            x *= exp(-2.2*t)
        self.place(at, x * window(t, attack, .07), gain, pan, send)

    def click(self, at, freq, gain, pan=0, ring=.075):
        # Modal percussion: wood, switch or ringing steel depending on decay.
        t = timebase(4*ring)
        x = sum(sin(TAU*freq*r*t) * exp(-t*d/ring) / d
                for r, d in ((1, 1), (1.51, 1.9), (2.79, 2.7), (4.11, 3.8)))
        x += .6*self.noise(t, 1100, 6900)*exp(-t*205)
        self.place(at, x * window(t, .00065, .025), gain, pan, .29)

    def wind(self, at, duration, gain, pan, rise=True):
        t = timebase(duration)
        u = t / duration
        f = u if rise else 1-u
        x = self.noise(t, 170, 1050)*(1-f) + .57*self.noise(t, 1100, 5300)*f
        self.place(at, x * sin(pi*u)**1.15, gain, pan, .23)

    def glide(self, at, duration, start, end, gain, pan=0):
        t = timebase(duration)
        p = TAU*np.cumsum(np.geomspace(start, end, len(t)))/SR
        x = (sin(p) + .25*sin(2*p)) * window(t, .014, .06) * exp(-t/duration)
        self.place(at, x, gain, pan, .22)

    def master(self, out):
        # Small, bright room and quiet opposite-side tape taps. Only duck the bass.
        self.mix += self.bass * self.duck
        for i in range(2):
            t = timebase(.85)
            ir = self.noise(t, 270, 6850)*window(t, .027, .1)*exp(-8*t)
            ir *= .68/np.linalg.norm(ir)
            self.mix[i] += fftconvolve(self.room[i], ir)[:self.mix.shape[1]]
            dt = round(SR * (.375 if i else .25))
            self.mix[i, dt:] += .36*self.room[1-i, :-dt]
        filt = butter(2, 30, btype='highpass', fs=SR, output='sos')
        x = np.tanh(1.13*sosfilt(filt, self.mix))
        x[:, -SR:] *= np.cos(np.linspace(0, pi / 2, SR))**2
        pcm = np.rint(x.T*(27000/np.max(np.abs(x)))).astype('<i2')
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open('xb') as f, wave.open(f, 'wb') as wav:
            wav.setparams((2, 2, SR, 0, 'NONE', 'uncompressed'))
            wav.writeframes(pcm.tobytes())


# Offsets above bass: third, colour tone, extension, top string.
VOICES = {
    'm': (15, 22, 26, 31), 'M': (16, 23, 26, 31), 'd': (16, 22, 26, 33),
    'b': (16, 22, 25, 31), 'h': (15, 18, 22, 29), 's': (15, 21, 26, 31),
    'D': (15, 18, 21, 27), '6': (16, 21, 26, 31),
}
# One bar per row: root, voicing, melody (step / pitch / length).
CHART = {
    9: [  # Pinball, E Dorian. Leave a two-bar hole for the launcher's bumpers.
        (28, 'm', [(0, 71, 3), (3, 74, 3), (6, 78, 4), (11, 76, 5)]),
        (33, 'd', [(2, 73, 4), (7, 71, 3), (10, 69, 5)]),
        (36, 'M', [(0, 67, 3), (6, 71, 3), (12, 74, 4)]),
        (35, 'b', [(3, 72, 3), (6, 71, 3), (9, 69, 4), (14, 66, 2)]),
        (28, 'm', [(0, 64, 5), (6, 71, 4), (11, 74, 2), (14, 76, 3)]),
        (38, 'M', [(2, 78, 5), (9, 76, 3), (12, 73, 3)]),
        (36, 'M', [(0, 67, 3), (4, 71, 3), (8, 74, 3), (12, 76, 4)]),
        (35, 'b', [(0, 78, 4), (6, 81, 3), (10, 78, 3)]),
        (28, 'm', []), (33, 'd', []),
        (30, 'h', [(0, 69, 4), (6, 72, 4), (10, 76, 3), (13, 78, 3)]),
        (35, 'b', [(3, 75, 4), (9, 72, 3), (12, 71, 4)]),
        (36, 'M', [(0, 67, 4), (11, 71, 4)]),
        (35, 'b', [(2, 72, 4), (10, 75, 4)]),
        (28, 'm', [(0, 71, 3), (3, 74, 3), (6, 78, 4), (11, 76, 5)]),
        (33, 'd', [(2, 73, 3), (5, 76, 2), (7, 81, 4), (12, 78, 3)]),
        (28, 'm', [(0, 76, 8), (9, 71, 3), (12, 74, 4)]),
        (28, 'm', [(0, 76, 12)]),
    ],
    8: [  # Iris, glassy half-time, D major.
        (38, 'M', [(0, 69, 5), (6, 73, 5), (12, 76, 5)]),
        (35, 'm', [(2, 74, 8), (11, 71, 5)]),
        (28, 'm', [(0, 67, 4), (4, 71, 4), (9, 74, 6)]),
        (33, 'd', [(0, 73, 5), (8, 71, 5)]),
        (38, 'M', [(0, 69, 9), (12, 66, 4)]),
        (31, 'M', [(0, 62, 4), (5, 66, 4), (10, 69, 6)]),
        (28, 'm', [(0, 71, 6), (7, 67, 6)]),
        (37, 'b', [(0, 68, 6), (6, 71, 4), (12, 74, 4)]),
        (30, 'm', [(0, 73, 4), (4, 76, 4), (8, 80, 5)]),
        (33, 'd', [(0, 81, 8), (11, 78, 4)]),
        (38, 'M', [(0, 76, 6), (6, 73, 5), (12, 69, 4)]),
        (38, 'M', [(0, 74, 13)]),
    ],
    7: [  # Printing, clipped clavinet, G minor.
        (31, 'm', [(0, 67, 3), (3, 70, 2), (6, 74, 3), (10, 77, 3)]),
        (36, 'd', [(0, 76, 4), (9, 74, 4), (13, 72, 2)]),
        (34, 'M', [(0, 70, 3), (3, 74, 3), (6, 77, 4), (12, 81, 3)]),
        (38, 'b', [(6, 75, 3), (9, 74, 4)]),
        (31, 'm', [(0, 70, 3), (6, 69, 3), (11, 67, 4)]),
        (33, 'd', [(2, 73, 2), (5, 76, 3), (8, 79, 6)]),
        (38, 'm', [(0, 77, 3), (6, 76, 3), (12, 74, 3)]),
        (38, 'b', [(0, 75, 3), (8, 69, 4)]),
        (39, 'M', [(0, 67, 3), (3, 70, 2), (6, 74, 3), (10, 77, 3)]),
        (38, 'b', [(0, 78, 6), (9, 75, 4), (13, 74, 2)]),
        (31, 's', [(0, 70, 4), (6, 69, 4), (12, 67, 3)]),
        (31, 's', [(0, 79, 12)]),
    ],
    6: [  # Switching, F blues. The eighths swing like the rods of a little train.
        (29, 'd', [(0, 72, 3), (4, 75, 3), (6, 79, 4), (12, 77, 4)]),
        (34, 'd', [(0, 74, 4), (6, 72, 4), (12, 70, 3)]),
        (29, 'd', [(0, 69, 4), (4, 72, 3), (8, 75, 3), (12, 77, 3)]),
        (36, 'd', [(6, 76, 4), (10, 72, 4)]),
        (34, 'd', [(0, 70, 4), (4, 74, 4), (8, 77, 4), (12, 80, 4)]),
        (35, 'D', [(0, 77, 6), (8, 74, 5)]),
        (29, 'd', [(0, 72, 3), (4, 75, 3), (6, 79, 4), (12, 77, 4)]),
        (38, 'd', [(0, 78, 4), (6, 76, 4), (10, 74, 4)]),
        (31, 'm', [(0, 70, 5), (6, 69, 4), (12, 67, 4)]),
        (36, 'd', [(0, 64, 4), (6, 67, 4), (12, 70, 4)]),
        (29, '6', [(0, 69, 5), (6, 72, 4), (12, 74, 3)]),
        (29, '6', [(0, 77, 12)]),
    ],
}


# Kick, snare and piano upbeats. A rest in the kit gives each machine the floor.
BEAT = {
    9: ((0, 6, 8, 11), (4, 12), (0, 6, 11)),
    8: ((0, 7, 12), (8,), (0, 10)),
    7: ((0, 3, 8, 10), (4, 12), (0, 3, 6, 10, 14)),
    6: ((0, 8), (4, 12), (2, 6, 10, 14)),
}
BREAKS = {9: {8, 9}, 8: {0, 6}, 7: {3, 7}, 6: {3, 5}}


def ensemble(s, film):
    bars = CHART[film]
    for i, (root, colour, tune) in enumerate(bars):
        def when(step):
            late = {9: .013, 8: .023, 7: .008, 6: .061}[film]
            return 2*i + .125*step + (late if step % 4 == 2 else 0)

        last = i == len(bars)-1
        space = i in BREAKS[film] or last
        kicks, snares, keys = BEAT[film]
        if space:
            kicks, snares, keys = (0,), (), (0,)
        elif i % 2:
            kicks = kicks[:-1] + (14,)
            if film != 6:
                s.snare(when(11), .21, True)
        for step in kicks:
            s.kick(when(step), .82 if step % 4 else 1)
        for step in snares:
            s.snare(when(step)+.009, .8 if film == 6 else 1, film in (6, 8))
        if not space:
            for k in range(8):
                accent = .63 if k % 2 else .94
                s.hat(when(k*2), accent*s.rng.uniform(.85, 1.15), k == 7 and i % 2 == 1)
                if film == 7 and k in (0, 4, 5):
                    s.hat(when(k*2+1), .35)
            if i % 4 == 3:
                for k, freq in enumerate((193, 148, 117)):
                    s.click(when(13+k), freq, .19, -.3+k*.32, .068)

        next_root = bars[(i+1) % len(bars)][0]
        third = VOICES[colour][0]-12
        fifth = 6 if colour in ('h', 'D') else 7
        walk = [(0, 0, 4), (4, third, 4), (8, fifth, 4), (12, next_root-root-1, 4)]
        figure = {
            9: [(0, 0, 4), (5, 12, 1), (6, fifth, 2), (8, 0, 3), (11, 12, 2)],
            8: [(0, 0, 7), (7, fifth, 4), (12, 12, 3)],
            7: [(0, 0, 2), (3, 12, 2), (6, fifth, 2), (8, 0, 2), (10, third, 3)],
            6: walk,
        }[film]
        if space:
            figure = [(0, 0, 10)]
        elif i % 2 and film in (9, 7):
            figure.append((14, next_root-root-1, 2))
        for step, offset, length in figure:
            s.thump(when(step), root+offset, length*.117, 1 if step == 0 else .78)
        for step in keys:
            length = 1.5 if space else {9: .41, 8: .96, 7: .21, 6: .33}[film]
            for j, semitones in enumerate(VOICES[colour]):
                t = when(step) + j*(.021 if film == 8 else .006)
                note = root + semitones + (12 if root < 31 and j == 0 else 0)
                s.key(t, note, length, .093 if film == 8 else .082, -.55 + j*.35)
        for step, note, length in tune:
            s.key(when(step), note, length*.125, .202, -.18 if i % 2 else .15, True)


def pinball(s):
    s.glide(0, .51, 1047, 164, .14, -.31)
    for i in range(6):
        s.click(.5+i*.25, 330*2**((i % 3)*.25), .22, -.55+i*.19, .053)
    for i in range(7):
        t = 4+i*.375
        pan = (-1)**i * .56
        s.wind(t, .35, .069, pan)
        s.click(t+.29, 250+i*62, .14, pan, .028)
    for t in (8, 9.5, 11):
        s.click(t, 1370, .145, .3, .035)
        s.click(t+.064, 626, .155, -.2, .07)
    for i in range(36):
        s.click(12+i*.1, 180+6*i, .066, -.74+i*.04, .023)
    for t, note, pan in ((17, 76, -.5), (18, 81, .5)):
        s.click(t, hz(note), .29, pan, .27)
        s.click(t+.012, hz(note+12), .074, -pan, .38)
    s.glide(19, .49, 345, 71, .21)
    for i in range(14):
        s.click(20+i*.125, 382+i*31, .092, .67*sin(i), .048)
    s.glide(22, .21, 414, 621, .145)
    s.glide(22.25, .21, 621, 414, .145)
    for i in range(42):
        t = 24+.081*i
        s.wind(t, .055, .061, .5*sin(i*.27), False)
        s.click(t+.008, 120+i % 3*17, .086, .34, .017)
    s.wind(27.29, .72, .12, -.3)
    for i, n in enumerate((64, 71, 76, 78)):
        s.click(28+.25*i, hz(n), .17, -.55+i*.34, .15)


def iris(s):
    for i in range(12):
        s.click(.085*i+.009*i*i, 410+31*i, .10, .45*sin(i), .029)
    s.wind(.16, 1.67, .079, -.4)
    for t in (4.5, 6.5, 16, 18):
        s.glide(t-.32, .29, 350, 770, .053, -.38)
        s.click(t, 926, .145, .35, .038)
        s.click(t+.068, 375, .137, -.35, .068)
    for i, note in enumerate((67, 69, 71, 74, 78, 81)):
        s.key(8.13+.5*i, note, .72, .102, .52*sin(i), True)
    s.wind(11.87, .92, .075, .5, False)
    s.glide(13.5, .61, 370, 185, .091)
    s.wind(15.15, .81, .092, -.6)


def press(s):
    for t in (1, 2.5, 8.5, 10.5, 13.5, 17, 18.5):
        s.wind(t-.25, .28, .105, -.34)
        s.click(t, 131, .38, 0, .091)
        s.snare(t+.015, .8)
        s.click(t+.093, 880, .13, .32, .038)
    for i in range(8):
        s.click(4+.125*i, 345+(i % 3)*30, .11, -.45+i*.1, .031)
    s.glide(6, .28, 466, 155, .189)
    s.wind(6.11, .38, .099, .31, False)
    for i in range(14):
        s.click(8+i*.128, 164, .083, .24, .034)
    s.click(14, 622, .23, .42, .165)
    s.click(14.057, 311, .20, -.42, .15)
    s.wind(15.14, .88, .096, -.45)


def train(s):
    for i in range(40):
        t = i*.5
        if int(t/2) in BREAKS[6]:
            continue
        s.click(t, 220, .091, -.5, .046)
        s.click(t+.093, 280, .085, .5, .034)
        s.wind(t+.16, .29, .049, .3, False)
    for t, n in ((.5, 65), (1, 65), (12.5, 65), (13, 65)):
        for offset in (0, 7):
            s.glide(t, .32, hz(n+offset)*.975, hz(n+offset), .095, .25)
    s.glide(5.85, .58, 449, 77, .12)
    s.click(6, 182, .3, 0, .158)
    for t in (8.5, 9.5, 10.5):
        s.click(t, 255, .18, -.4, .078)
        s.click(t+.088, 540, .19, .4, .11)
    s.wind(11.53, .58, .096, -.35)
    for i in range(4):
        s.click(16.5+i*.75, hz(79), .134, .31, .166)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('film', type=int, choices=BARS)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    s = Studio(args.film)
    ensemble(s, args.film)
    {9: pinball, 8: iris, 7: press, 6: train}[args.film](s)
    # Shared ident: paper rush, two register pins, then a firm landing.
    close = BARS[args.film]*2-4
    s.wind(close-.6, .68, .098, .18)
    s.click(close, 142, .25, 0, .11)
    s.click(close+1.5, 461, .12, -.34, .061)
    s.click(close+1.75, 921, .11, .34, .043)
    s.click(close+2, hz(CHART[args.film][-1][2][0][1]), .156, 0, .36)
    s.master(args.output)


if __name__ == '__main__':
    main()
