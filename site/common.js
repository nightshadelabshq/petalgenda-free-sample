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
 return `<li class="card" data-id="${esc(a.id)}"><h3><a href="${view}">${esc(a.title)}</a></h3><p>${esc(a.summary)}</p><p class="meta">${a.minutes} min · ${a.min}–${a.max} people · ${esc(name(PG.kinds,a.kind))} · ${esc(supplyText(a.supplies))}</p>${chips(a)}<div class="actions"><a class="button" href="run.html?activity=${esc(a.id)}">Run it now</a><a class="ghost" href="${view}">See it</a><a class="ghost" href="hosts.html?activity=${esc(a.id)}${esc(carry(f))}">Get a host</a></div></li>`;
}
// Wire a set of <select>/<input> filters to a list. Keeps the choice in the address so it can be linked.
function filterList(opts){
 const {controls,items,match,card,target,count,noun}=opts;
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
 let limit=opts.page?Math.max(opts.page,saved||0):0,more=null;
 if(opts.page){
  more=document.createElement('button');more.type='button';more.id=target.id==='list'?'showMore':target.id+'More';more.className='ghost show-more';target.after(more);
  more.addEventListener('click',()=>{const from=limit;limit+=opts.page;draw();const next=target.children[from];if(next)next.querySelector('h3 a,summary,a').focus({preventScroll:true});});
 }
 function draw(){
  const f=Object.fromEntries(els.map(([k,el])=>[k,el.value.trim()]));
  const shown=items.filter(x=>match(x,f));
  const first=opts.page?shown.slice(0,limit):shown;
  if(more){more.hidden=shown.length<=first.length;more.textContent=`Show ${Math.min(opts.page,shown.length-first.length)} more (${first.length} of ${shown.length} shown)`;}
  target.innerHTML=shown.length?first.map(x=>card(x,f)).join(''):`<li class="empty">${together(f)?'Nothing matches yet. Clear a filter to see more.':esc(mismatch(f))+' Change the age group or the kind of place.'}</li>`;
  count.textContent=`${shown.length} ${shown.length===1?noun:(opts.plural||noun+'s')}`;
  const q=new URLSearchParams([...Object.entries(f).filter(([,v])=>v),...Object.entries(opts.keep?opts.keep(f):{})]);
  const kept=opts.page?{...state(),shown:{...state().shown,[target.id]:limit}}:history.state;
  try{history.replaceState(kept,'',q.toString()?'?'+q:location.pathname)}catch(e){}
 }
 const fresh=()=>{limit=opts.page||0;draw()};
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
const SAME={trivia:['quiz','guess'],icebreaker:['name','get to know','introduc'],icebreakers:['name','get to know','introduc'],birthday:['party','parties','birthday'],seated:['seated','sit','chair'],dance:['dance','dancing','music','rhythm'],riddle:['riddle','puzzle','clue'],kid:['kids','children'],kids:['kids','children'],seniors:['senior','older adults'],craft:['craft','make and draw'],party:['party','parties'],parties:['party','parties'],teamwork:['team','office'],centre:['center'],centres:['center']};
const haystack=a=>[a.title,a.summary,a.say,name(PG.kinds,a.kind),...a.places.map(placeName),...(a.ages||[]).map(ageName),a.supplies?supplyText(a.supplies):''].join(' ').toLowerCase();
// A typed word must start a word in the text, so "art" does not match "party".
const wordStart=(text,s)=>new RegExp('(^|[^a-z0-9])'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(text);
// "5th birthday" or "7 year olds" means the age group that covers that age.
function plain(q){
 return String(q||'').toLowerCase().replace(/team[- ]?building/g,'teamwork').replace(/\b(\d{1,2})(?:(?:st|nd|rd|th)\b|[- ]?(?:years?[- ]?olds?|yo)\b)/g,(typed,n)=>{
  const g=PG.ages.find(a=>{const [lo,hi]=a.range.split(/\D+/);return +n>=+lo&&+n<=(hi?+hi:999)});
  return g?'age:'+g.id:' ';
 });
}
const meant=w=>w.startsWith('age:')?[ageName(w.slice(4)).toLowerCase()]:SAME[w]||[w];
// Every typed word must be found, by itself or by an everyday equivalent. "game night" alone means any game.
const searchHit=(text,q)=>plain(q).split(/\s+/).filter(w=>w&&!['game','games','night','activity','activities','a','the','for','event','events','afternoon','idea','ideas'].includes(w)).every(w=>meant(w).some(s=>wordStart(text,s)));
const textMatch=(a,q)=>searchHit(haystack(a),q);
const fitsPeople=(x,n)=>{const p=Math.floor(Number(n));return !(p>0)||(p>=x.min&&p<=x.max)};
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
window.P={searchHit,textMatch,fitsPeople,freePick,PG,esc,find,name,ageName,placeName,chips,param,options,activity,hostsFor,hostLink,carry,supplyText,activityCard,filterList,agePlace,together,mismatch};
})();
// On phones the menu scrolls sideways; bring the current page into view.
(function(){const m=document.querySelector('.pg-menu'),a=m&&m.querySelector('[aria-current]');if(a&&m.scrollWidth>m.clientWidth)m.scrollLeft=Math.max(0,a.offsetLeft-m.offsetLeft-20);})();
