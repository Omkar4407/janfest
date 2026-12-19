"""Original mandala line art for the IMG site (lotus pink petals, marigold rings and dots, on transparent), written as SVG.

Rings of petals, lattice arcs, dots and teardrops, the way hand-drawn mandalas are built up.
Usage: python3 tools/mandala.py  -> assets/layers/mandala.svg and mandala-corner.svg
"""
import math, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "layers")
C = 500.0


def pt(r, a):
    return C + r * math.cos(a), C + r * math.sin(a)


def petal(r0, r1, a, half, bulge=1.0):
    """a pointed petal from radius r0 to r1 centred on angle a, half-width angle `half`"""
    x0, y0 = pt(r0, a - half)
    x1, y1 = pt(r0, a + half)
    tx, ty = pt(r1, a)
    c0x, c0y = pt(r0 + (r1 - r0) * .55 * bulge, a - half * 1.15)
    c1x, c1y = pt(r0 + (r1 - r0) * .55 * bulge, a + half * 1.15)
    return f"M{x0:.1f},{y0:.1f} Q{c0x:.1f},{c0y:.1f} {tx:.1f},{ty:.1f} Q{c1x:.1f},{c1y:.1f} {x1:.1f},{y1:.1f}"


def ring_petals(n, r0, r1, half_k=.85, offset=0.0, bulge=1.0, inner=0.0):
    d = []
    step = 2 * math.pi / n
    for i in range(n):
        a = i * step + offset
        d.append(petal(r0, r1, a, step / 2 * half_k, bulge))
        if inner:
            d.append(petal(r0, r0 + (r1 - r0) * inner, a, step / 2 * half_k * .5, bulge))
    return " ".join(d)


def scallops(n, r, depth, offset=0.0):
    d = []
    step = 2 * math.pi / n
    for i in range(n):
        a0, a1 = i * step + offset, (i + 1) * step + offset
        x0, y0 = pt(r, a0)
        x1, y1 = pt(r, a1)
        cx, cy = pt(r + depth, (a0 + a1) / 2)
        d.append(f"M{x0:.1f},{y0:.1f} Q{cx:.1f},{cy:.1f} {x1:.1f},{y1:.1f}")
    return " ".join(d)


def dots(n, r, size, offset=0.0):
    out = []
    for i in range(n):
        x, y = pt(r, i * 2 * math.pi / n + offset)
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size}"/>')
    return "".join(out)


def mandala():
    sw = 2.2
    g = []
    P = lambda d, w=sw, c="#ff4f8b": g.append(f'<path d="{d}" stroke="{c}" stroke-width="{w}"/>')
    Cc = lambda r, w=sw: g.append(f'<circle cx="{C}" cy="{C}" r="{r}" stroke-width="{w}"/>')
    Cc(22); Cc(34, 1.4)
    P(ring_petals(8, 34, 78, .9))
    P(ring_petals(8, 40, 64, .5, math.pi / 8), 1.4, "#f7a21b")
    Cc(84, 1.4); Cc(90)
    g.append(f'<g class="f">{dots(32, 97, 2.6)}</g>')
    P(ring_petals(16, 104, 160, .92, 0, 1.0, .55))
    P(scallops(16, 104, 16, math.pi / 16), 1.4, "#f7a21b")
    Cc(168, 1.2); Cc(174)
    P(ring_petals(24, 180, 236, .8, math.pi / 24, 1.1, .6))
    g.append(f'<g class="f">{dots(24, 248, 3.2, math.pi / 24)}</g>')
    Cc(258, 1.2)
    P(scallops(32, 262, 22), sw, "#f7a21b")
    P(ring_petals(32, 262, 330, .75, math.pi / 32, 1.2, .5))
    g.append(f'<g class="f">{dots(32, 342, 2.4, math.pi / 32)}{dots(64, 356, 1.6)}</g>')
    Cc(366, 1.2)
    P(ring_petals(16, 370, 470, .9, 0, 1.25, .62))
    P(ring_petals(16, 370, 420, .55, math.pi / 16, 1.0), 1.4, "#f7a21b")
    g.append(f'<g class="f">{dots(16, 484, 4.2)}{dots(16, 436, 2.6, math.pi / 16)}</g>')
    return g


def write(name, body, view="0 0 1000 1000"):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">'
           f'<g fill="none" stroke="#f7a21b" stroke-linecap="round" stroke-linejoin="round">'
           f'{"".join(body)}</g><style>.f circle{{fill:#f7a21b;stroke:none}}</style></svg>')
    with open(os.path.join(OUT, name), "w") as f:
        f.write(svg)
    print(name, len(svg))


if __name__ == "__main__":
    write("mandala.svg", mandala())
