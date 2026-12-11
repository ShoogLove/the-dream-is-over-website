"use strict";

const audioPlayer = document.querySelector("#audio-player");
const tracks = [...document.querySelectorAll(".track")];
const illustration = document.querySelector("#album-illustration");
const albumImageButton = document.querySelector(".album-image");
const headlineOver = document.querySelector("#headline-over");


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
const roeeWindow = document.querySelector("#roee-window");
const roeeWindowFrame = roeeWindow.querySelector(".credits-window-frame");
const roeeWindowClose = document.querySelector("#roee-window-close");
const yotamWindow = document.querySelector("#yotam-window");
const yotamWindowFrame = yotamWindow.querySelector(".credits-window-frame");
const yotamWindowClose = document.querySelector("#yotam-window-close");
const bioButton = document.querySelector("#bio-button");
const contactButton = document.querySelector("#contact-button");
const contactWindow = document.querySelector("#contact-window");
const contactWindowFrame = contactWindow.querySelector(".credits-window-frame");
const contactWindowClose = document.querySelector("#contact-window-close");
const contactEmail = document.querySelector("#contact-email");
const contactCopy = document.querySelector("#contact-copy");
const lyricsWindow = document.querySelector("#lyrics-window");
const lyricsWindowFrame = lyricsWindow.querySelector(".credits-window-frame");
const lyricsWindowClose = document.querySelector("#lyrics-window-close");
const lyricsTitle = document.querySelector("#lyrics-title");
const lyricsText = document.querySelector("#lyrics-text");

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
// iPhone: without this, short web sounds (the click, Fred's voice) are muted
// when the silent switch is on, even though the songs still play. "playback"
// makes them behave like music. (Safari 16.4+; other browsers ignore it.)
if (navigator.audioSession) {
  try { navigator.audioSession.type = "playback"; } catch (error) { /* not supported */ }
}

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const clickContext = AudioContextClass ? new AudioContextClass() : null;
let clickBuffer = null;

// ---------- Master volume: music, clicks and Fred together ----------
let masterVolume = 1;
try {
  const saved = parseFloat(localStorage.getItem("masterVolume"));
  if (Number.isFinite(saved)) masterVolume = Math.min(1, Math.max(0, saved));
} catch (error) { /* storage blocked */ }

// Clicks and Fred go through this, so one knob sets them all.
const masterGain = clickContext ? clickContext.createGain() : null;
if (masterGain) {
  masterGain.gain.value = masterVolume;
  masterGain.connect(clickContext.destination);
}

if (clickContext) {
  fetch("audio/click.wav")
    .then((response) => response.arrayBuffer())
    .then((data) => new Promise((resolve, reject) => clickContext.decodeAudioData(data, resolve, reject)))
    .then((buffer) => { clickBuffer = buffer; })
    .catch(() => {});
}

// Wake the sound engine on every touch/press. Browsers start it "suspended",
// and iPhones put it into "interrupted" when a song starts playing; either
// way it must be resumed during a tap or it stays silent.
function wakeSoundEngine() {
  if (clickContext && clickContext.state !== "running") {
    clickContext.resume().catch(() => {});
  }
}
["pointerdown", "touchend", "keydown"].forEach((type) => {
  document.addEventListener(type, wakeSoundEngine, { capture: true, passive: true });
});

// True when the sound engine can play right now.
function soundEngineReady(buffer) {
  wakeSoundEngine();
  return Boolean(clickContext && buffer && clickContext.state === "running");
}

// Backup: play a file the same way the songs play (always allowed on iPhones).
const clickElement = new Audio("audio/click.wav");
clickElement.preload = "auto";

// Plays on every click anywhere on the page, including the music player's buttons.
function playClickSound() {
  if (soundEngineReady(clickBuffer)) {
    const source = clickContext.createBufferSource();
    source.buffer = clickBuffer;
    source.connect(masterGain);
    source.start();
  } else {
    clickElement.currentTime = 0;
    clickElement.volume = masterVolume;
    clickElement.play().catch(() => {});
  }
}

document.addEventListener("click", playClickSound);

function resetTrackButtons() {
  tracks.forEach((track) => {
    track.classList.remove("is-playing");
    track.querySelector(".track-status").textContent = "play";
  });
}

// closedFor: how long the lid stays down (slow for a new song, quick for a click).
function animateCloche(openImage, closedFor = 700) {
  lastHead = openImage;
  clearTimeout(animationTimer);
  illustration.src = "images/cloche-closed.png";

  animationTimer = setTimeout(() => {
    illustration.src = openImage;
  }, closedFor);
}

// Used by the psychedelic mode (switched off below, in the cloche click).
const PSYCHEDELIC_CLICKS = 11;
let headClicks = 0;

// ---------- Clicking the cloche ----------
// Every click: the head says "the dream is over" (the Mac's "Fred" voice,
// recorded into sound files so it sounds the same on every device), and the
// lid lifts on a different face. Clicks alternate between two takes: the
// original, and one with a dramatic pause ("the dream ... is over").
const CLOCHE_HEADS = [
  "images/cloche-open.png",
  "images/cloche-open-smiling.png",
  "images/cloche-open-sunglasses.png",
];
const VOICE_FILES = [
  "audio/voice-the-dream-is-over.m4a",          // 0: original
  "audio/voice-the-dream-is-over-pause.m4a",    // 1: dramatic pause
  "audio/voice-the-dream-is-over-question.m4a", // 2: "the dream is over?" (question mark secret)
];
const CLOCHE_TAKES = 2;     // cloche clicks alternate between takes 0 and 1
const QUESTION_TAKE = 2;
let lastHead = CLOCHE_HEADS[0];
const voiceBuffers = [];
let nextTake = 0;
let voiceSource = null;

if (clickContext) {
  VOICE_FILES.forEach((file, i) => {
    fetch(file)
      .then((response) => response.arrayBuffer())
      .then((data) => new Promise((resolve, reject) => clickContext.decodeAudioData(data, resolve, reject)))
      .then((buffer) => { voiceBuffers[i] = buffer; })
      .catch(() => {});
  });
}

function revealNewHead() {
  const others = CLOCHE_HEADS.filter((head) => head !== lastHead);
  lastHead = others[Math.floor(Math.random() * others.length)];
  animateCloche(lastHead, 150);
}

// Load every face and the closed lid up front, so swaps are instant.
["images/cloche-closed.png", ...CLOCHE_HEADS].forEach((src) => { new Image().src = src; });

// Music plays at the master volume, and quieter while Fred speaks.
let musicDucked = false;
function applyMusicVolume() {
  audioPlayer.volume = masterVolume * (musicDucked ? 0.3 : 1);
}

function duckMusic() {
  musicDucked = true;
  applyMusicVolume();
}

function restoreMusicVolume() {
  musicDucked = false;
  applyMusicVolume();
}

// take: which recording to play; without one, cloche clicks alternate.
function speakLine(take = null) {
  // A new click starts the line over.
  if (voiceSource) {
    voiceSource.onended = null;
    try { voiceSource.stop(); } catch (error) { /* already finished */ }
    voiceSource = null;
  }
  duckMusic();

  if (take === null) {
    take = nextTake;
    nextTake = (nextTake + 1) % CLOCHE_TAKES;
  }
  const voiceBuffer = voiceBuffers[take];

  if (soundEngineReady(voiceBuffer)) {
    const source = clickContext.createBufferSource();
    source.buffer = voiceBuffer;
    source.connect(masterGain);
    source.onended = () => {
      if (voiceSource === source) voiceSource = null;
      restoreMusicVolume();
    };
    source.start();
    voiceSource = source;
  } else {
    // Backup: play the file the same way the songs play.
    const voice = new Audio(VOICE_FILES[take]);
    voice.volume = masterVolume;
    voice.onended = voice.onerror = restoreMusicVolume;
    voice.play().catch(restoreMusicVolume);
  }
}

// On the 3rd click a question mark flies out of the cloche into the headline
// ("the dream is over?") and Fred asks the question.
const CLICKS_TO_REVEAL_MARK = 3;
let clocheClicks = 0;

function throwMarkIntoHeadline() {
  const cloche = albumImageButton.getBoundingClientRect();
  const word = headlineOver.getBoundingClientRect();
  const headline = getComputedStyle(headlineOver);

  mysteryMark.hidden = false;
  Object.assign(mysteryMark.style, {
    position: "absolute",
    margin: "0",
    right: "auto",
    bottom: "auto",
    fontSize: headline.fontSize,
    letterSpacing: headline.letterSpacing,
    lineHeight: "normal",
    pointerEvents: "none",
  });

  // Lands right after "over", starting from the middle of the dish.
  const markWidth = mysteryMark.offsetWidth;
  const markHeight = mysteryMark.offsetHeight;
  const landLeft = word.right + window.scrollX;
  const landTop = word.top + word.height / 2 - markHeight / 2 + window.scrollY;
  const fromX = cloche.left + cloche.width / 2 - markWidth / 2 + window.scrollX - landLeft;
  const fromY = cloche.top + cloche.height * 0.5 + window.scrollY - landTop;

  mysteryMark.style.left = `${landLeft}px`;
  mysteryMark.style.top = `${landTop}px`;
  mysteryMark.style.setProperty("--from-x", `${fromX}px`);
  mysteryMark.style.setProperty("--from-y", `${fromY}px`);
  mysteryMark.classList.add("is-flying-home");

  let landed = false;
  const land = () => {
    if (landed) return;
    landed = true;
    // Becomes part of the headline text, so it stays put when the page resizes.
    const mark = document.createElement("span");
    mark.className = "headline-question";
    mark.textContent = "?";
    headlineOver.after(mark);
    mysteryMark.hidden = true;
    mysteryMark.classList.remove("is-flying-home");
    speakLine(QUESTION_TAKE);
  };
  mysteryMark.addEventListener("animationend", land, { once: true });
  setTimeout(land, 900); // in case animations are off
}

function clocheSurprise() {
  revealNewHead();
  clocheClicks += 1;
  if (clocheClicks === CLICKS_TO_REVEAL_MARK && !document.querySelector(".headline-question")) {
    setTimeout(throwMarkIntoHeadline, 200); // right as the lid lifts
    return; // Fred asks the question when the mark lands, instead of the usual line
  }
  speakLine();
}


albumImageButton.addEventListener("click", () => {
  albumImageButton.classList.add("was-tapped"); // phones: stop the breathing glow hint
  albumImageButton.classList.remove("is-bumped");
  requestAnimationFrame(() => albumImageButton.classList.add("is-bumped"));
  setTimeout(() => albumImageButton.classList.remove("is-bumped"), 100);
  clocheSurprise();

  // Psychedelic mode after 11 clicks is switched off for now.
  // To bring it back, remove the /* and */ around this block.
  /*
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
  */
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

// On phones the open windows move up by the player's height, so the player
// at the bottom never covers them.
function updatePlayerSpace() {
  const space = artPlayer.hidden ? 0 : artPlayerFrame.offsetHeight + 24;
  document.documentElement.style.setProperty("--player-space", `${space}px`);
}
window.addEventListener("resize", updatePlayerSpace);

function showArtPlayer(title) {
  artPlayerTrack.textContent = title.toLowerCase();
  openPopup(artPlayer);
  updatePlayerSpace();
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

// ---------- Seamless playback ----------
// In the last 30 seconds of a song, the next song is downloaded in full and
// kept in memory, so it starts instantly when this one ends.
const PRELOAD_SECONDS = 30;
const preloadedSongs = new Map(); // song file -> in-memory copy (blob: URL)
const preloadingSongs = new Set();

function setPlayerSource(source) {
  audioPlayer.dataset.song = source;
  audioPlayer.src = preloadedSongs.get(source) || source;
}

function preloadSong(source) {
  if (!source || preloadedSongs.has(source) || preloadingSongs.has(source)) return;
  preloadingSongs.add(source);
  fetch(source)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.blob();
    })
    .then((blob) => {
      // Keep memory small: hold only the two most recent songs.
      if (preloadedSongs.size >= 2) {
        const [oldest] = preloadedSongs.keys();
        if (oldest !== audioPlayer.dataset.song) {
          URL.revokeObjectURL(preloadedSongs.get(oldest));
          preloadedSongs.delete(oldest);
        }
      }
      preloadedSongs.set(source, URL.createObjectURL(blob));
    })
    .catch(() => {
      // No problem: the song will just stream normally.
    })
    .finally(() => preloadingSongs.delete(source));
}

audioPlayer.addEventListener("timeupdate", () => {
  if (!activeTrack || !Number.isFinite(audioPlayer.duration)) return;
  if (audioPlayer.duration - audioPlayer.currentTime > PRELOAD_SECONDS) return;
  const next = tracks[(tracks.indexOf(activeTrack) + 1) % tracks.length];
  preloadSong(next.dataset.src);
});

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
  if (!lyricsWindow.hidden) showLyrics(title);
  showArtPlayer(title);
  setSongLink(track);
  updateMediaSession(title);

  if (audioPlayer.dataset.song !== source) {
    setPlayerSource(source);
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

// Before the first song plays, start downloading whichever song someone
// points at or touches, so it's already loading by the time the click lands.
function warmTrack(track) {
  const source = track.dataset.src;
  if (!source || audioPlayer.dataset.song) return;
  audioPlayer.preload = "auto";
  setPlayerSource(source);
}

tracks.forEach((track) => {
  track.addEventListener("click", () => {
    bumpButton(track.querySelector(".track-status"));
    playTrack(track);
  });
  track.addEventListener("pointerenter", () => warmTrack(track));
  track.addEventListener("pointerdown", () => warmTrack(track));
  track.addEventListener("focus", () => warmTrack(track));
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
audioPlayer.addEventListener("loadedmetadata", updateArtPlayerSeek);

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

// ---------- Volume knob ----------
// Turns from -135° (0) to +135° (11), like an amp knob. The setting is remembered.
const knob = document.querySelector("#volume-knob");
const knobBody = document.querySelector("#knob-body");
const KNOB_SWEEP = 270;
const SVG_NS = "http://www.w3.org/2000/svg";

(function drawKnob() {
  const scale = document.querySelector("#knob-scale");
  const grip = document.querySelector("#knob-grip");
  const point = (angle, r) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return [70 + r * Math.cos(rad), 70 + r * Math.sin(rad)];
  };
  const line = (parent, [x1, y1], [x2, y2], cls) => {
    const el = document.createElementNS(SVG_NS, "line");
    Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => el.setAttribute(k, v.toFixed(2)));
    if (cls) el.setAttribute("class", cls);
    parent.appendChild(el);
  };
  // Scale around the knob: numbers 0-11, with small ticks in between.
  for (let i = 0; i <= 22; i++) {
    const angle = -KNOB_SWEEP / 2 + (KNOB_SWEEP * i) / 22;
    const major = i % 2 === 0;
    line(scale, point(angle, 44), point(angle, major ? 50 : 47), major ? "knob-tick is-major" : "knob-tick");
    if (major) {
      const [x, y] = point(angle, 59);
      const text = document.createElementNS(SVG_NS, "text");
      text.setAttribute("x", x.toFixed(2));
      text.setAttribute("y", (y + 3).toFixed(2));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("class", "knob-number");
      text.textContent = String(i / 2);
      scale.appendChild(text);
    }
  }
  // Knurled grip around the edge of the knob.
  for (let i = 0; i < 36; i++) line(grip, point(i * 10, 31), point(i * 10, 37));
})();

function setMasterVolume(value) {
  masterVolume = Math.min(1, Math.max(0, value));
  if (masterGain) masterGain.gain.value = masterVolume;
  applyMusicVolume();
  knobBody.style.transform = `rotate(${-KNOB_SWEEP / 2 + KNOB_SWEEP * masterVolume}deg)`;
  const notch = Math.round(masterVolume * 110) / 10;
  knob.setAttribute("aria-valuenow", String(notch));
  knob.setAttribute("aria-valuetext", masterVolume === 0 ? "off" : `${notch} of 11`);
  try { localStorage.setItem("masterVolume", String(masterVolume)); } catch (error) { /* storage blocked */ }
}
setMasterVolume(masterVolume);

// Drag up (or right) to turn it up, down (or left) to turn it down.
knob.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  knob.focus({ preventScroll: true });
  knob.setPointerCapture(event.pointerId);
  knob.classList.add("is-turning");
  const startY = event.clientY;
  const startX = event.clientX;
  const startVolume = masterVolume;
  const onMove = (moveEvent) => {
    const moved = (startY - moveEvent.clientY) + (moveEvent.clientX - startX);
    setMasterVolume(startVolume + moved / 180);
  };
  const onUp = () => {
    knob.classList.remove("is-turning");
    knob.removeEventListener("pointermove", onMove);
    knob.removeEventListener("pointerup", onUp);
    knob.removeEventListener("pointercancel", onUp);
  };
  knob.addEventListener("pointermove", onMove);
  knob.addEventListener("pointerup", onUp);
  knob.addEventListener("pointercancel", onUp);
});

knob.addEventListener("wheel", (event) => {
  event.preventDefault();
  setMasterVolume(masterVolume - event.deltaY / 600);
}, { passive: false });

knob.addEventListener("keydown", (event) => {
  const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 2, PageDown: -2 }[event.key];
  if (step) setMasterVolume(masterVolume + step / 22);
  else if (event.key === "Home") setMasterVolume(0);
  else if (event.key === "End") setMasterVolume(1);
  else return;
  event.preventDefault();
});

// iPhones and iPads ignore a website's music volume (only their own buttons work),
// so the knob would do nothing there: hide it. Newer iPhones pretend the volume
// changed, so they're recognised by name (iPads on iOS 13+ say "Macintosh" but have touch).
(function hideKnobWhereVolumeIsLocked() {
  const isAppleTouch =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const probe = new Audio();
  probe.volume = 0.5;
  if (isAppleTouch || probe.volume !== 0.5) document.querySelector("#volume-knob-wrap").hidden = true;
})();
makeDraggable(creditsWindow, creditsWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(celloWindow, celloWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(roeeWindow, roeeWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(yotamWindow, yotamWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(lyricsWindow, lyricsWindowFrame, "button, .lyrics-text");
makeDraggable(contactWindow, contactWindowFrame, "button, a");

mysteryWindowClose.addEventListener("click", () => {
  closePopup(mysteryWindow, mysteryWindowFrame);
});

// Credits opens all the credit windows; clicking it again closes them all.
const creditWindows = [
  [creditsWindow, creditsWindowFrame],
  [celloWindow, celloWindowFrame],
  [roeeWindow, roeeWindowFrame],
  [yotamWindow, yotamWindowFrame],
];

creditsButton.addEventListener("click", () => {
  const anyOpen = creditWindows.some(([win]) => !win.hidden);
  creditWindows.forEach(([win, frame]) => {
    if (anyOpen) {
      if (!win.hidden) closePopup(win, frame);
    } else {
      openPopup(win);
    }
  });
});

creditsWindowClose.addEventListener("click", () => {
  closePopup(creditsWindow, creditsWindowFrame);
});

celloWindowClose.addEventListener("click", () => {
  closePopup(celloWindow, celloWindowFrame);
});

roeeWindowClose.addEventListener("click", () => {
  closePopup(roeeWindow, roeeWindowFrame);
});

yotamWindowClose.addEventListener("click", () => {
  closePopup(yotamWindow, yotamWindowFrame);
});

// Lyrics window: shows the playing song's lyrics, or the song list when
// nothing is playing. Words live in lyrics.js.
// Line timings come from lyrics-timing.js: [start, end] in seconds per line.
// Songs without timings just show the words, with no highlighting.
const LYRIC_TIMINGS = typeof LYRIC_TIMES === "object" ? LYRIC_TIMES : {};
let lyricsShownTitle = null;
let lyricLines = [];
let lyricTimes = null;
let activeLyricLine = -1;
let lyricsUserScrollUntil = 0;

function showLyrics(title) {
  lyricsShownTitle = title;
  lyricsTitle.textContent = title.toLowerCase();
  lyricsText.replaceChildren();
  lyricLines = [];
  activeLyricLine = -1;

  const words = (LYRICS[title] || "").trim();
  if (!words) {
    lyricsText.textContent = "lyrics coming soon";
  } else {
    // One paragraph per verse, one span per line.
    words.split(/\n\s*\n/).forEach((verse) => {
      const paragraph = document.createElement("p");
      verse.split("\n").forEach((text) => {
        const line = document.createElement("span");
        line.className = "lyric-line";
        line.textContent = text;
        line.dataset.index = lyricLines.length;
        lyricLines.push(line);
        paragraph.appendChild(line);
      });
      lyricsText.appendChild(paragraph);
    });
  }

  const times = LYRIC_TIMINGS[title];
  lyricTimes = times && times.length === lyricLines.length ? times : null;
  lyricsText.classList.toggle("has-timings", Boolean(lyricTimes));

  lyricsText.scrollTop = 0;
  updateLyricHighlight();
}

// Which line is being sung right now, or -1 between lines.
function currentLyricLine(time) {
  let index = -1;
  for (let i = 0; i < lyricTimes.length; i++) {
    if (time >= lyricTimes[i][0]) index = i;
    else break;
  }
  if (index === -1) return -1;
  const next = lyricTimes[index + 1];
  // Stay lit until the next line, but go dark in long instrumental gaps.
  const until = Math.min(next ? next[0] : Infinity, lyricTimes[index][1] + 1.5);
  return time < until ? index : -1;
}

function updateLyricHighlight() {
  const following =
    lyricTimes &&
    activeTrack &&
    activeTrack.dataset.title === lyricsShownTitle &&
    audioPlayer.currentTime > 0;
  lyricsText.classList.toggle("is-following", Boolean(following));

  const index = following ? currentLyricLine(audioPlayer.currentTime) : -1;
  if (index === activeLyricLine) return;
  if (lyricLines[activeLyricLine]) lyricLines[activeLyricLine].classList.remove("is-active");
  activeLyricLine = index;
  const line = lyricLines[index];
  if (!line) return;
  line.classList.add("is-active");

  // Keep the sung line in the middle, unless someone is scrolling by hand.
  if (performance.now() > lyricsUserScrollUntil) {
    const target = line.offsetTop - lyricsText.clientHeight / 2 + line.offsetHeight / 2;
    lyricsText.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }
}

function lyricsLoop() {
  if (!lyricsWindow.hidden && !lyricsText.hidden) updateLyricHighlight();
  requestAnimationFrame(lyricsLoop);
}
requestAnimationFrame(lyricsLoop);

["wheel", "touchmove", "pointerdown"].forEach((type) => {
  lyricsText.addEventListener(type, () => {
    lyricsUserScrollUntil = performance.now() + 4000;
  }, { passive: true });
});

// Click a line to jump the song there (starts the song if needed).
lyricsText.addEventListener("click", (event) => {
  const line = event.target.closest(".lyric-line");
  if (!line || !lyricTimes) return;
  const start = lyricTimes[Number(line.dataset.index)][0];
  const track = tracks.find((t) => t.dataset.title === lyricsShownTitle);
  if (!track) return;
  lyricsUserScrollUntil = 0;

  const jump = () => { audioPlayer.currentTime = Math.max(0, start - 0.3); };
  if (activeTrack === track) {
    jump();
    if (audioPlayer.paused) playTrack(track, { animate: false });
  } else {
    playTrack(track);
    if (audioPlayer.readyState >= 1) jump();
    else audioPlayer.addEventListener("loadedmetadata", jump, { once: true });
  }
});

// A small lyrics button next to each song opens that song's lyrics.
// Pressing it again for the song already shown closes the window.
tracks.forEach((track) => {
  const row = document.createElement("div");
  row.className = "track-row";
  track.replaceWith(row);
  row.appendChild(track);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "track-lyrics";
  button.setAttribute("aria-label", `Lyrics for ${track.dataset.title}`);
  button.title = "lyrics";
  button.addEventListener("click", () => {
    const title = track.dataset.title;
    if (!lyricsWindow.hidden && lyricsShownTitle === title) {
      closePopup(lyricsWindow, lyricsWindowFrame);
      return;
    }
    showLyrics(title);
    openPopup(lyricsWindow);
  });
  row.appendChild(button);
});

lyricsWindowClose.addEventListener("click", () => {
  closePopup(lyricsWindow, lyricsWindowFrame);
});

// ---------- Bio: goes straight to "more about shoogy" ----------
bioButton.addEventListener("click", () => {
  location.hash = "about";
});

// ---------- Contact window ----------
const emailAddress = `${contactEmail.dataset.user}@${contactEmail.dataset.domain}`;
contactEmail.textContent = emailAddress;
document.querySelector("#contact-write").href =
  `mailto:${emailAddress}?subject=${encodeURIComponent("The Dream Is Over")}`;

contactButton.addEventListener("click", () => {
  if (contactWindow.hidden) openPopup(contactWindow);
  else closePopup(contactWindow, contactWindowFrame);
});

contactWindowClose.addEventListener("click", () => {
  closePopup(contactWindow, contactWindowFrame);
});

contactCopy.addEventListener("click", async () => {
  bumpButton(contactCopy);
  try {
    await navigator.clipboard.writeText(emailAddress);
    contactCopy.textContent = "copied ✓";
  } catch (error) {
    // No clipboard access: select the address so it can be copied by hand.
    const range = document.createRange();
    range.selectNodeContents(contactEmail);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    contactCopy.textContent = "selected";
  }
  setTimeout(() => { contactCopy.textContent = "copy"; }, 2000);
});

artPlayerClose.addEventListener("click", () => {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  resetTrackButtons();
  activeTrack = null;
  setSongLink(null);
  setArtPlayerPlaying(false);
  updateArtPlayerSeek();
  closePopup(artPlayer, artPlayerFrame);
  document.documentElement.style.setProperty("--player-space", "0px");
});

// ---------- Song links: shoogymusic.com/#honeybees ----------
// The address updates while a song plays, so it can be copied and shared.
// Opening a song link gets that song ready in the player (browsers don't
// allow sound to start before the visitor clicks).
function songSlug(track) {
  return track.dataset.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function setSongLink(track) {
  const url = track ? `#${songSlug(track)}` : location.pathname + location.search;
  history.replaceState(null, "", url);
}

function openSongLink() {
  const slug = decodeURIComponent(location.hash.slice(1)).toLowerCase();
  const track = slug && tracks.find((t) => songSlug(t) === slug);
  if (!track || track === activeTrack) return;

  audioPlayer.pause();
  resetTrackButtons();
  setArtPlayerPlaying(false);
  activeTrack = track;
  audioPlayer.preload = "auto";
  setPlayerSource(track.dataset.src);
  showArtPlayer(track.dataset.title);
  updateMediaSession(track.dataset.title);

  const row = track.closest(".track-row") || track;
  row.scrollIntoView({ block: "center" });
  row.classList.add("is-linked");
  row.addEventListener("animationend", () => row.classList.remove("is-linked"));
}


// ---------- Keep the song rows and player in step with the audio ----------
// Covers pausing from outside the page: headphones, lock screen, car.
audioPlayer.addEventListener("pause", () => {
  if (!activeTrack || audioPlayer.ended) return;
  activeTrack.classList.remove("is-playing");
  activeTrack.querySelector(".track-status").textContent = "play";
  setArtPlayerPlaying(false);
});

audioPlayer.addEventListener("play", () => {
  if (!activeTrack) return;
  activeTrack.classList.add("is-playing");
  activeTrack.querySelector(".track-status").textContent = "pause";
  setArtPlayerPlaying(true);
});

// ---------- Lock screen, headphone and car controls ----------
const ALBUM_ART = [
  { src: "images/cover-512.png?v=3", sizes: "512x512", type: "image/png" },
  { src: "images/cover-192.png?v=3", sizes: "192x192", type: "image/png" },
];

function updateMediaSession(title) {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: title.toLowerCase(),
    artist: "shoogy",
    album: "the dream is over",
    artwork: ALBUM_ART,
  });
}

function playNeighbour(step) {
  const index = activeTrack ? tracks.indexOf(activeTrack) : -1;
  playTrack(tracks[(index + step + tracks.length) % tracks.length]);
}

function updatePositionState() {
  if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
  if (!Number.isFinite(audioPlayer.duration)) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: audioPlayer.duration,
      position: Math.min(audioPlayer.currentTime, audioPlayer.duration),
      playbackRate: audioPlayer.playbackRate,
    });
  } catch (error) {
    // Some browsers reject a position while the song is still loading.
  }
}

if ("mediaSession" in navigator) {
  const handlers = {
    play: () => { if (activeTrack && audioPlayer.paused) playTrack(activeTrack, { animate: false }); },
    pause: () => { if (activeTrack && !audioPlayer.paused) playTrack(activeTrack, { animate: false }); },
    nexttrack: () => playNeighbour(1),
    // Like most players: go back to the start first, then to the song before.
    previoustrack: () => {
      if (activeTrack && audioPlayer.currentTime > 3) audioPlayer.currentTime = 0;
      else playNeighbour(-1);
    },
    seekto: (details) => {
      if (Number.isFinite(details.seekTime)) audioPlayer.currentTime = details.seekTime;
      updatePositionState();
    },
  };
  Object.entries(handlers).forEach(([action, handler]) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch (error) {
      // This browser doesn't offer that button.
    }
  });

  audioPlayer.addEventListener("play", () => { navigator.mediaSession.playbackState = "playing"; });
  audioPlayer.addEventListener("pause", () => { navigator.mediaSession.playbackState = "paused"; });
  audioPlayer.addEventListener("loadedmetadata", updatePositionState);
  audioPlayer.addEventListener("seeked", updatePositionState);
  audioPlayer.addEventListener("play", updatePositionState);
}

// ---------- "More about shoogy" page: shoogymusic.com/#about ----------
// (#press also still works, for links already sent out.)
const ABOUT_LINKS = ["#about", "#press"];
const pressRoom = document.querySelector("#press-room");

function openPressRoom() {
  pressRoom.hidden = false;
  pressRoom.scrollTop = 0;
  document.body.classList.add("press-open");
  requestAnimationFrame(() => pressRoom.classList.add("is-visible"));
}

function closePressRoom() {
  if (pressRoom.hidden) return;
  pressRoom.classList.remove("is-visible");
  document.body.classList.remove("press-open");
  setTimeout(() => { pressRoom.hidden = true; }, 300);
  if (ABOUT_LINKS.includes(location.hash.toLowerCase())) setSongLink(activeTrack);
}

function checkPressLink() {
  if (ABOUT_LINKS.includes(location.hash.toLowerCase())) {
    openPressRoom();
  } else {
    closePressRoom();
    openSongLink(); // e.g. a song name clicked in the press room
  }
}

window.addEventListener("hashchange", checkPressLink);
document.querySelector("#press-close").addEventListener("click", closePressRoom);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closePressRoom();
});

checkPressLink();

// Last, once everything above is set up: open a shared song link.
openSongLink();
