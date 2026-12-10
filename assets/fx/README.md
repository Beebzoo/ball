# BALL's fun kit (`assets/fx`)

One motion, feedback and celebration vocabulary for every game, so playing feels like one app. `fx.js` (window.fx)
and `fx.css` (fetched by fx.js), about 4 KB gzipped together. Test: `node _tests/fx-test.js`.

The kit is built **on** the app's feel system, not beside it:

| The kit uses | From the app |
| --- | --- |
| whether anything moves | `moOK()`: reduced motion, Settings' "Lighter effects" and the low-end probe |
| sound | `snd` (the synth) and Settings' "Sound" (`sndOn()`) |
| vibration | `haptic()` and Settings' "Vibration" (`hapOn()`) |
| right / wrong sound and buzz | `fb.correct` / `fb.wrong` (the chime that climbs with the run) |
| one moment per screen, tap to skip, brief from the 4th time | `celebrate()` |
| colours | the logo's five stripes `--s1..--s5` (sky, pitch, gold, orange, red) and the page's `--th-page` |

## Calling it from index.html

The script is deferred. **Always** reach it through `fxk()`, which returns `window.fx` or `null` (the tests' vm, a slow
line). A game without the kit plays exactly as before.

```js
const f = fxk(); if(f) f.right(el);
```

## The API

All of them return at once and never wait for an animation. `el` may be an element or a selector.

| Call | What it does | Time |
| --- | --- | --- |
| `fx.right(el, {delay, sound, inARow})` | Answer right: a 3 px lift and the five stripes sweep across `el`. Plays `fb.correct` (chime + buzz) unless `sound:false`. | 260 ms (+ `delay`) |
| `fx.wrong(el, {delay, sound})` | Answer wrong: a short shake and a red edge that fades. Plays `fb.wrong` unless `sound:false`. | 280 ms shake, 600 ms edge |
| `fx.count(el, from, to, {duration, delay, prefix, suffix, format})` | A number counts up with an ease-out, then settles with a small overshoot (scale 1.14 then .98). Returns `{finish()}`. | 520 ms default, 240 ms settle |
| `fx.burst(x, y, {size:"s"\|"m"\|"l"})` | Short stripes in the five colours fly out from a point (10 / 16 / 26 pieces). `fx.at(el)` gives an element's middle. | 560 to 680 ms |
| `fx.wipe(next)` | The five stripes sweep across, each band fully in its colour (the middle one leads, the ball's round front), `next()` runs at full cover, they sweep off. A touch ends it at once. | 34 + 170 cover, 170 + 34 reveal: about 410 ms |
| `fx.streak(el, n, of, {delay, sound})` | A streak meter answers. `el`'s children are the segments. `n < of`: segment `n` lights in its stripe colour. `n >= of`: the whole bar in a wave of the five, with a pulse. | 360 / 420 ms |
| `fx.celebrate(kind, {at, moment, count, sound})` | `win`, `medal`, `record`, `perfect`: the logo's ball rolls in on its stripes above `at` and a burst comes off it where it lands (large for `perfect`). Opens a tier-2 `celebrate()` moment, or joins `moment` if you already have one. | 1150 ms, 820 ms brief |
| `fx.haptic(kind)` | `right`, `wrong`, `tap`, `select`, `streak`, `celebrate` (or any `HAPTIC` name). | |
| `fx.sound(kind)` | `right`, `wrong`, `tap`, `tick`, `streak`, `celebrate`. Returns false when Sound is off. | |
| `fx.ok()`, `fx.busy()`, `fx.end()`, `fx.T` | Motion allowed? Wipe running? End a wipe or moment now. The times. | |

## When to use which, and when not

- **Right / wrong**: on the element the player chose, once per answer. Not on rows that only show a result, not on
  a list of ten. If the game already calls `fb.correct` / `fb.wrong`, pass `{sound:false}` or call the kit instead of
  fb, never both (two chimes). Don't put it on a template that already marks the verdict with `.fbyes` / `.fbno`.
- **Land it on the moment**: if the verdict is revealed by an animation (a stamp, a flip), pass `delay` so the kit
  lands with it (Letter Box: 1000 ms, the stamp's own landing). With reduced motion, `delay` is ignored.
- **Count**: a score, a total, points won, on a result screen the first time it is shown. Not on every redraw (keep
  a key, like `DRBAR_LAST` or `LB_FX`), not on a clock, not on a number that changes while the player types.
- **Burst**: small (`s`) for a bonus or a streak milestone, `m` for a win, `l` only for perfect. Never on an ordinary
  right answer.
- **Wipe**: entering a game, and big moments (a final, full time of a tournament). Never for a tab, a sheet, a
  next question or anything done many times a minute. It replaces other screen animations for that change (render
  takes the card's tap away so the card doesn't grow under it, and b6Screen doesn't slide).
- **Streak**: on the answer that moves the meter. The full wave only when the meter pays out.
- **Celebrate**: a win, a medal, a record, a perfect round. One per screen (the ladder refuses a second). Put `at` on
  the title, never on buttons; the layer takes no taps, and a tap anywhere skips it.
- **Never** on typing, arrow keys or a held key (the kit skips motion while an input has focus or a key repeats), and
  never the same effect on the same element twice within 200 ms.

## Rules every effect keeps

- transform and opacity only (keyframes are checked by the test), GPU-friendly, no layout reads in a loop.
- Nothing blocks the next tap: overlays have `pointer-events:none`; the wipe is the one cover and ends on a touch;
  a delayed effect on an element that has gone (the player moved on) does nothing.
- Reduced motion, Lighter effects, a low-end phone, a hidden tab: no motion. `count` shows the final number, `wipe`
  calls `next()` at once, `burst`/`streak`/`celebrate` draw nothing, `right`/`wrong` only play their sound and buzz.
- Sound and vibration follow Settings' Sound and Vibration switches.
- Colours: the five stripes and the page's navy only. Dark and light pages alike.
- No flashing: each effect fades once; nothing repeats above 3 Hz. Nothing is said by colour alone (the game's
  words and stamps carry the verdict, the kit only adds feel).

## Timing values (`fx.T`)

right 260, wrong 280, count 520, pop (settle) 240, burst 560, wipeIn 170, wipeOut 170, wipeLag 34, streak 420,
celebrate 1150. Curves: `--ease-out` cubic-bezier(.23,1,.32,1) for everything that enters or answers, ease-in-out
cubic-bezier(.77,0,.175,1) for the wipe leaving.

## Round 1 pilots (copy these)

1. **Into a game from the home** (`fxWipeFor`, `fxWipeDraw` before `render()`): a card in today's three, when the
   screen being opened is that card's game.
2. **Daily Ball's result** (`dsDoneFx`, `dsPerfect`): the right answers and the style count up when the result first
   lands; a perfect day adds `fx.celebrate("perfect", {moment, at: "#stage .dstitle"})` inside the daily's own moment.
3. **Letter Box's VAR check** (`lbVarFx`): right / wrong on each side's box, landing with the stamp, once per box.
4. **Higher or Lower's +10** (`dressFx`, `dressPot`): the bar's wave and a small burst off the chip when the run
   pays; the chip's +10 counts with `fx.count`.

## App-wide, from the shell (fun round, 10 Dec 2026)

Games get these for free; don't add them again in a game:

- **The wipe into every game from the home** (`fxWipeFor`: any card, today's three, the raised Play, Continue,
  Matchday's steps) and **from a match's screen to its results** (full time). Inside a wipe a game starts itself, render
  neither wipes again nor runs a View Transition.
- **"+N XP" counts up** on every end card (`fxAfter`, from `moAfter`): `xpLineHTML`'s line and the XP card's
  `.pghead b.gold`, once per page.
- **A level up** anywhere is a moment (`lvWatch` in `progSave`, `lvUpShow`): the strip under the screen's XP figure.
- **Today's three done** knits the scarf's row under the verdict (`threeKnit`).
- **Confetti** (`celebrate()` tier 3) is the five stripes as short stripes.

## Adding it to a game (round 2)

1. Find where the game decides right or wrong. If it calls `fb.correct(el)` / `fb.wrong(el, rightEl)`, keep that for
   the sound and the `.fbyes`/`.fbno` marks, or swap to `f.right(el)` / `f.wrong(el)`; not both.
2. Find the result screen's first draw (not the re-open) and count its main number with `f.count`.
3. Find the game's win / record and use `f.celebrate(kind, {at: title})` (or pass the `moment` the game already opens).
4. Add a check to the game's test that the call is guarded by `fxk()`.
