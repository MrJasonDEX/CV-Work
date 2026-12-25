const API = "https://jtuujmfivkmwezwsckxm.supabase.co/functions/v1/maci-profile";
const app = document.getElementById("app");
const toastEl = document.getElementById("toast");
let profileExists = false;
let mumAnswer = "";
let selectedAge = null;
let enteredCode = "";
let firstCode = "";
let codeMode = "login";
let sessionToken = "";
let profile = { name: "Maci", age: null, progress: {} };
let currentArea = "home";
let clinicPatient = "🐰";
let clinicTool = "";
let petChoice = "🐶";
let petMood = "happy";
let beauty = { colour: "#f5a5d1", hair: "🎀", sparkle: "✨" };
let artColour = "#e86aaa";
let memory = { deck: [], opened: [], matched: [], moves: 0 };

const defaults = () => ({
  stars: 0, clinicVisits: 0, petsLoved: 0, village: [], artSaved: 0,
  beauty: { colour: "#f5a5d1", hair: "🎀", sparkle: "✨" }
});
function say(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(say.timer);
  say.timer = setTimeout(() => toastEl.classList.remove("show"), 2400);
}
async function api(action, payload = {}, token = "") {
  const response = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Please try again.");
  return data;
}
function dots(step) {
  return '<div class="step-dots"><span class="' + (step >= 1 ? "active" : "") + '"></span><span class="' + (step >= 2 ? "active" : "") + '"></span><span class="' + (step >= 3 ? "active" : "") + '"></span></div>';
}
function showWelcome() {
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">A little world of your own</div><div class="hero-art">🏡 🧸 🌷</div><h1>Welcome, Maci!</h1><p class="subtitle">A magical little world full of tiny homes, cuddly patients, lovely pets and lots of sparkle. And guess what? <strong>It is made especially for you.</strong></p><button class="primary wide" id="startBtn">Come on in 💗</button><div class="gate-footer">Made with love, just for Maci</div></section>';
  document.getElementById("startBtn").textContent = profileExists ? "Come on in 💗" : "Grown-up: set up Maci's world";
  document.getElementById("startBtn").addEventListener("click", () => profileExists ? showLogin() : showParentSetup());
}
function showParentSetup() {
  const choices = ["Nevada", "Olivia", "Sophie"].sort(() => Math.random() - 0.5);
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">A little question just for you</div><div class="hero-art">💗 👩‍👧 🌸</div><h2>What is your mum\'s name, Maci?</h2><p class="subtitle">Pick the right name below to continue!</p><div class="age-grid" style="grid-template-columns:1fr;max-width:340px;margin:22px auto">' +
    choices.map(name => '<button class="age-choice mum-choice" data-mum="' + name + '">' + name + '</button>').join("") +
    '</div><p class="hint" id="mumHint">Choose one answer 💕</p><div class="gate-footer">A little secret to help keep your world special.</div></section>';
  app.querySelectorAll("[data-mum]").forEach(btn => btn.addEventListener("click", () => {
    if (btn.dataset.mum !== "Nevada") {
      document.getElementById("mumHint").textContent = "Not quite! Have another little think 💗";
      btn.classList.add("wrong");
      return;
    }
    mumAnswer = btn.dataset.mum;
    btn.classList.add("selected");
    document.getElementById("mumHint").textContent = "That's right! 💗";
    setTimeout(showAge, 550);
  }));
}
function showAge() {
  selectedAge = null;
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">Your very own profile</div>' + dots(1) + '<div class="hero-art">🎀 🦄 🐾</div><h2>How old are you, Maci?</h2><p class="subtitle">Tap your age below!</p><div class="age-grid">' +
    Array.from({length:9},(_,i)=>i+4).map(age=>'<button class="age-choice" data-age="'+age+'">'+age+'</button>').join("") +
    '</div><p class="hint" id="ageHint">Choose your number to continue</p><button class="primary wide" id="ageNext" disabled>Next ✨</button><button class="back-button" id="ageBack">← Back</button><div class="gate-footer">Your little world is private and just for you.</div></section>';
  app.querySelectorAll("[data-age]").forEach(btn => btn.addEventListener("click", () => {
    selectedAge = Number(btn.dataset.age);
    app.querySelectorAll("[data-age]").forEach(b => b.classList.toggle("selected", b === btn));
    document.getElementById("ageHint").textContent = "Lovely! " + selectedAge + " it is 💗";
    document.getElementById("ageNext").disabled = false;
  }));
  document.getElementById("ageNext").addEventListener("click", createMaciProfile);
  document.getElementById("ageBack").addEventListener("click", showParentSetup);
}
function showLogin() {
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">Your special place is waiting</div><div class="hero-art">🌸 🏡 💗</div><h1>Welcome back, Maci!</h1><p class="subtitle">This is made just for you. What is your secret word?</p><input class="parent-code" id="loginWord" type="password" maxlength="20" autocomplete="off" placeholder="Type your secret word" aria-label="Secret word"><p class="hint" id="codeHint">Hint: it is a special place name 💗</p><button class="primary wide" id="loginBtn">Open my world ✨</button><div class="gate-footer">If you need help, ask your grown-up.</div></section>';
  const input = document.getElementById("loginWord");
  document.getElementById("loginBtn").addEventListener("click", async () => {
    const button = document.getElementById("loginBtn");
    button.disabled = true;
    button.textContent = "Opening your world…";
    try {
      const data = await api("login", { code: input.value.trim().toLowerCase() });
      sessionToken = data.token;
      profile = data.profile;
      profile.progress = { ...defaults(), ...(data.profile.progress || {}) };
      enterWorld();
    } catch (error) {
      document.getElementById("codeHint").textContent = error.message;
      input.value = "";
      button.disabled = false;
      button.textContent = "Open my world ✨";
    }
  });
  input.addEventListener("keydown", e => { if (e.key === "Enter") document.getElementById("loginBtn").click(); });
}

