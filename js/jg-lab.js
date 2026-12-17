(()=>{
"use strict";

const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const lab=$("#jgLab"),detail=$("#jglDetail"),grid=$("#jglGrid");
const toast=$("#jglToast");
const email="jasongillam6@gmail.com";
const website="https://alljason.co.uk/";
let currentFilter="all";
let toastTimer;

function notify(message){
  toast.textContent=message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove("show"),2600);
}
function safe(value){
  return String(value).replace(/[&<>"']/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}
function openLab(){
  lab.classList.add("open");
  document.body.style.overflow="hidden";
  $("#jglSearch").focus();
}
function closeLab(){
  lab.classList.remove("open");
  document.body.style.overflow="";
  $("#jgLabLauncher").focus();
}
$("#jgLabLauncher").addEventListener("click",openLab);
$("#jglClose").addEventListener("click",closeLab);
lab.addEventListener("click",e=>{if(e.target===lab)closeLab()});

const features=[
{n:1,t:"Interactive career map",c:"career",d:"Explore the different industries and environments behind the career journey.",a:()=>{
  show("Career map","A career built across different environments.",`
  <div class="jgl-tags"><span>Hospitality</span><span>Stadium events</span><span>Digital support</span><span>Cleaning operations</span><span>Warehouse</span><span>Technology</span></div>
  <p>Each environment has added practical experience, adaptability and a different perspective.</p>
  <button class="jgl-action" data-scroll="#experience">EXPLORE EXPERIENCE</button>`);
}},
{n:2,t:"Career path selector",c:"career",d:"Explore the direction of the experience through different career themes.",a:()=>{
  show("Choose a career direction","Select a perspective to explore.",`
  <button class="jgl-action" data-mode="employer">EMPLOYER VIEW</button>
  <button class="jgl-action" data-mode="hospitality">HOSPITALITY VIEW</button>
  <button class="jgl-action" data-mode="digital">DIGITAL VIEW</button>
  <button class="jgl-action secondary" data-mode="normal">RESET VIEW</button>`);
}},
{n:3,t:"Skill relationship explorer",c:"career",d:"See how practical and technical capabilities connect.",a:()=>{
  show("Skills constellation","Different strengths can support each other.",`
  <div class="jgl-tags"><span>Customer service</span><span>Communication</span><span>Teamwork</span><span>Operations</span><span>Problem solving</span><span>Digital support</span><span>Web development</span><span>Networking</span><span>Organisation</span></div>
  <p>For example: operational experience develops practical problem-solving; digital work adds another way to approach systems and processes.</p>
  <button class="jgl-action" data-scroll="#skills">VIEW CAPABILITIES</button>`);
}},
{n:4,t:"Project development journal",c:"tools",d:"Keep a private browser-based record of ideas and project progress.",a:()=>{
  show("Project journal","Your notes stay in this browser on this device.",`
  <textarea id="jglJournal" placeholder="Write an idea, improvement or project update..."></textarea>
  <button class="jgl-action" id="jglSaveJournal">SAVE NOTE</button>
  <div class="jgl-output" id="jglJournalOutput"></div>`);
  const notes=read("journal",[]);
  $("#jglJournalOutput").textContent=notes.length?notes.map((n,i)=>(i+1)+". "+n).join("\n\n"):"No notes saved yet.";
  $("#jglSaveJournal").onclick=()=>{
    const value=$("#jglJournal").value.trim();
    if(!value)return notify("Write a note first.");
    notes.unshift(value);write("journal",notes.slice(0,30));
    $("#jglJournal").value="";
    $("#jglJournalOutput").textContent=notes.slice(0,30).map((n,i)=>(i+1)+". "+n).join("\n\n");
    notify("Journal note saved.");
  };
}},
{n:5,t:"Website status panel",c:"tools",d:"Check basic browser and page information.",a:()=>{
  show("Website status","A local browser diagnostic, not a server uptime monitor.",`
  <div class="jgl-output" id="jglStatus"></div>`);
  $("#jglStatus").textContent=[
    "Page: "+location.href,
    "Browser: "+navigator.userAgent,
    "Viewport: "+innerWidth+" × "+innerHeight,
    "Screen: "+screen.width+" × "+screen.height,
    "Connection: "+(navigator.onLine?"Browser reports online":"Browser reports offline"),
    "Language: "+navigator.language,
    "Reduced motion: "+matchMedia("(prefers-reduced-motion: reduce)").matches,
    "Local storage: "+(typeof localStorage!=="undefined"?"Available":"Unavailable")
  ].join("\n");
}},
{n:6,t:"UI component showcase",c:"design",d:"A small visual library of the site's existing interface language.",a:()=>{
  show("JG interface language","The existing visual identity, demonstrated in one place.",`
  <div class="jgl-tags"><span>JG® BRAND</span><span>LIME ACCENT</span><span>ELECTRIC BLUE</span><span>RUBIK TYPE</span></div>
  <p><button class="jgl-action">PRIMARY ACTION</button><button class="jgl-action secondary">SECONDARY ACTION</button></p>
  <div class="jgl-output">#090a0c — Background\n#111316 — Panel\n#d7ff64 — Lime\n#6b91ff — Blue</div>`);
}},
{n:7,t:"Design playground",c:"design",d:"Preview different interface accents without permanently changing the portfolio.",a:()=>{
  show("Design playground","Temporary preview only. Reset to return to the original lime accent.",`
  <p>Choose an accent preview:</p>
  <button class="jgl-action" data-accent="#d7ff64">ORIGINAL LIME</button>
  <button class="jgl-action secondary" data-accent="#6b91ff">ELECTRIC BLUE</button>
  <button class="jgl-action secondary" data-accent="#ff8ac2">PINK</button>
  <button class="jgl-action secondary" data-accent="#ffc76b">AMBER</button>
  <p>Use the reset button to restore the original colour.</p>
  <button class="jgl-action" id="jglAccentReset">RESET ORIGINAL</button>`);
}},
{n:8,t:"Command palette",c:"tools",d:"Open quick navigation and commands using Ctrl/⌘ + K.",a:()=>openPalette()},
{n:9,t:"Keyboard shortcuts",c:"tools",d:"View the useful keyboard controls available around the site.",a:()=>{
  show("Keyboard shortcuts","Quick ways to navigate.",`
  <div class="jgl-output">CTRL / ⌘ + K  — Open command palette\nESC           — Close overlays\nJASON         — Secret terminal Easter egg\n↑ ↓ ← →       — Control Snake\nW A S D       — Control Snake</div>`);
}},
{n:10,t:"Section transition controls",c:"design",d:"Jump between sections with smooth navigation.",a:()=>{
  show("Section navigation","Choose where you want to go.",`
  <div class="jgl-tags">${["home","about","experience","projects","arcade","skills","education","contact"].map(x=>`<button class="jgl-action" data-scroll="#${x}">${x.toUpperCase()}</button>`).join("")}</div>`);
}},
{n:11,t:"Interactive CV print",c:"career",d:"Open a clean print view of the portfolio for saving as PDF.",a:()=>{
  show("CV / print view","Use your browser's print dialogue and select Save as PDF.",`
  <p>This uses the information already displayed on your portfolio. Check the printed pages before sending them to an employer.</p>
  <button class="jgl-action" id="jglPrint">OPEN PRINT DIALOGUE</button>`);
  $("#jglPrint").onclick=()=>window.print();
}},
{n:12,t:"Project summary cards",c:"tools",d:"Generate concise summaries of the projects already listed.",a:()=>{
  show("Selected project summaries","A quick overview of the work.",`
  <div class="jgl-output">PSN UNFRIENDER TOOL\nPython project exploring PSN friend-list organisation, preview, whitelist and backup workflows.\n\nARTICULATE HUB\nDigital learning support, resources, IT assistance and engagement.\n\nHOME TECHNOLOGY LAB\nAndroid debugging, Fire TV customisation, Termux and network privacy experiments.\n\nPERSONAL PORTFOLIO\nResponsive HTML, CSS and JavaScript website development.</div>`);
}},
{n:13,t:"Contact form builder",c:"tools",d:"Prepare a tailored email enquiry without sending anything automatically.",a:()=>{
  show("Contact builder","Create an email draft in your email app.",`
  <input id="jglSubject" placeholder="Subject">
  <textarea id="jglMessage" placeholder="Write your message..."></textarea>
  <button class="jgl-action" id="jglMail">OPEN EMAIL DRAFT</button>`);
  $("#jglMail").onclick=()=>{
    const s=$("#jglSubject").value.trim()||"Enquiry";
    const m=$("#jglMessage").value.trim();
    location.href="mailto:"+email+"?subject="+encodeURIComponent(s)+"&body="+encodeURIComponent(m);
  };
}},
{n:14,t:"Email subject generator",c:"tools",d:"Create a professional subject line for an opportunity or enquiry.",a:()=>{
  show("Email subject generator","Choose a starting point.",`
  <select id="jglSubjectType"><option>Hospitality job enquiry</option><option>General introduction</option><option>Follow-up conversation</option><option>Availability enquiry</option><option>Digital project discussion</option></select>
  <button class="jgl-action" id="jglMakeSubject">GENERATE SUBJECT</button>
  <div class="jgl-output" id="jglSubjectOutput"></div>`);
  $("#jglMakeSubject").onclick=()=>{
    $("#jglSubjectOutput").textContent={
      "Hospitality job enquiry":"Hospitality Opportunity — Jason Gillan",
      "General introduction":"Introduction — Jason Gillan",
      "Follow-up conversation":"Following Up — Jason Gillan",
      "Availability enquiry":"Availability and Opportunity — Jason Gillan",
      "Digital project discussion":"Digital Project Discussion — Jason Gillan"
    }[$("#jglSubjectType").value];
  };
}},
{n:15,t:"Digital contact card",c:"tools",d:"Download a contact card that can be saved to a phone.",a:()=>{
  show("Digital contact card","Create a vCard contact file.",`
  <p>Jason Gillan · Glasgow, Scotland</p>
  <p>${email}</p>
  <p>${website}</p>
  <button class="jgl-action" id="jglVcard">DOWNLOAD VCARD</button>`);
  $("#jglVcard").onclick=()=>{
    const v=["BEGIN:VCARD","VERSION:3.0","FN:Jason Gillan","EMAIL:"+email,"URL:"+website,"NOTE:Hospitality professional with a digital mindset","END:VCARD"].join("\r\n");
    download("Jason-Gillan.vcf",v,"text/vcard");
  };
}},
{n:16,t:"Shareable portfolio links",c:"tools",d:"Copy a direct link to a particular section.",a:()=>{
  show("Share a section","Choose a section to share.",`
  <select id="jglShareSection">${["home","about","experience","projects","arcade","skills","education","contact"].map(x=>`<option value="${x}">${x}</option>`).join("")}</select>
  <button class="jgl-action" id="jglCopySection">COPY SECTION LINK</button>`);
  $("#jglCopySection").onclick=()=>copy(website+"#"+$("#jglShareSection").value);
}},
{n:17,t:"Project architecture explorer",c:"tools",d:"Explore the technologies behind the projects.",a:()=>{
  show("Project architecture","A high-level view of the tools and areas involved.",`
  <div class="jgl-tags"><span>HTML</span><span>CSS</span><span>JavaScript</span><span>Python</span><span>Android ADB</span><span>Termux</span><span>Networking</span><span>DNS</span><span>GitHub</span></div>
  <p>These are technologies and tools explored across the projects. They are not all part of one single application.</p>`);
}},
{n:18,t:"Code snippet library",c:"tools",d:"A quick look at the front-end technologies used to build the portfolio.",a:()=>{
  show("Code snippet library","Example of a small reusable interaction.",`
  <div class="jgl-output">const button = document.querySelector("button");\n\nbutton.addEventListener("click", () => {\n  document.body.classList.toggle("active");\n});</div>
  <button class="jgl-action" id="jglCopySnippet">COPY EXAMPLE</button>`);
  $("#jglCopySnippet").onclick=()=>copy('const button = document.querySelector("button");\nbutton.addEventListener("click", () => document.body.classList.toggle("active"));');
}},
{n:19,t:"CSS animation laboratory",c:"design",d:"Preview a small animation using the existing visual style.",a:()=>{
  show("Animation laboratory","A simple animated JG monogram.",`
  <div style="height:150px;display:grid;place-items:center;background:#090a0c;border:1px solid var(--line)">
  <div style="font-size:60px;font-weight:900;color:var(--lime);letter-spacing:-.12em;animation:jglSpin 8s linear infinite">JG®</div></div>`);
}},
{n:20,t:"Responsive device preview",c:"design",d:"Inspect how the website adapts to different screen widths.",a:()=>{
  show("Responsive preview","Resize your browser window or use device emulation in developer tools.",`
  <div class="jgl-output">MOBILE: 360–500px\nTABLET: 501–760px\nLAPTOP: 761–1000px\nDESKTOP: 1001px+\n\nCURRENT VIEWPORT: ${innerWidth}px wide</div>
  <button class="jgl-action" data-scroll="#home">VIEW LIVE PAGE</button>`);
}},
{n:21,t:"Accessibility controls",c:"design",d:"Adjust contrast, text size and reading presentation.",a:()=>{
  show("Accessibility controls","These settings affect the current browser view.",`
  <button class="jgl-action" id="jglContrast">TOGGLE HIGH CONTRAST</button>
  <button class="jgl-action" id="jglText">TOGGLE LARGER TEXT</button>
  <button class="jgl-action" id="jglReading">TOGGLE READING MODE</button>
  <button class="jgl-action secondary" id="jglAccessReset">RESET DISPLAY</button>`);
  $("#jglContrast").onclick=()=>document.body.classList.toggle("jgl-high-contrast");
  $("#jglText").onclick=()=>document.body.classList.toggle("jgl-large-text");
  $("#jglReading").onclick=()=>document.body.classList.toggle("jgl-reading");
  $("#jglAccessReset").onclick=()=>document.body.classList.remove("jgl-high-contrast","jgl-large-text","jgl-reading");
}},
{n:22,t:"Searchable portfolio",c:"tools",d:"Search headings and text across the main portfolio.",a:()=>{
  show("Portfolio search","Find matching content on the page.",`
  <input id="jglPageSearch" placeholder="Search the portfolio...">
  <button class="jgl-action" id="jglSearchPage">SEARCH PAGE</button>
  <div class="jgl-output" id="jglSearchOutput"></div>`);
  $("#jglSearchPage").onclick=()=>{
    const q=$("#jglPageSearch").value.trim().toLowerCase();
    if(!q)return;
    const matches=$$("main h1,main h2,main h3,main p,main .skill-line").filter(el=>el.innerText.toLowerCase().includes(q)).slice(0,12);
    $("#jglSearchOutput").textContent=matches.length?matches.map(el=>el.innerText.trim()).join("\n\n"):"No matches found.";
  };
}},
{n:23,t:"Employer viewing mode",c:"career",d:"Hide the arcade and recognition section for a more focused professional view.",a:()=>{
  document.body.classList.add("jgl-employer");
  document.body.classList.remove("jgl-hospitality","jgl-digital");
  show("Employer mode enabled","A more focused view for professional visitors.",`
  <p>The arcade and recognition section are hidden. Your original content is unchanged.</p>
  <button class="jgl-action" data-mode="normal">RESTORE FULL PORTFOLIO</button>
  <button class="jgl-action" data-scroll="#experience">VIEW EXPERIENCE</button>`);
}},
{n:24,t:"Hospitality viewing mode",c:"career",d:"Focus the portfolio on people, service and operational experience.",a:()=>{
  document.body.classList.add("jgl-hospitality");
  document.body.classList.remove("jgl-employer","jgl-digital");
  show("Hospitality mode enabled","A focused view of hospitality and professional experience.",`
  <p>The projects and arcade sections are hidden in this view.</p>
  <button class="jgl-action" data-mode="normal">RESTORE FULL PORTFOLIO</button>
  <button class="jgl-action" data-scroll="#experience">VIEW EXPERIENCE</button>`);
}},
{n:25,t:"Digital viewing mode",c:"career",d:"Focus on digital projects, technology and technical capabilities.",a:()=>{
  document.body.classList.add("jgl-digital");
  document.body.classList.remove("jgl-employer","jgl-hospitality");
  show("Digital mode enabled","A focused view for digital and technology interests.",`
  <p>The career timeline is hidden in this view.</p>
  <button class="jgl-action" data-mode="normal">RESTORE FULL PORTFOLIO</button>
  <button class="jgl-action" data-scroll="#projects">VIEW PROJECTS</button>`);
}},
{n:26,t:"Experience comparison",c:"career",d:"Compare the different types of experience represented in the portfolio.",a:()=>{
  show("Experience comparison","Different settings, transferable strengths.",`
  <div class="jgl-output">HOSPITALITY\nCustomer service · Teamwork · Pace · Attention to detail\n\nEVENTS\nAdaptability · Service delivery · Team coordination\n\nDIGITAL SUPPORT\nTroubleshooting · Communication · Digital resources\n\nOPERATIONS\nOrganisation · Standards · Practical problem solving</div>`);
}},
{n:27,t:"Interactive FAQ",c:"tools",d:"Answers to common questions about the portfolio.",a:()=>{
  show("Frequently asked questions","A few useful points for visitors.",`
  ${[
    ["What kind of work is Jason interested in?","Hospitality, customer-facing roles, operations and opportunities where practical experience and a willingness to learn are valued."],
    ["Does Jason have digital experience?","Yes. The portfolio includes digital support experience and independent projects involving web development and technology."],
    ["How can I get in touch?","Use the email or LinkedIn links in the contact section."],
    ["Are the arcade scores uploaded?","No. The existing arcade saves scores locally in the browser."],
    ["Is this a traditional CV?","It is a wider portfolio designed to show experience, projects and interests alongside professional information."]
  ].map((x,i)=>`<div class="jgl-faq"><button data-faq="${i}">+ ${safe(x[0])}</button><p>${safe(x[1])}</p></div>`).join("")}`);
}},
{n:28,t:"Working principles",c:"career",d:"A concise set of values behind the way the portfolio presents the work.",a:()=>{
  show("Working principles","A practical approach to work and learning.",`
  <div class="jgl-tags"><span>Be reliable</span><span>Stay curious</span><span>Support the team</span><span>Take ownership</span><span>Keep learning</span><span>Respect the details</span><span>Find practical solutions</span></div>
  <p>These are presented as guiding principles, not formal qualifications or claimed awards.</p>`);
}},
{n:29,t:"Portfolio changelog",c:"tools",d:"Track the development of the portfolio over time.",a:()=>{
  show("Portfolio changelog","A record of the website's development.",`
  <div class="jgl-output">V1 — PERSONAL PORTFOLIO\nCore profile, experience and contact information.\n\nV2 — CINEMATIC DESIGN\nDark visual identity, responsive layouts and motion.\n\nV3 — JG ARCADE\nGames, local scores, achievements and secret terminal.\n\nV4 — JG LAB\nInteractive tools, accessibility options and visitor experiences.</div>`);
}},
{n:30,t:"Project technology tags",c:"tools",d:"Browse the technology themes across the selected projects.",a:()=>{
  show("Technology tags","A quick index of areas represented in the portfolio.",`
  <div class="jgl-tags"><span>Python</span><span>HTML</span><span>CSS</span><span>JavaScript</span><span>GitHub</span><span>Android</span><span>ADB</span><span>Termux</span><span>DNS</span><span>Networking</span><span>IT support</span></div>`);
}},
{n:31,t:"Interactive project timeline",c:"career",d:"Jump to the selected project cards.",a:()=>{
  show("Project timeline","Explore the project section.",`
  <div class="jgl-output">001 — PSN Unfriender Tool\n002 — The Articulate Hub\n003 — Home Technology Lab\n004 — Personal Digital Space</div>
  <button class="jgl-action" data-scroll="#projects">OPEN PROJECTS</button>`);
}},
{n:32,t:"Logic puzzle",c:"play",d:"A short number puzzle to test your thinking.",a:()=>{
  show("Logic puzzle","What number comes next?",`
  <div class="jgl-output">2 · 4 · 8 · 16 · ?</div>
  <input id="jglPuzzleAnswer" type="number" placeholder="Your answer">
  <button class="jgl-action" id="jglPuzzleCheck">CHECK ANSWER</button>
  <div id="jglPuzzleResult"></div>`);
  $("#jglPuzzleCheck").onclick=()=>$("#jglPuzzleResult").textContent=$("#jglPuzzleAnswer").value==="32"?"Correct. The sequence doubles each time.":"Not quite. Look at how each number changes.";
}},
{n:33,t:"Daily challenge",c:"play",d:"A small daily prompt to encourage curiosity and reflection.",a:()=>{
  const prompts=["Find one way to improve a routine.","Learn one new keyboard shortcut.","Write down a useful idea.","Explore a project you haven't looked at recently.","Think of one way to make a customer experience better.","Learn something new about a technology you use."];
  const day=Math.floor(Date.now()/86400000);
  show("Daily challenge","A new prompt each day.",`
  <div class="jgl-output">${prompts[day%prompts.length]}</div>
  <button class="jgl-action" id="jglChallengeDone">MARK COMPLETE</button>
  <p id="jglChallengeResult"></p>`);
  $("#jglChallengeDone").onclick=()=>{
    write("dailyChallenge",day);
    $("#jglChallengeResult").textContent="Challenge completed. Nice work.";
    notify("Daily challenge completed.");
  };
  if(read("dailyChallenge",null)===day)$("#jglChallengeResult").textContent="You've already completed today's challenge.";
}},
{n:34,t:"Local arcade leaderboard",c:"play",d:"View your saved personal bests from the existing arcade games.",a:()=>{
  show("Personal leaderboard","Scores are stored only in this browser.",`
  <div class="jgl-output" id="jglLeaderboard"></div>`);
  $("#jglLeaderboard").textContent=[
    "SNAKE: "+read("snakeBest",0),
    "REACTION: "+(read("reactionBest",null)===null?"—":read("reactionBest")+"ms"),
    "MEMORY: "+read("memoryBest",0),
    "TYPING: "+(read("typingBest",0)||"—")+" WPM"
  ].join("\n");
}},
{n:35,t:"Sound toggle",c:"play",d:"Enable or disable a subtle interface sound effect.",a:()=>{
  show("Sound settings","Sound is off by default. It only plays after you enable it.",`
  <button class="jgl-action" id="jglSoundToggle">ENABLE SOUND</button>
  <p id="jglSoundState">Sound is currently off.</p>`);
  let enabled=false;
  $("#jglSoundToggle").onclick=()=>{
    enabled=!enabled;
    $("#jglSoundToggle").textContent=enabled?"DISABLE SOUND":"ENABLE SOUND";
    $("#jglSoundState").textContent=enabled?"Sound is enabled.":"Sound is currently off.";
    if(enabled)beep();
  };
}},
{n:36,t:"Ambient mode",c:"design",d:"A subtle visual mode for browsing the portfolio.",a:()=>{
  document.body.classList.toggle("jgl-ambient");
  show("Ambient mode","Toggle the softer visual presentation.",`
  <p>Ambient mode is ${document.body.classList.contains("jgl-ambient")?"ON":"OFF"}.</p>
  <button class="jgl-action" id="jglAmbientToggle">TOGGLE AMBIENT MODE</button>`);
  $("#jglAmbientToggle").onclick=()=>{document.body.classList.toggle("jgl-ambient");notify("Ambient mode updated.");};
}},
{n:37,t:"Reading mode",c:"design",d:"Increase the readability of longer paragraphs.",a:()=>{
  document.body.classList.toggle("jgl-reading");
  show("Reading mode","Long-form text is now "+(document.body.classList.contains("jgl-reading")?"larger":"back to normal")+".",`
  <button class="jgl-action" id="jglReadingToggle">TOGGLE READING MODE</button>`);
  $("#jglReadingToggle").onclick=()=>document.body.classList.toggle("jgl-reading");
}},
{n:38,t:"Site diagnostics",c:"tools",d:"Check page structure and useful local performance indicators.",a:()=>{
  show("Site diagnostics","Basic checks carried out in your browser.",`
  <div class="jgl-output" id="jglDiagnostics"></div>`);
  const images=$$("img");
  const broken=images.filter(i=>i.complete&&i.naturalWidth===0).length;
  $("#jglDiagnostics").textContent=[
    "Main sections: "+$$("main section").length,
    "Navigation links: "+$$(".navlinks a").length,
    "Project cards: "+$$(".project-card").length,
    "Images found: "+images.length,
    "Images with load errors: "+broken,
    "JavaScript: running",
    "Viewport width: "+innerWidth+"px",
    "Document height: "+document.documentElement.scrollHeight+"px"
  ].join("\n");
}},
{n:39,t:"Developer console",c:"tools",d:"A safe portfolio command console with predefined commands.",a:()=>{
  show("Developer console","This is a simulated portfolio console. It does not run system commands.",`
  <input id="jglDevInput" placeholder="Try: help, about, projects, contact">
  <button class="jgl-action" id="jglDevRun">RUN COMMAND</button>
  <div class="jgl-output" id="jglDevOutput">JG CONSOLE READY.</div>`);
  $("#jglDevRun").onclick=()=>{
    const cmd=$("#jglDevInput").value.trim().toLowerCase();
    const output={
      help:"Available: help, about, projects, contact, skills, clear",
      about:"Jason Gillan — hospitality professional with a digital mindset.",
      projects:"PSN Unfriender Tool · Articulate Hub · Home Technology Lab · Portfolio.",
      contact:email,
      skills:"Hospitality · Operations · Digital support · Web development · IT.",
      clear:""
    };
    $("#jglDevOutput").textContent=output[cmd]??"Unknown command. Type help.";
  };
}},
{n:40,t:"Visitor share centre",c:"tools",d:"Share the portfolio or copy its direct address.",a:()=>{
  show("Share centre","Send the portfolio to someone who might find it useful.",`
  <div class="jgl-output">${website}</div>
  <button class="jgl-action" id="jglCopyWebsite">COPY WEBSITE LINK</button>
  <button class="jgl-action secondary" id="jglNativeShare">SHARE</button>`);
  $("#jglCopyWebsite").onclick=()=>copy(website);
  $("#jglNativeShare").onclick=async()=>{
    if(navigator.share){
      try{await navigator.share({title:"Jason Gillan — Portfolio",text:"People. Ideas. Systems.",url:website})}
      catch(e){}
    }else copy(website);
  };
}}
];

function read(key,fallback){
  try{const v=localStorage.getItem("jgl_"+key);return v===null?fallback:JSON.parse(v)}
  catch(e){return fallback}
}
function write(key,value){
  try{localStorage.setItem("jgl_"+key,JSON.stringify(value))}
  catch(e){notify("Local storage is unavailable.")}
}
async function copy(value){
  try{
    await navigator.clipboard.writeText(value);
    notify("Copied to clipboard.");
  }catch(e){
    const t=document.createElement("textarea");
    t.value=value;document.body.appendChild(t);t.select();
    try{document.execCommand("copy");notify("Copied to clipboard.");}
    catch(err){notify("Unable to copy automatically.");}
    t.remove();
  }
}
function download(name,content,type){
  const blob=new Blob([content],{type});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function beep(){
  try{
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.value=660;gain.gain.value=.035;
    osc.connect(gain);gain.connect(ctx.destination);
    osc.start();osc.stop(ctx.currentTime+.09);
  }catch(e){}
}

function show(title,description,html){
  detail.innerHTML=`<h3>${safe(title)}</h3><p>${safe(description)}</p>${html}`;
  detail.classList.add("open");
  detail.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function render(){
  const q=$("#jglSearch").value.trim().toLowerCase();
  const visible=features.filter(f=>(currentFilter==="all"||f.c===currentFilter)&&
    (f.t.toLowerCase().includes(q)||f.d.toLowerCase().includes(q)));
  grid.innerHTML="";
  visible.forEach(f=>{
    const b=document.createElement("button");
    b.className="jgl-card";
    b.innerHTML=`<small>${String(f.n).padStart(2,"0")} / ${safe(f.c.toUpperCase())}</small><strong>${safe(f.t)}</strong><p>${safe(f.d)}</p>`;
    b.addEventListener("click",()=>f.a());
    grid.appendChild(b);
  });
  $("#jglCount").textContent=visible.length+" / 40 FEATURES";
}
render();

$("#jglSearch").addEventListener("input",render);
$$("[data-jgl-filter]").forEach(b=>b.addEventListener("click",()=>{
  $$("[data-jgl-filter]").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
  currentFilter=b.dataset.jglFilter;
  render();
}));

// Delegated interactions inside the feature detail panel.
detail.addEventListener("click",e=>{
  const scroll=e.target.closest("[data-scroll]");
  if(scroll){
    const target=$(scroll.dataset.scroll);
    if(target){closeLab();target.scrollIntoView({behavior:"smooth"});}
  }
  const mode=e.target.closest("[data-mode]");
  if(mode){
    document.body.classList.remove("jgl-employer","jgl-hospitality","jgl-digital");
    if(mode.dataset.mode!=="normal")document.body.classList.add("jgl-"+mode.dataset.mode);
    notify(mode.dataset.mode==="normal"?"Full portfolio restored.":mode.dataset.mode+" view enabled.");
  }
  const accent=e.target.closest("[data-accent]");
  if(accent){
    document.documentElement.style.setProperty("--lime",accent.dataset.accent);
    notify("Accent preview changed.");
  }
  if(e.target.id==="jglAccentReset"){
    document.documentElement.style.setProperty("--lime","#d7ff64");
    notify("Original lime accent restored.");
  }
  const faq=e.target.closest("[data-faq]");
  if(faq)faq.parentElement.classList.toggle("open");
});

// Command palette.
const palette=$("#jglPalette"),paletteInput=$("#jglPaletteInput"),paletteResults=$("#jglPaletteResults");
function openPalette(){
  palette.classList.add("open");
  paletteInput.value="";
  renderPalette("");
  setTimeout(()=>paletteInput.focus(),30);
}
function closePalette(){palette.classList.remove("open")}
function renderPalette(q){
  const matches=features.filter(f=>f.t.toLowerCase().includes(q.toLowerCase())||f.d.toLowerCase().includes(q.toLowerCase())).slice(0,12);
  paletteResults.innerHTML="";
  matches.forEach(f=>{
    const b=document.createElement("button");
    b.className="jgl-palette-item";
    b.textContent=String(f.n).padStart(2,"0")+" — "+f.t;
    b.onclick=()=>{closePalette();openLab();f.a();};
    paletteResults.appendChild(b);
  });
  if(!matches.length)paletteResults.textContent="No matching commands.";
}
paletteInput.addEventListener("input",()=>renderPalette(paletteInput.value));
palette.addEventListener("click",e=>{if(e.target===palette)closePalette()});

document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
    e.preventDefault();openPalette();
  }
  if(e.key==="Escape"){
    if(palette.classList.contains("open"))closePalette();
    else if(lab.classList.contains("open"))closeLab();
  }
});

// Keep the command palette's launch function available to the feature tile.
window.jgOpenPalette=openPalette;

})();
