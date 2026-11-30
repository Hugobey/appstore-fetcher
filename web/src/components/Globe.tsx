import { useEffect, useRef } from "react";

type Ring = [number, number][];

const RINGS: Ring[] = [
  [
    [-168, 71], [-141, 70], [-105, 74], [-88, 82], [-68, 78], [-62, 66], [-56, 53], [-68, 44], [-70, 41],
    [-74, 35], [-81, 25], [-90, 29], [-97, 26], [-106, 22], [-110, 24], [-115, 32], [-124, 40], [-125, 49],
    [-140, 60], [-166, 66],
  ],
  [
    [-80, 10], [-68, 12], [-60, 8], [-51, 2], [-36, -5], [-35, -16], [-40, -22], [-48, -28], [-53, -34],
    [-68, -55], [-74, -52], [-76, -46], [-72, -18], [-80, -4], [-78, 6],
  ],
  [
    [-17, 21], [-16, 28], [-9, 32], [-6, 36], [0, 36], [10, 37], [25, 32], [33, 31], [43, 12], [51, 12],
    [44, -1], [42, -16], [35, -26], [28, -33], [19, -35], [18, -32], [12, -17], [9, 4], [-5, 5], [-14, 10],
  ],
  [
    [-10, 36], [-9, 43], [-5, 49], [2, 51], [8, 58], [24, 71], [44, 70], [70, 72], [100, 73], [140, 71],
    [168, 66], [178, 65], [163, 60], [142, 47], [132, 43], [141, 35], [128, 33], [122, 30], [109, 21],
    [105, 8], [98, 6], [80, 6], [73, 18], [68, 24], [57, 26], [48, 28], [44, 13], [36, 22], [32, 30],
    [28, 36], [12, 38], [-6, 36],
  ],
  [
    [113, -22], [124, -15], [132, -12], [142, -11], [146, -17], [153, -26], [150, -38], [140, -38],
    [130, -32], [116, -35], [114, -28],
  ],
  [[-8, 59], [-2, 59], [2, 53], [1, 50], [-5, 50], [-6, 54], [-8, 56]],
  [[141, 45], [145, 43], [145, 41], [141, 35], [140, 34], [131, 31], [130, 34], [136, 36], [140, 40]],
  [[172, -41], [178, -37], [178, -46], [172, -47], [166, -46], [166, -41]],
  [[43, -12], [50, -16], [48, -25], [44, -25], [43, -16]],
  [[95, 6], [105, 6], [119, -2], [122, -8], [114, -8], [106, -6], [100, -2]],
];

const ISLANDS: [number, number][] = [
  [64, -18], [65, -22], [18, -70], [19, -72], [22, -78], [15, -61], [13, -60],
  [14, 121], [10, 125], [7, 126], [1, 104], [-2, 110], [-4, 122], [-8, 115],
  [22, -158], [21, -157], [36, 14], [38, 16], [42, 9], [43, 3], [28, -16], [32, -8],
];

function inside(lon: number, lat: number, ring: Ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function landDots() {
  const dots: [number, number][] = [];
  for (let lat = -56; lat <= 78; lat += 2.6) {
    for (let lon = -178; lon <= 180; lon += 2.6) {
      if (RINGS.some((ring) => inside(lon, lat, ring))) dots.push([lat, lon]);
    }
  }
  return dots.concat(ISLANDS);
}

const DOTS = landDots();

const OCEAN: [number, number][] = [];
for (let lat = -72; lat <= 78; lat += 7) {
  for (let lon = -180; lon < 180; lon += 7) OCEAN.push([lat, lon]);
}

export function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    let rot = -115;
    let last = 0;
    let running = true;
    const still = () => reduce.matches || document.documentElement.dataset.motion !== "on";

    const project = (lat: number, lon: number, c: number, radius: number) => {
      const phi = (lat * Math.PI) / 180;
      const lambda = ((lon + rot) * Math.PI) / 180;
      const cosPhi = Math.cos(phi);
      const x = cosPhi * Math.sin(lambda);
      const y = Math.sin(phi);
      const z = cosPhi * Math.cos(lambda);
      if (z <= 0.02) return null;
      return { x: c + x * radius, y: c - y * radius, z };
    };

    const draw = () => {
      const size = canvas.clientWidth;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const px = Math.max(1, Math.floor(size * ratio));
      if (canvas.width !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.clearRect(0, 0, px, px);
      const c = px / 2;
      const radius = px * 0.4;
      const disc = ctx.createRadialGradient(c - radius * 0.28, c - radius * 0.32, radius * 0.12, c, c, radius);
      disc.addColorStop(0, "rgba(143, 211, 154, 0.14)");
      disc.addColorStop(0.62, "rgba(143, 211, 154, 0.05)");
      disc.addColorStop(1, "rgba(7, 8, 9, 0.2)");
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, Math.PI * 2);
      ctx.fillStyle = disc;
      ctx.fill();

      for (const [lat, lon] of OCEAN) {
        const dot = project(lat, lon, c, radius);
        if (!dot) continue;
        ctx.fillStyle = `rgba(155, 184, 201, ${0.18 + dot.z * 0.38})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, (0.45 + dot.z * 0.55) * ratio, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const [lat, lon] of DOTS) {
        const dot = project(lat, lon, c, radius);
        if (!dot) continue;
        const shade = 0.45 + dot.z * 0.55;
        ctx.fillStyle = lat > 72 ? `rgba(155, 184, 201, ${shade})` : `rgba(143, 211, 154, ${shade})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, (0.85 + dot.z * 1.25) * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      frame = 0;
      if (!running) return;
      if (still()) {
        draw();
        return;
      }
      if (last) rot -= Math.min(0.05, (now - last) / 1000) * 32;
      last = now;
      draw();
      if (running) frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame) return;
      frame = requestAnimationFrame(tick);
    };
    const halt = () => {
      running = false;
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const ro = new ResizeObserver(() => {
      draw();
      if (running && !still()) start();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) {
        halt();
        return;
      }
      running = true;
      if (!still()) start();
      else draw();
    });
    io.observe(canvas);
    draw();

    const onChange = () => {
      draw();
      if (running && !still()) start();
    };
    reduce.addEventListener("change", onChange);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      reduce.removeEventListener("change", onChange);
    };
  }, []);

  return <canvas ref={ref} className="globe" aria-hidden="true" />;
}
