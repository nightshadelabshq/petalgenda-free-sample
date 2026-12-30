// Shared by the host pages. Sends and stores nothing.
(function(){
'use strict';
const P=window.P,{PG,esc,chips,activity}=P;
const areas=['North Harbor','Old Mill','Cedar Flats','Lantern District'].map(a=>({id:a,name:a}));
const dayParts=['Morning','Afternoon','Evening'];
const adultOnly=['venue','office'],adultAges=['adults','seniors'];
const host=id=>P.find(PG.hosts,id);
const bookLink=(h,a)=>`book.html?host=${encodeURIComponent(h.id)}&activity=${encodeURIComponent(a.id)}`;
// `wanted` is the activity being looked for, so it is not lost on the way to the profile or the booking preview.
function card(h,wanted){
 const a=wanted&&h.activities.includes(wanted)?activity(wanted):null,profileLink=`host.html?id=${esc(h.id)}${a?'&amp;activity='+esc(a.id):''}`;
 return `<li class="card" data-id="${esc(h.id)}"><p class="sample-label">Sample host (fictional)</p><h3><a href="${profileLink}">${esc(h.name)}</a></h3><p>${esc(h.headline)}</p><p class="meta">${esc(h.area)}</p>${chips(h)}<div class="actions">${a?`<a class="button" href="${esc(bookLink(h,a))}">Book ${esc(a.title)}</a>`:''}<a class="ghost" href="${profileLink}">See profile</a></div></li>`;
}
// One profile layout for sample hosts and for the sign-up preview.
function profile(h,opts={}){
 const acts=h.activities.map(activity).filter(Boolean).sort((a,b)=>(b.id===opts.wanted)-(a.id===opts.wanted));
 return `<div class="profile"><p class="sample-label">${opts.preview?'Preview only: not saved, sent or listed':'Sample host (fictional)'}</p>
 ${opts.preview?`<h2>${esc(h.name)}</h2>`:''}${h.headline?`<p><strong>${esc(h.headline)}</strong></p>`:''}<p class="meta">Area: ${esc(h.area)}</p>${chips(h)}<p class="about">${esc(h.about)}</p>
 <h2>Activities they most enjoy running</h2><ul class="cards">${acts.map(a=>`<li class="card"><h3><a href="activity.html?id=${esc(a.id)}">${esc(a.title)}</a></h3><p>${esc(a.summary)}</p>${chips(a)}<div class="actions">${opts.preview?'<button type="button" disabled>Booking is not available yet</button>':`<a class="ghost" href="${esc(bookLink(h,a))}" aria-label="Book this activity: ${esc(a.title)}">Book this activity</a>`}</div></li>`).join('')}</ul></div>`;
}
const checks=(list,group)=>list.map(x=>`<label><input type="checkbox" data-group="${group}" value="${esc(x.id)}"><span>${esc(x.range?`${x.name} ${x.range}`:x.title||x.name)}</span></label>`).join('');
const checked=(root,group)=>[...root.querySelectorAll(`input[data-group="${group}"]:checked`)].map(i=>i.value);
// The search box hides rows; it never changes what is ticked.
function finder(input,list){
 const run=()=>{const q=input.value.trim().toLowerCase();for(const l of list.querySelectorAll('label'))l.classList.toggle('no-match',!!q&&!l.textContent.toLowerCase().includes(q));};
 input.addEventListener('input',run);
 input.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
}
P.hosts={finder,areas,dayParts,adultOnly,adultAges,host,card,profile,checks,checked};
})();
