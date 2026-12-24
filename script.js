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
foldCursorImage.src = "images/cursor-glove-fold-90.png";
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
    source.connect(clickContext.destination);
    source.start();
  } else {
    clickElement.currentTime = 0;
    clickElement.play().catch(() => {});
  }
}

document.addEventListener("click", playClickSound);

// "play" swaps to "pause" at once, with no effect, like on an old web page.
function setStatus(track, word) {
  track.querySelector(".track-status").textContent = word;
}

function resetTrackButtons() {
  tracks.forEach((track) => {
    track.classList.remove("is-playing");
    setStatus(track, "play");
  });
}

// closedFor: how long the lid stays down (slow for a new song, quick for a click).
function animateCloche(openImage, closedFor = 700) {
  lastHead = openImage;
  clearTimeout(animationTimer);
  illustration.src = "images/cloche-closed.webp";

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
  "images/cloche-open.webp",
  "images/cloche-open-smiling.webp",
  "images/cloche-open-sunglasses.webp",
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
["images/cloche-closed.webp", ...CLOCHE_HEADS].forEach((src) => { new Image().src = src; });

// Music gets quieter while Fred speaks.
let musicDucked = false;
function applyMusicVolume() {
  audioPlayer.volume = musicDucked ? 0.3 : 1;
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
    source.connect(clickContext.destination);
    source.onended = () => {
      if (voiceSource === source) voiceSource = null;
      restoreMusicVolume();
    };
    source.start();
    voiceSource = source;
  } else {
    // Backup: play the file the same way the songs play.
    const voice = new Audio(VOICE_FILES[take]);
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

// The window that was opened or touched last sits on top.
let topWindow = 60;
function bringToFront(container) {
  if (container === artPlayer || Number(container.style.zIndex) === topWindow) return;
  if (topWindow >= 180) { // start the count again, keeping the order
    const open = [...document.querySelectorAll(".credits-window, .mystery-window, .press-room")];
    open.sort((a, b) => a.style.zIndex - b.style.zIndex);
    topWindow = 60;
    open.forEach((win) => { win.style.zIndex = ++topWindow; });
  }
  container.style.zIndex = ++topWindow;
}

function openPopup(container) {
  if (container.hidden) {
    bringToFront(container);
    // A window you open goes over the cookie box (on phones it covered the TV's buttons).
    document.querySelector(".cookie-notice")?.classList.add("behind-windows");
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
  // With two columns the player sits under the drawing, so nothing has to make room for it.
  const beside = window.matchMedia("(min-width: 1000px)").matches;
  const space = artPlayer.hidden || beside ? 0 : artPlayerFrame.offsetHeight + 24;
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
  updateTabTitle();
}

// The browser tab says what's playing: a song, or the TV channel.
const TAB_TITLE = document.title;
function updateTabTitle() {
  const tv = document.querySelector("#tv-window");
  const tvClip = document.querySelector("#tv-video");
  if (tv && tvClip && !tv.hidden && (!tvClip.paused || tvSnowFrame)) { // the snow between channels counts as on
    const channel = document.querySelector("#tv-channel");
    document.title = `▶ tv ${channel.textContent} · ${channel.dataset.song || ""} — shoogy`;
  }
  else if (activeTrack && !audioPlayer.paused) document.title = `▶ ${activeTrack.dataset.title.toLowerCase()} — shoogy`;
  else document.title = TAB_TITLE;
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
    setStatus(track, "play");
    setArtPlayerPlaying(false);
    return;
  }

  resetTrackButtons();
  if (animate) {
    animateCloche(track.dataset.openImage || "images/cloche-open.webp");
  }

  activeTrack = track;
  track.classList.add("is-playing");
  setStatus(track, "pause");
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

// While the intro plays, fetch the first seconds of every song. The browser keeps
// them, so any song starts the moment it's clicked instead of after a short wait.
const SONG_START_BYTES = 393215; // about 12 seconds of each song
function warmSongStarts() {
  if (navigator.connection && navigator.connection.saveData) return;
  const songs = [...tracks].filter((track) => track.dataset.src).map((track) =>
    fetch(track.dataset.src, { headers: { Range: `bytes=0-${SONG_START_BYTES}` } })
      .then((response) => response.arrayBuffer())
      .catch(() => {})); // no problem: that song just starts the normal way
  // Then, once the songs are in, the snake's music and the TV's first channel, quietly in the
  // background, so they start the moment they're opened. The snake fetches its own (snake.js).
  Promise.all(songs).then(() => {
    window.dispatchEvent(new Event("warm-extras"));
    [tvFile(1, "jpg"), "audio/tv-clip-01.m4a?v=4"].forEach(warmFile);
    // sound and video files are fetched by players, the same way the TV will ask for them
    // (the server keeps a separate copy for each way of asking)
    tvStatic.preload = "auto";
    tvStaticSounds.forEach((sound) => { sound.preload = "auto"; });
    warmMedia("video", tvFile(1, "mp4"));
    warmMedia("audio", tvVoiceFile(1));
  });
}
function warmFile(url) {
  fetch(url, { priority: "low" }).then((response) => response.arrayBuffer()).catch(() => {});
}
const warmPlayers = []; // kept, so the browser doesn't drop them half-way
function warmMedia(kind, url) {
  const player = document.createElement(kind);
  player.muted = true;
  player.preload = "auto";
  player.src = url;
  warmPlayers.push(player);
}
if (document.readyState === "complete") warmSongStarts();
else window.addEventListener("load", warmSongStarts, { once: true });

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

makeDraggable(creditsWindow, creditsWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(celloWindow, celloWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(roeeWindow, roeeWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(yotamWindow, yotamWindowFrame, ".credits-window-close, .head-turn");
makeDraggable(lyricsWindow, lyricsWindowFrame, "button, .lyrics-text");
makeDraggable(contactWindow, contactWindowFrame, "button, a");

mysteryWindowClose.addEventListener("click", () => {
  closePopup(mysteryWindow, mysteryWindowFrame);
});

// One section at a time: opening bio, credits, tv, contact or snake closes the others.
// Each section listens for "section-open" and closes itself when another one opens.
function sectionOpening(name) {
  window.dispatchEvent(new CustomEvent("section-open", { detail: name }));
}
window.addEventListener("section-open", ({ detail }) => {
  if (detail !== "bio") closePressRoom();
  if (detail !== "credits") creditWindows.forEach(([win, frame]) => { if (!win.hidden) closePopup(win, frame); });
  if (detail !== "tv" && !tvWindow.hidden) closeTv();
  if (detail !== "contact" && !contactWindow.hidden) closePopup(contactWindow, contactWindowFrame);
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
  if (!anyOpen) sectionOpening("credits");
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
  button.dataset.hint = "lyrics";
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
  if (pressRoom.hidden) location.hash = "about";
  else closePressRoom();
});

// ---------- Contact window ----------
const emailAddress = `${contactEmail.dataset.user}@${contactEmail.dataset.domain}`;
contactEmail.textContent = emailAddress;
document.querySelector("#contact-write").href =
  `mailto:${emailAddress}?subject=${encodeURIComponent("The Dream Is Over")}`;

contactButton.addEventListener("click", () => {
  if (contactWindow.hidden) { sectionOpening("contact"); openPopup(contactWindow); }
  else closePopup(contactWindow, contactWindowFrame);
});

contactWindowClose.addEventListener("click", () => {
  closePopup(contactWindow, contactWindowFrame);
});

// ---------- TV: clips of shoogy singing ----------
// Channels are videos/tv-01.mp4 … tv-07.mp4 (each with a .jpg still), in this order.
// "start" is the second of the album song where the clip begins, so the clip's
// time plus "start" finds the right line in TV_SUBTITLES.
// Only one sound at a time: the TV pauses the album, and the album pauses the TV.
// TV subtitles: what is sung in each clip, as [start, end, words] in seconds of the
// album song. Timed from the vocal track; repeats the lyrics window leaves out are here too.
const TV_SUBTITLES = {
  "Salty": [
    [134.97, 138.44, "I guess it was a dream"],
    [138.82, 141.92, "On the paper"],
    [143.55, 150.22, "Tales of wounded clouds"],
    [151.28, 157.65, "We’re chasing letters"],
    [159.01, 163.32, "Before we come back to the ground"],
    [174.27, 183.75, "Before we come back to the ground"],
  ],
  "The Dream Is Over": [
    [20.58, 22.80, "The dream is over"],
    [28.89, 30.82, "The dream is over"],
    [36.22, 41.30, "One day you left - was there a sign?"],
    [43.85, 49.54, "The last to leave is turning off the lights"],
    [53.78, 55.90, "The dream is over"],
  ],
  "Wishful Thinking": [
    [131.46, 135.96, "Wishful thinking is a fleeting crime"],
    [136.66, 139.41, "Robbing my time"],
    [139.46, 142.31, "Leaving no sign"],
    [142.90, 145.11, "You’ll play the thief"],
    [145.16, 147.23, "And I will play the blind"],
    [147.28, 150.33, "And if you’re stealing my mind"],
    [150.38, 154.08, "Let me see what you find"],
  ],
  "Epiphany": [
    [8.52, 11.48, "You call it God - I call it pain"],
    [11.66, 15.69, "And you said - “I think it’s magic you just can’t explain”"],
    [15.74, 21.90, "I said - “Baby, this is nature, the only magic I know is you”"],
    [25.10, 28.20, "Now empty bottles are spinning my head,"],
    [28.28, 32.21, "I said - “All my favorite artists are dead”"],
    [32.26, 38.00, "You said, “Hold on, my baby you haven’t heard me singing in bed”"],
    [41.22, 43.89, "Wait,"],
    [44.46, 46.72, "Before it’s too late."],
    [48.08, 51.30, "If it feels like an epiphany,"],
    [52.74, 55.40, "It doesn't mean it’s a symphony."],
    [57.77, 60.60, "Wait,"],
    [60.84, 62.90, "Before it’s too late."],
    [64.64, 67.70, "If it feels like an epiphany,"],
    [69.29, 72.20, "It doesn't mean it’s a symphony."],
  ],
  "Love Will Fall In Me": [
    [170.21, 174.20, "Again and again, and I fuck it all over again"],
    [176.69, 180.10, "Again and again, and I fuck it all over again"],
    [207.06, 208.70, "All over again"],
    [211.24, 214.30, "Again and again, all over again"],
  ],
};

const TV_CHANNELS = [ // ordered so the same song never comes twice in a row
  { song: "Salty", start: 135.89 },
  { song: "Epiphany", start: 8.06 },
  { song: "Love Will Fall In Me", start: 170.50 },
  { song: "The Dream Is Over", start: 16.93 },
  { song: "Wishful Thinking", start: 129.81 },
  { song: "Love Will Fall In Me", start: 170.50 }, // starts right on the music
  { song: "The Dream Is Over", start: 20.09 },
];
const tvButton = document.querySelector("#tv-button");
const tvWindow = document.querySelector("#tv-window");
const tvWindowFrame = tvWindow.querySelector(".credits-window-frame");
const tvVideo = document.querySelector("#tv-video");
const tvChannelLabel = document.querySelector("#tv-channel");
const tvFileLabel = document.querySelector("#tv-file");
const tvSubtitle = document.querySelector("#tv-subtitle");
let tvChannel = 1;
let tvCues = [];

function tvFile(n, ext) {
  return `videos/tv-${String(n).padStart(2, "0")}.${ext}?v=6`;
}

// Snow between channels: a real TV-static clip (videos/tv-static.mp4, from
// mixkit.co, free licence) covers the screen. Under it the new clip starts muted,
// so phones allow it; when the snow ends the clip goes back to its start, sound on.
const tvStatic = document.querySelector("#tv-static");
// The hiss that goes with the snow: five real static sounds from mixkit.co
// (audio/tv-static-1 … 5.m4a), all made equally loud. Each time a different one
// than the last plays, from a random point, so every snow sounds like its own snow.
const tvStaticSounds = [...document.querySelectorAll(".tv-static-sound")];
const TV_STATIC_VOLUME = 0.45;
let lastTvStaticSound = -1;

function between(min, max) {
  return min + Math.random() * (max - min);
}

// Once the TV is on, the hiss is also kept decoded in memory (tvHissBuffers): played from
// there it starts at once, where iPhones lose its first ~0.3 s from the audio element.
const tvHissBuffers = [];
let tvHissSource = null;

function stopTvStaticSounds() {
  tvStaticSounds.forEach((sound) => sound.pause());
  if (tvHissSource) {
    try { tvHissSource.stop(); } catch (error) { /* already stopped */ }
    tvHissSource = null;
  }
}

function playTvStaticSound() {
  stopTvStaticSounds();
  let pick = Math.floor(Math.random() * tvStaticSounds.length);
  if (pick === lastTvStaticSound) pick = (pick + 1) % tvStaticSounds.length;
  lastTvStaticSound = pick;
  const rate = between(0.9, 1.12); // a touch higher or lower, never louder
  const buffer = tvHissBuffers[pick];
  if (tvAudio && buffer) {
    const source = tvAudio.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    source.connect(tvAudio.hiss);
    source.start(0, between(0, Math.max(0, buffer.duration - 0.5)));
    tvHissSource = source;
    return;
  }
  const sound = tvStaticSounds[pick];
  sound.preservesPitch = false;
  sound.playbackRate = rate;
  // iPhones ignore an element's volume; there the hiss goes through its own knob (setupTvAudio).
  sound.volume = tvAudio && tvAudio.hiss ? 1 : TV_STATIC_VOLUME;
  if (sound.duration) sound.currentTime = between(0, Math.max(0, sound.duration - 0.5));
  sound.play().catch(() => {});
}

// The snow looks different each time too: another moment of the clip, another
// speed, sometimes flipped or closer, a little brighter or greyer.
function varyTvSnow() {
  if (tvStatic.duration) tvStatic.currentTime = Math.random() * tvStatic.duration;
  tvStatic.playbackRate = between(0.75, 1.6);
  const flipX = Math.random() < 0.5 ? -1 : 1;
  const flipY = Math.random() < 0.5 ? -1 : 1;
  const zoom = Math.random() < 0.4 ? between(1.3, 2) : 1; // closer = bigger grains
  tvStatic.style.transform = `scale(${flipX * zoom}, ${flipY * zoom})`;
  tvStatic.style.filter =
    `grayscale(${between(0, 1).toFixed(2)}) brightness(${between(0.8, 1.12).toFixed(2)}) contrast(${between(1, 1.5).toFixed(2)})`;
}
const TV_STATIC_MIN_MS = 350; // short and sharp, like flicking the dial
const TV_STATIC_MAX_MS = 4000; // give up waiting if a clip never loads
const TV_SOUND_WAIT_MS = 1000; // once the picture is ready, wait at most this long for its sound
let tvVideoReadyAt = 0; // when the picture was ready, under this snow
let tvSnowUntil = 0;
let tvSnowGiveUp = 0;
let tvTuning = 0; // goes up on every channel change; late callbacks from an older one do nothing
let tvRetried = false;
let tvSnowFrame = 0;

// Fetch the snow as soon as the TV icon is pointed at, so it's ready for the first click.
document.querySelector("#tv-button").addEventListener("pointerenter", () => {
  if (tvStatic.preload !== "auto") tvStatic.preload = "auto";
  tvStaticSounds.forEach((sound) => { sound.preload = "auto"; });
}, { once: true });

function tvSnowing() {
  return !tvStatic.hidden;
}

function endTvSnow() {
  cancelAnimationFrame(tvSnowFrame);
  tvSnowFrame = 0;
  tvStatic.hidden = true;
  tvStatic.pause();
  stopTvStaticSounds();
}

function tvSnowLoop() {
  const now = performance.now();
  if (tvVideo.readyState >= 3 && !tvVideoReadyAt) tvVideoReadyAt = now;
  // a slow connection: the picture goes on, and the sound joins it, in step, when it arrives
  const ready = tvVideoReadyAt > 0 && (tvClipSoundState !== "loading" || now - tvVideoReadyAt > TV_SOUND_WAIT_MS);
  if (now < tvSnowUntil || (!ready && now < tvSnowGiveUp)) {
    tvSnowFrame = requestAnimationFrame(tvSnowLoop);
    return;
  }
  if (tvVideo.readyState < 3 && !tvRetried) { // the clip itself is stuck: ask for it once more, keep the snow
    tvRetried = true;
    tvSnowGiveUp = now + TV_STATIC_MAX_MS;
    tvVideo.load();
    primeTvClip();
    tvSnowFrame = requestAnimationFrame(tvSnowLoop);
    return;
  }
  cancelAnimationFrame(tvSnowFrame);
  tvSnowFrame = 0;
  // The clip waited, paused at its first moment, under the snow: now it simply plays.
  if (tvVideo.currentTime > 0.3) tvVideo.currentTime = 0; // only if it ran on somehow
  // The videos carry no sound of their own (on iPhones a soundtrack made the picture stall
  // just after it started); the clip's sound plays from memory, in time with the picture.
  if (tvAudio) tvAudio.videoSound.gain.value = 0;
  tvVideo.muted = true;
  tvVideo.play().catch(() => {});
  // The snow and its hiss stay until the picture really shows (iPhones showed a black frame
  // otherwise); then picture and sound start together, from the same moment of the clip.
  whenTvFrameShows((frameTime) => {
    endTvSnow();
    setTvMusicLevel(1, 0.02);
    startTvClipSound(frameTime); // if its sound is still on the way, it joins in when it arrives
    startTvVoice();
    if (tvAudio) fetchTvClipSound((tvChannel % TV_CHANNELS.length) + 1).catch(() => {}); // the next one, ready in advance
  });
}

// Calls back once the clip is really moving: its picture is up and its time has run on for a
// moment. Phones show the first frame and then often freeze for a quarter of a second; that
// freeze stays hidden under the snow, so picture and sound start together and stay together.
function whenTvFrameShows(callback) {
  const tuning = tvTuning;
  const startedAt = performance.now();
  let from = -1;
  const check = () => {
    if (tuning !== tvTuning || tvWindow.hidden) return;
    const time = tvVideo.currentTime;
    const showing = !tvVideo.paused && tvVideo.readyState >= 2;
    if (showing && from < 0) from = time;
    const moving = showing && from >= 0 && time >= from + 0.08;
    if (moving || performance.now() - startedAt > 1500) { // never wait longer than this
      callback(tvVideo.currentTime);
      return;
    }
    requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
}

function startTvSnow() {
  const now = performance.now();
  tvSnowUntil = now + TV_STATIC_MIN_MS;
  tvVideoReadyAt = 0;
  tvSnowGiveUp = now + TV_STATIC_MAX_MS;
  tvSubtitle.textContent = "";
  stopTvClipSound();
  setTvMusicLevel(0, 0.02); // "muted" doesn't silence a clip whose sound runs through the ducking knob
  tvStatic.hidden = false;
  varyTvSnow();
  tvStatic.play().catch(() => {});
  playTvStaticSound();
  if (!tvSnowFrame) tvSnowFrame = requestAnimationFrame(tvSnowLoop);
}

function tuneTv(n) {
  const count = TV_CHANNELS.length;
  tvChannel = ((n - 1 + count) % count) + 1;
  const { song } = TV_CHANNELS[tvChannel - 1];
  tvChannelLabel.textContent = `ch ${String(tvChannel).padStart(2, "0")}`;
  tvChannelLabel.dataset.song = song.toLowerCase();
  tvFileLabel.textContent = `${song.toLowerCase().replace(/\s+/g, "_")}_${String(tvChannel).padStart(2, "0")}.mpg`;
  updateTabTitle();
  tvCues = TV_SUBTITLES[song] || [];
  loadTvVoice(tvChannel);
  startTvSnow();
  tvVideo.poster = tvFile(tvChannel, "jpg");
  tvVideo.src = tvFile(tvChannel, "mp4");
  tvTuning += 1;
  tvRetried = false;
  loadTvClipSound();
  primeTvClip();
}

// Start the clip silently (phones only allow this right after a tap) and stop it straight
// away, so it's ready to go from its first moment when the snow ends.
function primeTvClip() {
  const tuning = tvTuning;
  tvVideo.muted = true;
  tvVideo.play().then(() => {
    if (tuning === tvTuning && tvSnowFrame) tvVideo.pause(); // only while still waiting under the snow
  }).catch(() => {});
}

// ---------- The clip's sound, played from memory ----------
// iPhone Safari loses the first ~0.3 s of a video's sound every time it starts, when that
// sound runs through Web Audio (which the host's ducking needs). So each clip's sound is also
// a small file, audio/tv-clip-NN.m4a (the same sound, copied out of the video). It's loaded
// during the snow and played from memory, which starts at once; the picture is kept in step
// with it, and the video's own sound is turned off. If it can't load, the video's own sound plays.
const tvClipBuffers = new Map(); // channel -> its decoded sound (a promise); only the last few are kept
let tvClipBuffer = null; // the current channel's sound
let tvClipSoundState = "none"; // "loading", "ready" or "failed", for the current channel
let tvClipSound = null; // { source, startedAt, offset } while it plays
let tvSyncFrame = 0;

function loadTvSound(url) {
  return fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => new Promise((resolve, reject) => tvAudio.context.decodeAudioData(data, resolve, reject)));
}

function fetchTvClipSound(n) {
  let sound = tvClipBuffers.get(n);
  if (!sound) {
    sound = loadTvSound(`audio/tv-clip-${String(n).padStart(2, "0")}.m4a?v=4`);
    sound.catch(() => tvClipBuffers.delete(n)); // try again next time
  }
  tvClipBuffers.delete(n);
  tvClipBuffers.set(n, sound); // most recently used last
  while (tvClipBuffers.size > 3) tvClipBuffers.delete(tvClipBuffers.keys().next().value); // phones have little memory
  return sound;
}

function loadTvClipSound() {
  tvClipBuffer = null;
  if (!tvAudio) {
    tvClipSoundState = "failed";
    return;
  }
  const tuning = tvTuning;
  tvClipSoundState = "loading";
  const channel = tvChannel;
  const arrived = (buffer) => {
    if (tuning !== tvTuning) return;
    tvClipBuffer = buffer;
    tvClipSoundState = "ready";
    // Late (slow connection): the picture is already running, so the sound joins it there.
    if (!tvSnowing() && !tvVideo.paused && !tvClipSound) startTvClipSound(tvVideo.currentTime);
  };
  fetchTvClipSound(channel).then(arrived, () => {
    if (tuning !== tvTuning) return;
    setTimeout(() => { // one more try before giving up
      if (tuning !== tvTuning) return;
      fetchTvClipSound(channel).then(arrived, () => {
        if (tuning === tvTuning) tvClipSoundState = "failed";
      });
    }, 1000);
  });
}

function startTvClipSound(offset) {
  tvOffSince = 0;
  stopTvClipSound();
  if (!tvAudio || !tvClipBuffer || tvClipSoundState !== "ready" || tvVideo.paused) return;
  const context = tvAudio.context;
  const source = context.createBufferSource();
  source.buffer = tvClipBuffer;
  source.connect(tvAudio.gain);
  // headphones (Bluetooth most of all) play sound a moment late: start that much further in,
  // so what you hear lines up with the picture
  const at = Math.min(Math.max(0, offset + (context.outputLatency || 0)), tvClipBuffer.duration);
  source.start(0, at);
  tvClipSound = { source, startedAt: context.currentTime, offset: at };
  tvSyncFrame = requestAnimationFrame(syncTvClip);
}

function stopTvClipSound() {
  if (tvClipSound) {
    try { tvClipSound.source.stop(); } catch (error) { /* already stopped */ }
    tvClipSound.source.disconnect();
    tvClipSound = null;
  }
  cancelAnimationFrame(tvSyncFrame);
  tvSyncFrame = 0;
}

// Picture and sound each run at normal speed. Once the picture shows, if the two are more
// than a moment apart (a slow start, a hiccup), the sound picks up where the picture is, so
// the lips stay on the words. (Changing the video's speed instead made iPhones stall.)
const TV_SYNC_LIMIT = 0.15; // seconds
const TV_SYNC_PATIENCE = 600; // ms the picture must stay that far off before the sound is moved
let tvOffSince = 0;

function tvClipDrift() {
  const context = tvAudio.context;
  const heard = tvClipSound.offset + (context.currentTime - tvClipSound.startedAt) - (context.outputLatency || 0);
  return tvVideo.currentTime - heard; // above 0: the picture is ahead
}

function syncTvClip() {
  tvSyncFrame = 0;
  if (!tvClipSound || tvVideo.paused) return;
  // A phone's video often freezes for a moment just after it starts and then catches up by
  // itself; moving the sound for that would replay a bit of it. Only a picture that stays
  // off for a while gets the sound moved to it.
  if (!tvSnowing() && Math.abs(tvClipDrift()) > TV_SYNC_LIMIT) {
    const now = performance.now();
    if (!tvOffSince) tvOffSince = now;
    if (now - tvOffSince > TV_SYNC_PATIENCE) {
      startTvClipSound(tvVideo.currentTime);
      return;
    }
  } else {
    tvOffSince = 0;
  }
  tvSyncFrame = requestAnimationFrame(syncTvClip);
}

// Pausing, or the clip waiting for more of its file, stops the sound; playing again picks it
// up where the picture is.
tvVideo.addEventListener("pause", stopTvClipSound);
tvVideo.addEventListener("play", updateTabTitle);
tvVideo.addEventListener("pause", updateTabTitle);
audioPlayer.addEventListener("play", updateTabTitle);
audioPlayer.addEventListener("pause", updateTabTitle);
audioPlayer.addEventListener("ended", updateTabTitle);
tvVideo.addEventListener("waiting", stopTvClipSound);
tvVideo.addEventListener("ended", stopTvClipSound);
tvVideo.addEventListener("playing", () => {
  if (!tvSnowing() && !tvClipSound && tvClipSoundState === "ready") startTvClipSound(tvVideo.currentTime);
});

function updateTvSubtitle() {
  if (tvSnowing()) return;
  const t = TV_CHANNELS[tvChannel - 1].start + tvVideo.currentTime;
  const cue = tvCues.find(([from, to]) => t >= from && t < to);
  const text = cue ? cue[2] : "";
  if (tvSubtitle.textContent !== text) tvSubtitle.textContent = text;
}

// Checked every frame while playing, so a line appears right when it's sung.
function tvSubtitleLoop() {
  updateTvSubtitle();
  if (!tvVideo.paused && !tvVideo.ended) requestAnimationFrame(tvSubtitleLoop);
}
tvVideo.addEventListener("playing", tvSubtitleLoop);
tvVideo.addEventListener("seeked", updateTvSubtitle);

// ---------- Radio host: a short spoken intro at the start of some clips (TV_HOSTED) ----------
// audio/tv-voice-01 … 07.m4a, one line per channel (the free Kokoro AI voice "Lewis",
// made deeper, with a warm radio sound). While he talks the clip's music dips
// ("ducking") and then comes back up.
const tvVoice = document.querySelector("#tv-voice");
const TV_DUCK_LEVEL = 0.45; // music level while he talks
const TV_DUCK_GAP = 0.95; // music level in his pauses, so you clearly hear it swell
const TV_DUCK_DOWN = 0.06; // seconds for the music to dip
const TV_DUCK_UP = 0.25; // seconds for it to come back after his last word
const TV_DUCK_SWELL = 0.12; // seconds for it to rise in a pause
const TV_DUCK_LEAD = 0.08; // the music dips this much before he speaks again
const TV_VOICE_DELAY_MS = 1500; // the clip plays on its own for a moment first
// When he speaks in each file, [from, to] in seconds; the gaps between are his pauses.
const TV_VOICE_PARTS = [
  [[0.0, 1.66], [2.75, 4.73], [5.7, 7.56]],
  [[0.01, 1.15], [2.26, 3.93]],
  [[0.0, 0.92], [1.99, 3.53]],
  [[0.01, 1.54], [2.62, 4.62]],
  [[0.0, 1.4], [2.51, 3.76]],
  [[0.01, 1.13], [2.21, 3.75]],
  [[0.0, 1.26], [2.34, 3.87]],
];
let tvAudio = null; // the clip's sound, run through a volume knob we can turn smoothly
let tvVoiceTimer = 0;
let tvVoiceHeldByPause = false;

// Browsers allow this only after a click, so it's called from the TV buttons.
function setupTvAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!tvAudio && Ctx) {
    try {
      const context = new Ctx();
      const gain = context.createGain(); // the ducking knob: everything the clip says goes through it
      gain.connect(context.destination);
      const videoSound = context.createGain(); // the video's own sound: off while the sound plays from memory
      context.createMediaElementSource(tvVideo).connect(videoSound).connect(gain);
      tvAudio = { context, gain, videoSound };
      const hiss = context.createGain();
      hiss.gain.value = TV_STATIC_VOLUME;
      hiss.connect(context.destination);
      tvStaticSounds.forEach((sound) => context.createMediaElementSource(sound).connect(hiss));
      tvAudio.hiss = hiss;
      tvStaticSounds.forEach((sound, i) => {
        loadTvSound(sound.getAttribute("src")).then((buffer) => { tvHissBuffers[i] = buffer; }, () => {});
      });
    } catch (error) {
      tvAudio = null;
    }
  }
  if (tvAudio && tvAudio.context.state !== "running") tvAudio.context.resume().catch(() => {});
}

function setTvMusicLevel(level, seconds) {
  if (!tvAudio) {
    tvVideo.volume = level; // without the knob: a plain jump, still a dip
    return;
  }
  const knob = tvAudio.gain.gain;
  const now = tvAudio.context.currentTime;
  knob.cancelScheduledValues(now);
  knob.setValueAtTime(knob.value, now);
  knob.linearRampToValueAtTime(level, now + seconds);
}

function stopTvVoice() {
  clearTimeout(tvVoiceTimer);
  tvVoiceHeldByPause = false;
  tvVoice.pause();
  setTvMusicLevel(1, 0.05);
}

function tvVoiceFile(n) {
  return `audio/tv-voice-${String(n).padStart(2, "0")}.m4a?v=6`;
}
// Only these channels have the host; the others go straight into the music.
const TV_HOSTED = new Set([1, 7]);
function loadTvVoice(n) {
  stopTvVoice();
  if (!TV_HOSTED.has(n)) return;
  tvVoice.src = tvVoiceFile(n);
  tvVoice.preload = "auto";
}

function startTvVoice() {
  if (!TV_HOSTED.has(tvChannel)) return;
  tvVoiceTimer = setTimeout(() => {
    if (tvVideo.paused) { // paused before he came in: he starts when it plays again
      tvVoiceHeldByPause = true;
      return;
    }
    setTvMusicLevel(TV_DUCK_LEVEL, TV_DUCK_DOWN);
    tvVoiceTimer = setTimeout(() => {
      tvVoice.currentTime = 0;
      tvVoice.play().catch(() => setTvMusicLevel(1, TV_DUCK_UP)); // no voice: no dip
    }, TV_DUCK_DOWN * 1000);
  }, TV_VOICE_DELAY_MS);
}

// While he plays, follow his script: low while he talks, up in each pause,
// down again just before his next words.
let tvDuckFrame = 0;
let tvDuckTarget = 1;

function tvDuckLoop() {
  if (tvVoice.paused || tvVoice.ended) {
    tvDuckFrame = 0;
    return;
  }
  const t = tvVoice.currentTime;
  const parts = TV_VOICE_PARTS[tvChannel - 1] || [];
  const talking = parts.some(([from, to]) => t >= from - TV_DUCK_LEAD && t < to);
  const target = talking ? TV_DUCK_LEVEL : TV_DUCK_GAP;
  if (target !== tvDuckTarget) {
    tvDuckTarget = target;
    setTvMusicLevel(target, talking ? TV_DUCK_DOWN : TV_DUCK_SWELL);
  }
  tvDuckFrame = requestAnimationFrame(tvDuckLoop);
}

tvVoice.addEventListener("playing", () => {
  tvDuckTarget = TV_DUCK_LEVEL;
  setTvMusicLevel(TV_DUCK_LEVEL, TV_DUCK_DOWN);
  if (!tvDuckFrame) tvDuckFrame = requestAnimationFrame(tvDuckLoop);
});
tvVoice.addEventListener("ended", () => {
  tvDuckTarget = 1;
  setTvMusicLevel(1, TV_DUCK_UP);
});

// Pausing the clip pauses him too; playing it again lets him finish.
tvVideo.addEventListener("pause", () => {
  if (!tvVoice.paused) {
    tvVoice.pause();
    tvVoiceHeldByPause = true;
  }
});
tvVideo.addEventListener("play", () => {
  if (tvVoiceHeldByPause && !tvSnowing()) {
    tvVoiceHeldByPause = false;
    tvVoice.play().catch(() => setTvMusicLevel(1, TV_DUCK_UP));
  }
});

function closeTv() {
  tvTuning += 1; // anything still waiting for the old channel is dropped
  stopTvClipSound();
  tvVideo.pause();
  stopTvVoice();
  endTvSnow();
  closePopup(tvWindow, tvWindowFrame);
  updateTabTitle();
}

tvButton.addEventListener("click", () => {
  if (!tvWindow.hidden) {
    closeTv();
    return;
  }
  sectionOpening("tv");
  setupTvAudio();
  openPopup(tvWindow);
  tuneTv(tvChannel); // switching on: snow, then the channel from its start
});

document.querySelector("#tv-window-close").addEventListener("click", closeTv);
document.querySelector("#tv-prev").addEventListener("click", () => { setupTvAudio(); tuneTv(tvChannel - 1); });
document.querySelector("#tv-next").addEventListener("click", () => { setupTvAudio(); tuneTv(tvChannel + 1); });
tvVideo.addEventListener("ended", () => { if (!tvSnowing()) tuneTv(tvChannel + 1); });
// A clip that can't load is skipped, so the TV never gets stuck.
tvVideo.addEventListener("error", () => {
  const tuning = tvTuning;
  setTimeout(() => {
    // only if nobody changed the channel meanwhile, and the TV is still on
    if (tuning === tvTuning && !tvWindow.hidden && tvVideo.error) tuneTv(tvChannel + 1);
  }, 600);
}); // like a TV, it moves on by itself
tvVideo.addEventListener("click", () => {
  if (tvSnowing()) return;
  if (tvVideo.paused) tvVideo.play().catch(() => {});
  else tvVideo.pause();
});
tvVideo.addEventListener("play", () => {
  if (!audioPlayer.paused) audioPlayer.pause();
});
audioPlayer.addEventListener("play", () => {
  if (!tvVideo.paused) tvVideo.pause();
});

makeDraggable(tvWindow, tvWindowFrame, "button, video");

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
  setStatus(activeTrack, "play");
  setArtPlayerPlaying(false);
});

audioPlayer.addEventListener("play", () => {
  if (!activeTrack) return;
  activeTrack.classList.add("is-playing");
  setStatus(activeTrack, "pause");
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
const pressPhoto = pressRoom.querySelector(".press-photo");
let pressHideTimer = null;

// Fetch the bio photo quietly once the album page is ready, so it's there when the bio opens.
window.addEventListener("load", () => { pressPhoto.loading = "eager"; });

function openPressRoom() {
  if (pressRoom.hidden) sectionOpening("bio");
  clearTimeout(pressHideTimer); // reopened while still fading out
  pressRoom.hidden = false;
  pressRoom.scrollTop = 0;
  bringToFront(pressRoom);
  requestAnimationFrame(() => pressRoom.classList.add("is-visible"));
}

function closePressRoom() {
  if (pressRoom.hidden) return;
  pressRoom.classList.remove("is-visible");
  clearTimeout(pressHideTimer);
  pressHideTimer = setTimeout(() => { pressRoom.hidden = true; }, 300);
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

makeDraggable(pressRoom, document.querySelector("#press-top"), "button");

// ---------- Windows: the one touched last comes to the front ----------
document.querySelectorAll(".credits-window, .mystery-window, .press-room").forEach((win) => {
  win.addEventListener("pointerdown", () => bringToFront(win));
});

checkPressLink();

// Last, once everything above is set up: open a shared song link.
openSongLink();

// Hover hint (only the lyrics buttons have one): a small label just above the mouse pointer. Only on computers with a mouse;
// phones and tablets get none.
(() => {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const hint = document.createElement("div");
  hint.className = "hover-hint";
  hint.hidden = true;
  document.body.append(hint);
  let target = null;
  const place = (event) => {
    const gap = 10;
    const width = hint.offsetWidth;
    const height = hint.offsetHeight;
    const x = Math.min(Math.max(4, event.clientX - width / 2), window.innerWidth - width - 4);
    const y = event.clientY - height - gap < 4 ? event.clientY + 24 : event.clientY - height - gap;
    hint.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  document.addEventListener("pointermove", (event) => {
    const el = event.target instanceof Element ? event.target.closest("[data-hint]") : null;
    if (el !== target) {
      target = el;
      hint.hidden = !el;
      if (el) hint.textContent = el.dataset.hint;
    } else if (el && hint.textContent !== el.dataset.hint) {
      hint.textContent = el.dataset.hint; // play turned into pause under the pointer
    }
    if (el) place(event);
  });
  const hide = () => { target = null; hint.hidden = true; };
  document.addEventListener("pointerdown", hide);
  document.addEventListener("pointerleave", hide);
  window.addEventListener("blur", hide);
})();
