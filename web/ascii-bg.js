/* OrionUI ASCII backdrop — port of SUQUI's AsciiPainter (AsciiBackdrop.cs).
   A halftone dot grid: one circle per cell, radius = sqrt(tone), driven by one
   of fifteen procedural fields, with a travelling brightness band and the
   quiet oval clear behind the content. Rendered at 12 fps like SUQUI's
   AsciiScene, in the theme's ink colour (accent blended 35% toward white or
   the shell colour for light themes). */
(function () {
  'use strict';

  const EFFECTS = [
    'Shockwave', 'Estuary', 'Capillary', 'Swell', 'Drift',
    'Halo', 'Caustics', 'Contour', 'Ripple', 'Mesh',
    'Interference', 'Constellation', 'Cascade', 'Field', 'Fluid',
  ];
  const TAU = Math.PI * 2;
  const TIME_OFFSET = 40;
  const MOTION_SPEED = 2.0;
  const DOT_SCALE = 0.68;
  const FPS = 12;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const mixN = (a, b, t) => a + (b - a) * t;
  const frac = (v) => v - Math.floor(v);
  const smooth = (a, b, x) => {
    const f = clamp01((x - a) / (b - a));
    return f * f * (3 - 2 * f);
  };
  const hash = (x, y) => {
    let px = frac(x * 123.34), py = frac(y * 456.21);
    const d = px * (px + 45.32) + py * (py + 45.32);
    px += d; py += d;
    return frac(px * py);
  };
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return mixN(mixN(a, b, ux), mixN(c, d, ux), uy);
  };
  const fbm = (x, y) => {
    let v = 0, a = 0.5;
    for (let i = 0; i < 5; i++) {
      v += a * noise(x, y);
      x = x * 2.03 + 1.7;
      y = y * 2.03 + 9.2;
      a *= 0.5;
    }
    return v;
  };
  const hash2 = (ix, iy) => {
    let n = (Math.imul(ix, 127) + Math.imul(iy, 311)) | 0;
    n = ((n >> 13) ^ n) | 0;
    const m = (Math.imul(n, (Math.imul(Math.imul(n, n), 15731) + 789221) | 0) + 1376312589) | 0;
    return (m & 0x7fffffff) / 0x7fffffff;
  };
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const vnoise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fade(fx), uy = fade(fy);
    const v00 = hash2(ix, iy), v10 = hash2(ix + 1, iy);
    const v01 = hash2(ix, iy + 1), v11 = hash2(ix + 1, iy + 1);
    return mixN(mixN(v00, v10, ux), mixN(v01, v11, ux), uy);
  };
  const fwidth = (v, at, x, y, cols, rows) => {
    const dx = x + 1 < cols ? v[at + 1] - v[at] : v[at] - v[at - 1];
    const dy = y + 1 < rows ? v[at + cols] - v[at] : v[at] - v[at - cols];
    return Math.max(Math.abs(dx) + Math.abs(dy), 1e-4);
  };

  // Capillary vein field, cached per grid size (module level, shared by instances).
  let veinCache = { key: '', vein: null };

  // ---- Procedural fields (1:1 with AsciiPainter.Fill*) --------------------

  function fillSwell(st) {
    const { cols, rows, t, aspect, scale, tone } = st;
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const s = Math.sin(((pxx * 0.94 + py * 0.33) / 0.95 - t / 9) * TAU);
        const c = Math.sin(((pxx * 0.6 - py * 0.8) / 0.58 - t / 13) * TAU + s * 0.9);
        const k = Math.sin(((pxx * -0.29 + py * 0.96) / 0.36 + t / 17) * TAU);
        tone[row + x] = smooth(0.3, 0.9, 0.5 + 0.5 * (s * 0.5 + c * 0.35 + k * 0.15));
      }
    }
  }

  function fillDrift(st) {
    const { cols, rows, aspect, scale, tone } = st;
    const tt = st.t * 0.045;
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const qx = pxx * 1.15, qy = py * 1.15;
        const wx = fbm(qx * 0.7 + tt, qy * 0.7 - tt * 0.7);
        const wy = fbm(qx * 0.7 + 4.3 - tt * 0.8, qy * 0.7 + tt + 1.7);
        tone[row + x] = smooth(0.36, 0.74, fbm(qx + wx * 1.3 + tt * 0.4, qy + wy * 1.3 + tt * 0.25));
      }
    }
  }

  function fillHalo(st) {
    const { cols, rows, aspect, scale, tone, t } = st;
    const rx = Math.min(0.46, aspect * 0.4);
    const ry = Math.min(0.34, (0.36 / Math.max(aspect, 0.01)) * 0.5 + 0.2);
    const k = Math.min(rx, ry), tt = t * 0.07;
    const breathe = 1 + 0.04 * Math.sin(tt * 3.1);
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const ex = pxx / rx, ey = py / ry;
        const d = Math.sqrt(ex * ex + ey * ey), a = Math.atan2(ey, ex);
        const rays = 0.5 + 0.5 * noise(a * 3.2 + tt, tt * 0.5) * (0.6 + 0.4 * noise(a * 7 - tt * 1.2, 3 + tt * 0.4));
        const s = (d - breathe) * k;
        const rim = Math.exp(-((s / 0.03) * (s / 0.03)));
        const corona = Math.exp(-Math.max(0, s) / (0.1 + 0.08 * rays)) * smooth(-0.04, 0.015, s) * rays * smooth(0.36, 0.12, s);
        tone[row + x] = clamp01(rim * (0.55 + 0.45 * rays) + corona * 0.85);
      }
    }
  }

  function fillInterference(st) {
    const { cols, rows, aspect, scale, tone, t } = st;
    const tt = t * 0.05;
    const ax = -0.3 + 0.12 * Math.sin(tt), ay = 0.07 * Math.cos(tt * 1.3);
    const bx = 0.3 + 0.1 * Math.cos(tt * 0.8), by = -0.06 * Math.sin(tt * 1.1);
    const f = TAU / Math.max((scale / rows) * 4.6, 0.004);
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const da = Math.sqrt((pxx - ax) * (pxx - ax) + (py - ay) * (py - ay));
        const db = Math.sqrt((pxx - bx) * (pxx - bx) + (py - by) * (py - by));
        tone[row + x] = smooth(0.7, 2, Math.cos(da * f) + Math.cos(db * f));
      }
    }
  }

  function fillMesh(st) {
    const { cols, rows, aspect, scale, tone } = st;
    const tt = st.t * 0.28;
    const lx = [0, 0, 0, 0], ly = [0, 0, 0, 0], ls = [0, 0, 0, 0], lg = [0, 0, 0, 0];
    for (let n = 0; n < 4; n++) {
      const f = n * 1.7, s = 0.3 + 0.07 * Math.sin(tt + f);
      lx[n] = 0.66 * Math.sin(tt * (0.7 + f * 0.13) + f);
      ly[n] = 0.34 * Math.cos(tt * (0.9 - f * 0.07) + f * 1.3);
      ls[n] = s * s;
      lg[n] = 0.8 - n * 0.1;
    }
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        let m = 0;
        for (let n = 0; n < 4; n++) {
          const dx = pxx - lx[n], dy = py - ly[n];
          m += Math.exp(-(dx * dx + dy * dy) / ls[n]) * lg[n];
        }
        tone[row + x] = smooth(0.06, 1.1, m);
      }
    }
  }

  function fillRipple(st) {
    const { cols, rows, aspect, scale, tone, t } = st;
    const g = 0.72;
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const idx = Math.floor(pxx / g), idy = Math.floor(py / g);
        let v = 0;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const cx = idx + i, cy = idy + j;
            const hx = hash(cx, cy), hy = hash(cx + 7.3, cy + 7.3);
            const period = 5 + hx * 5;
            const age = frac((t * 0.3 / period) * 4 + hy);
            const dx = pxx - (cx + 0.2 + 0.6 * hx) * g;
            const dy = py - (cy + 0.2 + 0.6 * hy) * g;
            const d = Math.sqrt(dx * dx + dy * dy), r = age * 0.62;
            const rings = Math.max(0, Math.cos((d - r) * 34)) * Math.exp(-((d - r) / 0.11) * ((d - r) / 0.11));
            v += rings * Math.pow(1 - age, 1.8) * smooth(0, 0.06, age) * (0.7 + 0.3 * hx);
          }
        }
        tone[row + x] = clamp01(v * 1.25);
      }
    }
  }

  function fillCascade(st) {
    const { cols, rows, aspect, scale, tone, t } = st;
    const ch = 1 / rows;
    for (let y = 0; y < rows; y++) {
      const v = (y + 0.5) / rows;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        void pxx;
        let tv = 0;
        for (let n = 0; n < 3; n++) {
          for (let k = 0; k < 2; k++) {
            const seed = n * 13.1 + k * 41.7;
            if (hash(x, seed) < 1 - (0.5 - n * 0.15)) continue;
            const speed = (0.045 + n * 0.07) * (0.75 + 0.5 * hash(x, seed + 2));
            const tail = 0.12 + n * 0.16;
            const d = frac(t * speed + hash(x, seed + 5)) * (1 + tail * 2) - tail - v;
            if (d < 0 || d > tail) continue;
            const head = d < ch * 1.2 ? 0.55 + n * 0.22 : 0;
            const body = Math.pow(1 - d / tail, 1.7) * (0.28 + n * 0.3);
            tv = Math.max(tv, Math.max(head, body));
          }
        }
        tone[row + x] = clamp01(tv);
      }
    }
  }

  function fillConstellation(st) {
    const { cols, rows, aspect, scale, tone, t } = st;
    const g = 0.23, tt = t * 0.18;
    const lw = Math.max((scale / rows) / g, 0.02);
    const pts = new Float64Array(18);
    for (let y = 0; y < rows; y++) {
      let lastX = NaN, lastY = NaN;
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const qx = pxx / g, qy = py / g;
        const idx = Math.floor(qx), idy = Math.floor(qy);
        if (idx !== lastX || idy !== lastY) {
          lastX = idx; lastY = idy;
          for (let j = -1; j <= 1; j++) {
            for (let i = -1; i <= 1; i++) {
              const cx = idx + i, cy = idy + j, h = hash(cx, cy), k = hash(cx + 3.7, cy + 3.7);
              const at = ((j + 1) * 3 + i + 1) * 2;
              pts[at] = cx + 0.5 + 0.36 * Math.sin(tt * (0.6 + h) + h * 6.28);
              pts[at + 1] = cy + 0.5 + 0.36 * Math.cos(tt * (0.5 + k) + k * 6.28);
            }
          }
        }
        let line = 0, star = 0;
        for (let n = 0; n < 9; n++) {
          const ex = qx - pts[n * 2], ey = qy - pts[n * 2 + 1], d2 = ex * ex + ey * ey;
          const tw = 0.8 + 0.2 * Math.sin(tt * 3 + n * 1.7);
          star = Math.max(star, Math.max(Math.exp(-d2 / (lw * lw * 1.6)), 0.38 * Math.exp(-d2 / (lw * lw * 7))) * tw);
          for (let m = n + 1; m < 9; m++) {
            const bax = pts[m * 2] - pts[n * 2], bay = pts[m * 2 + 1] - pts[n * 2 + 1];
            const len = Math.sqrt(bax * bax + bay * bay);
            if (len > 1.35) continue;
            const hh = clamp01((ex * bax + ey * bay) / (bax * bax + bay * bay));
            const ddx = ex - bax * hh, ddy = ey - bay * hh;
            const d = Math.sqrt(ddx * ddx + ddy * ddy);
            line = Math.max(line, (1 - smooth(lw * 0.3, lw * 0.75, d)) * smooth(1.35, 0.6, len) * 0.72);
          }
        }
        tone[row + x] = clamp01(Math.max(line, star));
      }
    }
  }

  function fillFlow(st) {
    const { cols, rows, aspect, scale, tone } = st;
    const t = st.t * 0.08;
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const qx = fbm(pxx * 1.6 + t, py * 1.6 + t), qy = fbm(pxx * 1.6 - t + 3.1, py * 1.6 - t + 3.1);
        tone[row + x] = smooth(0.28, 0.86, fbm(pxx * 1.8 + qx * 1.6 + t * 0.6, py * 1.8 + qy * 1.6 - t * 0.4));
      }
    }
  }

  function fillCaustics(st) {
    const { cols, rows, aspect, scale, tone, aux, t } = st;
    const tt = t * 0.12, n = cols * rows;
    for (let l = 0; l < 2; l++) {
      const sc = 5.4 + l * 2.4, ibase = l * n;
      for (let y = 0; y < rows; y++) {
        const py = ((y + 0.5) / rows - 0.5) * scale;
        const row = y * cols;
        for (let x = 0; x < cols; x++) {
          const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
          let qx = (l === 0 ? pxx : 0.8 * pxx + 0.6 * py) * sc;
          let qy = (l === 0 ? py : -0.6 * pxx + 0.8 * py) * sc;
          const ox = Math.sin(qy * 0.45 + tt * (1 + l * 0.3)) * 1.3;
          const oy = Math.cos(qx * 0.4 - tt * (0.8 + l * 0.4)) * 1.3;
          qx += ox; qy += oy;
          aux[ibase + row + x] = Math.sin(qx + 1.4 * Math.sin(qy * 0.7 + tt)) + Math.sin(qy * 1.1 + 1.2 * Math.sin(qx * 0.8 - tt * 1.3)) * 0.9;
        }
      }
    }
    for (let y = 0; y < rows; y++) {
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const k = row + x;
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale, py = ((y + 0.5) / rows - 0.5) * scale;
        const wa = fwidth(aux, k, x, y, cols, rows), wb = fwidth(aux, n + k, x, y, cols, rows);
        const a = (1 - smooth(0.2, 1.5, Math.abs(aux[k]) / wa)) * 0.78 + Math.exp(-Math.abs(aux[k]) / (wa * 5)) * 0.16;
        const b = (1 - smooth(0.2, 1.5, Math.abs(aux[n + k]) / wb)) * 0.62 + Math.exp(-Math.abs(aux[n + k]) / (wb * 5)) * 0.16;
        const light = Math.max(a, b) + 0.3 * Math.min(a, b);
        tone[k] = Math.min(0.78, Math.max(0, light * light * (0.85 + 0.15 * Math.sin(tt * 3 + pxx * 1.7 - py * 1.1))));
      }
    }
  }

  function fillContour(st) {
    const { cols, rows, aspect, scale, tone, aux, t } = st;
    const tt = t * 0.02;
    for (let y = 0; y < rows; y++) {
      const py = ((y + 0.5) / rows - 0.5) * scale;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const pxx = ((x + 0.5) / cols - 0.5) * aspect * scale;
        const qx = pxx * 1.15 + tt, qy = py * 1.15 - tt * 0.6;
        const h = noise(qx, qy) * 0.62 + noise(qx * 2.07 + 3.1, qy * 2.07 + 3.1) * 0.27
          + noise(qx * 4.3 - tt + 7, qy * 4.3 - tt + 7) * 0.11 + 0.08 * Math.sin(tt * 2 + pxx * 0.8);
        aux[row + x] = h * 13;
      }
    }
    for (let y = 0; y < rows; y++) {
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const at = row + x;
        const k = aux[at];
        const d = Math.abs(frac(k + 0.5) - 0.5) / fwidth(aux, at, x, y, cols, rows);
        const major = ((Math.floor(k + 0.5) % 5) + 5) % 5 < 1 ? 1 : 0;
        tone[at] = (1 - smooth(0.35, 1.25 - major * 0.25, d)) * mixN(0.55, 1, major);
      }
    }
  }

  function fillShockwave(st) {
    const { cols, rows, tone, t } = st;
    const freq = 3.6 / Math.max(8, rows), t2 = t - TIME_OFFSET, s = 23.1;
    const wx = Math.cos(-0.42), wy = Math.sin(-0.42);
    for (let y = 0; y < rows; y++) {
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const a = (x * wx + y * wy) * freq + 29.3, c = (-x * wy + y * wx) * freq + 43.1;
        const streak = vnoise(a * 0.9 - t2 * 0.55 + s, c * 5.2) * 0.65 + vnoise(a * 2.1 - t2 * 0.9, c * 9.5 + s) * 0.35;
        const gust = vnoise(a * 0.45 - t2 * 0.3, c * 0.9 + s + 4.4);
        const n = streak * smooth(0.38, 0.75, gust);
        tone[row + x] = 0.01 + 0.04 * smooth(0.52, 0.8, n);
      }
    }
  }

  function fillEstuary(st) {
    const { cols, rows, tone, t } = st;
    const freq = 5.2 / Math.max(8, rows), t2 = (t - TIME_OFFSET) * 0.16, s = 17.3;
    for (let y = 0; y < rows; y++) {
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const px = x * freq * 0.68 + t2 + 31.4 + s, py = y * freq - t2 * 0.3 + 57.9;
        const wx = vnoise(px * 0.8 + s, py * 0.8) + 0.5 * vnoise(px * 1.9 - t2 * 0.7, py * 1.9 + 2.1) - 0.75;
        const wy = vnoise(px * 0.8 - t2 * 0.5, py * 0.8 + s + 5.2) + 0.5 * vnoise(px * 1.9 + 7.7, py * 1.9 - t2 * 0.6) - 0.75;
        const qx = px + wx * 2.2, qy = py + wy * 1.6;
        const n = vnoise(qx, qy) * 0.5 + vnoise(qx * 2.05 + 3.1, qy * 2.2 - t2 * 0.8) * 0.27
          + vnoise(qx * 4.3 - t2, qy * 4.6 + s) * 0.15 + vnoise(qx * 8.9 + s, qy * 9.4 - t2 * 1.3) * 0.08;
        tone[row + x] = 0.015 + 0.21 * smooth(0.42, 0.78, n);
      }
    }
  }

  function fillCapillary(st) {
    const { cols, rows, tone } = st;
    const key = cols + 'x' + rows;
    if (!veinCache.key || veinCache.key !== key) {
      const vein = new Float32Array(cols * rows);
      const seed = 1;
      const S = Math.max(6, rows * 0.46), warp = S * 0.42, fw = 1.4 / S, s = seed * 13.7;
      const gx = Math.ceil(cols / S) + 2, gy = Math.ceil(rows / S) + 2;
      const px = new Float64Array(gx * gy), py = new Float64Array(gx * gy);
      for (let j = 0; j < gy; j++) {
        for (let i = 0; i < gx; i++) {
          const k = j * gx + i;
          px[k] = (i - 1 + 0.15 + 0.7 * hash2((i * 3 + 11 + seed * 7) | 0, (j * 5 + 3) | 0)) * S;
          py[k] = (j - 1 + 0.15 + 0.7 * hash2((i * 7 + 2) | 0, (j * 3 + 17 + seed * 5) | 0)) * S;
        }
      }
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const o = y * cols + x;
          const qx = x + (vnoise(x * fw + s, y * fw) - 0.5) * 2 * warp;
          const qy = y + (vnoise(x * fw - 7.1, y * fw + s + 3.3) - 0.5) * 2 * warp;
          const ci = Math.floor(qx / S) + 1, cj = Math.floor(qy / S) + 1;
          let d1 = Infinity, d2 = Infinity, a = 0, b = 0;
          for (let j = cj - 1; j <= cj + 1; j++) {
            if (j < 0 || j >= gy) continue;
            for (let i = ci - 1; i <= ci + 1; i++) {
              if (i < 0 || i >= gx) continue;
              const kk = j * gx + i;
              const dx = qx - px[kk], dy = qy - py[kk], d = dx * dx + dy * dy;
              if (d < d1) { d2 = d1; b = a; d1 = d; a = kk; }
              else if (d < d2) { d2 = d; b = kk; }
            }
          }
          let nx = px[a] - px[b], ny = py[a] - py[b];
          let span = Math.sqrt(nx * nx + ny * ny);
          if (span < 1e-9) span = 1;
          nx /= span; ny /= span;
          const e = (d2 - d1) / (2 * span);
          const thick = 0.45 + 1.4 * smooth(0.5, 0.92, vnoise(x * fw * 0.6 + 9.1, y * fw * 0.6 - s));
          const c = Math.exp(-((e / thick) * (e / thick)));
          const side = smooth(-0.1, 0.7, nx * 0.83 + ny * -0.55);
          const halo = Math.exp(-e / (thick * 4)) * 0.42 * side;
          vein[o] = Math.min(1, c + halo) * (0.55 + 0.6 * vnoise(x * fw * 0.8 + s * 2, y * fw * 0.8 + 1.7));
        }
      }
      veinCache = { key, vein };
    }
    const vein = veinCache.vein;
    for (let i = 0; i < tone.length; i++) tone[i] = vein[i] * 0.17;
  }

  function fillFluid(st) {
    const { cols, rows, aspect, tone, t } = st;
    const time = t - TIME_OFFSET;
    const contrast = 1.2201, brightness = -0.03175;
    for (let y = 0; y < rows; y++) {
      const v = (y + 0.5) / rows;
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const u = (x + 0.5) / cols;
        const px = (u - 0.5) * aspect, py = v - 0.5;
        const qx = px + 0.22 * Math.sin(py * 5.2 + time * 0.17) + 0.15 * Math.sin(px * 2.4 - py * 3.1 - time * 0.1);
        const qy = py + 0.19 * Math.sin(px * 3.5 + time * 0.13);
        const radius = Math.sqrt((qx * 0.8 + 0.18) * (qx * 0.8 + 0.18) + (qy * 1.1) * (qy * 1.1));
        const folds = 0.5 + 0.5 * Math.sin(radius * 14 - qx * 2.8 + Math.sin(qy * 5) * 1.4 - time * 0.24);
        const cloud = 0.5 + 0.5 * Math.sin(qx * 3.6 - qy * 2.9 + time * 0.09);
        const light = Math.min(1, Math.max(0, folds * folds * (0.48 + cloud * 0.32) - 0.075));
        const val = light < 10 / 255 ? 0 : Math.min(255, light * 255 * 1.45);
        const grey = (0.299 * val + 0.587 * (val * (185 / 232))) / 255;
        tone[row + x] = clamp01((grey - 0.5) * contrast + 0.5 + brightness);
      }
    }
  }

  function fillTone(mode, st) {
    switch (mode) {
      case 'Drift': fillDrift(st); break;
      case 'Halo': fillHalo(st); break;
      case 'Caustics': fillCaustics(st); break;
      case 'Contour': fillContour(st); break;
      case 'Ripple': fillRipple(st); break;
      case 'Mesh': fillMesh(st); break;
      case 'Interference': fillInterference(st); break;
      case 'Constellation': fillConstellation(st); break;
      case 'Cascade': fillCascade(st); break;
      case 'Field': fillFlow(st); break;
      case 'Shockwave': fillShockwave(st); break;
      case 'Estuary': fillEstuary(st); break;
      case 'Capillary': fillCapillary(st); break;
      case 'Fluid': fillFluid(st); break;
      default: fillSwell(st); break;
    }
  }

  function applyClear(mode, st) {
    const { cols, rows, aspect, tone } = st;
    let feather, x, y, w, h;
    switch (mode) {
      case 'Cascade': x = 0.22; y = 0.25; w = 0.56; h = 0.5; feather = 0.3; break;
      case 'Fluid': x = 0.18; y = 0.2; w = 0.64; h = 0.6; feather = 0.22; break;
      case 'Drift': feather = 0.2; x = y = w = h = 0; break;
      case 'Halo': feather = 0.12; x = y = w = h = 0; break;
      default: x = 0.18; y = 0.2; w = 0.64; h = 0.6; feather = 0.3; break;
    }
    if (w <= 0) return;
    const halfX = w * 0.5 * aspect, halfY = h * 0.5;
    const cx = x + w * 0.5, cy = y + h * 0.5, minHalf = Math.min(halfX, halfY);
    for (let ry = 0; ry < rows; ry++) {
      const v = (ry + 0.5) / rows;
      const row = ry * cols;
      for (let rx = 0; rx < cols; rx++) {
        const u = (rx + 0.5) / cols;
        const qx = (u - cx) * aspect, qy = v - cy;
        const dx = qx / halfX, dy = qy / halfY;
        const dz = (Math.sqrt(dx * dx + dy * dy) - 1) * minHalf;
        tone[row + rx] *= smooth(0, feather, dz);
      }
    }
  }

  // ---- Painter instance -----------------------------------------------------

  function create(canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    let mode = EFFECTS.indexOf(opts.mode) >= 0 ? opts.mode : 'Swell';
    let ink = opts.ink || { r: 220, g: 200, b: 255 };
    let light = !!opts.light;
    let baseAlpha = opts.alpha != null ? Number(opts.alpha) : null;
    let cell = Math.max(4, opts.cell || 11);
    let cols = 1, rows = 1, width = 1, height = 1;
    let tone = new Float32Array(1), aux = null;
    let raf = 0, lastDraw = 0, running = false;
    const start = performance.now();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function alloc() {
      tone = new Float32Array(cols * rows);
      aux = mode === 'Caustics' ? new Float32Array(cols * rows * 2) : (mode === 'Contour' ? new Float32Array(cols * rows) : null);
    }

    function resize() {
      const w = canvas.clientWidth || (canvas.parentElement && canvas.parentElement.clientWidth) || 1;
      const h = canvas.clientHeight || (canvas.parentElement && canvas.parentElement.clientHeight) || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      width = w; height = h;
      cols = Math.max(1, Math.floor(w / cell));
      rows = Math.max(1, Math.floor(h / cell));
      alloc();
    }

    function render(timeSec) {
      const narrow = width < 760;
      const scale = mode === 'Swell' ? (narrow ? 1.5 : 1.0) : mode === 'Drift' ? (narrow ? 1.8 : 1.0) : 1.0;
      const t = timeSec * MOTION_SPEED + TIME_OFFSET;
      const st = { cols, rows, t, aspect: width / Math.max(1, height), scale, tone, aux };
      fillTone(mode, st);
      applyClear(mode, st);
      const contrast = mode === 'Swell' ? 0.62 : 1.0;
      const brightness = mode === 'Swell' ? -0.19 : 0.0;
      if (mode === 'Swell' || mode === 'Fluid') {
        for (let i = 0; i < tone.length; i++) tone[i] = clamp01((tone[i] - 0.5) * contrast + 0.5 + brightness);
      }
      // Travelling brightness band.
      const phase = (t - TIME_OFFSET) * 0.85;
      const kx = TAU * 1.1 / Math.max(1, cols), ky = TAU * 0.62 / Math.max(1, rows);
      for (let y = 0; y < rows; y++) {
        const row = y * cols, py = y * ky;
        for (let x = 0; x < cols; x++) {
          const band = 0.5 + 0.5 * Math.sin(x * kx + py - phase);
          tone[row + x] *= 0.45 + 0.55 * band;
        }
      }
      drawDots();
    }

    function drawDots() {
      ctx.clearRect(0, 0, width, height);
      const maxR = 0.5 * DOT_SCALE * cell;
      const alpha = baseAlpha != null ? baseAlpha : (light ? 0.45 : 0.60);
      ctx.fillStyle = 'rgba(' + ink.r + ',' + ink.g + ',' + ink.b + ',' + alpha + ')';
      ctx.beginPath();
      for (let y = 0; y < rows; y++) {
        const cy = (y + 0.5) * cell;
        const row = y * cols;
        for (let x = 0; x < cols; x++) {
          const v = tone[row + x];
          if (v <= 0.002) continue;
          const r = Math.sqrt(v) * maxR;
          if (r < 0.12) continue;
          const cx = (x + 0.5) * cell;
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, TAU);
        }
      }
      ctx.fill();
    }

    function loop(now) {
      if (!running) return;
      if (now - lastDraw >= 1000 / FPS - 4) {
        lastDraw = now;
        render((now - start) / 1000);
      }
      raf = requestAnimationFrame(loop);
    }

    function startLoop() {
      if (running || reduced) return;
      running = true;
      lastDraw = 0;
      raf = requestAnimationFrame(loop);
    }
    function stopLoop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    resize();
    if (reduced) render(9.0); else startLoop();
    window.addEventListener('resize', () => { resize(); if (reduced) render(9.0); });

    return {
      effects: EFFECTS,
      getMode: () => mode,
      setMode(next) {
        if (EFFECTS.indexOf(next) < 0) next = 'Swell';
        if (next === mode) return;
        mode = next;
        alloc();
        if (reduced) render(9.0); else { lastDraw = 0; }
      },
      setInk(nextInk, isLight) {
        if (nextInk) ink = nextInk;
        light = !!isLight;
        if (reduced) render(9.0);
      },
      resize,
      destroy() { stopLoop(); },
    };
  }

  window.OrionAscii = { EFFECTS, create };
})();
