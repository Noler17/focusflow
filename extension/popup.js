const nowPlaying = document.getElementById("now-playing");
const currentTitle = document.getElementById("current-title");
const markWatchedBtn = document.getElementById("mark-watched-btn");
const trackedList = document.getElementById("tracked-list");
const countEl = document.getElementById("count");
const emptyMsg = document.getElementById("empty-msg");
const openAppBtn = document.getElementById("open-app-btn");

let detectedItem = null;

function renderList() {
  chrome.storage.local.get({ trackedItems: [] }, ({ trackedItems }) => {
    countEl.textContent = String(trackedItems.length);
    emptyMsg.hidden = trackedItems.length > 0;
    trackedList.innerHTML = "";
    trackedItems.slice(0, 15).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = `${item.name} (${item.mediaType})`;
      const sub = document.createElement("small");
      sub.textContent = item.latestLabel || `Progress: ${item.progress}`;
      li.appendChild(sub);
      trackedList.appendChild(li);
    });
  });
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tabId = tabs[0]?.id;
  if (!tabId) return;
  chrome.tabs.sendMessage(tabId, { type: "GET_CURRENT_MEDIA" }, (resp) => {
    if (chrome.runtime.lastError || !resp?.item) return;
    detectedItem = resp.item;
    currentTitle.textContent = `${detectedItem.name} — ${detectedItem.latestLabel}`;
    nowPlaying.hidden = false;
  });
});

markWatchedBtn.addEventListener("click", () => {
  if (!detectedItem) return;
  chrome.runtime.sendMessage({ type: "RECORD_WATCH", item: detectedItem }, () => {
    markWatchedBtn.textContent = "Saved!";
    markWatchedBtn.disabled = true;
    renderList();
  });
});

openAppBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://noler17.github.io/focusflow/" });
});

renderList();
