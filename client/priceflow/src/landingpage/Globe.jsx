import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import land from "../art/land.json";

const rad = Math.PI / 180;
const cities = [
  [72.88, 19],
  [55, 25],
  [12, 42],
  [31, 30],
  [77, 28.6],
  [88, 22.6],
  [103, 1],
  [121, 31],
  [116, 40],
  [139, 36],
  [37, 56],
  [-0.1, 51],
  [67, 25],
  [80, 13],
  [44, 33],
  [90, 52],
  [2, 36],
  [-74, 41],
  [-118, 34],
  [-99, 19],
  [-46, -23],
  [-58, -35],
  [151, -34],
  [106, 21],
];
const routes = [
  [0, 1],
  [0, 3],
  [0, 5],
  [0, 6],
  [0, 7],
  [0, 11],
  [0, 9],
  [0, 13],
  [4, 8],
  [4, 14],
  [2, 10],
  [2, 3],
  [2, 11],
  [3, 16],
  [3, 1],
  [1, 4],
  [1, 10],
  [8, 9],
  [15, 7],
  [7, 6],
  [5, 15],
  [5, 23],
  [6, 9],
  [17, 11],
  [18, 17],
  [18, 19],
  [19, 20],
  [20, 21],
  [17, 20],
  [22, 6],
  [9, 18],
];
function makeLand() {
  const mask = document.createElement("canvas");
  mask.width = 2160;
  mask.height = 1080;
  const ctx = mask.getContext("2d");
  const path = new Path2D(land);
  ctx.fill(path, "evenodd");
  const data = ctx.getImageData(0, 0, 2160, 1080).data;
  const bands = [];
  for (let y = 0; y < 1080; y += 3) {
    const lat = (90 - y / 6) * rad;
    const cos = Math.cos(lat);
    const points = [];
    for (let x = 0; x < 2160; x += 3 / Math.max(0.1, cos)) {
      const index = (y * 2160 + Math.floor(x)) * 4 + 3;
      if (data[index] < 60) continue;
      const lon = (x / 6 - 180) * rad;
      const edge =
        !data[index + 16] || !data[index - 16] || !data[index + 34560] || !data[index - 34560];
      points.push(Math.sin(lon) * cos, Math.cos(lon) * cos, edge ? 1 : 0.14 + 0.73 * Math.random());
    }
    bands.push({ sin: Math.sin(lat), points: new Float32Array(points) });
  }
  return bands;
}
let geography;
function scene(canvas, paused, memory) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  geography ??= makeLand();
  const base = document.createElement("canvas");
  const g = base.getContext("2d");
  let w,
    h,
    r,
    cx,
    cy,
    dpr,
    frame,
    old = 0,
    t = memory.time,
    lastPaint = -100,
    origin = memory.angle - Math.sin(t / 16000) * 8,
    target = memory.angle,
    angle = memory.angle,
    down = null,
    visible = true,
    paths = [],
    nodes = [];
  const tilt = -31 * rad,
    st = Math.sin(tilt),
    ct = Math.cos(tilt);
  function glow(c, x, y, size, rgba) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, "rgba(" + rgba + ")");
    gradient.addColorStop(1, "rgba(180,255,47,0)");
    c.fillStyle = gradient;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  function paint() {
    g.clearRect(0, 0, w, h);
    const lon = angle * rad,
      sn = Math.sin(lon),
      cs = Math.cos(lon);
    const top = cy - r;
    const project = ([x, y]) => {
      const lat = y * rad,
        l = x * rad - lon,
        z = Math.cos(lat) * Math.cos(l);
      return [
        cx + r * Math.cos(lat) * Math.sin(l),
        cy - r * (Math.sin(lat) * ct - st * z),
        Math.sin(lat) * st + ct * z,
      ];
    };
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    const shell = g.createRadialGradient(cx, cy, r * 0.54, cx, cy, r);
    ["#06070d", "#090c12", "#161e17", "#3e5021", "#94ad48", "#f2ffbb"].forEach((color, i) =>
      shell.addColorStop([0, 0.56, 0.85, 0.966, 0.994, 1][i], color),
    );
    g.fillStyle = shell;
    g.shadowColor = "#baff38";
    g.shadowBlur = 24 * dpr;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "#efffbb";
    g.lineWidth = 1;
    g.stroke();
    g.clip();
    g.lineWidth = 0.5;
    g.strokeStyle = "#cbff7230";
    for (let i = -90; i <= 180; i += 10) {
      g.beginPath();
      for (let j = -90; j < 91; j += 2) {
        const [x, y, z] = project([i, j]);
        if (z <= 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let lat = -60; lat <= 80; lat += 10) {
      g.beginPath();
      for (let j = -180; j < 181; j += 2) {
        const [x, y, z] = project([j, lat]);
        if (z <= 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = "#dcff92";
    for (const { sin, points } of geography) {
      for (let i = 0; i < points.length; i += 3) {
        const z = points[i] * sn + points[i + 1] * cs;
        if (sin * st + z * ct <= 0) continue;
        const y = cy - r * (sin * ct - z * st);
        if (y > h) continue;
        const x = cx + r * (points[i] * cs - points[i + 1] * sn);
        if (x < 0 || x > w) continue;
        g.globalAlpha = points[i + 2] * 0.85;
        const size = Math.max(1, r * 0.0019);
        g.fillRect(x, y, size, size * 0.88);
      }
    }
    g.restore();
    nodes = cities.map(project);
    paths = [];
    for (const [a, b] of routes) {
      const [x, y, z] = nodes[a],
        [u, v, q] = nodes[b];
      if (z < 0 || q < 0 || Math.min(y, v) > h) continue;
      const height = Math.min(r * 0.44, Math.hypot(x - u, y - v) * 0.52);
      const midX = (x + u) / 2,
        midY = Math.max(2 * top - Math.min(y, v) - h * 0.27, Math.min(y, v) - height);
      paths.push([x, y, midX, midY, u, v]);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(midX, midY, u, v);
      g.lineWidth = 0.85;
      g.strokeStyle = a === 0 ? "#e5ff8fc4" : "#dbff8b85";
      g.stroke();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    g.translate(cx, top);
    g.scale(1, 0.08);
    glow(g, 0, 0, r * 0.58, "162,194,42,.64");
    glow(g, 0, 0, r * 0.17, "250,255,164,.95");
    g.restore();
  }
  function draw(now) {
    frame = null;
    if (!visible) return;
    const dt = Math.min(45, now - old);
    if (dt < 31 && !paused) {
      frame = requestAnimationFrame(draw);
      return;
    }
    old = now;
    if (!paused) t += dt;
    if (!down && !paused) target = origin + Math.sin(t / 16000) * 8;
    if (Math.abs(target - angle) > 0.018 || lastPaint < 0) {
      angle += paused ? target - angle : (target - angle) * 0.17;
      if (now - lastPaint > 62 || paused || lastPaint < 0) {
        paint();
        lastPaint = now;
      }
    }
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base, 0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    paths.forEach(([x, y, m, n, u, v], i) => {
      const p = (i * 0.734 + t / (2400 + (i % 6) * 530)) % 1,
        inv = 1 - p;
      const px = inv * inv * x + 2 * inv * p * m + p * p * u,
        py = inv * inv * y + 2 * inv * p * n + p * p * v;
      glow(ctx, px, py, 6, "163,201,53,.75");
      ctx.fillStyle = "#faffc1";
      ctx.beginPath();
      ctx.arc(px, py, 1.3, 0, 7);
      ctx.fill();
    });
    nodes.forEach(([x, y, z], i) => {
      if (z < 0 || y > h) return;
      const pulse = (Math.sin(t / 640 + i) + 1) / 2;
      const a = i === 0 ? 1.45 : 1;
      glow(ctx, x, y, (15 + 8 * pulse) * a, "189,235,43,.47");
      glow(ctx, x, y, 7 * a, "230,255,103,1");
      ctx.strokeStyle = "#deff8c70";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(x, y, (4 + pulse * 5) * a, 0, 7);
      ctx.stroke();
      ctx.fillStyle = "#ffffe0";
      ctx.beginPath();
      ctx.arc(x, y, 2.2 * a, 0, 7);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
    if (!paused) frame = requestAnimationFrame(draw);
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(devicePixelRatio, 1.6);
    base.width = canvas.width = w * dpr;
    base.height = canvas.height = h * dpr;
    for (const c of [ctx, g]) c.setTransform(dpr, 0, 0, dpr, 0, 0);
    r = Math.min(w * 0.69, h * 1.61);
    cx = w * 0.5;
    cy = r + h * 0.27;
    lastPaint = -100;
    wake();
  });
  resize.observe(canvas);
  const observer = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
  });
  observer.observe(canvas);
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    down = [e.clientX, angle];
  };
  canvas.onpointermove = (e) => {
    if (down) {
      target = down[1] - ((e.clientX - down[0]) * 80) / r;
      wake();
    }
  };
  canvas.onlostpointercapture = () => {
    down = null;
    origin = target - Math.sin(t / 16000) * 8;
  };
  canvas.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home"].includes(e.key)) return;
    e.preventDefault();
    target = e.key === "Home" ? 67 : target + (e.key === "ArrowLeft" ? -12 : 12);
    origin = target - Math.sin(t / 16000) * 8;
    wake();
  };
  return () => {
    memory.angle = angle;
    memory.time = t;
    cancelAnimationFrame(frame);
    resize.disconnect();
    observer.disconnect();
    canvas.onkeydown = canvas.onpointermove = canvas.onpointerdown = canvas.onlostpointercapture = null;
  };
}
export default function Globe({ paused }) {
  const ref = useRef(),
    orientation = useRef({ time: 0, angle: 67 });
  useEffect(() => scene(ref.current, paused, orientation.current), [paused]);
  return (
    <canvas
      className="earth"
      tabIndex={0}
      ref={ref}
      aria-label="Rotate globe by dragging or using arrow keys. Home resets."
    />
  );
}
Globe.propTypes = { paused: PropTypes.bool };
