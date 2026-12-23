const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const progressText = document.getElementById("progress");
const successPanel = document.getElementById("success");

let started = false;
let completed = false;
let drawing = false;
let mouse = { x: 0, y: 0 };
let scene = {};
let currentShape = 0;
let score = 100;
let strokes = [];

const shapes = [
  {
    name: "Square",
    blueprint: [{ x: 0.09, y: 0.43 }, { x: 0.23, y: 0.43 }, { x: 0.23, y: 0.60 }, { x: 0.09, y: 0.60 }],
    wall: [{ x: 0.57, y: 0.46 }, { x: 0.68, y: 0.46 }, { x: 0.68, y: 0.60 }, { x: 0.57, y: 0.60 }]
  },
  {
    name: "Triangle",
    blueprint: [{ x: 0.16, y: 0.38 }, { x: 0.27, y: 0.62 }, { x: 0.05, y: 0.62 }],
    wall: [{ x: 0.78, y: 0.43 }, { x: 0.91, y: 0.66 }, { x: 0.65, y: 0.66 }]
  },
  {
    name: "Circle",
    blueprint: "circle",
    wall: "circle"
  }
];

const circleBlueprint = { cx: 0.16, cy: 0.51, rx: 0.105, ry: 0.13 };
const circleWall = { cx: 0.76, cy: 0.83, rx: 0.095, ry: 0.105 };

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scene = { width: rect.width, height: rect.height };
  if (!mouse.x) mouse = { x: rect.width * 0.5, y: rect.height * 0.7 };
  draw();
}

function rect(x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function line(ax, ay, bx, by, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

function dome(cx, top, width, height) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, top + height, width / 2, Math.PI, 0);
  ctx.lineTo(cx + width / 2, top + height);
  ctx.lineTo(cx - width / 2, top + height);
  ctx.closePath();
  ctx.fillStyle = "#a99578";
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 11; i++) {
    const x = cx - width / 2 + i * width / 10;
    line(x, top + height * 0.25, cx, top + height, "#7c684f", 1);
  }
  ctx.restore();
  line(cx - width / 2, top + height, cx + width / 2, top + height, "#4f4033", 4);
}

function drawScaffold(w, h) {
  rect(0, 0, w, h, "#c6b998");
  dome(w * 0.68, h * 0.04, w * 0.58, h * 0.42);
  rect(w * 0.49, h * 0.38, w * 0.5, h * 0.62, "#b09a78");
  rect(w * 0.47, h * 0.38, 10, h * 0.62, "#75624b");
  rect(w * 0.99 - 10, h * 0.38, 10, h * 0.62, "#75624b");

  for (let i = 0; i < 5; i++) {
    line(w * (0.51 + i * 0.115), h * 0.36, w * (0.51 + i * 0.115), h * 0.99, "#554a3d", 5);
  }
  for (let i = 0; i < 5; i++) {
    line(w * 0.49, h * (0.46 + i * 0.13), w * 0.99, h * (0.46 + i * 0.13), "#554a3d", 4);
  }
  for (let i = 0; i < 4; i++) {
    line(w * (0.51 + i * 0.115), h * 0.36, w * (0.625 + i * 0.115), h * 0.99, "#3d342b", 3);
  }
}

function normalizedPoint(p, w, h) {
  return { x: p.x * w, y: p.y * h };
}

function drawBlueprint(w, h) {
  const bx = w * 0.035, by = h * 0.27, bw = w * 0.30, bh = h * 0.49;
  ctx.fillStyle = "#efe2bb";
  ctx.strokeStyle = "#5e503c";
  ctx.lineWidth = 3;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx, by, bw, bh);

  ctx.fillStyle = "#5d4d36";
  ctx.font = "bold 15px Georgia";
  ctx.fillText("MINIATURE BLUEPRINT", bx + 10, by + 23);

  ctx.strokeStyle = "#66584a";
  ctx.lineWidth = 2;
  shapes.forEach((shape, index) => {
    ctx.save();
    ctx.beginPath();
    if (shape.blueprint === "circle") {
      ctx.ellipse(circleBlueprint.cx * w, circleBlueprint.cy * h,
        circleBlueprint.rx * w, circleBlueprint.ry * h, 0, 0, Math.PI * 2);
    } else {
      shape.blueprint.forEach((p, i) => {
        const q = normalizedPoint(p, w, h);
        i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
      });
      ctx.closePath();
    }
    ctx.strokeStyle = index === currentShape ? "#c53d32" : "#66584a";
    ctx.lineWidth = index === currentShape ? 4 : 2;
    ctx.stroke();
    ctx.restore();
  });
}

function drawWall(w, h) {
  const x = w * 0.49, y = h * 0.38, ww = w * 0.5, hh = h * 0.61;
  ctx.fillStyle = "#d8c58f";
  ctx.fillRect(x, y, ww, hh);
  ctx.strokeStyle = "#a58b63";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, ww, hh);

  ctx.fillStyle = "#6e5d48";
  ctx.font = "bold 16px Georgia";
  ctx.fillText("GIANT TARGET WALL", x + 18, y + 28);

  ctx.strokeStyle = "#9a7f53";
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) line(x + ww * i / 8, y, x + ww * i / 8, y + hh, "#9a7f53", 1);
  for (let i = 1; i < 6; i++) line(x, y + hh * i / 6, x + ww, y + hh * i / 6, "#9a7f53", 1);
  ctx.globalAlpha = 1;

  shapes.forEach((shape, index) => {
    if (index > currentShape) return;
    ctx.save();
    ctx.beginPath();
    if (shape.wall === "circle") {
      ctx.ellipse(circleWall.cx * w, circleWall.cy * h, circleWall.rx * w, circleWall.ry * h,
        0, 0, Math.PI * 2);
    } else {
      shape.wall.forEach((p, i) => {
        const q = normalizedPoint(p, w, h);
        i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
      });
      ctx.closePath();
    }
    ctx.strokeStyle = index < currentShape ? "#3f6f55" : "#d0a934";
    ctx.lineWidth = index === currentShape ? 5 : 3;
    ctx.setLineDash(index === currentShape ? [10, 7] : []);
    ctx.stroke();
    ctx.restore();
  });

  ctx.strokeStyle = "#3f6f55";
  ctx.lineWidth = 4;
  strokes.forEach(stroke => {
    if (!stroke.length) return;
    ctx.beginPath();
    ctx.moveTo(stroke[0].x, stroke[0].y);
    stroke.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();
  });
}

function drawPantograph(w, h) {
  const pivot = { x: w * 0.44, y: h * 0.76 };
  line(pivot.x, pivot.y, mouse.x, mouse.y, "#3b3027", 7);
  line(pivot.x + 18, pivot.y - 8, mouse.x - 12, mouse.y - 12, "#a56f32", 5);
  ctx.fillStyle = "#3b3027";
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(mouse.x, mouse.y);
  ctx.rotate(-0.5);
  ctx.fillStyle = "#2e2924";
  ctx.fillRect(-8, -27, 16, 38);
  ctx.fillStyle = "#bfc0bd";
  ctx.fillRect(-4, 9, 8, 24);
  ctx.restore();
}

function draw() {
  if (!scene.width) return;
  const w = scene.width, h = scene.height;
  ctx.clearRect(0, 0, w, h);
  drawScaffold(w, h);
  drawBlueprint(w, h);
  drawWall(w, h);
  drawPantograph(w, h);
  if (started && !completed) requestAnimationFrame(draw);
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function targetSamples(shapeIndex) {
  const w = scene.width, h = scene.height;
  const shape = shapes[shapeIndex];
  const samples = [];
  if (shape.wall === "circle") {
    for (let i = 0; i < 64; i++) {
      const a = i / 64 * Math.PI * 2;
      samples.push({
        x: circleWall.cx * w + Math.cos(a) * circleWall.rx * w,
        y: circleWall.cy * h + Math.sin(a) * circleWall.ry * h
      });
    }
  } else {
    const points = shape.wall.map(p => normalizedPoint(p, w, h));
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      for (let j = 0; j <= 18; j++) {
        samples.push({ x: a.x + (b.x - a.x) * j / 18, y: a.y + (b.y - a.y) * j / 18 });
      }
    }
  }
  return samples;
}

function evaluateShape() {
  const samples = targetSamples(currentShape);
  const visited = new Set();
  let accurate = 0;
  strokes.forEach(stroke => stroke.forEach(p => {
    let nearest = Infinity;
    let nearestIndex = -1;
    samples.forEach((s, i) => {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < nearest) { nearest = d; nearestIndex = i; }
    });
    if (nearest < 18) { accurate++; visited.add(nearestIndex); }
  }));
  const coverage = visited.size / samples.length;
  const accuracy = accurate ? Math.max(0, 100 - (strokes.flat().filter(p =>
    Math.min(...samples.map(s => Math.hypot(p.x - s.x, p.y - s.y))) > 18).length /
    Math.max(1, strokes.flat().length) * 100) : 0;
  if (coverage >= 0.72 && accuracy >= 55) {
    score = Math.max(0, Math.min(100, Math.round(coverage * 60 + accuracy * 0.4)));
    strokes = [];
    if (currentShape === shapes.length - 1) {
      completed = true;
      statusText.textContent = "Complete";
      progressText.textContent = `3 / 3 shapes · Score ${score}`;
      successPanel.hidden = false;
      startButton.textContent = "Phase Complete";
      startButton.disabled = true;
    } else {
      currentShape++;
      statusText.textContent = `Trace ${shapes[currentShape].name}`;
      progressText.textContent = `${currentShape} / 3 shapes · Score ${score}`;
    }
  } else if (coverage > 0.15) {
    statusText.textContent = "Keep tracing closer to the guide";
  }
}

canvas.addEventListener("mousemove", event => {
  mouse = pointerPosition(event);
  if (!started || completed) return;
  if (drawing) {
    strokes[strokes.length - 1].push({ x: mouse.x, y: mouse.y });
  }
});

canvas.addEventListener("mousedown", event => {
  if (!started || completed) return;
  mouse = pointerPosition(event);
  drawing = true;
  strokes.push([{ x: mouse.x, y: mouse.y }]);
});

window.addEventListener("mouseup", () => {
  if (!drawing) return;
  drawing = false;
  evaluateShape();
});

startButton.addEventListener("click", () => {
  started = true;
  completed = false;
  drawing = false;
  currentShape = 0;
  score = 100;
  strokes = [];
  successPanel.hidden = true;
  statusText.textContent = "Trace Square";
  progressText.textContent = "0 / 3 shapes · Score 100";
  startButton.textContent = "Tracing Started";
  startButton.disabled = true;
  draw();
});

window.addEventListener("resize", resize);
resize();
