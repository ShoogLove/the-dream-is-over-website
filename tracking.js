"use strict";

// ---------- Meta Pixel: lets shoogy show ads later to people who visited ----------
// Visitors in Europe (strict cookie laws) are asked first and tracked only after "ok".
// Everyone else is tracked right away and can say "no thanks" in the notice.
// The answer is remembered, so the notice shows once (outside Europe, only on the first visit).
// Personal links: shoogymusic.com/?from=labelname adds "from" to every event.

(function () {
  const PIXEL_ID = "1979313156772687";
  const CONSENT_KEY = "trackingConsent"; // "yes" | "no"

  const read = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* storage blocked */ } };

  // Who sent them here (kept for later visits too).
  const fromParam = new URLSearchParams(location.search).get("from");
  if (fromParam) save("visitFrom", fromParam.slice(0, 60));
  const from = read("visitFrom");

  const timeZone = (Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  const askFirst = /^(Europe|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe))/.test(timeZone);

  let answer = read(CONSENT_KEY);
  let pixelOn = false;

  function loadPixel() {
    if (pixelOn) return;
    pixelOn = true;
    /* Meta's standard loader */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0";
      n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", PIXEL_ID);
    fbq("track", "PageView", from ? { from } : {});
  }

  function stopPixel() {
    if (window.fbq) fbq("consent", "revoke");
    pixelOn = false;
  }

  // Sends one event (only while tracking is on).
  function track(name, data = {}, standard = false) {
    if (!pixelOn || !window.fbq) return;
    const params = from ? { ...data, from } : data;
    fbq(standard ? "track" : "trackCustom", name, params);
  }

  if (answer === "yes" || (answer === null && !askFirst)) loadPixel();
  // Outside Europe the notice shows on the first visit only; "no thanks" still works then.
  if (answer === null && !askFirst) save(CONSENT_KEY, "yes");

  // ---------- The notice ----------
  if (answer === null) {
    const bar = document.createElement("div");
    bar.className = "cookie-notice";
    // Touching the cookie box brings it back over the windows.
    bar.addEventListener("pointerdown", () => bar.classList.remove("behind-windows"));
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "cookies");
    bar.innerHTML =
      '<button class="credits-window-close" type="button" aria-label="Close cookie notice">×</button>' +
      '<img class="cookie-art" src="images/cookie.webp" alt="" draggable="false">' +
      '<div class="cookie-body">' +
      '<span>this site uses cookies to see what you like.</span>' +
      '<div class="cookie-actions">' +
      '<button type="button" data-answer="yes">ok</button>' +
      '<button type="button" data-answer="no">no thanks</button>' +
      '</div></div>';
    bar.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      // × only closes the notice: it is not an answer, so nothing is saved or changed.
      answer = button.dataset.answer || null;
      if (answer) save(CONSENT_KEY, answer);
      if (answer === "yes") {
        if (window.fbq && !pixelOn) { fbq("consent", "grant"); pixelOn = true; }
        loadPixel();
      } else if (answer === "no") {
        stopPixel();
      }
      bar.classList.add("is-leaving");
      setTimeout(() => bar.remove(), 300);
    });
    document.body.appendChild(bar);
    makeDraggable(bar, bar, "button"); // from script.js, same as the other windows
  }

  // ---------- What gets tracked ----------
  const player = document.querySelector("#audio-player");
  const songTitle = () => {
    const playing = document.querySelector(".track.is-playing");
    return playing ? playing.dataset.title : (document.querySelector("#art-player-track") || {}).textContent || "";
  };

  // Song started (once per song, again if it's played again after finishing).
  let lastSong = null;
  let reached = new Set();
  player.addEventListener("play", () => {
    const song = player.dataset.song;
    if (song === lastSong) return;
    lastSong = song;
    reached = new Set();
    track("ViewContent", { content_name: songTitle(), content_type: "song" }, true);
    track("PlaySong", { song: songTitle() });
  });
  player.addEventListener("ended", () => { lastSong = null; });

  // How far they listened: 25, 50, 75, 100%.
  player.addEventListener("timeupdate", () => {
    if (!Number.isFinite(player.duration) || player.duration === 0) return;
    const percent = (player.currentTime / player.duration) * 100;
    [25, 50, 75, 100].forEach((mark) => {
      if (percent >= (mark === 100 ? 98 : mark) && !reached.has(mark)) {
        reached.add(mark);
        track("Listened", { song: songTitle(), percent: mark });
      }
    });
  });

  // Clicks (capture phase: checked before the site reacts, so "opening" is known).
  let clocheTracked = false;
  document.addEventListener("click", (event) => {
    const t = event.target;
    if (t.closest("#credits-button") && document.querySelector("#credits-window").hidden) {
      track("OpenCredits");
    } else if (t.closest(".track-lyrics")) {
      const label = t.closest(".track-lyrics").getAttribute("aria-label") || "";
      track("OpenLyrics", { song: label.replace(/^Lyrics for /, "") });
    } else if (t.closest("#contact-button") && document.querySelector("#contact-window").hidden) {
      track("OpenContact");
    } else if (t.closest("#contact-write")) {
      track("Contact", { method: "write email" }, true);
    } else if (t.closest("#contact-copy")) {
      track("Contact", { method: "copy email" }, true);
    } else if (t.closest('a[href*="instagram.com"]')) {
      track("Contact", { method: "instagram" }, true);
    } else if (t.closest(".album-image") && !clocheTracked) {
      clocheTracked = true;
      track("ClickCloche");
    }
  }, true);

  // Found the hidden "?" (it lands in the headline).
  const headline = document.querySelector("#headline-over");
  if (headline) {
    new MutationObserver((changes, observer) => {
      if (document.querySelector(".headline-question")) {
        track("FoundQuestionMark");
        observer.disconnect();
      }
    }).observe(headline.parentNode, { childList: true });
  }

  // Opened "more about shoogy".
  const checkAbout = () => {
    if (["#about", "#press"].includes(location.hash.toLowerCase())) track("OpenAbout");
  };
  window.addEventListener("hashchange", checkAbout);
  checkAbout();
})();
