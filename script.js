"use strict";

const audioPlayer = document.querySelector("#audio-player");
const tracks = [...document.querySelectorAll(".track")];
const illustration = document.querySelector("#album-illustration");
const albumImageButton = document.querySelector(".album-image");
const headlineOver = document.querySelector("#headline-over");
const lyricsContent = document.querySelector("#lyrics-content");

const menuButtons = document.querySelectorAll("[data-panel]");
const panels = document.querySelectorAll(".info-panel");
const closeButtons = document.querySelectorAll(".close-panel");

const artPlayer = document.querySelector("#art-player");
const artPlayerTrack = document.querySelector("#art-player-track");
const artPlayerPlayButton = document.querySelector("#art-player-play");
const artPlayerShuffleButton = document.querySelector("#art-player-shuffle");
const artPlayerSeek = document.querySelector("#art-player-seek");
const artPlayerSeekFill = document.querySelector("#art-player-seek-fill");
const artPlayerSeekHandle = document.querySelector("#art-player-seek-handle");
const artPlayerTime = document.querySelector("#art-player-time");
const artPlayerFrame = document.querySelector(".art-player-frame");
const artPlayerClose = document.querySelector("#art-player-close");

const creditsButton = document.querySelector("#credits-button");
const creditsWindow = document.querySelector("#credits-window");
const creditsWindowFrame = document.querySelector(".credits-window-frame");
const creditsWindowClose = document.querySelector("#credits-window-close");
const celloWindow = document.querySelector("#cello-window");
const celloWindowFrame = celloWindow.querySelector(".credits-window-frame");
const celloWindowClose = document.querySelector("#cello-window-close");

const mysteryMark = document.querySelector("#mystery-mark");
const mysteryWindow = document.querySelector("#mystery-window");
const mysteryWindowFrame = document.querySelector(".mystery-window-frame");
const mysteryWindowClose = document.querySelector("#mystery-window-close");

let activeTrack = null;
let animationTimer = null;

const foldCursorImage = document.createElement("img");
foldCursorImage.src = "images/cursor-glove-fold.png";
foldCursorImage.alt = "";
foldCursorImage.className = "click-fold-cursor";
foldCursorImage.draggable = false;
document.body.appendChild(foldCursorImage);

const FOLD_CURSOR_HOTSPOT = { x: 9, y: 0 };
let cursorFoldTimer = null;
let suppressNextClickFold = false;

function playCursorFold(event) {
  if (suppressNextClickFold) {
    suppressNextClickFold = false;
    return;
  }

  clearTimeout(cursorFoldTimer);

  foldCursorImage.style.left = `${event.clientX - FOLD_CURSOR_HOTSPOT.x}px`;
  foldCursorImage.style.top = `${event.clientY - FOLD_CURSOR_HOTSPOT.y}px`;
  foldCursorImage.classList.add("is-active");
  document.documentElement.classList.add("cursor-hidden");

  cursorFoldTimer = setTimeout(() => {
    foldCursorImage.classList.remove("is-active");
    document.documentElement.classList.remove("cursor-hidden");
  }, 260);
}

document.addEventListener("click", playCursorFold);

// Click sound through the Web Audio API: the sound is loaded and decoded once,
// so every click plays instantly (a new <audio> element per click lags, especially on Safari/iPhone).
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const clickContext = AudioContextClass ? new AudioContextClass() : null;
let clickBuffer = null;

if (clickContext) {
  fetch("audio/click.wav")
    .then((response) => response.arrayBuffer())
    .then((data) => new Promise((resolve, reject) => clickContext.decodeAudioData(data, resolve, reject)))
    .then((buffer) => { clickBuffer = buffer; })
    .catch(() => {});
}

// Plays on every click anywhere on the page, including the music player's buttons.
function playClickSound() {
  if (clickContext && clickBuffer) {
    if (clickContext.state === "suspended") clickContext.resume();
    const source = clickContext.createBufferSource();
    source.buffer = clickBuffer;
    source.connect(clickContext.destination);
    source.start();
  } else {
    new Audio("audio/click.wav").play().catch(() => {});
  }
}

document.addEventListener("click", playClickSound);

const lyrics = {
  "Wishful Thinking": "Add lyrics here.",
  "Salty": "Add lyrics here.",
  "Epiphany": "Add lyrics here.",
  "The Dream Is Over": "Add lyrics here.",
  "HoneyBees": "Add lyrics here.",
  "Temporary Beauty": "Add lyrics here.",
  "Love Will Fall In Me": "Add lyrics here.",
  "Crumbs On the Floor": "Add lyrics here.",
  "HellVen": "Add lyrics here.",
  "Over Your Shoulder": "Add lyrics here.",
  "Limited Time": "Add lyrics here."
};

function resetTrackButtons() {
  tracks.forEach((track) => {
    track.classList.remove("is-playing");
    track.querySelector(".track-status").textContent = "play";
  });
}

function animateCloche(openImage) {
  clearTimeout(animationTimer);
  illustration.src = "images/cloche-closed.png";

  animationTimer = setTimeout(() => {
    illustration.src = openImage;
  }, 700);
}

const PSYCHEDELIC_CLICKS = 11;
let headClicks = 0;

albumImageButton.addEventListener("click", () => {
  albumImageButton.classList.remove("is-bumped");
  requestAnimationFrame(() => albumImageButton.classList.add("is-bumped"));
  setTimeout(() => albumImageButton.classList.remove("is-bumped"), 100);

  if (document.documentElement.classList.contains("psychedelic")) {
    document.documentElement.classList.remove("psychedelic");
    headClicks = 0;
    return;
  }

  headClicks += 1;

  if (headClicks >= PSYCHEDELIC_CLICKS) {
    document.documentElement.classList.add("psychedelic");
    headClicks = 0;
  }
});

function openPopup(container) {
  if (container.hidden) {
    container.hidden = false;
    requestAnimationFrame(() => container.classList.add("is-visible"));
  }
}

function closePopup(container, frame) {
  container.classList.remove("is-visible");
  frame.addEventListener(
    "transitionend",
    () => {
      container.hidden = true;
    },
    { once: true }
  );
}

function showArtPlayer(title) {
  artPlayerTrack.textContent = title.toLowerCase();
  openPopup(artPlayer);
}

function setArtPlayerPlaying(isPlaying) {
  artPlayer.classList.toggle("is-playing", isPlaying);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }

  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = String(totalSeconds % 60).padStart(2, "0");

  return `${minutes}:${remainingSeconds}`;
}

function updateArtPlayerSeek() {
  const ratio = audioPlayer.duration
    ? audioPlayer.currentTime / audioPlayer.duration
    : 0;

  artPlayerSeekFill.style.width = `${ratio * 100}%`;
  artPlayerSeekHandle.style.left = `${ratio * 100}%`;
  artPlayerTime.textContent = `${formatTime(audioPlayer.currentTime)} / ${formatTime(audioPlayer.duration)}`;
}

async function playTrack(track, { animate = true } = {}) {
  const source = track.dataset.src;
  const title = track.dataset.title;

  if (!source || !title) {
    console.error("Track information is missing.");
    return;
  }

  if (activeTrack === track && !audioPlayer.paused) {
    audioPlayer.pause();
    track.classList.remove("is-playing");
    track.querySelector(".track-status").textContent = "play";
    setArtPlayerPlaying(false);
    return;
  }

  resetTrackButtons();
  if (animate) {
    animateCloche(track.dataset.openImage || "images/cloche-open.png");
  }

  activeTrack = track;
  track.classList.add("is-playing");
  track.querySelector(".track-status").textContent = "pause";
  lyricsContent.textContent = lyrics[title] ?? "Lyrics not added yet.";
  showArtPlayer(title);

  if (audioPlayer.getAttribute("src") !== source) {
    audioPlayer.src = source;
  }

  try {
    // Start right away; the cloche animation plays at the same time.
    await audioPlayer.play();
    setArtPlayerPlaying(true);
  } catch (error) {
    console.error("Audio playback failed:", error);
    resetTrackButtons();
    setArtPlayerPlaying(false);
  }
}

tracks.forEach((track) => {
  track.addEventListener("click", () => playTrack(track));
});

document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || !activeTrack) {
    return;
  }

  event.preventDefault();
  playTrack(activeTrack);
});

audioPlayer.addEventListener("ended", () => {
  const finishedTrack = activeTrack;
  resetTrackButtons();
  setArtPlayerPlaying(false);
  updateArtPlayerSeek();

  if (finishedTrack) {
    const nextIndex = (tracks.indexOf(finishedTrack) + 1) % tracks.length;
    playTrack(tracks[nextIndex]);
  }
});

audioPlayer.addEventListener("timeupdate", updateArtPlayerSeek);

function bumpButton(button) {
  button.classList.remove("is-bumped");
  requestAnimationFrame(() => button.classList.add("is-bumped"));
  setTimeout(() => button.classList.remove("is-bumped"), 150);
}

artPlayerPlayButton.addEventListener("click", () => {
  bumpButton(artPlayerPlayButton);
  if (activeTrack) {
    playTrack(activeTrack, { animate: false });
  }
});

artPlayerShuffleButton.addEventListener("click", () => {
  bumpButton(artPlayerShuffleButton);

  const otherTracks = tracks.filter((track) => track !== activeTrack);
  const pool = otherTracks.length > 0 ? otherTracks : tracks;
  const randomTrack = pool[Math.floor(Math.random() * pool.length)];

  playTrack(randomTrack);
});

function seekToPointerEvent(event) {
  if (!activeTrack || !audioPlayer.duration) {
    return;
  }

  const rect = artPlayerSeek.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  audioPlayer.currentTime = ratio * audioPlayer.duration;
  updateArtPlayerSeek();
}

artPlayerSeek.addEventListener("pointerdown", (event) => {
  seekToPointerEvent(event);

  const onMove = (moveEvent) => seekToPointerEvent(moveEvent);
  const onUp = () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
  };

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
});

function makeDraggable(container, frame, excludeSelector) {
  frame.addEventListener("pointerdown", (event) => {
    if (excludeSelector && event.target.closest(excludeSelector)) {
      return;
    }

    const startRect = container.getBoundingClientRect();
    const pointerStartX = event.clientX;
    const pointerStartY = event.clientY;

    container.style.transform = "none";
    container.style.left = `${startRect.left}px`;
    container.style.top = `${startRect.top}px`;
    container.style.bottom = "auto";

    let moved = false;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - pointerStartX;
      const dy = moveEvent.clientY - pointerStartY;

      if (!moved && Math.hypot(dx, dy) > 3) {
        moved = true;
      }

      const maxLeft = window.innerWidth - startRect.width;
      const maxTop = window.innerHeight - startRect.height;

      container.style.left = `${Math.min(maxLeft, Math.max(0, startRect.left + dx))}px`;
      container.style.top = `${Math.min(maxTop, Math.max(0, startRect.top + dy))}px`;
    };

    const onUp = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);

      // A drag ends with a click event on release — skip the fold-hand cursor
      // for that one click so moving the player doesn't flash the second image.
      if (moved) {
        suppressNextClickFold = true;
        setTimeout(() => { suppressNextClickFold = false; }, 400);
      }
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  });
}

makeDraggable(artPlayer, artPlayerFrame, ".art-player-btn, .art-player-seek, .art-player-close");
makeDraggable(creditsWindow, creditsWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(celloWindow, celloWindowFrame, ".credits-window-close, .head-turn");

mysteryMark.addEventListener("pointerdown", (event) => {
  const startRect = mysteryMark.getBoundingClientRect();
  const startLeft = startRect.left + window.scrollX;
  const startTop = startRect.top + window.scrollY;
  const pointerStartX = event.pageX;
  const pointerStartY = event.pageY;

  mysteryMark.classList.add("is-dragging");
  mysteryMark.style.position = "absolute";
  mysteryMark.style.right = "auto";
  mysteryMark.style.bottom = "auto";
  mysteryMark.style.margin = "0";
  mysteryMark.style.left = `${startLeft}px`;
  mysteryMark.style.top = `${startTop}px`;

  const onMove = (moveEvent) => {
    const dx = moveEvent.pageX - pointerStartX;
    const dy = moveEvent.pageY - pointerStartY;

    mysteryMark.style.left = `${startLeft + dx}px`;
    mysteryMark.style.top = `${startTop + dy}px`;
  };

  const onUp = () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    mysteryMark.classList.remove("is-dragging");

    const markRect = mysteryMark.getBoundingClientRect();
    const markCenterX = markRect.left + markRect.width / 2;
    const markCenterY = markRect.top + markRect.height / 2;
    const wordRect = headlineOver.getBoundingClientRect();
    const margin = 24;

    const isOnWord =
      markCenterX >= wordRect.left - margin &&
      markCenterX <= wordRect.right + margin &&
      markCenterY >= wordRect.top - margin &&
      markCenterY <= wordRect.bottom + margin;

    if (isOnWord) {
      openPopup(mysteryWindow);
    }
  };

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
});

mysteryWindowClose.addEventListener("click", () => {
  closePopup(mysteryWindow, mysteryWindowFrame);
});

menuButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selectedPanel = document.querySelector(`#${button.dataset.panel}`);

    panels.forEach((panel) => {
      panel.hidden = panel !== selectedPanel;
    });
  });
});

closeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    button.closest(".info-panel").hidden = true;
  });
});

creditsButton.addEventListener("click", () => {
  openPopup(creditsWindow);
  openPopup(celloWindow);
});

creditsWindowClose.addEventListener("click", () => {
  closePopup(creditsWindow, creditsWindowFrame);
});

celloWindowClose.addEventListener("click", () => {
  closePopup(celloWindow, celloWindowFrame);
});

artPlayerClose.addEventListener("click", () => {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  resetTrackButtons();
  activeTrack = null;
  setArtPlayerPlaying(false);
  updateArtPlayerSeek();
  closePopup(artPlayer, artPlayerFrame);
});
