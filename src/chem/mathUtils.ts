export function safeNum(val: number, fallback = 0): number {
  return Number.isFinite(val) ? val : fallback;
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function linspace(start: number, end: number, n: number): number[] {
  const count = Math.max(2, Math.floor(n));
  const out = new Array<number>(count);
  const step = (end - start) / (count - 1);
  for (let i = 0; i < count; i++) {
    out[i] = start + i * step;
  }
  return out;
}

export function mean(arr: readonly number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  let count = 0;
  for (const v of arr) {
    if (Number.isFinite(v)) {
      sum += v;
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

export function stdDev(arr: readonly number[], sample = true): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  let ss = 0;
  let count = 0;
  for (const v of arr) {
    if (Number.isFinite(v)) {
      const d = v - m;
      ss += d * d;
      count++;
    }
  }
  if (count < 2) return 0;
  return Math.sqrt(ss / (sample ? count - 1 : count));
}

export function lorentzian(x: number, x0: number, fwhm: number): number {
  const gamma = Math.max(1e-6, fwhm / 2);
  const dx = (x - x0) / gamma;
  return 1 / (1 + dx * dx);
}

export function gaussian(x: number, x0: number, fwhm: number): number {
  const sigma = Math.max(1e-6, fwhm / 2.354820045);
  const z = (x - x0) / sigma;
  return Math.exp(-0.5 * z * z);
}

/** Deterministic pseudo-random generator (Mulberry32) for reproducible lab noise */
export function createRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussianRandom(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export interface LinearRegressionResult {
  slope: number;
  intercept: number;
  r2: number;
  residualStd: number;
  seSlope: number;
  seIntercept: number;
  residuals: number[];
}

export function olsLinearFit(x: readonly number[], y: readonly number[]): LinearRegressionResult {
  const n = Math.min(x.length, y.length);
  if (n < 2) {
    return {
      slope: 0,
      intercept: n === 1 ? safeNum(y[0]) : 0,
      r2: 0,
      residualStd: 0,
      seSlope: 0,
      seIntercept: 0,
      residuals: y.map(() => 0),
    };
  }
  const mx = mean(x.slice(0, n));
  const my = mean(y.slice(0, n));
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const slope = sxx > 1e-18 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const residuals: number[] = [];
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const res = y[i] - (slope * x[i] + intercept);
    residuals.push(res);
    sse += res * res;
  }
  const r2 = syy > 1e-18 ? clamp(1 - sse / syy, 0, 1) : 1;
  const dof = Math.max(1, n - 2);
  const residualStd = n > 2 ? Math.sqrt(sse / dof) : 0;
  const seSlope = sxx > 1e-18 ? residualStd / Math.sqrt(sxx) : 0;
  const seIntercept =
    sxx > 1e-18 ? residualStd * Math.sqrt(1 / n + (mx * mx) / sxx) : 0;

  return { slope, intercept, r2, residualStd, seSlope, seIntercept, residuals };
}

export function pearsonCorrelation(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let num = 0;
  let da2 = 0;
  let db2 = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma;
    const db = b[i] - mb;
    num += da * db;
    da2 += da * da;
    db2 += db * db;
  }
  const denom = Math.sqrt(da2 * db2);
  return denom > 1e-18 ? clamp(num / denom, -1, 1) : 0;
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na * nb);
  return denom > 1e-18 ? clamp(dot / denom, -1, 1) : 0;
}

/** Cyclic Jacobi symmetric eigenvalue/eigenvector solver (sorted ascending by eigenvalue) */
export function cyclicJacobiEigen(
  matrix: readonly (readonly number[])[],
  maxSweeps = 60,
  tol = 1e-11
): { eigenvalues: number[]; eigenvectors: number[][] } {
  const n = matrix.length;
  if (n === 0) return { eigenvalues: [], eigenvectors: [] };

  const A = matrix.map((row) => row.map((v) => safeNum(v)));
  const V: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let offDiag = 0;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        offDiag += A[p][q] * A[p][q];
      }
    }
    if (Math.sqrt(2 * offDiag) < tol) break;

    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) < 1e-15) continue;
        const tau = (A[q][q] - A[p][p]) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        const app = A[p][p];
        const aqq = A[q][q];
        A[p][p] = app - t * apq;
        A[q][q] = aqq + t * apq;
        A[p][q] = 0;
        A[q][p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = A[r][p];
          const arq = A[r][q];
          A[r][p] = c * arp - s * arq;
          A[p][r] = A[r][p];
          A[r][q] = s * arp + c * arq;
          A[q][r] = A[r][q];
        }

        for (let r = 0; r < n; r++) {
          const vrp = V[r][p];
          const vrq = V[r][q];
          V[r][p] = c * vrp - s * vrq;
          V[r][q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => A[i][i] - A[j][j]);
  const eigenvalues = order.map((idx) => A[idx][idx]);
  const eigenvectors = Array.from({ length: n }, (_, r) =>
    order.map((idx) => V[r][idx])
  );
  return { eigenvalues, eigenvectors };
}

/** Savitzky-Golay smoothing (window = 5, 7, or 9) */
export function savitzkyGolaySmooth(y: readonly number[], windowSize: 5 | 7 | 9 = 7): number[] {
  const n = y.length;
  if (n < windowSize) return [...y];
  const coeffsMap: Record<5 | 7 | 9, { weights: number[]; norm: number }> = {
    5: { weights: [-3, 12, 17, 12, -3], norm: 35 },
    7: { weights: [-2, 3, 6, 7, 6, 3, -2], norm: 21 },
    9: { weights: [-21, 14, 39, 54, 59, 54, 39, 14, -21], norm: 231 },
  };
  const { weights, norm } = coeffsMap[windowSize];
  const half = Math.floor(windowSize / 2);
  const out = [...y];
  for (let i = half; i < n - half; i++) {
    let acc = 0;
    for (let k = -half; k <= half; k++) {
      acc += weights[k + half] * y[i + k];
    }
    out[i] = acc / norm;
  }
  return out;
}

/** Savitzky-Golay 1st or 2nd derivative (7-point cubic/quartic) */
export function savitzkyGolayDerivative(
  x: readonly number[],
  y: readonly number[],
  order: 1 | 2
): number[] {
  const n = Math.min(x.length, y.length);
  if (n < 7) return new Array(n).fill(0);
  const dx = Math.abs((x[n - 1] - x[0]) / Math.max(1, n - 1)) || 1;
  const out = new Array<number>(n).fill(0);
  const w1 = [-3, -2, -1, 0, 1, 2, 3];
  const n1 = 28 * dx;
  const w2 = [5, 0, -3, -4, -3, 0, 5];
  const n2 = 42 * dx * dx;
  for (let i = 3; i < n - 3; i++) {
    let acc = 0;
    const w = order === 1 ? w1 : w2;
    for (let k = -3; k <= 3; k++) {
      acc += w[k + 3] * y[i + k];
    }
    out[i] = acc / (order === 1 ? n1 : n2);
  }
  return out;
}

/** Rolling-minimum rubberband-like baseline estimate */
export function estimateBaseline(y: readonly number[], windowHalf = 25): number[] {
  const n = y.length;
  if (n === 0) return [];
  const rawMin = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let m = Infinity;
    const start = Math.max(0, i - windowHalf);
    const end = Math.min(n - 1, i + windowHalf);
    for (let j = start; j <= end; j++) {
      if (y[j] < m) m = y[j];
    }
    rawMin[i] = m;
  }
  // Smooth the envelope twice
  let smoothed = rawMin;
  for (let pass = 0; pass < 3; pass++) {
    const next = new Array<number>(n);
    const sHalf = Math.max(4, Math.floor(windowHalf / 2));
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let cnt = 0;
      const start = Math.max(0, i - sHalf);
      const end = Math.min(n - 1, i + sHalf);
      for (let j = start; j <= end; j++) {
        sum += smoothed[j];
        cnt++;
      }
      next[i] = Math.min(y[i], sum / Math.max(1, cnt));
    }
    smoothed = next;
  }
  return smoothed;
}

export interface DetectedPeak {
  index: number;
  x: number;
  y: number;
  prominence: number;
  fwhm: number;
}

export function findPeaks(
  x: readonly number[],
  y: readonly number[],
  options: { minProminence?: number; minDistancePts?: number; maxPeaks?: number } = {}
): DetectedPeak[] {
  const n = Math.min(x.length, y.length);
  if (n < 3) return [];
  const minVal = Math.min(...y.slice(0, n));
  const maxVal = Math.max(...y.slice(0, n));
  const span = Math.max(1e-9, maxVal - minVal);
  const minProm = options.minProminence ?? 0.06 * span;
  const minDist = options.minDistancePts ?? 4;
  const maxPeaks = options.maxPeaks ?? 30;

  const candidates: DetectedPeak[] = [];
  for (let i = 1; i < n - 1; i++) {
    if (y[i] > y[i - 1] && y[i] >= y[i + 1]) {
      // Compute prominence against nearest higher peak or endpoints
      let leftMin = y[i];
      for (let l = i - 1; l >= 0; l--) {
        if (y[l] < leftMin) leftMin = y[l];
        if (y[l] > y[i]) break;
      }
      let rightMin = y[i];
      for (let r = i + 1; r < n; r++) {
        if (y[r] < rightMin) rightMin = y[r];
        if (y[r] > y[i]) break;
      }
      const prom = y[i] - Math.max(leftMin, rightMin);
      if (prom >= minProm) {
        // Half-height width
        const halfLevel = y[i] - prom * 0.5;
        let xLeft = x[i];
        for (let l = i; l > 0; l--) {
          if (y[l - 1] <= halfLevel) {
            const frac = (halfLevel - y[l - 1]) / Math.max(1e-12, y[l] - y[l - 1]);
            xLeft = x[l - 1] + frac * (x[l] - x[l - 1]);
            break;
          }
        }
        let xRight = x[i];
        for (let r = i; r < n - 1; r++) {
          if (y[r + 1] <= halfLevel) {
            const frac = (halfLevel - y[r + 1]) / Math.max(1e-12, y[r] - y[r + 1]);
            xRight = x[r + 1] + frac * (x[r] - x[r + 1]);
            break;
          }
        }
        candidates.push({
          index: i,
          x: x[i],
          y: y[i],
          prominence: prom,
          fwhm: Math.abs(xRight - xLeft),
        });
      }
    }
  }

  // Sort by prominence descending, enforce minDist
  candidates.sort((a, b) => b.prominence - a.prominence);
  const kept: DetectedPeak[] = [];
  for (const cand of candidates) {
    if (kept.every((k) => Math.abs(k.index - cand.index) >= minDist)) {
      kept.push(cand);
      if (kept.length >= maxPeaks) break;
    }
  }
  return kept.sort((a, b) => a.index - b.index);
}

/** Resample y(x) onto targetX via linear interpolation */
export function interpolateSeries(
  srcX: readonly number[],
  srcY: readonly number[],
  targetX: readonly number[]
): number[] {
  const n = Math.min(srcX.length, srcY.length);
  if (n === 0) return targetX.map(() => 0);
  // Ensure ascending order for binary/linear scan
  const pairs = Array.from({ length: n }, (_, i) => ({ x: srcX[i], y: srcY[i] })).sort(
    (a, b) => a.x - b.x
  );
  return targetX.map((tx) => {
    if (tx <= pairs[0].x) return pairs[0].y;
    if (tx >= pairs[n - 1].x) return pairs[n - 1].y;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pairs[mid].x <= tx) lo = mid;
      else hi = mid;
    }
    const span = pairs[hi].x - pairs[lo].x;
    if (span <= 1e-15) return pairs[lo].y;
    const t = (tx - pairs[lo].x) / span;
    return pairs[lo].y + t * (pairs[hi].y - pairs[lo].y);
  });
}
