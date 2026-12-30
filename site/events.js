// Cards for the box, team and party pages. Uses window.P (common.js).
(function(){
'use strict';
const {PG,esc,chips,options,activity,supplyText,filterList,agePlace}=P;
function card(e,f){
 const parts=e.parts.map(activity).filter(Boolean),mins=parts.reduce((n,a)=>n+a.minutes,0),id=encodeURIComponent(e.id);
 const gather=e.type==='party'?`<p><strong>Gather:</strong> ${esc(supplyText(e.supplies))}</p>`:`<p class="meta">${esc(supplyText(e.supplies))}</p>`;
 return `<li class="card" data-id="${esc(e.id)}"><h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p><p class="meta">${mins} min · ${e.min}–${e.max} people</p><details class="inside"><summary>${parts.length} ${parts.length===1?'activity':'activities'} inside</summary><ol class="parts">${parts.map(a=>`<li><a href="activity.html?id=${esc(a.id)}">${esc(a.title)}</a> · ${a.minutes} min</li>`).join('')}</ol></details>${gather}${chips(e)}<div class="actions"><a class="button" href="run.html?event=${id}">Run it on screen</a><a class="ghost" href="${esc(P.hostLink(e,f))}&amp;for=${id}">Get a host</a></div></li>`;
}
function list(type,noun,plural){
 document.getElementById('fAge').innerHTML=options(PG.ages,'All ages');
 document.getElementById('fPlace').innerHTML=options(PG.places,'Any place');
 filterList({controls:{age:'fAge',place:'fPlace',people:'fPeople'},items:PG.events.filter(e=>e.type===type),match:(e,f)=>agePlace(e,f)&&P.fitsPeople(e,f.people),card,target:document.getElementById('list'),count:document.getElementById('count'),noun,plural,page:12});
}
window.PGEvents={list,card};
})();
