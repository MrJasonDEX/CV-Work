const API = "https://jtuujmfivkmwezwsckxm.supabase.co/functions/v1/maci-profile";
const app = document.getElementById("app");
const toastEl = document.getElementById("toast");
let profileExists = false;
let setupKey = "";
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
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">A grown-up&#39;s little job</div><div class="hero-art">🔑 💗</div><h2>Let&#39;s make Maci&#39;s world hers</h2><p class="subtitle">Grown-up, enter the one-time setup code to create Maci&#39;s private profile. You only need this once.</p><input class="parent-code" id="setupKeyInput" type="text" maxlength="10" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="10-character setup code" aria-label="One-time grown-up setup code"><p class="hint" id="setupHint">This keeps someone else from claiming her page first.</p><button class="primary wide" id="setupContinue">Continue to Maci&#39;s profile</button><button class="back-button" id="setupBack">← Back</button></section>';
  const input = document.getElementById("setupKeyInput");
  input.addEventListener("input", () => { input.value = input.value.toUpperCase().replace(/[^A-F0-9]/g,"").slice(0,10); });
  document.getElementById("setupContinue").addEventListener("click", () => {
    const value = input.value.trim();
    if (!/^[A-F0-9]{10}$/.test(value)) { document.getElementById("setupHint").textContent = "Please enter the full 10-character code."; return; }
    setupKey = value;
    showAge();
  });
  document.getElementById("setupBack").addEventListener("click", showWelcome);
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
  document.getElementById("ageNext").addEventListener("click", showCreateCode);
  document.getElementById("ageBack").addEventListener("click", showParentSetup);
}
function codeDots() {
  return '<div class="code-dots">' + Array.from({length:6},(_,i)=>'<span class="code-dot '+(i<enteredCode.length?'filled':'')+'"></span>').join("") + '</div>';
}
function keypad() {
  const keys = ["1","2","3","4","5","6","7","8","9","clear","0","back"];
  return '<div class="keypad">' + keys.map(k=>'<button class="key '+(k==="clear"||k==="back"?"action":"")+'" data-key="'+k+'">'+(k==="clear"?"Clear":k==="back"?"⌫":k)+'</button>').join("") + '</div>';
}
function showCreateCode(confirming = false) {
  codeMode = confirming ? "confirm" : "create";
  enteredCode = "";
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">Your secret number</div>' + dots(confirming?3:2) +
    '<div class="hero-art">🔐 💖</div><h2>'+(confirming?"Type it one more time":"Create your secret code")+'</h2><p class="subtitle">'+(confirming?"Just to make sure we got it right!":"Choose six numbers that you will remember. Ask a grown-up to help you keep it safe.")+'</p>' +
    codeDots()+keypad()+'<p class="hint" id="codeHint">Enter 6 numbers</p><button class="primary wide" id="codeNext" disabled>'+(confirming?"Finish my world 🌈":"Continue")+'</button><button class="back-button" id="codeBack">← Go back</button><div class="gate-footer">Your code is protected. It is never shown on the screen.</div></section>';
  wireKeypad();
  document.getElementById("codeNext").addEventListener("click", async () => {
    if (enteredCode.length !== 6) return;
    if (!confirming) {
      firstCode = enteredCode;
      showCreateCode(true);
      return;
    }
    if (enteredCode !== firstCode) {
      firstCode = "";
      document.getElementById("codeHint").textContent = "Those numbers were different. Let's choose your code again.";
      setTimeout(() => showCreateCode(false), 900);
      return;
    }
    const button = document.getElementById("codeNext");
    button.disabled = true;
    button.textContent = "Making your world…";
    try {
      const data = await api("create", { age: selectedAge, code: firstCode, setup_key: setupKey });
      sessionToken = data.token;
      profile = data.profile;
      profile.progress = defaults();
      firstCode = "";
      setupKey = "";
      enterWorld();
    } catch (error) {
      button.disabled = false;
      document.getElementById("codeHint").textContent = error.message;
      if (error.message.includes("already")) {
        profileExists = true;
        setupKey = "";
        setTimeout(showLogin, 1000);
      }
    }
  });
  document.getElementById("codeBack").addEventListener("click", () => confirming ? showCreateCode(false) : showAge());
}
function wireKeypad() {
  app.querySelectorAll("[data-key]").forEach(btn => btn.addEventListener("click", () => {
    const key = btn.dataset.key;
    if (key === "clear") enteredCode = "";
    else if (key === "back") enteredCode = enteredCode.slice(0,-1);
    else if (enteredCode.length < 6) enteredCode += key;
    const old = app.querySelector(".code-dots");
    if (old) old.outerHTML = codeDots();
    const nextButton = document.getElementById("codeNext") || document.getElementById("loginBtn");
    if (nextButton) nextButton.disabled = enteredCode.length !== 6;
    document.getElementById("codeHint").textContent = enteredCode.length === 6 ? "All six numbers entered!" : enteredCode.length + " of 6 numbers";
  }));
}
function showLogin() {
  codeMode = "login";
  enteredCode = "";
  app.innerHTML = '<section class="gate-card"><div class="eyebrow">Your special place is waiting</div><div class="hero-art">🌸 🏡 💗</div><h1>Welcome back, Maci!</h1><p class="subtitle">This is made just for you. Pop in your secret six-number code to open your magical world.</p>'+codeDots()+keypad()+'<p class="hint" id="codeHint">Enter your secret code</p><button class="primary wide" id="loginBtn" disabled>Open my world ✨</button><div class="gate-footer">If you need help with your code, ask your grown-up.</div></section>';
  wireKeypad();
  document.getElementById("loginBtn").addEventListener("click", async () => {
    const button = document.getElementById("loginBtn");
    button.disabled = true;
    button.textContent = "Opening your world…";
    try {
      const data = await api("login", { code: enteredCode });
      sessionToken = data.token;
      profile = data.profile;
      profile.progress = { ...defaults(), ...(data.profile.progress || {}) };
      enterWorld();
    } catch (error) {
      document.getElementById("codeHint").textContent = error.message;
      enteredCode = "";
      app.querySelector(".code-dots").outerHTML = codeDots();
      button.disabled = true;
      button.textContent = "Open my world ✨";
    }
  });
}
function saveProgress() {
  if (!sessionToken) return;
  api("save", { progress: profile.progress }, sessionToken).catch(error => say(error.message));
}
function addStar(message) {
  profile.progress.stars = Number(profile.progress.stars || 0) + 1;
  saveProgress();
  say(message || "You earned a star! ⭐");
  renderHomeStats();
}
function enterWorld() {
  if (!profile.progress || !Object.keys(profile.progress).length) profile.progress = defaults();
  profile.progress = { ...defaults(), ...profile.progress };
  beauty = { ...beauty, ...(profile.progress.beauty || {}) };
  currentArea = "home";
  renderWorld();
}
function renderWorld() {
  app.innerHTML = '<div class="world"><header class="topbar"><div class="brand"><div class="brand-mark">🌷</div><div><div class="brand-name">Maci\'s Magical World</div><div class="brand-sub">A little world made just for you</div></div></div><div class="star-pill">⭐ <span id="starCount">'+(profile.progress.stars||0)+'</span></div></header><div id="worldContent"></div></div><nav class="bottom-nav" aria-label="Main menu"><button class="nav-button active" data-nav="home"><span>🏡</span><span>Home</span></button><button class="nav-button" data-nav="clinic"><span>🩺</span><span>Clinic</span></button><button class="nav-button" data-nav="village"><span>🏘️</span><span>Village</span></button><button class="nav-button" data-nav="beauty"><span>💄</span><span>Beauty</span></button><button class="nav-button" data-nav="pets"><span>🐾</span><span>Pets</span></button></nav>';
  app.querySelectorAll("[data-nav]").forEach(btn => btn.addEventListener("click", () => goArea(btn.dataset.nav)));
  renderHome();
}
function renderHomeStats() {
  const star = document.getElementById("starCount");
  if (star) star.textContent = profile.progress.stars || 0;
}
function goArea(area) {
  currentArea = area;
  app.querySelectorAll("[data-nav]").forEach(btn => btn.classList.toggle("active", btn.dataset.nav === area));
  if (area === "home") renderHome();
  if (area === "clinic") renderClinic();
  if (area === "village") renderVillage();
  if (area === "beauty") renderBeauty();
  if (area === "pets") renderPets();
}
function renderHome() {
  const content = document.getElementById("worldContent");
  content.innerHTML = '<section class="welcome-banner"><div><div class="eyebrow">Your very own happy place</div><h1>Hello, Maci! 💗</h1><p>What lovely adventure shall we have today?</p></div><div class="banner-characters">🐰 🧸 🌈</div></section><div class="section-head"><div><h2>Pick a little adventure</h2><p>Tap a place to explore!</p></div></div><div class="world-grid"><button class="tile pink" data-go="village"><span class="tile-emoji">🏡 🐿️</span><div><h3>Tiny Town</h3><p>Make a cosy little village for animal families.</p></div></button><button class="tile lilac" data-go="clinic"><span class="tile-emoji">🩺 🧸</span><div><h3>Little Toy Clinic</h3><p>Help cuddly toys and animal friends feel better.</p></div></button><button class="tile peach" data-go="beauty"><span class="tile-emoji">💄 🎀</span><div><h3>Beauty Boutique</h3><p>Try pretty colours, bows and sparkles.</p></div></button><button class="tile mint" data-go="pets"><span class="tile-emoji">🐶 🐱</span><div><h3>Pet Garden</h3><p>Look after your lovely little animal friends.</p></div></button><button class="tile yellow" data-go="art"><span class="tile-emoji">🎨 🖍️</span><div><h3>Colour & Create</h3><p>Draw a picture and make something wonderful.</p></div></button><button class="tile blue" data-go="memory"><span class="tile-emoji">🧩 ⭐</span><div><h3>Memory Garden</h3><p>Find the matching pictures in this little game.</p></div></button></div><div class="section-head"><div><h2>Your little collection</h2><p>Look at all the stars you have earned!</p></div><div class="star-pill">⭐ '+(profile.progress.stars||0)+' stars</div></div>';
  content.querySelectorAll("[data-go]").forEach(btn => btn.addEventListener("click", () => {
    const target = btn.dataset.go;
    if (["art","memory"].includes(target)) {
      currentArea = target;
      app.querySelectorAll("[data-nav]").forEach(b=>b.classList.remove("active"));
      if (target === "art") renderArt(); else renderMemory();
    } else goArea(target);
  }));
}
function areaHeader(icon,title,desc) {
  return '<button class="back-button" data-home>← Back to my world</button><div class="area-hero"><div class="big-icon">'+icon+'</div><div><h2>'+title+'</h2><p>'+desc+'</p></div></div>';
}
function bindBack() { const b=document.querySelector("[data-home]"); if(b)b.addEventListener("click",()=>goArea("home")); }
function renderClinic() {
  const c=document.getElementById("worldContent");
  c.innerHTML='<section class="area-panel">'+areaHeader("🩺","Little Toy Clinic","Oh dear! Who needs a little helping hand today?")+'<h3>Choose your patient</h3><div class="choice-row">'+[["🐰","Bunny"],["🧸","Teddy"],["🐶","Puppy"],["🐱","Kitty"]].map(([e,n])=>'<button class="choice '+(clinicPatient===e?"selected":"")+'" data-patient="'+e+'"><span class="choice-emoji">'+e+'</span>'+n+'</button>').join("")+'</div><h3>What shall we use?</h3><div class="choice-row">'+[["🩹","Plaster"],["🩺","Stethoscope"],["🩷","Cuddle"],["🧴","Magic cream"]].map(([e,n])=>'<button class="choice" data-tool="'+e+'"><span class="choice-emoji">'+e+'</span>'+n+'</button>').join("")+'</div><button class="primary wide" id="treatBtn" disabled>Help my patient 💗</button><div id="clinicResult"></div></section>';
  c.querySelectorAll("[data-patient]").forEach(b=>b.addEventListener("click",()=>{clinicPatient=b.dataset.patient;clinicTool="";renderClinic();}));
  c.querySelectorAll("[data-tool]").forEach(b=>b.addEventListener("click",()=>{clinicTool=b.dataset.tool;c.querySelectorAll("[data-tool]").forEach(x=>x.classList.toggle("selected",x===b));document.getElementById("treatBtn").disabled=false;}));
  document.getElementById("treatBtn").addEventListener("click",()=>{profile.progress.clinicVisits=(profile.progress.clinicVisits||0)+1;addStar("You made "+clinicPatient+" feel better! ⭐");document.getElementById("clinicResult").innerHTML='<div class="play-result"><span class="result-emoji">'+clinicPatient+' '+clinicTool+' 💖</span><strong>Hooray! Your patient feels much better!</strong><p>You are a brilliant little doctor.</p></div>';});
  bindBack();
}
function renderVillage() {
  const spots=[["🏠","Cosy cottage"],["🛍️","Little shop"],["☕","Cuddle café"],["🌳","Picnic park"],["🎠","Playground"],["🌷","Flower garden"]];
  const chosen=profile.progress.village||[];
  const c=document.getElementById("worldContent");
  c.innerHTML='<section class="area-panel">'+areaHeader("🏡","Tiny Town","Build a lovely little place for your animal families.")+'<p class="small-note">Tap the places you would like to add to your village. You can change them whenever you like!</p><div class="village-grid">'+spots.map(([e,n],i)=>'<button class="village-spot choice '+(chosen.includes(i)?"selected":"")+'" data-spot="'+i+'"><span style="font-size:2rem">'+e+'</span><strong>'+n+'</strong><span class="small-note">'+(chosen.includes(i)?"In your village ✓":"Tap to add")+'</span></button>').join("")+'</div><div class="play-result"><span class="result-emoji">🐿️ 🐰 🦔</span><strong>Your tiny town is full of friendly neighbours!</strong></div></section>';
  c.querySelectorAll("[data-spot]").forEach(b=>b.addEventListener("click",()=>{const i=Number(b.dataset.spot);const arr=profile.progress.village||[];profile.progress.village=arr.includes(i)?arr.filter(x=>x!==i):[...arr,i];saveProgress();renderVillage();}));
  bindBack();
}
function renderBeauty() {
  const c=document.getElementById("worldContent");
  const colours=[["#f5a5d1","Pink"],["#bba7f4","Lilac"],["#ffd58f","Peach"],["#a9dfcb","Mint"],["#9ec8f2","Sky"]];
  const hairs=["🎀","👑","🌸","🦋","✨"];
  c.innerHTML='<section class="area-panel">'+areaHeader("💄","Beauty Boutique","A make-believe makeover studio full of lovely colours.")+'<div class="beauty-preview" id="beautyPreview" style="background:linear-gradient(135deg,'+beauty.colour+',#fff0f8)">'+beauty.hair+' 💗 '+beauty.sparkle+'</div><h3>Pick a pretty colour</h3><div class="choice-row">'+colours.map(([hex,name])=>'<button class="swatch '+(beauty.colour===hex?"selected":"")+'" style="background:'+hex+'" aria-label="'+name+'" data-colour="'+hex+'"></button>').join("")+'</div><h3>Choose your finishing touch</h3><div class="choice-row">'+hairs.map(h=>'<button class="choice '+(beauty.hair===h?"selected":"")+'" data-hair="'+h+'">'+h+'</button>').join("")+'</div><button class="primary wide" id="saveLook">Save my lovely look ✨</button><p class="small-note" style="margin-top:12px">Just pretend play — no real products or purchases.</p></section>';
  c.querySelectorAll("[data-colour]").forEach(b=>b.addEventListener("click",()=>{beauty.colour=b.dataset.colour;renderBeauty();}));
  c.querySelectorAll("[data-hair]").forEach(b=>b.addEventListener("click",()=>{beauty.hair=b.dataset.hair;renderBeauty();}));
  document.getElementById("saveLook").addEventListener("click",()=>{profile.progress.beauty={...beauty};addStar("Your beautiful look is saved! 💗");});
  bindBack();
}
function renderPets() {
  const pets=["🐶","🐱","🐰","🐹","🦄"];
  const c=document.getElementById("worldContent");
  c.innerHTML='<section class="area-panel">'+areaHeader("🐾","Pet Garden","Choose a little friend and give them some love.")+'<div class="choice-row">'+pets.map(p=>'<button class="choice '+(petChoice===p?"selected":"")+'" data-pet="'+p+'">'+p+'</button>').join("")+'</div><div class="pet-stage" id="petStage">'+petChoice+'</div><div class="choice-row"><button class="choice" data-care="🍓">🍓 Give a treat</button><button class="choice" data-care="🎾">🎾 Play together</button><button class="choice" data-care="💗">💗 Give a cuddle</button></div><div class="play-result" id="petMessage">Your little friend is waiting for you!</div></section>';
  c.querySelectorAll("[data-pet]").forEach(b=>b.addEventListener("click",()=>{petChoice=b.dataset.pet;renderPets();}));
  c.querySelectorAll("[data-care]").forEach(b=>b.addEventListener("click",()=>{const act=b.dataset.care;document.getElementById("petStage").textContent=petChoice+" "+act;document.getElementById("petMessage").textContent="Awww! Your little friend is so happy!";profile.progress.petsLoved=(profile.progress.petsLoved||0)+1;addStar("Your pet says thank you! ⭐");}));
  bindBack();
}
function renderArt() {
  const c=document.getElementById("worldContent");
  c.innerHTML='<section class="area-panel">'+areaHeader("🎨","Colour & Create","Make a picture with your finger or Apple Pencil.")+'<div class="colour-row">'+["#e86aaa","#926bd2","#ff9e75","#65bfa0","#69aee5","#f3c84f","#4c405e"].map(col=>'<button class="colour-dot '+(artColour===col?"selected":"")+'" style="background:'+col+'" data-ink="'+col+'" aria-label="Choose colour"></button>').join("")+'</div><div class="canvas-wrap"><canvas id="drawing" width="1000" height="560" aria-label="Drawing canvas"></canvas></div><div class="choice-row"><button class="secondary" id="clearArt">Clear picture</button><button class="primary" id="saveArt">Save my picture ⭐</button></div><p class="small-note">Tip: draw with your finger or Apple Pencil. Your picture stays on this iPad while you play.</p></section>';
  bindBack();
  c.querySelectorAll("[data-ink]").forEach(b=>b.addEventListener("click",()=>{artColour=b.dataset.ink;c.querySelectorAll("[data-ink]").forEach(x=>x.classList.toggle("selected",x===b));}));
  const canvas=document.getElementById("drawing"),ctx=canvas.getContext("2d");
  try { const saved = localStorage.getItem("maciDrawing"); if (saved) { const image = new Image(); image.onload = () => ctx.drawImage(image,0,0,canvas.width,canvas.height); image.src = saved; } } catch {}
  ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=12;let drawing=false;
  const point=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*canvas.width,y:(e.clientY-r.top)/r.height*canvas.height};};
  canvas.addEventListener("pointerdown",e=>{drawing=true;canvas.setPointerCapture(e.pointerId);const p=point(e);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.strokeStyle=artColour;});
  canvas.addEventListener("pointermove",e=>{if(!drawing)return;const p=point(e);ctx.lineTo(p.x,p.y);ctx.strokeStyle=artColour;ctx.stroke();});
  canvas.addEventListener("pointerup",()=>drawing=false);canvas.addEventListener("pointercancel",()=>drawing=false);
  document.getElementById("clearArt").addEventListener("click",()=>{ctx.clearRect(0,0,canvas.width,canvas.height);try{localStorage.removeItem("maciDrawing");}catch{}});
  document.getElementById("saveArt").addEventListener("click",()=>{try{localStorage.setItem("maciDrawing",canvas.toDataURL("image/png"));}catch{}profile.progress.artSaved=(profile.progress.artSaved||0)+1;addStar("A masterpiece! Your picture is saved on this iPad.");});
}
function renderMemory() {
  const c=document.getElementById("worldContent");
  const symbols=["🐰","🌷","🧸","🦄","🍓","🐱","🎀","🌈"];
  if(!memory.deck.length || memory.matched.length===16) {
    memory.deck=[...symbols,...symbols].sort(()=>Math.random()-.5);
    memory.opened=[];memory.matched=[];memory.moves=0;
  }
  c.innerHTML='<section class="area-panel">'+areaHeader("🧩","Memory Garden","Can you find all the matching pairs?")+'<p class="small-note" style="text-align:center">Tap two cards to find the matching pictures.</p><p style="text-align:center;font-weight:900">Moves: <span id="moves">'+memory.moves+'</span> · Pairs: '+memory.matched.length+'/8</p><div class="memory-grid">'+memory.deck.map((sym,i)=>'<button class="memory-card '+(memory.opened.includes(i)?"open ":"")+(memory.matched.includes(i)?"matched":"")+'" data-card="'+i+'">'+(memory.opened.includes(i)||memory.matched.includes(i)?sym:"❔")+'</button>').join("")+'</div><div style="text-align:center"><button class="secondary" id="newMemory">New game</button></div><div id="memoryWin"></div></section>';
  c.querySelectorAll("[data-card]").forEach(b=>b.addEventListener("click",()=>{const i=Number(b.dataset.card);if(memory.opened.includes(i)||memory.matched.includes(i)||memory.opened.length===2)return;memory.opened.push(i);memory.moves++;renderMemoryBoard();if(memory.opened.length===2){const [a,d]=memory.opened;if(memory.deck[a]===memory.deck[d]){memory.matched.push(a,d);memory.opened=[];setTimeout(()=>{if(memory.matched.length===16){addStar("You found every pair! Super matching! ⭐");document.getElementById("memoryWin").innerHTML='<div class="play-result">🌟 You did it, memory superstar!</div>';}renderMemoryBoard();},250);}else setTimeout(()=>{memory.opened=[];renderMemoryBoard();},850);}}));
  document.getElementById("newMemory").addEventListener("click",()=>{memory.deck=[];renderMemory();});
  bindBack();
}
function renderMemoryBoard() {
  const grid=document.querySelector(".memory-grid");if(!grid)return;
  grid.innerHTML=memory.deck.map((sym,i)=>'<button class="memory-card '+(memory.opened.includes(i)?"open ":"")+(memory.matched.includes(i)?"matched":"")+'" data-card="'+i+'">'+(memory.opened.includes(i)||memory.matched.includes(i)?sym:"❔")+'</button>').join("");
  document.getElementById("moves").textContent=memory.moves;
  grid.querySelectorAll("[data-card]").forEach(b=>b.addEventListener("click",()=>{const i=Number(b.dataset.card);if(memory.opened.includes(i)||memory.matched.includes(i)||memory.opened.length===2)return;memory.opened.push(i);memory.moves++;renderMemoryBoard();if(memory.opened.length===2){const [a,d]=memory.opened;if(memory.deck[a]===memory.deck[d]){memory.matched.push(a,d);memory.opened=[];setTimeout(()=>{if(memory.matched.length===16){addStar("You found every pair! Super matching! ⭐");document.getElementById("memoryWin").innerHTML='<div class="play-result">🌟 You did it, memory superstar!</div>';}renderMemoryBoard();},250);}else setTimeout(()=>{memory.opened=[];renderMemoryBoard();},850);}}));
}
async function boot() {
  try {
    const data = await api("status");
    profileExists = data.exists;
    showWelcome();
  } catch {
    app.innerHTML='<section class="gate-card"><div class="hero-art">🌷</div><h1>Welcome, Maci!</h1><p class="subtitle">Your magical world is having a little rest. Please ask your grown-up to check the internet and try again.</p><button class="primary wide" onclick="location.reload()">Try again</button></section>';
  }
}
boot();
