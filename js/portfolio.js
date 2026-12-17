const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];

$("#year").textContent = new Date().getFullYear();

const header = $("#header");
const scrollLine = $("#scrollLine");
const backtop = $("#backtop");

function onScroll(){
  const max = document.documentElement.scrollHeight - innerHeight;
  scrollLine.style.width = (max > 0 ? scrollY / max * 100 : 0) + "%";
  header.classList.toggle("scrolled", scrollY > 30);
  backtop.classList.toggle("show", scrollY > 500);
}
addEventListener("scroll", onScroll, {passive:true});
onScroll();

// Mobile navigation
const menu = $("#menu");
const navlinks = $("#navlinks");
menu.addEventListener("click",()=>{
  const open = navlinks.classList.toggle("open");
  menu.textContent = open ? "CLOSE ×" : "MENU +";
  menu.setAttribute("aria-expanded",String(open));
});
$$("a",navlinks).forEach(a=>a.addEventListener("click",()=>{
  navlinks.classList.remove("open");
  menu.textContent="MENU +";
  menu.setAttribute("aria-expanded","false");
}));

// Scroll reveal
const revealObserver = new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      entry.target.classList.add("show");
      revealObserver.unobserve(entry.target);
    }
  });
},{threshold:.12});
$$(".reveal").forEach(el=>revealObserver.observe(el));

// Project filters
const filters = $$(".filter");
filters.forEach(button=>{
  button.addEventListener("click",()=>{
    filters.forEach(b=>{b.classList.remove("active");b.setAttribute("aria-pressed","false")});
    button.classList.add("active");
    button.setAttribute("aria-pressed","true");
    const value=button.dataset.filter;
    document.querySelectorAll(".project-card").forEach(card=>{
      const show=value==="all" || card.dataset.category===value;
      card.hidden=!show;
      if(show){
        card.animate(
          [{opacity:0,transform:"translateY(16px)"},{opacity:1,transform:"translateY(0)"}],
          {duration:400,easing:"cubic-bezier(.2,.7,.2,1)"}
        );
      }
    });
  });
});

// Active navigation
const pageSections = $$("main section[id]");
const navAnchors = $$(".navlinks a[href^='#']");
const activeObserver = new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      navAnchors.forEach(a=>{
        a.style.color = a.getAttribute("href")==="#"+entry.target.id ? "var(--lime)" : "";
      });
    }
  });
},{rootMargin:"-40% 0px -50% 0px"});
pageSections.forEach(s=>activeObserver.observe(s));

// Subtle pointer glow on devices that support a fine pointer
if(matchMedia("(pointer:fine)").matches){
  const glow=$("#cursorGlow");
  addEventListener("pointermove",e=>{
    glow.style.left=e.clientX+"px";
    glow.style.top=e.clientY+"px";
  },{passive:true});
}

/* =====================================================
   JG ARCADE JAVASCRIPT
===================================================== */

// Safe local storage wrapper
const JGStore = {
  get(key, fallback){
    try{
      const value=localStorage.getItem("jg_"+key);
      return value===null ? fallback : JSON.parse(value);
    }catch(e){return fallback;}
  },
  set(key,value){
    try{localStorage.setItem("jg_"+key,JSON.stringify(value));}
    catch(e){}
  }
};

// Achievements
const achievementNames = {
  "first-game":"Player One",
  "snake-score":"Snake Charmer",
  "quick-reflex":"Quick Reflex",
  "memory-five":"Sharp Memory",
  "typing":"Word Machine",
  "terminal":"System Explorer",
  "explorer":"Explorer",
  "completionist":"Completionist"
};

let unlocked = JGStore.get("achievements",[]);
let toastTimer;

function unlockAchievement(id){
  if(!achievementNames[id] || unlocked.includes(id)) return;

  unlocked.push(id);

  // Completionist is earned after every other badge.
  if(
    id!=="completionist" &&
    ["first-game","snake-score","quick-reflex","memory-five","typing","terminal","explorer"].every(x=>unlocked.includes(x)) &&
    !unlocked.includes("completionist")
  ){
    unlocked.push("completionist");
  }

  JGStore.set("achievements",unlocked);
  renderAchievements();

  const toast=$("#achievementToast");
  const name=$("#achievementToastName");
  name.textContent=achievementNames[id];
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove("show"),3200);

  if(id!=="completionist" && unlocked.includes("completionist")){
    setTimeout(()=>{
      name.textContent=achievementNames.completionist;
      toast.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>toast.classList.remove("show"),3200);
    },3400);
  }
}

function renderAchievements(){
  $$(".achievement").forEach(card=>{
    card.classList.toggle("unlocked",unlocked.includes(card.dataset.achievement));
  });
  const count=unlocked.length;
  $("#achievementCount").textContent=count+" / 8 UNLOCKED";
  $("#achievementProgress").style.width=(count/8*100)+"%";
}
renderAchievements();

// Mark first game achievement
function playedGame(){
  unlockAchievement("first-game");
}

// Exploration progress
const exploreSections=["about","experience","projects","arcade","skills","education","recognition","contact"];
let explored=JGStore.get("explored",[]);

function updateExplore(){
  const percentage=Math.round(explored.length/exploreSections.length*100);
  $("#explorePercent").textContent=percentage;
  if(explored.length>=5) unlockAchievement("explorer");
}

const exploreObserver=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      const id=entry.target.dataset.explore;
      if(id && !explored.includes(id)){
        explored.push(id);
        JGStore.set("explored",explored);
        updateExplore();
      }
    }
  });
},{threshold:.25});

$$("[data-explore]").forEach(section=>exploreObserver.observe(section));
updateExplore();

/* SNAKE GAME */
const snakeCanvas=$("#snakeCanvas");
const snakeCtx=snakeCanvas.getContext("2d");
const cell=24;
const cols=snakeCanvas.width/cell;
const rows=snakeCanvas.height/cell;

let snake=[];
let snakeFood={x:10,y:7};
let snakeDirection={x:1,y:0};
let nextDirection={x:1,y:0};
let snakeTimer=null;
let snakeRunning=false;
let snakePaused=false;
let snakeScore=0;
let snakeBest=JGStore.get("snakeBest",0);
let snakeGameOver=false;

$("#snakeBest").textContent=snakeBest;

function randomFood(){
  let pos;
  do{
    pos={x:Math.floor(Math.random()*cols),y:Math.floor(Math.random()*rows)};
  }while(snake.some(part=>part.x===pos.x && part.y===pos.y));
  return pos;
}

function drawSnake(){
  snakeCtx.fillStyle="#0d1114";
  snakeCtx.fillRect(0,0,snakeCanvas.width,snakeCanvas.height);

  // Subtle grid
  snakeCtx.strokeStyle="rgba(255,255,255,.035)";
  snakeCtx.lineWidth=1;
  for(let x=0;x<=snakeCanvas.width;x+=cell){
    snakeCtx.beginPath();snakeCtx.moveTo(x,0);snakeCtx.lineTo(x,snakeCanvas.height);snakeCtx.stroke();
  }
  for(let y=0;y<=snakeCanvas.height;y+=cell){
    snakeCtx.beginPath();snakeCtx.moveTo(0,y);snakeCtx.lineTo(snakeCanvas.width,y);snakeCtx.stroke();
  }

  // Food
  snakeCtx.fillStyle="#6b91ff";
  snakeCtx.shadowColor="#6b91ff";
  snakeCtx.shadowBlur=15;
  snakeCtx.beginPath();
  snakeCtx.arc(snakeFood.x*cell+cell/2,snakeFood.y*cell+cell/2,7,0,Math.PI*2);
  snakeCtx.fill();
  snakeCtx.shadowBlur=0;

  // Snake
  snake.forEach((part,index)=>{
    snakeCtx.fillStyle=index===0 ? "#d7ff64" : "#8ca83e";
    snakeCtx.beginPath();
    snakeCtx.roundRect(part.x*cell+2,part.y*cell+2,cell-4,cell-4,5);
    snakeCtx.fill();
  });

  if(!snakeRunning && !snakeGameOver){
    snakeCtx.fillStyle="rgba(9,10,12,.65)";
    snakeCtx.fillRect(0,0,snakeCanvas.width,snakeCanvas.height);
    snakeCtx.fillStyle="#f4f3ed";
    snakeCtx.textAlign="center";
    snakeCtx.font="600 22px Rubik, sans-serif";
    snakeCtx.fillText("JG SNAKE",snakeCanvas.width/2,snakeCanvas.height/2-7);
    snakeCtx.font="11px Rubik, sans-serif";
    snakeCtx.fillStyle="#d7ff64";
    snakeCtx.fillText("PRESS START TO PLAY",snakeCanvas.width/2,snakeCanvas.height/2+20);
  }

  if(snakePaused){
    snakeCtx.fillStyle="rgba(9,10,12,.65)";
    snakeCtx.fillRect(0,0,snakeCanvas.width,snakeCanvas.height);
    snakeCtx.fillStyle="#d7ff64";
    snakeCtx.textAlign="center";
    snakeCtx.font="600 22px Rubik, sans-serif";
    snakeCtx.fillText("PAUSED",snakeCanvas.width/2,snakeCanvas.height/2);
  }
}

function startSnake(){
  clearInterval(snakeTimer);
  snake=[
    {x:5,y:7},
    {x:4,y:7},
    {x:3,y:7}
  ];
  snakeFood=randomFood();
  snakeDirection={x:1,y:0};
  nextDirection={x:1,y:0};
  snakeScore=0;
  snakeRunning=true;
  snakePaused=false;
  snakeGameOver=false;
  $("#snakeScore").textContent="0";
  $("#snakeMessage").textContent="Game on. Collect the blue dots.";
  $("#snakeMessage").className="arcade-message";
  $("#snakePause").textContent="PAUSE";
  playedGame();
  drawSnake();
  snakeTimer=setInterval(snakeStep,125);
}

function snakeStep(){
  if(!snakeRunning || snakePaused) return;

  snakeDirection=nextDirection;
  const head={
    x:snake[0].x+snakeDirection.x,
    y:snake[0].y+snakeDirection.y
  };

  const hitWall=head.x<0 || head.y<0 || head.x>=cols || head.y>=rows;
  const hitSelf=snake.some((part,index)=>index!==snake.length-1 && part.x===head.x && part.y===head.y);

  if(hitWall || hitSelf){
    endSnake();
    return;
  }

  snake.unshift(head);

  if(head.x===snakeFood.x && head.y===snakeFood.y){
    snakeScore++;
    $("#snakeScore").textContent=snakeScore;
    snakeFood=randomFood();

    if(snakeScore>=5) unlockAchievement("snake-score");

    if(snakeScore>snakeBest){
      snakeBest=snakeScore;
      JGStore.set("snakeBest",snakeBest);
      $("#snakeBest").textContent=snakeBest;
    }
  }else{
    snake.pop();
  }
  drawSnake();
}

function endSnake(){
  clearInterval(snakeTimer);
  snakeRunning=false;
  snakeGameOver=true;
  drawSnake();
  $("#snakeMessage").textContent="Game over. You scored "+snakeScore+". Try again?";
  $("#snakeMessage").className="arcade-message bad";
}

function setSnakeDirection(direction){
  const dirs={
    up:{x:0,y:-1},
    down:{x:0,y:1},
    left:{x:-1,y:0},
    right:{x:1,y:0}
  };
  const d=dirs[direction];
  if(!d) return;

  // Prevent a direct 180-degree turn.
  if(d.x===-snakeDirection.x && d.y===-snakeDirection.y) return;
  nextDirection=d;
}

$("#snakeStart").addEventListener("click",startSnake);

$("#snakePause").addEventListener("click",()=>{
  if(!snakeRunning) return;
  snakePaused=!snakePaused;
  $("#snakePause").textContent=snakePaused?"RESUME":"PAUSE";
  $("#snakeMessage").textContent=snakePaused?"Game paused.":"Back in the game.";
  drawSnake();
});

$$("[data-direction]").forEach(button=>{
  button.addEventListener("click",()=>setSnakeDirection(button.dataset.direction));
});

addEventListener("keydown",e=>{
  const target=e.target;
  if(target && ["INPUT","TEXTAREA","SELECT"].includes(target.tagName)) return;
  if(!$("#arcade")) return;

  const rect=$("#arcade").getBoundingClientRect();
  const visible=rect.top<innerHeight && rect.bottom>0;
  if(!visible || !snakeRunning) return;

  const keys={
    ArrowUp:"up",w:"up",W:"up",
    ArrowDown:"down",s:"down",S:"down",
    ArrowLeft:"left",a:"left",A:"left",
    ArrowRight:"right",d:"right",D:"right"
  };
  if(keys[e.key]){
    e.preventDefault();
    setSnakeDirection(keys[e.key]);
  }
});

drawSnake();

/* REACTION TEST */
let reactionTimeout=null;
let reactionStartedAt=0;
let reactionState="idle";
let reactionBest=JGStore.get("reactionBest",null);

$("#reactionBest").textContent=reactionBest===null?"—":reactionBest+"ms";

function reactionReset(){
  clearTimeout(reactionTimeout);
  reactionState="idle";
  $("#reactionStage").className="reaction-stage";
  $("#reactionHeadline").textContent="READY?";
  $("#reactionInstruction").textContent="Press start when you're ready.";
  $("#reactionTap").disabled=true;
}

$("#reactionStart").addEventListener("click",()=>{
  clearTimeout(reactionTimeout);
  reactionState="waiting";
  $("#reactionStage").className="reaction-stage waiting";
  $("#reactionHeadline").textContent="WAIT...";
  $("#reactionInstruction").textContent="Wait for the green signal. Don't tap yet.";
  $("#reactionTap").disabled=false;
  $("#reactionMessage").textContent="Stay focused...";
  playedGame();

  const delay=1500+Math.random()*3500;
  reactionTimeout=setTimeout(()=>{
    if(reactionState!=="waiting") return;
    reactionState="ready";
    reactionStartedAt=performance.now();
    $("#reactionStage").className="reaction-stage ready";
    $("#reactionHeadline").textContent="NOW!";
    $("#reactionInstruction").textContent="Tap the button as quickly as possible!";
  },delay);
});

$("#reactionTap").addEventListener("click",()=>{
  if(reactionState==="waiting"){
    clearTimeout(reactionTimeout);
    reactionState="early";
    $("#reactionStage").className="reaction-stage early";
    $("#reactionHeadline").textContent="TOO EARLY!";
    $("#reactionInstruction").textContent="You jumped the signal. Try again.";
    $("#reactionTap").disabled=true;
    $("#reactionMessage").textContent="Wait for green next time.";
    $("#reactionMessage").className="arcade-message bad";
    return;
  }

  if(reactionState==="ready"){
    const result=Math.round(performance.now()-reactionStartedAt);
    reactionState="done";
    $("#reactionLast").textContent=result+"ms";
    $("#reactionStage").className="reaction-stage";
    $("#reactionHeadline").textContent=result+"ms";
    $("#reactionInstruction").textContent=result<200?"Lightning fast.":result<300?"Very sharp.":"Nice try. Can you beat that?";
    $("#reactionTap").disabled=true;
    $("#reactionMessage").textContent="Your reaction time: "+result+" milliseconds.";
    $("#reactionMessage").className="arcade-message good";

    if(reactionBest===null || result<reactionBest){
      reactionBest=result;
      JGStore.set("reactionBest",reactionBest);
      $("#reactionBest").textContent=result+"ms";
    }
    if(result<300) unlockAchievement("quick-reflex");
  }
});

/* MEMORY GAME */
const memoryPads=$$(".memory-pad");
let memorySequence=[];
let memoryInput=[];
let memoryLevel=0;
let memoryPlaying=false;
let memoryShowing=false;
let memoryBest=JGStore.get("memoryBest",0);
let memoryTimeouts=[];

$("#memoryBest").textContent=memoryBest;

function memoryWait(ms){
  return new Promise(resolve=>{
    const id=setTimeout(resolve,ms);
    memoryTimeouts.push(id);
  });
}

function clearMemoryTimers(){
  memoryTimeouts.forEach(clearTimeout);
  memoryTimeouts=[];
}

async function flashMemoryPad(index){
  const pad=memoryPads[index];
  pad.classList.add("lit");
  await memoryWait(330);
  pad.classList.remove("lit");
  await memoryWait(150);
}

async function showMemorySequence(){
  memoryShowing=true;
  memoryInput=[];
  $("#memoryMessage").textContent="Watch the sequence...";
  await memoryWait(450);

  for(const item of memorySequence){
    if(!memoryPlaying) return;
    await flashMemoryPad(item);
  }

  memoryShowing=false;
  $("#memoryMessage").textContent="Your turn. Repeat the sequence.";
  $("#memoryMessage").className="arcade-message good";
}

function startMemory(){
  clearMemoryTimers();
  memorySequence=[];
  memoryInput=[];
  memoryLevel=0;
  memoryPlaying=true;
  memoryShowing=false;
  $("#memoryLevel").textContent="0";
  $("#memoryMessage").textContent="Get ready...";
  $("#memoryMessage").className="arcade-message";
  playedGame();
  nextMemoryRound();
}

async function nextMemoryRound(){
  if(!memoryPlaying) return;
  memoryLevel++;
  $("#memoryLevel").textContent=memoryLevel;
  memorySequence.push(Math.floor(Math.random()*4));
  await showMemorySequence();
}

function memoryFail(){
  memoryPlaying=false;
  memoryShowing=false;
  clearMemoryTimers();
  $("#memoryMessage").textContent="Not quite. You reached level "+Math.max(0,memoryLevel-1)+". Try again.";
  $("#memoryMessage").className="arcade-message bad";
}

memoryPads.forEach(pad=>{
  pad.addEventListener("click",async()=>{
    if(!memoryPlaying || memoryShowing) return;
    const index=Number(pad.dataset.pad);
    pad.classList.add("lit");
    setTimeout(()=>pad.classList.remove("lit"),150);

    const expected=memorySequence[memoryInput.length];
    if(index!==expected){
      memoryFail();
      return;
    }

    memoryInput.push(index);

    if(memoryInput.length===memorySequence.length){
      if(memoryLevel>memoryBest){
        memoryBest=memoryLevel;
        JGStore.set("memoryBest",memoryBest);
        $("#memoryBest").textContent=memoryBest;
      }

      if(memoryLevel>=5) unlockAchievement("memory-five");

      $("#memoryMessage").textContent="Correct. Next round...";
      memoryShowing=true;
      await memoryWait(550);
      if(memoryPlaying) nextMemoryRound();
    }
  });
});

$("#memoryStart").addEventListener("click",startMemory);

/* TYPING CHALLENGE */
const typingPhrases=[
  "Curiosity is part of the job.",
  "People ideas systems always in progress.",
  "The best experience is what you learn next.",
  "Different perspectives create better solutions."
];

let typingTarget="";
let typingStartTime=0;
let typingActive=false;
let typingBest=JGStore.get("typingBest",0);

$("#typingBest").textContent=typingBest?typingBest+" WPM":"—";

function renderTyping(){
  const value=$("#typingInput").value;
  let html="";

  for(let i=0;i<typingTarget.length;i++){
    const char=typingTarget[i];
    if(i<value.length){
      html+=value[i]===char
        ?'<span class="typed-correct">'+escapeHtml(char)+'</span>'
        :'<span class="typed-wrong">'+escapeHtml(char)+'</span>';
    }else{
      html+=escapeHtml(char);
    }
  }
  $("#typingQuote").innerHTML=html;
}

function escapeHtml(value){
  return String(value).replace(/[&<>"']/g,char=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}

function startTyping(){
  typingTarget=typingPhrases[Math.floor(Math.random()*typingPhrases.length)];
  typingActive=true;
  typingStartTime=performance.now();
  $("#typingInput").value="";
  $("#typingInput").disabled=false;
  $("#typingInput").focus();
  $("#typingMessage").textContent="Go! Type the phrase exactly as shown.";
  $("#typingMessage").className="arcade-message";
  $("#typingSpeed").textContent="—";
  renderTyping();
  playedGame();
}

$("#typingStart").addEventListener("click",startTyping);

$("#typingReset").addEventListener("click",()=>{
  typingActive=false;
  $("#typingInput").value="";
  $("#typingInput").disabled=true;
  $("#typingQuote").textContent="Curiosity is part of the job.";
  $("#typingSpeed").textContent="—";
  $("#typingMessage").textContent="Press start when you're ready.";
  $("#typingMessage").className="arcade-message";
});

$("#typingInput").addEventListener("input",()=>{
  if(!typingActive) return;
  const value=$("#typingInput").value;
  renderTyping();

  if(value.length>=typingTarget.length){
    typingActive=false;
    $("#typingInput").disabled=true;

    const elapsed=(performance.now()-typingStartTime)/60000;
    const correct=[...typingTarget].filter((char,i)=>value[i]===char).length;
    const accuracy=Math.round(correct/typingTarget.length*100);
    const wpm=Math.round((correct/5)/elapsed);

    $("#typingSpeed").textContent=wpm+" WPM";
    $("#typingMessage").textContent="Completed at "+wpm+" WPM with "+accuracy+"% accuracy.";
    $("#typingMessage").className="arcade-message good";

    if(wpm>typingBest){
      typingBest=wpm;
      JGStore.set("typingBest",typingBest);
      $("#typingBest").textContent=wpm+" WPM";
    }

    if(accuracy===100) unlockAchievement("typing");
  }
});

/* SECRET TERMINAL */
const terminalModal=$("#terminalModal");
const terminalOutput=$("#terminalOutput");
const terminalInput=$("#terminalInput");
const terminalForm=$("#terminalForm");

function openTerminal(){
  terminalModal.classList.add("open");
  terminalInput.focus();
  unlockAchievement("terminal");
}

function closeTerminal(){
  terminalModal.classList.remove("open");
  $("#terminalLaunch").focus();
}

$("#terminalLaunch").addEventListener("click",openTerminal);
$("#terminalClose").addEventListener("click",closeTerminal);

terminalModal.addEventListener("click",e=>{
  if(e.target===terminalModal) closeTerminal();
});

addEventListener("keydown",e=>{
  if(e.key==="Escape" && terminalModal.classList.contains("open")){
    closeTerminal();
  }
});

function terminalWrite(content){
  const line=document.createElement("div");
  line.innerHTML=content;
  terminalOutput.appendChild(line);
  terminalOutput.scrollTop=terminalOutput.scrollHeight;
}

const terminalCommands={
  help:()=>{
    terminalWrite('<span class="terminal-lime">AVAILABLE COMMANDS</span>');
    terminalWrite('about       — Who is Jason?');
    terminalWrite('projects    — View selected projects');
    terminalWrite('skills      — Explore capabilities');
    terminalWrite('contact     — Contact information');
    terminalWrite('experience  — Career overview');
    terminalWrite('coffee      — A very important question');
    terminalWrite('secret      — A little surprise');
    terminalWrite('clear       — Clear terminal');
    terminalWrite('whoami      — Identify yourself');
  },
  about:()=>terminalWrite("Jason Gillan. Hospitality professional, technology enthusiast and independent project builder. Glasgow, Scotland."),
  projects:()=>terminalWrite('Selected work: PSN Unfriender Tool · Articulate Hub · Home Technology Lab · Personal portfolio. Explore the Projects section for details.'),
  skills:()=>terminalWrite('Hospitality · Operations · Customer service · Team support · HTML · CSS · JavaScript · Python · IT troubleshooting · Networking.'),
  contact:()=>terminalWrite('Email: <span class="terminal-lime">jasongillam6@gmail.com</span><br>Website: <span class="terminal-blue">https://alljason.co.uk/</span>'),
  experience:()=>terminalWrite('A varied journey across hospitality, stadium events, kitchens, digital support, cleaning operations and technology. Scroll to the Experience section.'),
  coffee:()=>terminalWrite('Coffee status: essential. Productivity status: loading... ☕'),
  secret:()=>terminalWrite('You found the hidden terminal. Curiosity looks good on you. Keep exploring. ✳'),
  whoami:()=>terminalWrite('visitor@jg — Curious individual. Potential explorer. Definitely not a robot.'),
  clear:()=>{terminalOutput.innerHTML='';}
};

terminalForm.addEventListener("submit",e=>{
  e.preventDefault();
  const command=terminalInput.value.trim().toLowerCase();
  if(!command) return;

  terminalWrite('<span class="terminal-lime">visitor@jg:~$</span> '+escapeHtml(command));

  if(terminalCommands[command]){
    terminalCommands[command]();
  }else{
    terminalWrite('<span style="color:#ff8585">Command not recognised.</span> Type <span class="terminal-blue">help</span> to see what you can do.');
  }

  terminalInput.value="";
});

/* Small keyboard Easter egg: type JASON outside form fields. */
let easterEggBuffer="";
addEventListener("keydown",e=>{
  const target=e.target;
  if(target && ["INPUT","TEXTAREA","SELECT"].includes(target.tagName)) return;
  if(e.ctrlKey || e.altKey || e.metaKey) return;

  if(e.key.length===1){
    easterEggBuffer=(easterEggBuffer+e.key.toLowerCase()).slice(-5);
    if(easterEggBuffer==="jason"){
      terminalWriteIfOpen();
      easterEggBuffer="";
      openTerminal();
      terminalWrite('<span class="terminal-lime">EASTER EGG FOUND.</span> Hello, explorer.');
    }
  }
});

function terminalWriteIfOpen(){
  if(!terminalModal.classList.contains("open")) return;
  terminalOutput.scrollTop=terminalOutput.scrollHeight;
}
