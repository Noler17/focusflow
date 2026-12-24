chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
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
