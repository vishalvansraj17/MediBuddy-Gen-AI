const $ = (id) => document.getElementById(id);
const form = $("form"), input = $("question"), send = $("send"), log = $("log");
let pending = false, session = 0;

const doc = $("doc");
const LINES = {
  idle: "Ask me anything about health.", listen: "I'm listening…", ready: "Press Enter when you're ready.",
  think: "Let me check the book…", talk: "Here's what I found.", happy: "Anything else?",
  sad: "Oh no, that didn't work.", sleep: "Resting my eyes…", hello: "Hi there!", curious: "Good one to ask!",
};
let moodTimer, pauseTimer, sleepTimer;

// Show a mood; after "ms", move on to "next" or to whatever fits the page.
function mood(name, ms, next) {
  clearTimeout(moodTimer);
  doc.dataset.mood = name;
  $("says").textContent = LINES[name];
  if (ms) moodTimer = setTimeout(() => {
    if (next) mood(next, 2500);
    else mood(pending ? "think" : input.value.trim() ? "listen" : "idle");
  }, ms);
}

function stayAwake() {
  clearTimeout(sleepTimer);
  if (doc.dataset.mood === "sleep") mood("hello", 1500);
  sleepTimer = setTimeout(() => { if (!pending) mood("sleep"); }, 40000);
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text; // textContent: typed HTML is never run
  return node;
}

function scrollDown() {
  $("scroller").scrollTo({ top: $("scroller").scrollHeight, behavior: "smooth" });
}

function addMessage(role) {
  const row = el("div", "msg " + role), bubble = el("div", "bubble");
  if (role !== "user") {
    const mark = el("img", "mark");
    mark.src = document.querySelector("header .mark").src;
    mark.alt = "";
    row.append(mark);
  }
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  row.append(bubble, el("small", "", time));
  log.append(row);
  return { row, bubble };
}

// Fade the answer in word by word, over at most about 1.5 seconds.
function reveal(bubble, text) {
  const parts = text.split(/(\s+)/);
  const step = Math.min(0.04, 1.5 / parts.length);
  parts.forEach((part, i) => {
    const span = el("span", "word", part);
    span.style.animationDelay = i * step + "s";
    bubble.append(span);
  });
  return parts.length * step * 1000 + 1200;
}

function updateComposer() {
  send.disabled = pending || !input.value.trim();
  input.style.height = "auto";
  input.style.height = input.scrollHeight + "px";
}

async function ask(raw) {
  const question = raw.trim();
  if (!question || pending) return;
  const mine = session;
  pending = true;
  $("hero").hidden = true;
  $("reset").hidden = false;
  addMessage("user").bubble.textContent = question;
  input.value = "";
  updateComposer();

  const reply = addMessage("bot");
  const dots = el("span", "dots");
  dots.setAttribute("aria-label", "MediBuddy is looking that up");
  dots.append(el("i"), el("i"), el("i"));
  reply.bubble.append(dots);
  clearTimeout(pauseTimer);
  mood("think");
  scrollDown();
  const slow = setTimeout(() => {
    reply.bubble.append(el("span", "note", "Still working. MediBuddy can take up to a minute to wake up."));
    scrollDown();
  }, 8000);

  let answer = null;
  try {
    const res = await fetch("/get", {
      method: "POST",
      body: new URLSearchParams({ msg: question }),
      signal: AbortSignal.timeout(90000),
    });
    const data = await res.json();
    if (res.ok) answer = data.response;
  } catch (err) {
    console.error(err);
  }
  clearTimeout(slow);
  if (mine !== session) return; // "New chat" was pressed while waiting

  reply.bubble.textContent = "";
  if (answer) mood("talk", reveal(reply.bubble, answer), "happy");
  else {
    mood("sad", 4000);
    reply.row.classList.add("failed");
    reply.bubble.textContent = "MediBuddy couldn't answer just now. Please try again.";
  }
  pending = false;
  updateComposer();
  scrollDown();
}

form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
input.addEventListener("input", () => {
  updateComposer();
  clearTimeout(pauseTimer);
  if (pending) return;
  mood(input.value.trim() ? "listen" : "idle");
  if (input.value.trim()) pauseTimer = setTimeout(() => mood("ready"), 1800);
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
});
document.querySelectorAll(".chips button").forEach((b) => b.addEventListener("click", () => ask(b.textContent)));
$("reset").addEventListener("click", () => {
  session++;
  pending = false;
  log.textContent = "";
  $("hero").hidden = false;
  $("reset").hidden = true;
  updateComposer();
  input.focus();
  clearTimeout(pauseTimer);
  mood("hello", 2500);
});

document.querySelectorAll(".chips button").forEach((b) => {
  b.addEventListener("mouseenter", () => { if (!pending) mood("curious"); });
  b.addEventListener("mouseleave", () => { if (!pending) mood("idle"); });
});
doc.querySelector("svg").addEventListener("click", () => { if (!pending) mood("hello", 2000); });
// Her eyes follow the pointer.
document.addEventListener("pointermove", (e) => {
  const r = doc.getBoundingClientRect();
  const dx = e.clientX - (r.left + 60), dy = e.clientY - (r.top + 50);
  const d = Math.hypot(dx, dy) || 1;
  doc.style.setProperty("--x", (dx / d) * 2 + "px");
  doc.style.setProperty("--y", (dy / d) * 2 + "px");
  stayAwake();
});
["keydown", "pointerdown"].forEach((t) => document.addEventListener(t, stayAwake));
mood("hello", 2500);
stayAwake();
