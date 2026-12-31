// Shared by the host pages. Sends and stores nothing.
(function(){
'use strict';
const P=window.P,{PG,esc,chips,activity}=P;
const areas=['North Harbor','Old Mill','Cedar Flats','Lantern District'].map(a=>({id:a,name:a}));
const dayParts=['Morning','Afternoon','Evening'];
const adultOnly=['venue','office'],adultAges=['adults','seniors'];
const host=id=>P.find(PG.hosts,id);
// Whether this host offers this activity at this kind of place. With no place asked for, everything fits.
const offeredAt=(h,a,place)=>!place||(h.places.includes(place)&&a.places.includes(place));
const bookLink=(h,a,place)=>`book.html?host=${encodeURIComponent(h.id)}&activity=${encodeURIComponent(a.id)}${P.carry({place})}`;
// A host can be asked for a whole event when they serve one of its ages and one of its places.
const serves=(h,e)=>e.ages.some(a=>h.ages.includes(a))&&e.places.some(p=>h.places.includes(p));
const eventLink=(h,e,place)=>`book.html?host=${encodeURIComponent(h.id)}&event=${encodeURIComponent(e.id)}${P.carry({place})}`;
// `wanted` is the activity (or list of activities) being looked for, so it is not lost on the way to the profile or
// the booking preview. `place` is the chosen kind of place, if any.
function card(h,wanted,place,event){
 const acts=[].concat(wanted||[]).filter(id=>h.activities.includes(id)).map(activity).filter(Boolean);
 const profileLink=`host.html?id=${esc(h.id)}${acts.length?'&amp;activity='+esc(acts[0].id):''}${event&&serves(h,event)?'&amp;event='+esc(event.id):''}${esc(P.carry({place}))}`;
 return `<li class="card" data-id="${esc(h.id)}"><p class="sample-label">Sample host (fictional)</p><h3><a href="${profileLink}">${esc(h.name)}</a></h3><p>${esc(h.headline)}</p><p class="meta">${esc(h.area)}</p>${chips(h)}<div class="actions">${event&&serves(h,event)?`<a class="button" href="${esc(eventLink(h,event,place))}">Book the whole event</a>`:''}${acts.map(a=>`<a class="button" href="${esc(bookLink(h,a,place))}">Book ${esc(a.title)}</a>`).join('')}<a class="ghost" href="${profileLink}">See profile</a></div></li>`;
}
// One profile layout for sample hosts and for the sign-up preview.
function profile(h,opts={}){
 const fits=a=>offeredAt(h,a,opts.place);
 const acts=h.activities.map(activity).filter(Boolean).sort((a,b)=>fits(b)-fits(a)||(b.id===opts.wanted)-(a.id===opts.wanted));
 const all=!opts.preview&&history.state&&history.state.allActivities,more=(i)=>i>=4&&!all;
 return `<div class="profile"><p class="sample-label">${opts.preview?'Preview only: not saved, sent or listed':'Sample host (fictional)'}</p>
 ${opts.preview?`<h2>${esc(h.name)}</h2>`:''}${h.headline?`<p><strong>${esc(h.headline)}</strong></p>`:''}<p class="meta">Area: ${esc(h.area)}</p>${chips(h)}<p class="about">${esc(h.about)}</p>
 <h2>Activities they most enjoy running</h2><ul class="cards">${acts.map((a,i)=>`<li class="card"${more(i)?' hidden':''}><h3><a href="activity.html?id=${esc(a.id)}">${esc(a.title)}</a></h3><p>${esc(a.summary)}</p>${fits(a)?'':`<p class="not-offered">Not offered for ${esc(P.placeName(opts.place))}</p>`}${chips(a)}<div class="actions">${opts.preview?'<button type="button" disabled>Booking is not available yet</button>':`<a class="ghost" href="${esc(bookLink(h,a,opts.place))}" aria-label="Book this activity: ${esc(a.title)}">Book this activity</a><a class="ghost" href="run.html?activity=${esc(a.id)}" aria-label="Run it now: ${esc(a.title)}">Run it now</a>`}</div></li>`).join('')}</ul>${acts.length>4&&!all?`<p><button type="button" class="show-all">Show all ${acts.length} activities</button></p>`:''}</div>`;
}
const checks=(list,group)=>list.map(x=>`<label><input type="checkbox" data-group="${group}" value="${esc(x.id)}"><span>${esc(x.range?`${x.name} ${x.range}`:x.title||x.name)}</span></label>`).join('');
const checked=(root,group)=>[...root.querySelectorAll(`input[data-group="${group}"]:checked`)].map(i=>i.value);
document.addEventListener('click',e=>{
 const b=e.target.closest('.show-all');if(!b)return;
 const hidden=[...b.closest('.profile').querySelectorAll('.card[hidden]')];
 for(const c of hidden)c.hidden=false;
 b.parentElement.remove();if(hidden[0])hidden[0].querySelector('a').focus({preventScroll:true});
 if(!e.target.closest('#preview'))try{history.replaceState({...history.state,allActivities:true},'')}catch(err){}
});
// Plain "find as you type" matching. A typed ' also finds a curly one.
const plain=s=>s.trim().toLowerCase().replace(/’/g,"'");
const counted=(n,total,q)=>q?`${n} of ${total} activities match.`:`${total} activities.`;
// Narrows a long activity <select>. The chosen one and the blank "any" option always stay in the list.
function selectFinder(input,select,status){
 const all=[...select.options];
 const run=()=>{const q=plain(input.value),value=select.value;let n=0,kept=false;
  const shown=all.filter(o=>{if(!o.value)return true;const hit=plain(o.textContent).includes(q);if(hit)n++;else if(o.value===value)kept=true;return hit||o.value===value;});
  select.replaceChildren(...shown);select.value=value;
  status.textContent=(q&&!n?'No activity matches that word. Try another, or clear the search box.':counted(n,all.filter(o=>o.value).length,q))+(kept?' Your chosen activity stays in the list.':'');};
 input.addEventListener('input',run);
 select.addEventListener('change',run);
 input.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
 run();
 return run;
}
// The search box hides rows; it never changes what is ticked. Ticked rows stay in view.
function finder(input,list){
 // Ticked boxes are scattered through a long list, so name them above it. Keyboard users can jump past the list.
 const picked=document.createElement('p');picked.className='picked';picked.setAttribute('role','status');
 const skip=document.createElement('button');skip.type='button';skip.className='skip-list';skip.textContent='Skip past the activity list';
 const count=document.createElement('p');count.className='quiet found';count.setAttribute('role','status');
 list.before(count,picked,skip);
 const sum=()=>{const on=[...list.querySelectorAll('input:checked')].map(i=>i.parentElement.textContent);
  const text=on.length?`${on.length} chosen: ${on.join(', ')}`:'';if(picked.textContent!==text)picked.textContent=text;};
 list.addEventListener('change',sum);
 skip.addEventListener('click',()=>{const next=[...list.closest('form').querySelectorAll('input,select,textarea,button')].find(el=>!el.disabled&&list.compareDocumentPosition(el)===Node.DOCUMENT_POSITION_FOLLOWING);if(next)next.focus();});
 const none=document.createElement('p');none.className='no-results';none.setAttribute('role','status');list.append(none);
 const run=()=>{const q=plain(input.value);let shown=0,total=0;
  // A box that has focus is not hidden from under the keyboard when it is unticked.
  for(const l of list.querySelectorAll('label')){const hit=plain(l.textContent).includes(q),box=l.querySelector('input');
   l.classList.toggle('no-match',!hit&&!box.checked&&box!==document.activeElement);if(!l.hidden){total++;if(hit)shown++;}}
  const fits=total>0,text=fits?counted(shown,total,q):'';if(count.textContent!==text)count.textContent=text;
  sum();
  none.textContent=!fits?'No activity fits those ages and places together. Change the ages or places.':q&&!shown?'No activity matches that word. Try another, or clear the search box.':'';};
 input.addEventListener('input',run);
 input.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
 return run;
}
P.hosts={offeredAt,serves,eventLink,finder,selectFinder,areas,dayParts,adultOnly,adultAges,host,card,profile,checks,checked};
})();
