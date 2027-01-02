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
const TITLE_LEAD_S = 2;

function clipForOrientation() {
  return window.matchMedia("(orientation: portrait)").matches ? PORTRAIT : LANDSCAPE;
}

export function playIntro({ enabled = true } = {}) {
  const root = document.getElementById("intro");
  const video = document.getElementById("intro-video");
  const skip = document.getElementById("btn-intro-skip");
  const title = document.getElementById("intro-title");
  const start = document.getElementById("btn-intro-start");
  if (!enabled || !root || !video) return Promise.resolve();

  return new Promise((resolve) => {
    let settled = false;
    let titleShown = false;
    let currentSrc = "";
    const portraitQuery = window.matchMedia("(orientation: portrait)");

    const cleanup = () => {
      portraitQuery.removeEventListener?.("change", onOrientation);
      window.removeEventListener("orientationchange", onOrientation);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onVideoError);
      video.removeEventListener("timeupdate", onTimeUpdate);
      skip?.removeEventListener("click", onSkip);
      start?.removeEventListener("click", onStart);
      root.removeEventListener("click", onRootClick);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      video.pause();
      root.classList.add("fading");
      window.setTimeout(() => {
        root.classList.remove("active", "fading", "title-ready");
        root.hidden = true;
        if (title) title.hidden = true;
        document.body.classList.remove("intro-playing");
        resolve();
      }, FADE_MS);
    };

    const failOpen = () => {
      if (settled) return;
      if (title && start) {
        revealTitle({ holdFrame: false });
        return;
      }
      settled = true;
      cleanup();
      root.classList.remove("active", "fading", "title-ready");
      root.hidden = true;
      document.body.classList.remove("intro-playing");
      resolve();
    };

    const revealTitle = ({ holdFrame = true } = {}) => {
      if (settled || titleShown) return;
      titleShown = true;
      if (holdFrame) {
        try {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            video.pause();
            if (video.currentTime < video.duration - 0.08) {
              video.currentTime = Math.max(0, video.duration - 0.05);
            }
          } else {
            video.pause();
          }
        } catch {
          video.pause();
        }
      }
      root.classList.add("title-ready");
      if (title) title.hidden = false;
    };

    const loadClip = (keepTime, holdEnd = false) => {
      const clip = clipForOrientation();
      if (clip.src === currentSrc && !holdEnd) return;
      const time = holdEnd ? Number.POSITIVE_INFINITY : keepTime ? video.currentTime || 0 : 0;
      currentSrc = clip.src;
      video.poster = clip.poster;
      video.src = clip.src;
      const restore = () => {
        const seek = () => {
          if (!Number.isFinite(video.duration) || video.duration <= 0) return;
          if (holdEnd || time === Number.POSITIVE_INFINITY) {
            video.currentTime = Math.max(0, video.duration - 0.05);
            return;
          }
          if (time > 0) {
            video.currentTime = Math.min(time, Math.max(0, video.duration - 0.05));
          }
        };
        seek();
        let resumed = false;
        const resume = () => {
          if (resumed || settled) return;
          resumed = true;
          if (holdEnd || titleShown) {
            seek();
            video.pause();
            revealTitle();
            return;
          }
          if (time > 0 && Math.abs((video.currentTime || 0) - time) > 0.35) seek();
          video.play().catch(failOpen);
        };
        if (holdEnd || time > 0) video.addEventListener("seeked", resume, { once: true });
        else resume();
        window.setTimeout(resume, 300);
      };
      if (video.readyState >= 1) restore();
      else video.addEventListener("loadedmetadata", restore, { once: true });
    };

    const onOrientation = () => loadClip(true, titleShown);
    const onEnded = () => {
      revealTitle();
      video.pause();
    };
    const onVideoError = () => failOpen();
    const onTimeUpdate = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      if (video.currentTime >= Math.max(0, video.duration - TITLE_LEAD_S)) revealTitle({ holdFrame: false });
    };
    const onSkip = (event) => {
      event.stopPropagation();
      finish();
    };
    const onStart = (event) => {
      event.stopPropagation();
      finish();
    };
    const onRootClick = (event) => {
      if (titleShown) return;
      if (event.target === skip || skip?.contains(event.target)) return;
      finish();
    };

    root.hidden = false;
    root.classList.add("active");
    root.classList.remove("title-ready", "fading");
    if (title) title.hidden = true;
    document.body.classList.add("intro-playing");
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("muted", "");
    video.setAttribute("autoplay", "");

    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onVideoError);
    video.addEventListener("timeupdate", onTimeUpdate);
    skip?.addEventListener("click", onSkip);
    start?.addEventListener("click", onStart);
    root.addEventListener("click", onRootClick);
    portraitQuery.addEventListener?.("change", onOrientation);
    window.addEventListener("orientationchange", onOrientation);

    const timeout = window.setTimeout(() => {
      if (!settled && !titleShown && video.readyState < 2) failOpen();
    }, LOAD_TIMEOUT_MS);
    video.addEventListener("playing", () => window.clearTimeout(timeout), { once: true });

    loadClip(false);
    video.play().catch(failOpen);
  });
}
