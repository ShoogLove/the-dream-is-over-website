// Spinning head for the credits window.
//
// Default (data-frames="0"): the head drawing spins around like a card.
//
// Works for every element with class "head-turn" on the page.
// data-ext (optional): file type of the drawings, "png" (default) or "jpg".
//
// Optional: for hand-drawn turnaround art, put the drawings in
// images/head-turn/ as 01.png, 02.png, 03.png ... and set data-frames
// on #head-turn to how many there are. Visitors can drag to turn it.
//
// data-angles (optional): the angle each drawing shows, in degrees, e.g.
// "0,45,70,...". The head then turns at a steady speed even when the
// drawings aren't evenly spaced. Without it they're assumed evenly spaced.

document.querySelectorAll(".head-turn").forEach((el) => {

  const count = parseInt(el.dataset.frames, 10) || 0;

  if (count < 2) {
    const img = document.createElement("img");
    img.src = el.dataset.placeholder;
    img.alt = "";
    img.draggable = false;
    el.appendChild(img);
    el.classList.add("is-placeholder");
    return;
  }

  // Stack all frames and show one at a time, so swapping never flickers.
  const frames = [];
  for (let i = 1; i <= count; i++) {
    const img = document.createElement("img");
    img.src = `${el.dataset.folder}${String(i).padStart(2, "0")}.${el.dataset.ext || "png"}`;
    img.alt = "";
    img.draggable = false;
    img.style.visibility = i === 1 ? "visible" : "hidden";
    el.appendChild(img);
    frames.push(img);
  }

  const FULL_TURN_MS = 3000; // one full spin when turning on its own
  const DEGREES_PER_PIXEL = 1.5; // how far a drag turns the head
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const given = (el.dataset.angles || "").split(",").map(Number).filter((n) => !Number.isNaN(n));
  const angles = given.length === count ? given : frames.map((_, i) => (360 * i) / count);

  let angle = 0; // current rotation in degrees
  let shown = 0;
  let dragging = false;
  let lastX = 0;
  let lastTime = performance.now();

  // Show the drawing whose angle is closest to the current rotation.
  const show = () => {
    const a = ((angle % 360) + 360) % 360;
    let index = 0;
    let best = Infinity;
    angles.forEach((frameAngle, i) => {
      const diff = Math.abs(((a - frameAngle + 540) % 360) - 180);
      if (diff < best) { best = diff; index = i; }
    });
    if (index === shown) return;
    frames[shown].style.visibility = "hidden";
    frames[index].style.visibility = "visible";
    shown = index;
  };

  const tick = (now) => {
    const elapsed = now - lastTime;
    lastTime = now;
    // Only spin while the credits window is open and nobody is dragging.
    if (!dragging && !reduceMotion && el.offsetParent !== null) {
      angle += (elapsed / FULL_TURN_MS) * 360;
      show();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  el.addEventListener("pointerdown", (event) => {
    dragging = true;
    lastX = event.clientX;
    el.classList.add("is-grabbing");
    el.setPointerCapture(event.pointerId);
  });

  el.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    angle -= (event.clientX - lastX) * DEGREES_PER_PIXEL;
    lastX = event.clientX;
    show();
  });

  const stop = () => {
    dragging = false;
    el.classList.remove("is-grabbing");
  };
  el.addEventListener("pointerup", stop);
  el.addEventListener("pointercancel", stop);
});
