const world = { width: 960, height: 540, ground: 430 };
const REWIND_MODE = { IDLE: "idle", MANUAL: "manual", AUTOMATIC: "automatic" };
const POINTS_PER_METER = 1;
const CHRONO_CELL_SCORE = 100;
const levels = [
  {
    number: 1,
    targetDistance: 100,
    platforms: [
      { x: 285, y: 360, width: 155, height: 14 },
      { x: 485, y: 290, width: 155, height: 14 },
    ],
    items: [
      { id: "lower-step", x: 355, y: 340, radius: 10 },
      { id: "upper-step", x: 560, y: 270, radius: 10 },
      { id: "exit-route", x: 840, y: 405, radius: 10 },
    ],
    hazards: [
      { x: 455, y: world.ground - 42, width: 40, height: 42 },
      { x: 745, y: world.ground - 58, width: 46, height: 58 },
      { x: 615, y: 256, width: 32, height: 34 },
    ],
    movingHazards: [
      { x: 700, y: 240, width: 30, height: 26, amplitudeX: 30, amplitudeY: 14, frequency: 2.1, phase: 0.4 },
    ],
  },
  {
    number: 2,
    targetDistance: 150,
    platforms: [
      { x: 230, y: 355, width: 118, height: 14 },
      { x: 395, y: 295, width: 102, height: 14 },
      { x: 560, y: 225, width: 92, height: 14 },
      { x: 735, y: 280, width: 105, height: 14 },
    ],
    items: [
      { id: "step-one", x: 270, y: 335, radius: 10 },
      { id: "step-two", x: 440, y: 275, radius: 10 },
      { id: "step-three", x: 595, y: 205, radius: 10 },
      { id: "step-four", x: 785, y: 260, radius: 10 },
    ],
    hazards: [
      { x: 350, y: world.ground - 42, width: 40, height: 42 },
      { x: 520, y: world.ground - 58, width: 38, height: 58 },
      { x: 625, y: 191, width: 32, height: 34 },
      { x: 870, y: world.ground - 42, width: 42, height: 42 },
    ],
    movingHazards: [
      { x: 520, y: 250, width: 28, height: 28, amplitudeX: 0, amplitudeY: 32, frequency: 2.5, phase: 0.2 },
      { x: 690, y: 215, width: 30, height: 26, amplitudeX: 38, amplitudeY: 10, frequency: 1.8, phase: 1.1 },
    ],
  },
];
let currentLevelIndex = 0;
let currentLevel = levels[currentLevelIndex];
let platformLayout = currentLevel.platforms;
let levelItems = currentLevel.items;
let levelObstacles = currentLevel.hazards;

function createMovingHazards(level) {
  return level.movingHazards.map((hazard) => ({
    ...hazard,
    originX: hazard.x,
    originY: hazard.y,
    x: hazard.x + Math.sin(hazard.phase) * hazard.amplitudeX,
    y: hazard.y + Math.cos(hazard.phase) * hazard.amplitudeY,
  }));
}

let movingHazards = createMovingHazards(currentLevel);
const player = {
  x: 170,
  y: world.ground - 44,
  width: 34,
  height: 44,
  vx: 0,
  vy: 0,
  grounded: true,
  jumpHeld: false,
  jumpBufferRemaining: 0,
  jumpHoldRemaining: 0,
  moveSpeed: 360,
  runSpeed: 300,
  maxRunSpeed: 480,
  jumpVelocity: -680,
  gravity: 1550,
  jumpBufferDuration: 0.12,
  jumpHoldDuration: 0.18,
  jumpHoldGravityScale: 0.45,
  rewindRate: 36,
};

let running = false;
let paused = false;
let gameOver = false;
let gameWon = false;
let levelComplete = false;
let elapsed = 0;
let distance = 0;
let score = 0;
let rewind = 100;
let rewindMode = REWIND_MODE.IDLE;
let rewindEffectTime = 0;
let autoRewindStartElapsed = 0;
let collectedItemIds = [];
let randomState = 1;
let speed = player.runSpeed;
let spawnTimer = 0;
let history = [];
let bestDistance = 0;
let bestScore = 0;
let obstacles = [];
let particles = [];
let particleEmitTimer = 0;
let lastObjectiveUiKey = "";
const movementInputs = new Set();
const jumpInputs = new Set();
let gameScene = null;

const canvas = document.getElementById("gameCanvas");
const gameCard = document.querySelector(".game-card");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const overlay = document.getElementById("startOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const startButton = document.getElementById("startButton");
const resumeButton = document.getElementById("resumeButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const touchLeftButton = document.getElementById("touchLeftButton");
const touchRightButton = document.getElementById("touchRightButton");
const touchJumpButton = document.getElementById("touchJumpButton");
const touchRewindButton = document.getElementById("touchRewindButton");
const distanceValue = document.getElementById("distanceValue");
const scoreValue = document.getElementById("scoreValue");
const timerValue = document.getElementById("timerValue");
const rewindFill = document.getElementById("rewindFill");
const rewindValue = document.getElementById("rewindValue");
const bestValue = document.getElementById("bestValue");
const bestScoreValue = document.getElementById("bestScoreValue");
const statusText = document.getElementById("statusText");
const statusDot = document.querySelector(".status-dot");
const objectiveUi = {
  count: document.getElementById("objectiveCount"),
  distance: {
    row: document.getElementById("objectiveDistanceRow"),
    progress: document.getElementById("objectiveDistanceProgress"),
  },
  items: {
    row: document.getElementById("objectiveItemsRow"),
    progress: document.getElementById("objectiveItemsProgress"),
  },
  heading: document.getElementById("objectiveTitle"),
  tracker: document.getElementById("objectiveTracker"),
};

try {
  bestDistance = Number.parseInt(localStorage.getItem("timeJumpBest") || "0", 10);
  bestScore = Number.parseInt(localStorage.getItem("timeJumpBestScore") || "0", 10);
} catch (_) {
  bestDistance = 0;
  bestScore = 0;
}
bestValue.textContent = `${bestDistance.toString().padStart(4, "0")} m`;
bestScoreValue.textContent = formatScore(bestScore);

function formatScore(value) {
  return Math.floor(value).toString().padStart(6, "0");
}

function formatElapsedTime(seconds) {
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function setStatus(label, state) {
  statusText.textContent = label;
  statusDot.dataset.state = state;
  gameCard.dataset.state = state;
}

function updateObjectiveUi() {
  const distanceProgress = Math.min(Math.floor(distance), currentLevel.targetDistance);
  const itemCount = collectedItemIds.length;
  const renderKey = `${currentLevel.number}:${distanceProgress}:${itemCount}`;
  if (renderKey === lastObjectiveUiKey) return;
  lastObjectiveUiKey = renderKey;

  const objectives = [
    [objectiveUi.distance, distance >= currentLevel.targetDistance],
    [objectiveUi.items, itemCount === levelItems.length],
  ];
  const completedCount = objectives.filter(([, complete]) => complete).length;
  objectiveUi.count.textContent = `${completedCount}/${objectives.length}`;
  objectiveUi.distance.progress.textContent = `${distanceProgress}/${currentLevel.targetDistance} m`;
  objectiveUi.items.progress.textContent = `${itemCount}/${levelItems.length}`;
  objectives.forEach(([objective, complete]) => {
    objective.row.classList.toggle("is-complete", complete);
  });
}

function updateObjectiveProgress() {
  let collectedNewItem = false;
  levelItems.forEach((item) => {
    if (collectedItemIds.includes(item.id)) return;
    const nearestX = Math.max(player.x, Math.min(item.x, player.x + player.width));
    const nearestY = Math.max(player.y, Math.min(item.y, player.y + player.height));
    const offsetX = item.x - nearestX;
    const offsetY = item.y - nearestY;
    if (offsetX * offsetX + offsetY * offsetY <= item.radius * item.radius) {
      collectedItemIds.push(item.id);
      score += CHRONO_CELL_SCORE;
      collectedNewItem = true;
    }
  });
  if (collectedNewItem) updateObjectiveUi();
}

function objectivesAreComplete() {
  return (
    distance >= currentLevel.targetDistance &&
    collectedItemIds.length === levelItems.length
  );
}

function selectLevel(index) {
  currentLevelIndex = index;
  currentLevel = levels[index];
  platformLayout = currentLevel.platforms;
  levelItems = currentLevel.items;
  levelObstacles = currentLevel.hazards;
  objectiveUi.heading.textContent = `LEVEL ${currentLevel.number} OBJECTIVES`;
  objectiveUi.tracker.setAttribute("aria-label", `Level ${currentLevel.number} objectives`);
  if (gameScene) gameScene.setPlatformLayout();
  updateObjectiveUi();
}

function handlePrimaryAction() {
  const restartingCampaign = gameWon;
  const continuingCampaign = levelComplete && !restartingCampaign && currentLevelIndex < levels.length - 1;
  if (restartingCampaign) {
    selectLevel(0);
  } else if (continuingCampaign) {
    selectLevel(currentLevelIndex + 1);
  }
  start(continuingCampaign);
}

function restartLevel() {
  if (!restartButton.disabled) start();
}

function isRewinding() {
  return rewindMode !== REWIND_MODE.IDLE;
}

function transitionRewind(nextMode) {
  const wasRewinding = isRewinding();
  if (rewindMode === nextMode) return;
  rewindMode = nextMode;
  const rewindIsActive = isRewinding();
  if (nextMode !== REWIND_MODE.AUTOMATIC) autoRewindStartElapsed = 0;
  if (!rewindIsActive) {
    rewindEffectTime = 0;
    if (gameScene) gameScene.rewindGraphics.clear();
  }
  if (gameScene && wasRewinding !== rewindIsActive) {
    gameScene.setPlayerRewinding(rewindIsActive);
  }
  if (running && !paused && !gameOver) {
    setStatus(rewindIsActive ? "Rewinding" : "Running", rewindIsActive ? "rewinding" : "running");
  }
}

function seedRandom() {
  randomState = (Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
  if (randomState === 0) randomState = 1;
}

function nextRandom() {
  randomState ^= randomState << 13;
  randomState ^= randomState >>> 17;
  randomState ^= randomState << 5;
  return (randomState >>> 0) / 0x100000000;
}

function resetMovingHazards() {
  movingHazards = createMovingHazards(currentLevel);
}

function updateMovingHazards(dt) {
  movingHazards.forEach((hazard) => {
    hazard.phase += hazard.frequency * dt;
    hazard.x = hazard.originX + Math.sin(hazard.phase) * hazard.amplitudeX;
    hazard.y = hazard.originY + Math.cos(hazard.phase) * hazard.amplitudeY;
  });
}

function reset(preserveScore = false) {
  movementInputs.clear();
  jumpInputs.clear();
  seedRandom();
  elapsed = 0;
  distance = 0;
  if (!preserveScore) score = 0;
  rewind = 100;
  rewindEffectTime = 0;
  speed = player.runSpeed;
  spawnTimer = 0.8;
  obstacles = [];
  particles = [];
  particleEmitTimer = 0;
  resetMovingHazards();
  history = [];
  rewindMode = REWIND_MODE.IDLE;
  autoRewindStartElapsed = 0;
  collectedItemIds = [];
  gameOver = false;
  gameWon = false;
  levelComplete = false;
  player.x = 170;
  player.y = world.ground - player.height;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.jumpHeld = false;
  player.jumpBufferRemaining = 0;
  player.jumpHoldRemaining = 0;
  if (gameScene) gameScene.resetPlayerBody();
  setStatus("Running", "running");
  updateObjectiveUi();
}

function start(preserveScore = false) {
  reset(preserveScore);
  running = true;
  paused = false;
  if (gameScene) gameScene.physics.world.resume();
  restartButton.disabled = false;
  pauseButton.disabled = false;
  pauseButton.setAttribute("aria-pressed", "false");
  pauseButton.setAttribute("aria-label", "Pause game");
  pauseOverlay.classList.add("hidden");
  pauseOverlay.setAttribute("aria-hidden", "true");
  overlay.querySelector(".eyebrow").textContent = `LEVEL ${currentLevel.number} // CHRONO TEST`;
  overlay.querySelector("h1").textContent = "Outrun your past.";
  overlay.querySelector("p:last-of-type").textContent =
    `Reach ${currentLevel.targetDistance} m and collect all ${levelItems.length} chrono cells. Earn 1 point per meter and 100 per cell. Use platforms to cross hazards; hold jump for a higher leap.`;
  startButton.querySelector("span").textContent = `Start Level ${currentLevel.number}`;
  overlay.classList.add("hidden");
}

function jump(input) {
  if (!running && !levelComplete) {
    start();
  }
  if (paused || gameOver || levelComplete || isRewinding()) return;
  jumpInputs.add(input);
  player.jumpHeld = true;
  player.jumpBufferRemaining = player.jumpBufferDuration;
}

function releaseJump(input) {
  jumpInputs.delete(input);
  player.jumpHeld = jumpInputs.size > 0;
  if (!player.jumpHeld) player.jumpHoldRemaining = 0;
}

function tryStartJump() {
  if (!gameScene || !player.grounded || player.jumpBufferRemaining <= 0) return;
  player.vy = player.jumpVelocity;
  player.grounded = false;
  player.jumpBufferRemaining = 0;
  player.jumpHoldRemaining = player.jumpHeld ? player.jumpHoldDuration : 0;
  gameScene.playerSprite.body.setVelocityY(player.jumpVelocity);
}

function setRewind(active) {
  if (paused) return;
  if (active && gameOver && rewind > 0 && history.length > 0) {
    gameOver = false;
    running = true;
    overlay.classList.add("hidden");
    pauseButton.disabled = false;
    pauseButton.setAttribute("aria-pressed", "false");
    pauseButton.setAttribute("aria-label", "Pause game");
    if (gameScene) gameScene.physics.world.resume();
  }
  if (!running || gameOver || levelComplete) return;
  if (!active) {
    if (isRewinding()) stopRewind();
    return;
  }
  transitionRewind(rewind > 0 && history.length > 0 ? REWIND_MODE.MANUAL : REWIND_MODE.IDLE);
}

function setMovementInput(input, active) {
  if (!active) {
    movementInputs.delete(input);
    return;
  }
  if (paused || gameOver || levelComplete || rewindMode === REWIND_MODE.AUTOMATIC) return;
  if (!running) start();
  movementInputs.add(input);
}

function bindTouchMovement(button, input) {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    setMovementInput(input, true);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
    button.addEventListener(eventName, () => setMovementInput(input, false));
  });
}

function togglePause() {
  if (!running) return;
  if (!paused && isRewinding()) stopRewind();
  paused = !paused;
  if (paused) {
    movementInputs.clear();
    jumpInputs.clear();
    player.jumpHeld = false;
    player.jumpHoldRemaining = 0;
    if (gameScene) gameScene.physics.world.pause();
  } else if (gameScene) {
    gameScene.physics.world.resume();
  }
  setStatus(paused ? "Paused" : "Running", paused ? "paused" : "running");
  pauseButton.setAttribute("aria-pressed", String(paused));
  pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
  pauseOverlay.classList.toggle("hidden", !paused);
  pauseOverlay.setAttribute("aria-hidden", String(!paused));
}

function spawnObstacle() {
  const tall = nextRandom() > 0.72;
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
      vx: -120 - nextRandom() * 100,
      vy: -20 + nextRandom() * 40,
      life: 0.35,
      size: 2 + nextRandom() * 3,
    });
  }
}

function captureTimelineFrame() {
  return {
    player: {
      x: player.x,
      y: player.y,
      vx: player.vx,
      vy: player.vy,
      grounded: player.grounded,
      jumpBufferRemaining: player.jumpBufferRemaining,
      jumpHoldRemaining: player.jumpHoldRemaining,
    },
    elapsed,
    distance,
    score,
    speed,
    spawnTimer,
    randomState,
    particleEmitTimer,
    obstacles: obstacles.map((obstacle) => ({ ...obstacle })),
    movingHazards: movingHazards.map((hazard) => ({ ...hazard })),
    particles: particles.map((particle) => ({ ...particle })),
    objectives: {
      collectedItemIds: [...collectedItemIds],
    },
  };
}

function restoreTimelineFrame(frame) {
  Object.assign(player, frame.player);
  elapsed = frame.elapsed;
  distance = frame.distance;
  score = frame.score;
  speed = frame.speed;
  spawnTimer = frame.spawnTimer;
  randomState = frame.randomState;
  particleEmitTimer = frame.particleEmitTimer;
  obstacles = frame.obstacles.map((obstacle) => ({ ...obstacle }));
  movingHazards = frame.movingHazards.map((hazard) => ({ ...hazard }));
  particles = frame.particles.map((particle) => ({ ...particle }));
  collectedItemIds = [...frame.objectives.collectedItemIds];
  updateObjectiveUi();
}

function playerOverlapsHazard(obstacle) {
  return (
    player.x + player.width - 7 > obstacle.x &&
    player.x + 7 < obstacle.x + obstacle.width &&
    player.y + player.height - 5 > obstacle.y &&
    player.y + 5 < obstacle.y + obstacle.height
  );
}

function playerIsInDanger() {
  return levelObstacles.some(playerOverlapsHazard) ||
    movingHazards.some(playerOverlapsHazard) ||
    obstacles.some(playerOverlapsHazard);
}

function stopRewind() {
  transitionRewind(REWIND_MODE.IDLE);
}

function startAutomaticRewind() {
  if (rewind <= 0 || history.length === 0) {
    endGame();
    return;
  }
  movementInputs.clear();
  jumpInputs.clear();
  player.jumpHeld = false;
  player.jumpHoldRemaining = 0;
  autoRewindStartElapsed = elapsed;
  transitionRewind(REWIND_MODE.AUTOMATIC);
}

function updateGame(dt) {
  if (isRewinding()) {
    rewind = Math.max(0, rewind - dt * player.rewindRate);
    const frame = history.pop();
    if (frame) {
      restoreTimelineFrame(frame);
      gameScene.restorePlayerFrame(frame.player);
    }
    const safeToResume = rewindMode === REWIND_MODE.AUTOMATIC &&
      !playerIsInDanger() &&
      autoRewindStartElapsed - elapsed >= 0.35;
    if (safeToResume) {
      stopRewind();
      return;
    }
    if (rewind === 0 || history.length === 0) {
      if (rewindMode === REWIND_MODE.AUTOMATIC && playerIsInDanger()) endGame();
      else stopRewind();
    }
    return;
  }

  updateObjectiveProgress();
  history.push(captureTimelineFrame());
  if (history.length > 110) history.shift();

  particleEmitTimer = Math.max(0, particleEmitTimer - dt);
  elapsed += dt;
  speed = player.runSpeed + Math.min(elapsed * 3.5, player.maxRunSpeed - player.runSpeed);
  rewind = Math.min(100, rewind + dt * 8);

  const movingLeft = movementInputs.has("ArrowLeft") || movementInputs.has("KeyA") || movementInputs.has("touch-left");
  const movingRight = movementInputs.has("ArrowRight") || movementInputs.has("KeyD") || movementInputs.has("touch-right");
  player.vx = (Number(movingRight) - Number(movingLeft)) * player.moveSpeed;
  gameScene.playerSprite.body.setVelocityX(player.vx);
  player.jumpBufferRemaining = Math.max(0, player.jumpBufferRemaining - dt);
  tryStartJump();

  const holdingJump = player.jumpHeld && player.vy < 0 && player.jumpHoldRemaining > 0;
  gameScene.playerSprite.body.setGravityY(
    holdingJump ? player.gravity * (player.jumpHoldGravityScale - 1) : 0,
  );
  if (holdingJump) player.jumpHoldRemaining = Math.max(0, player.jumpHoldRemaining - dt);
  if (player.grounded) {
    if (particleEmitTimer === 0) {
      emitParticles();
      particleEmitTimer = 0.08;
    }
    tryStartJump();
  }

  const previousWholeDistance = Math.floor(distance);
  distance += speed * dt * 0.02;
  const currentWholeDistance = Math.floor(distance);
  score += (currentWholeDistance - previousWholeDistance) * POINTS_PER_METER;
  if (currentWholeDistance !== previousWholeDistance) updateObjectiveUi();
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = 0.85 + nextRandom() * 1.15;
  }

  obstacles.forEach((obstacle) => { obstacle.x -= speed * dt; });
  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -20);

  particles.forEach((particle) => {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  });
  particles = particles.filter((particle) => particle.life > 0);

  updateMovingHazards(dt);
  if (playerIsInDanger()) {
    startAutomaticRewind();
    return;
  }
  if (objectivesAreComplete()) completeLevel();
}

function updateBestRecords() {
  const finalDistance = Math.floor(distance);
  if (finalDistance > bestDistance) {
    bestDistance = finalDistance;
    bestValue.textContent = `${bestDistance.toString().padStart(4, "0")} m`;
    try {
      localStorage.setItem("timeJumpBest", String(bestDistance));
    } catch (_) {}
  }
  if (score > bestScore) {
    bestScore = score;
    bestScoreValue.textContent = formatScore(bestScore);
    try {
      localStorage.setItem("timeJumpBestScore", String(bestScore));
    } catch (_) {}
  }
}

function completeLevel() {
  const campaignWon = currentLevelIndex === levels.length - 1;
  levelComplete = true;
  gameWon = campaignWon;
  running = false;
  movementInputs.clear();
  jumpInputs.clear();
  player.jumpHeld = false;
  player.jumpHoldRemaining = 0;
  if (gameScene) gameScene.physics.world.pause();
  pauseButton.disabled = true;
  pauseButton.setAttribute("aria-pressed", "false");
  pauseOverlay.classList.add("hidden");
  pauseOverlay.setAttribute("aria-hidden", "true");
  updateBestRecords();
  setStatus(campaignWon ? "Victory" : "Level complete", campaignWon ? "won" : "complete");
  overlay.querySelector(".eyebrow").textContent = campaignWon
    ? "CAMPAIGN COMPLETE"
    : `LEVEL ${currentLevel.number} COMPLETE`;
  overlay.querySelector("h1").textContent = campaignWon ? "You win!" : "Well done.";
  overlay.querySelector("p:last-of-type").textContent =
    campaignWon
      ? `You completed all ${levels.length} levels and collected every chrono cell.`
      : `You reached ${currentLevel.targetDistance} m and collected every chrono cell.`;
  startButton.querySelector("span").textContent = campaignWon
    ? "Play Again"
    : `Continue to Level ${levels[currentLevelIndex + 1].number}`;
  overlay.classList.remove("hidden");
}

function endGame() {
  stopRewind();
  gameOver = true;
  gameWon = false;
  running = false;
  if (gameScene) gameScene.physics.world.pause();
  movementInputs.clear();
  jumpInputs.clear();
  player.jumpHeld = false;
  player.jumpHoldRemaining = 0;
  pauseButton.disabled = true;
  pauseButton.setAttribute("aria-pressed", "false");
  const finalDistance = Math.floor(distance);
  updateBestRecords();
  setStatus("Game over", "over");
  overlay.querySelector(".eyebrow").textContent = "GAME OVER";
  overlay.querySelector("h1").textContent = "You lost.";
  overlay.querySelector("p:last-of-type").textContent =
    `Your run ended at ${finalDistance} m. Rewind if energy remains, or retry the level.`;
  startButton.querySelector("span").textContent = `Retry Level ${currentLevel.number}`;
  overlay.classList.remove("hidden");
}

function drawBackground(graphics) {
  graphics.fillStyle(0x11182d);
  graphics.fillRect(0, 0, world.width, world.height);

  for (let i = 0; i < 38; i += 1) {
    const x = (i * 83 - elapsed * 8) % world.width;
    const y = 46 + (i * 47) % 210;
    const size = i % 7 === 0 ? 2 : 1;
    graphics.fillStyle(0xbfcdff, 0.7);
    graphics.fillRect(x < 0 ? x + world.width : x, y, size, size);
  }

  graphics.fillStyle(0x9d82ff, 0.09);
  graphics.fillCircle(760 - (elapsed * 2) % 80, 170, 58);
  graphics.fillStyle(0x70efff, 0.06);
  graphics.fillCircle(760 - (elapsed * 2) % 80, 170, 38);

  graphics.lineStyle(1, 0x46527a, 0.28);
  for (let x = -(elapsed * 18 % 80); x < world.width; x += 80) {
    graphics.beginPath();
    graphics.moveTo(x, 0);
    graphics.lineTo(x - 180, world.ground);
    graphics.strokePath();
  }
  for (let y = 170; y < world.ground; y += 52) {
    graphics.beginPath();
    graphics.moveTo(0, y);
    graphics.lineTo(world.width, y);
    graphics.strokePath();
  }

  graphics.fillStyle(0x080b15);
  graphics.fillRect(0, world.ground, world.width, world.height - world.ground);
  graphics.fillStyle(0x70efff, 0.18);
  graphics.fillRect(0, world.ground, world.width, 2);
}

function drawPlayerEffects(graphics) {
  if (isRewinding()) {
    graphics.lineStyle(3, 0x9d82ff, 0.35);
    graphics.strokeRoundedRect(player.x - 4, player.y - 4, player.width + 8, player.height + 8, 11);
  }

  particles.forEach((particle) => {
    graphics.fillStyle(isRewinding() ? 0x9d82ff : 0x70efff, particle.life / 0.35);
    graphics.fillRect(particle.x, particle.y, particle.size, particle.size);
  });
}

function drawObstacles(graphics) {
  obstacles.forEach((obstacle) => {
    graphics.fillStyle(0xd85c89, 0.28);
    graphics.fillRoundedRect(obstacle.x - 3, obstacle.y - 3, obstacle.width + 6, obstacle.height + 6, 8);
    graphics.fillStyle(0xd85c89);
    graphics.fillRoundedRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 5);
    graphics.fillStyle(0xff91b5);
    graphics.fillRect(obstacle.x + 7, obstacle.y + 8, 5, 5);
  });
}

function drawPlatforms(graphics) {
  platformLayout.forEach((platform) => {
    graphics.fillStyle(0x222c49);
    graphics.fillRoundedRect(platform.x, platform.y, platform.width, platform.height, 4);
    graphics.fillStyle(0x70efff, 0.75);
    graphics.fillRect(platform.x + 5, platform.y, platform.width - 10, 2);
  });
}

function drawLevelItems(graphics) {
  levelItems.forEach((item) => {
    if (collectedItemIds.includes(item.id)) return;
    graphics.fillStyle(0x70efff, 0.15);
    graphics.fillCircle(item.x, item.y, item.radius + 7);
    graphics.lineStyle(2, 0x70efff, 0.9);
    graphics.strokeCircle(item.x, item.y, item.radius);
    graphics.fillStyle(0xc6fbff, 0.9);
    graphics.fillCircle(item.x, item.y, 3);
  });
}

function drawMovementHistory(graphics) {
  const trailFrames = [];
  const firstFrame = Math.max(0, history.length - 24);

  for (let index = firstFrame; index < history.length; index += 3) {
    const frame = history[index].player;
    const previous = trailFrames[trailFrames.length - 1];
    if (previous && Math.abs(frame.x - previous.x) < 4 && Math.abs(frame.y - previous.y) < 4) continue;
    trailFrames.push(frame);
  }

  trailFrames.forEach((frame, index) => {
    const opacity = 0.08 + 0.12 * ((index + 1) / trailFrames.length);
    const color = isRewinding() ? 0x9d82ff : 0x70efff;
    graphics.fillStyle(color, opacity * 0.4);
    graphics.fillRoundedRect(frame.x, frame.y, player.width, player.height, 8);
    graphics.lineStyle(1, color, opacity);
    graphics.strokeRoundedRect(frame.x, frame.y, player.width, player.height, 8);
  });
}

function drawLevelObstacles(graphics) {
  levelObstacles.forEach((obstacle) => {
    graphics.fillStyle(0xff8a68, 0.2);
    graphics.fillRoundedRect(obstacle.x - 4, obstacle.y - 4, obstacle.width + 8, obstacle.height + 8, 7);
    graphics.fillStyle(0xb84d68);
    graphics.fillRoundedRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 5);
    graphics.fillStyle(0xffc27a);
    graphics.fillRect(obstacle.x + 6, obstacle.y + 7, obstacle.width - 12, 3);
    graphics.fillRect(obstacle.x + 6, obstacle.y + 16, obstacle.width - 12, 2);
  });
}

function drawMovingHazards(graphics) {
  movingHazards.forEach((hazard) => {
    const centerX = hazard.x + hazard.width / 2;
    const centerY = hazard.y + hazard.height / 2;
    const radius = Math.max(hazard.width, hazard.height) * 0.72;
    graphics.fillStyle(0xffc27a, 0.12);
    graphics.fillCircle(centerX, centerY, radius + 7);
    graphics.lineStyle(1, 0xffc27a, 0.42);
    graphics.strokeCircle(centerX, centerY, radius + 3);
    graphics.fillStyle(0x8f465e);
    graphics.fillRoundedRect(hazard.x, hazard.y, hazard.width, hazard.height, 7);
    graphics.lineStyle(2, 0xffd596, 0.95);
    graphics.strokeRoundedRect(hazard.x, hazard.y, hazard.width, hazard.height, 7);
    graphics.fillStyle(0xffedc4, 0.95);
    graphics.fillCircle(centerX, centerY, 3);
  });
}

function draw(graphics) {
  graphics.clear();
  drawBackground(graphics);
  drawPlatforms(graphics);
  drawLevelItems(graphics);
  drawMovementHistory(graphics);
  drawLevelObstacles(graphics);
  drawMovingHazards(graphics);
  drawObstacles(graphics);
  drawPlayerEffects(graphics);

  distanceValue.textContent = `${Math.floor(distance).toString().padStart(4, "0")} m`;
  scoreValue.textContent = formatScore(score);
  timerValue.textContent = formatElapsedTime(elapsed);
  rewindFill.style.width = `${rewind}%`;
  rewindValue.textContent = `${Math.ceil(rewind)}%`;
  updateObjectiveUi();
}

function drawRewindEffects(graphics) {
  graphics.clear();
  if (!isRewinding()) return;

  const reducedMotion = prefersReducedMotion.matches;
  const effectTime = reducedMotion ? 0 : rewindEffectTime;
  const pulse = reducedMotion ? 0.04 : 0.035 + (Math.sin(effectTime * 18) + 1) * 0.012;
  graphics.fillStyle(0x6045a8, pulse);
  graphics.fillRect(0, 0, world.width, world.height);

  for (let y = (effectTime * 140) % 8; y < world.height; y += 8) {
    graphics.fillStyle(0xb7a3ff, 0.045);
    graphics.fillRect(0, y, world.width, 1);
  }

  if (!reducedMotion) {
    for (let index = 0; index < 12; index += 1) {
      const length = 55 + (index * 31) % 145;
      const x = world.width - ((effectTime * (280 + index * 13) + index * 97) % (world.width + length));
      const y = (index * 53 + effectTime * 170) % world.height;
      graphics.fillStyle(index % 3 === 0 ? 0xc3b1ff : 0x70efff, 0.12 + (index % 4) * 0.035);
      graphics.fillRect(x, y, length, index % 3 === 0 ? 2 : 1);
    }
  }
}

class TimeJumpScene extends Phaser.Scene {
  constructor() {
    super("TimeJump");
  }

  create() {
    this.graphics = this.add.graphics();
    this.createPlayerTexture();
    this.playerSprite = this.physics.add.sprite(
      player.x + player.width / 2,
      player.y + player.height / 2,
      "time-jump-player",
    );
    this.playerSprite
      .setDisplaySize(player.width, player.height)
      .setDepth(1)
      .setData("moveSpeed", player.moveSpeed)
      .setData("runSpeed", player.runSpeed)
      .setData("maxRunSpeed", player.maxRunSpeed)
      .setData("jumpVelocity", player.jumpVelocity)
      .setData("gravity", player.gravity)
      .setData("jumpBufferDuration", player.jumpBufferDuration)
      .setData("jumpHoldDuration", player.jumpHoldDuration)
      .setData("jumpHoldGravityScale", player.jumpHoldGravityScale)
      .setData("rewindRate", player.rewindRate);
    this.playerSprite.setCollideWorldBounds(true);

    const ground = this.add.zone(
      world.width / 2,
      world.ground + (world.height - world.ground) / 2,
      world.width,
      world.height - world.ground,
    );
    this.physics.add.existing(ground, true);
    this.physics.add.collider(this.playerSprite, ground);
    this.platformBodies = [];
    this.setPlatformLayout();
    this.rewindGraphics = this.add.graphics().setDepth(2);
    this.physics.world.setBounds(0, 0, world.width, world.height);
    if (paused || gameOver) this.physics.world.pause();

    gameScene = this;
    draw(this.graphics);
  }

  setPlatformLayout() {
    this.platformBodies.forEach(({ collider, zone }) => {
      collider.destroy();
      zone.destroy();
    });
    this.platformBodies = platformLayout.map((platform) => {
      const platformZone = this.add.zone(
        platform.x + platform.width / 2,
        platform.y + platform.height / 2,
        platform.width,
        platform.height,
      );
      this.physics.add.existing(platformZone, true);
      const collider = this.physics.add.collider(this.playerSprite, platformZone);
      return { collider, zone: platformZone };
    });
  }

  update(_time, delta) {
    if (!running || paused) return;
    if (isRewinding()) rewindEffectTime += Math.min(delta / 1000, 0.05);
    if (!isRewinding()) this.syncPlayerState();
    updateGame(Math.min(delta / 1000, 0.032));
    this.playerSprite.setTint(isRewinding() ? 0xc1b3ff : 0xffffff);
    draw(this.graphics);
    drawRewindEffects(this.rewindGraphics);
  }

  syncPlayerState() {
    const body = this.playerSprite.body;
    player.x = this.playerSprite.x - player.width / 2;
    player.y = this.playerSprite.y - player.height / 2;
    player.vx = body.velocity.x;
    player.vy = body.velocity.y;
    const standingOnPlatform = platformLayout.some((platform) =>
      Math.abs(player.y + player.height - platform.y) < 1.5 &&
      player.x + player.width > platform.x &&
      player.x < platform.x + platform.width &&
      body.velocity.y >= 0
    );
    player.grounded = body.blocked.down || body.touching.down ||
      (Math.abs(player.y + player.height - world.ground) < 1 && body.velocity.y >= 0) ||
      standingOnPlatform;
  }

  resetPlayerBody() {
    const sprite = this.playerSprite;
    sprite.setPosition(player.x + player.width / 2, player.y + player.height / 2);
    sprite.body.reset(sprite.x, sprite.y);
    sprite.body.setVelocity(0, 0);
    sprite.body.setGravityY(0);
    sprite.body.moves = true;
  }

  setPlayerRewinding(active) {
    const body = this.playerSprite.body;
    if (active) {
      rewindEffectTime = 0;
      if (!prefersReducedMotion.matches) {
        this.cameras.main.shake(130, 0.002);
        this.cameras.main.flash(90, 112, 82, 226);
      }
      body.moves = false;
      body.stop();
      return;
    }
    body.reset(this.playerSprite.x, this.playerSprite.y);
    body.setVelocity(player.vx, player.vy);
    body.moves = true;
  }

  restorePlayerFrame(frame) {
    this.playerSprite.setPosition(
      frame.x + player.width / 2,
      frame.y + player.height / 2,
    );
    this.playerSprite.body.reset(this.playerSprite.x, this.playerSprite.y);
    this.playerSprite.body.setVelocity(frame.vx, frame.vy);
    this.playerSprite.body.moves = false;
  }

  createPlayerTexture() {
    const textureGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    textureGraphics.fillStyle(0x42c7e8);
    textureGraphics.fillRoundedRect(5, 3, 34, 48, 9);
    textureGraphics.lineStyle(2, 0xc5f7ff, 1);
    textureGraphics.strokeRoundedRect(5, 3, 34, 48, 9);
    textureGraphics.fillStyle(0x10182b);
    textureGraphics.fillRoundedRect(10, 11, 24, 14, 4);
    textureGraphics.fillStyle(0x82edff);
    textureGraphics.fillCircle(28, 18, 2);
    textureGraphics.fillStyle(0x9d82ff);
    textureGraphics.fillRoundedRect(10, 30, 24, 3, 1);
    textureGraphics.fillStyle(0x10182b);
    textureGraphics.fillRoundedRect(9, 46, 10, 8, 3);
    textureGraphics.fillRoundedRect(25, 46, 10, 8, 3);
    textureGraphics.generateTexture("time-jump-player", 44, 56);
    textureGraphics.destroy();
  }
}

new Phaser.Game({
  type: Phaser.CANVAS,
  canvas,
  width: world.width,
  height: world.height,
  backgroundColor: "#090d1b",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: player.gravity },
      debug: false,
    },
  },
  scene: TimeJumpScene,
});

startButton.addEventListener("click", handlePrimaryAction);
restartButton.addEventListener("click", restartLevel);
pauseButton.addEventListener("click", togglePause);
resumeButton.addEventListener("click", togglePause);
bindTouchMovement(touchLeftButton, "touch-left");
bindTouchMovement(touchRightButton, "touch-right");
touchJumpButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  touchJumpButton.setPointerCapture(event.pointerId);
  jump(`touch-jump-${event.pointerId}`);
});
["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
  touchJumpButton.addEventListener(eventName, (event) => releaseJump(`touch-jump-${event.pointerId}`));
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
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    event.preventDefault();
    if (!event.repeat) setMovementInput(event.code, true);
  }
  if (event.code === "ArrowRight" || event.code === "KeyD") {
    event.preventDefault();
    if (!event.repeat) setMovementInput(event.code, true);
  }
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    if (!event.repeat) jump(event.code);
  }
  if (event.code === "KeyR" && !event.repeat) {
    event.preventDefault();
    restartLevel();
  }
  if (event.code === "Enter" && (!running || gameOver)) handlePrimaryAction();
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
    event.preventDefault();
    if (!event.repeat) setRewind(true);
  }
  if (event.code === "Escape" || event.code === "KeyP") togglePause();
});
window.addEventListener("keyup", (event) => {
  if (event.code === "ArrowLeft" || event.code === "KeyA" || event.code === "ArrowRight" || event.code === "KeyD") {
    setMovementInput(event.code, false);
  }
  if (event.code === "Space" || event.code === "ArrowUp") releaseJump(event.code);
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") setRewind(false);
});
window.addEventListener("blur", () => {
  movementInputs.clear();
  jumpInputs.clear();
  player.jumpHeld = false;
  player.jumpHoldRemaining = 0;
  if (rewindMode === REWIND_MODE.MANUAL && !paused) setRewind(false);
});
canvas.addEventListener("pointerdown", () => jump("canvas-pointer"));
window.addEventListener("pointerup", () => releaseJump("canvas-pointer"));
window.addEventListener("pointercancel", () => releaseJump("canvas-pointer"));
