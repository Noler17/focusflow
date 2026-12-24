(() => {
  let recordedUrl = "";

  function detectMedia() {
    const host = location.hostname;
    const url = location.href;

    if (host.includes("netflix.com") && location.pathname.startsWith("/watch/")) {
      const titleEl =
        document.querySelector('[data-uia="video-title"]') ||
        document.querySelector(".ellipsize-text");
      const rawTitle = (titleEl?.textContent || document.title || "").replace(/\s*-\s*Netflix$/i, "").trim();
      const epMatch = rawTitle.match(/S(\d+)\s*:\s*E(\d+)/i);
      const cleanName = rawTitle.replace(/S\d+\s*:\s*E\d+.*/i, "").trim() || rawTitle || "Netflix Title";

      return {
        name: cleanName,
        mediaType: "series",
        progress: epMatch ? Number(epMatch[2]) : 1,
        latestLabel: epMatch ? `Watched S${epMatch[1]}E${epMatch[2]} on Netflix` : "Watched on Netflix",
        siteUrl: url,
      };
    }

    if (host.includes("crunchyroll.com") && location.pathname.includes("/watch/")) {
      const h1 = document.querySelector("h1")?.textContent?.trim() || "";
      const showLink = document.querySelector('a[href*="/series/"]')?.textContent?.trim() || "";
      const rawTitle = showLink || h1 || document.title.replace(/\s*-\s*Watch on Crunchyroll$/i, "").trim();
      const epMatch = (h1 || document.title).match(/E(\d+)|Episode\s+(\d+)/i);
      const epNum = epMatch ? Number(epMatch[1] || epMatch[2]) : 1;

      return {
        name: rawTitle || "Crunchyroll Anime",
        mediaType: "anime",
        progress: epNum,
        latestLabel: `Watched Ep ${epNum} on Crunchyroll`,
        siteUrl: url,
      };
    }

    if (host.includes("youtube.com")) {
      if (location.pathname.startsWith("/shorts/")) {
        const title = document.title.replace(/\s*-\s*YouTube$/i, "").trim() || "YouTube Short";
        return {
          name: title,
          mediaType: "reels",
          progress: 1,
          latestLabel: "Watched YouTube Short",
          siteUrl: url,
        };
      }
      if (location.pathname === "/watch") {
        const h1 = document.querySelector("h1.ytd-watch-metadata")?.textContent?.trim() || "";
        const title = h1 || document.title.replace(/\s*-\s*YouTube$/i, "").trim() || "YouTube Video";
        const isLive = Boolean(document.querySelector(".ytp-live-badge[disabled], .ytp-live"));
        return {
          name: title,
          mediaType: isLive ? "streams" : "youtube",
          progress: 1,
          latestLabel: isLive ? "Watched YouTube Live" : "Watched on YouTube",
          siteUrl: url,
        };
      }
    }

    if (host.includes("twitch.tv") && location.pathname !== "/") {
      const title = document.title.replace(/\s*-\s*Twitch$/i, "").trim() || "Twitch Stream";
      return {
        name: title,
        mediaType: "streams",
        progress: 1,
        latestLabel: "Watched on Twitch",
        siteUrl: url,
      };
    }

    if (host.includes("instagram.com") && location.pathname.includes("/reel")) {
      const title = document.title.replace(/\s*\|\s*Instagram$/i, "").trim() || "Instagram Reel";
      return {
        name: title,
        mediaType: "reels",
        progress: 1,
        latestLabel: "Watched Instagram Reel",
        siteUrl: url,
      };
    }

    return null;
  }

  function recordCurrentWatch() {
    if (recordedUrl === location.href) return;
    const item = detectMedia();
    if (!item) return;
    recordedUrl = location.href;
    chrome.runtime.sendMessage({ type: "RECORD_WATCH", item });
  }

  function attachVideoListener() {
    const video = document.querySelector("video");
    if (!video || video.dataset.focusflowBound) return;
    video.dataset.focusflowBound = "1";

    video.addEventListener("ended", recordCurrentWatch);
    video.addEventListener("timeupdate", () => {
      if (video.duration > 60 && video.currentTime / video.duration >= 0.9) {
        recordCurrentWatch();
      }
    });
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "GET_CURRENT_MEDIA") {
      sendResponse({ item: detectMedia() });
    }
  });

  const observer = new MutationObserver(attachVideoListener);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  attachVideoListener();
})();
