const STORAGE_KEY = "focusflow.stakes.v1";
const DEFAULT_MINUTES = 25;

const state = {
  tasks: [],
  activeTaskId: null,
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
  taskForm: document.getElementById("task-form"),
  taskTitleInput: document.getElementById("task-title-input"),
  taskDurationInput: document.getElementById("task-duration-input"),
  taskReminderInput: document.getElementById("task-reminder-input"),
  taskList: document.getElementById("task-list"),
  tasksSummary: document.getElementById("tasks-summary"),
  emptyState: document.getElementById("empty-state"),
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.tasks)) state.tasks = parsed.tasks;
    if (typeof parsed.activeTaskId === "string") state.activeTaskId = parsed.activeTaskId;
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
      activeTaskId: state.activeTaskId,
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
  if (!dueTask) return;

  dueTask.reminded = true;
  saveState();
  state.remindedTaskId = dueTask.id;
  el.reminderBannerMsg.textContent = `"${dueTask.title}" (${dueTask.durationMinutes} min timer ready)`;
  el.reminderBanner.hidden = false;
  playTone([587.33, 880], "triangle", 0.15);
  sendNotification("Task Reminder", `Time to work on: ${dueTask.title}`);
  renderTasks();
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

function renderAll() {
  renderStats();
  renderTasks();
  renderTimer();
}

function bindEvents() {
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
  bindEvents();
  updateNotificationButton();
  renderAll();
  window.setInterval(checkReminders, 1000);

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

init();
