// Shared helpers for the shop, host and event pages. Reads window.PG from data.js. Sends and stores nothing.
(function(){
'use strict';
const PG=window.PG;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const find=(list,id)=>list.find(x=>x.id===id);
const name=(list,id)=>(find(list,id)||{name:id}).name;
const ageName=id=>{const a=find(PG.ages,id);return a?`${a.name} ${a.range}`:id};
const placeName=id=>name(PG.places,id);
// Age and place chips, shown on every item.
const chips=x=>`<ul class="chips" aria-label="Ages and places">${x.ages.map(a=>`<li>${esc(ageName(a))}</li>`).join('')}${x.places.map(p=>`<li class="place">${esc(placeName(p))}</li>`).join('')}</ul>`;
const param=k=>new URLSearchParams(location.search).get(k);
const options=(list,label,value)=>`<option value="">${esc(label)}</option>`+list.map(x=>`<option value="${esc(x.id)}"${x.id===value?' selected':''}>${esc(x.range?`${x.name} ${x.range}`:x.name)}</option>`).join('');
const activity=id=>find(PG.activities,id);
const hostsFor=id=>PG.hosts.filter(h=>h.activities.includes(id));
// Link to the hosts who suit an item: any of its places, and any of its ages.
const many=(k,list)=>list.length===1?`${k}=${encodeURIComponent(list[0])}`:`${k}s=${list.map(encodeURIComponent).join(',')}`;
// A filter the visitor chose (f) narrows the link to that age or place.
const hostLink=(x,f={})=>`hosts.html?${many('place',f.place?[f.place]:x.places)}&${many('age',f.age?[f.age]:x.ages)}`;
// The chosen age and place, carried on to the next page.
const carry=f=>['age','place'].filter(k=>f&&f[k]).map(k=>`&${k}=${encodeURIComponent(f[k])}`).join('');
const supplyText=ids=>ids.length?ids.map(s=>name(PG.supplies,s)).join(', '):'No supplies needed';
function activityCard(a,f){
 const view=`activity.html?id=${esc(a.id)}${esc(carry(f))}`;
 return `<li class="card" data-id="${esc(a.id)}"><h3><a href="${view}">${esc(a.title)}</a></h3><p>${esc(a.summary)}</p><p class="meta">${a.minutes} min · ${a.min}–${a.max} people · ${esc(name(PG.kinds,a.kind))} · ${esc(supplyText(a.supplies))}</p>${chips(a)}<div class="actions"><a class="button" href="run.html?activity=${esc(a.id)}">Run it now</a><a class="ghost" href="hosts.html?activity=${esc(a.id)}${esc(carry(f))}">Get a host</a></div></li>`;
}
// Wire a set of <select>/<input> filters to a list. Keeps the choice in the address so it can be linked.
function filterList(opts){
 const {controls,items,match,card,target,count,noun}=opts,plural=opts.plural||noun+'s';
 // Phones start with half as many cards, so the page stays quick to move through.
 const step=opts.page&&matchMedia('(max-width: 479.98px)').matches?Math.ceil(opts.page/2):opts.page;
 let note=null;
 if(opts.search){note=document.createElement('p');note.className='quiet search-note';note.setAttribute('role','status');note.hidden=true;target.before(note);}
 const els=Object.entries(controls).map(([k,id])=>[k,document.getElementById(id)]);
 for(const [k,el] of els){const v=param(k);if(v!==null){el.value=v;if(el.tagName==='SELECT'&&el.selectedIndex<0)el.selectedIndex=0;}}
 // On phones the filters fold away, unless the address already sets one.
 const form=els[0][1].closest('form.filters');
 if(form&&!form.closest('details')){
  const box=document.createElement('details');box.className='filter-box no-print';box.innerHTML='<summary>Filters</summary>';form.before(box);box.append(form);
  const narrow=matchMedia('(max-width: 479.98px)'),set=()=>{box.open=!narrow.matches||[...Object.keys(controls),'ages','places'].some(k=>param(k))};
  set();narrow.addEventListener('change',set);
 }
 // How much of the list is open is kept in the history entry, so Back from a card restores it.
 const state=()=>history.state||{},saved=(state().shown||{})[target.id];
 let limit=step?Math.max(step,saved||0):0,more=null;
 if(opts.page){
  more=document.createElement('button');more.type='button';more.id=target.id==='list'?'showMore':target.id+'More';more.className='ghost show-more';target.after(more);
  more.addEventListener('click',()=>{const from=limit;limit+=step;draw();const next=target.children[from];if(next)next.querySelector('h3 a,summary,a').focus({preventScroll:true});});
 }
 function draw(){
  const f=Object.fromEntries(els.map(([k,el])=>[k,el.value.trim()]));
  let shown=items.filter(x=>match(x,f));
  if(note){const r=f[opts.search]&&shown.length?rankSearch(shown,f[opts.search],noun,plural):{items:shown,note:''};shown=r.items;note.textContent=r.note;note.hidden=!r.note;}
  const first=opts.page?shown.slice(0,limit):shown;
  if(more){more.hidden=shown.length<=first.length;more.textContent=`Show ${Math.min(step,shown.length-first.length)} more (${first.length} of ${shown.length} shown)`;}
  target.innerHTML=shown.length?first.map(x=>card(x,f)).join(''):`<li class="empty">${together(f)?'Nothing matches yet. Clear a filter to see more.':esc(mismatch(f))+' Change the age group or the kind of place.'}</li>`;
  count.textContent=`${shown.length} ${shown.length===1?noun:plural}`;
  if(opts.drawn)opts.drawn(f);
  const q=new URLSearchParams([...Object.entries(f).filter(([,v])=>v),...Object.entries(opts.keep?opts.keep(f):{})]);
  const kept=opts.page?{...state(),shown:{...state().shown,[target.id]:limit}}:history.state;
  try{history.replaceState(kept,'',q.toString()?'?'+q:location.pathname)}catch(e){}
 }
 const fresh=()=>{limit=step||0;draw()};
 for(const [,el] of els)el.addEventListener(el.tagName==='SELECT'?'change':'input',fresh);
 const clear=document.getElementById('clearFilters');
 if(clear)clear.addEventListener('click',()=>{for(const [,el] of els)el.value='';fresh()});
 draw();return draw;
}
// An age and a place chosen together must also go together (no adults-only filter at a school).
const together=f=>!f.age||!f.place||find(PG.places,f.place).ages.includes(f.age);
const mismatch=f=>`${placeName(f.place)} covers ${find(PG.places,f.place).ages.map(ageName).join(', ')} only, so nothing there is for ${ageName(f.age)}.`;
const agePlace=(x,f)=>together(f)&&(!f.age||x.ages.includes(f.age))&&(!f.place||x.places.includes(f.place));
// Everyday words people search for, mapped to the words the catalog uses.
const SAME={trivia:['quiz','guess'],icebreaker:['name','get to know','introduc'],icebreakers:['name','get to know','introduc'],birthday:['party','parties','birthday'],seated:['seated','sit','chair'],dance:['dance','dancing','music','rhythm'],riddle:['riddle','puzzle','clue'],kid:['kids','children'],kids:['kids','children'],seniors:['senior','older adults'],craft:['craft','make and draw'],party:['party','parties'],parties:['party','parties'],teamwork:['team','office'],centre:['center'],centres:['center'],christmas:['christmas','winter','snow'],xmas:['christmas','winter','snow'],newyear:['new year'],halloween:['halloween','spooky','costume','pumpkin','autumn','monster','ghost','witch']};
// The words in a card, and the titles of what is inside an event, pack or kit.
const haystack=a=>[a.title,a.summary,a.say,name(PG.kinds,a.kind),...a.places.map(placeName),...(a.ages||[]).map(ageName),a.supplies?supplyText(a.supplies):'',...(a.parts||[]).map(id=>(activity(id)||{}).title),...(a.contents||[]).map(c=>c.title),...(a.prints||[]).map(p=>p.name),...(a.inBox||[])].join(' ').toLowerCase();
// A typed word must start a word in the text, so "art" does not match "party". A few short words must be the whole word, so "eve" does not match "every".
const WHOLE=['eve','tea','ant','car','pie','pet'];
const wordStart=(text,s)=>new RegExp('(^|[^a-z0-9])'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(WHOLE.includes(s)?'s?($|[^a-z0-9])':'')).test(text);
// Ages typed as numbers, school grades or everyday words become "age:" words.
const groupOf=n=>PG.ages.find(a=>{const [lo,hi]=a.range.split(/\D+/);return n>=+lo&&n<=(hi?+hi:999)});
const ageWord=(lo,hi=lo)=>{const ids=PG.ages.filter(a=>{const [from,to]=a.range.split(/\D+/);return +lo<=(to?+to:999)&&+hi>=+from}).map(a=>a.id);return ids.length?` age:${ids.join('|')} `:' '};
// Grade 1 starts at about six years old.
const grade=n=>{const g=groupOf(+n+5);return g?` age:${g.id} `:' '};
const GRADES=['first','second','third','fourth','fifth','sixth','seventh','eighth'];
const RANGE='(\\d{1,2})(?:\\s*(?:-|–|to|and)\\s*(\\d{1,2}))?';
const YEARS=new RegExp(`\\b${RANGE}[- ]?(?:(?:years?|yrs?)[- ]?olds?|yos?)\\b`,'g'),AGES=new RegExp(`\\bages?[- ]+${RANGE}\\b`,'g');
function plain(q){
 return String(q||'').toLowerCase().replace(/team[- ]?building/g,'teamwork')
  .replace(/\bnew[- ]?year(?:[’']?s)?(?:[- ](?:eve|day))?\b/g,' newyear ')
  .replace(new RegExp(`\\b(${GRADES.join('|')})[- ]grade(?:rs?)?\\b`,'g'),(t,w)=>grade(GRADES.indexOf(w)+1))
  .replace(/\b(\d{1,2})(?:st|nd|rd|th)?[- ]?grade(?:rs?)?\b/g,(t,n)=>grade(n)).replace(/\bgrade[- ]?(\d{1,2})\b/g,(t,n)=>grade(n))
  .replace(YEARS,(t,a,b)=>ageWord(a,b)).replace(AGES,(t,a,b)=>ageWord(a,b))
  // "5th birthday" is an age; "4th of July" is not.
  .replace(/\b(\d{1,3})(?:st|nd|rd|th)?[- ]?(?=(?:birthday|bday)s?\b)/g,(t,n)=>ageWord(n))
  .replace(/\b(?:toddlers?|pre[- ]?school(?:ers?)?|pre-k|early years)\b/g,' age:early ').replace(/\bteen(?:ager)?s?\b/g,' age:teens ').replace(/\btweens?\b/g,' age:tweens ').replace(/\b(?:older adults|elderly)\b/g,' age:seniors ')
  .replace(/\bmiddle[- ]school(?:ers?)?\b/g,' age:tweens school ').replace(/\bhigh[- ]school(?:ers?)?\b/g,' age:teens school ').replace(/\b(?:elementary|primary)[- ]school\b/g,' age:kids school ')
  .replace(/\bbdays?\b/g,'birthday');
}
const meant=w=>w.startsWith('age:')?w.slice(4).split('|').map(id=>ageName(id).toLowerCase()):SAME[w]||[w];
// Every typed word must be found, by itself or by an everyday equivalent. "game night" alone means any game.
const searchHit=(text,q)=>terms(q).every(w=>meant(w).some(s=>wordStart(text,s)));
const textMatch=(a,q)=>searchHit(haystack(a),q);
const fitsPeople=(x,n)=>{const p=Math.floor(Number(n));return !(p>0)||(p>=x.min&&p<=x.max)};
// Words that ask for something that works inside, whatever the weather.
const INSIDE=/\b(?:(?:rainy|wet)(?:[- ](?:days?|weather|play))?|rain[- ](?:days?|play)|bad weather|indoors?)\b/g;
// Words that say nothing about what to look for.
const SKIP=['game','games','night','activity','activities','a','an','the','for','event','events','afternoon','idea','ideas','our','my','we','us','i','of','with','and','or','to','at','in','on','some','something','need','want','please','fun','group','people','staff','community','communities','kit','kits','today','tonight','tomorrow','day','week','weekend','monday','tuesday','wednesday','thursday','friday','saturday','sunday','mondays','tuesdays','wednesdays','thursdays','fridays','saturdays','sundays'];
const terms=q=>plain(q).split(/\s+/).filter(w=>w&&!SKIP.includes(w));
// Only what says it is for outdoors, with no indoor way to do it.
const worksInside=a=>{const t=[a.title,a.summary,a.setup].join(' ');return !/outdoor/i.test(t)||/indoor|open window/i.test(t)};
// Words that name a kind of place narrow the list to that place.
const PLACE_WORDS={kindergarten:/\bkindergart(?:e?ner|en)s?\b/g,senior:/\b(?:senior[- ](?:cent(?:er|re)s?|living|homes?)|(?:care|nursing|retirement)[- ]homes?|assisted[- ]living)\b/g,school:/\b(?:schools?|classrooms?)\b/g,camp:/\bcamps?\b/g,venue:/\b(?:bars?|pubs?|venues?|brewery|breweries|taprooms?)\b/g,apartment:/\bapartments?(?:[- ](?:communit(?:y|ies)|buildings?|complex))?\b/g,office:/\b(?:offices?|workplaces?|co-?workers?|colleagues)\b/g,party:/\b(?:party|parties)\b/g};
// A query is split into limits (place, age, time, group size, indoors) and words to look for.
function readQuery(q){
 let text=String(q||'').toLowerCase(),minutes=0,people=0;
 const inside=text.search(INSIDE)>=0;
 text=text.replace(INSIDE,' ').replace(/\b(?:\d{1,3}\s*(?:-|–|to)\s*)?(\d{1,3})[- ]?(?:minutes?|mins?)\b/g,(t,n)=>{minutes=+n;return ' '})
  .replace(/\b(\d{1,3})[- ](?:people|persons|players|guests)\b/g,(t,n)=>{people=+n;return ' '});
 text=plain(text);
 const places=[];
 for(const [id,re] of Object.entries(PLACE_WORDS))text=text.replace(re,()=>{if(!places.includes(id))places.push(id);return ' '});
 const all=text.split(/\s+/).filter(w=>w&&!SKIP.includes(w));
 const ages=all.filter(w=>w.startsWith('age:')).flatMap(w=>w.slice(4).split('|')),words=all.filter(w=>!w.startsWith('age:'));
 const minutesOf=x=>x.minutes??(x.parts?x.parts.map(activity).filter(Boolean).reduce((n,a)=>n+a.minutes,0):Infinity);
 const limits=[];
 if(places.length)limits.push([places.map(placeName).join(' or '),x=>x.places.some(p=>places.includes(p))]);
 if(ages.length)limits.push([ages.map(ageName).join(' or '),x=>x.ages.some(a=>ages.includes(a))]);
 if(minutes)limits.push([`${minutes} minutes or less`,x=>minutesOf(x)<=minutes]);
 if(people)limits.push([`${people} people`,x=>fitsPeople(x,people)]);
 if(inside)limits.push(['indoors',worksInside]);
 return {words,limits,inside};
}
// A word in the title counts most, then the kind and summary, then the tags (places, ages, supplies).
function wordScore(a,w){
 const fields=[[a.title,100],[name(PG.kinds,a.kind),30],[a.summary,20],[a.say,5],[haystack(a),1]];
 return Math.max(0,...meant(w).map(s=>{const hit=fields.find(([t])=>wordStart(String(t||'').toLowerCase(),s));return hit?hit[1]+(s===w&&hit[1]>1?1:0):0}));
}
const scoreAll=(list,words)=>list.map(x=>{const s=words.map(w=>wordScore(x,w));return {x,found:s.filter(Boolean).length,score:s.reduce((t,n)=>t+n,0)}}).sort((a,b)=>b.found-a.found||b.score-a.score);
// A few different things to try when nothing matches.
function picks(list,n=6){
 const easy=[...list].sort((a,b)=>(a.supplies||[]).length-(b.supplies||[]).length||b.places.length-a.places.length),kinds=new Set(),out=[];
 for(const x of easy)if(out.length<n&&!(x.kind&&kinds.has(x.kind))){kinds.add(x.kind);out.push(x)}
 return out;
}
// Best matches first. Never a dead end: if nothing has every word, the closest are shown and said to be so.
function rankSearch(list,q,noun='activity',plural='activities'){
 const {words,limits,inside}=readQuery(q),asked=q.trim(),notes=[];
 let pool=list;
 for(const [label,fits] of limits){
  const next=pool.filter(fits);
  if(next.length)pool=next;else notes.push(`No ${noun} here fits “${label}”, so that was left out.`);
 }
 if(inside&&!notes.length)notes.push(`Showing ${plural} that can run indoors.`);
 const scored=scoreAll(pool,words);
 let hits=scored.filter(r=>r.found===words.length).map(r=>r.x);
 if(!hits.length&&scored.length){
  hits=scored.filter(r=>r.found).map(r=>r.x);
  if(hits.length)notes.push(`No ${noun} matches every word of “${asked}”. These are the closest matches.`);
  // The place, age or time was understood, so keep everything that fits it.
  else if(limits.length&&pool.length<list.length){hits=pool;notes.push(`No ${noun} mentions “${words.join(' ')}”. These fit the rest of your search.`)}
  else{hits=picks(pool);notes.push(`Nothing matches “${asked}”. Here are a few ${plural} to try.`)}
 }else if(words.includes('halloween')&&!hits.some(x=>haystack(x).includes('halloween')))notes.push(`No ${noun} is written for Halloween. These monster, costume and autumn ones are the nearest.`);
 // A typed title always comes first, even when it holds a place word such as "office".
 const typed=asked.toLowerCase();
 if(typed.includes(' ')){const named=list.filter(x=>x.title.toLowerCase().includes(typed));if(named.length)hits=[...named,...hits.filter(x=>!named.includes(x))]}
 return {items:hits,note:notes.join(' ')};
}
// Only what fits the whole query, best first. Used beside the activity results.
function exactMatches(list,q){
 const {words,limits}=readQuery(q);
 if(!words.length&&!limits.length)return [];
 return scoreAll(list.filter(x=>limits.every(([,fits])=>fits(x))),words).filter(r=>r.found===words.length);
}
const FIRST_PACK={id:'ready-to-run-01',href:'pack.html',title:'Ready-to-Run Activity Pack 01',summary:'Six seated activities with printable host pages and quick cues, plus a free Café sample page.',ages:['adults','seniors'],places:['senior','venue','apartment'],meta:'6 activities · 15 or 30 minutes each · Buying is not available yet'};
// Up to three whole events, kits and packs for a search: the best of each sort first. Titles and summaries only.
function alsoFound(q,fits){
 const sale='Buying is not available yet',id=x=>encodeURIComponent(x.id),sorts={box:'Whole event',team:'Team event',party:'Party kit'};
 const groups=[
  [PG.events,e=>({sort:sorts[e.type],href:`run.html?event=${id(e)}`})],
  [PG.printKits,k=>({sort:k.free?'Printable kit · Free to print':`Printable kit · ${sale}`,href:`kit.html?id=${id(k)}`})],
  [PG.itemKits,k=>({sort:`Item kit · ${sale}`,href:`kit.html?id=${id(k)}`})],
  [[FIRST_PACK,...PG.packs],k=>({sort:`Pack · ${sale}`,href:k.href||`pack-view.html?id=${id(k)}`})]];
 const found=groups.map(([list,info])=>exactMatches(list.filter(fits),q).slice(0,3).map(r=>({...info(r.x),title:r.x.title,summary:r.x.summary,score:r.score})));
 return [0,1,2].flatMap(i=>found.map(g=>g[i]).filter(Boolean).sort((a,b)=>b.score-a.score)).slice(0,3);
}
// The box, team and party pages: age, place, group size and word search over events. Needs events.js.
function eventList(type,noun,plural,first){
 const $=id=>document.getElementById(id);
 $('fAge').innerHTML=options(PG.ages,'All ages');
 $('fPlace').innerHTML=options(PG.places,'Any place');
 const items=PG.events.filter(e=>e.type===type);
 if(first){const top=e=>first.test([e.title,e.summary,...e.parts.map(id=>(activity(id)||{}).title)].join(' '));items.sort((a,b)=>top(b)-top(a))}
 filterList({controls:{age:'fAge',place:'fPlace',people:'fPeople',q:'fText'},items,match:(e,f)=>agePlace(e,f)&&fitsPeople(e,f.people),search:'q',card:window.PGEvents.card,target:$('list'),count:$('count'),noun,plural,page:12});
}
// The free thing on screen that is closest to a paid item: shared ages, places and title words.
function freePick(x){
 const words=s=>new Set(String(s).toLowerCase().match(/[a-z]{4,}/g)||[]),want=words(`${x.title} ${x.summary}`);
 const share=(a,b)=>a.filter(v=>b.includes(v)).length/new Set([...a,...b]).size;
 const pool=[...PG.events.map(e=>({x:e,href:`run.html?event=${e.id}`})),...PG.activities.map(a=>({x:a,href:`run.html?activity=${a.id}`}))];
 const rank=c=>{const y=c.x;return (y.ages.some(g=>x.ages.includes(g))&&y.places.some(p=>x.places.includes(p))?10:0)+3*share(y.ages,x.ages)+3*share(y.places,x.places)+[...words(`${y.title} ${y.summary}`)].filter(w=>want.has(w)).length
  // A quiz should lead to a quiz, a story to a story.
  +['quiz','puzzle','story','draw','music','mystery'].filter(t=>want.has(t)&&`${y.title} ${y.summary} ${y.kind?name(PG.kinds,y.kind):''}`.toLowerCase().includes(t)).length*6};
 const best=pool.reduce((a,b)=>rank(b)>rank(a)?b:a);
 return {href:best.href,title:best.x.title};
}
window.P={rankSearch,alsoFound,eventList,FIRST_PACK,searchHit,textMatch,fitsPeople,freePick,PG,esc,find,name,ageName,placeName,chips,param,options,activity,hostsFor,hostLink,carry,supplyText,activityCard,filterList,agePlace,together,mismatch};
})();
// On phones the menu scrolls sideways; bring the current page into view.
(function(){
 const m=document.querySelector('.pg-menu'),a=m&&m.querySelector('[aria-current]');if(!a||m.scrollWidth<=m.clientWidth)return;
 const box=e=>e.getBoundingClientRect(),pinned=m.querySelector('[href="quick.html"]'),used=pinned?box(pinned).width:0;
 // On the narrowest phones there is less than 20px to spare beside the pinned button.
 const gap=Math.max(0,Math.min(20,m.clientWidth-used-box(a).width-1));
 m.scrollLeft+=box(a).left-box(m).left-used-gap;
 // Drop the fade at the edge when it would cover the end of the current page's name.
 if(box(a).right>box(m).right-28)m.style.maskImage=m.style.webkitMaskImage='none';
})();
