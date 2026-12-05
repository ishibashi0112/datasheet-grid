// テーマビルダー(ブランドカラー起点。2026-12-05)の色の計算。プレビューと同じ中身。
// 色の計算(テーマビルダーのブランドカラー起点の案)。
//   - 入出力は hex 6 桁(#rrggbb)。明るさの段は OKLCH で決める(HSL だと黄と青で同じ「明るさ」が見た目に揃わないため)。
//   - mix は CSS の color-mix(in srgb, …) と同じ(ガンマのかかった sRGB の線形補間)。
//   - コントラストは WCAG 2 の比。

export type Rgb = [number, number, number];
export type Oklch = { l: number; c: number; h: number };

const HEX_RE = /^#[0-9a-f]{6}$/i;
export const isHex = (value: string): boolean => HEX_RE.test(value);

export const hexToRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
export const rgbToHex = (rgb: Rgb): string =>
  `#${rgb.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export const hexToOklch = (hex: string): Oklch => {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(A, B);
  const h = c < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
};

const oklchToLinear = ({ l: L, c, h }: Oklch): Rgb => {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

const inGamut = (rgb: Rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

// 色域の外なら色相と明るさを保ったまま彩度を下げて収める。
export const oklchToHex = (color: Oklch): string => {
  const l = Math.max(0, Math.min(1, color.l));
  let lin = oklchToLinear({ ...color, l });
  if (!inGamut(lin)) {
    let lo = 0;
    let hi = color.c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinear({ l, c: mid, h: color.h }))) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    lin = oklchToLinear({ l, c: lo, h: color.h });
  }
  return rgbToHex(lin.map((v) => toGamma(Math.max(0, Math.min(1, v)))) as Rgb);
};

export const mix = (a: string, b: string, t: number): string => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
};

export const alpha = (hex: string, a: number): string => {
  const [r, g, b] = hexToRgb(hex).map((v) => Math.round(v * 255));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

export const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string): number => {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

// 背景 bg に対して min 以上のコントラストになるまで、色相と彩度を保って明るさだけを動かす(元の色にいちばん近い明るさ)。
//   背景が明るければ暗く、暗ければ明るくする。届かないときは白か黒に寄せきった色を返す。
export const ensureContrast = (color: string, bg: string, min: number): string => {
  if (contrast(color, bg) >= min) {
    return color;
  }
  const base = hexToOklch(color);
  const darken = luminance(bg) > 0.18;
  let lo = darken ? 0 : base.l;
  let hi = darken ? base.l : 1;
  // 二分探索: darken なら「min を満たす最大の l」、lighten なら「min を満たす最小の l」。
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    const ok = contrast(oklchToHex({ ...base, l: mid }), bg) >= min;
    if (darken) {
      if (ok) lo = mid;
      else hi = mid;
    } else if (ok) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const result = oklchToHex({ ...base, l: darken ? lo : hi });
  return contrast(result, bg) >= min ? result : darken ? '#000000' : '#ffffff';
};

// 色相の差(0〜180)。
export const hueDistance = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};