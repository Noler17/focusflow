const YT_ALARM = "focusflow-yt-check";

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(YT_ALARM, { periodInMinutes: 15 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === YT_ALARM) checkYouTubeChannels();
});

async function resolveChannelId(handleOrId) {
  if (/^UC[\w-]{20,}$/.test(handleOrId)) return handleOrId;
  const targetUrl = handleOrId.startsWith("http")
    ? handleOrId
    : `https://www.youtube.com/${handleOrId.startsWith("@") ? handleOrId : "@" + handleOrId}`;
  const res = await fetch(targetUrl);
  if (!res.ok) return null;
  const html = await res.text();
  const match = html.match(/"(?:channelId|externalId)":"(UC[\w-]+)"/);
  return match ? match[1] : null;
}

async function checkYouTubeChannels() {
  const { ytChannels = [], trackedItems = [] } = await chrome.storage.local.get({
    ytChannels: [],
    trackedItems: [],
  });
  if (ytChannels.length === 0) return;

  let changed = false;
  for (const ch of ytChannels) {
    try {
      if (!ch.channelId) {
        ch.channelId = await resolveChannelId(ch.handleOrId);
      }
      if (!ch.channelId) continue;

      const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch.channelId}`);
      if (!res.ok) continue;
      const xml = await res.text();
      const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/);
      if (!entryMatch) continue;

      const entry = entryMatch[1];
      const videoId = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
      const title = entry.match(/<title>([^<]+)<\/title>/)?.[1] || "New Video";
      if (!videoId) continue;

      if (ch.lastVideoId && ch.lastVideoId !== videoId) {
        chrome.notifications.create(`yt-${videoId}`, {
          type: "basic",
          iconUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='12' fill='%23ef4444'/><polygon points='26,20 48,32 26,44' fill='white'/></svg>",
          title: `New YouTube Upload: ${ch.name}`,
          message: title,
        });
        trackedItems.unshift({
          name: ch.name,
          mediaType: "youtube",
          progress: 1,
          latestLabel: `New upload: ${title}`,
          siteUrl: `https://www.youtube.com/watch?v=${videoId}`,
          updatedAt: new Date().toISOString(),
        });
        changed = true;
      }
      ch.lastVideoId = videoId;
    } catch {
      // Ignore transient network errors.
    }
  }

  await chrome.storage.local.set({
    ytChannels,
    trackedItems: changed ? trackedItems.slice(0, 100) : trackedItems,
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "SAVE_YT_CHANNELS" && Array.isArray(msg.channels)) {
    chrome.storage.local.get({ ytChannels: [] }, ({ ytChannels }) => {
      const merged = msg.channels.map((c) => {
        const prev = ytChannels.find((p) => p.handleOrId === c.handleOrId);
        return prev ? { ...c, channelId: prev.channelId, lastVideoId: prev.lastVideoId } : c;
      });
      chrome.storage.local.set({ ytChannels: merged }, () => {
        checkYouTubeChannels();
        sendResponse({ ok: true });
      });
    });
    return true;
  }

  if (msg?.type === "RECORD_WATCH" && msg.item) {
    chrome.storage.local.get({ trackedItems: [] }, ({ trackedItems }) => {
      const incoming = msg.item;
      const idx = trackedItems.findIndex(
        (t) => t.name.toLowerCase() === incoming.name.toLowerCase() && t.mediaType === incoming.mediaType
      );
      if (idx >= 0) {
        const existing = trackedItems[idx];
        const nextProgress = incoming.progress || (existing.progress || 0) + 1;
        trackedItems[idx] = {
          ...existing,
          progress: Math.max(existing.progress || 0, nextProgress),
          latestLabel: incoming.latestLabel || existing.latestLabel,
          updatedAt: new Date().toISOString(),
        };
      } else {
        trackedItems.unshift({
          ...incoming,
          progress: incoming.progress || 1,
          updatedAt: new Date().toISOString(),
        });
      }

      chrome.storage.local.set({ trackedItems: trackedItems.slice(0, 100) }, () => {
        chrome.action.setBadgeText({ text: String(trackedItems.length) });
        chrome.action.setBadgeBackgroundColor({ color: "#22c55e" });
        sendResponse({ ok: true });
      });
    });
    return true;
  }
});
