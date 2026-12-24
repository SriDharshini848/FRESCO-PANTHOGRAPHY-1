const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const statusText = document.getElementById("status");
const progressText = document.getElementById("progress");
const timeText = document.getElementById("time");
const scoreText = document.getElementById("score");
const successPanel = document.getElementById("success");
const laneAButton = document.getElementById("laneAButton");
const laneBButton = document.getElementById("laneBButton");
const failurePanel = document.getElementById("failure");
const currentText = document.getElementById("current");

let started = false;
let finished = false;
let drawing = false;
let activeTarget = null;
let activeLane = 0;
let mouse = { x: 0, y: 0 };
let scene = {};
let remaining = 60;
let timer = null;
let score = 100;
let strokes = [[], []];
let accuracy = [0, 0];
let completed = [false, false];
let obstacleHits = [false, false];
let obstacleTime = 0;
let collisionFlash = 0;
let lastFrame = performance.now();
let collisionPenalty = 0;
let tideTime = 0;

function tideOffset(w, h) {
  return {
    x: -w * (0.032 + Math.sin(tideTime * 1.1) * 0.008),
    y: Math.cos(tideTime * 0.7) * h * 0.012
  };
}

function movingObstacles(w, h) {
  const t = obstacleTime;
  return [
    { x: w * (0.56 + Math.sin(t * 1.25) * 0.045), y: h * 0.37, w: w * 0.055, h: h * 0.045 },
    { x: w * (0.56 + Math.cos(t * 1.05) * 0.045), y: h * 0.68, w: w * 0.055, h: h * 0.045 }
  ];
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scene = { width: rect.width, height: rect.height };
  if (!mouse.x) mouse = { x: rect.width * 0.2, y: rect.height * 0.35 };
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

function targets(w, h) {
  return [
    {
      blueprint: { x: w * 0.18, y: h * 0.34, w: w * 0.27, h: h * 0.27 },
      wall: { x: w * 0.68, y: h * 0.29, w: w * 0.27, h: h * 0.25 },
      center: { x: w * 0.31, y: h * 0.475 },
      wallCenter: { x: w * 0.815, y: h * 0.415 },
      type: "square"
    },
    {
      blueprint: { x: w * 0.18, y: h * 0.66, w: w * 0.27, h: h * 0.27 },
      wall: { x: w * 0.68, y: h * 0.60, w: w * 0.27, h: h * 0.27 },
      center: { x: w * 0.31, y: h * 0.795 },
      wallCenter: { x: w * 0.815, y: h * 0.735 },
      type: "triangle"
    }
  ];
}

function drawEnvironment(w, h) {
  rect(0, 0, w, h, "#c6b998");
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "#74aeb5";
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y = h * (0.18 + row * 0.11);
    ctx.beginPath();
    for (let x = w * 0.34; x <= w * 0.99; x += 12) {
      const flowX = -tideTime * w * 0.018;
      const span = w * 0.65;
      const wrapped = ((x + flowX - w * 0.34) % span + span) % span;
      const xx = w * 0.34 + wrapped;
      const yy = y + Math.sin((x - tideTime * 70) * 0.03 + row) * 7;
      x === w * 0.34 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.46, w * 0.31, Math.PI, 0);
  ctx.lineTo(w * 0.99, h * 0.46);
  ctx.lineTo(w * 0.37, h * 0.46);
  ctx.closePath();
  ctx.fillStyle = "#a99578";
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 11; i++) line(w * (0.37 + i * 0.062), h * 0.20, w * 0.68, h * 0.46, "#7c684f", 1);
  ctx.restore();

  for (let i = 0; i < 5; i++) line(w * (0.48 + i * 0.12), h * 0.18, w * (0.48 + i * 0.12), h * 0.98, "#554a3d", 5);
  for (let i = 0; i < 6; i++) line(w * 0.46, h * (0.22 + i * 0.13), w * 0.99, h * (0.22 + i * 0.13), "#554a3d", 4);
}

function blueprintPoints(target, w, h) {
  if (target.type === "square") {
    const c = target.center, s = Math.min(w * 0.055, h * 0.075);
    return [{ x: c.x - s, y: c.y - s }, { x: c.x + s, y: c.y - s }, { x: c.x + s, y: c.y + s }, { x: c.x - s, y: c.y + s }];
  }
  const c = target.center, s = Math.min(w * 0.065, h * 0.085);
  return [{ x: c.x, y: c.y - s }, { x: c.x + s, y: c.y + s }, { x: c.x - s, y: c.y + s }];
}

function scalePoint(point, target) {
  return {
    x: target.wallCenter.x + (point.x - target.center.x) * 2,
    y: target.wallCenter.y + (point.y - target.center.y) * 2
  };
}

function drawGuides(w, h) {
  targets(w, h).forEach((target, index) => {
    ctx.save();
    ctx.strokeStyle = index === activeLane ? "#fff0a8" : "#76664f";
    ctx.lineWidth = index === activeLane ? 3 : 2;
    ctx.setLineDash([8, 8]);
    line(target.center.x, target.center.y, target.wallCenter.x, target.wallCenter.y, ctx.strokeStyle, ctx.lineWidth);
    ctx.restore();

    ctx.fillStyle = "#efe2bb";
    ctx.strokeStyle = "#5e503c";
    ctx.lineWidth = 3;
    ctx.fillRect(target.blueprint.x, target.blueprint.y, target.blueprint.w, target.blueprint.h);
    ctx.strokeRect(target.blueprint.x, target.blueprint.y, target.blueprint.w, target.blueprint.h);
    ctx.fillStyle = "#5d4d36";
    ctx.font = "bold 14px Georgia";
    ctx.fillText(`BLUEPRINT ${index === 0 ? "A" : "B"}`, target.blueprint.x + 8, target.blueprint.y + 20);

    ctx.fillStyle = "#d8c58f";
    ctx.fillRect(target.wall.x, target.wall.y, target.wall.w, target.wall.h);
    ctx.strokeStyle = "#a58b63";
    ctx.strokeRect(target.wall.x, target.wall.y, target.wall.w, target.wall.h);
    ctx.fillStyle = "#6e5d48";
    ctx.fillText(`GIANT WALL ${index === 0 ? "A" : "B"}`, target.wall.x + 10, target.wall.y + 20);

    ctx.save();
    ctx.beginPath();
    const points = blueprintPoints(target, w, h);
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.strokeStyle = completed[index] ? "#3f6f55" : "#c53d32";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    const scaled = points.map(p => scalePoint(p, target));
    scaled.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.strokeStyle = completed[index] ? "#3f6f55" : "#d0a934";
    ctx.lineWidth = 5;
    ctx.setLineDash(completed[index] ? [] : [10, 7]);
    ctx.stroke();
    ctx.restore();
  });

  const obstacles = movingObstacles(w, h);
  obstacles.forEach((obstacle, index) => {
    ctx.fillStyle = collisionFlash > 0 ? "#ef5b43" : "#6d332f";
    ctx.shadowColor = collisionFlash > 0 ? "#ffcf65" : "transparent";
    ctx.shadowBlur = collisionFlash > 0 ? 18 : 0;
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#2e2420";
    ctx.lineWidth = 2;
    ctx.strokeRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    ctx.fillStyle = "#fff1c9";
    ctx.font = "bold 11px Georgia";
    ctx.fillText(`LANE ${index === 0 ? "A" : "B"} OBSTACLE`, obstacle.x - 8, obstacle.y - 7);
  });

  strokes.forEach((targetStrokes, targetIndex) => {
    ctx.strokeStyle = "#3f6f55";
    ctx.lineWidth = 4;
    targetStrokes.forEach(stroke => {
      if (!stroke.length) return;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      stroke.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();
    });
  });
}

function drawPantographs(w, h) {
  targets(w, h).forEach((target, index) => {
    const pivot = { x: w * (index ? 0.12 : 0.10), y: h * (index ? 0.82 : 0.46) };
    const input = index === activeLane ? mouse : target.center;
    const flow = tideOffset(w, h);
    const tipBase = scalePoint(input, target);
    const tip = { x: tipBase.x + flow.x, y: tipBase.y + flow.y };
    line(pivot.x, pivot.y, input.x, input.y, "#3b3027", 6);
    line(pivot.x + 12, pivot.y - 8, tip.x - 8, tip.y - 8, "#a56f32", 4);
    ctx.fillStyle = "#3b3027";
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2e2924";
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "#fff7dc";
  ctx.font = "bold 14px Georgia";
  ctx.fillText("2:1 · STRONG EBB", w * 0.42, h * 0.16);
}

function draw() {
  if (!scene.width) return;
  const w = scene.width, h = scene.height;
  const now = performance.now();
  obstacleTime += (now - lastFrame) / 1000;
  tideTime += (now - lastFrame) / 1000;
  lastFrame = now;
  if (collisionFlash > 0) collisionFlash -= 0.016;
  ctx.clearRect(0, 0, w, h);
  drawEnvironment(w, h);
  drawGuides(w, h);
  drawPantographs(w, h);
  if (started && !finished) requestAnimationFrame(draw);
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function targetSamples(targetIndex) {
  const w = scene.width, h = scene.height;
  const target = targets(w, h)[targetIndex];
  const points = blueprintPoints(target, w, h).map(p => scalePoint(p, target));
  const samples = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    for (let j = 0; j <= 24; j++) samples.push({ x: a.x + (b.x - a.x) * j / 24, y: a.y + (b.y - a.y) * j / 24 });
  }
  return samples;
}

function evaluate(index) {
  if (completed[index]) return;
  const samples = targetSamples(index);
  const points = strokes[index].flat();
  if (!points.length) return;
  const visited = new Set();
  let accurate = 0;
  points.forEach(p => {
    let nearest = Infinity, nearestIndex = -1;
    samples.forEach((s, i) => {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < nearest) { nearest = d; nearestIndex = i; }
    });
    if (nearest < 24) { accurate++; visited.add(nearestIndex); }
  });
  const coverage = visited.size / samples.length;
  const pointAccuracy = accurate / points.length;
  accuracy[index] = Math.round(coverage * 55 + pointAccuracy * 45);
  if (coverage >= 0.62 && pointAccuracy >= 0.55) {
    completed[index] = true;
    accuracy[index] = Math.max(accuracy[index], 62);
  }
  updateHUD();
  if (completed.every(Boolean)) {
    finished = true;
    clearInterval(timer);
    statusText.textContent = "Complete";
    successPanel.hidden = false;
    failurePanel.hidden = true;
    restartButton.hidden = false;
    startButton.disabled = true;
  }
}

function updateHUD() {
  progressText.textContent = `A ${completed[0] ? 100 : accuracy[0]}% · B ${completed[1] ? 100 : accuracy[1]}%`;
  score = Math.max(0, 100 - collisionPenalty);
  scoreText.textContent = `Score ${score}`;
}

canvas.addEventListener("mousemove", event => {
  mouse = pointerPosition(event);
  if (!started || finished || activeTarget === null) return;
  if (drawing) {
    const currentStroke = strokes[activeTarget][strokes[activeTarget].length - 1];
    const flow = tideOffset(scene.width, scene.height);
    const base = scalePoint(mouse, targets(scene.width, scene.height)[activeTarget]);
    const point = { x: base.x + flow.x, y: base.y + flow.y };
    currentStroke.push(point);
    movingObstacles(scene.width, scene.height).forEach((obstacle, lane) => {
      if (lane !== activeTarget) return;
      if (point.x >= obstacle.x && point.x <= obstacle.x + obstacle.w &&
          point.y >= obstacle.y && point.y <= obstacle.y + obstacle.h) {
        if (!obstacleHits[activeTarget]) {
          const hitLane = activeTarget;
          obstacleHits[hitLane] = true;
          collisionPenalty += 10;
          score = Math.max(0, score - 10);
          collisionFlash = 0.8;
          statusText.textContent = `Lane ${hitLane === 0 ? "A" : "B"} obstacle hit`;
          scoreText.textContent = `Score ${score}`;
          setTimeout(() => { obstacleHits[hitLane] = false; }, 650);
        }
      }
    });
  }
});

canvas.addEventListener("mousedown", event => {
  if (!started || finished) return;
  mouse = pointerPosition(event);
  const target = targets(scene.width, scene.height)[activeLane];
  if (completed[activeLane] ||
      mouse.x < target.blueprint.x || mouse.x > target.blueprint.x + target.blueprint.w ||
      mouse.y < target.blueprint.y || mouse.y > target.blueprint.y + target.blueprint.h) return;
  const pair = activeLane;
  activeTarget = pair;
  drawing = true;
  const flow = tideOffset(scene.width, scene.height);
  const base = scalePoint(mouse, targets(scene.width, scene.height)[pair]);
  strokes[pair].push([{ x: base.x + flow.x, y: base.y + flow.y }]);
});

window.addEventListener("mouseup", () => {
  if (!drawing) return;
  drawing = false;
  evaluate(activeTarget);
  activeTarget = null;
});

function resetChallenge() {
  started = true;
  finished = false;
  drawing = false;
  activeTarget = null;
  activeLane = 0;
  remaining = 60;
  score = 100;
  strokes = [[], []];
  accuracy = [0, 0];
  completed = [false, false];
  obstacleHits = [false, false];
  successPanel.hidden = true;
  failurePanel.hidden = true;
  obstacleTime = 0;
  collisionFlash = 0;
  lastFrame = performance.now();
  collisionPenalty = 0;
  tideTime = 0;
  currentText.textContent = "Ebb ← West · Strength: Strong";
  successPanel.hidden = true;
  statusText.textContent = "Trace A or B";
  progressText.textContent = "A 0% · B 0%";
  timeText.textContent = "Time 60s";
  scoreText.textContent = "Score 100";
  startButton.textContent = "Challenge Started";
  startButton.disabled = true;
  restartButton.hidden = true;
  clearInterval(timer);
  timer = setInterval(() => {
    if (!started || finished) return;
    remaining--;
    timeText.textContent = `Time ${remaining}s`;
    currentText.textContent = "Ebb ← West · Strength: Strong";
    if (remaining <= 0) {
      finished = true;
      clearInterval(timer);
      statusText.textContent = "Time up";
      failurePanel.hidden = false;
      restartButton.hidden = false;
    }
  }, 1000);
  draw();
}

laneAButton.addEventListener("click", () => {
  activeLane = 0;
  statusText.textContent = "Lane A selected";
});

laneBButton.addEventListener("click", () => {
  activeLane = 1;
  statusText.textContent = "Lane B selected";
});

startButton.addEventListener("click", resetChallenge);
restartButton.addEventListener("click", resetChallenge);
window.addEventListener("resize", resize);
resize();
