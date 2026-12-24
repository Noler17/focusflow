# FocusFlow — Task Reminders & Stakes Timer

A lightweight, zero-dependency web app that pairs **task-based reminders** with a **commitment timer** and **reward/penalty stakes**—all persisted locally in your browser.

## Features

- **Task-Based Timer:** Assign a custom duration (`1`–`180` minutes) to each task and click **Start** to commit.
- **Task Reminders:** Set an optional `Remind at` date/time on any task. When due, FocusFlow plays a chime, sends a browser notification (if permitted), and shows a banner with a one-click **Start Timer** button.
- **Completion Rewards:** Click **Complete Task** before `00:00` to earn **`+10 XP`** (+5 XP streak bonus), increment your **Streak**, hear a victory chime, and trigger confetti.
- **Missed Timer Penalty:** Letting the timer hit `00:00` marks the task `Missed`, resets your **Streak** to `0`, deducts **`5 XP`**, and lets you **Retry**.
- **Local Persistence:** Tasks, active selection, and stats (`streak`, `xp`, `completed`, `missed`) are saved in `localStorage`.
- **Keyboard Shortcuts & Accessibility:** `Space` to Start/Pause, `R` to Reset, ARIA live announcements, and responsive layout for desktop and mobile.

## Getting Started

Because `index.html` loads `app.js` as an ES module (`type="module"`), serve the folder over HTTP:

```bash
# Using Python
python -m http.server 8765

# Or using Node.js
npx serve .
```

Then open `http://localhost:8765` in your browser.

## Project Structure

- `index.html` — Semantic page layout, stats bar, reminder/outcome banners, timer, and task form/list.
- `styles.css` — Responsive dark theme, outcome states, and confetti canvas styling.
- `app.js` — Drift-free `Date.now()` timer, reminder scheduler, Web Audio chimes, confetti, and `localStorage` state management.
