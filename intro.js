"use strict";

// ---------- The loading card, like old software starting up ----------
// It "loads" the songs one by one. The song names and the length are here.
(function () {
  const SONGS = [
    "wishful thinking",
    "salty",
    "epiphany",
    "the dream is over",
    "honeybees",
    "temporary beauty",
    "love will fall in me",
    "crumbs on the floor",
    "hellven",
    "over your shoulder",
    "limited time",
  ];
  const LENGTH_MS = 3800; // the bar
  const END_MS = 900; // the open dome, before the site appears

  const intro = document.querySelector("#intro");
  const forced = new URLSearchParams(location.search).has("intro");
  let seen = false;
  try { seen = sessionStorage.getItem("introSeen") === "yes"; } catch (e) { /* storage blocked */ }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!forced && (seen || calm || location.hash.length > 1)) return;

  const image = document.querySelector("#intro-image");
  const message = document.querySelector("#intro-message");
  const percent = document.querySelector("#intro-percent");
  const fill = document.querySelector("#intro-fill");
  new Image().src = "images/cloche-open-smiling.png";

  intro.hidden = false;
  document.documentElement.classList.add("intro-open");

  // The bar moves in uneven jumps, the way real loading bars did.
  const STEPS = [0, 8, 16, 28, 36, 44, 56, 64, 76, 84, 92, 100];
  const timers = STEPS.map((value, i) => setTimeout(() => {
    percent.textContent = `${value}%`;
    fill.style.width = `${value}%`;
    message.textContent = SONGS[Math.min(i, SONGS.length - 1)];
    if (value === 100) {
      document.querySelector("#intro-loading").textContent = "ready.";
      message.textContent = "the dream is over.";
      image.src = "images/cloche-open-smiling.png";
      timers.push(setTimeout(close, END_MS));
    }
  }, (LENGTH_MS * i) / (STEPS.length - 1)));

  function close() {
    timers.forEach(clearTimeout);
    document.removeEventListener("keydown", close);
    intro.remove();
    document.documentElement.classList.remove("intro-open");
    try { sessionStorage.setItem("introSeen", "yes"); } catch (e) { /* storage blocked */ }
  }

  intro.addEventListener("click", close);
  document.addEventListener("keydown", close);
})();
