"""Area and area change rate of one MSER sequence, for the MSER algorithm page.

The image is a continuous radial one: two concentric dark discs with blurred
edges on a bright background. The dark region at threshold t is the disc
I(r) < t, so its area is pi * r(t)^2 and the curves carry no pixel-grid noise.
"""

from __future__ import annotations

import argparse
from math import erf, pi, sqrt
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = REPO_ROOT / "content/images/mser/area-and-change-rate.svg"

FG = "#14171a"  # ui fg
MUTED = "#5b646d"  # ui fg-muted
AXIS = "#878b8f"  # ui line-strong
GRID = "#e3e6e8"  # ui line
SIGNAL = "#235159"  # ui signal
RAISED = "#f4f6f7"  # ui raised
SURFACE = "#ffffff"  # ui surface
INK_BLUE = "#245ba8"  # editorial --ink-blue, light: hsl(215 65% 40%)

BACKGROUND, RING, CORE = 200.0, 120.0, 50.0  # grey levels
INNER_RADIUS, OUTER_RADIUS = 10.0, 22.0  # pixels
EDGE_SIGMA = 1.5  # pixels


def intensity(r: float) -> float:
    def inside(radius: float) -> float:
        return 0.5 * (1.0 + erf((radius - r) / (sqrt(2.0) * EDGE_SIGMA)))

    return (
        BACKGROUND
        - (BACKGROUND - RING) * inside(OUTER_RADIUS)
        - (RING - CORE) * inside(INNER_RADIUS)
    )


def area(t: float) -> float:
    """Area of {I < t}; I grows with r, so the radius is found by bisection."""
    lo, hi = 0.0, 60.0
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        lo, hi = (mid, hi) if intensity(mid) < t else (lo, mid)
    return pi * lo * lo


def change_rate(t: float, delta: float) -> float:
    return (area(t + delta) - area(t - delta)) / area(t)


def add_svg_accessibility(output_path: Path, delta: int) -> None:
    svg = output_path.read_text(encoding="utf-8")
    svg = svg.replace("<svg ", '<svg role="img" aria-labelledby="title desc" ', 1)
    title_desc = (
        '\n <title id="title">Area of a dark region and its change rate</title>'
        '\n <desc id="desc">The area of a dark region against the threshold has '
        "two slowly rising stretches, one for each of two nested discs. The change rate "
        f"q with a step of {delta} grey levels has one local minimum in each "
        "stretch.</desc>"
    )
    insert_at = svg.find(">", svg.find("<svg ")) + 1
    svg = svg[:insert_at] + title_desc + svg[insert_at:]
    svg = "\n".join(line.rstrip() for line in svg.splitlines()) + "\n"
    output_path.write_text(svg, encoding="utf-8")


def generate(output_path: str | Path = DEFAULT_OUTPUT, *, delta: int = 10) -> Path:
    plt.rcParams.update(
        {
            "axes.edgecolor": AXIS,
            "axes.labelcolor": FG,
            "font.family": "sans-serif",
            "font.size": 13,
            "grid.color": GRID,
            "svg.fonttype": "none",
            "svg.hashsalt": "vitavision-mser-area-change-rate",
            "xtick.color": MUTED,
            "ytick.color": MUTED,
        }
    )
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    t = np.arange(60, 186)
    areas = np.array([area(v) for v in t])
    q = np.array([change_rate(v, delta) for v in t])
    minima = [i for i in range(1, len(q) - 1) if q[i] < q[i - 1] and q[i] < q[i + 1]]

    fig, (top, bottom) = plt.subplots(2, 1, figsize=(7.2, 6.0), sharex=True)
    fig.patch.set_facecolor(RAISED)
    top.plot(t, areas, color=INK_BLUE, linewidth=2.2)
    bottom.plot(t, q, color=INK_BLUE, linewidth=2.2)

    for ax in (top, bottom):
        ax.set_facecolor(SURFACE)
        ax.grid(True)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.tick_params(length=0, labelsize=12)
        for i in minima:
            ax.axvline(t[i], color=SIGNAL, linewidth=1.2, linestyle=(0, (4, 3)))
    bottom.plot(t[minima], q[minima], "o", color=SIGNAL, markersize=8)

    for i, name in zip(minima, ("inner disc", "outer disc")):
        top.annotate(
            name,
            xy=(t[i], areas[i]),
            xytext=(0, 14),
            textcoords="offset points",
            ha="center",
            color=FG,
            fontsize=13,
            bbox={"facecolor": SURFACE, "edgecolor": "none", "pad": 2},
        )

    top.set_ylabel("area (pixels)", fontsize=14)
    top.set_ylim(0, 2300)
    bottom.set_ylabel("change rate q(t)", fontsize=14)
    bottom.set_ylim(0, 2.5)
    bottom.set_xlabel("threshold t", fontsize=14)
    bottom.set_xlim(t[0], t[-1])
    top.set_title(
        f"Two nested dark discs, \u0394 = {delta}",
        loc="left",
        fontsize=15,
        fontweight="bold",
        color=FG,
        pad=10,
    )

    fig.align_ylabels()
    fig.subplots_adjust(left=0.13, right=0.97, bottom=0.10, top=0.93, hspace=0.12)
    fig.savefig(
        out,
        format="svg",
        facecolor=fig.get_facecolor(),
        metadata={"Creator": "py/generate_mser_area_and_change_rate.py", "Date": "2027-01-01"},
    )
    plt.close(fig)
    add_svg_accessibility(out, delta)
    print(f"Wrote {out}; minima at t = {[int(t[i]) for i in minima]}, q = {q[minima].round(3)}")
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate the MSER area figure.")
    parser.add_argument("output_path", nargs="?", default=DEFAULT_OUTPUT)
    parser.add_argument("--delta", type=int, default=10)
    args = parser.parse_args()
    generate(args.output_path, delta=args.delta)


if __name__ == "__main__":
    main()
