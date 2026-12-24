function pushToFocusFlow() {
  chrome.storage.local.get({ trackedItems: [] }, ({ trackedItems }) => {
    if (!Array.isArray(trackedItems) || trackedItems.length === 0) return;
    window.postMessage(
      { source: "focusflow-extension", type: "SYNC_TRACKED_ITEMS", items: trackedItems },
      window.location.origin
    );
  });
}

pushToFocusFlow();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.trackedItems) {
    pushToFocusFlow();
  }
});
