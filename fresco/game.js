const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const statusText = document.getElementById("status");
const progressText = document.getElementById("progress");
const timeText = document.getElementById("time");
const successPanel = document.getElementById("success");
const failurePanel = document.getElementById("failure");

let started = false;
let finished = false;
let drawing = false;
let mouse = { x: 0, y: 0 };
let scene = {};
let currentShape = 0;
let score = 100;
let strokes = [];
let remaining = 60;
let timer = null;

const shapeNames = ["Square", "Triangle", "Circle"];

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scene = { width: rect.width, height: rect.height };
  if (!mouse.x) mouse = { x: rect.width * 0.18, y: rect.height * 0.52 };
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
  for (let i = 0; i < 11; i++) line(cx - width / 2 + i * width / 10, top + height * 0.25, cx, top + height, "#7c684f", 1);
  ctx.restore();
  line(cx - width / 2, top + height, cx + width / 2, top + height, "#4f4033", 4);
}

function drawScaffold(w, h) {
  rect(0, 0, w, h, "#c6b998");
  dome(w * 0.68, h * 0.04, w * 0.58, h * 0.42);
  rect(w * 0.49, h * 0.38, w * 0.5, h * 0.62, "#b09a78");
  rect(w * 0.47, h * 0.38, 10, h * 0.62, "#75624b");
  rect(w * 0.99 - 10, h * 0.38, 10, h * 0.62, "#75624b");
  for (let i = 0; i < 5; i++) line(w * (0.51 + i * 0.115), h * 0.36, w * (0.51 + i * 0.115), h * 0.99, "#554a3d", 5);
  for (let i = 0; i < 5; i++) line(w * 0.49, h * (0.46 + i * 0.13), w * 0.99, h * (0.46 + i * 0.13), "#554a3d", 4);
  for (let i = 0; i < 4; i++) line(w * (0.51 + i * 0.115), h * 0.36, w * (0.625 + i * 0.115), h * 0.99, "#3d342b", 3);
}

function anchors(w, h) {
  return { blueprint: { x: w * 0.18, y: h * 0.51 }, wall: { x: w * 0.74, y: h * 0.64 } };
}

function square(w, h) {
  const a = anchors(w, h).blueprint;
  const s = Math.min(w * 0.065, h * 0.09);
  return [{ x: a.x - s, y: a.y - s }, { x: a.x + s, y: a.y - s }, { x: a.x + s, y: a.y + s }, { x: a.x - s, y: a.y + s }];
}

function triangle(w, h) {
  const a = anchors(w, h).blueprint;
  const s = Math.min(w * 0.07, h * 0.10);
  return [{ x: a.x, y: a.y - s }, { x: a.x + s, y: a.y + s }, { x: a.x - s, y: a.y + s }];
}

function circle(w, h) {
  const a = anchors(w, h).blueprint;
  const r = Math.min(w * 0.065, h * 0.09);
  return { x: a.x, y: a.y, rx: r, ry: r };
}

function scaledPoint(point, w, h) {
  const a = anchors(w, h);
  return { x: a.wall.x + (point.x - a.blueprint.x) * 2, y: a.wall.y + (point.y - a.blueprint.y) * 2 };
}

function targetPoints(w, h, index) {
  if (index === 0) return square(w, h).map(p => scaledPoint(p, w, h));
  if (index === 1) return triangle(w, h).map(p => scaledPoint(p, w, h));
  const c = circle(w, h), a = anchors(w, h);
  return { x: a.wall.x, y: a.wall.y, rx: c.rx * 2, ry: c.ry * 2 };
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

  [0, 1, 2].forEach(i => {
    ctx.save();
    ctx.beginPath();
    if (i === 2) {
      const c = circle(w, h);
      ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    } else {
      const points = i === 0 ? square(w, h) : triangle(w, h);
      points.forEach((p, index) => index ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
    }
    ctx.strokeStyle = i === currentShape ? "#c53d32" : "#66584a";
    ctx.lineWidth = i === currentShape ? 4 : 2;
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
  ctx.fillText("2:1 TARGET WALL", x + 18, y + 28);

  ctx.strokeStyle = "#9a7f53";
  ctx.globalAlpha = 0.28;
  for (let i = 1; i < 8; i++) line(x + ww * i / 8, y, x + ww * i / 8, y + hh, "#9a7f53", 1);
  for (let i = 1; i < 6; i++) line(x, y + hh * i / 6, x + ww, y + hh * i / 6, "#9a7f53", 1);
  ctx.globalAlpha = 1;

  for (let i = 0; i <= currentShape; i++) {
    const target = targetPoints(w, h, i);
    ctx.save();
    ctx.beginPath();
    if (i === 2) ctx.ellipse(target.x, target.y, target.rx, target.ry, 0, 0, Math.PI * 2);
    else {
      target.forEach((p, index) => index ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
    }
    ctx.strokeStyle = i === currentShape ? "#d0a934" : "#3f6f55";
    ctx.lineWidth = i === currentShape ? 5 : 3;
    ctx.setLineDash(i === currentShape ? [10, 7] : []);
    ctx.stroke();
    ctx.restore();
  }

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
  const tip = scaledPoint(mouse, w, h);
  line(pivot.x, pivot.y, mouse.x, mouse.y, "#3b3027", 7);
  line(pivot.x + 18, pivot.y - 8, tip.x - 12, tip.y - 12, "#a56f32", 5);
  ctx.fillStyle = "#3b3027";
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2e2924";
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff7dc";
  ctx.font = "bold 14px Georgia";
  ctx.fillText("2:1", w * 0.42, h * 0.20);
}

function draw() {
  if (!scene.width) return;
  const w = scene.width, h = scene.height;
  ctx.clearRect(0, 0, w, h);
  drawScaffold(w, h);
  drawBlueprint(w, h);
  drawWall(w, h);
  drawPantograph(w, h);
  if (started && !finished) requestAnimationFrame(draw);
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function targetSamples(index) {
  const w = scene.width, h = scene.height;
  const target = targetPoints(w, h, index);
  const samples = [];
  if (index === 2) {
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2;
      samples.push({ x: target.x + Math.cos(a) * target.rx, y: target.y + Math.sin(a) * target.ry });
    }
  } else {
    for (let i = 0; i < target.length; i++) {
      const a = target[i], b = target[(i + 1) % target.length];
      for (let j = 0; j <= 20; j++) samples.push({ x: a.x + (b.x - a.x) * j / 20, y: a.y + (b.y - a.y) * j / 20 });
    }
  }
  return samples;
}

function evaluateShape() {
  const samples = targetSamples(currentShape);
  const points = strokes.flat();
  if (!points.length) return;
  const visited = new Set();
  let accurate = 0;
  points.forEach(p => {
    let nearest = Infinity, nearestIndex = -1;
    samples.forEach((s, i) => {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < nearest) { nearest = d; nearestIndex = i; }
    });
    if (nearest < 22) { accurate++; visited.add(nearestIndex); }
  });
  const coverage = visited.size / samples.length;
  const accuracy = accurate / points.length;
  if (coverage >= 0.68 && accuracy >= 0.58) {
    score = Math.max(0, Math.min(100, Math.round(coverage * 55 + accuracy * 45)));
    strokes = [];
    if (currentShape === 2) {
      finishChallenge(true);
    } else {
      currentShape++;
      statusText.textContent = `Trace ${shapeNames[currentShape]}`;
      progressText.textContent = `${currentShape} / 3 shapes · Score ${score}`;
    }
  } else {
    statusText.textContent = "Accuracy low — retrace";
    score = Math.max(0, score - 5);
    progressText.textContent = `${currentShape} / 3 shapes · Score ${score}`;
  }
}

function finishChallenge(won) {
  finished = true;
  drawing = false;
  clearInterval(timer);
  if (won) {
    statusText.textContent = "Complete";
    progressText.textContent = `3 / 3 shapes · Score ${score}`;
    successPanel.hidden = false;
  } else {
    statusText.textContent = "Time up";
    failurePanel.hidden = false;
  }
  startButton.textContent = "Challenge Ended";
  startButton.disabled = true;
  restartButton.hidden = false;
}

function loseOnTimeout() {
  if (remaining <= 0) finishChallenge(false);
}

canvas.addEventListener("mousemove", event => {
  mouse = pointerPosition(event);
  if (!started || finished) return;
  if (drawing) strokes[strokes.length - 1].push(scaledPoint(mouse, scene.width, scene.height));
});

canvas.addEventListener("mousedown", event => {
  if (!started || finished) return;
  mouse = pointerPosition(event);
  const panel = { x: scene.width * 0.035, y: scene.height * 0.27, w: scene.width * 0.30, h: scene.height * 0.49 };
  if (mouse.x < panel.x || mouse.x > panel.x + panel.w || mouse.y < panel.y || mouse.y > panel.y + panel.h) return;
  drawing = true;
  strokes.push([scaledPoint(mouse, scene.width, scene.height)]);
});

window.addEventListener("mouseup", () => {
  if (!drawing) return;
  drawing = false;
  evaluateShape();
});

function resetChallenge() {
  started = true;
  finished = false;
  drawing = false;
  currentShape = 0;
  score = 100;
  strokes = [];
  remaining = 60;
  successPanel.hidden = true;
  failurePanel.hidden = true;
  statusText.textContent = "Trace Square";
  progressText.textContent = "0 / 3 shapes · Score 100";
  timeText.textContent = "Time 60s";
  startButton.textContent = "Challenge Started";
  startButton.disabled = true;
  restartButton.hidden = true;
  clearInterval(timer);
  timer = setInterval(() => {
    if (!started || finished) return;
    remaining--;
    timeText.textContent = `Time ${remaining}s`;
    if (remaining <= 0) loseOnTimeout();
  }, 1000);
  draw();
}

startButton.addEventListener("click", resetChallenge);
restartButton.addEventListener("click", () => {
  startButton.disabled = false;
  resetChallenge();
});

window.addEventListener("resize", resize);
resize();
