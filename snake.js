// ShoogSnake: a plain snake game in a window, like on the Nokia 3310. The snake eats the
// album cover in 8 bit (shoogy's head on a platter under a lifted cloche). While you play, "the dream is over"
// runs at 1.75x; when you crash, the tape slows down and stops and the radio host
// (the same voice as on the TV) says "the dream... is over".
(() => {
  "use strict";

  const win = document.querySelector("#snake-window");
  if (!win) return;
  const frame = win.querySelector(".credits-window-frame");
  const button = document.querySelector("#snake-button");
  const closeButton = document.querySelector("#snake-window-close");
  const canvas = document.querySelector("#snake-canvas");
  const scoreLabel = document.querySelector("#snake-score");
  const ctx = canvas.getContext("2d");

  const CELLS = 15; // the board is 15 x 15
  const START_MS = 185; // time per step at the start
  const FASTEST_MS = 100;
  const BEST_KEY = "shoogSnakeBest2"; // renamed once to start everyone's best from 0
  try { localStorage.removeItem("shoogSnakeBest"); } catch (error) { /* private mode */ }
  // "The Dream Is Over" already sped up to 1.75x (faster and higher, like a tape running fast),
  // made from the master from 0:16.85, one loop before the singing comes in. It opens with a
  // 0.3 s tape spin-up (slow and low, speeding up into the song), baked into the file. It
  // plays at normal speed, so the browser never has to change it.
  const SONG = "audio/snake-song.m4a?v=5";
  const TITLE = "audio/snake-title.m4a?v=3"; // the start screen's 8-bit Salty (see "title music")
  const SONG_SPEED = 1;
  const SONG_FROM = 0; // a new game: with the spin-up
  const SONG_LOOP_FROM = 0.3; // when the song comes round again: straight in, no spin-up

  // ---------- the food ----------
  // The album cover in 8 bit: shoogy's head on a platter, the cloche lifted above it
  // (images/snake-dish.png, 192 x 192, scaled down smoothly so the face keeps its detail).
  const dish = new Image();
  dish.src = "images/snake-dish.png";
  dish.addEventListener("load", () => { if (!win.hidden) draw(); });

  // ---------- board ----------
  let size = 0;
  let cell = 0;
  function fitCanvas() {
    const css = canvas.clientWidth || 324;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(css * dpr);
    canvas.height = Math.round(css * dpr);
    ctx.setTransform(canvas.width / css, 0, 0, canvas.height / css, 0, 0);
    size = css;
    cell = css / CELLS;
  }

  // ---------- game ----------
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };
  let snake = [];
  let dir = "right";
  let queue = [];
  // ---------- high scores, shared by everyone (Supabase table "snake_scores") ----------
  // The table is made once with setup/snake-scores.sql. Until it exists, or if Supabase
  // can't be reached, the game simply works without the board.
  const SCORES_URL = "https://fsagdldefllmwrlnehqi.supabase.co/rest/v1/snake_scores";
  const SCORES_KEY = "sb_publishable_CYEY4dx_Ow28vrvi1uSqgQ_uN3FTpgJ"; // public by design
  const NAME_KEY = "shoogSnakeName";
  const BOARD_SIZE = 10; // a score has to make the top 10 to ask for a name
  const SHOWN = 5; // how many are drawn on the board
  let board = null; // [{ name, score }], best first; null = no board
  let mine = -1; // the row you just added, drawn highlighted (its place on the board)
  const nameForm = document.querySelector("#snake-name");
  const nameInput = document.querySelector("#snake-name-input");
  const nameSkip = document.querySelector("#snake-name-skip");

  function loadBoard() {
    return fetch(`${SCORES_URL}?select=id,name,score&order=score.desc,created_at.asc&limit=${BOARD_SIZE}`, {
      headers: { apikey: SCORES_KEY },
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((rows) => {
        board = Array.isArray(rows) ? rows : null;
        if (!win.hidden && state !== "playing") draw();
      })
      .catch(() => { board = null; });
  }
  const makesTheBoard = (n) =>
    board !== null && n > 0 && (board.length < BOARD_SIZE || n > board[board.length - 1].score);
  const cleanName = (text) =>
    text.toLowerCase().replace(/[^a-z0-9 ._-]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);

  let cursorOn = true;
  let cursorTimer = 0;
  function askForName() {
    nameInput.value = localStorage.getItem(NAME_KEY) || "";
    nameForm.hidden = false;
    nameInput.focus();
    const end = nameInput.value.length;
    try { nameInput.setSelectionRange(end, end); } catch (error) { /* fine */ }
    cursorOn = true;
    clearInterval(cursorTimer);
    cursorTimer = setInterval(() => {
      cursorOn = !cursorOn;
      if (!win.hidden && state === "over") draw();
    }, 450);
  }
  function closeNameForm() {
    if (nameForm.hidden) return;
    clearInterval(cursorTimer);
    nameForm.hidden = true;
    if (!win.hidden && state === "over") draw();
    if (document.activeElement === nameInput) nameInput.blur();
  }
  nameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = cleanName(nameInput.value);
    if (!name) { nameInput.focus(); return; }
    try { localStorage.setItem(NAME_KEY, name); } catch (error) { /* private mode */ }
    const saved = score;
    closeNameForm();
    fetch(SCORES_URL, {
      method: "POST",
      headers: { apikey: SCORES_KEY, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ name, score: saved }),
    })
      // the new row's id, so a tie with an older row of the same name and score
      // still highlights the one you just added
      .then((r) => (r.ok ? r.json().then((rows) => (rows && rows[0] ? rows[0].id : null), () => null) : false))
      .then((id) => loadBoard().then(() => {
        mine = -1;
        if (board && id !== false) { // false: the save failed, so nothing is yours
          board.forEach((row, i) => {
            if (id != null ? row.id === id : row.name === name && row.score === saved) mine = i; // else the newest match
          });
        }
        draw();
      }))
      .catch(() => {});
  });
  nameSkip.addEventListener("click", closeNameForm);
  ["focus", "blur"].forEach((type) => nameInput.addEventListener(type, () => {
    if (!win.hidden && state === "over" && !nameForm.hidden) draw();
  }));
  nameInput.addEventListener("input", () => {
    const clean = nameInput.value.toLowerCase().replace(/[^a-z0-9 ._-]/g, "").replace(/^\s+/, "");
    if (clean !== nameInput.value) nameInput.value = clean;
    cursorOn = true;
    if (!win.hidden && state === "over") draw();
  });
  nameInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeNameForm(); }
  });

  let food = null;
  let score = 0;
  let best = Number(localStorage.getItem(BEST_KEY)) || 0;
  let state = "ready"; // ready | playing | paused | over
  let stepMs = START_MS;
  let lastStep = 0;
  let loop = 0;

  function reset() {
    const mid = Math.floor(CELLS / 2);
    snake = [[mid, mid], [mid - 1, mid], [mid - 2, mid]];
    dir = "right";
    queue = [];
    score = 0;
    stepMs = START_MS;
    placeFood();
    showScore();
  }

  function placeFood() {
    const free = [];
    // never next to a wall, so the whole picture (cloche and platter) fits around it
    for (let x = 1; x < CELLS - 1; x++) {
      for (let y = 1; y < CELLS - 1; y++) {
        if (!snake.some(([sx, sy]) => sx === x && sy === y)) free.push([x, y]);
      }
    }
    food = free[Math.floor(Math.random() * free.length)];
  }

  function showScore() {
    scoreLabel.textContent = `score ${score} · best ${best}`;
  }

  function turn(next) {
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (next === last || next === OPPOSITE[last] || queue.length > 2) return;
    queue.push(next);
  }

  function step() {
    if (queue.length) dir = queue.shift();
    const [dx, dy] = DIRS[dir];
    const head = [snake[0][0] + dx, snake[0][1] + dy];
    const eats = head[0] === food[0] && head[1] === food[1];
    const body = eats ? snake : snake.slice(0, -1); // the tail moves away unless it grows
    const crashed = head[0] < 0 || head[1] < 0 || head[0] >= CELLS || head[1] >= CELLS
      || body.some(([x, y]) => x === head[0] && y === head[1]);
    if (crashed) {
      gameOver();
      return;
    }
    snake.unshift(head);
    if (eats) {
      score += 1;
      bip();
      lightsFlash("eat");
      stepMs = Math.max(FASTEST_MS, stepMs - 3);
      showScore();
      placeFood();
    } else {
      snake.pop();
    }
  }

  function draw() {
    if (state === "playing") startButton.hidden = true;
    ctx.fillStyle = "#01086a";
    ctx.fillRect(0, 0, size, size);
    // a faint dotted grid, like squared paper
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    for (let x = 1; x < CELLS; x++) {
      for (let y = 1; y < CELLS; y++) ctx.fillRect(x * cell - 0.5, y * cell - 0.5, 1, 1);
    }
    if (food && dish.complete && dish.naturalWidth) {
      // about two squares big, so you can see it's you. The face sits exactly on the square
      // the snake eats (the face is at 50% across and 61.5% down the picture).
      const big = cell * 2;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(dish, food[0] * cell + cell / 2 - big * 0.5, food[1] * cell + cell / 2 - big * 0.615, big, big);
    }
    // the snake, like on the Nokia 3310: a solid pixel band, a head with an eye, a pointed tail
    for (let i = snake.length - 1; i >= 0; i--) drawPiece(i);
    if (state !== "playing") drawMessage();
  }

  // Each square of the snake is an 8 x 8 pixel piece. Pieces are drawn for a snake going
  // right and turned to face the real direction.
  const PIECE_HEAD = [
    "........",
    "..XXXXX.",
    "XXXXX.XX",
    "XXXXXXXX",
    "XXXXXXXX",
    "XXXXXXX.",
    "..XXXXX.",
    "........",
  ];
  const PIECE_HEAD_OPEN = [ // the mouth opens when the dish is right in front
    "........",
    "..XXXXX.",
    "XXXXX.XX",
    "XXXXXXX.",
    "XXXXXX..",
    "XXXXXXX.",
    "..XXXXX.",
    "........",
  ];
  const PIECE_TAIL = [
    "........",
    "........",
    "....XXXX",
    "..XXXXXX",
    "..XXXXXX",
    "....XXXX",
    "........",
    "........",
  ];
  const NAME_OF = (dx, dy) => (dx === 1 ? "right" : dx === -1 ? "left" : dy === 1 ? "down" : "up");
  // (x, y) in a piece drawn facing right -> where it lands when facing `facing`
  function turnPixel(x, y, facing) {
    if (facing === "left") return [7 - x, y];
    if (facing === "up") return [y, 7 - x];
    if (facing === "down") return [7 - y, x];
    return [x, y];
  }
  function drawPixels(on, gx, gy) {
    const px = cell / 8;
    const gap = px > 3 ? px * 0.18 : 0; // the little gaps between the pixels of an old screen
    ctx.fillStyle = "#eef0ff";
    on.forEach(([x, y]) => ctx.fillRect(gx * cell + x * px + gap / 2, gy * cell + y * px + gap / 2, px - gap, px - gap));
  }
  function drawPiece(i) {
    const [x, y] = snake[i];
    const on = [];
    const pattern = (rows, facing) => rows.forEach((row, ry) => {
      for (let rx = 0; rx < 8; rx++) if (row[rx] === "X") on.push(turnPixel(rx, ry, facing));
    });
    if (i === 0) {
      const [dx, dy] = DIRS[dir];
      const front = [x + dx, y + dy];
      const open = food && front[0] === food[0] && front[1] === food[1];
      pattern(open ? PIECE_HEAD_OPEN : PIECE_HEAD, dir);
    } else if (i === snake.length - 1) {
      const [nx, ny] = snake[i - 1];
      pattern(PIECE_TAIL, NAME_OF(nx - x, ny - y));
    } else {
      // the body: a solid band, four pixels wide, joined to the pieces before and after it
      for (let py = 2; py <= 5; py++) {
        for (let px = 2; px <= 5; px++) on.push([px, py]);
      }
      [snake[i - 1], snake[i + 1]].forEach(([nx, ny]) => {
        const side = NAME_OF(nx - x, ny - y);
        for (let a = 2; a <= 5; a++) {
          for (let b = 0; b <= 1; b++) {
            if (side === "right") on.push([6 + b, a]);
            if (side === "left") on.push([b, a]);
            if (side === "down") on.push([a, 6 + b]);
            if (side === "up") on.push([a, b]);
          }
        }
      });
    }
    drawPixels(on, x, y);
  }

  const startButton = document.querySelector("#snake-start");
  startButton.addEventListener("click", () => {
    wakeSound();
    play();
  });
  // shows the start button at a height on the board (y in canvas pixels), or hides it
  function placeStart(y, label) {
    if (y === null) { startButton.hidden = true; return; }
    startButton.textContent = label;
    startButton.classList.toggle("is-blinking", state === "ready"); // "press start", arcade style
    startButton.style.top = `${(y / size) * 100}%`;
    startButton.hidden = false;
  }

  function drawMessage() {
    // before the first game: the snake plays by itself, dimmed, behind the start button
    ctx.fillStyle = state === "ready" ? "rgba(1, 8, 106, 0.55)" : "rgba(1, 8, 106, 0.78)";
    ctx.fillRect(0, 0, size, size);
    if (state === "ready") { placeStart(size / 2, "start"); return; }
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const font = getComputedStyle(document.body).fontFamily;
    const touch = window.matchMedia("(hover: none)").matches;
    const big = `${Math.round(size / 13)}px ${font}`;
    const small = `${Math.round(size / 26)}px ${font}`;
    const naming = state === "over" && !nameForm.hidden;
    const withBoard = state !== "paused" && !naming && board && board.length > 0;
    const top = withBoard ? size * 0.22 : naming ? size * 0.3 : size / 2 - size * 0.06; // make room
    if (state === "over") {
      ctx.font = big;
      ctx.fillText("the dream is over", size / 2, top);
      ctx.font = small;
      ctx.fillText(`${nameForm.hidden ? "score" : "new high score"} ${score}`, size / 2, top + size * 0.1);
      if (!nameForm.hidden) drawNameLine(top + size * 0.195, small, touch);
      placeStart(naming ? null : top + size * 0.2, "play again");
    } else {
      ctx.font = big;
      ctx.fillText(state === "paused" ? "paused" : "shoogsnake", size / 2, top);
      ctx.font = small;
      ctx.fillText(touch ? "arrows to steer" : "space to play · arrows to steer", size / 2, top + size * 0.09);
      placeStart(top + size * 0.19, state === "paused" ? "resume" : "start");
    }
    if (withBoard) drawBoard(size * 0.52, small);
  }

  // the name you're typing, arcade style: the letters, a blinking cursor, a line under them
  function drawNameLine(y, small, touch) {
    const typed = nameInput.value;
    const mid = size * 0.425; // the middle of the typing area, left of the enter button
    ctx.font = `${Math.round(size / 18)}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.textAlign = "center";
    if (typed) {
      ctx.fillStyle = "#ffffff";
      const cursor = cursorOn ? "_" : " ";
      ctx.fillText(typed + cursor, mid + ctx.measureText("_").width / 2, y);
    } else {
      ctx.fillStyle = cursorOn ? "#ffffff" : "rgba(255, 255, 255, 0)";
      ctx.fillText("_", mid, y);
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillRect(size * 0.22, y + size * 0.035, size * 0.41, Math.max(1, size / 400));
    ctx.font = small;
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    // phones only open the keyboard on a tap, so ask for one until it's open
    const typing = document.activeElement === nameInput;
    const hint = !touch ? "esc to skip" : typing ? "" : "tap the line to type your name";
    ctx.fillText(hint, size / 2, y + size * 0.1);
  }

  function drawBoard(y, small) {
    ctx.font = small;
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.textAlign = "center";
    ctx.fillText("high scores", size / 2, y);
    const row = size * 0.062;
    board.slice(0, SHOWN).forEach((entry, i) => {
      const ry = y + row * (i + 1.4);
      if (i === mine) { // the one you just added
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(size * 0.2, ry - row / 2, size * 0.6, row);
        ctx.fillStyle = "#01086a";
      } else {
        ctx.fillStyle = "#ffffff";
      }
      ctx.textAlign = "left";
      ctx.fillText(`${i + 1}. ${entry.name}`, size * 0.23, ry);
      ctx.textAlign = "right";
      ctx.fillText(String(entry.score), size * 0.77, ry);
    });
    ctx.textAlign = "center";
  }

  function tick(now) {
    loop = 0;
    if (state !== "playing") return;
    if (now - lastStep >= stepMs) {
      lastStep = now;
      step();
      draw();
    }
    if (state === "playing") loop = requestAnimationFrame(tick);
  }

  function play() {
    const resume = state === "paused";
    if (state === "over" || state === "ready") reset();
    cancelAnimationFrame(demoLoop);
    stopTitle();
    state = "playing";
    startSong(resume);
    lastStep = performance.now();
    draw();
    cancelAnimationFrame(loop);
    loop = requestAnimationFrame(tick);
  }

  function pause() {
    if (state !== "playing") return;
    state = "paused";
    clearInterval(tapeTimer);
    song.pause();
    draw();
  }

  function gameOver() {
    state = "over";
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (error) { /* private mode */ }
    }
    showScore();
    mine = -1;
    if (makesTheBoard(score)) askForName(); // straight away, with "the dream is over"
    draw();
    lightsFlash("over");
    tapeStop();
    sayItsOver();
  }

  // ---------- attract mode ----------
  // Before the first game the snake plays by itself behind the start button, like an arcade
  // cabinet waiting for a coin. It heads for the dish but never into a corner it can't get out
  // of, and starts over when it gets long. No sound, no score.
  const DEMO_MS = 145;
  const DEMO_LONGEST = 24;
  let demoLoop = 0;
  let demoLast = 0;

  function demoDish() { // its own name, so the tests that pick where the dish goes don't see it
    const free = [];
    for (let x = 1; x < CELLS - 1; x++) {
      for (let y = 1; y < CELLS - 1; y++) {
        if (!snake.some(([sx, sy]) => sx === x && sy === y)) free.push([x, y]);
      }
    }
    food = free[Math.floor(Math.random() * free.length)];
  }

  function demoReset() {
    const mid = Math.floor(CELLS / 2);
    snake = [[mid, mid], [mid - 1, mid], [mid - 2, mid]];
    dir = "right";
    queue = [];
    demoDish();
  }

  // how many squares the head could still reach from here
  function room(head, body) {
    const taken = new Set(body.map(([x, y]) => x * CELLS + y));
    const seen = new Set([head[0] * CELLS + head[1]]);
    const todo = [head];
    while (todo.length) {
      const [x, y] = todo.pop();
      Object.values(DIRS).forEach(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        const key = nx * CELLS + ny;
        if (nx < 0 || ny < 0 || nx >= CELLS || ny >= CELLS || taken.has(key) || seen.has(key)) return;
        seen.add(key);
        todo.push([nx, ny]);
      });
    }
    return seen.size;
  }

  function demoStep() {
    let pick = null;
    Object.keys(DIRS).forEach((name) => {
      if (name === OPPOSITE[dir]) return;
      const [dx, dy] = DIRS[name];
      const head = [snake[0][0] + dx, snake[0][1] + dy];
      const eats = head[0] === food[0] && head[1] === food[1];
      const body = eats ? snake : snake.slice(0, -1);
      if (head[0] < 0 || head[1] < 0 || head[0] >= CELLS || head[1] >= CELLS
        || body.some(([x, y]) => x === head[0] && y === head[1])) return;
      const space = room(head, body);
      const option = {
        name,
        safe: space > snake.length,
        space,
        far: Math.abs(head[0] - food[0]) + Math.abs(head[1] - food[1]),
      };
      const better = !pick
        || (option.safe && !pick.safe)
        || (option.safe === pick.safe && (option.safe ? option.far < pick.far : option.space > pick.space));
      if (better) pick = option;
    });
    if (!pick) { demoReset(); return; }
    dir = pick.name;
    const [dx, dy] = DIRS[dir];
    const head = [snake[0][0] + dx, snake[0][1] + dy];
    snake.unshift(head);
    if (head[0] === food[0] && head[1] === food[1]) {
      if (snake.length >= DEMO_LONGEST) demoReset();
      else demoDish();
    } else {
      snake.pop();
    }
  }

  function demoTick(now) {
    demoLoop = 0;
    if (state !== "ready" || win.hidden) return;
    if (now - demoLast >= DEMO_MS) {
      demoLast = now;
      demoStep();
      draw();
    }
    demoLoop = requestAnimationFrame(demoTick);
  }

  function startDemo() {
    cancelAnimationFrame(demoLoop);
    demoReset();
    demoLast = performance.now();
    demoLoop = requestAnimationFrame(demoTick);
  }

  // ---------- arcade lights ----------
  // A row of round bulbs runs around the board, just outside it, like the sign on an arcade
  // cabinet or a cinema. They dance
  // through a few patterns, a few seconds each, all the time the window is open. Unlit bulbs
  // stay faintly visible, like real ones. Eating flashes them all; crashing blinks them.
  const lights = document.createElement("canvas");
  lights.className = "snake-lights";
  lights.setAttribute("aria-hidden", "true");
  canvas.parentElement.append(lights);
  const lctx = lights.getContext("2d");
  const LIGHT_PAD = 24; // css px the bulb canvas sticks out past the board on each side
  const BULB_OUT = 11; // how far outside the board's edge the bulbs sit
  const BULB = 9; // bulb size, css px
  const BULB_GAP = 17; // from one bulb to the next
  const BULB_GLOW = 6;
  const LIGHT_MS = 130;
  const PATTERN_TICKS = 36; // about 4 seconds each
  const stillLights = window.matchMedia("(prefers-reduced-motion: reduce)");
  let bulbs = []; // [x, y] of each bulb, clockwise from the top left corner
  let lightsWide = 0;
  let lightsTimer = 0;
  let lightTick = 0;
  let pattern = 0;
  let flash = null; // { kind, until }

  function placeBulbs() {
    const wide = lights.clientWidth;
    if (!wide || wide === lightsWide) return;
    lightsWide = wide;
    const dpr = window.devicePixelRatio || 1;
    lights.width = Math.round(wide * dpr);
    lights.height = Math.round(wide * dpr);
    lctx.setTransform(lights.width / wide, 0, 0, lights.height / wide, 0, 0);
    // the bulbs' centres run round the board, a little outside it
    const lo = LIGHT_PAD + 0.5 - BULB_OUT;
    const hi = wide - LIGHT_PAD - 0.5 + BULB_OUT;
    const per = Math.max(4, Math.round((hi - lo) / BULB_GAP));
    const step = (hi - lo) / per;
    bulbs = [];
    for (let i = 0; i < per; i++) bulbs.push([lo + i * step, lo]); // top, going right
    for (let i = 0; i < per; i++) bulbs.push([hi, lo + i * step]); // right, going down
    for (let i = 0; i < per; i++) bulbs.push([hi - i * step, hi]); // bottom, going left
    for (let i = 0; i < per; i++) bulbs.push([lo, hi - i * step]); // left, going up
  }

  // is bulb i lit at tick t? one function per dance
  const DANCES = [
    (i, t) => (i + t) % 3 === 0, // chase: every third bulb, running round
    (i, t) => (i + Math.floor(t / 3)) % 2 === 0, // alternate: odd and even swap, like a sign
    (i, t, n) => { // fill up round the board, then empty again
      const at = t % (n * 2 / 3 | 0);
      const reach = at * 3;
      return reach < n ? i < reach : i >= reach - n;
    },
    (i, t, n) => { // two comets with tails, chasing each other
      const head = (t * 2) % n;
      const back = (i - head + n) % n;
      const back2 = (i - (head + n / 2) + n) % n;
      return back > n - 6 || back2 > n - 6;
    },
    (i, t, n) => { // from the middle of each side out to the corners and back
      const side = n / 4;
      const along = i % side;
      const fromMiddle = Math.abs(along - side / 2);
      const wave = Math.abs((t % (side)) - side / 2);
      return Math.abs(fromMiddle - wave) < 1.5;
    },
    (i, t) => Math.floor(t / 3) % 2 === 0, // all together, on and off
  ];

  function lightsFlash(kind) {
    flash = { kind, until: lightTick + (kind === "eat" ? 3 : 9) };
  }

  function drawLights() {
    placeBulbs();
    const n = bulbs.length;
    if (!n) return;
    const wide = lightsWide;
    lctx.clearRect(0, 0, wide, wide);
    const t = lightTick;
    let lit;
    if (stillLights.matches) lit = (i) => i % 2 === 0;
    else if (flash && t < flash.until) lit = flash.kind === "eat" ? () => true : () => (t % 3) !== 2 && Math.floor(t / 1.5) % 2 === 0;
    else {
      flash = null;
      const dance = DANCES[pattern % DANCES.length];
      lit = (i) => dance(i, t, n);
    }
    bulbs.forEach(([x, y], i) => {
      const on = lit(i);
      lctx.fillStyle = on ? "#ffffff" : "rgba(255, 255, 255, 0.14)";
      lctx.shadowColor = on ? "rgba(255, 255, 255, 0.9)" : "transparent";
      lctx.shadowBlur = on ? BULB_GLOW : 0;
      lctx.beginPath();
      lctx.arc(x, y, BULB / 2, 0, Math.PI * 2);
      lctx.fill();
    });
    lctx.shadowBlur = 0;
  }

  function lightsOn() {
    clearInterval(lightsTimer);
    lightsWide = 0;
    drawLights();
    lightsTimer = setInterval(() => {
      if (document.hidden) return;
      lightTick += 1;
      if (lightTick % PATTERN_TICKS === 0) pattern += 1;
      drawLights();
    }, LIGHT_MS);
  }

  function lightsOff() {
    clearInterval(lightsTimer);
    lightsTimer = 0;
  }

  // ---------- the song, sped up ----------
  const song = new Audio();
  song.preload = "none";
  song.addEventListener("ended", () => {
    if (state !== "playing") return;
    song.currentTime = SONG_LOOP_FROM;
    song.play().catch(() => {});
  });
  let tapeTimer = 0;
  function startSong(resume) {
    clearInterval(tapeTimer);
    if (!song.src) song.src = SONG;
    if (!host.src) { host.src = "audio/snake-host.m4a?v=2"; host.load(); }
    wakeSound();
    stopHost();
    song.preservesPitch = false; // faster AND higher, like a tape running fast
    song.mozPreservesPitch = false;
    song.webkitPreservesPitch = false;
    song.defaultPlaybackRate = SONG_SPEED; // Safari falls back to this whenever it reloads the file
    song.playbackRate = SONG_SPEED;
    // the album and the TV go quiet while you play
    if (typeof audioPlayer !== "undefined" && !audioPlayer.paused) audioPlayer.pause();
    const tv = document.querySelector("#tv-video");
    if (tv && !tv.paused) tv.pause();
    if (resume) {
      song.play().catch(() => {});
      return;
    }
    // a new game: from one loop before the singing
    if (song.readyState >= 1) song.currentTime = SONG_FROM;
    else song.addEventListener("loadedmetadata", () => { song.currentTime = SONG_FROM; }, { once: true });
    song.playbackRate = SONG_SPEED;
    song.play().catch(() => {});
  }
  // whenever the song (re)starts during a game, make sure it's at the game's speed
  song.addEventListener("playing", () => {
    if (state !== "playing") return;
    song.preservesPitch = false;
    song.mozPreservesPitch = false;
    song.webkitPreservesPitch = false;
    if (song.playbackRate !== SONG_SPEED) song.playbackRate = SONG_SPEED;
  });
  function tapeStop() { // the tape slows down and stops
    clearInterval(tapeTimer);
    let rate = SONG_SPEED;
    tapeTimer = setInterval(() => {
      rate -= 0.085;
      if (rate <= 0.32) {
        clearInterval(tapeTimer);
        song.pause();
        return;
      }
      song.playbackRate = rate;
    }, 70);
  }
  // The eating sound: a crunch (audio/snake-eat.m4a), played from three small audio players,
  // so it starts the instant the snake eats.
  // Three copies, so quick bites in a row don't cut each other off. Each one is played
  // silently once on a click or key press, because Safari only lets a page start a sound
  // by itself after that.
  const crunches = [0, 1, 2].map(() => {
    const a = new Audio();
    a.preload = "auto";
    return a;
  });
  let crunchNext = 0;
  let crunchReady = false;
  let dipTimer = 0;
  function wakeSound() {
    if (crunchReady) return;
    crunchReady = true;
    crunches.forEach((a) => {
      a.src = "audio/snake-eat.m4a?v=7";
      // silent twice over (muted and volume 0); it only gets its sound back when the snake eats
      a.muted = true;
      a.volume = 0;
      const p = a.play();
      const done = () => { a.pause(); a.currentTime = 0; };
      if (p && p.then) p.then(done, () => { crunchReady = false; });
      else done();
    });
  }
  function bip() {
    const a = crunches[crunchNext];
    crunchNext = (crunchNext + 1) % crunches.length;
    a.currentTime = 0;
    a.muted = false;
    a.volume = 1;
    a.play().catch(() => {});
    // the song dips for a moment so the bite cuts through (phones ignore this; that's fine)
    song.volume = 0.7;
    clearTimeout(dipTimer);
    dipTimer = setTimeout(() => { song.volume = 1; }, 260);
  }

  // The radio host, when you crash (audio/snake-host.m4a: the TV host's voice).
  const host = new Audio();
  host.preload = "none";
  let hostTimer = 0;
  function sayItsOver() {
    clearTimeout(hostTimer);
    hostTimer = setTimeout(() => {
      if (state !== "over" || win.hidden) return;
      host.currentTime = 0;
      host.play().catch(() => {});
    }, 250); // just after the tape starts slowing down
  }
  function stopHost() {
    clearTimeout(hostTimer);
    host.pause();
  }

  function stopSong() {
    clearInterval(tapeTimer);
    song.pause();
    stopHost();
  }

  // ---------- title music ----------
  // On the opening screen: the chorus of "Salty" as 8-bit game music (a Game Boy square
  // wave lead, arpeggio chords, triangle bass, noise drums), looping until you press start.
  // The file is the loop three times over, so the tiny gap where an audio file restarts
  // only comes every minute and a half.
  const album = document.querySelector("#audio-player");
  const title = new Audio();
  title.preload = "none";
  title.loop = true;
  function startTitle() {
    if (!title.src) title.src = TITLE;
    if (album && !album.paused) album.pause();
    const tv = document.querySelector("#tv-video");
    if (tv && !tv.paused) tv.pause();
    try { title.currentTime = 0; } catch (error) { /* not loaded yet: it starts at 0 anyway */ }
    title.play().catch(() => {});
  }
  // the loading page fetches these in the background once the album's songs are in (script.js)
  window.addEventListener("warm-extras", () => {
    // straight into the players that will play them
    if (!title.src) { title.preload = "auto"; title.src = TITLE; }
    if (!song.src) { song.preload = "auto"; song.src = SONG; }
  }, { once: true });
  function stopTitle() {
    title.pause();
  }
  // the album or the TV starting quiets the title music too
  document.addEventListener("play", (event) => {
    if (event.target === album || event.target.tagName === "VIDEO") stopTitle();
  }, true);
  // If the album or the TV starts, the game's song makes way.
  document.addEventListener("play", (event) => {
    if (event.target !== song && event.target !== host && event.target !== title && !crunches.includes(event.target) && !song.paused) {
      pause();
      stopSong();
    }
  }, true);

  // ---------- controls ----------
  const KEYS = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right",
  };
  document.addEventListener("keydown", (event) => {
    if (!win.hidden) wakeSound();
    if (win.hidden || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest && event.target.closest("input, textarea, .snake-name")) return;
    if (!nameForm.hidden) return;
    if (KEYS[event.key]) {
      event.preventDefault();
      if (state !== "playing") play();
      turn(KEYS[event.key]);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (state === "playing") pause();
      else play();
    } else if (event.key === "Escape") {
      close();
    }
  });

  let touchStart = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (!nameForm.hidden) { // a tap away from the name line skips it; the next tap plays
      closeNameForm();
      return;
    }
    wakeSound();
    touchStart = state === "playing" ? [event.clientX, event.clientY] : null;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!touchStart || state !== "playing") return;
    const dx = event.clientX - touchStart[0];
    const dy = event.clientY - touchStart[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    touchStart = [event.clientX, event.clientY]; // keep swiping to keep steering
  });
  const endTouch = () => { touchStart = null; };
  canvas.addEventListener("pointerup", endTouch);
  canvas.addEventListener("pointercancel", endTouch);
  canvas.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false });

  // ---------- on-screen keys (phones and tablets only; hidden by CSS elsewhere) ----------
  function pressLook(key) {
    key.classList.add("is-pressed");
    setTimeout(() => key.classList.remove("is-pressed"), 120);
  }
  document.querySelectorAll(".snake-key[data-dir]").forEach((key) => {
    key.addEventListener("pointerdown", (event) => {
      event.preventDefault(); // no zoom, no focus ring, no delay
      pressLook(key);
      if (state !== "playing") return; // the start button starts the game
      turn(key.dataset.dir);
    });
  });
  // ---------- the window ----------
  function open() {
    sectionOpening("snake"); // the other sections close
    wakeSound();
    // the opening screen gets its music right away, inside the click (phones only allow
    // sound that starts there); a paused game keeps quiet until you resume
    if (state !== "paused" && state !== "playing") startTitle();
    // fetch the game song while the start screen is up, so it plays the moment you press start
    if (!song.src) { song.preload = "auto"; song.src = SONG; song.load(); }
    loadBoard();
    openPopup(win);
    requestAnimationFrame(() => {
      fitCanvas();
      if (state === "playing") pause();
      if (state !== "paused") {
        state = "ready";
        reset();
        startDemo();
      }
      draw();
      lightsOn();
    });
  }
  function close() {
    closeNameForm();
    startButton.hidden = true;
    if (state === "playing") pause();
    stopSong();
    stopTitle();
    lightsOff();
    closePopup(win, frame);
  }

  button.addEventListener("click", () => (win.hidden ? open() : close()));
  closeButton.addEventListener("click", close);
  window.addEventListener("section-open", ({ detail }) => { if (detail !== "snake" && !win.hidden) close(); });
  makeDraggable(win, frame, "button, canvas");
  window.addEventListener("resize", () => {
    if (win.hidden) return;
    fitCanvas();
    draw();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pause();
      stopTitle();
    } else if (!win.hidden && state === "ready" && title.src && title.paused && (!album || album.paused)) {
      title.play().catch(() => {}); // back on the tab: the title music carries on
    }
  });

  showScore();
})();
