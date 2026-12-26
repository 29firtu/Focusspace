"use strict";
const $ = id => document.getElementById(id);
function loadData(){
 let saved;
 try { saved=JSON.parse(localStorage.getItem("focusspace-v1") || "null"); } catch { saved=null; }
 const bounded=(value,fallback,max)=>Number.isInteger(value)&&value>=1&&value<=max?value:fallback;
 const durations={
  focus:bounded(saved?.durations?.focus,25,180),
  short:bounded(saved?.durations?.short,5,60),
  long:bounded(saved?.durations?.long,15,90)
 };
 const tasks=Array.isArray(saved?.tasks)?saved.tasks.filter(t=>t&&typeof t.id==="string"&&typeof t.text==="string"&&t.text.trim()).map(t=>({
  id:t.id,text:t.text.slice(0,100),done:!!t.done,priority:["Normal","High","Low"].includes(t.priority)?t.priority:"Normal"
 })):[];
 const sessions=Array.isArray(saved?.sessions)?saved.sessions.filter(s=>s&&typeof s.date==="string"&&Number.isFinite(Date.parse(s.date))&&Number.isInteger(s.minutes)&&s.minutes>0&&s.minutes<=180):[];
 return {theme:saved?.theme==="dark"?"dark":"light",durations,goal:bounded(saved?.goal,4,50),tasks,sessions};
}
let data=loadData();
let tasksReady=false, taskBusy=false;
function save(){try{localStorage.setItem("focusspace-v1",JSON.stringify(data));}catch{notify("Local storage is unavailable.");}}
let mode="focus", remaining=data.durations.focus*60, remainingMs=remaining*1000, running=false, deadline=0, toastTimer;
function notify(message){$("toast").textContent=message;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2800);}
function dateKey(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");}
function dayOffset(n){const d=new Date();d.setDate(d.getDate()+n);return d;}
function drawTimer(){
 const minutes=Math.floor(remaining/60), seconds=remaining%60;
 $("time").textContent=String(minutes).padStart(2,"0")+":"+String(seconds).padStart(2,"0");
 $("progress").style.strokeDashoffset=615.75*(1-remaining/(data.durations[mode]*60));
 $("timer-label").textContent=running?(mode==="focus"?"In focus":"On break"):remaining===0?(mode==="focus"?"Session complete":"Break complete"):(remaining===data.durations[mode]*60?(mode==="focus"?"Ready to focus":"Ready for a break"):"Paused");
 $("start").textContent=running?"Ⅱ  Pause":remaining===0?"▶  Start again":remaining===data.durations[mode]*60?(mode==="focus"?"▶  Start focus":"▶  Start break"):"▶  Resume";
 document.title=running?$("time").textContent+" · FocusSpace":"FocusSpace — Study Dashboard";
 document.querySelectorAll("[data-mode]").forEach(b=>{b.classList.toggle("selected",b.dataset.mode===mode);b.setAttribute("aria-pressed",String(b.dataset.mode===mode));});
}
function setMode(next){mode=next;running=false;remaining=data.durations[mode]*60;remainingMs=remaining*1000;drawTimer();}
function tick(){
 if(!running)return;
 remainingMs=Math.max(0,deadline-Date.now());
 remaining=Math.ceil(remainingMs/1000);
 if(remaining===0){
  running=false;
  if(mode==="focus"){data.sessions.unshift({date:new Date(deadline).toISOString(),minutes:data.durations.focus});save();render();notify("Focus session complete! Time for a break.");}
  else notify("Break complete. Ready to focus?");
  drawTimer();return;
 }
 drawTimer();
}
function toggleTimer(){
 if(running){tick();running=false;}
 else{if(!remainingMs){remaining=data.durations[mode]*60;remainingMs=remaining*1000;}deadline=Date.now()+remainingMs;running=true;}
 drawTimer();
}
$("start").onclick=toggleTimer;
$("reset").onclick=()=>setMode(mode);
$("modes").addEventListener("click",e=>{const b=e.target.closest("[data-mode]");if(b)setMode(b.dataset.mode);});
setInterval(tick,250);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)tick();});
function applyTheme(){document.body.classList.toggle("dark",data.theme==="dark");$("theme").textContent=data.theme==="dark"?"☀":"◐";$("theme").setAttribute("aria-label",data.theme==="dark"?"Switch to light theme":"Switch to dark theme");}
$("theme").onclick=()=>{data.theme=data.theme==="dark"?"light":"dark";applyTheme();save();};
const pageInfo={dashboard:["Dashboard","Your focus space, all in one place."],tasks:["Tasks","Plan your study work and track what’s done."],analytics:["Analytics","Explore your study patterns over time."],settings:["Settings","Make your workspace work for you."]};
function navigate(page){
 document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==page));
 document.querySelectorAll(".nav").forEach(b=>{b.classList.toggle("active",b.dataset.page===page);if(b.dataset.page===page)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
 $("title").textContent=pageInfo[page][0];$("subtitle").textContent=pageInfo[page][1];render();
}
$("nav").onclick=e=>{const b=e.target.closest("[data-page]");if(b)navigate(b.dataset.page);};
function element(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function sessionDays(){return new Set(data.sessions.map(s=>dateKey(new Date(s.date))));}
function currentStreak(){const days=sessionDays();let n=0,offset=days.has(dateKey(dayOffset(0)))?0:-1;while(days.has(dateKey(dayOffset(offset)))){n++;offset--;}return n;}
function renderGoal(){
 const count=data.sessions.filter(s=>dateKey(new Date(s.date))===dateKey(new Date())).length;
 const pct=Math.round(count/data.goal*100);
 $("percent").textContent=pct+"%";$("goal-ring").style.background="conic-gradient(var(--accent) "+Math.min(pct,100)+"%, var(--border) 0)";
 $("goal-count").textContent=count+" / "+data.goal+" sessions";$("streak").textContent=currentStreak()+" "+(currentStreak()===1?"day":"days");
}
function renderChart(id){
 const root=$(id);root.replaceChildren();
 const days=Array.from({length:7},(_,i)=>{const d=dayOffset(i-6);return {date:d,count:data.sessions.filter(s=>dateKey(new Date(s.date))===dateKey(d)).length};});
 const max=Math.max(4,...days.map(d=>d.count));
 days.forEach(({date,count},i)=>{
  const col=element("div","bar-col"),wrap=element("div","bar-wrap"),bar=element("div","bar"+(i===6?" today":""));
  bar.style.height=(count/max*100)+"%";bar.title=count+(count===1?" session on ":" sessions on ")+date.toLocaleDateString();wrap.append(bar);
  col.append(element("small","",String(count)),wrap,element("small","",date.toLocaleDateString(undefined,{weekday:"short"})));root.append(col);
 });
}
async function taskRequest(path, method="GET", body){
 const response=await fetch("/api/tasks"+path,{
  method,headers:{"Content-Type":"application/json"},
  ...(body ? {body:JSON.stringify(body)} : {})
 });
 const result=await response.json();
 if(!response.ok) throw new Error(result.error || "Task request failed.");
 return result;
}
async function loadTasks(){
 tasksReady=false;taskBusy=true;renderTasks();
 try{
  let tasks=await taskRequest("");
  // Copy older browser tasks once, retaining their IDs to avoid duplicates on retry.
  let migrated=false;
  try{migrated=localStorage.getItem("focusspace-tasks-migrated-v1")==="yes";}catch{}
  if(!migrated){
   const existing=new Set(tasks.map(t=>t.id));
   for(const task of data.tasks){
    if(!existing.has(task.id)){
     const saved=await taskRequest("","POST",task);
     tasks.push(saved);existing.add(task.id);
    }
   }
   try{localStorage.setItem("focusspace-tasks-migrated-v1","yes");}catch{}
  }
  data.tasks=tasks;tasksReady=true;save();
  $("task-status").classList.add("hidden");
 }catch(error){
  $("task-message").textContent="Could not load tasks. Start MySQL and check database setup.";
  $("task-status").classList.remove("hidden");
 }finally{taskBusy=false;renderTasks();}
}
async function changeTasks(action){
 if(!tasksReady||taskBusy){notify("Tasks are not ready yet.");return false;}
 taskBusy=true;renderTasks();
 try{await action();save();return true;}
 catch(error){notify(error.message || "Could not save task.");return false;}
 finally{taskBusy=false;renderTasks();}
}
async function addTask(text){
 text=text.trim();
 if(!text){notify("Enter a task name.");return false;}
 const id=globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
 const ok=await changeTasks(async()=>{
  const task=await taskRequest("","POST",{id,text,done:false,priority:"Normal"});
  data.tasks.unshift(task);
 });
 if(ok)notify("Task added.");
 return ok;
}
function renderTaskCounts(){
 const completed=data.tasks.filter(t=>t.done).length;
 $("total-tasks").textContent=tasksReady?data.tasks.length:"—";
 $("completed-tasks").textContent=tasksReady?completed:"—";
 $("pending-tasks").textContent=tasksReady?data.tasks.length-completed:"—";
}
function renderTasks(){
 renderTaskCounts();
 ["task-list","full-task-list"].forEach(id=>{
  const root=$(id);root.replaceChildren();
  if(!data.tasks.length){root.append(element("p","empty","No tasks yet. Add one to plan your study time."));return;}
  data.tasks.forEach(task=>{
   const row=element("div","task-row"),check=element("input");check.type="checkbox";check.checked=task.done;check.setAttribute("aria-label","Complete "+task.text);
   check.disabled=taskBusy||!tasksReady;
   check.onchange=()=>{const done=check.checked;return changeTasks(async()=>{
    await taskRequest("/"+encodeURIComponent(task.id),"PATCH",{done,priority:task.priority});
    task.done=done;
   });};
   row.append(check,element("span",task.done?"done":"",task.text));
   if(id==="full-task-list"){const priority=element("select","priority");["Normal","High","Low"].forEach(v=>{const o=element("option","",v);o.value=v;priority.append(o);});priority.value=task.priority||"Normal";priority.disabled=taskBusy||!tasksReady;priority.setAttribute("aria-label","Priority for "+task.text);priority.onchange=()=>{const value=priority.value;return changeTasks(async()=>{
    await taskRequest("/"+encodeURIComponent(task.id),"PATCH",{done:task.done,priority:value});task.priority=value;
   });};row.append(priority);}
   const del=element("button","delete","×");del.disabled=taskBusy||!tasksReady;del.setAttribute("aria-label","Delete "+task.text);del.onclick=()=>changeTasks(async()=>{
    await taskRequest("/"+encodeURIComponent(task.id),"DELETE");data.tasks=data.tasks.filter(t=>t.id!==task.id);
   });row.append(del);root.append(row);
  });
 });
}
$("add-task").onclick=()=>{$("task-form").classList.toggle("hidden");if(!$("task-form").classList.contains("hidden"))$("task-input").focus();};
[["task-form","task-input"],["full-task-form","full-task-input"]].forEach(([form,input])=>{$(form).onsubmit=async e=>{e.preventDefault();if(!await addTask($(input).value)){$(input).focus();return;}$(input).value="";if(form==="task-form")$(form).classList.add("hidden");};});
$("retry-tasks").onclick=()=>{if(!taskBusy)loadTasks();};
function renderHistory(){
 ["history-list","all-history"].forEach(id=>{const root=$(id);root.replaceChildren();const sessions=id==="history-list"?data.sessions.slice(0,5):data.sessions;
 if(!sessions.length){root.append(element("p","empty","Completed focus sessions will appear here."));return;}
 sessions.forEach(s=>{const row=element("div","history-row");row.append(element("b","","Focus session"),element("small","",s.minutes+" min · "+new Date(s.date).toLocaleString()));root.append(row);});
 });
}
function exportCSV(){
 const rows=["Date,Minutes",...data.sessions.map(s=>s.date+","+s.minutes)];
 const url=URL.createObjectURL(new Blob([rows.join("\n")],{type:"text/csv"}));const a=element("a");a.href=url;a.download="focusspace-sessions.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$("export").onclick=exportCSV;$("export-all").onclick=exportCSV;
function fillSettings(){["focus","short","long"].forEach(m=>$(m+"-min").value=data.durations[m]);$("goal-min").value=data.goal;}
$("settings-form").onsubmit=e=>{e.preventDefault();["focus","short","long"].forEach(m=>data.durations[m]=Number($(m+"-min").value));data.goal=Number($("goal-min").value);save();setMode(mode);render();notify("Settings saved. Timer reset.");};
$("edit-goal").onclick=()=>{$("goal-input").value=data.goal;$("goal-dialog").showModal();};
$("cancel-goal").onclick=()=>$("goal-dialog").close();
$("goal-form").onsubmit=e=>{e.preventDefault();data.goal=Number($("goal-input").value);save();$("goal-dialog").close();renderGoal();fillSettings();notify("Goal updated.");};
function render(){
 renderBadges();renderGoal();renderChart("chart");renderChart("weekly-chart");renderTasks();renderHistory();
 const week=data.sessions.filter(s=>dateKey(new Date(s.date))>=dateKey(dayOffset(-6)));
 const minutes=week.reduce((a,s)=>a+s.minutes,0);
 $("weekly-stats").replaceChildren(element("span","",week.length+(week.length===1?" session":" sessions")),element("span","",minutes+(minutes===1?" focus minute":" focus minutes")),element("span","",currentStreak()+" day streak"));
}
document.addEventListener("keydown",e=>{if(e.code==="Space"&&!e.repeat&&!e.target.closest("input,button,select,textarea,dialog")&&!$("dashboard").classList.contains("hidden")){e.preventDefault();toggleTimer();}});
applyTheme();fillSettings();drawTimer();render();

let audioContext, rainSource, rainGain;
function stopRain(){
 if(rainSource){rainSource.stop();rainSource.disconnect();rainGain.disconnect();rainSource=null;}
 $("sound").textContent="♧ Rain off";$("sound").setAttribute("aria-pressed","false");
}
$("sound").setAttribute("aria-pressed","false");
$("sound").onclick=async()=>{
 if(rainSource){stopRain();return;}
 try{
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)throw new Error("Audio unavailable");
  if(!audioContext)audioContext=new AudioCtx();
  await audioContext.resume();
  const size=audioContext.sampleRate*3,buffer=audioContext.createBuffer(1,size,audioContext.sampleRate),samples=buffer.getChannelData(0);
  let last=0;for(let i=0;i<size;i++){last=(last+0.02*(Math.random()*2-1))/1.02;samples[i]=last*3;}
  rainSource=audioContext.createBufferSource();rainSource.buffer=buffer;rainSource.loop=true;
  rainGain=audioContext.createGain();rainGain.gain.value=0.28;
  rainSource.connect(rainGain);rainGain.connect(audioContext.destination);rainSource.start();
  $("sound").textContent="♧ Rain on";$("sound").setAttribute("aria-pressed","true");
 }catch{notify("Ambient audio is unavailable in this browser.");}
};
$("focus-view").onclick=()=>{
 const enabled=document.body.classList.toggle("focus-view");
 $("focus-view").textContent=enabled?"⛶ Exit focus view":"⛶ Focus view";
 $("focus-view").setAttribute("aria-pressed",String(enabled));
};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("focus-view"))$("focus-view").click();});
function renderBadges(){
 const root=$("badges");root.replaceChildren();
 [["First focus",data.sessions.length>=1],["Five sessions",data.sessions.length>=5],["Ten sessions",data.sessions.length>=10],["Three-day streak",currentStreak()>=3]].forEach(([name,earned])=>{
  root.append(element("span","badge"+(earned?" earned":""),(earned?"✦ ":"○ ")+name));
 });
}
renderBadges();
loadTasks();


