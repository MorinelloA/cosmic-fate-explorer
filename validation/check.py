"""Compares the published results with other people's software, with solutions from textbooks and with another method.

    python validation/check.py KERNEL [OPTION ...]

KERNEL and its options start the kernel's command-line program. The numbers V2 to V9 are those in docs/science.md.
Nothing here is proved, and nothing here comes from the code of the page.
"""
import json
import random
import subprocess
import sys
from math import acos, cos, pi, sqrt
from pathlib import Path

from astropy import units
from astropy.cosmology import LambdaCDM
from scipy.integrate import solve_ivp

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
    run = subprocess.run(sys.argv[1:], input="\n".join(questions) + "\n", capture_output=True, text=True, check=True)
    answers = run.stdout.splitlines()
    assert len(answers) == len(questions)
    return answers


def astropy_model(radiation: float, matter: float, lam: float, hubble_constant: float = 70.0) -> LambdaCDM:
    """Astropy takes the temperature of the background radiation, and not its density."""
    at_one_kelvin = LambdaCDM(H0=hubble_constant, Om0=matter, Ode0=lam, Tcmb0=1, Neff=0).Ogamma0
    return LambdaCDM(H0=hubble_constant, Om0=matter, Ode0=lam, Tcmb0=(radiation / at_one_kelvin) ** 0.25, Neff=0)


def in_hubble_times(model: LambdaCDM) -> float:
    return float((model.age(0) * model.H0).to(units.dimensionless_unscaled))


def rate(r: float, m: float, l: float, a: float) -> float:
    return r / a**4 + m / a**3 + (1 - r - m - l) / a**2 + l


def ages_of(universes: list[tuple[int, int, int]]) -> list[tuple[float, float] | None]:
    """The kernel's bounds, for densities in whole numbers of 1/UNIT"""
    answers = ask([f"age {UNIT} {r} {m} {l} {STRIPS}" for r, m, l in universes])
    return [None if answer == "none" else tuple(int(n) / 1e9 for n in answer.split()) for answer in answers]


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

presets = json.loads((DATA / "presets.json").read_text(encoding="utf-8"))["presets"]
ages = {age["name"]: age for age in json.loads((DATA / "ages.json").read_text(encoding="utf-8"))["ages"]}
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

fates = json.loads((DATA / "map.json").read_text(encoding="utf-8"))


def published_fate(m: float, l: float) -> str:
    m, l = m * fates["unit"], l * fates["unit"]
    [fate] = [box["fate"] for box in fates["boxes"]
              if box["matter"][0] <= m < box["matter"][1] and box["lambda"][0] <= l < box["lambda"][1]]
    return fate


def edge(m: float) -> float:
    """Without radiation, a universe turns back for every Λ below this. Carroll, Press and Turner 1992, equation 11"""
    return 4 * m * cos(acos((1 - m) / m) / 3 + 4 * pi / 3) ** 3 if m > 1 else 0


def fate_in_time(r: float, m: float, l: float) -> str:
    """Follows the second Friedmann equation in time, until the growth stops or speeds up. Then with Λ it does so forever."""
    motion = lambda _, y: (y[1], y[0] * (l - m / (2 * y[0] ** 3) - r / y[0] ** 4))
    stops = lambda _, y: y[1]
    speeds_up = lambda _, y: l - m / (2 * y[0] ** 3) - r / y[0] ** 4 - 1e-12
    stops.terminal = speeds_up.terminal = True
    if speeds_up(0, (1, 1)) > 0:
        return "expands_forever"
    run = solve_ivp(motion, (0, 1e5), (1, 1), method="DOP853", rtol=1e-11, atol=1e-13, events=(stops, speeds_up))
    return "turns_back" if len(run.t_events[0]) else "expands_forever" if len(run.t_events[1]) else "neither"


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

undecided = sum((box["matter"][1] - box["matter"][0]) * (box["lambda"][1] - box["lambda"][0]) for box in fates["boxes"]
                if box["fate"] == "undecided") / (fates["matter"][1] * (fates["lambda"][1] - fates["lambda"][0]))
print(f"     {100 * undecided:.3f}% of the map is undecided")
sys.exit(failed)
