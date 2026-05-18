(function () {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startScreen = document.getElementById("startScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");
  const startBtn = document.getElementById("startBtn");
  const restartBtn = document.getElementById("restartBtn");
  const scoreHud = document.getElementById("scoreHud");
  const finalScoreEl = document.getElementById("finalScore");
  const bestScoreDisplay = document.getElementById("bestScoreDisplay");

  const BIRD_EMOJI = "🐥";
  const GRAVITY = 0.42;
  const FLAP = -7.5;
  const PIPE_SPEED = 2.8;
  const PIPE_GAP_RATIO = 0.28;
  const PIPE_WIDTH_RATIO = 0.14;
  const PIPE_SPAWN_INTERVAL = 90;
  const GROUND_HEIGHT_RATIO = 0.12;

  let width, height, groundY;
  let state = "idle";
  let bird, pipes, clouds, score, bestScore, frameCount, pipeTimer;
  let animationId;

  bestScore = parseInt(localStorage.getItem("flappyBestScore") || "0", 10);
  bestScoreDisplay.textContent = `最高分：${bestScore}`;

  function resize() {
    const wrapper = canvas.parentElement;
    const rect = wrapper.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundY = height * (1 - GROUND_HEIGHT_RATIO);
  }

  function createClouds() {
    const list = [];
    for (let i = 0; i < 5; i++) {
      list.push({
        x: Math.random() * width,
        y: height * (0.08 + Math.random() * 0.25),
        size: 30 + Math.random() * 40,
        speed: 0.3 + Math.random() * 0.4,
      });
    }
    return list;
  }

  function resetGame() {
    bird = {
      x: width * 0.25,
      y: height * 0.45,
      vy: 0,
      size: Math.min(width, height) * 0.09,
      rotation: 0,
    };
    pipes = [];
    clouds = createClouds();
    score = 0;
    frameCount = 0;
    pipeTimer = 0;
    scoreHud.textContent = "0";
  }

  function spawnPipe() {
    const gap = height * PIPE_GAP_RATIO;
    const minTop = height * 0.12;
    const maxTop = groundY - gap - height * 0.08;
    const topHeight = minTop + Math.random() * (maxTop - minTop);
    const pipeW = width * PIPE_WIDTH_RATIO;

    pipes.push({
      x: width + pipeW,
      topHeight,
      gap,
      width: pipeW,
      scored: false,
    });
  }

  function flap() {
    if (state === "idle") return;
    if (state === "playing") {
      bird.vy = FLAP;
    }
  }

  function startGame() {
    resetGame();
    state = "playing";
    startScreen.classList.remove("screen-active");
    gameOverScreen.classList.remove("screen-active");
    scoreHud.classList.remove("hidden");
    bird.vy = FLAP * 0.6;
  }

  function endGame() {
    state = "gameover";
    scoreHud.classList.add("hidden");
    finalScoreEl.textContent = String(score);
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem("flappyBestScore", String(bestScore));
    }
    bestScoreDisplay.textContent = `最高分：${bestScore}`;
    gameOverScreen.classList.add("screen-active");
  }

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#87CEEB");
    grad.addColorStop(0.55, "#B8E6FF");
    grad.addColorStop(1, "#D4F1FF");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function drawCloud(c) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    const s = c.size;
    ctx.beginPath();
    ctx.arc(c.x, c.y, s * 0.5, 0, Math.PI * 2);
    ctx.arc(c.x + s * 0.4, c.y - s * 0.15, s * 0.4, 0, Math.PI * 2);
    ctx.arc(c.x + s * 0.75, c.y, s * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGround() {
    const grad = ctx.createLinearGradient(0, groundY, 0, height);
    grad.addColorStop(0, "#95D5B2");
    grad.addColorStop(0.15, "#74C69D");
    grad.addColorStop(1, "#52B788");
    ctx.fillStyle = grad;
    ctx.fillRect(0, groundY, width, height - groundY);

    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    for (let i = 0; i < width; i += 24) {
      ctx.beginPath();
      ctx.ellipse(i + (frameCount * 0.5) % 24, groundY + 8, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPipe(pipe) {
    const capH = pipe.width * 0.22;
    const bodyW = pipe.width * 0.88;
    const bodyX = pipe.x + (pipe.width - bodyW) / 2;

    function drawSegment(y, h, isTop) {
      const grad = ctx.createLinearGradient(bodyX, y, bodyX + bodyW, y);
      grad.addColorStop(0, "#40916C");
      grad.addColorStop(0.35, "#52B788");
      grad.addColorStop(0.65, "#74C69D");
      grad.addColorStop(1, "#2D6A4F");

      ctx.fillStyle = grad;
      ctx.fillRect(bodyX, y, bodyW, h);

      ctx.strokeStyle = "#1B4332";
      ctx.lineWidth = 2;
      ctx.strokeRect(bodyX, y, bodyW, h);

      const capY = isTop ? y + h - capH : y;
      const capGrad = ctx.createLinearGradient(pipe.x, capY, pipe.x + pipe.width, capY);
      capGrad.addColorStop(0, "#2D6A4F");
      capGrad.addColorStop(0.5, "#52B788");
      capGrad.addColorStop(1, "#2D6A4F");
      ctx.fillStyle = capGrad;
      ctx.fillRect(pipe.x, capY, pipe.width, capH);
      ctx.strokeRect(pipe.x, capY, pipe.width, capH);

      ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
      ctx.fillRect(bodyX + 4, y + (isTop ? 8 : capH + 8), bodyW * 0.2, Math.min(h * 0.3, 40));
    }

    drawSegment(0, pipe.topHeight, true);
    const bottomY = pipe.topHeight + pipe.gap;
    drawSegment(bottomY, groundY - bottomY, false);
  }

  function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);
    ctx.font = `${bird.size}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(BIRD_EMOJI, 0, 0);
    ctx.restore();
  }

  function birdHitbox() {
    const r = bird.size * 0.32;
    return { x: bird.x - r, y: bird.y - r, w: r * 2, h: r * 2 };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function checkCollision() {
    const box = birdHitbox();

    if (bird.y + bird.size * 0.35 >= groundY || bird.y - bird.size * 0.35 <= 0) {
      return true;
    }

    for (const pipe of pipes) {
      const topBox = { x: pipe.x, y: 0, w: pipe.width, h: pipe.topHeight };
      const bottomY = pipe.topHeight + pipe.gap;
      const bottomBox = { x: pipe.x, y: bottomY, w: pipe.width, h: groundY - bottomY };
      if (rectsOverlap(box, topBox) || rectsOverlap(box, bottomBox)) {
        return true;
      }
    }
    return false;
  }

  function update() {
    if (state !== "playing") return;

    frameCount++;
    bird.vy += GRAVITY;
    bird.y += bird.vy;
    bird.rotation = Math.max(-0.5, Math.min(0.8, bird.vy * 0.06));

    pipeTimer++;
    if (pipeTimer >= PIPE_SPAWN_INTERVAL) {
      spawnPipe();
      pipeTimer = 0;
    }

    const speed = PIPE_SPEED * (width / 400);
    for (let i = pipes.length - 1; i >= 0; i--) {
      const pipe = pipes[i];
      pipe.x -= speed;

      if (!pipe.scored && pipe.x + pipe.width < bird.x) {
        pipe.scored = true;
        score++;
        scoreHud.textContent = String(score);
      }

      if (pipe.x + pipe.width < -10) {
        pipes.splice(i, 1);
      }
    }

    for (const c of clouds) {
      c.x -= c.speed;
      if (c.x < -c.size * 2) {
        c.x = width + c.size;
        c.y = height * (0.08 + Math.random() * 0.25);
      }
    }

    if (checkCollision()) {
      endGame();
    }
  }

  function draw() {
    drawSky();

    for (const c of clouds) {
      drawCloud(c);
    }

    for (const pipe of pipes) {
      drawPipe(pipe);
    }

    drawGround();

    if (state === "playing" || state === "gameover") {
      drawBird();
    }
  }

  function loop() {
    update();
    draw();
    animationId = requestAnimationFrame(loop);
  }

  function handleFlap(e) {
    if (e.type === "keydown" && e.code !== "Space") return;
    if (e.type === "keydown") e.preventDefault();

    if (state === "idle") return;

    if (
      e.target.closest(".overlay.screen-active") &&
      !e.target.closest("#gameCanvas")
    ) {
      return;
    }

    flap();
  }

  startBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame();
  });

  restartBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame();
  });

  const gameWrapper = canvas.parentElement;

  function onPlayTap(e) {
    if (state !== "playing") return;
    if (e.target.closest("button")) return;
    e.preventDefault();
    flap();
  }

  gameWrapper.addEventListener("pointerdown", onPlayTap);

  document.addEventListener("keydown", handleFlap);

  window.addEventListener("resize", () => {
    resize();
    if (state === "playing") {
      bird.x = width * 0.25;
    }
  });

  resize();
  resetGame();
  state = "idle";
  loop();
})();
