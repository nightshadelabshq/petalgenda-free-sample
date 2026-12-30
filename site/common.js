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
const hostLink=x=>`hosts.html?${many('place',x.places)}&${many('age',x.ages)}`;
const supplyText=ids=>ids.length?ids.map(s=>name(PG.supplies,s)).join(', '):'No supplies needed';
function activityCard(a){
 return `<li class="card" data-id="${esc(a.id)}"><h3><a href="activity.html?id=${esc(a.id)}">${esc(a.title)}</a></h3><p>${esc(a.summary)}</p><p class="meta">${a.minutes} min · ${a.min}–${a.max} people · ${esc(name(PG.kinds,a.kind))} · ${esc(supplyText(a.supplies))}</p>${chips(a)}<div class="actions"><a class="ghost" href="activity.html?id=${esc(a.id)}">See it</a><a class="ghost" href="hosts.html?activity=${esc(a.id)}">Get a host</a></div></li>`;
}
// Wire a set of <select>/<input> filters to a list. Keeps the choice in the address so it can be linked.
function filterList(opts){
 const {controls,items,match,card,target,count,noun}=opts;
 const els=Object.entries(controls).map(([k,id])=>[k,document.getElementById(id)]);
 for(const [k,el] of els){const v=param(k);if(v!==null){el.value=v;if(el.tagName==='SELECT'&&el.selectedIndex<0)el.selectedIndex=0;}}
 let limit=opts.page||0,more=null;
 if(opts.page){
  more=document.createElement('button');more.type='button';more.id='showMore';more.className='ghost';target.after(more);
  more.addEventListener('click',()=>{const from=limit;limit+=opts.page;draw();const next=target.children[from];if(next)next.querySelector('a').focus({preventScroll:true});});
 }
 function draw(){
  const f=Object.fromEntries(els.map(([k,el])=>[k,el.value.trim()]));
  const shown=items.filter(x=>match(x,f));
  const first=opts.page?shown.slice(0,limit):shown;
  if(more){more.hidden=shown.length<=first.length;more.textContent=`Show ${Math.min(opts.page,shown.length-first.length)} more (${first.length} of ${shown.length} shown)`;}
  target.innerHTML=shown.length?first.map(card).join(''):'<li class="empty">Nothing matches yet. Clear a filter to see more.</li>';
  count.textContent=`${shown.length} ${shown.length===1?noun:(opts.plural||noun+'s')}`;
  const q=new URLSearchParams([...Object.entries(f).filter(([,v])=>v),...Object.entries(opts.keep?opts.keep(f):{})]);
  try{history.replaceState(null,'',q.toString()?'?'+q:location.pathname)}catch(e){}
 }
 const fresh=()=>{limit=opts.page||0;draw()};
 for(const [,el] of els)el.addEventListener(el.tagName==='SELECT'?'change':'input',fresh);
 const clear=document.getElementById('clearFilters');
 if(clear)clear.addEventListener('click',()=>{for(const [,el] of els)el.value='';fresh()});
 draw();return draw;
}
const agePlace=(x,f)=>(!f.age||x.ages.includes(f.age))&&(!f.place||x.places.includes(f.place));
window.P={PG,esc,find,name,ageName,placeName,chips,param,options,activity,hostsFor,hostLink,supplyText,activityCard,filterList,agePlace};
})();
// On phones the menu scrolls sideways; bring the current page into view.
(function(){const m=document.querySelector('.pg-menu'),a=m&&m.querySelector('[aria-current]');if(a&&m.scrollWidth>m.clientWidth)m.scrollLeft=Math.max(0,a.offsetLeft-m.offsetLeft-20);})();
