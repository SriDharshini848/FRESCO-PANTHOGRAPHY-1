const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const progressText = document.getElementById("progress");
const successPanel = document.getElementById("success");

let started = false;
let completed = false;
let nextPoint = 0;
let mouse = { x: 0, y: 0 };
let scale = 1;
let scene = {};

const wallPoints = [
  { x: 0.61, y: 0.48 },
  { x: 0.76, y: 0.62 },
  { x: 0.69, y: 0.76 }
];
const blueprintPoints = [
  { x: 0.17, y: 0.38 },
  { x: 0.29, y: 0.49 },
  { x: 0.23, y: 0.62 }
];
const transferred = [];

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scene = { width: rect.width, height: rect.height };
  scale = Math.min(rect.width / 1000, rect.height / 650);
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

  ctx.fillStyle = "#b09a78";
  ctx.fillRect(w * 0.49, h * 0.38, w * 0.5, h * 0.62);
  ctx.fillStyle = "#75624b";
  ctx.fillRect(w * 0.47, h * 0.38, 10, h * 0.62);
  ctx.fillRect(w * 0.99 - 10, h * 0.38, 10, h * 0.62);

  ctx.strokeStyle = "#554a3d";
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const x = w * (0.51 + i * 0.115);
    line(x, h * 0.36, x, h * 0.99, "#554a3d", 5);
  }
  for (let i = 0; i < 5; i++) {
    const y = h * (0.46 + i * 0.13);
    line(w * 0.49, y, w * 0.99, y, "#554a3d", 4);
  }
  ctx.strokeStyle = "#3d342b";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    line(w * (0.51 + i * 0.115), h * 0.36, w * (0.625 + i * 0.115), h * 0.99, "#3d342b", 3);
  }
}

function drawBlueprint(w, h) {
  const bx = w * 0.05, by = h * 0.27, bw = w * 0.29, bh = h * 0.49;
  ctx.fillStyle = "#efe2bb";
  ctx.strokeStyle = "#5e503c";
  ctx.lineWidth = 3;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx, by, bw, bh);

  ctx.fillStyle = "#5d4d36";
  ctx.font = "bold 15px Georgia";
  ctx.fillText("MINIATURE BLUEPRINT", bx + 10, by + 23);

  const pts = blueprintPoints.map(p => ({ x: w * p.x, y: h * p.y }));
  ctx.strokeStyle = "#9a6b3e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.stroke();
  pts.forEach(p => {
    ctx.fillStyle = "#8f352d";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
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
  ctx.fillText("TARGET WALL", x + 18, y + 28);

  ctx.strokeStyle = "#9a7f53";
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) line(x + ww * i / 8, y, x + ww * i / 8, y + hh, "#9a7f53", 1);
  for (let i = 1; i < 6; i++) line(x, y + hh * i / 6, x + ww, y + hh * i / 6, "#9a7f53", 1);
  ctx.globalAlpha = 1;

  wallPoints.forEach((p, i) => {
    const px = w * p.x, py = h * p.y;
    if (transferred.includes(i)) {
      ctx.fillStyle = "#3f6f55";
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    if (started && i === nextPoint && !completed) {
      ctx.strokeStyle = "#e8c44d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py, 18 + Math.sin(Date.now() / 180) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  if (transferred.length > 1) {
    ctx.strokeStyle = "#7d4c34";
    ctx.lineWidth = 5;
    ctx.beginPath();
    transferred.forEach((index, i) => {
      const p = wallPoints[index];
      i ? ctx.lineTo(w * p.x, h * p.y) : ctx.moveTo(w * p.x, h * p.y);
    });
    ctx.stroke();
  }
}

function drawPantograph(w, h) {
  const tool = mouse;
  const pivot = { x: w * 0.44, y: h * 0.76 };
  line(pivot.x, pivot.y, tool.x, tool.y, "#3b3027", 7);
  line(pivot.x + 18, pivot.y - 8, tool.x - 12, tool.y - 12, "#a56f32", 5);

  ctx.fillStyle = "#3b3027";
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(tool.x, tool.y);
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

canvas.addEventListener("mousemove", event => {
  mouse = pointerPosition(event);
  if (!started || completed) draw();
});

canvas.addEventListener("click", event => {
  if (!started || completed) return;
  const p = pointerPosition(event);
  const target = wallPoints[nextPoint];
  const tx = scene.width * target.x, ty = scene.height * target.y;
  if (Math.hypot(p.x - tx, p.y - ty) < 28) {
    transferred.push(nextPoint);
    nextPoint++;
    progressText.textContent = `${transferred.length} / 3 points`;
    if (nextPoint === wallPoints.length) {
      completed = true;
      statusText.textContent = "Complete";
      successPanel.hidden = false;
      startButton.textContent = "Tutorial Complete";
      startButton.disabled = true;
    } else {
      statusText.textContent = `Trace point ${nextPoint + 1}`;
    }
  }
});

startButton.addEventListener("click", () => {
  started = true;
  completed = false;
  nextPoint = 0;
  transferred.length = 0;
  successPanel.hidden = true;
  statusText.textContent = "Tracing";
  progressText.textContent = "0 / 3 points";
  startButton.textContent = "Tutorial Started";
  startButton.disabled = true;
  draw();
});

window.addEventListener("resize", resize);
resize();
