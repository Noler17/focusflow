const STORAGE_KEY = "focusflow.stakes.v1";
const DEFAULT_MINUTES = 25;
const SHOW_CHECK_INTERVAL_MS = 30 * 60 * 1000;

const state = {
  tasks: [],
  habits: [],
  shows: [],
  activeTaskId: null,
  activePanel: "tasks",
  activeMedia: "anime",
  anilist: {
    username: "",
    token: "",
  },
  stats: {
    streak: 0,
    xp: 0,
    completed: 0,
    missed: 0,
  },
  remainingMs: DEFAULT_MINUTES * 60 * 1000,
  isRunning: false,
  endTimeMs: null,
  timerIntervalId: null,
  remindedTaskId: null,
};

const el = {
  body: document.body,
  confettiCanvas: document.getElementById("confetti-canvas"),
  statStreak: document.getElementById("stat-streak"),
  statXp: document.getElementById("stat-xp"),
  statCompleted: document.getElementById("stat-completed"),
  statMissed: document.getElementById("stat-missed"),
  notifyBtn: document.getElementById("notify-btn"),
  reminderBanner: document.getElementById("reminder-banner"),
  reminderBannerLabel: document.getElementById("reminder-banner-label"),
  reminderBannerMsg: document.getElementById("reminder-banner-msg"),
  reminderStartBtn: document.getElementById("reminder-start-btn"),
  reminderDismissBtn: document.getElementById("reminder-dismiss-btn"),
  outcomeBanner: document.getElementById("outcome-banner"),
  outcomeTitle: document.getElementById("outcome-title"),
  outcomeDetail: document.getElementById("outcome-detail"),
  outcomeDismissBtn: document.getElementById("outcome-dismiss-btn"),
  timerDisplay: document.getElementById("timer-display"),
  activeTaskBanner: document.getElementById("active-task-banner"),
  startPauseBtn: document.getElementById("start-pause-btn"),
  completeNowBtn: document.getElementById("complete-now-btn"),
  resetBtn: document.getElementById("reset-btn"),
  timerAnnouncer: document.getElementById("timer-announcer"),
  panelTabs: document.querySelectorAll(".panel-tab"),
  panelTasks: document.getElementById("panel-tasks"),
  panelHabits: document.getElementById("panel-habits"),
  topNavBtns: document.querySelectorAll(".top-nav-btn"),
  viewFocus: document.getElementById("view-focus"),
  viewTracker: document.getElementById("view-tracker"),
  openSyncBtn: document.getElementById("open-sync-btn"),
  trackerSyncBtn: document.getElementById("tracker-sync-btn"),
  syncModal: document.getElementById("sync-modal"),
  closeSyncBtn: document.getElementById("close-sync-btn"),
  cancelSyncBtn: document.getElementById("cancel-sync-btn"),
  syncStatusMsg: document.getElementById("sync-status-msg"),
  taskForm: document.getElementById("task-form"),
  taskTitleInput: document.getElementById("task-title-input"),
  taskDurationInput: document.getElementById("task-duration-input"),
  taskReminderInput: document.getElementById("task-reminder-input"),
  taskList: document.getElementById("task-list"),
  tasksSummary: document.getElementById("tasks-summary"),
  emptyState: document.getElementById("empty-state"),
  habitForm: document.getElementById("habit-form"),
  habitTitleInput: document.getElementById("habit-title-input"),
  habitFreqInput: document.getElementById("habit-freq-input"),
  habitTimeInput: document.getElementById("habit-time-input"),
  habitList: document.getElementById("habit-list"),
  habitsSummary: document.getElementById("habits-summary"),
  habitsEmpty: document.getElementById("habits-empty"),
  showForm: document.getElementById("show-form"),
  showNameInput: document.getElementById("show-name-input"),
  showUrlInput: document.getElementById("show-url-input"),
  addShowBtn: document.getElementById("add-show-btn"),
  checkShowsBtn: document.getElementById("check-shows-btn"),
  subTabs: document.querySelectorAll(".sub-tab"),
  anilistUserInput: document.getElementById("anilist-user-input"),
  anilistTokenInput: document.getElementById("anilist-token-input"),
  anilistSyncBtn: document.getElementById("anilist-sync-btn"),
  showStatusMsg: document.getElementById("show-status-msg"),
  showList: document.getElementById("show-list"),
  showsEmpty: document.getElementById("shows-empty"),
};

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getCurrentHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.tasks)) state.tasks = parsed.tasks;
    if (Array.isArray(parsed.habits)) state.habits = parsed.habits;
    if (Array.isArray(parsed.shows)) state.shows = parsed.shows;
    if (typeof parsed.activeTaskId === "string") state.activeTaskId = parsed.activeTaskId;
    if (parsed.anilist) {
      state.anilist = {
        username: String(parsed.anilist.username || ""),
        token: String(parsed.anilist.token || ""),
      };
    }
    if (parsed.stats) {
      state.stats = {
        streak: Number(parsed.stats.streak) || 0,
        xp: Number(parsed.stats.xp) || 0,
        completed: Number(parsed.stats.completed) || 0,
        missed: Number(parsed.stats.missed) || 0,
      };
    }
  } catch {
    // Ignore corrupted storage.
  }
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      tasks: state.tasks,
      habits: state.habits,
      shows: state.shows,
      activeTaskId: state.activeTaskId,
      anilist: state.anilist,
      stats: state.stats,
    })
  );
}

function clampMinutes(value, fallback = DEFAULT_MINUTES) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(180, Math.max(1, Math.round(n)));
}

function getActiveTask() {
  return state.tasks.find((t) => t.id === state.activeTaskId) || null;
}

function getActiveDurationMs() {
  const task = getActiveTask();
  return (task ? clampMinutes(task.durationMinutes) : DEFAULT_MINUTES) * 60 * 1000;
}

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatReminder(isoLocal) {
  if (!isoLocal) return "";
  const dt = new Date(isoLocal);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function playTone(notes, type = "sine", stepSec = 0.12) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * stepSec;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Ignore audio restrictions.
  }
}

function sendNotification(title, body) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

function updateNotificationButton() {
  if (!("Notification" in window)) {
    el.notifyBtn.hidden = true;
    return;
  }
  if (Notification.permission === "granted") {
    el.notifyBtn.textContent = "Alerts On";
    el.notifyBtn.disabled = true;
  } else if (Notification.permission === "denied") {
    el.notifyBtn.textContent = "Alerts Blocked";
    el.notifyBtn.disabled = true;
  } else {
    el.notifyBtn.textContent = "Enable Alerts";
    el.notifyBtn.disabled = false;
  }
}

function showReminderBanner(label, message, taskId = null) {
  state.remindedTaskId = taskId;
  el.reminderBannerLabel.textContent = label;
  el.reminderBannerMsg.textContent = message;
  el.reminderStartBtn.hidden = !taskId;
  el.reminderBanner.hidden = false;
}

function launchConfetti() {
  const canvas = el.confettiCanvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ["#22c55e", "#38bdf8", "#f59e0b", "#a855f7", "#ef4444"];
  const pieces = Array.from({ length: 85 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * 120,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    vx: (Math.random() - 0.5) * 4,
    vy: 3 + Math.random() * 5,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.2,
  }));

  let frame = 0;
  function step() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    frame += 1;
    if (frame < 110) {
      requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(step);
}

function showOutcome(kind, title, detail) {
  el.body.dataset.outcome = kind;
  el.outcomeBanner.className = `banner ${kind === "win" ? "banner-win" : "banner-loss"}`;
  el.outcomeTitle.textContent = title;
  el.outcomeDetail.textContent = ` ${detail}`;
  el.outcomeBanner.hidden = false;
  el.timerAnnouncer.textContent = `${title} ${detail}`;
}

function startTimer() {
  const active = getActiveTask();
  if (!active || active.status !== "pending") return;
  if (state.isRunning) return;
  if (state.remainingMs <= 0) {
    state.remainingMs = getActiveDurationMs();
  }
  el.outcomeBanner.hidden = true;
  el.body.dataset.outcome = "idle";
  state.isRunning = true;
  state.endTimeMs = Date.now() + state.remainingMs;
  state.timerIntervalId = window.setInterval(tick, 200);
  el.timerAnnouncer.textContent = `Timer started for ${active.title}.`;
  renderAll();
}

function pauseTimer() {
  if (!state.isRunning) return;
  state.remainingMs = Math.max(0, state.endTimeMs - Date.now());
  state.isRunning = false;
  state.endTimeMs = null;
  window.clearInterval(state.timerIntervalId);
  state.timerIntervalId = null;
  renderAll();
}

function resetTimer() {
  pauseTimer();
  state.remainingMs = getActiveDurationMs();
  renderAll();
}

function tick() {
  if (!state.isRunning) return;
  const remaining = state.endTimeMs - Date.now();
  if (remaining <= 0) {
    failActiveTask();
  } else {
    state.remainingMs = remaining;
    renderTimer();
  }
}

function completeActiveTask() {
  const task = getActiveTask();
  if (!task || task.status !== "pending") return;

  pauseTimer();
  task.status = "completed";
  state.stats.streak += 1;
  const earned = 10 + (state.stats.streak - 1) * 5;
  state.stats.xp += earned;
  state.stats.completed += 1;
  saveState();

  playTone([523.25, 659.25, 783.99, 1046.5], "sine", 0.1);
  launchConfetti();
  showOutcome(
    "win",
    "Task Completed!",
    `You beat the timer on "${task.title}" (+${earned} XP, Streak: ${state.stats.streak}).`
  );
  sendNotification("Task Completed!", `+${earned} XP! Streak is now ${state.stats.streak}.`);
  renderAll();
}

function failActiveTask() {
  window.clearInterval(state.timerIntervalId);
  state.timerIntervalId = null;
  state.isRunning = false;
  state.endTimeMs = null;
  state.remainingMs = 0;

  const task = getActiveTask();
  if (task && task.status === "pending") {
    task.status = "failed";
  }
  const lostStreak = state.stats.streak;
  state.stats.streak = 0;
  state.stats.xp = Math.max(0, state.stats.xp - 5);
  state.stats.missed += 1;
  saveState();

  playTone([220, 185, 146.83], "sawtooth", 0.16);
  const titleText = task ? `"${task.title}" timed out!` : "Time's up!";
  const streakNote = lostStreak > 0 ? `Streak of ${lostStreak} lost and -5 XP.` : "-5 XP penalty applied.";
  showOutcome("loss", "Time's Up — Task Missed!", `${titleText} ${streakNote} Click Retry to try again.`);
  sendNotification("Time's Up — Task Missed!", streakNote);
  renderAll();
}

function checkReminders() {
  const now = Date.now();
  const dueTask = state.tasks.find(
    (t) => t.status === "pending" && t.reminderAt && !t.reminded && new Date(t.reminderAt).getTime() <= now
  );
  if (dueTask) {
    dueTask.reminded = true;
    saveState();
    showReminderBanner(
      "Reminder:",
      `"${dueTask.title}" (${dueTask.durationMinutes} min timer ready)`,
      dueTask.id
    );
    playTone([587.33, 880], "triangle", 0.15);
    sendNotification("Task Reminder", `Time to work on: ${dueTask.title}`);
    renderTasks();
  }

  const today = getTodayKey();
  const nowHHMM = getCurrentHHMM();
  const nowObj = new Date();
  const dueHabit = state.habits.find((h) => {
    if (!h.time || nowHHMM < h.time || h.lastRemindedDate === today || h.lastDoneDate === today) return false;
    const freq = h.freq || "daily";
    if (freq === "weekly") return nowObj.getDay() === (h.anchorDay ?? nowObj.getDay());
    if (freq === "monthly") return nowObj.getDate() === (h.anchorDay ?? nowObj.getDate());
    return true;
  });
  if (dueHabit) {
    dueHabit.lastRemindedDate = today;
    saveState();
    showReminderBanner("Daily Habit:", `Time for "${dueHabit.title}" (${dueHabit.time})`);
    playTone([587.33, 880], "triangle", 0.15);
    sendNotification("Daily Habit Reminder", `Time for: ${dueHabit.title}`);
  }
}

function addTask(title, durationMinutes, reminderAt) {
  const trimmed = title.trim();
  if (!trimmed) return;
  const task = {
    id: crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}`,
    title: trimmed,
    durationMinutes: clampMinutes(durationMinutes),
    reminderAt: reminderAt || "",
    reminded: false,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  state.tasks.push(task);
  if (!state.activeTaskId) {
    state.activeTaskId = task.id;
    state.remainingMs = task.durationMinutes * 60 * 1000;
  }
  saveState();
  renderAll();
}

function selectTask(id) {
  if (state.isRunning) return;
  state.activeTaskId = id;
  state.remainingMs = getActiveDurationMs();
  saveState();
  renderAll();
}

function retryTask(id) {
  if (state.isRunning) return;
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  task.status = "pending";
  state.activeTaskId = id;
  state.remainingMs = clampMinutes(task.durationMinutes) * 60 * 1000;
  saveState();
  renderAll();
}

function deleteTask(id) {
  if (state.isRunning && state.activeTaskId === id) {
    pauseTimer();
  }
  state.tasks = state.tasks.filter((t) => t.id !== id);
  if (state.activeTaskId === id) {
    state.activeTaskId = state.tasks[0]?.id ?? null;
    state.remainingMs = getActiveDurationMs();
  }
  saveState();
  renderAll();
}

function addHabit(title, time, freq = "daily") {
  const trimmed = title.trim();
  if (!trimmed) return;
  const nowObj = new Date();
  const anchorDay = freq === "weekly" ? nowObj.getDay() : freq === "monthly" ? nowObj.getDate() : null;
  state.habits.push({
    id: crypto.randomUUID ? crypto.randomUUID() : `h-${Date.now()}`,
    title: trimmed,
    time: time || "09:00",
    freq,
    anchorDay,
    lastDoneDate: "",
    lastRemindedDate: "",
  });
  saveState();
  renderAll();
}

function toggleHabitToday(id) {
  const habit = state.habits.find((h) => h.id === id);
  if (!habit) return;
  const today = getTodayKey();
  if (habit.lastDoneDate === today) {
    habit.lastDoneDate = "";
    state.stats.xp = Math.max(0, state.stats.xp - 5);
  } else {
    habit.lastDoneDate = today;
    state.stats.xp += 5;
    playTone([523.25, 659.25], "sine", 0.1);
  }
  saveState();
  renderAll();
}

function deleteHabit(id) {
  state.habits = state.habits.filter((h) => h.id !== id);
  saveState();
  renderAll();
}

function stripHtml(html) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

function formatEpisodeLabel(ep) {
  if (!ep) return "";
  const code = `S${String(ep.season).padStart(2, "0")}E${String(ep.number).padStart(2, "0")}`;
  const datePart = ep.airdate ? ` (${ep.airdate})` : "";
  return `${code} — ${ep.name}${datePart}`;
}

async function anilistRequest(query, variables, token = "") {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) {
    throw new Error(json.errors?.[0]?.message || `AniList error (${res.status})`);
  }
  return json.data;
}

async function fetchAniListMedia(searchText, mediaKind) {
  const anilistType = mediaKind === "manhwa" ? "MANGA" : "ANIME";
  const gql = `
    query ($search: String, $type: MediaType) {
      Media(search: $search, type: $type) {
        id
        siteUrl
        status
        episodes
        chapters
        description(asHtml: false)
        coverImage { large }
        bannerImage
        title { english romaji }
        nextAiringEpisode { episode airingAt }
      }
    }
  `;
  const data = await anilistRequest(gql, { search: searchText, type: anilistType });
  const m = data.Media;
  if (!m) throw new Error(`No ${mediaKind} found for "${searchText}".`);

  const title = m.title.english || m.title.romaji;
  const totalCount = mediaKind === "manhwa" ? m.chapters : m.episodes;
  const unit = mediaKind === "manhwa" ? "Ch" : "Ep";
  let latestLabel = totalCount ? `Total ${unit}: ${totalCount}` : "Ongoing";
  let nextLabel = "No upcoming release scheduled";
  let latestKey = String(totalCount || m.status || "");

  if (m.nextAiringEpisode) {
    const airDate = new Date(m.nextAiringEpisode.airingAt * 1000).toLocaleDateString();
    nextLabel = `Ep ${m.nextAiringEpisode.episode} airs ${airDate}`;
    const airedCount = Math.max(0, m.nextAiringEpisode.episode - 1);
    latestLabel = `Latest aired: Ep ${airedCount}`;
    latestKey = `ep-${airedCount}`;
  }

  return {
    mediaType: mediaKind,
    source: "anilist",
    remoteId: m.id,
    name: title,
    status: m.status || "Unknown",
    imageUrl: m.coverImage?.large || m.bannerImage || "",
    description: stripHtml(m.description) || "No description available.",
    siteUrl: m.siteUrl || "",
    totalCount: totalCount || null,
    latestKey,
    latestLabel,
    nextLabel,
  };
}

async function fetchTvMazeSeries(query) {
  const url = `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(query)}&embed[]=nextepisode&embed[]=previousepisode`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(res.status === 404 ? `No series found for "${query}".` : `Lookup failed (${res.status}).`);
  }
  const data = await res.json();
  const prevEp = data._embedded?.previousepisode || null;
  const nextEp = data._embedded?.nextepisode || null;

  return {
    mediaType: "series",
    source: "tvmaze",
    remoteId: data.id,
    name: data.name,
    status: data.status || "Unknown",
    imageUrl: data.image?.medium || data.image?.original || "",
    description: stripHtml(data.summary) || "No description available.",
    siteUrl: data.officialSite || data.url || "",
    totalCount: null,
    latestKey: prevEp ? String(prevEp.id) : "",
    latestLabel: prevEp ? `Latest: ${formatEpisodeLabel(prevEp)}` : "No aired episodes yet",
    nextLabel: nextEp ? `Next: ${formatEpisodeLabel(nextEp)}` : "No upcoming episode scheduled",
  };
}

async function fetchPodcast(query) {
  const url = `https://itunes.apple.com/search?media=podcast&limit=1&term=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Podcast lookup failed (${res.status}).`);
  const data = await res.json();
  const pod = data.results?.[0];
  if (!pod) throw new Error(`No podcast found for "${query}".`);
  return {
    mediaType: "podcasts",
    source: "itunes",
    remoteId: pod.collectionId,
    name: pod.collectionName,
    status: `${pod.trackCount || 0} episodes`,
    imageUrl: pod.artworkUrl600 || pod.artworkUrl100 || "",
    description: `By ${pod.artistName || "Unknown"} · ${pod.primaryGenreName || "Podcast"}`,
    siteUrl: pod.collectionViewUrl || "",
    totalCount: pod.trackCount || null,
    latestKey: String(pod.trackCount || ""),
    latestLabel: `Total episodes: ${pod.trackCount || 0}`,
    nextLabel: pod.releaseDate ? `Last updated: ${pod.releaseDate.slice(0, 10)}` : "",
  };
}

function normalizeGithubRepo(input) {
  const cleaned = input.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
  const parts = cleaned.split("/");
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    throw new Error('Enter a GitHub repo as "owner/repo" (e.g. cli/cli).');
  }
  return `${parts[0]}/${parts[1]}`;
}

async function fetchGithubRelease(input) {
  const repo = normalizeGithubRepo(input);
  const relRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`);
  if (relRes.ok) {
    const rel = await relRes.json();
    return {
      mediaType: "github",
      source: "github",
      remoteId: repo,
      name: repo,
      status: rel.tag_name || "Released",
      imageUrl: rel.author?.avatar_url || "",
      description: stripHtml(rel.body) || rel.name || "Latest GitHub release.",
      siteUrl: rel.html_url || `https://github.com/${repo}`,
      totalCount: null,
      latestKey: rel.tag_name || String(rel.id),
      latestLabel: `Latest: ${rel.tag_name} (${(rel.published_at || "").slice(0, 10)})`,
      nextLabel: rel.name || "",
    };
  }
  const repoRes = await fetch(`https://api.github.com/repos/${repo}`);
  if (!repoRes.ok) throw new Error(`GitHub repo "${repo}" not found.`);
  const info = await repoRes.json();
  return {
    mediaType: "github",
    source: "github",
    remoteId: repo,
    name: repo,
    status: "No releases yet",
    imageUrl: info.owner?.avatar_url || "",
    description: info.description || "GitHub repository.",
    siteUrl: info.html_url || `https://github.com/${repo}`,
    totalCount: null,
    latestKey: "none",
    latestLabel: `Stars: ${info.stargazers_count || 0}`,
    nextLabel: "Watching for first release",
  };
}

function syncYouTubeChannelsToExtension() {
  const channels = state.shows
    .filter((s) => s.mediaType === "youtube" && s.source === "youtube-channel")
    .map((s) => ({
      id: s.id,
      name: s.name,
      handleOrId: s.remoteId,
      siteUrl: s.siteUrl,
      latestKey: s.latestKey || "",
    }));
  window.postMessage(
    { source: "focusflow-app", type: "SYNC_YT_SUBSCRIPTIONS", channels },
    window.location.origin
  );
}

async function addShow(query, customUrl = "") {
  const trimmed = query.trim();
  if (!trimmed) return;

  if (state.activeMedia === "youtube") {
    const cleanUrl = customUrl.trim();
    const isChannel =
      trimmed.startsWith("@") ||
      trimmed.startsWith("UC") ||
      /youtube\.com\/(@|channel\/|c\/)/i.test(cleanUrl || trimmed);
    const handleOrId = cleanUrl || trimmed;
    state.shows.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `yt-${Date.now()}`,
      mediaType: "youtube",
      source: isChannel ? "youtube-channel" : "manual",
      remoteId: handleOrId,
      name: trimmed,
      status: isChannel ? "Channel Alerts On" : "Logged",
      imageUrl: "",
      description: isChannel
        ? "Checked in background by FocusFlow Extension for new video uploads."
        : `YouTube video logged on ${new Date().toLocaleDateString()}.`,
      siteUrl: cleanUrl || (trimmed.startsWith("@") ? `https://www.youtube.com/${trimmed}` : ""),
      totalCount: null,
      progress: isChannel ? 0 : 1,
      latestKey: "",
      latestLabel: isChannel ? "Waiting for extension check" : "Logged manually",
      nextLabel: "",
    });
    saveState();
    syncYouTubeChannelsToExtension();
    el.showStatusMsg.textContent = isChannel
      ? `Subscribed to YouTube channel "${trimmed}" (extension checks for new uploads).`
      : `Logged YouTube video "${trimmed}".`;
    renderShows();
    return;
  }

  if (["streams", "reels"].includes(state.activeMedia)) {
    const labels = {
      streams: "Sports / Live Stream",
      reels: "Reel / Short",
    };
    state.shows.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `m-${Date.now()}`,
      mediaType: state.activeMedia,
      source: "manual",
      remoteId: trimmed,
      name: trimmed,
      status: "Logged",
      imageUrl: "",
      description: `${labels[state.activeMedia]} logged on ${new Date().toLocaleDateString()}.`,
      siteUrl: customUrl.trim(),
      totalCount: null,
      progress: 1,
      latestKey: "",
      latestLabel: `Logged ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      nextLabel: "",
    });
    saveState();
    el.showStatusMsg.textContent = `Added "${trimmed}" to ${labels[state.activeMedia]}.`;
    renderShows();
    return;
  }

  if (!navigator.onLine) {
    el.showStatusMsg.textContent = "You are offline. Connect to the internet to add media.";
    return;
  }

  el.addShowBtn.disabled = true;
  el.showStatusMsg.textContent = `Searching ${state.activeMedia} for "${trimmed}"...`;
  try {
    let item;
    if (state.activeMedia === "series") item = await fetchTvMazeSeries(trimmed);
    else if (state.activeMedia === "podcasts") item = await fetchPodcast(trimmed);
    else if (state.activeMedia === "github") item = await fetchGithubRelease(trimmed);
    else item = await fetchAniListMedia(trimmed, state.activeMedia);

    const existing = state.shows.find(
      (s) => s.source === item.source && s.remoteId === item.remoteId && s.mediaType === item.mediaType
    );
    if (existing) {
      el.showStatusMsg.textContent = `"${item.name}" is already in your ${item.mediaType} tracker.`;
      return;
    }

    state.shows.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `m-${Date.now()}`,
      ...item,
      progress: 0,
    });
    saveState();
    el.showStatusMsg.textContent = `Tracking "${item.name}" (${item.status}).`;
    renderShows();
  } catch (err) {
    el.showStatusMsg.textContent = err.message || "Could not look up title.";
  } finally {
    el.addShowBtn.disabled = false;
  }
}

async function refreshShows(manual = false) {
  if (state.shows.length === 0) return;
  if (!navigator.onLine) {
    if (manual) el.showStatusMsg.textContent = "Offline — will check updates when back online.";
    return;
  }

  if (manual) el.showStatusMsg.textContent = "Checking for new releases...";
  let updatedCount = 0;

  for (const show of state.shows) {
    try {
      let fresh;
      if (show.source === "itunes") {
        fresh = await fetchPodcast(show.name);
      } else if (show.source === "github") {
        fresh = await fetchGithubRelease(show.remoteId);
      } else if (show.source === "tvmaze" || !show.source) {
        const res = await fetch(
          `https://api.tvmaze.com/shows/${show.remoteId || show.tvmazeId}?embed[]=nextepisode&embed[]=previousepisode`
        );
        if (!res.ok) continue;
        const data = await res.json();
        const prevEp = data._embedded?.previousepisode || null;
        const nextEp = data._embedded?.nextepisode || null;
        fresh = {
          status: data.status || show.status,
          latestKey: prevEp ? String(prevEp.id) : show.latestKey || "",
          latestLabel: prevEp ? `Latest: ${formatEpisodeLabel(prevEp)}` : show.latestLabel,
          nextLabel: nextEp ? `Next: ${formatEpisodeLabel(nextEp)}` : "No upcoming episode scheduled",
        };
      } else {
        const gql = `
          query ($id: Int) {
            Media(id: $id) {
              status episodes chapters
              nextAiringEpisode { episode airingAt }
            }
          }
        `;
        const data = await anilistRequest(gql, { id: show.remoteId });
        const m = data.Media;
        if (!m) continue;
        const aired = m.nextAiringEpisode ? Math.max(0, m.nextAiringEpisode.episode - 1) : null;
        const total = show.mediaType === "manhwa" ? m.chapters : m.episodes;
        fresh = {
          status: m.status || show.status,
          latestKey: aired !== null ? `ep-${aired}` : String(total || m.status || ""),
          latestLabel:
            aired !== null
              ? `Latest aired: Ep ${aired}`
              : total
              ? `Total ${show.mediaType === "manhwa" ? "Ch" : "Ep"}: ${total}`
              : show.latestLabel,
          nextLabel: m.nextAiringEpisode
            ? `Ep ${m.nextAiringEpisode.episode} airs ${new Date(m.nextAiringEpisode.airingAt * 1000).toLocaleDateString()}`
            : "No upcoming release scheduled",
        };
      }

      if (fresh.latestKey && show.latestKey && fresh.latestKey !== show.latestKey) {
        showReminderBanner("New Release:", `${show.name} — ${fresh.latestLabel}`);
        playTone([523.25, 659.25, 783.99], "triangle", 0.12);
        sendNotification(`New ${show.name} Release!`, fresh.latestLabel);
        updatedCount += 1;
      }

      Object.assign(show, fresh);
    } catch {
      // Skip transient errors.
    }
  }

  saveState();
  renderShows();
  if (manual) {
    el.showStatusMsg.textContent =
      updatedCount > 0 ? `Found ${updatedCount} new release(s)!` : "All tracked titles are up to date.";
  }
}

async function advanceMediaProgress(id) {
  const show = state.shows.find((s) => s.id === id);
  if (!show) return;
  show.progress = (Number(show.progress) || 0) + 1;
  if (show.totalCount && show.progress > show.totalCount) {
    show.progress = show.totalCount;
  }
  saveState();
  renderShows();

  if (show.source === "anilist" && state.anilist.token && navigator.onLine) {
    try {
      const gql = `
        mutation ($mediaId: Int, $progress: Int) {
          SaveMediaListEntry(mediaId: $mediaId, progress: $progress) { id progress }
        }
      `;
      await anilistRequest(gql, { mediaId: show.remoteId, progress: show.progress }, state.anilist.token);
      el.showStatusMsg.textContent = `Synced "${show.name}" progress (${show.progress}) to AniList.`;
    } catch (err) {
      el.showStatusMsg.textContent = `Saved locally, AniList sync failed: ${err.message}`;
    }
  }
}

function setSyncStatus(msg) {
  if (el.syncStatusMsg) el.syncStatusMsg.textContent = msg;
  if (el.showStatusMsg) el.showStatusMsg.textContent = msg;
}

async function syncAniListList(silent = false) {
  const username = (el.anilistUserInput.value || state.anilist.username || "").trim();
  const token = (el.anilistTokenInput.value || state.anilist.token || "").trim();
  state.anilist = { username, token };
  saveState();

  if (!username) {
    if (!silent) setSyncStatus("Enter your AniList username to sync.");
    return;
  }
  if (!navigator.onLine) {
    if (!silent) setSyncStatus("Connect to the internet to sync with AniList.");
    return;
  }

  el.anilistSyncBtn.disabled = true;
  if (!silent) setSyncStatus(`Syncing AniList for "${username}"...`);
  try {
    const gql = `
      query ($userName: String, $type: MediaType) {
        MediaListCollection(userName: $userName, type: $type, status_in: [CURRENT, REPEATING]) {
          lists {
            entries {
              progress
              media {
                id siteUrl status episodes chapters countryOfOrigin
                description(asHtml: false)
                coverImage { large }
                title { english romaji }
                nextAiringEpisode { episode airingAt }
              }
            }
          }
        }
      }
    `;
    let imported = 0;
    let totalFound = 0;
    for (const type of ["ANIME", "MANGA"]) {
      const data = await anilistRequest(gql, { userName: username, type }, token);
      const entries = (data.MediaListCollection?.lists || []).flatMap((l) => l.entries || []);
      totalFound += entries.length;
      for (const entry of entries) {
        const m = entry.media;
        const mediaType = type === "ANIME" ? "anime" : "manhwa";
        const existing = state.shows.find((s) => s.source === "anilist" && s.remoteId === m.id);
        if (existing) {
          existing.progress = entry.progress || existing.progress;
          continue;
        }
        const aired = m.nextAiringEpisode ? Math.max(0, m.nextAiringEpisode.episode - 1) : null;
        const total = mediaType === "manhwa" ? m.chapters : m.episodes;
        state.shows.push({
          id: crypto.randomUUID ? crypto.randomUUID() : `m-${Date.now()}-${m.id}`,
          mediaType,
          source: "anilist",
          remoteId: m.id,
          name: m.title.english || m.title.romaji,
          status: m.status || "CURRENT",
          imageUrl: m.coverImage?.large || "",
          description: stripHtml(m.description) || "No description available.",
          siteUrl: m.siteUrl || "",
          totalCount: total || null,
          progress: entry.progress || 0,
          latestKey: aired !== null ? `ep-${aired}` : String(total || ""),
          latestLabel: aired !== null ? `Latest aired: Ep ${aired}` : total ? `Total: ${total}` : "Ongoing",
          nextLabel: m.nextAiringEpisode
            ? `Ep ${m.nextAiringEpisode.episode} airs ${new Date(m.nextAiringEpisode.airingAt * 1000).toLocaleDateString()}`
            : "No upcoming release scheduled",
        });
        imported += 1;
      }
    }
    saveState();
    renderShows();
    if (totalFound === 0) {
      if (!silent) {
        setSyncStatus(
          `No Watching/Reading entries found for "${username}". Check that your AniList profile is public (or add an OAuth token) and titles are set to Watching/Reading.`
        );
      }
    } else if (!silent || imported > 0) {
      setSyncStatus(`Synced ${totalFound} title(s) from "${username}" (${imported} new).`);
    }
  } catch (err) {
    if (!silent) setSyncStatus(`AniList sync failed: ${err.message}`);
  } finally {
    el.anilistSyncBtn.disabled = false;
  }
}

function mergeExtensionItems(items) {
  let changed = 0;
  items.forEach((item) => {
    if (!item || !item.name) return;
    const mediaType = item.mediaType || "series";
    const existing = state.shows.find(
      (s) => s.name.toLowerCase() === item.name.toLowerCase() && s.mediaType === mediaType
    );
    if (existing) {
      if ((item.progress || 0) > (existing.progress || 0)) {
        existing.progress = item.progress;
      }
      if (item.latestLabel) existing.latestLabel = item.latestLabel;
      changed += 1;
    } else {
      state.shows.push({
        id: crypto.randomUUID ? crypto.randomUUID() : `ext-${Date.now()}-${Math.random()}`,
        mediaType,
        source: "extension",
        remoteId: item.remoteId || item.name,
        name: item.name,
        status: item.status || "Watching",
        imageUrl: "",
        description: item.description || "Auto-tracked via FocusFlow Browser Extension.",
        siteUrl: item.siteUrl || "",
        totalCount: null,
        progress: item.progress || 1,
        latestKey: "",
        latestLabel: item.latestLabel || "Watched in browser",
        nextLabel: "",
      });
      changed += 1;
    }
  });
  if (changed > 0) {
    saveState();
    renderShows();
  }
}

function switchMediaTab(media) {
  state.activeMedia = media;
  el.subTabs.forEach((tab) => {
    const active = tab.dataset.media === media;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  const placeholders = {
    anime: "Search Anime (e.g. Solo Leveling)",
    series: "Search Series (e.g. Severance)",
    manhwa: "Search Manhwa/Manga (e.g. Omniscient Reader)",
    youtube: "YouTube @handle, Channel ID, or video title",
    podcasts: "Search Podcast (e.g. Lex Fridman)",
    github: "GitHub owner/repo (e.g. cli/cli)",
    streams: "Sports match or stream (e.g. Arsenal vs Chelsea)",
    reels: "Reel or Short title",
  };
  el.showNameInput.placeholder = placeholders[media] || "Search title";
  const isManual = ["youtube", "streams", "reels"].includes(media);
  el.showUrlInput.hidden = !isManual;
  el.addShowBtn.textContent = ["streams", "reels"].includes(media) ? "Log" : "Track";
  renderShows();
}

function deleteShow(id) {
  state.shows = state.shows.filter((s) => s.id !== id);
  saveState();
  renderShows();
}

function switchView(view) {
  el.topNavBtns.forEach((btn) => {
    const active = btn.dataset.view === view;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  el.viewFocus.hidden = view !== "focus";
  el.viewTracker.hidden = view !== "tracker";
}

function switchPanel(panel) {
  state.activePanel = panel;
  el.topNavBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  el.openSyncBtn.addEventListener("click", openSyncModal);
  el.trackerSyncBtn.addEventListener("click", openSyncModal);
  el.closeSyncBtn.addEventListener("click", () => el.syncModal.close());
  el.cancelSyncBtn.addEventListener("click", () => el.syncModal.close());

  el.panelTabs.forEach((tab) => {
    const active = tab.dataset.panel === panel;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  el.panelTasks.hidden = panel !== "tasks";
  el.panelHabits.hidden = panel !== "habits";
}

function openSyncModal() {
  el.anilistUserInput.value = state.anilist.username || "";
  el.anilistTokenInput.value = state.anilist.token || "";
  el.syncStatusMsg.textContent = "";
  el.syncModal.showModal();
}

function renderStats() {
  el.statStreak.textContent = String(state.stats.streak);
  el.statXp.textContent = String(state.stats.xp);
  el.statCompleted.textContent = String(state.stats.completed);
  el.statMissed.textContent = String(state.stats.missed);
}

function renderTimer() {
  const formatted = formatTime(state.remainingMs);
  const active = getActiveTask();
  const canRun = Boolean(active && active.status === "pending");

  el.timerDisplay.textContent = formatted;
  el.startPauseBtn.textContent = state.isRunning ? "Pause" : "Start";
  el.startPauseBtn.disabled = !canRun;
  el.completeNowBtn.disabled = !canRun;
  el.resetBtn.disabled = !canRun;

  if (active) {
    el.activeTaskBanner.innerHTML = `Active task: <strong></strong> (${active.durationMinutes} min)`;
    el.activeTaskBanner.querySelector("strong").textContent = active.title;
  } else {
    el.activeTaskBanner.textContent = "Select or add a task to start";
  }

  document.title = state.isRunning
    ? `${formatted} — ${active?.title || "Focus"} | FocusFlow`
    : "FocusFlow — Task Reminders & Stakes Timer";
}

function renderTasks() {
  el.taskList.innerHTML = "";
  const doneCount = state.tasks.filter((t) => t.status === "completed").length;
  el.tasksSummary.textContent = `${doneCount} / ${state.tasks.length} done`;
  el.emptyState.hidden = state.tasks.length > 0;

  state.tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = "task-item";
    if (task.id === state.activeTaskId) li.classList.add("is-active");
    if (task.status === "completed") li.classList.add("is-completed");
    if (task.status === "failed") li.classList.add("is-failed");

    const main = document.createElement("div");
    main.className = "task-main";

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";
    const durSpan = document.createElement("span");
    durSpan.textContent = `${task.durationMinutes} min`;
    meta.appendChild(durSpan);

    if (task.reminderAt) {
      const remSpan = document.createElement("span");
      remSpan.textContent = task.reminded
        ? `Reminded (${formatReminder(task.reminderAt)})`
        : `Remind: ${formatReminder(task.reminderAt)}`;
      meta.appendChild(remSpan);
    }

    if (task.status === "completed") {
      const tag = document.createElement("span");
      tag.className = "status-tag win";
      tag.textContent = "Completed";
      meta.appendChild(tag);
    } else if (task.status === "failed") {
      const tag = document.createElement("span");
      tag.className = "status-tag loss";
      tag.textContent = "Missed";
      meta.appendChild(tag);
    }

    main.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    if (task.status !== "pending") {
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "icon-btn";
      retryBtn.textContent = "Retry";
      retryBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        retryTask(task.id);
      });
      actions.appendChild(retryBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteTask(task.id);
    });
    actions.appendChild(delBtn);

    li.append(main, actions);
    li.addEventListener("click", () => selectTask(task.id));
    el.taskList.appendChild(li);
  });
}

function renderHabits() {
  el.habitList.innerHTML = "";
  const today = getTodayKey();
  const doneToday = state.habits.filter((h) => h.lastDoneDate === today).length;
  el.habitsSummary.textContent = `${doneToday} / ${state.habits.length} today`;
  el.habitsEmpty.hidden = state.habits.length > 0;

  state.habits.forEach((habit) => {
    const isDone = habit.lastDoneDate === today;
    const li = document.createElement("li");
    li.className = "task-item";
    if (isDone) li.classList.add("is-completed");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = isDone;
    checkbox.setAttribute("aria-label", `Mark "${habit.title}" done today`);
    checkbox.addEventListener("change", () => toggleHabitToday(habit.id));

    const main = document.createElement("div");
    main.className = "task-main";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = habit.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";
    const timeSpan = document.createElement("span");
    timeSpan.textContent = `Daily at ${habit.time}`;
    meta.appendChild(timeSpan);
    if (isDone) {
      const tag = document.createElement("span");
      tag.className = "status-tag win";
      tag.textContent = "Done today";
      meta.appendChild(tag);
    }
    main.append(title, meta);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => deleteHabit(habit.id));

    li.append(checkbox, main, delBtn);
    el.habitList.appendChild(li);
  });
}

function renderShows() {
  el.showList.innerHTML = "";
  const filtered = state.shows.filter((s) => (s.mediaType || "series") === state.activeMedia);
  el.showsEmpty.hidden = filtered.length > 0;

  filtered.forEach((show) => {
    const li = document.createElement("li");
    li.className = "media-card";

    const img = document.createElement("img");
    img.className = "media-banner";
    img.alt = `${show.name} cover`;
    img.loading = "lazy";
    img.src = show.imageUrl || "./icon.svg";

    const body = document.createElement("div");
    body.className = "task-main";

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = `${show.name} (${show.status})`;

    const desc = document.createElement("p");
    desc.className = "media-desc";
    desc.textContent = show.description || "No description available.";

    const meta = document.createElement("div");
    meta.className = "task-meta";
    const latest = document.createElement("span");
    latest.textContent = show.latestLabel || show.latestEpLabel || "";
    const next = document.createElement("span");
    next.textContent = show.nextLabel || show.nextEpLabel || "";
    meta.append(latest, next);

    const footer = document.createElement("div");
    footer.className = "media-footer";
    const unit = show.mediaType === "manhwa" ? "Ch" : "Ep";
    const totalSuffix = show.totalCount ? `/${show.totalCount}` : "";
    const progLabel = document.createElement("span");
    progLabel.className = "status-tag win";
    progLabel.textContent = `${unit} ${show.progress || 0}${totalSuffix}`;

    const plusBtn = document.createElement("button");
    plusBtn.type = "button";
    plusBtn.className = "btn btn-secondary btn-sm";
    plusBtn.textContent = `+1 ${unit}`;
    plusBtn.addEventListener("click", () => advanceMediaProgress(show.id));

    footer.append(progLabel, plusBtn);

    if (show.siteUrl) {
      const link = document.createElement("a");
      link.href = show.siteUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "icon-btn";
      link.textContent = "Open";
      footer.appendChild(link);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-btn";
    delBtn.textContent = "Remove";
    delBtn.addEventListener("click", () => deleteShow(show.id));
    footer.appendChild(delBtn);

    body.append(title, desc, meta, footer);
    li.append(img, body);
    el.showList.appendChild(li);
  });
}

function renderAll() {
  renderStats();
  renderTasks();
  renderHabits();
  renderShows();
  renderTimer();
}

function bindEvents() {
  el.topNavBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  el.openSyncBtn.addEventListener("click", openSyncModal);
  el.trackerSyncBtn.addEventListener("click", openSyncModal);
  el.closeSyncBtn.addEventListener("click", () => el.syncModal.close());
  el.cancelSyncBtn.addEventListener("click", () => el.syncModal.close());

  el.panelTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchPanel(tab.dataset.panel));
  });

  el.subTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchMediaTab(tab.dataset.media));
  });

  el.anilistSyncBtn.addEventListener("click", syncAniListList);

  el.startPauseBtn.addEventListener("click", () => {
    if (state.isRunning) pauseTimer();
    else startTimer();
  });

  el.completeNowBtn.addEventListener("click", completeActiveTask);
  el.resetBtn.addEventListener("click", resetTimer);

  el.notifyBtn.addEventListener("click", async () => {
    if (!("Notification" in window)) return;
    await Notification.requestPermission();
    updateNotificationButton();
  });

  el.reminderStartBtn.addEventListener("click", () => {
    el.reminderBanner.hidden = true;
    if (state.remindedTaskId) {
      pauseTimer();
      state.activeTaskId = state.remindedTaskId;
      state.remainingMs = getActiveDurationMs();
      saveState();
      startTimer();
    }
  });

  el.reminderDismissBtn.addEventListener("click", () => {
    el.reminderBanner.hidden = true;
  });

  el.outcomeDismissBtn.addEventListener("click", () => {
    el.outcomeBanner.hidden = true;
    el.body.dataset.outcome = "idle";
  });

  el.taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addTask(
      el.taskTitleInput.value,
      el.taskDurationInput.value,
      el.taskReminderInput.value
    );
    el.taskTitleInput.value = "";
    el.taskDurationInput.value = String(DEFAULT_MINUTES);
    el.taskReminderInput.value = "";
    el.taskTitleInput.focus();
  });

  el.habitForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addHabit(el.habitTitleInput.value, el.habitTimeInput.value, el.habitFreqInput.value);
    el.habitTitleInput.value = "";
    el.habitTitleInput.focus();
  });

  el.showForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addShow(el.showNameInput.value, el.showUrlInput.value);
    el.showNameInput.value = "";
    el.showUrlInput.value = "";
  });

  el.checkShowsBtn.addEventListener("click", () => refreshShows(true));
  window.addEventListener("online", () => {
    refreshShows(false);
    if (state.anilist.username) syncAniListList(true);
  });

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data || event.data.source !== "focusflow-extension") return;
    if (event.data.type === "SYNC_TRACKED_ITEMS" && Array.isArray(event.data.items)) {
      mergeExtensionItems(event.data.items);
    }
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.code === "Space") {
      e.preventDefault();
      if (state.isRunning) pauseTimer();
      else startTimer();
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      resetTimer();
    }
  });
}

function init() {
  loadState();
  state.remainingMs = getActiveDurationMs();
  el.anilistUserInput.value = state.anilist.username || "";
  el.anilistTokenInput.value = state.anilist.token || "";
  bindEvents();
  updateNotificationButton();
  renderAll();
  window.setInterval(checkReminders, 1000);
  window.setInterval(() => refreshShows(false), SHOW_CHECK_INTERVAL_MS);
  if (navigator.onLine) {
    refreshShows(false);
    if (state.anilist.username) syncAniListList(true);
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

init();
