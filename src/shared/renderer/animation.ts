import {
  ColorSlideAnimation,
  PanAnimation,
  RotationAnimation,
  ScalePingPongAnimation,
  StrobeAnimation,
} from "../types";

/**
 * Animation values are derived from the wall clock rather than accumulated
 * frame to frame, so the editor and the output window — which run in separate
 * webviews and never exchange per-frame state — stay in phase, and no animation
 * state ever reaches the project store.
 */

interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value.padEnd(6, "0").slice(0, 6);
  const int = Number.parseInt(full, 16);
  return { r: (int >> 16) & 0xff, g: (int >> 8) & 0xff, b: int & 0xff };
}

export function rgbToHsl(r: number, g: number, b: number): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) return { h: 0, s: 0, l };

  const s = delta / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / delta) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;

  return { h: ((h * 60) % 360 + 360) % 360, s, l };
}

export function hslToRgb({ h, s, l }: Hsl): { r: number; g: number; b: number } {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;

  const [r1, g1, b1] =
    hp < 1
      ? [c, x, 0]
      : hp < 2
        ? [x, c, 0]
        : hp < 3
          ? [0, c, x]
          : hp < 4
            ? [0, x, c]
            : hp < 5
              ? [x, 0, c]
              : [c, 0, x];

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

/** Packs a hex colour string into the 0xRRGGBB number Pixi tints expect. */
export function hexToTint(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (r << 16) | (g << 8) | b;
}

/** Rotates a colour's hue by `turns` (1 = a full revolution), keeping saturation and lightness. */
export function shiftHue(hex: string, turns: number): number {
  const base = hexToRgb(hex);
  const hsl = rgbToHsl(base.r, base.g, base.b);
  const { r, g, b } = hslToRgb({ ...hsl, h: hsl.h + turns * 360 });
  return (r << 16) | (g << 8) | b;
}

/** Sawtooth in [0,1) — the raw progress of a looping animation. */
export function sawtooth(elapsedSeconds: number, cyclesPerSecond: number): number {
  const phase = elapsedSeconds * cyclesPerSecond;
  return phase - Math.floor(phase);
}

/** Triangle in [0,1] — rises then falls, for ping-pong playback. */
export function triangle(elapsedSeconds: number, cyclesPerSecond: number): number {
  const phase = sawtooth(elapsedSeconds, cyclesPerSecond / 2);
  return phase < 0.5 ? phase * 2 : 2 - phase * 2;
}

/** Strobe is on for the first half of each cycle. */
export function isStrobeOn(elapsedSeconds: number, strobe: StrobeAnimation): boolean {
  if (!strobe.enabled || strobe.frequency <= 0) return true;
  return sawtooth(elapsedSeconds, strobe.frequency) < 0.5;
}

export function colorSlideTurns(elapsedSeconds: number, slide: ColorSlideAnimation): number {
  if (!slide.enabled) return 0;
  return slide.pingPong ? triangle(elapsedSeconds, slide.speed) : sawtooth(elapsedSeconds, slide.speed);
}

/** Normalised scroll offset in [0,1); the media wraps on itself. */
export function panOffset(elapsedSeconds: number, pan: PanAnimation): number {
  if (!pan.enabled) return 0;
  const offset = sawtooth(elapsedSeconds, Math.abs(pan.speed));
  return pan.speed < 0 ? 1 - offset : offset;
}

export function affects(target: { target: "media" | "stroke" | "both" }, part: "media" | "stroke"): boolean {
  return target.target === "both" || target.target === part;
}

/**
 * Radians to add on top of the shape's own (static) rotation for a continuous
 * spin. `sawtooth` already handles a negative speed correctly (JS `Math.floor`
 * is well-defined for negative inputs), so no separate sign-flip is needed
 * here the way {@link panOffset} needs one.
 */
export function rotationSpin(elapsedSeconds: number, rotation: RotationAnimation): number {
  if (!rotation.enabled || rotation.speed === 0) return 0;
  return sawtooth(elapsedSeconds, rotation.speed) * 2 * Math.PI;
}

/** Oscillates between the animation's two absolute scale values, looping forever. */
export function pingPongScale(elapsedSeconds: number, scale: ScalePingPongAnimation): number {
  if (!scale.enabled) return scale.startScale;
  const t = triangle(elapsedSeconds, scale.speed);
  return scale.startScale + (scale.endScale - scale.startScale) * t;
}
