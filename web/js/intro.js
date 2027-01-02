const LANDSCAPE = {
  src: "assets/intro/intro-landscape.mp4",
  poster: "assets/intro/poster-landscape.jpg",
};
const PORTRAIT = {
  src: "assets/intro/intro-portrait.mp4",
  poster: "assets/intro/poster-portrait.jpg",
};
const FADE_MS = 420;
const LOAD_TIMEOUT_MS = 4000;

function clipForOrientation() {
  return window.matchMedia("(orientation: portrait)").matches ? PORTRAIT : LANDSCAPE;
}

export function playIntro({ enabled = true } = {}) {
  const root = document.getElementById("intro");
  const video = document.getElementById("intro-video");
  const skip = document.getElementById("btn-intro-skip");
  if (!enabled || !root || !video) return Promise.resolve();

  return new Promise((resolve) => {
    let settled = false;
    let currentSrc = "";
    const portraitQuery = window.matchMedia("(orientation: portrait)");

    const finish = () => {
      if (settled) return;
      settled = true;
      portraitQuery.removeEventListener?.("change", onOrientation);
      window.removeEventListener("orientationchange", onOrientation);
      video.pause();
      root.classList.add("fading");
      window.setTimeout(() => {
        root.classList.remove("active", "fading");
        root.hidden = true;
        document.body.classList.remove("intro-playing");
        resolve();
      }, FADE_MS);
    };

    const failOpen = () => {
      if (settled) return;
      settled = true;
      portraitQuery.removeEventListener?.("change", onOrientation);
      window.removeEventListener("orientationchange", onOrientation);
      root.classList.remove("active", "fading");
      root.hidden = true;
      document.body.classList.remove("intro-playing");
      resolve();
    };

    const loadClip = (keepTime) => {
      const clip = clipForOrientation();
      if (clip.src === currentSrc) return;
      const time = keepTime ? video.currentTime || 0 : 0;
      currentSrc = clip.src;
      video.poster = clip.poster;
      video.src = clip.src;
      const restore = () => {
        const seek = () => {
          if (time > 0 && Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = Math.min(time, Math.max(0, video.duration - 0.05));
          }
        };
        seek();
        let resumed = false;
        const resume = () => {
          if (resumed || settled) return;
          resumed = true;
          if (time > 0 && Math.abs((video.currentTime || 0) - time) > 0.35) seek();
          video.play().catch(failOpen);
        };
        if (time > 0) video.addEventListener("seeked", resume, { once: true });
        else resume();
        window.setTimeout(resume, 300);
      };
      if (video.readyState >= 1) restore();
      else video.addEventListener("loadedmetadata", restore, { once: true });
    };

    const onOrientation = () => loadClip(true);

    root.hidden = false;
    root.classList.add("active");
    document.body.classList.add("intro-playing");
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("muted", "");
    video.setAttribute("autoplay", "");

    video.addEventListener("ended", finish);
    video.addEventListener("error", failOpen);
    skip.addEventListener("click", (event) => {
      event.stopPropagation();
      finish();
    });
    root.addEventListener("click", finish);
    portraitQuery.addEventListener?.("change", onOrientation);
    window.addEventListener("orientationchange", onOrientation);

    const timeout = window.setTimeout(() => {
      if (!settled && video.readyState < 2) failOpen();
    }, LOAD_TIMEOUT_MS);
    video.addEventListener("playing", () => window.clearTimeout(timeout), { once: true });

    loadClip(false);
    video.play().catch(failOpen);
  });
}
