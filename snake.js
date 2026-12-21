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
  const START_MS = 150; // time per step at the start
  const FASTEST_MS = 75;
  const BEST_KEY = "shoogSnakeBest2"; // renamed once to start everyone's best from 0
  try { localStorage.removeItem("shoogSnakeBest"); } catch (error) { /* private mode */ }
  // "The Dream Is Over" already sped up to 1.75x (faster and higher, like a tape running fast),
  // made from the master from 0:16.85, one loop before the singing comes in. It opens with a
  // 0.3 s tape spin-up (slow and low, speeding up into the song), baked into the file. It
  // plays at normal speed, so the browser never has to change it.
  const SONG = "audio/snake-song.m4a?v=4";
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
  let mine = -1; // the row you just added, drawn highlighted
  const nameForm = document.querySelector("#snake-name");
  const nameInput = document.querySelector("#snake-name-input");
  const nameSkip = document.querySelector("#snake-name-skip");

  function loadBoard() {
    return fetch(`${SCORES_URL}?select=name,score&order=score.desc,created_at.asc&limit=${BOARD_SIZE}`, {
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
      headers: { apikey: SCORES_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name, score: saved }),
    })
      .then(() => loadBoard())
      .then(() => {
        mine = board ? board.findIndex((row) => row.name === name && row.score === saved) : -1;
        draw();
      })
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
    startButton.style.top = `${(y / size) * 100}%`;
    startButton.hidden = false;
  }

  function drawMessage() {
    ctx.fillStyle = "rgba(1, 8, 106, 0.78)";
    ctx.fillRect(0, 0, size, size);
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
    tapeStop();
    sayItsOver();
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
    if (!host.src) { host.src = "audio/snake-host.m4a"; host.load(); }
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
      a.src = "audio/snake-eat.m4a?v=6";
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
  // If the album or the TV starts, the game's song makes way.
  document.addEventListener("play", (event) => {
    if (event.target !== song && event.target !== host && !crunches.includes(event.target) && !song.paused) {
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
  const enterKey = document.querySelector("#snake-enter");
  enterKey.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    pressLook(enterKey);
    if (!nameForm.hidden) { // saves the name
      if (nameInput.value.trim()) nameForm.requestSubmit();
      else nameInput.focus();
      return;
    }
    wakeSound();
    if (state === "playing") pause();
    else if (state === "paused") play();
  });

  // ---------- the window ----------
  function open() {
    wakeSound();
    loadBoard();
    openPopup(win);
    requestAnimationFrame(() => {
      fitCanvas();
      if (state === "playing") pause();
      if (state !== "paused") {
        state = "ready";
        reset();
      }
      draw();
    });
  }
  function close() {
    closeNameForm();
    startButton.hidden = true;
    if (state === "playing") pause();
    stopSong();
    closePopup(win, frame);
  }

  button.addEventListener("click", () => (win.hidden ? open() : close()));
  closeButton.addEventListener("click", close);
  makeDraggable(win, frame, "button, canvas");
  window.addEventListener("resize", () => {
    if (win.hidden) return;
    fitCanvas();
    draw();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });

  showScore();
})();
