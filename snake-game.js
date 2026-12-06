(() => {
  "use strict";

  const GRID = 16;
  const BEST_KEY = "dreamIsOverSnakeBest";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  let cell = 0;
  let boardSize = 0;

  function setupCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const cssSize = canvas.clientWidth || canvas.getBoundingClientRect().width || 480;
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    boardSize = cssSize;
    cell = cssSize / GRID;
  }

  setupCanvas();
  window.addEventListener("resize", () => {
    setupCanvas();
    draw(performance.now());
  });

  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const overlay = document.getElementById("game-overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySub = document.getElementById("overlay-sub");
  const overlayButton = document.getElementById("overlay-button");
  const touchControls = document.getElementById("touch-controls");

  const UP = { x: 0, y: -1 };
  const DOWN = { x: 0, y: 1 };
  const LEFT = { x: -1, y: 0 };
  const RIGHT = { x: 1, y: 0 };

  const collectibleSources = [
    "images/snake-head.png",
    "images/snake-body-a.png",
    "images/snake-body-b.png",
    "images/snake-food.png",
  ];
  const collectibles = collectibleSources.map((src) => {
    const img = new Image();
    img.src = src;
    return img;
  });

  const rootStyle = getComputedStyle(document.documentElement);
  const fgColor = rootStyle.getPropertyValue("--lcd-fg").trim() || "#1f2b12";

  let snake, direction, nextDirection, food, foodImage, score, best;
  let state = "idle"; // idle | running | paused | gameover
  let baseInterval = 150;
  let interval = baseInterval;
  let accumulator = 0;
  let lastTime = 0;
  let frameId = null;

  best = Number(localStorage.getItem(BEST_KEY)) || 0;
  bestEl.textContent = String(best);

  function resetState() {
    const startX = Math.floor(GRID / 2);
    const startY = Math.floor(GRID / 2);
    snake = [
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
      { x: startX - 3, y: startY },
    ];
    direction = { ...RIGHT };
    nextDirection = { ...RIGHT };
    score = 0;
    interval = baseInterval;
    accumulator = 0;
    scoreEl.textContent = "0";
    placeFood();
  }

  function placeFood() {
    let candidate;
    do {
      candidate = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      };
    } while (snake.some((seg) => seg.x === candidate.x && seg.y === candidate.y));
    food = candidate;
    foodImage = pickFoodImage();
  }

  function pickFoodImage() {
    if (collectibles.length <= 1) return collectibles[0];
    let next;
    do {
      next = collectibles[Math.floor(Math.random() * collectibles.length)];
    } while (next === foodImage);
    return next;
  }

  function setDirection(dir) {
    if (state !== "running") return;
    if (dir.x === -direction.x && dir.y === -direction.y) return;
    nextDirection = dir;
  }

  const keyMap = {
    ArrowUp: UP,
    ArrowDown: DOWN,
    ArrowLeft: LEFT,
    ArrowRight: RIGHT,
    w: UP,
    s: DOWN,
    a: LEFT,
    d: RIGHT,
    W: UP,
    S: DOWN,
    A: LEFT,
    D: RIGHT,
  };

  window.addEventListener("keydown", (e) => {
    if (e.key === " ") {
      e.preventDefault();
      togglePause();
      return;
    }
    const dir = keyMap[e.key];
    if (dir) {
      e.preventDefault();
      setDirection(dir);
    }
  });

  touchControls.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-dir]");
    if (!btn) return;
    const dirName = btn.dataset.dir;
    const dir = { up: UP, down: DOWN, left: LEFT, right: RIGHT }[dirName];
    if (dir) setDirection(dir);
  });

  overlayButton.addEventListener("click", () => {
    startGame();
  });

  canvas.addEventListener("click", () => {
    if (state === "idle" || state === "gameover") startGame();
  });

  function togglePause() {
    if (state === "running") {
      state = "paused";
      showOverlay("paused", "press space or tap play to continue", false);
      cancelLoop();
    } else if (state === "paused") {
      state = "running";
      hideOverlay();
      lastTime = performance.now();
      loop(lastTime);
    } else if (state === "idle" || state === "gameover") {
      startGame();
    }
  }

  function startGame() {
    resetState();
    state = "running";
    hideOverlay();
    lastTime = performance.now();
    cancelLoop();
    loop(lastTime);
  }

  function endGame() {
    state = "gameover";
    cancelLoop();
    let isNewBest = false;
    if (score > best) {
      best = score;
      isNewBest = true;
      localStorage.setItem(BEST_KEY, String(best));
      bestEl.textContent = String(best);
    }
    showOverlay(
      "the dream is over",
      `score: ${score}${isNewBest && score > 0 ? " — new best!" : ""}`,
      true
    );
  }

  function showOverlay(title, sub, isScoreLine) {
    overlayTitle.textContent = title;
    overlaySub.textContent = sub;
    overlaySub.classList.toggle("game-overlay-score", isScoreLine);
    overlayButton.textContent = state === "paused" ? "resume" : "play again";
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function cancelLoop() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  function step() {
    direction = nextDirection;
    const head = snake[0];
    const newHead = { x: head.x + direction.x, y: head.y + direction.y };

    if (
      newHead.x < 0 ||
      newHead.x >= GRID ||
      newHead.y < 0 ||
      newHead.y >= GRID ||
      snake.some((seg) => seg.x === newHead.x && seg.y === newHead.y)
    ) {
      endGame();
      return;
    }

    snake.unshift(newHead);

    if (newHead.x === food.x && newHead.y === food.y) {
      score += 10;
      scoreEl.textContent = String(score);
      interval = Math.max(70, baseInterval - Math.floor(score / 5) * 4);
      placeFood();
    } else {
      snake.pop();
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, boardSize, boardSize);

    // collectible, gently pulsing, oversized so it reads clearly
    const pulse = 1 + Math.sin(time / 220) * 0.06;
    const fs = cell * 1.4 * pulse;
    const fx = food.x * cell + cell / 2;
    const fy = food.y * cell + cell / 2;
    if (foodImage.complete) {
      ctx.drawImage(foodImage, fx - fs / 2, fy - fs / 2, fs, fs);
    }

    // classic snake body: simple solid squares
    const gap = 1;
    const bodyWidth = cell - gap * 2;
    ctx.fillStyle = fgColor;
    for (let i = snake.length - 1; i >= 0; i -= 1) {
      const seg = snake[i];
      ctx.fillRect(seg.x * cell + gap, seg.y * cell + gap, bodyWidth, bodyWidth);
    }

    const head = snake[0];
    const hx = head.x * cell + cell / 2;
    const hy = head.y * cell + cell / 2;
    const halfHead = bodyWidth / 2;
    const tongueLen = cell * 0.4;
    const forkLen = cell * 0.16;
    const perpX = -direction.y;
    const perpY = direction.x;

    const baseX = hx + direction.x * halfHead;
    const baseY = hy + direction.y * halfHead;
    const tipX = baseX + direction.x * tongueLen;
    const tipY = baseY + direction.y * tongueLen;

    ctx.strokeStyle = fgColor;
    ctx.lineWidth = Math.max(1, cell * 0.07);
    ctx.lineCap = "butt";

    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + direction.x * forkLen + perpX * forkLen, tipY + direction.y * forkLen + perpY * forkLen);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + direction.x * forkLen - perpX * forkLen, tipY + direction.y * forkLen - perpY * forkLen);
    ctx.stroke();
  }

  function loop(time) {
    if (state !== "running") return;
    const delta = time - lastTime;
    lastTime = time;
    accumulator += delta;

    while (accumulator >= interval) {
      step();
      accumulator -= interval;
      if (state !== "running") break;
    }

    if (state === "running") {
      draw(time);
      frameId = requestAnimationFrame(loop);
    } else if (state === "gameover") {
      draw(time);
    }
  }

  resetState();
  draw(0);
})();
