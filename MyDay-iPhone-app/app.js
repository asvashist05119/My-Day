"use strict";
const $ = id => document.getElementById(id);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { alert("Could not save. Please turn off Private Browsing."); } };
const pad = n => String(n).padStart(2, "0");
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const long = d => d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

let tasks = read("tasks", []), name = read("name", "Aakash");
let selected = key(new Date()), view = fromKey(selected), editing = null, lastDay = selected;
view.setDate(1);

function home() {
  const n = new Date();
  $("hello").textContent = `Hello ${name}`;
  $("today").textContent = long(n);
  const dayNo = Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000);
  $("quote").textContent = QUOTES[dayNo % QUOTES.length];
}

function calendar() {
  $("month").textContent = view.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const cal = $("cal");
  cal.replaceChildren(...["Su","Mo","Tu","We","Th","Fr","Sa"].map(t => Object.assign(document.createElement("span"), { textContent: t })));
  const y = view.getFullYear(), m = view.getMonth();
  for (let i = 0; i < view.getDay(); i++) cal.append(document.createElement("span"));
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const k = key(new Date(y, m, d)), b = document.createElement("button");
    b.textContent = d;
    b.className = "day" + (k === key(new Date()) ? " today" : "") + (k === selected ? " sel" : "") + (tasks.some(t => t.date === k) ? " has" : "");
    b.onclick = () => { selected = k; resetForm(); render(); };
    cal.append(b);
  }
}

function list() {
  $("seltitle").textContent = long(fromKey(selected));
  const day = tasks.filter(t => t.date === selected).sort((a, b) => a.start.localeCompare(b.start));
  if (!day.length) { $("list").textContent = "No tasks yet. Add one below."; return; }
  $("list").replaceChildren(...day.map(t => {
    const row = document.createElement("div");
    row.className = "task" + (t.done ? " done" : "");
    const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: t.done });
    box.onchange = () => { t.done = box.checked; save(); };
    const txt = document.createElement("div");
    txt.className = "txt";
    txt.append(Object.assign(document.createElement("small"), { textContent: t.start + (t.end ? " – " + t.end : "") }), t.title);
    const btn = (icon, label, fn) => { const b = document.createElement("button"); b.textContent = icon; b.ariaLabel = label; b.onclick = fn; return b; };
    row.append(box, txt,
      btn("🔔", "Add reminder", () => reminder(t)),
      btn("✏️", "Edit", () => {
        editing = t.id; $("title").value = t.title; $("start").value = t.start; $("end").value = t.end;
        $("save").textContent = "Save changes"; $("cancel").hidden = false; $("title").focus();
      }),
      btn("🗑", "Delete", () => {
        if (confirm(`Delete "${t.title}"? If you added a reminder, delete it in the Calendar app too.`)) {
          tasks = tasks.filter(x => x !== t); resetForm(); save();
        }
      }));
    return row;
  }));
}

function render() { calendar(); list(); }
function save() { write("tasks", tasks); render(); }
function resetForm() { editing = null; $("form").reset(); $("save").textContent = "Add task"; $("cancel").hidden = true; }

// A calendar event with an alarm 5 minutes before: iPhone rings it even when this app is closed.
function ics(t) {
  const stamp = (date, time) => date.replaceAll("-", "") + "T" + time.replace(":", "") + "00";
  const esc = s => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  let endDate = t.date, endTime = t.end;
  if (!t.end || t.end <= t.start) {
    const e = new Date(`${t.date}T${t.start}:00`); e.setMinutes(e.getMinutes() + 30);
    endDate = key(e); endTime = `${pad(e.getHours())}:${pad(e.getMinutes())}`;
  }
  const now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//MyDay//EN","BEGIN:VEVENT",
    `UID:${t.id}@myday`, `DTSTAMP:${now}`, `DTSTART:${stamp(t.date, t.start)}`, `DTEND:${stamp(endDate, endTime)}`,
    `SUMMARY:${esc(t.title)}`, "BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${esc(t.title)}`,"TRIGGER:-PT5M","END:VALARM",
    "END:VEVENT","END:VCALENDAR"].join("\r\n");
}
function reminder(t) {
  const url = URL.createObjectURL(new Blob([ics(t)], { type: "text/calendar" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "task.ics" });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Extra banner while the app is open.
const alerted = new Set();
function check() {
  const now = new Date();
  for (const t of tasks) {
    const left = new Date(`${t.date}T${t.start}:00`) - now, tag = t.id + t.date + t.start;
    if (!t.done && left > 0 && left <= 5 * 60000 && !alerted.has(tag)) {
      alerted.add(tag);
      $("alert").textContent = `⏰ ${t.title} starts at ${t.start} (tap to close)`;
      $("alert").hidden = false;
    }
  }
  if (key(now) !== lastDay) { lastDay = selected = key(now); view = new Date(now.getFullYear(), now.getMonth(), 1); resetForm(); render(); }
  home();
}

$("alert").onclick = () => $("alert").hidden = true;
$("hello").onclick = () => { const n = prompt("Your name", name); if (n && n.trim()) { name = n.trim(); write("name", name); home(); } };
$("go").onclick = () => { $("home").hidden = true; $("planner").hidden = false; render(); };
$("back").onclick = () => { $("planner").hidden = true; $("home").hidden = false; };
$("prev").onclick = () => { view.setMonth(view.getMonth() - 1); calendar(); };
$("next").onclick = () => { view.setMonth(view.getMonth() + 1); calendar(); };
$("cancel").onclick = resetForm;
$("form").onsubmit = e => {
  e.preventDefault();
  const title = $("title").value.trim(); if (!title) return;
  const data = { title, date: selected, start: $("start").value, end: $("end").value };
  let t = tasks.find(x => x.id === editing);
  if (t) Object.assign(t, data);
  else tasks.push(t = { id: Date.now().toString(36), done: false, ...data });
  const wants = $("remind").checked;
  resetForm(); save(); check();
  if (wants) reminder(t);
};
document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
setInterval(check, 15000);
home(); check();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
