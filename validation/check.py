"""Compares the published results with other people's software, with solutions from textbooks and with another method.

    python validation/check.py MOMENTS KERNEL [OPTION ...]

MOMENTS is what web/validate/moments.ts printed. KERNEL and its options start the kernel's command-line program. The numbers of
the checks are those in docs/science.md. Nothing here is proved. V13 to V15 are about numbers that the code of the page calculated.
What they are compared with comes from elsewhere, and so does everything in the other checks.
"""
import json
import random
import subprocess
import sys
from functools import cache
from math import acos, cos, pi
from pathlib import Path

import numpy
from astropy import units
from astropy.cosmology import LambdaCDM
from scipy.integrate import solve_ivp

MOMENTS, *KERNEL = sys.argv[1:]
DATA = Path(__file__).resolve().parents[1] / "data"
STRIPS = 65535
UNIT = 10**7

failed = False


def report(name: str, wrong: list, told: str) -> None:
    global failed
    failed |= bool(wrong)
    print(f"{'BAD ' if wrong else 'ok  '} {name}: {told}")
    for one in wrong[:5]:
        print(f"       {one}")


def ask(questions: list[str]) -> list[str]:
    run = subprocess.run(KERNEL, input="\n".join(questions) + "\n", capture_output=True, text=True, check=True)
    answers = run.stdout.splitlines()
    assert len(answers) == len(questions)
    return answers


@cache
def light_at_one_kelvin(hubble_constant: float) -> float:
    return LambdaCDM(H0=hubble_constant, Om0=0.3, Ode0=0.7, Tcmb0=1, Neff=0).Ogamma0


def astropy_model(radiation: float, matter: float, lam: float, hubble_constant: float = 70.0) -> LambdaCDM:
    """Astropy takes the temperature of the background radiation, and not its density."""
    kelvins = (radiation / light_at_one_kelvin(hubble_constant)) ** 0.25
    return LambdaCDM(H0=hubble_constant, Om0=matter, Ode0=lam, Tcmb0=kelvins, Neff=0)


def in_hubble_times(model: LambdaCDM, z: float = 0) -> float:
    """The age at some redshift, today unless told otherwise"""
    return float((model.age(z) * model.H0).to(units.dimensionless_unscaled))


def rate(r: float, m: float, l: float, a: float) -> float:
    return r / a**4 + m / a**3 + (1 - r - m - l) / a**2 + l


def ages_of(universes: list[tuple[int, int, int]]) -> list[tuple[float, float] | None]:
    """The kernel's bounds, for densities in whole numbers of 1/UNIT"""
    answers = ask([f"age {UNIT} {r} {m} {l} {STRIPS}" for r, m, l in universes])
    return [None if answer == "none" else tuple(int(n) / 1e9 for n in answer.split()) for answer in answers]


def published(name: str) -> dict:
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def tiles_with(m: float, l: float, drawn: dict, tiles: str = "tiles") -> list[dict]:
    """The published tiles that have this universe. Next to an edge of matter there can be two."""
    m, l = m * drawn["unit"], l * drawn["unit"]
    return [tile for tile in drawn[tiles] if tile["matter"][0] <= m <= tile["matter"][1] and tile["lambda"][0] <= l < tile["lambda"][1]]


def in_tiles(drawn: dict, number: int) -> list[tuple[float, float, float, dict]]:
    """Random universes that are in the tiles, each with its tile"""
    found = []
    while len(found) < number:
        r, m, l = random.uniform(0, 1e-4), random.uniform(0, 3), random.uniform(-1, 3)
        found += [(r, m, l, tile) for tile in tiles_with(m, l, drawn)]
    return found


# ---- Ages

textbook = {(UNIT, 0, 0): 1 / 2, (7 * UNIT // 10, 3 * UNIT // 10, 0): 0.528326201094, (UNIT // 2, 2 * UNIT, 0): 0.482249643765}
bounds = ages_of(list(textbook))
report("V2", [(universe, bound, age) for (universe, age), bound in zip(textbook.items(), bounds)
              if bound is None or not bound[0] <= age <= bound[1]],
       "the bounds of three universes with radiation enclose the ages from textbooks")

random.seed(2018)
universes = []
while len(universes) < 200:
    r, m, l = random.randint(100, 5000), random.randint(UNIT // 20, 2 * UNIT), random.randint(0, 3 * UNIT // 2)
    if min(rate(r / UNIT, m / UNIT, l / UNIT, k / 1000) for k in range(1, 1001)) > 0.05:
        universes.append((r, m, l))
bounds = ages_of(universes)
theirs = [in_hubble_times(astropy_model(r / UNIT, m / UNIT, l / UNIT)) for r, m, l in universes]
report("V3", [(universe, bound, age) for universe, bound, age in zip(universes, bounds, theirs)
              if bound is None or not bound[0] <= age <= bound[1]],
       f"the bounds of {len(universes)} random universes enclose astropy's ages")

wrong = []
for r, m, l, tile in in_tiles(published("age-map"), 300):
    low, high = ((one + of_r * r + of_m * m + of_l * l) / 1e6 for one, of_r, of_m, of_l in (tile["low"], tile["high"]))
    if not low <= in_hubble_times(astropy_model(r, m, l)) <= high:
        wrong.append((r, m, l, low, high))
report("V3", wrong, "so do the published sums at 300 random points of the tiles with ages")

presets = published("presets")["presets"]
ages = {age["name"]: age for age in published("ages")["ages"]}
wrong, far = [], []
for preset in presets:
    name, h0 = preset["name"], float(preset["hubble_constant"])
    model = astropy_model(*(float(preset[key]) for key in ("radiation", "matter", "lambda")), h0)
    low, high = ages[name]["low"] / 1e9, ages[name]["high"] / 1e9
    if ask([ages[name]["question"]]) != [f"{ages[name]['low']} {ages[name]['high']}"] or not low <= in_hubble_times(model) <= high:
        wrong.append((name, low, high, in_hubble_times(model)))
    hubble_time = (1 / model.H0).to_value(units.Gyr)
    distance = max(abs(end * hubble_time - float(preset["published_age"])) for end in (low, high))
    far += [(name, low * hubble_time, high * hubble_time)] if distance > 0.005 else []
report("V3", wrong, "so do the published bounds of the presets")
report("V9", far, "and both ends are within 5 million years of what Planck's team published")

# ---- Fates

fates = published("map")


def published_fate(m: float, l: float) -> str:
    [box] = tiles_with(m, l, fates, "boxes")
    return box["fate"]


def edge(m: float) -> float:
    """Without radiation, a universe turns back for every Λ below this. Carroll, Press and Turner 1992, equation 11"""
    return 4 * m * cos(acos((1 - m) / m) / 3 + 4 * pi / 3) ** 3 if m > 1 else 0


def move(r: float, m: float, l: float, time: float, *ends):
    """Follows size and speed by the second Friedmann equation, from today to some time, or until one of these is 0"""
    motion = lambda _, y: (y[1], y[0] * (l - m / (2 * y[0] ** 3) - r / y[0] ** 4))
    for end in ends:
        end.terminal = True
    return solve_ivp(motion, (0, time), (1, 1), method="DOP853", rtol=1e-12, atol=1e-14, events=ends)


def nearly_gone(_, y) -> float:
    """0 at a thousandth of today's size"""
    return y[0] - 1e-3


def follow(r: float, m: float, l: float, *ends) -> list[bool]:
    """Which of these is 0 first"""
    return [len(times) > 0 for times in move(r, m, l, 1e5, *ends).t_events]


def fate_in_time(r: float, m: float, l: float) -> str:
    """Waits until the growth stops or speeds up. Then with Λ it does so forever."""
    stops = lambda _, y: y[1]
    speeds_up = lambda _, y: l - m / (2 * y[0] ** 3) - r / y[0] ** 4 - 1e-12
    if speeds_up(0, (1, 1)) > 0:
        return "expands_forever"
    stopped, sped_up = follow(r, m, l, stops, speeds_up)
    return "turns_back" if stopped else "expands_forever" if sped_up else "neither"


points = [(random.uniform(0, 3), random.uniform(-1, 3)) for _ in range(300)]
wrong = []
for m, l in points:
    if (fate := published_fate(m, l)) not in ("undecided", "turns_back" if l < edge(m) else "expands_forever"):
        wrong.append((m, l, fate))
report("V5", wrong, "the map agrees with the textbook's formula at 300 random points without radiation")

wrong = []
for m, l in points:
    r = random.uniform(0, 1e-4)
    if (fate := published_fate(m, l)) not in ("undecided", fate_in_time(r, m, l)):
        wrong.append((r, m, l, fate))
report("V6", wrong, "and with the motion over time at the same points with radiation")

wrong = []
for r, m, l, tile in in_tiles(published("turnaround-map"), 300):
    # E² times a⁴ is a polynomial in the size a. The expansion stops at the first size above today's where it is 0.
    stops = min(root.real for root in numpy.roots([l, 0, 1 - r - m - l, m, r]) if abs(root.imag) < 1e-9 and root.real > 1)
    if not tile["low"] <= 1000 * stops <= tile["high"]:
        wrong.append((r, m, l, stops, tile))
report("V11", wrong, "the bounds of the tiles with turnarounds enclose the zero of the expansion rate at 300 random points")

wrong, crunches = [], 0
for m, l in points:
    r = random.uniform(0, 1e-4)
    if published_fate(m, l) == "turns_back":
        crunches += 1
        if follow(r, m, l, nearly_gone) != [True]:
            wrong.append((r, m, l))
report("V12", wrong, f"followed through time, {crunches} random universes that turn back shrink to a thousandth of today's size")

# ---- What the page says about a moment

moments = []
for row in json.loads(Path(MOMENTS).read_text(encoding="utf-8")):
    r, m, l = (row["universe"][key] for key in ("radiation", "matter", "lambda"))
    model = astropy_model(r, m, l)
    moments += [(r, m, l, model, now) for now in row["moments"]]

grown, wrong_times, wrong_numbers = 0, [], []
for r, m, l, model, now in moments:
    z = 1 / now["size"] - 1
    # Astropy knows only growing universes.
    if now["rate"] > 0:
        grown += 1
        off = [now["time"] + float(model.lookback_time(z) * model.H0)]
        if "age" in now:
            off.append(now["age"] - in_hubble_times(model, z))
        if not all(abs(one) <= 1e-6 for one in off):
            wrong_times.append((r, m, l, now, off))
    rate_then = float(model.efunc(z))
    matter, radiation, lam = (float(share(z)) * rate_then**2 for share in (model.Om, model.Ogamma, model.Ode))
    # Without radiation there is no light that has a temperature.
    warmer = float(model.Tcmb(z) / model.Tcmb0) if r else 0
    theirs = [rate_then, lam - matter / 2 - radiation, matter, radiation, lam, 2.7255 * warmer]
    ours = [abs(now["rate"]), *(now.get(key, 0) for key in ("acceleration", "matter", "radiation", "lambda", "temperature"))]
    # The first two pass through 0.
    if not numpy.allclose(ours, theirs, rtol=1e-9, atol=[1e-9, 1e-9, 0, 0, 0, 0]):
        wrong_numbers.append((r, m, l, now, theirs))
report("V13", wrong_times, f"at {grown} random moments of growth, astropy has the page's size at the same time")
report("V14", wrong_numbers, f"and at {len(moments)} moments the page's rate, densities and temperature, to 9 digits")

wrong, back, before = [], 0, 0
for r, m, l, model, now in moments:
    if now["rate"] > 0:
        continue
    size, speed = move(r, m, l, now["time"]).y[:, -1]
    if not numpy.allclose([now["size"], now["rate"]], [size, speed / size], rtol=1e-8, atol=[0, 1e-8]):
        wrong.append((r, m, l, now, size, speed / size))
    if "left" in now:
        back += 1
        # From there on it takes as long as it once took to get there.
        crunch = move(r, m, l, 1e5, nearly_gone).t[-1] + in_hubble_times(model, 999)
        if not abs(now["time"] + now["left"] - crunch) <= 1e-6:
            wrong.append((r, m, l, now, crunch))
    else:
        before += 1
report("V15", wrong + [("too few moments", back, before)] * (back < 300 or before < 50),
       f"followed through time, {back} moments on the way back and {before} before a smallest size are as the page says, "
       "and so is the time of the Big Crunch")

wrong = []
for preset in presets:
    h0, m, l = (float(preset[key]) for key in ("hubble_constant", "matter", "lambda"))
    model = LambdaCDM(H0=h0, Om0=m, Ode0=l, Tcmb0=2.7255, Neff=3.046)
    if f"{model.Ogamma0 + model.Onu0:.7f}" != preset["radiation"]:
        wrong.append((preset["name"], preset["radiation"], model.Ogamma0 + model.Onu0))
report("V17", wrong, "the presets have the radiation that astropy finds for 2.7255 kelvin and 3.046 kinds of neutrinos, in every digit")

undecided = sum((box["matter"][1] - box["matter"][0]) * (box["lambda"][1] - box["lambda"][0]) for box in fates["boxes"]
                if box["fate"] == "undecided") / (fates["matter"][1] * (fates["lambda"][1] - fates["lambda"][0]))
print(f"     {100 * undecided:.3f}% of the map is undecided")
sys.exit(failed)
