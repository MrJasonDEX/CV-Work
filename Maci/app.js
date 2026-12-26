const API="https://jtuujmfivkmwezwsckxm.supabase.co/functions/v1/maci-profile";
const app=document.getElementById("app"),toast=document.getElementById("toast");
let exists=false,pinSet=false,token="",age=0,profile={name:"Maci",progress:{}};
let activeSceneCleanup=null;
const fresh=()=>({stars:0,village:[],scrapbook:[],clinicVisits:0,petsLoved:0,artSaved:0,dailyStamp:"",avatar:{hair:"🎀",outfit:"👗",pet:"🐰"},room:[]});
const p=()=>profile.progress;
async function call(action,data={},auth=""){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{const r=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+auth}:{})},body:JSON.stringify({action,...data}),signal:controller.signal});let j;try{j=await r.json()}catch{throw Error("The magical world sent an unexpected reply. Please try again.")}if(!r.ok)throw Error(j.error||"Please try again");return j}catch(e){if(e.name==="AbortError")throw Error("The connection is taking too long. Check your internet and try again.");throw e}finally{clearTimeout(timer)}}
let saveQueue=Promise.resolve();
function save(){
  if(!token)return;
  const snapshot=JSON.parse(JSON.stringify(p()));
  saveQueue=saveQueue.then(()=>call("save",{progress:snapshot},token)).catch(e=>notify(e.message));
}
function notify(s){toast.textContent=s;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2200)}
function welcome(){app.innerHTML='<section class="gate-card welcome-gate"><div class="gate-orbit"><span>🌷</span><span>🐰</span><span>✨</span></div><div class="welcome-mascot">🧸</div><p class="gate-kicker">YOUR LITTLE WORLD</p><h1>Welcome, Maci!</h1><p class="subtitle">A magical place made just for you. Ready for a little adventure?</p><button class="primary wide gate-main-action" id="go">'+(exists?"Come on in 💗":"Let's get started 💗")+'</button><div class="gate-footer">💗 Made with love, just for you</div></section>';document.getElementById("go").onclick=()=>exists?(pinSet?login():question()):question()}
function question(){
 let names=["Nevada","Olivia","Sophie"].sort(()=>Math.random()-.5);
 app.innerHTML='<section class="gate-card"><div class="hero-art">💗 👩‍👧 🌸</div><h2>What is your mum\'s name, Maci?</h2><p class="subtitle">Choose the right name!</p><div class="age-grid" style="grid-template-columns:1fr">'+names.map(n=>'<button class="age-choice" data-name="'+n+'">'+n+'</button>').join("")+'</div><p class="hint" id="hint">Pick one answer 💕</p></section>';
 app.querySelectorAll("[data-name]").forEach(b=>b.onclick=async()=>{
  if(b.dataset.name!=="Nevada"){document.getElementById("hint").textContent="Try again, lovely! 💗";return}
  if(!exists){ageScreen();return}
  try{const d=await call("login",{code:"nevada"});token=d.token;profile=d.profile;profile.progress={...fresh(),...d.profile.progress};pinScreen("set");}
  catch(e){document.getElementById("hint").textContent=e.message;}
 });
}
function ageScreen(){
 app.innerHTML='<section class="gate-card"><div class="hero-art">🎀 🦄 🐾</div><h2>How old are you, Maci?</h2><p class="subtitle">Tap your age below!</p><div class="age-grid">'+Array.from({length:9},(_,i)=>i+4).map(n=>'<button class="age-choice" data-age="'+n+'">'+n+'</button>').join("")+'</div><p class="hint" id="hint">Choose your number</p><button class="primary wide" id="next" disabled>Next ✨</button></section>';
 app.querySelectorAll("[data-age]").forEach(b=>b.onclick=()=>{age=+b.dataset.age;app.querySelectorAll("[data-age]").forEach(x=>x.classList.toggle("selected",x===b));document.getElementById("hint").textContent="Lovely! "+age+" it is 💗";document.getElementById("next").disabled=false});
 document.getElementById("next").onclick=()=>pinScreen("create");
}
function pinScreen(mode){
 let pin="",firstPin="",confirming=false;
 const heading=mode==="login"?"Your secret code": "Choose your secret code";
 const subtitle=mode==="login"?"Tap your four numbers to come inside.":"Pick four numbers that are easy for you to remember.";
 function render(message=""){
  const dots=Array.from({length:4},(_,i)=>'<span class="pin-dot '+(i<pin.length?"filled":"")+'"></span>').join("");
  app.innerHTML='<section class="gate-card pin-gate"><div class="pin-mascot">🐰</div><p class="gate-kicker">HELLO AGAIN, MACI</p><h1>'+(mode==="login"?"Welcome back, Maci!":(confirming?"One more time! 💗":heading))+'</h1><p class="subtitle">'+(mode==="login"?subtitle:(confirming?"Tap the same four numbers again to make sure they’re right.":subtitle))+'</p><div class="pin-dots" aria-label="'+pin.length+' of 4 numbers entered">'+dots+'</div><div class="pin-pad">'+[1,2,3,4,5,6,7,8,9,"clear",0,"back"].map(n=>'<button class="pin-key" data-key="'+n+'">'+(n==="clear"?"Clear":n==="back"?"⌫":n)+'</button>').join("")+'</div><p class="hint" id="pinHint">'+(message||"Four little numbers ✨")+'</p><button class="primary wide" id="pinGo" '+(pin.length!==4?"disabled":"")+'>'+(mode==="login"?"Open my world ✨":confirming?"Save my PIN 💗":"Next ✨")+'</button>'+(mode==="login"&&!pinSet?'<button class="text-link" id="setupPin">I haven’t made a PIN yet</button>':'')+'</section>';
  app.querySelectorAll("[data-key]").forEach(b=>b.onclick=()=>{
   const k=b.dataset.key;
   if(k==="clear")pin="";else if(k==="back")pin=pin.slice(0,-1);else if(pin.length<4)pin+=k;
   render();
  });
  document.getElementById("pinGo").onclick=async()=>{
   if(pin.length!==4)return;
   if(mode==="login"){
    try{const d=await call("login",{code:pin});token=d.token;profile=d.profile;profile.progress={...fresh(),...d.profile.progress};if(d.pin_setup_required){pinScreen("set");return}home();}
    catch(e){pin="";render(e.message);}
    return;
   }
   if(!confirming){firstPin=pin;pin="";confirming=true;render("Lovely! Now enter it again.");return;}
   if(pin!==firstPin){pin="";firstPin="";confirming=false;render("Those numbers didn’t match. Let’s try again!");return;}
   try{
    if(mode==="create"){
     const d=await call("create",{age,code:pin,mum_answer:"Nevada"});token=d.token;profile=d.profile;profile.progress={...fresh(),...d.profile.progress};home();
    }else{
     await call("set_pin",{code:pin,legacy_code:"nevada"},token);pinSet=true;home();
    }
   }catch(e){pin="";firstPin="";confirming=false;render(e.message);}
  };
  const setup=document.getElementById("setupPin");if(setup)setup.onclick=question;
 }
 render();
}
function login(){pinScreen("login")}
const places=[["runner","🏃","Star Dash","Run, dodge and collect stars!","yellow"],["village","🏡","Sylvanian Village","Visit little animal families","pink"],["clinic","🩺","Toy Hospital","Help cuddly patients","mint"],["beauty","💄","Beauty Boutique","Make a sparkly look","pink"],["pets","🐾","Pet Adoption Centre","Choose a little pet","peach"],["dress","👗","Dress-up Wardrobe","Mix and match outfits","lilac"],["fairy","🧚","Fairy Garden","Grow a magical garden","mint"],["art","🎨","Art Studio","Draw a masterpiece","yellow"],["scrap","📔","My Scrapbook","See saved creations","blue"],["memory","🧠","Memory Match","Find matching pairs","lilac"],["chest","🎁","Surprise Chest","Open a daily surprise","yellow"],["games","🕹️","Mini-game Club","Three little games to play","blue"],["quests","🌟","Today's Adventures","Little missions and star rewards","mint"]];
function frame(html){if(typeof activeSceneCleanup==="function"){const cleanup=activeSceneCleanup;activeSceneCleanup=null;cleanup();}app.innerHTML='<div class="world"><header class="topbar"><div class="brand"><div class="brand-mark">🌷</div><div><div class="brand-name">Maci\'s Magical World</div><div class="brand-sub">A little place made just for you</div></div></div><div class="star-pill">⭐ '+(p().stars||0)+'</div></header>'+html+'</div><nav class="bottom-nav"><button class="nav-button" id="homeNav"><span>🏡</span><span>Home</span></button><button class="nav-button" id="bookNav"><span>📔</span><span>Scrapbook</span></button><button class="nav-button" id="starNav"><span>🏆</span><span>My stars</span></button><button class="nav-button" id="meNav"><span>🧸</span><span>Me</span></button></nav>';document.getElementById("homeNav").onclick=home;document.getElementById("bookNav").onclick=scrapbook;document.getElementById("starNav").onclick=awards;document.getElementById("meNav").onclick=character}
function home(){
 const av=p().avatar||{hair:"🎀",outfit:"👗",pet:"🐰"};
 const companion=p().companion;
 const safeText=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const tiles=places.map(x=>'<button class="tile '+x[4]+'" data-place="'+safeText(x[0])+'"><div class="tile-emoji">'+safeText(x[1])+'</div><div><h3>'+safeText(x[2])+'</h3><p>'+safeText(x[3])+'</p></div></button>').join("");
 const character='<div class="home-character" aria-label="Maci’s character"><span class="home-hair">'+safeText(av.hair)+'</span><span class="home-face">👧</span><span class="home-outfit">'+safeText(av.outfit)+'</span><span class="home-avatar-pet">'+safeText(av.pet)+'</span></div>';
 const buddy=companion
  ? '<button class="home-companion" id="homeCompanion" aria-label="Visit '+safeText(companion.name||"your pet")+'"><span class="home-buddy-emoji">'+safeText(companion.emoji||av.pet||"🐰")+'</span><span class="home-buddy-label">'+safeText(companion.name||"My pet")+'</span></button>'
  : '<button class="home-companion home-egg" id="homeCompanion" aria-label="Choose your pet"><span class="home-buddy-emoji">🥚</span><span class="home-buddy-label">Choose a friend</span></button>';
 frame('<section class="home-intro"><div><div class="eyebrow">Welcome home, Maci!</div><h1>Your little world</h1><p>Your house, your garden and your favourite friends.</p></div><div class="star-pill home-stars">⭐ '+(p().stars||0)+' stars</div></section>'+
 '<section class="home-scene" aria-label="Maci’s house and garden">'+
  '<div class="home-sun" aria-hidden="true">☀️</div><div class="home-cloud home-cloud-one" aria-hidden="true">☁️</div><div class="home-cloud home-cloud-two" aria-hidden="true">☁️</div>'+
  '<div class="home-house" aria-hidden="true"><div class="home-roof"></div><div class="home-house-wall"><div class="home-window"><span></span></div><div class="home-door"><span class="home-door-knob"></span></div></div></div>'+
  '<div class="home-garden-tree" aria-hidden="true">🌳</div><div class="home-pond" aria-hidden="true">🪷</div><div class="home-mailbox" aria-hidden="true">📫</div>'+
  '<div class="home-path" aria-hidden="true"></div><div class="home-flower flower-a" aria-hidden="true">🌷</div><div class="home-flower flower-b" aria-hidden="true">🌼</div><div class="home-flower flower-c" aria-hidden="true">🌸</div><div class="home-flower flower-d" aria-hidden="true">🌻</div><div class="home-flower flower-e" aria-hidden="true">🌷</div>'+
  character+buddy+
  '<button class="home-hotspot hotspot-bedroom" data-home-go="bedroom" aria-label="My room, open bedroom"><span class="hotspot-icon">🚪</span><span>My room</span></button>'+
  '<button class="home-hotspot hotspot-village" data-home-go="village" aria-label="Village, explore the village"><span class="hotspot-icon">🗺️</span><span>Village</span></button>'+
  '<button class="home-hotspot hotspot-runner" data-home-go="runner" aria-label="Star Dash, play Star Dash"><span class="hotspot-icon">🏃</span><span>Star Dash</span></button>'+
  '<button class="home-hotspot hotspot-fairy" data-home-go="fairy" aria-label="Fairy garden, visit the garden"><span class="hotspot-icon">🧚</span><span>Fairy garden</span></button>'+
  '<button class="home-hotspot hotspot-games" data-home-go="games" aria-label="Games, play mini games"><span class="hotspot-icon">🎮</span><span>Games</span></button>'+
  '<div class="home-scene-caption">A happy little place that’s all yours 💗</div>'+
 '</section>'+
 '<button class="soft-button wide home-more-button" id="morePlaces" aria-expanded="false">✨ More fun places</button>'+
 '<div class="world-grid home-extra-places" id="extraPlaces" hidden>'+tiles+'</div>'+
 '<div class="home-memory-note">📔 '+(p().scrapbook||[]).length+' happy memories in your scrapbook</div>');
 app.querySelectorAll("[data-home-go]").forEach(b=>b.onclick=()=>{
  b.classList.add("is-pressed");
  const destination=b.dataset.homeGo;
  if(destination==="bedroom")bedroom();
  else if(destination==="village")worldAdventure();
  else if(destination==="runner")visit("runner");
  else if(destination==="fairy")visit("fairy");
  else if(destination==="games")gameHub();
 });
 const companionButton=document.getElementById("homeCompanion");
 companionButton.onclick=()=>companion?myPet():myPet();
 document.getElementById("morePlaces").onclick=e=>{
  const box=document.getElementById("extraPlaces");
  box.hidden=!box.hidden;
  e.currentTarget.textContent=box.hidden?"✨ More fun places":"🌷 Hide extra places";
  e.currentTarget.setAttribute("aria-expanded",String(!box.hidden));
 };
 app.querySelectorAll("#extraPlaces [data-place]").forEach(b=>b.onclick=()=>visit(b.dataset.place));
}
function panel(icon,title,desc,html){frame('<button class="back-button" id="back">← Back to my village</button><section class="area-panel"><div class="area-hero"><div class="big-icon">'+icon+'</div><div><h2>'+title+'</h2><p>'+desc+'</p></div></div>'+html+'</section>');document.getElementById("back").onclick=home}
function star(){p().stars=(p().stars||0)+1;save()}
function memorySave(title,thing){p().scrapbook=p().scrapbook||[];p().scrapbook.unshift({title,thing});p().scrapbook=p().scrapbook.slice(0,20);save()}
function map(){worldAdventure()}
function worldAdventure(){
 const spots=[["village","🏡","Animal Village",220,180,"#f6b8d8"],["clinic","🏥","Toy Hospital",600,170,"#b8e7d7"],["beauty","💄","Beauty Boutique",980,190,"#e8c7ff"],["fairy","🧚","Fairy Garden",260,570,"#c4e9b6"],["art","🎨","Art Studio",700,570,"#ffe1a9"],["pets","🐾","Pet Centre",1080,570,"#ffd2b8"]];
 panel("🗺️","Maci's Adventure World","Walk around, find sparkles and visit your favourite places!",'<div class="world-game-wrap"><div class="world-game-hud"><span>⭐ <b id="worldScore">'+(p().worldStars||0)+'</b></span><span id="worldHint">Find a place to explore!</span></div><canvas id="worldCanvas" aria-label="Interactive magical village"></canvas><div class="world-game-controls"><button class="world-pad" data-dir="up">⬆️</button><button class="world-pad" data-dir="left">⬅️</button><button class="world-pad" data-dir="down">⬇️</button><button class="world-pad" data-dir="right">➡️</button><button class="world-action" id="worldVisit" disabled>✨ EXPLORE</button></div><p class="world-game-tip">Tap the grass to walk, or use the arrows. Find a building and tap VISIT!</p></div>');
 const c=document.getElementById("worldCanvas"),ctx=c.getContext("2d");
 let w=0,h=0,d=1,raf=0,last=0,keys={},x=80,y=390,near=null,frameNo=0,alive=true,target=null,controlBindings=[];
 const stars=Array.from({length:22},(_,i)=>({x:80+(i*173)%1160,y:70+(i*97)%690,got:(p().worldCollected||[]).includes(i),phase:i}));
 function cameraOffset(){return{x:Math.max(0,Math.min(1320-w,x-w/2)),y:Math.max(0,Math.min(820-h,y-h/2))}}
 function resize(){if(!alive)return;const r=c.getBoundingClientRect();d=Math.min(devicePixelRatio||1,2);w=r.width;h=Math.max(340,Math.min(590,w*.62));c.style.height=h+"px";c.width=Math.round(w*d);c.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)}
 function round(a,b,ww,hh,rr){ctx.beginPath();ctx.roundRect(a,b,ww,hh,rr);ctx.fill()}
 function draw(){
  ctx.clearRect(0,0,w,h);
  const camera=cameraOffset();
  ctx.save();ctx.translate(-camera.x,-camera.y);
  ctx.fillStyle="#bfe9cf";ctx.fillRect(0,0,1320,820);
  for(let i=0;i<90;i++){ctx.fillStyle=i%2?"#a9dfbb":"#c9edcf";ctx.beginPath();ctx.arc(i*173%1320,i*113%820,7+i%4*2,0,7);ctx.fill()}
  ctx.strokeStyle="#f8e5bd";ctx.lineWidth=82;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(0,390);ctx.bezierCurveTo(350,370,430,410,650,390);ctx.bezierCurveTo(900,370,1000,390,1320,390);ctx.moveTo(650,0);ctx.bezierCurveTo(630,230,680,300,650,390);ctx.bezierCurveTo(620,550,680,670,650,820);ctx.stroke();
  ctx.fillStyle="#9edaf0";ctx.beginPath();ctx.ellipse(1110,370,110,65,-.2,0,7);ctx.fill();ctx.font="30px sans-serif";ctx.fillText("🦆 🪷",1060,380);
  for(let i=0;i<34;i++){let tx=(i*311+70)%1320,ty=(i*197+45)%820;if(!spots.some(s=>Math.abs(s[3]-tx)<105&&Math.abs(s[4]-ty)<95)){ctx.font="34px sans-serif";ctx.fillText(i%3?"🌳":"🌷",tx,ty)}}
  spots.forEach(s=>{ctx.fillStyle="#fff";ctx.shadowColor="#659a7b44";ctx.shadowBlur=12;round(s[3]-78,s[4]-55,156,112,23);ctx.shadowBlur=0;ctx.fillStyle=s[5];round(s[3]-84,s[4]-75,168,64,22);ctx.font="43px sans-serif";ctx.textAlign="center";ctx.fillText(s[1],s[3],s[4]-29);ctx.fillStyle="#594965";ctx.font="bold 16px system-ui";ctx.fillText(s[2],s[3],s[4]+40)});
  stars.forEach(s=>{if(!s.got){ctx.font="27px sans-serif";ctx.textAlign="center";ctx.fillText("⭐",s.x,s.y+Math.sin(frameNo/12+s.phase)*5)}});
  ctx.font="48px sans-serif";ctx.textAlign="center";ctx.fillText("👧🏻",x,y+18);ctx.font="22px sans-serif";ctx.fillText("🎀",x,y-28);ctx.restore();
  near=spots.find(s=>Math.hypot(s[3]-x,s[4]-y)<120)||null;
  const hint=document.getElementById("worldHint"),btn=document.getElementById("worldVisit");
  if(hint)hint.textContent=near?"✨ "+near[2]+" is nearby!":"Wander around and find sparkles!";
  if(btn){btn.disabled=!near;btn.textContent=near?"✨ VISIT "+near[2].toUpperCase():"✨ EXPLORE"}
 }
 function loop(t){
  if(!alive)return;
  const dt=Math.min(32,t-last||16);last=t;
  let dx=(keys.right?1:0)-(keys.left?1:0),dy=(keys.down?1:0)-(keys.up?1:0);
  if(dx||dy){target=null;const n=Math.hypot(dx,dy);x=Math.max(35,Math.min(1285,x+dx/n*dt*.22));y=Math.max(35,Math.min(785,y+dy/n*dt*.22))}
  else if(target){
   const tx=target.x-x,ty=target.y-y,distance=Math.hypot(tx,ty),step=dt*.22;
   if(distance<=step){x=target.x;y=target.y;target=null}
   else{x+=tx/distance*step;y+=ty/distance*step}
  }
  stars.forEach((s,i)=>{if(!s.got&&Math.hypot(s.x-x,s.y-y)<34){s.got=true;p().worldCollected=[...new Set([...(p().worldCollected||[]),i])];p().worldStars=(p().worldStars||0)+1;if(p().worldStars%5===0)star();else save();const sc=document.getElementById("worldScore");if(sc)sc.textContent=p().worldStars;notify("You found a sparkle! ⭐")}});
  draw();frameNo++;raf=requestAnimationFrame(loop)
 }
 function stop(){
  if(!alive)return;
  alive=false;target=null;keys={};cancelAnimationFrame(raf);
  removeEventListener("resize",resize);removeEventListener("keydown",kd);removeEventListener("keyup",ku);
  c.removeEventListener("pointerdown",onCanvasTap);
  controlBindings.forEach(binding=>binding.element.removeEventListener(binding.type,binding.handler));
  controlBindings=[];
  if(activeSceneCleanup===stop)activeSceneCleanup=null;
 }
 function kd(e){const k=e.key.toLowerCase(),dir={"arrowup":"up","w":"up","arrowdown":"down","s":"down","arrowleft":"left","a":"left","arrowright":"right","d":"right"}[k];if(dir){keys[dir]=true;target=null;e.preventDefault()}}
 function ku(e){const k=e.key.toLowerCase(),dir={"arrowup":"up","w":"up","arrowdown":"down","s":"down","arrowleft":"left","a":"left","arrowright":"right","d":"right"}[k];if(dir)keys[dir]=false}
 function onCanvasTap(e){
  if(!alive)return;
  e.preventDefault();
  const rect=c.getBoundingClientRect(),camera=cameraOffset();
  if(!rect.width||!rect.height)return;
  const screenX=(e.clientX-rect.left)*(w/rect.width);
  const screenY=(e.clientY-rect.top)*(h/rect.height);
  target={x:Math.max(35,Math.min(1285,screenX+camera.x)),y:Math.max(35,Math.min(785,screenY+camera.y))};
  keys={};
 }
 addEventListener("resize",resize);addEventListener("keydown",kd);addEventListener("keyup",ku);
 c.addEventListener("pointerdown",onCanvasTap);
 app.querySelectorAll("[data-dir]").forEach(b=>{
  const dir=b.dataset.dir;
  const down=e=>{e.preventDefault();keys[dir]=true;target=null};
  const up=()=>{keys[dir]=false};
  [["pointerdown",down],["pointerup",up],["pointerleave",up],["pointercancel",up]].forEach(([type,handler])=>{b.addEventListener(type,handler);controlBindings.push({element:b,type,handler})});
 });
 activeSceneCleanup=stop;
 document.getElementById("worldVisit").onclick=()=>{if(near){const id=near[0];stop();visit(id)}};
 document.getElementById("back").onclick=()=>{stop();home()};
 resize();draw();raf=requestAnimationFrame(loop);
}
function character(){
 const av=p().avatar||(p().avatar={hair:"🎀",outfit:"👗",pet:"🐰"});
 const groups=[["Pick your hair","hair",["🎀","👑","🌸","🦋","💜","🌈"]],["Pick your outfit","outfit",["👗","🩰","👚","🦄","⭐","💖"]],["Pick your buddy","pet",["🐰","🐱","🐶","🦊","🐻","🦄"]]];
 const groupHTML=groups.map(g=>'<h3 class="custom-title">'+g[0]+'</h3><div class="choice-row">'+g[2].map(v=>'<button class="avatar-choice '+(av[g[1]]===v?"chosen":"")+'" data-kind="'+g[1]+'" data-value="'+v+'">'+v+'</button>').join("")+'</div>').join("");
 panel("👧","My character","This is your special character. Make it look just how you like!",'<div class="avatar-preview" id="avatarPreview">'+av.hair+'<br>👧<br>'+av.outfit+'<br>'+av.pet+'</div>'+groupHTML+'<button class="primary wide" id="saveAvatar">Save my look 💗</button>');
 app.querySelectorAll("[data-kind]").forEach(b=>b.onclick=()=>{av[b.dataset.kind]=b.dataset.value;app.querySelectorAll('[data-kind="'+b.dataset.kind+'"]').forEach(x=>x.classList.toggle("chosen",x===b));document.getElementById("avatarPreview").innerHTML=av.hair+"<br>👧<br>"+av.outfit+"<br>"+av.pet});
 document.getElementById("saveAvatar").onclick=()=>{p().avatar=av;save();notify("Your lovely new look is saved!");home()};
}
function bedroom(){
 const items=["🛏️","🧸","🌈","🪴","🪞","🎀","🦋","⭐","🛋️","🏠","🌷","🐱"];
 p().room=p().room||[];const chosen=p().room;
 panel("🛏️","My bedroom","Decorate your own cosy little room. Tap things to add or remove them!",'<div class="bedroom-scene"><div class="bedroom-window">🌙 ⭐</div><div class="bedroom-bed">🛏️</div><div class="bedroom-items" id="roomItems">'+(chosen.length?chosen.join(" "):"🌷 ✨")+'</div></div><h3 class="custom-title">Choose decorations</h3><div class="choice-row">'+items.map(v=>'<button class="avatar-choice '+(chosen.includes(v)?"chosen":"")+'" data-room="'+v+'">'+v+'</button>').join("")+'</div><button class="primary wide" id="saveRoom">Save my bedroom 💗</button>');
 app.querySelectorAll("[data-room]").forEach(b=>b.onclick=()=>{const v=b.dataset.room,i=chosen.indexOf(v);if(i>=0)chosen.splice(i,1);else if(chosen.length<12)chosen.push(v);b.classList.toggle("chosen",chosen.includes(v));document.getElementById("roomItems").textContent=chosen.join(" ")||"🌷 ✨"});
 document.getElementById("saveRoom").onclick=()=>{p().room=chosen;save();notify("Your cosy room is saved!");home()};
}
function visit(id){if(id==="runner"){starDash();return}if(id==="village"){let f=["🐰 Bunny family","🦊 Fox family","🐻 Bear family","🐿️ Squirrel family","🦔 Hedgehog family","🐱 Kitty family"];panel("🏡","Sylvanian Village","Visit the tiny animal families.",'<div class="village-grid">'+f.map((x,i)=>'<button class="village-spot choice" data-family="'+i+'"><strong style="font-size:1.3rem">'+x+'</strong><small>Tap to visit</small></button>').join("")+'</div><p class="hint" id="result">Choose a family!</p>');app.querySelectorAll("[data-family]").forEach(b=>b.onclick=()=>{let i=+b.dataset.family;if(!p().village.includes(i)){p().village.push(i);star()}document.getElementById("result").textContent=f[i]+" are happy you visited! ⭐"})}
else if(id==="clinic"){panel("🩺","Toy Hospital","Help your cuddly patient feel better.",'<div class="pet-stage" id="patient">🐰</div><div class="choice-row">'+["🩹 Plaster","🌡️ Check-up","💗 Cuddle","🧸 Teddy medicine"].map(x=>'<button class="choice" data-care="'+x+'">'+x+'</button>').join("")+'</div><p class="hint" id="result">What should Doctor Maci do?</p>');app.querySelectorAll("[data-care]").forEach(b=>b.onclick=()=>{document.getElementById("patient").textContent="🥰";document.getElementById("result").textContent="Your patient feels much better! ⭐";p().clinicVisits++;star()})}
else if(id==="beauty"||id==="dress"){let title=id==="beauty"?"Beauty Boutique":"Dress-up Wardrobe";panel(id==="beauty"?"💄":"👗",title,"Create a fun pretend look.",'<div class="beauty-preview" id="look">🎀👗✨</div><div class="choice-row">'+["🎀","👑","🌸","🦋","💎","👗","🩰","👜","🕶️"].map(x=>'<button class="choice" data-style="'+x+'">'+x+'</button>').join("")+'</div><button class="primary wide" id="keep">Save my look</button>');let look="";app.querySelectorAll("[data-style]").forEach(b=>b.onclick=()=>{look+=b.dataset.style;document.getElementById("look").textContent=look});document.getElementById("keep").onclick=()=>{memorySave(title,look||"🎀✨");star();notify("Saved to your scrapbook!");home()}}
else if(id==="pets"){panel("🐾","Pet Adoption Centre","Choose and care for your new little friend.",'<div class="pet-stage" id="pet">🐶</div><div class="choice-row">'+["🐶","🐱","🐰","🐹","🦄"].map(x=>'<button class="choice" data-pet="'+x+'">'+x+'</button>').join("")+'</div><input class="parent-code" id="petname" placeholder="Give your pet a name" maxlength="16"><div class="choice-row"><button class="choice" id="feed">🥕 Give a treat</button><button class="choice" id="hug">💗 Cuddle</button></div><p class="hint" id="result">Choose your pet!</p>');app.querySelectorAll("[data-pet]").forEach(b=>b.onclick=()=>document.getElementById("pet").textContent=b.dataset.pet);["feed","hug"].forEach(id=>document.getElementById(id).onclick=()=>{document.getElementById("result").textContent=(document.getElementById("petname").value||"Your pet")+" is so happy!";p().petsLoved++;star()})}
else if(id==="fairy"){panel("🧚","Fairy Garden","Plant a little magical garden.",'<div class="pet-stage" id="garden">🌱</div><div class="choice-row">'+["🌷","🌻","🌼","🌸","🍄","🪻","🌳","🦋"].map(x=>'<button class="choice" data-flower="'+x+'">'+x+'</button>').join("")+'</div><button class="primary wide" id="keep">Save my garden</button>');let g="";app.querySelectorAll("[data-flower]").forEach(b=>b.onclick=()=>{g+=b.dataset.flower;document.getElementById("garden").textContent=g});document.getElementById("keep").onclick=()=>{memorySave("My fairy garden",g||"🌷");star();home()}}
else if(id==="art"){panel("🎨","Art Studio","Draw with your finger and save your picture.",'<div class="colour-row">'+["#e86aaa","#8e6bd1","#55bda0","#f2a65a","#5b9bd5","#333333"].map(c=>'<button class="colour-dot" style="background:'+c+'" data-colour="'+c+'"></button>').join("")+'</div><div class="canvas-wrap"><canvas id="canvas" width="900" height="500"></canvas></div><div class="choice-row"><button class="choice" id="clear">Clear</button><button class="primary" id="saveArt">Save picture 💗</button></div>');let c=document.getElementById("canvas"),ctx=c.getContext("2d"),colour="#e86aaa",down=false,last=null;ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);let pt=e=>{let r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}};c.onpointerdown=e=>{down=true;last=pt(e);c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!down)return;let q=pt(e);ctx.strokeStyle=colour;ctx.lineWidth=12;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(q.x,q.y);ctx.stroke();last=q};c.onpointerup=c.onpointercancel=()=>down=false;app.querySelectorAll("[data-colour]").forEach(b=>b.onclick=()=>colour=b.dataset.colour);document.getElementById("clear").onclick=()=>{ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height)};document.getElementById("saveArt").onclick=()=>{memorySave("Maci's picture",c.toDataURL("image/png"));p().artSaved++;star();notify("Picture saved!");home()}}
else if(id==="scrap")scrapbook();
else if(id==="memory"){let deck=["🐰","🐻","🐱","🦊","🌸","🦋","🍓","🌈"].flatMap(x=>[x,x]).sort(()=>Math.random()-.5),open=[],done=[];panel("🧠","Memory Match","Find all the matching pairs.",'<p class="hint" id="hint">Find the matching pictures!</p><div class="memory-grid">'+deck.map((x,i)=>'<button class="memory-card" data-card="'+i+'">❔</button>').join("")+'</div>');app.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>{let i=+b.dataset.card;if(done.includes(i)||open.includes(i)||open.length===2)return;open.push(i);b.textContent=deck[i];b.classList.add("open");if(open.length===2){if(deck[open[0]]===deck[open[1]]){done.push(...open);open.forEach(n=>app.querySelector('[data-card="'+n+'"]').classList.add("matched"));open=[];if(done.length===16){p().stars+=3;save();document.getElementById("hint").textContent="You found every pair! Three stars! ⭐⭐⭐"}}else setTimeout(()=>{open.forEach(n=>{let el=app.querySelector('[data-card="'+n+'"]');el.textContent="❔";el.classList.remove("open")});open=[]},700)}})}
else if(id==="chest"){let today=new Date().toLocaleDateString("en-CA"),claimed=p().dailyStamp===today;panel("🎁","Surprise Chest","A little daily treat!",'<div class="beauty-preview" id="chest">'+(claimed?"💝":"🎁")+'</div><p class="subtitle" id="gift">'+(claimed?"Come back tomorrow for another surprise!":"What could be inside?")+'</p><button class="primary wide" id="claim" '+(claimed?"disabled":"")+'>Open my surprise ✨</button>');document.getElementById("claim").onclick=()=>{let gifts=["🌈 Rainbow sparkle","🦋 A butterfly","🌸 A pretty flower","🧸 A tiny teddy","💎 A magic gem","🎀 A lovely bow"];p().dailyStamp=today;star();star();document.getElementById("chest").textContent="🎉";document.getElementById("gift").textContent="You found "+gifts[Math.floor(Math.random()*gifts.length)]+" and two stars!";document.getElementById("claim").disabled=true}}
else if(id==="myPet"){myPet()}
else if(id==="games"){gameHub()}
else if(id==="quests"){questBoard()}
}

function myPet(){
 const saved=p().companion;
 if(!saved){
  const animals=["🐰","🐱","🐶","🐹","🦊","🐻","🦄"],names=["Bubbles","Coco","Daisy","Muffin","Poppy","Teddy"];
  panel("🐾","Choose your new best friend","Pick a little animal to welcome home!",'<div class="pet-stage" id="newBuddy">🐰</div><div class="choice-row">'+animals.map(x=>'<button class="avatar-choice '+(x==="🐰"?"chosen":"")+'" data-newpet="'+x+'">'+x+'</button>').join("")+'</div><h3 class="custom-title">What shall we call them?</h3><div class="choice-row">'+names.map((x,i)=>'<button class="choice '+(i===0?"selected":"")+'" data-petname="'+x+'">'+x+'</button>').join("")+'</div><button class="primary wide" id="welcomePet">Welcome them home 💗</button>');
  let animal="🐰",name="Bubbles";app.querySelectorAll("[data-newpet]").forEach(b=>b.onclick=()=>{animal=b.dataset.newpet;app.querySelectorAll("[data-newpet]").forEach(x=>x.classList.toggle("chosen",x===b));document.getElementById("newBuddy").textContent=animal});app.querySelectorAll("[data-petname]").forEach(b=>b.onclick=()=>{name=b.dataset.petname;app.querySelectorAll("[data-petname]").forEach(x=>x.classList.toggle("selected",x===b))});document.getElementById("welcomePet").onclick=()=>{p().companion={emoji:animal,name,happiness:3,treats:0,visits:0};p().collectibles=p().collectibles||[];if(!p().collectibles.includes(animal))p().collectibles.push(animal);star();myPet()};return;
 }
 saved.happiness=Math.max(0,Math.min(5,saved.happiness??3));
 panel("🐾","My little friend",saved.name+" is so happy you're here!",'<div class="pet-stage pet-home-stage"><div style="font-size:6rem" id="myBuddy">'+saved.emoji+'</div><div class="pet-hearts" id="petHearts">'+("💗".repeat(saved.happiness))+'</div></div><div class="pet-care-grid"><button class="choice" id="petFeed">🥕 Give a snack</button><button class="choice" id="petHug">🤗 Big cuddle</button><button class="choice" id="petPlay">🎾 Play together</button><button class="choice" id="petWash">🫧 Make them sparkle</button></div><p class="hint" id="petMessage">Your friend loves spending time with you.</p><div class="area-panel pet-facts"><b>Little keepsakes</b><p>🥕 Treats: '+(saved.treats||0)+' · 🐾 Visits: '+(saved.visits||0)+'</p><button class="soft-button" id="changePet">Choose a different friend</button></div>');
 const care=(kind,msg)=>{saved.happiness=Math.min(5,(saved.happiness||0)+1);if(kind==="feed")saved.treats=(saved.treats||0)+1;saved.visits=(saved.visits||0)+1;document.getElementById("petHearts").textContent="💗".repeat(saved.happiness);document.getElementById("petMessage").textContent=msg+" "+saved.name+" is delighted!";star();save()};
 document.getElementById("petFeed").onclick=()=>care("feed","Yum yum!");document.getElementById("petHug").onclick=()=>care("hug","A lovely cuddle!");document.getElementById("petPlay").onclick=()=>care("play","That was fun!");document.getElementById("petWash").onclick=()=>care("wash","All clean and shiny!");document.getElementById("changePet").onclick=()=>{p().companion=null;save();myPet()};
}
function gameHub(){panel("🕹️","Mini-game Club","Pick a quick little game. Every game is made for tapping!",'<div class="village-grid"><button class="map-place" id="bubbleGame"><span>🫧</span><b>Bubble Pop</b><small>Pop ten bubbles!</small></button><button class="map-place" id="colourGame"><span>🌈</span><b>Colour Match</b><small>Find the right colour!</small></button><button class="map-place" id="treasureGame"><span>🔎</span><b>Star Hunt</b><small>Find five hidden stars!</small></button></div>');document.getElementById("bubbleGame").onclick=bubblePop;document.getElementById("colourGame").onclick=colourMatch;document.getElementById("treasureGame").onclick=starHunt}
function bubblePop(){let count=0;const bubbles=["🫧","💗","🩵","💜","🌸","⭐","🦋","🍓","🌈","🐰","🎀","🍬"];panel("🫧","Bubble Pop","Tap ten bubbles to make them pop!",'<p class="dash-stats">🫧 <b id="bubbleCount">0</b> / 10</p><div class="bubble-grid">'+Array.from({length:20},(_,i)=>'<button class="bubble-button" data-bubble="'+i+'">'+bubbles[Math.floor(Math.random()*bubbles.length)]+'</button>').join("")+'</div><p class="hint" id="bubbleHint">Ready, steady, pop!</p>');app.querySelectorAll("[data-bubble]").forEach(b=>b.onclick=()=>{if(b.disabled)return;b.disabled=true;b.textContent="✨";b.classList.add("popped");count++;document.getElementById("bubbleCount").textContent=count;if(count===10){document.getElementById("bubbleHint").textContent="Bubble brilliant! You did it! ⭐";p().miniGames=(p().miniGames||0)+1;star();star();save()}})}
function colourMatch(){const colours=[["pink","💗","#f3a4ce"],["purple","💜","#b8a0ec"],["blue","🩵","#9bd8ef"],["yellow","💛","#f5d66e"],["green","💚","#9ed9b5"],["orange","🧡","#f5b47e"]];let round=0,score=0,target=colours[Math.floor(Math.random()*colours.length)];function drawRound(){target=colours[Math.floor(Math.random()*colours.length)];panel("🌈","Colour Match","Tap the colour that matches the heart!",'<div class="colour-target">'+target[1]+'</div><p class="hint" id="colourHint">Find '+target[0]+'!</p><div class="colour-match-grid">'+colours.map(c=>'<button class="colour-match" style="background:'+c[2]+'" data-match="'+c[0]+'">'+c[1]+'</button>').join("")+'</div>');app.querySelectorAll("[data-match]").forEach(b=>b.onclick=()=>{if(b.dataset.match===target[0]){score++;round++;if(round>=5){document.getElementById("colourHint").textContent="Rainbow superstar! Five out of five! 🌟";p().miniGames=(p().miniGames||0)+1;star();star();save()}else{document.getElementById("colourHint").textContent="That's it! ⭐";setTimeout(drawRound,450)}}else document.getElementById("colourHint").textContent="Nearly! Have another look 💗"})}drawRound()}
function starHunt(){let found=0,spots=Array.from({length:20},(_,i)=>i),hidden=new Set();while(hidden.size<5)hidden.add(spots.splice(Math.floor(Math.random()*spots.length),1)[0]);panel("🔎","Star Hunt","Five stars are hiding. Can you find them all?",'<p class="dash-stats">⭐ <b id="huntCount">0</b> / 5 found</p><div class="hunt-grid">'+Array.from({length:20},(_,i)=>'<button class="hunt-spot" data-spot="'+i+'">🌿</button>').join("")+'</div><p class="hint" id="huntHint">Tap the little bushes to look!</p>');app.querySelectorAll("[data-spot]").forEach(b=>b.onclick=()=>{if(b.disabled)return;b.disabled=true;let i=+b.dataset.spot;if(hidden.has(i)){b.textContent="⭐";b.classList.add("found");found++;document.getElementById("huntCount").textContent=found;if(found===5){document.getElementById("huntHint").textContent="You found every star! Amazing explorer!";p().miniGames=(p().miniGames||0)+1;star();star();save()}}else{b.textContent="🌸";document.getElementById("huntHint").textContent="A pretty flower! Keep looking."}})}
function questBoard(){const tasks=[["Visit three animal families",(p().village||[]).length>=3,"🏡"],["Save a picture",!!p().artSaved,"🎨"],["Play a mini-game",(p().miniGames||0)>0,"🕹️"],["Give your pet some love",(p().companion?.visits||0)>0,"🐾"]];const today=new Date().toLocaleDateString("en-CA"),claimed=p().questStamp===today,complete=tasks.some(x=>x[1]);panel("🌟","Today's Adventures","Little things to try whenever you fancy!",'<div class="quest-list">'+tasks.map(x=>'<div class="quest-row"><span>'+x[2]+'</span><b>'+x[0]+'</b><strong>'+(x[1]?"✅":"🌷")+'</strong></div>').join("")+'</div><p class="hint" id="questHint">'+(claimed?"You collected today's adventure stars. See you next time!":complete?"You have completed an adventure!":"Try any little adventure to earn stars.")+'</p><button class="primary wide" id="questReward" '+(!complete||claimed?"disabled":"")+'>Collect two stars ⭐</button>');document.getElementById("questReward").onclick=()=>{p().questStamp=today;star();star();save();document.getElementById("questReward").disabled=true;document.getElementById("questHint").textContent="Two shiny stars for you! Well done! 💗"};}

function starDash(){
 const best=p().runnerBest||0;
 panel("🏃","Star Dash!","Help Bunny collect shiny stars!",`
  <div class="dash-stats"><span>⭐ <b id="dashScore">0</b></span><span>🏆 Best: <b id="dashBest">${best}</b></span><span>❤️ <b id="dashLives">3</b></span></div>
  <div class="dash-wrap"><canvas id="dashCanvas" aria-label="Star Dash game"></canvas>
   <div class="dash-start" id="dashStart"><div class="dash-mascot">🐰</div><h3>Ready, Bunny?</h3><p>Move left and right. Jump over puddles. Collect stars!</p><button class="primary" id="dashGo">Let's play! ▶</button></div>
   <div class="dash-over" id="dashOver" hidden><div class="dash-mascot">🏅</div><h3 id="dashMessage">Amazing!</h3><p>You collected <b id="dashFinal">0</b> stars!</p><button class="primary" id="dashAgain">Play again ↻</button></div>
  </div>
  <div class="dash-controls"><button class="dash-control" id="dashLeft" aria-label="Move left">⬅️</button><button class="dash-control jump" id="dashJump">⬆️ JUMP</button><button class="dash-control" id="dashRight" aria-label="Move right">➡️</button></div>
  <p class="dash-tip">Collect ⭐ and dodge 💦</p>`);
 const canvas=document.getElementById("dashCanvas"),ctx=canvas.getContext("2d");
 const start=document.getElementById("dashStart"),over=document.getElementById("dashOver");
 let width=0,height=320,scale=1,raf=0,last=0,elapsed=0,spawn=0,score=0,lives=3,lane=1,jump=0,items=[],running=false,downX=null,downY=null;
 const laneX=n=>width*(.22+n*.28);
 function resize(){
  const rect=canvas.getBoundingClientRect();scale=Math.min(window.devicePixelRatio||1,2);width=rect.width;height=Math.max(300,Math.min(440,width*.82));
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);canvas.style.height=height+"px";ctx.setTransform(scale,0,0,scale,0,0);draw();
 }
 function draw(){
  if(!width)return;
  const sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,"#b8e9ff");sky.addColorStop(1,"#d8f6df");ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#fff3c8";ctx.beginPath();ctx.arc(width*.82,height*.15,24,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#7bc99a";ctx.fillRect(width*.08,height*.12,width*.84,height*.88);
  ctx.fillStyle="#a8d9b0";ctx.beginPath();ctx.moveTo(width*.5,height*.12);ctx.lineTo(width*.08,height);ctx.lineTo(width*.92,height);ctx.closePath();ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.8)";ctx.lineWidth=3;ctx.setLineDash([12,12]);
  for(let i=1;i<=2;i++){ctx.beginPath();ctx.moveTo(width*.5+(i-1.5)*width*.14,height*.16);ctx.lineTo(width*.5+(i-1.5)*width*.42,height);ctx.stroke();}
  ctx.setLineDash([]);
  items.forEach(item=>{ctx.font="30px system-ui";ctx.textAlign="center";ctx.fillText(item.type==="star"?"⭐":"💦",laneX(item.lane),item.y);});
  const lift=jump>0?Math.sin((1-jump)*Math.PI)*40:0;ctx.font="54px system-ui";ctx.textAlign="center";ctx.fillText("🐰",laneX(lane),height-48-lift);
 }
 function updateHud(){document.getElementById("dashScore").textContent=score;document.getElementById("dashLives").textContent=lives;document.getElementById("dashBest").textContent=p().runnerBest||0;}
 function finish(){
  running=false;cancelAnimationFrame(raf);over.hidden=false;document.getElementById("dashFinal").textContent=score;
  document.getElementById("dashMessage").textContent=lives===0?"Good try, superstar!":"Brilliant running, Maci!";
  if(score>(p().runnerBest||0))p().runnerBest=score;
  if(score>0)p().stars=(p().stars||0)+Math.max(1,Math.floor(score/5));
  save();updateHud();
 }
 function tick(time){
  if(!running)return;const dt=Math.min((time-last)/1000,.05);last=time;elapsed+=dt;spawn+=dt;
  const speed=210+Math.min(elapsed*8,140);if(spawn>.9){spawn=0;items.push({lane:Math.floor(Math.random()*3),y:-25,type:Math.random()<.65?"star":"puddle"});}
  items.forEach(item=>item.y+=speed*dt);
  items=items.filter(item=>{
   if(item.y>height-72&&item.y<height-28&&item.lane===lane&&!item.hit){
    item.hit=true;if(item.type==="star")score++;else if(jump<.25)lives--;
   }
   return item.y<height+30;
  });
  if(jump>0)jump=Math.max(0,jump-dt*1.9);updateHud();draw();
  if(lives<=0||elapsed>45){finish();return;}raf=requestAnimationFrame(tick);
 }
 function move(amount){lane=Math.max(0,Math.min(2,lane+amount));draw();}
 function leap(){if(jump===0)jump=.99;}
 function begin(){cancelAnimationFrame(raf);score=0;lives=3;lane=1;jump=0;items=[];spawn=0;elapsed=0;last=performance.now();running=true;start.hidden=true;over.hidden=true;updateHud();raf=requestAnimationFrame(tick);}
 function keyHandler(event){
  if(!running)return;
  if(event.key==="ArrowLeft"){event.preventDefault();move(-1);}
  else if(event.key==="ArrowRight"){event.preventDefault();move(1);}
  else if(event.key===" "||event.key==="ArrowUp"){event.preventDefault();leap();}
 }
 function cleanup(){running=false;cancelAnimationFrame(raf);window.removeEventListener("keydown",keyHandler);window.removeEventListener("resize",resize);}
 document.getElementById("dashGo").onclick=begin;document.getElementById("dashAgain").onclick=begin;
 document.getElementById("dashLeft").onclick=()=>move(-1);document.getElementById("dashRight").onclick=()=>move(1);document.getElementById("dashJump").onclick=leap;
 canvas.addEventListener("pointerdown",event=>{downX=event.clientX;downY=event.clientY;});
 canvas.addEventListener("pointerup",event=>{
  if(downX===null)return;const dx=event.clientX-downX,dy=event.clientY-downY;
  if(Math.abs(dx)>28)move(dx>0?1:-1);else if(dy< -20)leap();downX=null;downY=null;
 });
 window.addEventListener("keydown",keyHandler);window.addEventListener("resize",resize);
 document.getElementById("back").onclick=()=>{cleanup();home();};
 requestAnimationFrame(()=>{resize();start.hidden=false;});
}

function scrapbook(){let items=p().scrapbook||[];panel("📔","My Scrapbook","All your saved little memories.",items.length?'<div class="village-grid">'+items.map(x=>'<div class="village-spot"><strong>'+x.title+'</strong>'+(String(x.thing).startsWith("data:image/")?'<img alt="My drawing" src="'+x.thing+'" style="width:100%;border-radius:12px;margin-top:8px">':'<p style="font-size:2rem">'+x.thing+'</p>')+'</div>').join("")+'</div>':'<p class="empty-note">Your scrapbook is waiting for its first creation. Visit the Art Studio!</p>')}
function awards(){let s=p().stars||0;panel("🏆","My Star Wall","You have collected "+s+" shiny stars!",'<div class="village-grid">'+[["🌟","First star",s>=1],["🏡","Village explorer",(p().village||[]).length>=3],["🩺","Kind doctor",p().clinicVisits>=1],["🐾","Pet pal",p().petsLoved>=1],["🎨","Little artist",p().artSaved>=1],["💖","Super star",s>=10]].map(x=>'<div class="village-spot" style="opacity:'+(x[2]?1:.45)+'"><span style="font-size:2rem">'+x[0]+'</span><strong>'+x[1]+'</strong><small>'+(x[2]?"You did it! ⭐":"Keep exploring!")+'</small></div>').join("")+'</div>')}
async function start(){try{const status=await call("status");exists=status.exists;pinSet=status.pin_set;welcome()}catch(e){app.innerHTML='<section class="gate-card"><h1>Oh dear!</h1><p class="subtitle">Maci\'s world could not connect just now.</p><button class="primary wide" onclick="location.reload()">Try again</button></section>'}}

const maciExtraStyle=document.createElement("style");maciExtraStyle.textContent=`.pet-home-stage{background:linear-gradient(145deg,#fff0f8,#e9f8ff);gap:8px}.pet-hearts{font-size:1.25rem;min-height:26px}.pet-care-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.pet-care-grid .choice{min-height:70px}.pet-facts{margin-top:16px!important;padding:16px!important}.bubble-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.bubble-button{aspect-ratio:1;border:2px solid #f4e3f2;border-radius:50%;background:linear-gradient(145deg,#fff,#f7e9ff);font-size:clamp(1.7rem,5vw,2.5rem);box-shadow:0 5px 0 #ead9ee}.bubble-button:disabled{opacity:.55}.bubble-button.popped{background:#fff6d9}.colour-target{text-align:center;font-size:5rem;padding:12px}.colour-match-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.colour-match{min-height:86px;border:4px solid white;border-radius:24px;font-size:2rem;box-shadow:0 5px 14px #72528a18}.hunt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}.hunt-spot{min-height:68px;border:2px solid #e5eedf;border-radius:18px;background:#e8f4df;font-size:1.8rem}.hunt-spot.found{background:#fff4d8;border-color:#f3d78c}.quest-list{display:grid;gap:10px}.quest-row{display:flex;align-items:center;gap:12px;padding:14px;border-radius:18px;background:#fbf6ff}.quest-row span{font-size:1.5rem}.quest-row b{flex:1}.quest-row strong{font-size:1.2rem}@media(max-width:430px){.bubble-grid{gap:7px}.bubble-button{font-size:1.5rem}.hunt-spot{min-height:58px}}`;document.head.appendChild(maciExtraStyle);
start();