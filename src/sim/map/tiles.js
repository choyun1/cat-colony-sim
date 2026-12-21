//# Map generation, part 2: each patch built in layers (house, yard, water,
//# woods, feeding stations, fields or lots), and buildMap.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TW, TH, RW, P, clamp, mulberry } from '../constants.js';
import {
  MRES,
  stampSeg,
  uniformWith,
  clearHeightField,
  genHeight,
  normalizeHeightField,
  heightAt,
  carve,
  outsideWorld,
  distToPolyline,
  traceStream,
  makeRoad,
  genRoads,
  genStream,
  finishRoad,
  roadAt,
  roadNear,
  classicTile,
  LANDS,
} from './terrain.js';
import { tileOrigin, gridAt, crossesWater, crossesRoad, inEllipse } from '../routing.js';
import { distToSegment } from '../weather.js';

// The map as built by buildMap: layers (LY), roads, streams, bridges, the
// grids for roads (RM), meadows (MM), water (WM) and fields (FM), the
// drinking grid (DG, DGW by DGH cells), the grid size (MW by MH), the world
// size in pixels (W by H) and K, patches per side.
export let LY = [],
  ROADS = [],
  STREAMS = [],
  BRIDGES = [],
  RM = null,
  MM = null,
  WM = null,
  FM = null,
  DG = null,
  DGW = 0,
  DGH = 0,
  MW = 0,
  MH = 0,
  W = TW,
  H = TH,
  K = 1;

// ---------- one patch, built in layers: house by the road, its yard, water, woods, feeding stations, then fields or lots and their edges ----------
function genTile(rg, ti, kind) {
  const [ox, oy] = tileOrigin(ti),
    R = (a, b) => a + rg() * (b - a),
    obs = [];
  const L = {
    kind,
    woods: null,
    house: null,
    stn: [],
    dump: null,
    den: null,
    pond: null,
    trees: [],
    sheds: [],
    hedges: [],
    meadows: [],
    crop: null,
    piles: [],
    walls: [],
    lots: [],
    lawns: [],
    drives: [],
  };
  const wet = (x, y) => gridAt(RM, ox + x, oy + y) || gridAt(WM, ox + x, oy + y),
    grow = (e, d) => ({ cx: e.cx, cy: e.cy, rx: e.rx + d, ry: e.ry + d });
  const free = (x, y, r) =>
    !roadNear(ox + x, oy + y, r + RW / 2) &&
    obs.every(o => Math.hypot(x - o[0], y - o[1]) > r + o[2]) &&
    !(L.woods && inEllipse(grow(L.woods, r * 0.6), x, y));
  const place = (r, x0 = 30, x1 = 970, y0 = 30, y1 = 620, tries = 80) => {
    for (let i = 0; i < tries; i++) {
      const x = R(x0, x1),
        y = R(y0, y1);
      if (free(x, y, r)) return [x, y];
    }
    return null;
  };
  const hh = (x, y) => heightAt(ox + x, oy + y),
    inRect = (q, x, y, p = 0) =>
      x > q.x - p && x < q.x + q.w + p && y > q.y - p && y < q.y + q.h + p,
    ovl = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // is this rectangle clear of roads, water, woods, the pond, buildings, lots, fields and anything else already placed?
  const rectOK = (q, pad = 8) => {
    if (q.x < 0 || q.y < 0 || q.x + q.w > TW || q.y + q.h > TH) return false;
    for (let y = q.y - pad; y <= q.y + q.h + pad; y += 10)
      for (let x = q.x - pad; x <= q.x + q.w + pad; x += 10) {
        if (wet(x, y)) return false;
        if (L.woods && inEllipse(L.woods, x, y)) return false;
        if (L.pond && inEllipse(grow(L.pond, 10), x, y)) return false;
      }
    return (
      obs.every(
        o =>
          Math.hypot(o[0] - clamp(o[0], q.x, q.x + q.w), o[1] - clamp(o[1], q.y, q.y + q.h)) >
          o[2] * 0.85,
      ) &&
      [
        ...L.sheds,
        ...L.lots,
        ...L.meadows.filter(m => m.rect),
        ...L.lawns.filter(m => m.k === 'pasture'),
        ...(L.crop ? [L.crop] : []),
      ].every(b => !ovl(q, b))
    );
  };
  // points along the roads inside this patch, with the road's direction
  const RP = [];
  ROADS.forEach((r, i) => {
    for (let s = 0; s <= r.len; s += 20) {
      const [x, y, a] = roadAt(r, s),
        u = x - ox,
        v = y - oy;
      if (u > 20 && u < 980 && v > 20 && v < 630) RP.push({ x: u, y: v, a, ri: i, s });
    }
  });
  const pickRP = f => {
    const c = RP.filter(f);
    return c.length ? c[Math.floor(rg() * c.length)] : null;
  };
  const off = (p, side, d) => [p.x - Math.sin(p.a) * side * d, p.y + Math.cos(p.a) * side * d];
  const rw = p => ROADS[p.ri].w;
  const drive = (x, y, p) => {
    if (p)
      L.drives.push([
        [x, y],
        [p.x, p.y],
      ]);
  };
  const houseByRoad = (s0, s1, near) => {
    for (let i = 0; i < 160; i++) {
      const p = pickRP(q => q.x > 140 && q.x < 860 && q.y > 110 && q.y < 540);
      if (!p) return null;
      const side = rg() < 0.5 ? 1 : -1,
        [x, y] = off(p, side, R(s0, s1));
      if (x < 90 || x > 910 || y < 60 || y > 590) continue;
      if (near && i < 110 && Math.hypot(x - 500, y - 325) > near) continue;
      if (free(x, y, 80) && !crossesWater(ox + x, oy + y, ox + p.x, oy + p.y)) return { x, y, p };
    }
    return null;
  };
  const houseAnywhere = () => {
    let h = null;
    for (const hr of [85, 65, 45, 30]) {
      for (let i = 0; i < 120 && !h; i++) {
        const p = place(hr, 90, 910, 60, 590, 1);
        if (p) h = p;
      }
      if (h) break;
    }
    return h || place(30) || place(15) || [500, 325];
  };
  const setHouse = hb => {
    if (hb) {
      L.house = [hb.x, hb.y];
      drive(hb.x, hb.y, hb.p);
    } else {
      L.house = houseAnywhere();
      if (kind === 'farm') {
        const [x, y] = L.house,
          e = [
            [x, 0],
            [TW, y],
            [x, TH],
            [0, y],
          ],
          ds = [y, TW - x, TH - y, x],
          k = ds.indexOf(Math.min(...ds));
        L.drives.push([[x, y], e[k]]);
      }
    }
    obs.push([L.house[0], L.house[1], 80]);
  };
  const placePond = (a0, a1, b0, b1, score) => {
    let best = null,
      bs = -1e9;
    for (let i = 0; i < 50; i++) {
      const rx = R(a0, a1),
        ry = R(b0, b1),
        p = place(Math.max(rx, ry) + 10, rx + 20, TW - rx - 20, ry + 20, TH - ry - 20, 1);
      if (!p) continue;
      const s = score(p[0], p[1]);
      if (s > bs) {
        bs = s;
        best = { cx: p[0], cy: p[1], rx, ry };
      }
    }
    if (best) {
      L.pond = best;
      obs.push([best.cx, best.cy, Math.max(best.rx, best.ry) + 12]);
    }
  };
  const placeWoods = (a0, a1, b0, b1, score) => {
    let best = null,
      bs = -1e9;
    for (let i = 0; i < 120; i++) {
      const rx = R(a0, a1),
        ry = R(b0, b1),
        cx = R(-0.15 * rx, TW + 0.15 * rx),
        cy = R(-0.15 * ry, TH + 0.15 * ry);
      if (
        obs.some(o => inEllipse({ cx, cy, rx: rx + o[2] + 10, ry: ry + o[2] + 10 }, o[0], o[1])) ||
        [...L.sheds, ...L.lots].some(b =>
          inEllipse(
            grow({ cx, cy, rx, ry }, 10),
            clamp(cx, b.x, b.x + b.w),
            clamp(cy, b.y, b.y + b.h),
          ),
        )
      )
        continue;
      let bad = 0,
        inT = 0;
      for (let k = 0; k < 50; k++) {
        const a = rg() * 6.28,
          q = Math.sqrt(rg()),
          x = cx + Math.cos(a) * rx * q,
          y = cy + Math.sin(a) * ry * q;
        if (x < 0 || x > TW || y < 0 || y > TH) continue;
        inT++;
        if (wet(x, y)) bad++;
      }
      if (inT < 25 || bad > inT * 0.1) continue;
      const s = score({ cx, cy, rx, ry }) + rg() * 0.3 + (1.2 * inT) / 50;
      if (s > bs) {
        bs = s;
        best = { cx, cy, rx, ry };
      }
    }
    L.woods = best || { cx: R(80, 220), cy: R(60, 160), rx: R(110, 170), ry: R(75, 120) };
    obs.push([L.woods.cx, L.woods.cy, Math.min(L.woods.rx, L.woods.ry) * 0.9 + 20]);
  };
  const edgeNess = (x, y) => 1 - Math.min(x, TW - x, y, TH - y) / 325;
  // feeding stations within a short walk of the house, on the caretaker's side of the road and the water; if the yard is crowded,
  // accept tighter spots before going further out, and only cross a quiet side road (never a main road) as a last resort
  const stations = () => {
    const [hx, hy] = L.house,
      okRoad = (x, y, quiet) => {
        const r = crossesRoad(ox + hx, oy + hy, ox + x, oy + y);
        return !r || (quiet && ROADS[r - 1].k !== 'main');
      };
    for (let q = 0; q < 4; q++) {
      let p = null;
      for (const [rr, d1, quiet] of [
        [48, 330, 0],
        [40, 360, 0],
        [34, 400, 0],
        [34, 400, 1],
      ]) {
        for (let i = 0; i < 150 && !p; i++) {
          const a = R(0, 6.28),
            d = R(95, d1),
            x = hx + Math.cos(a) * d,
            y = hy + Math.sin(a) * d;
          if (
            x > 40 &&
            x < 960 &&
            y > 40 &&
            y < 610 &&
            free(x, y, rr) &&
            okRoad(x, y, quiet) &&
            !crossesWater(ox + hx, oy + hy, ox + x, oy + y) &&
            !L.lots.some(b => inRect(b, x, y, -10))
          )
            p = [x, y];
        }
        if (p) break;
      }
      p = p || place(40) || [200 + q * 180, 300];
      L.stn.push(p);
      obs.push([p[0], p[1], 45]);
    }
  };
  // a straight line broken into the stretches that are clear of roads, water, the pond, the woods, the house and buildings
  const lineOK = (x, y) =>
    x >= 0 &&
    x <= TW &&
    y >= 0 &&
    y <= TH &&
    !roadNear(ox + x, oy + y, 14) &&
    !(L.pond && inEllipse(grow(L.pond, 12), x, y)) &&
    !(
      L.woods &&
      inEllipse(
        { cx: L.woods.cx, cy: L.woods.cy, rx: L.woods.rx * 0.92, ry: L.woods.ry * 0.92 },
        x,
        y,
      )
    ) &&
    Math.hypot(x - L.house[0], y - L.house[1]) > 95 &&
    L.sheds.every(s => !inRect(s, x, y, 10)) &&
    L.lots.every(b => !inRect(b, x, y, 6)) &&
    L.stn.every(s => Math.hypot(x - s[0], y - s[1]) > 32) &&
    L.drives.every(d => distToSegment(x, y, d[0], d[1]) > 14);
  const runs = (a, b, ok = lineOK, minL = 60) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.ceil(d / 10)),
      out = [];
    let cur = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = a[0] + (b[0] - a[0]) * t,
        y = a[1] + (b[1] - a[1]) * t;
      if (ok(x, y)) {
        if (!cur)
          cur = [
            [x, y],
            [x, y],
          ];
        cur[1] = [x, y];
      } else if (cur) {
        out.push(cur);
        cur = null;
      }
    }
    if (cur) out.push(cur);
    return out.filter(r => Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) >= minL);
  };
  const jag = (a, b, j) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      n = Math.max(1, Math.round(d / 60)),
      nx = -(b[1] - a[1]) / d,
      ny = (b[0] - a[0]) / d,
      pts = [a];
    for (let i = 1; i < n; i++) {
      const t = i / n,
        o = R(-j, j);
      pts.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]);
    }
    pts.push(b);
    return pts;
  };
  const fence = (pts, k) => {
    pts.k = k;
    L.walls.push(pts);
  };
  const addTree = (x, y, r = 16) => {
    if (
      x > 8 &&
      x < TW - 8 &&
      y > 8 &&
      y < TH - 8 &&
      free(x, y, r) &&
      !(L.crop && inRect(L.crop, x, y, 8)) &&
      !L.lots.some(b => inRect(b, x, y, 8)) &&
      !L.sheds.some(b => inRect(b, x, y, 12))
    ) {
      L.trees.push([x, y]);
      obs.push([x, y, 14]);
      return true;
    }
    return false;
  };
  const addPile = (x, y) => {
    if (
      L.piles.length < 8 &&
      x > 15 &&
      x < TW - 15 &&
      y > 15 &&
      y < TH - 15 &&
      free(x, y, 14) &&
      !(L.crop && inRect(L.crop, x, y, 6)) &&
      !L.lots.some(b => inRect(b, x, y, 6)) &&
      !L.sheds.some(b => inRect(b, x, y, 8))
    ) {
      L.piles.push([x, y, R(10, 15)]);
      obs.push([x, y, 14]);
      return true;
    }
    return false;
  };
  const woodsEdgePiles = n => {
    const w = L.woods;
    for (let i = 0, k = 0; i < 40 && k < n; i++) {
      const a = R(0, 6.28);
      if (addPile(w.cx + Math.cos(a) * (w.rx + 16), w.cy + Math.sin(a) * (w.ry + 16))) k++;
    }
  };
  const randRect = (w0, w1, h0, h1, tries = 60) => {
    for (let i = 0; i < tries; i++) {
      const w = R(w0, w1),
        h = R(h0, h1),
        q = { x: R(10, TW - w - 10), y: R(10, TH - h - 10), w, h };
      if (rectOK(q, 6)) return q;
    }
    return null;
  };
  const streamTrees = n => {
    for (const st of STREAMS) {
      if (st.ditch) continue;
      for (let k = 2, c = 0; k < st.pts.length - 1 && c < n; k += 3) {
        const [x, y] = st.pts[k],
          u = x - ox,
          v = y - oy;
        if (u < 0 || u > TW || v < 0 || v > TH || rg() > 0.4) continue;
        const [px, py] = st.pts[k - 1],
          l = Math.hypot(x - px, y - py) || 1,
          s = rg() < 0.5 ? 1 : -1,
          d = R(26, 40);
        if (addTree(u - ((y - py) / l) * s * d, v + ((x - px) / l) * s * d)) c++;
      }
    }
  };
  // the main road's direction through this patch, and which side of it has more room
  const roadDir = () => {
    if (!RP.length) return { horiz: rg() < 0.5, mx: 500, my: 325 };
    let sx = 0,
      sy = 0,
      mx = 0,
      my = 0;
    for (const p of RP) {
      const c = Math.cos(2 * p.a),
        s = Math.sin(2 * p.a);
      sx += c;
      sy += s;
      mx += p.x;
      my += p.y;
    }
    const a = Math.atan2(sy, sx) / 2;
    return { horiz: Math.abs(Math.cos(a)) > 0.7, mx: mx / RP.length, my: my / RP.length };
  };

  if (kind === 'farm') {
    // farmhouse set back from the road with a gravel drive; barn and maybe a shed around the farmyard; scraps behind the barn
    setHouse(houseByRoad(125, 175));
    const [hx, hy] = L.house;
    let barn = null;
    for (let i = 0; i < 80 && !barn; i++) {
      const a = R(0, 6.28),
        d = R(120, 190),
        bw = R(90, 120),
        bh = R(60, 78),
        x = hx + Math.cos(a) * d,
        y = hy + Math.sin(a) * d,
        q = { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh };
      if (
        x > 70 &&
        x < 930 &&
        y > 60 &&
        y < 590 &&
        free(x, y, Math.max(bw, bh) / 2 + 4) &&
        !crossesRoad(ox + hx, oy + hy, ox + x, oy + y) &&
        !crossesWater(ox + hx, oy + hy, ox + x, oy + y)
      ) {
        barn = q;
        L.sheds.push({ ...q, k: 'barn' });
        obs.push([x, y, Math.max(bw, bh) / 2 + 6]);
      }
    }
    const bc = barn ? [barn.x + barn.w / 2, barn.y + barn.h / 2] : [hx, hy + 90];
    if (rg() < 0.55)
      for (let i = 0; i < 50; i++) {
        const a = R(0, 6.28),
          d = R(80, 130),
          x = bc[0] + Math.cos(a) * d,
          y = bc[1] + Math.sin(a) * d,
          w = R(48, 62),
          h = R(34, 44);
        if (
          x > 40 &&
          x < 960 &&
          y > 40 &&
          y < 610 &&
          free(x, y, 36) &&
          !crossesRoad(ox + hx, oy + hy, ox + x, oy + y)
        ) {
          L.sheds.push({ x: x - w / 2, y: y - h / 2, w, h, k: 'shed' });
          obs.push([x, y, 36]);
          break;
        }
      }
    {
      const vx = bc[0] - hx,
        vy = bc[1] - hy,
        l = Math.hypot(vx, vy) || 1;
      for (let i = 0; i < 40 && !L.dump; i++) {
        const d = (barn ? Math.max(barn.w, barn.h) / 2 : 0) + R(28, 60),
          a = R(-0.6, 0.6),
          c = Math.cos(a),
          s = Math.sin(a),
          x = bc[0] + ((vx * c - vy * s) / l) * d,
          y = bc[1] + ((vx * s + vy * c) / l) * d;
        if (x > 20 && x < 980 && y > 20 && y < 630 && free(x, y, 20)) L.dump = [x, y];
      }
      L.dump = L.dump || place(20) || [hx, hy + 90];
      obs.push([L.dump[0], L.dump[1], 25]);
    }
    // farm pond in a hollow; woodlot on the far, rough ground (very high or very low, toward the edge of the patch)
    if (rg() < 0.65) placePond(45, 90, 30, 60, (x, y) => -hh(x, y) * 3);
    placeWoods(
      130,
      210,
      85,
      145,
      e =>
        Math.min(1, Math.hypot(e.cx - hx, e.cy - hy) / 450) +
        0.6 * edgeNess(clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)) +
        1.5 * Math.abs(hh(clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)) - 0.5),
    );
    stations();
    // fields on a rough grid: hay meadows, pasture and maybe a grain field, divided by stone walls and hedgerows
    const gx = [0, R(280, 420), R(580, 720), TW],
      gy = [0, R(250, 400), TH],
      fields = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const c = {
          x: gx[i] + 16,
          y: gy[j] + 16,
          w: gx[i + 1] - gx[i] - 32,
          h: gy[j + 1] - gy[j] - 32,
        };
        const opts = [
          c,
          { ...c, w: c.w / 2 },
          { ...c, x: c.x + c.w / 2, w: c.w / 2 },
          { ...c, h: c.h / 2 },
          { ...c, y: c.y + c.h / 2, h: c.h / 2 },
          { x: c.x + c.w * 0.15, y: c.y + c.h * 0.15, w: c.w * 0.7, h: c.h * 0.7 },
          { ...c, w: c.w * 0.6 },
          { ...c, x: c.x + c.w * 0.4, w: c.w * 0.6 },
          { ...c, h: c.h * 0.6 },
          { ...c, y: c.y + c.h * 0.4, h: c.h * 0.6 },
        ];
        let best = null;
        for (const q of opts)
          if (q.w >= 120 && q.h >= 90 && (!best || q.w * q.h > best.w * best.h) && rectOK(q, 6))
            best = q;
        if (best) fields.push(best);
      }
    let ci = -1;
    if (rg() < 0.6) {
      let bs = 0;
      fields.forEach((q, i) => {
        const s = q.w * q.h * (1.2 - Math.abs(hh(q.x + q.w / 2, q.y + q.h / 2) - 0.5));
        if (q.w >= 150 && q.h >= 100 && s > bs) {
          bs = s;
          ci = i;
        }
      });
    }
    fields.forEach((q, i) => {
      if (i === ci) L.crop = { ...q, ang: q.w > q.h ? 0 : 1 };
      else if (rg() < 0.6) L.meadows.push({ rect: true, ...q });
      else L.lawns.push({ ...q, k: 'pasture' });
    });
    const segs = [
      [
        [gx[1], 0],
        [gx[1], gy[1]],
      ],
      [
        [gx[1], gy[1]],
        [gx[1], TH],
      ],
      [
        [gx[2], 0],
        [gx[2], gy[1]],
      ],
      [
        [gx[2], gy[1]],
        [gx[2], TH],
      ],
      [
        [0, gy[1]],
        [gx[1], gy[1]],
      ],
      [
        [gx[1], gy[1]],
        [gx[2], gy[1]],
      ],
      [
        [gx[2], gy[1]],
        [TW, gy[1]],
      ],
    ];
    for (const [a, b] of segs) {
      const u = rg();
      if (u < 0.22) continue;
      for (const r of runs(a, b)) {
        const pts = jag(r[0], r[1], u < 0.65 ? 2 : 4);
        if (u < 0.65) fence(pts, 'stone');
        else L.hedges.push(pts);
      }
    }
    // a stone wall along the road frontage
    if (RP.length && rg() < 0.45)
      for (const side of [1, -1]) {
        if (rg() < 0.4) continue;
        let cur = [];
        const flush = () => {
          if (cur.length >= 4)
            fence(
              cur.filter((_, i) => i % 3 === 0 || i === cur.length - 1),
              'stone',
            );
          cur = [];
        };
        let last = null;
        for (const p of RP) {
          if (last && (p.ri !== last.ri || p.s - last.s > 25)) flush();
          last = p;
          const [x, y] = off(p, side, rw(p) / 2 + 22);
          if (lineOK(x, y)) cur.push([x, y]);
          else flush();
        }
        flush();
      }
    for (let i = 0; i < 40 && L.trees.length < 4; i++) {
      const a = R(0, 6.28),
        d = R(95, 150);
      addTree(hx + Math.cos(a) * d, hy + Math.sin(a) * d);
    }
    for (const w of L.walls)
      for (let i = 1; i < w.length - 1; i++) if (rg() < 0.3) addTree(w[i][0], w[i][1]);
    for (const h of L.hedges)
      for (let i = 1; i < h.length - 1; i++) if (rg() < 0.2) addTree(h[i][0], h[i][1]);
    streamTrees(5);
    for (const m of [...L.meadows, ...L.lawns])
      if (rg() < 0.4) addTree(m.x + m.w * R(0.25, 0.75), m.y + m.h * R(0.25, 0.75));
    woodsEdgePiles(2 + Math.floor(R(0, 2)));
    for (const w of [...L.walls, ...L.hedges])
      if (rg() < 0.5) {
        const e = w[rg() < 0.5 ? 0 : w.length - 1];
        addPile(e[0] + R(-18, 18), e[1] + R(-18, 18));
      }
    for (let i = 0; i < 30 && L.piles.length < 3; i++)
      addPile(gx[1 + Math.floor(R(0, 2))] + R(-30, 30), gy[1] + R(-30, 30));
  } else if (kind === 'suburb') {
    // caretaker's house on the street; neighbors' houses either side, each with a driveway, a back lawn and a back fence
    setHouse(houseByRoad(125, 150, 260));
    const [hx, hy] = L.house;
    const lots = [];
    const byRoad = {};
    for (const p of RP) (byRoad[p.ri] = byRoad[p.ri] || []).push(p);
    for (const k in byRoad) {
      const ps = byRoad[k];
      for (const side of [1, -1]) {
        let last = -1e9,
          gap = R(125, 150);
        for (const p of ps) {
          if (p.s - last < gap) continue;
          const horiz = Math.abs(Math.cos(p.a)) > 0.7,
            sb = rw(p) / 2 + R(62, 74),
            [x, y] = off(p, side, sb),
            w = horiz ? R(80, 96) : R(54, 62),
            h = horiz ? R(54, 62) : R(80, 96),
            q = { x: x - w / 2, y: y - h / 2, w, h };
          if (
            q.x < 8 ||
            q.y < 8 ||
            q.x + w > TW - 8 ||
            q.y + h > TH - 8 ||
            !free(x, y, 44) ||
            rg() < 0.12
          )
            continue;
          last = p.s;
          gap = R(125, 150);
          L.sheds.push({ ...q, k: 'house', col: Math.floor(R(0, 5)) });
          obs.push([x, y, 52]);
          lots.push({ p, side, sb, x, y });
          drive(x, y, p);
        }
      }
    }
    const t = p => [Math.cos(p.a), Math.sin(p.a)];
    for (const lt of lots) {
      const { p, side, sb } = lt,
        dep = R(150, 185),
        [bx, by] = off(p, side, sb + dep),
        [tx, ty] = t(p);
      const lawnC = off(p, side, sb + dep / 2 + 22),
        horiz = Math.abs(tx) > 0.7,
        lw = horiz ? 110 : dep - 60,
        lh = horiz ? dep - 60 : 110,
        lq = { x: lawnC[0] - lw / 2, y: lawnC[1] - lh / 2, w: lw, h: lh, k: 'lawn' };
      if (!wet(lawnC[0], lawnC[1])) L.lawns.push(lq);
      const ok = (x, y) =>
        lineOK(x, y) ||
        (Math.hypot(x - L.house[0], y - L.house[1]) > 95 &&
          x >= 0 &&
          x <= TW &&
          y >= 0 &&
          y <= TH &&
          !roadNear(ox + x, oy + y, 14) &&
          L.sheds.every(s => !inRect(s, x, y, 8)));
      const use = rg() < 0.75 ? 'fence' : 'hedge';
      for (const r of runs([bx - tx * 64, by - ty * 64], [bx + tx * 64, by + ty * 64], ok, 40)) {
        if (use === 'fence') fence([r[0], r[1]], 'fence');
        else L.hedges.push([r[0], r[1]]);
      }
      if (rg() < 0.6) {
        const [sx, sy] = off(p, side, sb + 40),
          [ex, ey] = off(p, side, sb + dep);
        for (const r of runs([sx + tx * 62, sy + ty * 62], [ex + tx * 62, ey + ty * 62], ok, 40)) {
          if (use === 'fence') fence([r[0], r[1]], 'fence');
          else L.hedges.push([r[0], r[1]]);
        }
      }
      if (rg() < 0.25) {
        const [sx, sy] = off(p, side, sb + dep * 0.75),
          w = R(34, 44),
          h = R(26, 32);
        if (free(sx, sy, 24)) {
          L.sheds.push({ x: sx - w / 2, y: sy - h / 2, w, h, k: 'shed' });
          obs.push([sx, sy, 26]);
        }
      }
    }
    // a strip of woods behind the back row of houses, on the side of the street with more room
    const rd = roadDir();
    {
      let done = false;
      for (let i = 0; i < 14 && !done; i++) {
        const far = i * 25,
          e = rd.horiz ? { rx: R(320, 480), ry: R(70, 105) } : { rx: R(70, 105), ry: R(240, 330) };
        if (rd.horiz) {
          e.cx = R(300, 700);
          e.cy = rd.my < 325 ? rd.my + 260 + far : rd.my - 260 - far;
        } else {
          e.cy = R(220, 430);
          e.cx = rd.mx < 500 ? rd.mx + 260 + far : rd.mx - 260 - far;
        }
        if (
          e.cx - e.rx < -e.rx * 0.25 ||
          e.cx + e.rx > TW + e.rx * 0.25 ||
          e.cy - e.ry < -e.ry * 0.35 ||
          e.cy + e.ry > TH + e.ry * 0.35
        )
          break;
        if (
          !obs.some(o => inEllipse(grow(e, o[2] + 6), o[0], o[1])) &&
          !L.sheds.some(b =>
            inEllipse(grow(e, 6), clamp(e.cx, b.x, b.x + b.w), clamp(e.cy, b.y, b.y + b.h)),
          )
        ) {
          L.woods = e;
          obs.push([e.cx, e.cy, Math.min(e.rx, e.ry) * 0.9 + 20]);
          done = true;
        }
      }
      if (!done)
        placeWoods(110, 200, 70, 120, e => edgeNess(clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)));
    }
    if (rg() < 0.5)
      placePond(
        40,
        75,
        28,
        50,
        (x, y) => -2 * hh(x, y) - Math.min(...RP.map(p => Math.hypot(p.x - x, p.y - y)), 400) / 300,
      );
    stations();
    {
      const q = rg() < 0.65 && randRect(150, 230, 110, 170);
      if (q) L.meadows.push({ rect: true, ...q });
    }
    {
      const q = rg() < 0.3 && randRect(120, 180, 90, 140);
      if (q) L.meadows.push({ rect: true, ...q });
    }
    for (const p of RP)
      if (Math.round(p.s / 20) % 4 === 0)
        for (const side of [1, -1]) {
          if (rg() > 0.5) continue;
          const [x, y] = off(p, side, rw(p) / 2 + 16);
          if (
            x > 8 &&
            x < TW - 8 &&
            y > 8 &&
            y < TH - 8 &&
            !wet(x, y) &&
            obs.every(o => Math.hypot(x - o[0], y - o[1]) > o[2] + 12) &&
            L.drives.every(d => distToSegment(x, y, d[0], d[1]) > 18)
          ) {
            L.trees.push([x, y]);
            obs.push([x, y, 14]);
          }
        }
    for (const lw of L.lawns)
      if (rg() < 0.4) addTree(lw.x + lw.w * R(0.2, 0.8), lw.y + lw.h * R(0.2, 0.8));
    for (let i = 0; i < 30 && !L.dump; i++) {
      const x = hx + (rg() < 0.5 ? -1 : 1) * R(84, 100),
        y = hy + R(-20, 30);
      if (free(x, y, 18)) L.dump = [x, y];
    }
    L.dump = L.dump || place(20) || [hx, hy + 90];
    obs.push([L.dump[0], L.dump[1], 25]);
    woodsEdgePiles(2 + Math.floor(R(0, 3)));
    streamTrees(3);
  } else if (kind === 'city') {
    // old city: the caretaker's apartment building on a street; a small park or mosque garden; a market square with food stalls;
    // cafés whose back doors give out scraps; little cat houses that residents put out along the streets; buildings packed in everywhere else
    L.scraps = [];
    L.blocks = [];
    setHouse(houseByRoad(105, 140));
    const [hx, hy] = L.house;
    placeWoods(
      80,
      130,
      60,
      100,
      e => 1 - Math.hypot(clamp(e.cx, 0, TW) - 500, clamp(e.cy, 0, TH) - 325) / 600,
    );
    const curb = (p, side, d) => {
      const [x, y] = off(p, side, rw(p) / 2 + d);
      return x > 12 &&
        x < TW - 12 &&
        y > 12 &&
        y < TH - 12 &&
        !wet(x, y) &&
        !(L.woods && inEllipse(grow(L.woods, 6), x, y)) &&
        obs.every(o => Math.hypot(x - o[0], y - o[1]) > o[2] + 10)
        ? [x, y]
        : null;
    };
    for (let i = 0; i < 120 && !L.lots.length; i++) {
      const p = pickRP(q => q.x > 120 && q.x < 880 && q.y > 100 && q.y < 550);
      if (!p) break;
      const side = rg() < 0.5 ? 1 : -1,
        horiz = Math.abs(Math.cos(p.a)) > 0.7,
        w = R(130, 190),
        h = R(90, 130),
        dep = horiz ? h : w;
      const [cx, cy] = off(p, side, rw(p) / 2 + 10 + dep / 2),
        q = { x: cx - w / 2, y: cy - h / 2, w, h, k: 'square' };
      if (!rectOK(q, 3)) continue;
      L.lots.push(q);
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4,
          sx = horiz ? q.x + q.w * t : cx < p.x ? q.x + q.w - 14 : q.x + 14,
          sy = horiz ? (cy < p.y ? q.y + q.h - 14 : q.y + 14) : q.y + q.h * t;
        if (k % 2 === 0 || rg() < 0.5) L.scraps.push([sx, sy, 'stall']);
      }
    }
    for (let i = 0, k = 0; i < 80 && k < 3; i++) {
      const p = pickRP(() => true);
      if (!p) break;
      const c = curb(p, rg() < 0.5 ? 1 : -1, 16);
      if (c && L.scraps.every(q => Math.hypot(q[0] - c[0], q[1] - c[1]) > 120)) {
        L.scraps.push([c[0], c[1], 'cafe']);
        obs.push([c[0], c[1], 18]);
        k++;
      }
    }
    for (let i = 0, k = 0, n = 3 + Math.floor(R(0, 3)); i < 120 && k < n; i++) {
      const p = pickRP(() => true);
      if (!p) break;
      const c = curb(p, rg() < 0.5 ? 1 : -1, 14);
      if (c && L.sheds.every(q => Math.hypot(q.x + 11 - c[0], q.y + 8 - c[1]) > 110)) {
        L.sheds.push({ x: c[0] - 11, y: c[1] - 8, w: 22, h: 16, k: 'cathouse' });
        obs.push([c[0], c[1], 16]);
        k++;
      }
    }
    for (let i = 0, k = 0, n = 4 + Math.floor(R(0, 3)); i < 150 && k < n; i++) {
      const p = pickRP(() => true);
      if (!p) break;
      const c = curb(p, rg() < 0.5 ? 1 : -1, 10);
      if (c && L.scraps.every(q => Math.hypot(q[0] - c[0], q[1] - c[1]) > 90)) {
        L.scraps.push([c[0], c[1], 'bowl']);
        obs.push([c[0], c[1], 12]);
        k++;
      }
    }
    L.dump = L.scraps.length ? L.scraps[0].slice(0, 2) : place(20) || [hx, hy + 90];
    obs.push([L.dump[0], L.dump[1], 20]);
    stations();
    for (const p of RP)
      if (Math.round(p.s / 20) % 5 === 0 && rg() < 0.3) {
        const c = curb(p, rg() < 0.5 ? 1 : -1, 12);
        if (c) {
          L.trees.push(c);
          obs.push([c[0], c[1], 14]);
        }
      }
    {
      const w = L.woods;
      for (let i = 0, k = 0; i < 60 && k < 9; i++) {
        const a = R(0, 6.28),
          q = Math.sqrt(R(0.15, 0.8)),
          x = w.cx + Math.cos(a) * w.rx * q,
          y = w.cy + Math.sin(a) * w.ry * q;
        if (
          x > 8 &&
          x < TW - 8 &&
          y > 8 &&
          y < TH - 8 &&
          L.trees.every(t => Math.hypot(t[0] - x, t[1] - y) > 30)
        ) {
          L.trees.push([x, y]);
          k++;
        }
      }
    }
    const hr = { x: hx - 76, y: hy - 50, w: 152, h: 100 },
      blockOK = q => {
        if (q.x < 2 || q.y < 2 || q.x + q.w > TW - 2 || q.y + q.h > TH - 2) return false;
        for (let y = q.y - 3; y <= q.y + q.h + 3; y += Math.min(12, q.h / 3))
          for (let x = q.x - 3; x <= q.x + q.w + 3; x += Math.min(12, q.w / 3))
            if (wet(x, y) || inEllipse(grow(L.woods, 6), x, y)) return false;
        const gp = q.gap ?? 7;
        if (
          ovl(q, hr) ||
          [...L.lots, ...L.blocks].some(b =>
            ovl({ x: q.x - gp, y: q.y - gp, w: q.w + 2 * gp, h: q.h + 2 * gp }, b),
          )
        )
          return false;
        const dRect = (x, y) =>
          Math.hypot(x - clamp(x, q.x, q.x + q.w), y - clamp(y, q.y, q.y + q.h));
        return (
          L.sheds.every(b => dRect(b.x + b.w / 2, b.y + b.h / 2) > 16) &&
          L.stn.every(s => dRect(s[0], s[1]) > 34) &&
          L.scraps.every(s => dRect(s[0], s[1]) > 18) &&
          L.trees.every(t => dRect(t[0], t[1]) > 12)
        );
      };
    // row buildings shoulder to shoulder along every street front, then smaller buildings filling in behind, leaving courtyards
    const byR = {};
    for (const p of RP) (byR[p.ri] = byR[p.ri] || []).push(p);
    for (const k in byR)
      for (const side of [1, -1]) {
        let next = -1e9;
        for (const p of byR[k]) {
          if (p.s < next) continue;
          const horiz = Math.abs(Math.cos(p.a)) > 0.7,
            fw = R(38, 78),
            dep = R(55, 105),
            edge = rw(p) / 2 + 13;
          const q = horiz
            ? {
                x: p.x - fw / 2,
                y: side * Math.cos(p.a) > 0 ? p.y + edge : p.y - edge - dep,
                w: fw,
                h: dep,
              }
            : {
                x: side * -Math.sin(p.a) > 0 ? p.x + edge : p.x - edge - dep,
                y: p.y - fw / 2,
                w: dep,
                h: fw,
              };
          q.c = Math.floor(R(0, 6));
          q.gap = 2;
          if (blockOK(q)) {
            delete q.gap;
            L.blocks.push(q);
            next = p.s + fw + 2;
          } else next = p.s + 10;
        }
      }
    for (let i = 0; i < 7000 && L.blocks.length < 240; i++) {
      const w = R(32, 95),
        h = R(30, 80),
        q = { x: R(0, TW - w), y: R(0, TH - h), w, h, c: Math.floor(R(0, 6)), gap: 5 };
      if (blockOK(q)) {
        delete q.gap;
        L.blocks.push(q);
      }
    }
  } else {
    // industrial: an office by the access road; warehouses set back behind their parking lots; chain-link fences and pallets out back
    setHouse(houseByRoad(125, 155));
    const [hx, hy] = L.house;
    const whs = [],
      nW = 2 + (rg() < 0.4);
    for (let i = 0; i < 160 && whs.length < nW; i++) {
      const p = pickRP(q => q.x > 90 && q.x < 910 && q.y > 70 && q.y < 580);
      if (!p) break;
      const side = rg() < 0.5 ? 1 : -1,
        horiz = Math.abs(Math.cos(p.a)) > 0.7,
        al = R(170, 240),
        dp = R(100, 135),
        w = horiz ? al : dp,
        h = horiz ? dp : al;
      const [cx, cy] = off(p, side, rw(p) / 2 + R(70, 110) + dp / 2),
        q = { x: cx - w / 2, y: cy - h / 2, w, h };
      if (!rectOK(q, 10)) continue;
      let lot = null;
      if (horiz) {
        const top = p.y < cy;
        let y0 = top ? p.y + rw(p) / 2 + 12 : q.y + q.h + 4,
          y1 = top ? q.y - 4 : p.y - rw(p) / 2 - 12;
        for (let k = 0; k < 12 && y1 - y0 > 30; k++) {
          const t = { x: q.x, y: y0, w: q.w, h: y1 - y0 };
          if (rectOK(t, 2)) {
            lot = t;
            break;
          }
          if (top) y0 += 8;
          else y1 -= 8;
        }
      } else {
        const left = p.x < cx;
        let x0 = left ? p.x + rw(p) / 2 + 12 : q.x + q.w + 4,
          x1 = left ? q.x - 4 : p.x - rw(p) / 2 - 12;
        for (let k = 0; k < 12 && x1 - x0 > 30; k++) {
          const t = { x: x0, y: q.y, w: x1 - x0, h: q.h };
          if (rectOK(t, 2)) {
            lot = t;
            break;
          }
          if (left) x0 += 8;
          else x1 -= 8;
        }
      }
      L.sheds.push({ ...q, k: 'wh' });
      obs.push([cx, cy, Math.min(w, h) * 0.5 + 4]);
      if (lot) L.lots.push(lot);
      else
        L.drives.push([
          [cx, cy],
          [p.x, p.y],
        ]);
      whs.push({ q, p, side, cx, cy, horiz });
    }
    for (const b of whs) {
      const { q, side, horiz, p } = b,
        bk = off(p, side, 1e3),
        dx = Math.sign(bk[0] - p.x),
        dy = Math.sign(bk[1] - p.y);
      const backC = horiz
          ? [q.x + q.w / 2, dy > 0 ? q.y + q.h : q.y]
          : [dx > 0 ? q.x + q.w : q.x, q.y + q.h / 2],
        ax = horiz ? [1, 0] : [0, 1],
        nb = horiz ? [0, dy || 1] : [dx || 1, 0];
      for (const f of [-0.3, 0.3])
        addPile(
          backC[0] + ax[0] * f * (horiz ? q.w : q.h) + nb[0] * 26,
          backC[1] + ax[1] * f * (horiz ? q.w : q.h) + nb[1] * 26,
        );
      if (!L.dump) {
        const x = backC[0] + nb[0] * 30 + ax[0] * R(-40, 40),
          y = backC[1] + nb[1] * 30 + ax[1] * R(-40, 40);
        if (free(x, y, 18)) L.dump = [x, y];
      }
      if (rg() < 0.7) {
        const fc = [backC[0] + nb[0] * 48, backC[1] + nb[1] * 48],
          half = (horiz ? q.w : q.h) / 2 + 30,
          ok = (x, y) =>
            lineOK(x, y) ||
            (x >= 0 &&
              x <= TW &&
              y >= 0 &&
              y <= TH &&
              !roadNear(ox + x, oy + y, 14) &&
              L.sheds.every(s => !inRect(s, x, y, 6)));
        for (const r of runs(
          [fc[0] - ax[0] * half, fc[1] - ax[1] * half],
          [fc[0] + ax[0] * half, fc[1] + ax[1] * half],
          ok,
          50,
        ))
          fence([r[0], r[1]], 'chain');
      }
    }
    L.dump = L.dump || place(20) || [hx, hy + 90];
    obs.push([L.dump[0], L.dump[1], 25]);
    // a drainage ditch behind the buildings, running with the road
    if (rg() < 0.5) {
      const rd = roadDir();
      let best = null;
      for (let i = 0; i < 8; i++) {
        const dd = R(230, 330) * (rg() < 0.5 ? 1 : -1),
          a = rd.horiz ? [0, rd.my + dd] : [rd.mx + dd, 0],
          b = rd.horiz ? [TW, rd.my + dd + R(-60, 60)] : [rd.mx + dd + R(-60, 60), TH];
        for (const r of runs(a, b, lineOK, 200)) {
          const l = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]);
          if (!best || l > best.l) best = { r, l };
        }
      }
      if (best) {
        const pts = jag(best.r[0], best.r[1], 5).map(([x, y]) => [x + ox, y + oy]);
        const br = [];
        STREAMS.push({ pts, br, ditch: true });
        for (let j = 1; j < pts.length; j++) stampSeg(WM, pts[j - 1], pts[j], 7, 1);
        for (let j = 2; j < pts.length - 1; j += 2) {
          br.push(pts[j]);
          stampSeg(WM, pts[j], pts[j], 10, 0);
        }
        for (const p of pts) obs.push([p[0] - ox, p[1] - oy, 14]);
      }
    }
    placeWoods(110, 190, 70, 125, e => {
      const c = [clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)];
      return (
        edgeNess(...c) +
        Math.min(1, Math.min(400, ...RP.map(p => Math.hypot(p.x - c[0], p.y - c[1]))) / 400)
      );
    });
    if (rg() < 0.45)
      placePond(
        45,
        80,
        30,
        50,
        (x, y) =>
          -hh(x, y) -
          Math.min(
            400,
            ...L.lots.map(b =>
              Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)),
            ),
          ) /
            300,
      );
    stations();
    for (let i = 0, n = 1 + Math.floor(R(0, 3)); i < n; i++) {
      const q = randRect(130, 220, 80, 150);
      if (q) L.meadows.push({ rect: true, ...q });
    }
    for (let i = 0, n = Math.floor(R(2, 6)), k = 0; i < 40 && k < n; i++) {
      const x = R(20, 980),
        y = R(20, 630);
      if (edgeNess(x, y) > 0.6 && addTree(x, y)) k++;
    }
    woodsEdgePiles(1);
    for (let i = 0; i < 40 && L.piles.length < 4; i++) addPile(R(30, 970), R(30, 620));
  }
  const w = L.woods,
    [hx, hy] = L.house,
    vx = w.cx - hx,
    vy = w.cy - hy,
    vl = Math.hypot(vx, vy) || 1;
  L.den = [
    clamp(w.cx + (vx / vl) * w.rx * 0.3, 20, 980),
    clamp(w.cy + (vy / vl) * w.ry * 0.3, 15, 635),
  ];
  return L;
}
export function buildMap() {
  K = P.k;
  W = K * TW;
  H = K * TH;
  MW = Math.ceil(W / MRES);
  MH = Math.ceil(H / MRES);
  const rg = mulberry(P.seed * 9973 + 17);
  // what kind of place each patch is
  const TT = [];
  for (let ti = 0; ti < K * K; ti++) {
    const u = rg(),
      l = LANDS[P.land] || 'mix';
    TT.push(
      !P.rmap
        ? 'farm'
        : l !== 'mix'
          ? l
          : u < 0.35
            ? 'farm'
            : u < 0.6
              ? 'suburb'
              : u < 0.8
                ? 'ind'
                : 'city',
    );
  }
  // layer 1: the lie of the land; layer 2: streams run downhill and cut valleys
  WM = new Uint8Array(MW * MH);
  STREAMS = [];
  clearHeightField();
  RM = null;
  if (P.rmap) {
    genHeight(rg);
    if (rg() < 0.5) {
      for (let i = 0, n = K === 1 ? 1 : 1 + Math.floor(rg() * K); i < n; i++) {
        const pts = traceStream(rg) || genStream(rg),
          br = [];
        STREAMS.push({ pts, br });
        carve(pts, 0.35, 110);
        for (let j = 1; j < pts.length; j++) stampSeg(WM, pts[j - 1], pts[j], 8, 1);
        // footbridges every so often; roads cross on their own bridges
        let acc = 0;
        for (let j = 1; j < pts.length; j++) {
          acc += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
          if (acc > uniformWith(rg, 260, 420)) {
            acc = 0;
            br.push(pts[j]);
            stampSeg(WM, pts[j], pts[j], 13, 0);
          }
        }
      }
      normalizeHeightField();
    }
  }
  // layer 3: roads, which keep off the water where they can
  const raw = P.rmap
    ? genRoads(rg, TT)
    : Array.from({ length: K }, (_, r) =>
        makeRoad(
          [
            [-60, r * TH + 488],
            [W + 60, r * TH + 488],
          ],
          'main',
        ),
      );
  ROADS = raw.map(r => Object.assign(finishRoad(r.pts), { k: r.k, w: r.w, tm: r.tm, cds: [] }));
  RM = new Uint8Array(MW * MH);
  ROADS.forEach((r, i) => {
    for (let j = 1; j < r.pts.length; j++) stampSeg(RM, r.pts[j - 1], r.pts[j], r.w / 2 + 1, i + 1);
    // a road that stops short of the edge and of any other road ends in a turnaround
    for (const p of [r.pts[0], r.pts[r.pts.length - 1]])
      if (
        r.k !== 'alley' &&
        !outsideWorld(p[0], p[1], -15) &&
        ROADS.every((o, k) => k === i || distToPolyline(o.pts, p[0], p[1]) > 30)
      ) {
        r.cds.push(p);
        stampSeg(RM, p, p, r.w * 0.9, i + 1);
      }
  });
  for (let i = 0; i < WM.length; i++) if (RM[i]) WM[i] = 0;
  // crossing points for walkers: the footbridges, and every place a road crosses a stream
  BRIDGES = [];
  for (const st of STREAMS) {
    for (const b of st.br) BRIDGES.push([b[0], b[1]]);
    for (const r of ROADS)
      for (let j = 1; j < r.pts.length; j++) {
        const a = r.pts[j - 1],
          b = r.pts[j];
        for (let t = 0; t <= 1; t += 0.1) {
          const x = a[0] + (b[0] - a[0]) * t,
            y = a[1] + (b[1] - a[1]) * t;
          if (
            x > 0 &&
            y > 0 &&
            x < W &&
            y < H &&
            distToPolyline(st.pts, x, y) < 12 &&
            BRIDGES.every(q => Math.hypot(q[0] - x, q[1] - y) > 40)
          )
            BRIDGES.push([x, y]);
        }
      }
  }
  // layer 4: each patch, built around its road
  LY = [];
  for (let ti = 0; ti < K * K; ti++)
    LY.push(
      P.rmap ? genTile(mulberry(P.seed * 7919 + ti * 104729 + 3), ti, TT[ti]) : classicTile(),
    );
  for (let ti = 0; ti < K * K; ti++) {
    const p = LY[ti].pond;
    if (!p) continue;
    const [ox, oy] = tileOrigin(ti);
    for (
      let Y = Math.max(0, Math.floor((oy + p.cy - p.ry) / MRES));
      Y < Math.min(MH, Math.ceil((oy + p.cy + p.ry) / MRES));
      Y++
    )
      for (
        let X = Math.max(0, Math.floor((ox + p.cx - p.rx) / MRES));
        X < Math.min(MW, Math.ceil((ox + p.cx + p.rx) / MRES));
        X++
      )
        if (inEllipse(p, (X + 0.5) * MRES - ox, (Y + 0.5) * MRES - oy)) WM[Y * MW + X] = 1;
  }
  FM = WM.slice();
  for (let Y = 0; Y < MH; Y++)
    for (let X = 0; X < MW; X++)
      if (WM[Y * MW + X] === 1)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ]) {
          const x = X + dx,
            y = Y + dy;
          if (x >= 0 && y >= 0 && x < MW && y < MH && !RM[y * MW + x]) FM[y * MW + x] = 1;
        }
  for (const st of STREAMS) for (const b of st.br) stampSeg(FM, b, b, 13, 1);
  for (let i = 0; i < FM.length; i++) if (RM[i]) FM[i] = 0;
  MM = new Uint8Array(MW * MH);
  for (let ti = 0; ti < K * K; ti++) {
    const [ox, oy] = tileOrigin(ti);
    for (const m of LY[ti].meadows) {
      const x0 = m.rect ? m.x : m.cx - m.rx,
        x1 = m.rect ? m.x + m.w : m.cx + m.rx,
        y0 = m.rect ? m.y : m.cy - m.ry,
        y1 = m.rect ? m.y + m.h : m.cy + m.ry;
      for (
        let Y = Math.max(0, Math.floor((oy + y0) / MRES));
        Y < Math.min(MH, Math.ceil((oy + y1) / MRES));
        Y++
      )
        for (
          let X = Math.max(0, Math.floor((ox + x0) / MRES));
          X < Math.min(MW, Math.ceil((ox + x1) / MRES));
          X++
        ) {
          const u = (X + 0.5) * MRES - ox,
            v = (Y + 0.5) * MRES - oy;
          if (u < 0 || v < 0 || u > TW || v > TH) continue;
          if (m.rect || inEllipse(m, u, v)) MM[Y * MW + X] = 1;
        }
    }
    if (LY[ti].kind === 'city') {
      const w = LY[ti].woods;
      for (let Y = oy / MRES; Y < (oy + TH) / MRES; Y++)
        for (let X = ox / MRES; X < (ox + TW) / MRES; X++)
          if (!inEllipse(w, (X + 0.5) * MRES - ox, (Y + 0.5) * MRES - oy)) MM[Y * MW + X] = 3;
    }
    for (const q of LY[ti].lots || [])
      for (let Y = Math.floor((oy + q.y) / MRES); Y < Math.ceil((oy + q.y + q.h) / MRES); Y++)
        for (let X = Math.floor((ox + q.x) / MRES); X < Math.ceil((ox + q.x + q.w) / MRES); X++)
          if (X >= 0 && Y >= 0 && X < MW && Y < MH) MM[Y * MW + X] = 3;
    const c = LY[ti].crop;
    if (c)
      for (let Y = Math.floor((oy + c.y) / MRES); Y < Math.ceil((oy + c.y + c.h) / MRES); Y++)
        for (let X = Math.floor((ox + c.x) / MRES); X < Math.ceil((ox + c.x + c.w) / MRES); X++)
          if (X >= 0 && Y >= 0 && X < MW && Y < MH) MM[Y * MW + X] = 2;
  }
  DGW = Math.ceil(W / 50);
  DGH = Math.ceil(H / 50);
  DG = new Float32Array(DGW * DGH);
}
