// Emergency Button matching. Pure: no page, storage or network access, so it can be tested on its own.
(function(root){
'use strict';
const MAX_PARTS=4;
const shared=(a,b)=>a.filter(x=>b.includes(x));

// Activities that fit every single-activity constraint.
function eligible(activities,c){
 const place=c.place&&(c.places||[]).find(p=>p.id===c.place);
 return activities.filter(a=>
  c.people>=a.min&&c.people<=a.max&&
  a.minutes<=c.minutes&&
  a.supplies.every(s=>c.supplies.includes(s))&&
  (!c.age||a.ages.includes(c.age))&&
  (!c.place||a.places.includes(c.place))&&
  (!c.age||!place||place.ages.includes(c.age))&&
  (!place||a.ages.some(g=>place.ages.includes(g))));
}

// Build one plan from a shuffled pool. Every part shares at least one age group (and one place) with all others.
function build(pool,c,rng){
 const place=c.place&&(c.places||[]).find(p=>p.id===c.place);
 const list=[...pool];
 for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 const parts=[];let total=0,ages=null,places=null;
 for(const a of list){
  if(parts.length>=MAX_PARTS)break;
  if(total+a.minutes>c.minutes)continue;
  let g=ages?shared(ages,a.ages):a.ages.slice();
  if(c.age)g=shared(g,[c.age]);
  if(place)g=shared(g,place.ages);
  const p=places?shared(places,a.places):a.places.slice();
  if(!g.length||!p.length)continue;
  parts.push(a);total+=a.minutes;ages=g;places=p;
 }
 return parts.length?{parts,minutes:total,ages,places,key:parts.map(a=>a.id).sort().join(',')}:null;
}

// criteria: {people, minutes, supplies:[ids on hand], age?, place?, places: taxonomy places}
// Returns a plan that uses most of the time, or null. `avoid` is the key of the plan to move on from.
function pick(activities,criteria,rng=Math.random,avoid=''){
 const pool=eligible(activities,criteria);
 if(!pool.length)return null;
 const plans=new Map();
 for(let n=0;n<60;n++){const p=build(pool,criteria,rng);if(p)plans.set(p.key,p);}
 const all=[...plans.values()];
 if(!all.length)return null;
 const best=Math.max(...all.map(p=>p.minutes));
 let good=all.filter(p=>p.minutes>=best*0.8);
 if(good.some(p=>p.key!==avoid))good=good.filter(p=>p.key!==avoid);
 else if(all.some(p=>p.key!==avoid))good=all.filter(p=>p.key!==avoid);
 return good[Math.floor(rng()*good.length)];
}

// When nothing fits: which single change would open up a match?
function loosen(activities,c){
 const works=change=>eligible(activities,{...c,...change}).length>0;
 const out=[];
 const longer=[10,15,20,30,45,60].find(m=>m>c.minutes&&works({minutes:m}));
 if(longer)out.push({what:'minutes',value:longer});
 const sizes=[];
 for(const a of activities){
  const n=Math.min(a.max,Math.max(a.min,c.people));
  if(n!==c.people&&works({people:n}))sizes.push(n);
 }
 if(sizes.length)out.push({what:'people',value:sizes.sort((x,y)=>Math.abs(x-c.people)-Math.abs(y-c.people))[0]});
 const supplies=[...new Set(activities.flatMap(a=>a.supplies))].filter(s=>!c.supplies.includes(s));
 const one=supplies.filter(s=>works({supplies:[...c.supplies,s]}));
 if(one.length)out.push({what:'supplies',value:one});
 else if(supplies.length&&works({supplies:[...c.supplies,...supplies]}))out.push({what:'supplies',value:supplies});
 if(c.age&&works({age:''}))out.push({what:'age'});
 if(c.place&&works({place:''}))out.push({what:'place'});
 return out;
}

const api={eligible,pick,loosen,MAX_PARTS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Quick=api;
})(this);
