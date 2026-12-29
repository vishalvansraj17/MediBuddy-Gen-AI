const $ = (id) => document.getElementById(id);
const form = $("form"), input = $("question"), send = $("send"), log = $("log");
let pending = false, session = 0;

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
  if (answer) reveal(reply.bubble, answer);
  else {
    reply.row.classList.add("failed");
    reply.bubble.textContent = "MediBuddy couldn't answer just now. Please try again.";
  }
  pending = false;
  updateComposer();
  scrollDown();
}

form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
input.addEventListener("input", updateComposer);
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
});
