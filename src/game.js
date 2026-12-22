const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("startOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const startButton = document.getElementById("startButton");
const resumeButton = document.getElementById("resumeButton");
const pauseButton = document.getElementById("pauseButton");
const touchJumpButton = document.getElementById("touchJumpButton");
const touchRewindButton = document.getElementById("touchRewindButton");
const distanceValue = document.getElementById("distanceValue");
const rewindFill = document.getElementById("rewindFill");
const rewindValue = document.getElementById("rewindValue");
const bestValue = document.getElementById("bestValue");
const statusText = document.getElementById("statusText");
const statusDot = document.querySelector(".status-dot");

const world = { width: 960, height: 540, ground: 430 };
let running = false;
let paused = false;
let gameOver = false;
let elapsed = 0;
let distance = 0;
let rewind = 100;
let rewinding = false;
let speed = 300;
let lastTime = 0;
let spawnTimer = 0;
let history = [];
let bestDistance = 0;

try {
  bestDistance = Number.parseInt(localStorage.getItem("timeJumpBest") || "0", 10);
} catch (_) {
  bestDistance = 0;
}
bestValue.textContent = `${bestDistance.toString().padStart(4, "0")} m`;

const player = { x: 170, y: world.ground - 44, width: 34, height: 44, vy: 0, grounded: true };
let obstacles = [];
let particles = [];

function reset() {
  elapsed = 0;
  distance = 0;
  rewind = 100;
  speed = 300;
  spawnTimer = 0.8;
  obstacles = [];
  particles = [];
  history = [];
  rewinding = false;
  gameOver = false;
  player.y = world.ground - player.height;
  player.vy = 0;
  player.grounded = true;
  setStatus("Running", "running");
}

function start() {
  reset();
  running = true;
  paused = false;
  pauseButton.disabled = false;
  pauseButton.setAttribute("aria-pressed", "false");
  pauseButton.setAttribute("aria-label", "Pause game");
  pauseOverlay.classList.add("hidden");
  pauseOverlay.setAttribute("aria-hidden", "true");
  overlay.querySelector(".eyebrow").textContent = "CHRONO TEST 01";
  overlay.querySelector("h1").textContent = "Outrun your past.";
  overlay.querySelector("p:last-of-type").textContent = "Run, jump, and rewind the timeline to escape the void.";
  startButton.querySelector("span").textContent = "Start run";
  overlay.classList.add("hidden");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function setStatus(label, state) {
  statusText.textContent = label;
  statusDot.dataset.state = state;
}

function jump() {
  if (!running) {
    start();
    return;
  }
  if (paused || gameOver) return;
  if (player.grounded) {
    player.vy = -680;
    player.grounded = false;
  }
}

function setRewind(active) {
  if (!running || paused || gameOver) return;
  rewinding = active && rewind > 0;
  setStatus(rewinding ? "Rewinding" : "Running", rewinding ? "rewinding" : "running");
}

function togglePause() {
  if (!running) return;
  paused = !paused;
  setStatus(paused ? "Paused" : "Running", paused ? "paused" : "running");
  pauseButton.setAttribute("aria-pressed", String(paused));
  pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
  pauseOverlay.classList.toggle("hidden", !paused);
  pauseOverlay.setAttribute("aria-hidden", String(!paused));
  if (!paused) {
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }
}

function spawnObstacle() {
  const tall = Math.random() > 0.72;
  obstacles.push({
    x: world.width + 40,
    y: world.ground - (tall ? 66 : 42),
    width: tall ? 34 : 46,
    height: tall ? 66 : 42,
  });
}

function emitParticles() {
  for (let i = 0; i < 2; i += 1) {
    particles.push({
      x: player.x + 8,
      y: player.y + player.height - 8,
      vx: -120 - Math.random() * 100,
      vy: -20 + Math.random() * 40,
      life: 0.35,
      size: 2 + Math.random() * 3,
    });
  }
}

function update(dt) {
  elapsed += dt;
  speed = 300 + Math.min(elapsed * 3.5, 180);

  if (rewinding) {
    rewind = Math.max(0, rewind - dt * 36);
    if (history.length) {
      const frame = history.pop();
      player.y = frame.y;
      player.vy = frame.vy;
      player.grounded = frame.grounded;
    }
    speed *= 0.55;
  } else {
    rewind = Math.min(100, rewind + dt * 8);
  }

  if (!rewinding) {
    player.vy += 1550 * dt;
    player.y += player.vy * dt;
    if (player.y >= world.ground - player.height) {
      player.y = world.ground - player.height;
      player.vy = 0;
      player.grounded = true;
    }

    if (player.grounded) emitParticles();
  }

  history.push({ y: player.y, vy: player.vy, grounded: player.grounded });
  if (history.length > 110) history.shift();

  distance += speed * dt * 0.02;
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = 0.85 + Math.random() * 1.15;
  }

  obstacles.forEach((obstacle) => { obstacle.x -= speed * dt; });
  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -20);

  particles.forEach((particle) => {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  });
  particles = particles.filter((particle) => particle.life > 0);

  if (!rewinding) {
    for (const obstacle of obstacles) {
      if (
        player.x + player.width - 7 > obstacle.x &&
        player.x + 7 < obstacle.x + obstacle.width &&
        player.y + player.height - 5 > obstacle.y &&
        player.y + 5 < obstacle.y + obstacle.height
      ) {
        endGame();
        break;
      }
    }
  }
}

function endGame() {
  gameOver = true;
  running = false;
  pauseButton.disabled = true;
  pauseButton.setAttribute("aria-pressed", "false");
  const finalDistance = Math.floor(distance);
  if (finalDistance > bestDistance) {
    bestDistance = finalDistance;
    bestValue.textContent = `${bestDistance.toString().padStart(4, "0")} m`;
    try {
      localStorage.setItem("timeJumpBest", String(bestDistance));
    } catch (_) {}
  }
  setStatus("Timeline lost", "over");
  overlay.querySelector(".eyebrow").textContent = "RUN TERMINATED";
  overlay.querySelector("h1").textContent = `${Math.floor(distance).toString().padStart(4, "0")} m`;
  overlay.querySelector("p:last-of-type").textContent = "The timeline caught up. Rewind and try again.";
  startButton.querySelector("span").textContent = "Run again";
  overlay.classList.remove("hidden");
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, world.height);
  gradient.addColorStop(0, "#11182d");
  gradient.addColorStop(0.72, "#090d1b");
  gradient.addColorStop(1, "#080a12");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, world.width, world.height);

  ctx.save();
  ctx.fillStyle = "rgba(191, 205, 255, .7)";
  for (let i = 0; i < 38; i += 1) {
    const x = (i * 83 - elapsed * 8) % world.width;
    const y = 46 + (i * 47) % 210;
    const size = i % 7 === 0 ? 1.8 : 1;
    ctx.globalAlpha = 0.35 + (i % 4) * 0.12;
    ctx.fillRect(x < 0 ? x + world.width : x, y, size, size);
  }
  ctx.restore();

  ctx.save();
  ctx.translate(760 - elapsed * 2 % 80, 170);
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 58);
  halo.addColorStop(0, "rgba(157,130,255,.24)");
  halo.addColorStop(0.28, "rgba(112,239,255,.12)");
  halo.addColorStop(1, "rgba(112,239,255,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = "#46527a";
  ctx.lineWidth = 1;
  for (let x = -(elapsed * 18 % 80); x < world.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 180, world.ground); ctx.stroke();
  }
  for (let y = 170; y < world.ground; y += 52) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(world.width, y); ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#080b15";
  ctx.fillRect(0, world.ground, world.width, world.height - world.ground);
  ctx.fillStyle = "rgba(112,239,255,.18)";
  ctx.fillRect(0, world.ground, world.width, 2);
}

function drawPlayer() {
  ctx.save();
  if (rewinding) {
    ctx.shadowBlur = 28;
    ctx.shadowColor = "#9d82ff";
  }
  ctx.fillStyle = rewinding ? "#c1b3ff" : "#82edff";
  ctx.beginPath();
  ctx.roundRect(player.x, player.y, player.width, player.height, 8);
  ctx.fill();
  ctx.fillStyle = "#10182b";
  ctx.fillRect(player.x + 20, player.y + 10, 6, 6);
  ctx.restore();

  particles.forEach((particle) => {
    ctx.globalAlpha = particle.life / 0.35;
    ctx.fillStyle = rewinding ? "#9d82ff" : "#70efff";
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  });
  ctx.globalAlpha = 1;
}

function drawObstacles() {
  obstacles.forEach((obstacle) => {
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = "rgba(255,100,153,.55)";
    ctx.fillStyle = "#d85c89";
    ctx.beginPath();
    ctx.roundRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 5);
    ctx.fill();
    ctx.fillStyle = "#ff91b5";
    ctx.fillRect(obstacle.x + 7, obstacle.y + 8, 5, 5);
    ctx.restore();
  });
}

function draw() {
  drawBackground();
  drawObstacles();
  drawPlayer();

  distanceValue.textContent = `${Math.floor(distance).toString().padStart(4, "0")} m`;
  rewindFill.style.width = `${rewind}%`;
  rewindValue.textContent = `${Math.ceil(rewind)}%`;
}

function loop(now) {
  if (!running || paused) {
    draw();
    return;
  }
  const dt = Math.min((now - lastTime) / 1000, 0.032);
  lastTime = now;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

startButton.addEventListener("click", start);
pauseButton.addEventListener("click", togglePause);
resumeButton.addEventListener("click", togglePause);
touchJumpButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
touchRewindButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  touchRewindButton.setPointerCapture(event.pointerId);
  setRewind(true);
});
["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
  touchRewindButton.addEventListener(eventName, () => setRewind(false));
});
window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    jump();
  }
  if (event.code === "Enter" && (!running || gameOver)) start();
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
    event.preventDefault();
    setRewind(true);
  }
  if (event.code === "Escape" || event.code === "KeyP") togglePause();
});
window.addEventListener("keyup", (event) => {
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") setRewind(false);
});
canvas.addEventListener("pointerdown", jump);

draw();
