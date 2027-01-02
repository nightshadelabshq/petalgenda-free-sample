// Event runner: setup, prompts, host cues, timer, scores, finish. Runs in the browser; sends nothing.
// Address: run.html?activity=<id> | ?event=<id> | ?parts=<id,id>&people=<n>
(function(){
'use strict';
const {PG,esc,find,param,activity,supplyText}=P;
const stage=document.getElementById('stage'),hero=document.querySelector('.page-hero');

function load(){
 const ev=param('event')&&find(PG.events,param('event'));
 if(ev)return {id:'event:'+ev.id,type:ev.type,title:ev.title,summary:ev.summary,setup:ev.setup,supplies:ev.supplies,welcome:ev.welcome,goodbye:ev.goodbye,parts:ev.parts.map(activity).filter(Boolean)};
 const ids=(param('parts')||param('activity')||'').split(',').slice(0,8);
 const parts=ids.map(activity).filter(Boolean);
 if(!parts.length)return null;
 const one=parts.length===1&&!param('parts');
 const kit=param('kit')&&find(PG.itemKits,param('kit'));
 if(kit)return {id:'kit:'+kit.id,kit,title:kit.title,summary:parts.map(a=>a.title).join(', then '),setup:parts.map(a=>a.setup),supplies:[...new Set(parts.flatMap(a=>a.supplies))],welcome:'',goodbye:'',parts};
 return {id:'parts:'+parts.map(a=>a.id).join(','),title:one?parts[0].title:'Your quick event',summary:one?parts[0].summary:parts.map(a=>a.title).join(', then '),
  setup:parts.map(a=>a.setup),supplies:[...new Set(parts.flatMap(a=>a.supplies))],welcome:'',goodbye:'',parts};
}
const event=load();
if(!event){
 hero.querySelector('h1').textContent='Nothing to run yet';
 stage.innerHTML='<p>Choose what to run first.</p><p class="actions"><a class="button" href="activities.html">Pick an activity</a><a class="ghost" href="box.html">Pick a complete event</a></p>';
 return;
}
document.title='Run: '+event.title+' | Petalgenda';
// The label and the highlighted menu item follow what is being run.
const [label,page]={box:['Host-in-a-box','box.html'],party:['Party kit','party.html'],team:['Team event','team.html']}[event.type]||(event.kit?['Item kit','kits.html']:param('parts')?['Emergency Button','quick.html']:['Activity','activities.html']);
hero.querySelector('.eyebrow').textContent=label;
const current=document.querySelector('.pg-menu [aria-current]'),link=document.querySelector(`.pg-menu a[href="${page}"]`);
if(current&&link){current.removeAttribute('aria-current');link.setAttribute('aria-current','page');}
hero.querySelector('h1').textContent=event.title;hero.querySelector('h1+p').textContent=event.summary;

const screens=[{type:'setup'},{type:'welcome'}];
event.parts.forEach((a,i)=>{screens.push({type:'intro',a,i});a.steps.forEach((s,j)=>screens.push({type:'step',a,i,s,j}));});
screens.push({type:'finish'});
if(event.kit)hero.querySelector('h1+p').insertAdjacentHTML('afterend',`<p class="no-print"><a class="back" href="kit.html?id=${esc(event.kit.id)}">Back to the kit</a></p>`);

const scored=event.parts.some(a=>a.scored);
const total=event.parts.reduce((n,a)=>n+a.minutes,0);
// Cues often hold the answer; keep it folded away in case the group can see the screen.
// Group size from the address, with how to split it if a part takes fewer.
const people=Math.floor(Number(param('people')))||0;
const most=Math.min(...event.parts.map(a=>a.max)),least=Math.max(...event.parts.map(a=>a.min));
function groupHint(){
 if(people<1)return '';
 const groups=Math.ceil(people/most);
 const hint=people>most?`Split into ${groups} groups of no more than ${Math.ceil(people/groups)}; each group takes up to ${most}.${groups>8?' Each group needs its own leader and a screen or printed sheet.':''}`
  :people<least?`This is written for at least ${least}, so gather a few more if you can.`:people>10&&event.parts.some(a=>a.scored)?'Make teams of about 4 to 6 people; use “Add a team” on the score panel.':'Keep everyone together as one group.';
 return `<p class="group"><strong>Group:</strong> ${people} ${people===1?'person':'people'}. ${hint}</p>`;
}
// With no head count given, say what size of group this is written for.
function sizeNote(){
 if(!Number.isFinite(most))return '';
 return `<p class="group"><strong>Group size:</strong> ${least<=most?`written for ${least} to ${most} people. With more, split into groups of up to ${most}.`:`split into groups of up to ${most} people.`}</p>`;
}
// What a change of plan needs to know: the age and place from the address, else what every part agrees on.
function changeLink(){
 // Screen editions are one file with no other pages beside it.
 if(!P.hostLink)return '';
 const ev=param('event')&&find(PG.events,param('event'));
 const shared=key=>[...(ev?[ev]:[]),...event.parts].reduce((all,x)=>all.filter(v=>x[key].includes(v)),PG[key].map(v=>v.id));
 const asked=key=>PG[key].some(v=>v.id===param(key.slice(0,-1)))?param(key.slice(0,-1)):'';
 const ages=shared('ages'),places=shared('places');
 // Where only children's ages fit, take the youngest, so the next plan is not picked for adults.
 const age=asked('ages')||(ages.length===1||(ages.length&&!ages.includes('adults'))?ages[0]:'');
 let place=asked('places')||(places.length===1?places[0]:'');
 if(!P.together({age,place}))place='';
 const q=`from=run${people>0?'&people='+people:''}${P.carry({age,place})}`;
 return `<span class="change no-print"><a data-change href="${esc('quick.html?'+q)}">Change of plan?</a> <span>Back returns here.</span></span>`;
}
// Everything on paper for the host: every part, with the lines that are folded away on screen.
function sheet(){
 const line=(label,text)=>text?`<p><strong>${label}:</strong> ${esc(text)}</p>`:'';
 const need=list=>list.length?supplyText(list):P.hostLink?'No supplies needed':'';
 return `<h1>Host sheet: ${esc(event.title)}</h1><p><strong>For the host only. This sheet may show answers: keep it out of the group's sight.</strong></p><p>About ${total} minutes of activity.</p>${line('Supplies',need(event.supplies))}${line('Setup',checklist.join(' '))}${line('Welcome, say',event.welcome)}${event.parts.map((a,i)=>`<section><h2>${event.parts.length>1?`Part ${i+1}: `:''}${esc(a.title)} (${a.minutes} minutes)</h2>${line('Supplies',need(a.supplies))}${line('Setup',a.setup)}${line('Safety',a.safety)}${line('Say',a.say)}${line('Scoring',a.scored?a.scoring:'')}${line('If people need it easier',a.adapt)}<ol>${a.steps.map(s=>`<li><strong>${esc(s.title)} (${s.minutes} min)</strong>${line('Prompt',s.prompt)}${line('Host cue',s.cue)}</li>`).join('')}</ol></section>`).join('')}${line('Finish, say',event.goodbye)}`;
}
function dropSheet(){document.body.classList.remove('printing-sheet');document.getElementById('sheet')?.remove();}
function printSheet(){
 dropSheet();
 stage.insertAdjacentHTML('afterend',`<div id="sheet" class="print-sheet">${sheet()}</div>`);
 document.body.classList.add('printing-sheet');
 window.print();
}
addEventListener('afterprint',dropSheet);
// A long prompt must not push the timer under the Back and Next bar: shrink it, then move the timer up.
function fit(){
 const p=stage.querySelector('h2.prompt'),timer=stage.querySelector('.timer'),bar=stage.querySelector('.run-nav');
 if(!timer||!p||!bar)return;
 p.classList.remove('fitted');p.style.removeProperty('font-size');
 const cue=stage.querySelector('.cue');cue.after(timer);
 const hidden=()=>timer.getBoundingClientRect().bottom-stage.getBoundingClientRect().top>innerHeight-bar.offsetHeight-4;
 if(!hidden())return;
 p.classList.add('fitted');
 const least=innerWidth>760&&innerHeight>500?30:22;
 for(let size=Math.floor(parseFloat(getComputedStyle(p).fontSize));hidden()&&size>least;){size=Math.max(least,size-2);p.style.setProperty('font-size',size+'px','important');}
 if(hidden())cue.before(timer);
}
addEventListener('resize',fit);
document.fonts?.ready.then(fit);
const cueHtml=c=>{const m=/\b(Answers?\b[^.:]{0,20}:|(?:Read|Hold) the answers:|Play in order:|Reveal in order:|Secret rule\b)/.exec(c);return m?`${esc(c.slice(0,m.index))}<details class="answer"><summary>Show answer</summary>${esc(c.slice(m.index))}</details>`:esc(c);};
let run=0,lost=false,restarting=false,at=0,depth=0,from=null,teams=[{name:'Team 1',score:0},{name:'Team 2',score:0}],MAX_TEAMS=8,asked=false,left=0,ends=0,ticking=null,drawn=null;
// Kept in memory only, so going back does not reset a step's timer or the setup ticks.
let held=null,leaving=false;
const clocks=new Map(),ticked=new Set(),granted=new Set();
// Some games start every team with points; give them once, when that part begins.
const bonus=()=>[...granted].reduce((n,i)=>n+event.parts[i].startScore,0);
function grant(x){if(x.a.startScore&&!granted.has(x.i)){granted.add(x.i);teams.forEach(t=>t.score+=x.a.startScore);}}

// A short chime and buzz so a timer is noticed from across the room. Made on the device; nothing is loaded.
let audio=null,muted=false,lock=null;
function armSound(){try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();}catch(e){audio=null}}
function chime(){
 if(muted)return;
 try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}
 if(!audio)return;
 [660,880,660].forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.35;o.frequency.value=f;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.25,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.33);});
}
// Keeps a phone or tablet from sleeping in the middle of an event, where the browser allows it.
async function stayAwake(){try{if(navigator.wakeLock&&(!lock||lock.released))lock=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&at>0&&at<screens.length-1)stayAwake();});
function stopClock(){if(ticking){left=Math.max(0,Math.round((ends-Date.now())/1000));clearInterval(ticking);ticking=null;}}
function startClock(){if(ticking||left<=0)return;ends=Date.now()+left*1000;ticking=setInterval(tick,250);}
function tick(){
 const s=Math.max(0,Math.round((ends-Date.now())/1000));
 showTime(s);
 if(s===0){
  const had=document.activeElement&&document.activeElement.id==='toggle';
  stopClock();clockButton();chime();say('Time is up. Finish the sentence, then press Next.');
  if(had)stage.querySelector('[data-act="more"]').focus();
 }
}
const fmt=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
function showTime(s){const el=document.getElementById('clock');if(el)el.textContent=fmt(s);}
function clockButton(){const b=document.getElementById('toggle');if(b)b.textContent=ticking?'Pause timer':(left?'Start timer':'Time is up');if(b)b.disabled=!left;}
function say(t){const el=document.getElementById('announce');if(el)el.textContent=t;}

function scoreboard(){
 if(!scored)return '';
 return `<section class="box scores" aria-labelledby="scoreTitle"><h2 id="scoreTitle">Scores</h2>${teams.map((t,i)=>`<div class="team" data-team="${i}"><input aria-label="Name of team ${i+1}" value="${esc(t.name)}" data-name="${i}" maxlength="24" autocomplete="off"><output aria-label="Points for team ${i+1}">${t.score}</output><button type="button" data-add="${i}" aria-label="Add a point to team ${i+1}">+1</button><button type="button" data-sub="${i}" aria-label="Take a point from team ${i+1}">−1</button><button type="button" data-add="${i}" data-by="5" aria-label="Add five points to team ${i+1}">+5</button><button type="button" data-sub="${i}" data-by="5" aria-label="Take five points from team ${i+1}">−5</button></div>`).join('')}<div class="actions">${teams.length<MAX_TEAMS?'<button type="button" data-act="addteam">Add a team</button>':''}${teams.length>2?'<button type="button" data-act="removeteam">Remove last team</button>':''}</div>${asked?`<p role="alert">${esc(teamNames()[teams.length-1])} has points. Press “Remove last team” again to remove it.</p>`:''}</section>`;
}
// Everything the host needs to prepare, folded so a watching group does not see it.
function tips(){return `<details class="tips"><summary>Host tips for every step (may give away answers: read these out of the group's sight)</summary>${event.parts.map(a=>`<h3>${esc(a.title)}</h3><ol>${a.steps.map(s=>`<li><strong>${esc(s.title)}:</strong> ${esc(s.cue)}</li>`).join('')}</ol>`).join('')}</details>`;}
// Blank names fall back to the number; repeated names are told apart.
function teamNames(){const n=teams.map((t,i)=>t.name.trim()||`Team ${i+1}`);return n.map((v,i)=>n.filter(x=>x===v).length>1?`${v} (team ${i+1})`:v);}
const nav=(back,next)=>`<div class="actions run-nav">${back?'<button type="button" data-act="back">Back</button>':''}<button type="button" class="button" data-act="next">${next}</button></div>`;

// Each setup sentence is shown once, however many parts repeat it.
function once(seen,text){
 return (String(text).match(/[^.!?]+[.!?]*/g)||[]).map(s=>s.trim()).filter(s=>{
  const k=s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(!k||k==='nothing to prepare'||k==='no supplies'||seen.has(k))return false;
  seen.add(k);return true;
 }).join(' ');
}
const seenSetup=new Set(),checklist=event.setup.map(s=>once(seenSetup,s)).filter(Boolean);
// A complete event has its own checklist; extra notes from its parts stay folded.
function prep(){
 const seen=new Set(seenSetup),extra=event.parts.map(a=>[a.title,once(seen,a.setup||'')]).filter(x=>x[1]);
 return extra.length?`<details><summary>Extra setup notes for each part</summary><ul>${extra.map(([t,s])=>`<li><strong>${esc(t)}:</strong> ${esc(s)}</li>`).join('')}</ul></details>`:'';
}
// On the website the finish leads back to where this came from, and on to a host. Screen editions have neither.
function onward(){
 const more=stage.querySelector('a[href="activities.html"]');
 if(!more||!P.hostLink)return;
 const next={'box.html':'Pick another box','team.html':'Pick another team event','party.html':'Pick another party kit','quick.html':'Plan something else'}[page];
 if(next){more.href=page;more.textContent=next;}
 const ev=param('event')&&find(PG.events,param('event'));
 const href=ev?`${P.hostLink(ev)}&for=${encodeURIComponent(ev.id)}`:!param('parts')&&`hosts.html?activity=${encodeURIComponent(event.parts[0].id)}`;
 if(href)more.insertAdjacentHTML('beforebegin',`<a class="ghost" href="${esc(href)}">Get a host next time</a>`);
}
function draw(focus){
 stopClock();asked=false;held=null;dropSheet();
 if(screens[at].type==='intro')grant(screens[at]);
 if(drawn!==null&&screens[drawn].type==='step')clocks.set(drawn,left);
 drawn=at;
 // Once under way, the heading shrinks so the prompt is in view on a phone.
 document.body.classList.toggle('running',at>0);
 if(at>0&&at<screens.length-1)stayAwake();
 else if(lock){const held=lock;lock=null;held.release().catch(()=>{});}
 const x=screens[at];let h='';
 if(x.type==='setup'){
  h=`<h2 tabindex="-1">Get ready</h2><p>About ${total} minutes of activity, plus a few minutes to settle and finish. Tick each line when it is done. You do not need to have hosted before.</p><p><strong>Supplies:</strong> ${esc(supplyText(event.supplies))}</p>${groupHint()||sizeNote()}<form class="form" onsubmit="return false"><fieldset><legend>Setup</legend>${['Find a space where everyone can hear you and sit or stand comfortably.',...checklist,'Turn this screen so you can read it. If the group can see it, the large text is for them.'].map((t,i)=>`<label class="check"><input type="checkbox" data-tick="${i}"${ticked.has(i)?' checked':''}> <span>${esc(t)}</span></label>`).join('')}</fieldset></form>${prep()}${tips()}<div class="actions"><button type="button" data-act="sheet">Print host sheet</button><span>Every part on paper. It may show answers.</span></div><details class="safety"><summary>Safety notes</summary><ul>${event.parts.map(a=>`<li>${esc(a.safety)}</li>`).join('')}</ul></details>${nav(false,'We are ready')}`;
 }else if(x.type==='welcome'){
  h=`<p class="eyebrow">Say this</p><h2 tabindex="-1" class="prompt">${esc(event.welcome||`Welcome, everyone. For the next ${total} minutes we are doing something together. Joining in can mean speaking, pointing, listening or passing.`)}</h2><p class="cue"><strong>Host cue:</strong> Smile, go slowly, and wait until people are looking before you press Next.</p>${nav(true,'Next')}`;
 }else if(x.type==='intro'){
  h=`<p class="eyebrow">${event.parts.length>1?`Part ${x.i+1} of ${event.parts.length} · `:''}${esc(x.a.title)} · ${x.a.minutes} minutes</p><h2 tabindex="-1" class="prompt">${esc(x.a.say)}</h2><p class="cue"><strong>Host cue:</strong> Read the line above aloud. ${x.a.scored?'Split into teams now. '+esc(x.a.scoring)+' ':''}If people need it easier: ${esc(x.a.adapt)}</p>${x.a.scored?scoreboard():''}${nav(true,'Start')}`;
 }else if(x.type==='step'){
  left=clocks.has(at)?clocks.get(at):x.s.minutes*60;
  h=`<p class="eyebrow">${esc(x.a.title)} · Step ${x.j+1} of ${x.a.steps.length}: ${esc(x.s.title)}</p><h2 tabindex="-1" class="prompt">${esc(x.s.prompt)}</h2><div class="cue"><strong>Host cue:</strong> ${cueHtml(x.s.cue)}</div><div class="timer"><span id="clock" role="timer">${fmt(left)}</span><button type="button" id="toggle" data-act="toggle"${left?'':' disabled'}>${left?'Start timer':'Time is up'}</button><button type="button" data-act="more">Add 1 minute</button><label class="check"><input type="checkbox" data-sound${muted?'':' checked'}> <span>Chime when time is up</span></label></div><p id="announce" role="status"></p>${x.a.scored?scoreboard():''}${nav(true,'Next')}${x.i<event.parts.length-1?'<p><button type="button" data-act="skip">Short of time? Skip to the next part</button></p>':''}`;
 }else{
  const names=teamNames(),top=Math.max(...teams.map(t=>t.score)),win=names.filter((n,i)=>teams[i].score===top);
  const result=scored&&lost&&top===bonus()?'The scores were not kept after this screen was reopened.':!scored||top===0?'Everyone who joined in did this together.':win.length>1?`A tie: ${win.join(' and ')} with ${top} point${top===1?'':'s'} each.`:`${win[0]} finishes ahead with ${top} point${top===1?'':'s'}.`;
  h=`<p class="eyebrow">Finish</p><h2 tabindex="-1" class="prompt">${esc(event.goodbye||'That is our finish. Thank you for joining in. Tell the person next to you one moment you liked.')}</h2><p id="result"><strong>${esc(result)}</strong></p>${scored&&lost&&top!==bonus()?'<p class="quiet">Points from before this screen was reopened are not included.</p>':''}${scored&&top>0&&!(lost&&top===bonus())?`<ul>${teams.map((t,i)=>`<li>${esc(names[i])}: ${t.score}</li>`).join('')}</ul>`:''}<p class="cue"><strong>Host cue:</strong> Thank people, put chairs and supplies back, and check nothing was left on the floor.</p><div class="actions"><button type="button" data-act="back">Back</button><button type="button" data-act="restart">Run it again</button><a class="button" href="activities.html">Pick another activity</a></div>`;
 }
 stage.innerHTML=`<p class="progress"${at?'':' hidden'}><progress max="${screens.length-1}" value="${at}" aria-label="Progress through the event"></progress>${at>0&&at<screens.length-1?changeLink():''}</p>${h}`;
 if(x.type==='finish')onward();
 fit();
 if(focus){const t=stage.querySelector('h2');t.focus({preventScroll:true});stage.scrollIntoView();}
}
// Going to change the plan keeps the place, scores and this step's time, so it needs no warning.
stage.addEventListener('click',e=>{
 if(!e.target.closest('a[data-change]')||e.button||e.ctrlKey||e.metaKey||e.shiftKey)return;
 stopClock();clockButton();leaving=true;
 if(screens[at].type==='step')held={at,left};
});
addEventListener('pageshow',()=>{leaving=false;});
stage.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const act=b.dataset.act;
 // The second tap of a double tap would skip a prompt or bounce back.
 // A double tap must not confirm the removal of a team either.
 if(e.detail>1&&(act==='next'||act==='back'||act==='restart'||act==='removeteam'))return;
 if(b.dataset.add!==undefined||b.dataset.sub!==undefined){
  const i=+(b.dataset.add??b.dataset.sub);teams[i].score=Math.max(0,teams[i].score+(b.dataset.add!==undefined?1:-1)*(+b.dataset.by||1));
  stage.querySelector(`[data-team="${i}"] output`).textContent=teams[i].score;return;
 }
 if(act==='sheet'){printSheet();}
 else if(act==='next'){const was=at;at=Math.min(screens.length-1,at+1);remember(was);draw(true);}
 else if(act==='skip'){const n=screens.findIndex((s,i)=>i>at&&(s.type==='intro'||s.type==='finish'));if(e.detail<2&&n>0){const was=at;at=n;remember(was);draw(true);}}
 // Back returns to the screen shown before this one, which after a skip is not the neighbouring one.
 else if(act==='back'){at=from??Math.max(0,at-1);draw(true);if(depth>0)history.back();else keep();}
 // Rewind to the first screen's history entry, so one Back then leaves the runner.
 else if(act==='restart'){if(restarting)return;if(depth>0){restarting=true;history.go(-depth);}else restart();}
 else if(act==='toggle'){armSound();ticking?stopClock():startClock();clockButton();}
 else if(act==='more'){const run=!!ticking;stopClock();left+=60;showTime(left);say('');if(run)startClock();clockButton();}
 else if(act==='addteam'||act==='removeteam'){
  if(act==='removeteam'&&!asked&&teams[teams.length-1].score!==bonus()){asked=true;}
  else{asked=false;act==='addteam'?teams.push({name:`Team ${teams.length+1}`,score:bonus()}):teams.pop();}
  stage.querySelector('.scores').outerHTML=scoreboard();
  // The pressed button was just redrawn; keep keyboard users where they were.
  (stage.querySelector(`[data-act="${act}"]`)||stage.querySelector('[data-act="addteam"],[data-act="removeteam"]')).focus();
 }
});
stage.addEventListener('change',e=>{if(e.target.dataset.sound!==undefined){muted=!e.target.checked;return;}const i=e.target.dataset.tick;if(i!==undefined)e.target.checked?ticked.add(+i):ticked.delete(+i);});
// The browser's Back and Forward move between screens of the event instead of leaving it.
const snapshot=()=>({at,depth,from,run,teams,ticked:[...ticked],granted:[...granted],held});
const keep=()=>{try{history.replaceState(snapshot(),'')}catch(e){}};
function remember(was){from=was;depth++;try{history.pushState(snapshot(),'')}catch(e){}}
function restart(){
 restarting=false;lost=false;run++;at=0;depth=0;from=null;drawn=null;clocks.clear();ticked.clear();granted.clear();teams.forEach(t=>t.score=0);
 keep();
 draw(true);
}
addEventListener('popstate',e=>{if(restarting){restart();return;}const s=e.state,n=s&&s.run===run?s.at:null;if(n!==null){depth=s.depth??n;from=s.from??null;}if(Number.isInteger(n)&&n!==at&&screens[n]){at=n;draw(true);}if(n!==null)keep();});
stage.addEventListener('input',e=>{const i=e.target.dataset.name;if(i!==undefined)teams[+i].name=e.target.value||`Team ${+i+1}`;});
addEventListener('beforeprint',()=>{const d=stage.querySelector('details.safety');if(d)d.open=true;});
// Leaving in the middle loses the place and the scores, so ask first.
addEventListener('beforeunload',e=>{if(!leaving&&at>0&&at<screens.length-1){e.preventDefault();e.returnValue='';}});
// Skip to content moves focus without adding a history entry, which would swallow one press of Back.
document.querySelector('.skip')?.addEventListener('click',e=>{e.preventDefault();const m=document.getElementById('main');m.tabIndex=-1;m.focus();m.scrollIntoView();});
// A reload returns to the same screen with its scores, names and ticks. Timers start again.
const saved=history.state;
if(saved&&Number.isInteger(saved.at)&&screens[saved.at]){
 at=saved.at;depth=saved.depth??at;from=saved.from??null;run=saved.run||0;lost=at>0&&!saved.teams;
 if(saved.held&&saved.held.at===at)clocks.set(at,saved.held.left);
 if(saved.teams){teams=saved.teams;(saved.ticked||[]).forEach(i=>ticked.add(i));(saved.granted||[]).forEach(i=>granted.add(i));}
}
// Starting points of the parts already reached are given again.
screens.slice(0,at+1).forEach(x=>{if(x.type==='intro')grant(x);});
keep();
draw(false);
// Scores, names and ticks are written back after any change.
['click','change','input'].forEach(e=>stage.addEventListener(e,()=>{if(!restarting)keep();}));
if(at>0)stage.insertAdjacentHTML('afterbegin',`<p class="quiet" role="status">This screen was reopened. You are in the same place; ${saved.held?'your timer is paused where you left it':'timers are back at the start, so press Start timer'}.</p>`);fit();
})();
