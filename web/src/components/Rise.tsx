import { useId } from "react";

const curves = {
  buffro: {
    d: "M2 46 C 34 45, 58 40, 86 33 C 118 25, 148 20, 178 14 C 206 9, 222 8, 236 7",
    x: 236,
    y: 7,
  },
  stitch: {
    d: "M2 42 C 40 43, 70 40, 98 36 C 132 31, 160 24, 190 16 C 214 10, 226 9, 236 8",
    x: 236,
    y: 8,
  },
  somnr: {
    d: "M2 48 C 28 47, 46 41, 70 39 C 102 36, 124 28, 156 22 C 188 16, 214 11, 236 8",
    x: 236,
    y: 8,
  },
  spendback: {
    d: "M2 44 C 26 46, 40 38, 64 36 C 96 33, 112 40, 138 30 C 168 18, 200 12, 236 6",
    x: 236,
    y: 6,
  },
  verbi: {
    d: "M2 47 C 48 46, 72 38, 104 34 C 140 29, 168 22, 198 14 C 220 8, 228 7, 236 6",
    x: 236,
    y: 6,
  },
  madfluent: {
    d: "M2 40 C 36 41, 64 39, 96 34 C 132 28, 158 24, 186 16 C 210 9, 224 6, 236 5",
    x: 236,
    y: 5,
  },
  fresher: {
    d: "M2 50 C 40 48, 70 42, 110 36 C 150 30, 186 18, 214 12 C 226 9, 232 8, 236 7",
    x: 236,
    y: 7,
  },
} as const;

export type RiseName = keyof typeof curves;

export function curveFor(name: string): RiseName | null {
  return name in curves ? (name as RiseName) : null;
}

/** An unlabeled climbing line. A picture, not a measured series. */
export function Rise({ name }: { name: RiseName }) {
  const id = useId().replace(/:/g, "");
  const curve = curves[name];

  return (
    <svg className="rise" viewBox="-2 -4 244 64" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8fd39a" stopOpacity="0.32" />
          <stop offset="72%" stopColor="#8fd39a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="rise-fill" d={`${curve.d} L 240 56 L 0 56 Z`} fill={`url(#${id})`} />
      <path className="rise-line" d={curve.d} pathLength={100} />
      <circle className="rise-glow" cx={curve.x} cy={curve.y} r="7" />
      <circle className="rise-dot" cx={curve.x} cy={curve.y} r="3.1" />
    </svg>
  );
}

export function SignalMark() {
  return (
    <svg className="mark-up" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M1.5 11.5 5.2 7.6l2.9 2.5 6.1-6.7" />
      <path d="M9.4 3.2h4.9v4.8" />
    </svg>
  );
}

export function Chevron() {
  return (
    <svg className="chev-up" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.2 7.6 6 3.4l3.8 4.2" />
    </svg>
  );
}
