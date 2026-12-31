// Emergency Button matching. Pure: no page, storage or network access, so it can be tested on its own.
(function(root){
'use strict';
// Long slots take more parts. The runner accepts up to 8.
const MAX_PARTS=8;
const maxParts=minutes=>minutes>30?MAX_PARTS:4;
const shared=(a,b)=>a.filter(x=>b.includes(x));

const adultsFirst=place=>!place||(place.ages.includes('adults')&&!place.ages.some(g=>g==='early'||g==='kids'));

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
  if(parts.length>=maxParts(c.minutes))break;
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
// With no age chosen, plan for adults if anything fits, and prefer the widest mix of ages. A place that also takes
// young children (a camp, apartments, a party) is not narrowed to adults.
function pick(activities,criteria,rng=Math.random,avoid=''){
 let pool=eligible(activities,criteria);
 const place=criteria.place&&(criteria.places||[]).find(p=>p.id===criteria.place);
 if(!criteria.age&&adultsFirst(place)){const grown=pool.filter(a=>a.ages.includes('adults'));if(grown.length)pool=grown;}
 if(!pool.length)return null;
 const plans=new Map();
 for(let n=0;n<60;n++){const p=build(pool,criteria,rng);if(p)plans.set(p.key,p);}
 const all=[...plans.values()];
 if(!all.length)return null;
 const best=Math.max(...all.map(p=>p.minutes));
 let good=all.filter(p=>p.minutes>=best*0.8);
 if(good.some(p=>p.key!==avoid))good=good.filter(p=>p.key!==avoid);
 else if(all.some(p=>p.key!==avoid))good=all.filter(p=>p.key!==avoid);
 if(!criteria.age){const wide=Math.max(...good.map(p=>p.ages.length));good=good.filter(p=>p.ages.length>=wide-1);}
 return good[Math.floor(rng()*good.length)];
}

// Dropping a children's or teen age filter could put adult material in front of them.
const grownAge=c=>c.age==='adults'||c.age==='seniors';

// Longest plan found for these criteria, with a repeatable shuffle.
function fill(activities,c){
 let n=7;const rng=()=>(n=(n*16807)%2147483647)/2147483647;
 const p=pick(activities,c,rng);return p?p.minutes:0;
}
// When a plan is short: which single change would fill at least 5 more minutes?
function fuller(activities,c,now){
 // Near the end of the slot, any change that fills the rest counts.
 const goal=Math.min(now+5,c.minutes);
 const better=change=>fill(activities,{...c,...change})>=goal;
 const out=[];
 const supplies=[...new Set(activities.flatMap(a=>a.supplies))].filter(s=>!c.supplies.includes(s));
 const one=supplies.map(s=>[s,fill(activities,{...c,supplies:[...c.supplies,s]})]).filter(x=>x[1]>=goal).sort((x,y)=>y[1]-x[1])[0];
 if(one)out.push({what:'supplies',value:[one[0]]});
 if(grownAge(c)&&better({age:''}))out.push({what:'age'});
 if(c.place&&better({place:''}))out.push({what:'place'});
 if(!out.length){const more=[2,4,6,10].map(n=>c.people+n).find(n=>better({people:n}));if(more)out.push({what:'people',value:more});}
 return out;
}

// Fewest missing supplies that open up a match.
function needed(activities,c,missing){
 const works=list=>eligible(activities,{...c,supplies:[...c.supplies,...list]}).length>0;
 const one=missing.find(s=>works([s]));
 if(one)return [one];
 let set=[...missing];
 if(!works(set))return [];
 for(const a of missing)for(const b of missing)if(a<b&&works([a,b]))return [a,b];
 for(const s of missing){const less=set.filter(x=>x!==s);if(works(less))set=less;}
 return set;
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
 const need=needed(activities,c,supplies);
 if(need.length)out.push({what:'supplies',value:need});
 if(grownAge(c)&&works({age:''}))out.push({what:'age'});
 if(c.place&&works({place:''}))out.push({what:'place'});
 return out;
}

const api={adultsFirst,eligible,pick,loosen,fuller,MAX_PARTS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Quick=api;
})(this);
