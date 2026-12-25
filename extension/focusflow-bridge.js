function pushToFocusFlow() {
  chrome.storage.local.get({ trackedItems: [] }, ({ trackedItems }) => {
    if (!Array.isArray(trackedItems) || trackedItems.length === 0) return;
    window.postMessage(
      { source: "focusflow-extension", type: "SYNC_TRACKED_ITEMS", items: trackedItems },
      window.location.origin
    );
  });
}

window.addEventListener("message", (event) => {
  if (event.source !== window || !event.data || event.data.source !== "focusflow-app") return;
  if (event.data.type === "SYNC_YT_SUBSCRIPTIONS" && Array.isArray(event.data.channels)) {
    chrome.runtime.sendMessage({ type: "SAVE_YT_CHANNELS", channels: event.data.channels });
  }
});

pushToFocusFlow();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.trackedItems) {
    pushToFocusFlow();
  }
});
