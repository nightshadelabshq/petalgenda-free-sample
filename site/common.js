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
 // A heading for screen readers, so the card titles below it do not skip a level.
 target.insertAdjacentHTML('beforebegin','<h2 class="sr-only">Results</h2>');
 if(opts.search){note=document.createElement('p');note.className='quiet search-note';note.setAttribute('role','status');note.hidden=true;target.before(note);}
 const els=Object.entries(controls).map(([k,id])=>[k,document.getElementById(id)]);
 for(const [k,el] of els){const v=param(k);if(v!==null){el.value=v;if(el.tagName==='SELECT'&&el.selectedIndex<0)el.selectedIndex=0;}}
 // On phones the filters fold away, unless the address already sets one.
 const form=els[0][1].closest('form.filters');
 if(form&&!form.closest('details')){
  const box=document.createElement('details');box.className='filter-box no-print';box.innerHTML='<summary>Filters</summary>';form.before(box);box.append(form);
  const narrow=matchMedia('(max-width: 479.98px)'),set=()=>{box.open=!narrow.matches||[...Object.keys(controls),...(param('for')?[]:['ages','places'])].some(k=>param(k))};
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
  if(note){const r=f[opts.search]&&shown.length?rankSearch(shown,f[opts.search],noun,plural):{items:shown,note:''};shown=r.items;note.textContent=r.note;note.hidden=!r.note;
   if(r.plan){const a=document.createElement('a');a.href=r.plan;a.textContent=`Build a plan with the Emergency Button`;note.append(' ',a);}}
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
 // Arriving by a search or filtered link on a phone, start at the results. Back and reload keep their own place.
 const narrowArrival=matchMedia('(max-width: 479.98px)').matches&&!history.state&&!location.hash&&Object.keys(controls).some(k=>param(k));
 draw();
 if(narrowArrival)requestAnimationFrame(()=>{if(!scrollY){count.style.scrollMarginTop='12px';count.scrollIntoView({block:'start'})}});
 return draw;
}
// An age and a place chosen together must also go together (no adults-only filter at a school).
const together=f=>!f.age||!f.place||find(PG.places,f.place).ages.includes(f.age);
const mismatch=f=>`${placeName(f.place)} covers ${find(PG.places,f.place).ages.map(ageName).join(', ')} only, so nothing there is for ${ageName(f.age)}.`;
const agePlace=(x,f)=>together(f)&&(!f.age||x.ages.includes(f.age))&&(!f.place||x.places.includes(f.place));
// Everyday words people search for, mapped to the words the catalog uses.
const RIDDLE=['riddle','puzzle','clue'],DANCE=['dance','dancing','music','rhythm'];
const SAME={riddles:RIDDLE,puzzles:['puzzle','riddle'],dancing:DANCE,charades:['mime','act out','acting'],pictionary:['draw','drawing'],energizer:['movement','high energy','move'],energiser:['movement','high energy','move'],brain:['puzzle','riddle','quiz','memory'],trivia:['quiz','guess'],icebreaker:['name','get to know','introduc'],icebreakers:['name','get to know','introduc'],birthday:['party','parties','birthday'],seated:['seated','sit','chair'],dance:DANCE,riddle:RIDDLE,kid:['kids','children'],kids:['kids','children'],seniors:['senior','older adults'],craft:['craft','make and draw'],party:['party','parties'],parties:['party','parties'],teamwork:['team','office'],centre:['center'],centres:['center'],christmas:['christmas','winter','snow'],xmas:['christmas','winter','snow'],newyear:['new year'],halloween:['halloween','spooky','costume','pumpkin','autumn','monster','ghost','witch'],holiday:['holiday','christmas','winter','snow','new year'],exercise:['movement','stretch'],exercises:['movement','stretch'],teaser:['puzzle','riddle'],teasers:['puzzle','riddle'],sing:['sing','singing','song','chorus'],silent:['silent','mime','without speaking','without a word']};
// The words in a card, and the titles of what is inside an event, pack or kit.
const haystack=a=>[a.title,a.summary,a.say,name(PG.kinds,a.kind),...a.places.map(placeName),...(a.ages||[]).map(ageName),a.supplies?supplyText(a.supplies):'',...(a.parts||[]).map(id=>(activity(id)||{}).title),...(a.contents||[]).map(c=>c.title),...(a.prints||[]).map(p=>p.name),...(a.inBox||[])].join(' ').toLowerCase();
// A typed word must start a word in the text, so "art" does not match "party". A few short words must be the whole word, so "eve" does not match "every".
const WHOLE=['eve','tea','ant','car','pie','pet','sing','after','no','not','st'];
const wordStart=(text,s)=>new RegExp('(^|[^a-z0-9])'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(WHOLE.includes(s)?'s?($|[^a-z0-9])':'')).test(text);
// Ages typed as numbers, school grades or everyday words become "age:" words.
const groupOf=n=>PG.ages.find(a=>{const [lo,hi]=a.range.split(/\D+/);return n>=+lo&&n<=(hi?+hi:999)});
const ageWord=(lo,hi=lo)=>{const ids=PG.ages.filter(a=>{const [from,to]=a.range.split(/\D+/);return +lo<=(to?+to:999)&&+hi>=+from}).map(a=>a.id);return ids.length?` age:${ids.join('|')} `:' '};
// Grade 1 starts at about six years old.
const grade=n=>{const g=groupOf(+n+5);return g?` age:${g.id} `:' '};
const NUMBERS=['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const GRADES=['first','second','third','fourth','fifth','sixth','seventh','eighth'];
const RANGE='(\\d{1,2})(?:\\s*(?:-|–|to|and)\\s*(\\d{1,2}))?';
const YEARS=new RegExp(`\\b${RANGE}[- ]?(?:(?:years?|yrs?)[- ]?olds?(?:['’]s)?|yos?)\\b`,'g'),AGES=new RegExp(`\\bages?[- ]+${RANGE}\\b`,'g');
const PUNCTUATION=/[,;!?()"“”]|\.(?=\s|$)|\+(?=\s|$)/g;
function plain(q){
 return String(q||'').toLowerCase().replace(/(\d),(?=\d{3}\b)/g,'$1')
  .replace(/\b(?:college|university|medical|med|law|nursing|grad(?:uate)?)(?:[- ]aged?)?[- ](?:students?|kids|freshm[ae]n)\b|\bunder[- ]?grad(?:uate)?s?\b/g,' age:adults ')
  .replace(new RegExp(`\\b(${NUMBERS.join('|')})(?=[- ](?:years?|yrs?)[- ]?olds?)`,'g'),(t,w)=>NUMBERS.indexOf(w)+1).replace(/\bgrown[- ]?ups?\b/g,' adults ')
  .replace(/\bstudents?[- ](?=retreats?\b|off[- ]?sites?\b)/g,' age:kids|tweens|teens ')
  // "under 5s", "over 60s" and "55+" are ages; "under 20 minutes" and "over 30 people" are not.
  .replace(/\bunder[- ]?(\d{1,2})(?:[’']?s)?\b(?!\s*(?:minutes?|mins?|people|persons|players|guests))/g,(t,n)=>ageWord(1,n-1))
  .replace(/\bover[- ]?(\d{2})(?:[’']?s)?\b(?!\s*(?:minutes?|mins?|people|persons|players|guests))/g,(t,n)=>ageWord(n,120))
  .replace(/\b(?:ages?d? +)(\d{1,2})\+(?![\w+])/g,(t,n)=>ageWord(n,120)).replace(/\b(\d{2})\+(?![\w+])/g,(t,n)=>ageWord(n,120))
  .replace(/team[- ]?building/g,'teamwork').replace(/\bice[- ]break/g,'icebreak')
  // "St Patrick's" is one name; "st" alone would match every word that starts that way.
  .replace(/\b(?:st\.?|saint)[- ]?(patrick|valentine)(?:[’']?s)?\b/g,'$1').replace(/\bsit(?:ting)?[- ]down\b/g,'seated')
  .replace(/\bnew[- ]?year(?:[’']?s)?(?:[- ](?:eve|day))?\b/g,' newyear ')
  .replace(new RegExp(`\\b(${GRADES.join('|')})[- ]grade(?:rs?)?\\b`,'g'),(t,w)=>grade(GRADES.indexOf(w)+1))
  .replace(/\b(\d{1,2})(?:st|nd|rd|th)?[- ]?grade(?:rs?)?\b/g,(t,n)=>grade(n)).replace(/\bgrade[- ]?(\d{1,2})\b/g,(t,n)=>grade(n))
  .replace(YEARS,(t,a,b)=>ageWord(a,b)).replace(AGES,(t,a,b)=>ageWord(a,b))
  // "5th birthday" is an age; "4th of July" is not.
  .replace(/\b(\d{1,3})(?:st|nd|rd|th)?[- ]?(?=(?:birthday|bday)s?\b)/g,(t,n)=>ageWord(n))
  .replace(/\b(?:toddlers?|pre[- ]?school(?:ers?)?|pre-k|early years)\b/g,' age:early ').replace(/(?<![:|])\bteen(?:ager)?s?\b/g,' age:teens ').replace(/(?<![:|])\btweens?\b/g,' age:tweens ').replace(/\b(?:older adults|elderly)\b/g,' age:seniors ')
  .replace(/\bmiddle[- ]school(?:ers?)?\b/g,' age:tweens school ').replace(/\bhigh[- ]school(?:ers?)?\b/g,' age:teens school ').replace(/\b(?:elementary|primary)[- ]school\b/g,' age:kids school ')
  .replace(/\bbdays?\b/g,'birthday').replace(/\byouth(?: (?:group|club))?\b/g,' age:tweens|teens ')
  // Punctuation is not part of a word: "seniors," is "seniors".
  .replace(PUNCTUATION,' ');
}
const meant=w=>w.startsWith('age:')?w.slice(4).split('|').map(id=>ageName(id).toLowerCase()):SAME[w]||[w];
// Every typed word must be found, by itself or by an everyday equivalent. "game night" alone means any game.
const searchHit=(text,q)=>terms(q).every(w=>meant(w).some(s=>wordStart(text,s)));
const textMatch=(a,q)=>searchHit(haystack(a),q);
const fitsPeople=(x,n)=>{const p=Math.floor(Number(n));return !(p>0)||(p>=x.min&&p<=x.max)};
// Words that ask for something that works inside, whatever the weather.
const INSIDE=/\b(?:(?:rainy|wet)(?:[- ](?:days?|weather|play))?|rain[- ](?:days?|play)|bad weather|indoors?)\b/g;
// Words that say nothing about what to look for.
const SKIP=['game','games','night','activity','activities','a','an','the','for','event','events','afternoon','idea','ideas','our','my','we','us','i','of','with','and','or','to','at','in','on','some','something','need','want','please','fun','group','people','staff','community','communities','kit','kits','today','tonight','tomorrow','quick','short','filler','time','along','about','under','less','than','just','resident','residents','employee','employees','company','lunch','break','recess','after','club','church','scout','scouts','day','week','weekend','monday','tuesday','wednesday','thursday','friday','saturday','sunday','mondays','tuesdays','wednesdays','thursdays','fridays','saturdays','sundays'];
const CONTEXT=['company','lunch','break','recess','after','club','church','scout','scouts'];
const terms=q=>plain(q).split(/\s+/).filter(w=>w&&!SKIP.includes(w));
// Only what says it is for outdoors, with no indoor way to do it.
const worksInside=a=>{const t=[a.title,a.summary,a.setup].join(' ');return !/outdoor/i.test(t)||/indoor|open window/i.test(t)};
// Words that name a kind of place narrow the list to that place.
const PLACE_WORDS={kindergarten:/\bkindergart(?:e?ner|en)s?\b/g,senior:/\b(?:senior[- ](?:cent(?:er|re)s?|living|homes?)|(?:care|nursing|retirement)[- ]homes?|assisted[- ]living)\b/g,school:/\b(?:schools?|classrooms?)\b/g,camp:/\bcamps?\b/g,venue:/\b(?:bars?|pubs?|venues?|brewery|breweries|taprooms?)\b/g,apartment:/\bapartments?(?:[- ](?:communit(?:y|ies)|buildings?|complex))?\b/g,office:/\b(?:offices?|workplaces?|co-?workers?|colleagues|off[- ]?sites?|retreats?)\b/g,party:/\b(?:party|parties)\b/g};
// Needs no one here has tested the activities for. The answer says so, and never picks them as "suitable".
const CARE=/\b(?:dementia(?:[- ]friendly)?|alzheimer(?:[’']?s)?|memory[- ](?:care|loss)|wheel[- ]?chairs?(?:[- ](?:accessible|users?|friendly))?|(?:low|limited|reduced)[- ]mobility|accessib(?:le|ility)|disabilit(?:y|ies)|disabled|autis(?:m|tic)(?:[- ]friendly)?|sensory(?:[- ]friendly)?|(?:hard of hearing|hearing[- ](?:impaired|loss)|deaf)|(?:visually[- ]impaired|low[- ]vision|blind)(?![- ]?fold)|anxiety|adhd)\b/g;
// Care words about moving: the list narrows to what is described as seated.
const SEATED_CARE=/wheel|mobility/,SEATED=/\bseated\b|\bsitting\b/i;
const partsOf=x=>x.parts?x.parts.map(activity).filter(Boolean):[x];
const describedSeated=x=>SEATED.test(`${x.title} ${x.summary}`);
const energyIs=(x,e)=>partsOf(x).every(a=>a.energy===e);
const usesSupply=(x,id)=>(x.supplies||[]).includes(id);
const NO_SUPPLY=[['paper','paper'],['(?:pens?|pencils?|crayons?)','pens'],['tape','tape'],['cups?','cups'],['chairs?','chairs'],['(?:scarf|scarves)','scarf'],['balls?','ball']];
// A query is split into limits (place, age, time, group size, indoors and the like) and words to look for.
function readQuery(q,plural='activities'){
 let text=String(q||'').toLowerCase().replace(/’/g,"'"),minutes=0,people=0;
 const limits=[],extra=[],soft=[];
 const take=(re,fn)=>{text=text.replace(re,(...m)=>{fn(...m);return ' '})};
 const limit=(label,fits)=>{if(!limits.some(l=>l[0]===label))limits.push([label,fits])};
 const note=t=>{if(!extra.includes(t))extra.push(t)};
 let care='',seatedCare=false;
 // "20+ students", "group of 20+" and "15+ minutes" are counts and times, not ages. "for 55+" is an age; "for 30+" is a head count.
 // "18+" and "21+" are always ages. "65+ residents" and "13+ kids" are ages too; "30+ kids" is a head count.
 const isAge=(n,noun)=>n===18||n===21||(/^(?:students?|campers|teenagers)$/.test(noun)?false:/^(?:kids|children)$/.test(noun)?n<18:n>=50&&n<100);
 text=text.replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/\b(\d{1,3})\+(?=\s*(?:minutes?|mins?|people|persons|players|guests)\b)/g,'$1')
  .replace(/\b(\d{1,3})\+(?=\s*(students?|kids|children|campers|employees|residents)\b)/g,(t,n,noun)=>isAge(+n,noun)?t:n)
  .replace(/\b(group of \d{1,3})\+/g,'$1').replace(/\bfor (\d{1,3})\+/g,(t,n)=>isAge(+n,'')?` ${n}+`:`for ${n}`)
  .replace(/\b(?:group|team|class|crowd|audience) of (\d{1,3})\b(?!\s*(?:to\b|-|year))/g,(t,n)=>{people=+n;return ' '});
 // Among equally good trivia results, the ones written for grown-ups come first.
 if(/\btrivia\b/.test(text))soft.push('adults');
 take(CARE,t=>{care=care||t;seatedCare=seatedCare||SEATED_CARE.test(t)});
 if(care){
  note(`Petalgenda has not tested or rated anything here for “${care}” or any other health or access need.${seatedCare?' These are described as seated.':''} Read each one and judge for your group.`);
  if(seatedCare)limit('described as seated',describedSeated);
  text=text.replace(/\bfriendly\b/g,' ');
 }
 const inside=text.search(INSIDE)>=0;
 text=text.replace(INSIDE,' ');
 take(/\bchair[- ](?:exercises?|workouts?|fitness|yoga|movement|games?)\b|\bseated[- ](?:exercises?|movement)\b/g,()=>{limit('movement',x=>partsOf(x).some(a=>a.kind==='movement'));limit('described as seated',describedSeated);note('These are gentle movement games described as seated, not an exercise programme.')});
 take(/\b(?:no|without|zero)[- ](?:supplies|materials|equipment|props|prep(?:aration)?)\b|\bnothing (?:needed|to (?:buy|bring|gather|prepare))\b/g,t=>{limit('no supplies',x=>!(x.supplies||[]).length);if(/prep/.test(t))note('These need no supplies. Each still has a short setup line to read first.')});
 // "no pens or paper" rules out both, and "no writing" means no pens and no paper.
 const things=NO_SUPPLY.map(([w])=>w).join('|');
 text=text.replace(/\b(?:no|without|nothing to)[- ]writ(?:e|ing)\b/g,' no pens no paper ');
 // "no pens, paper or tape" rules out all three, so repeat until nothing more changes.
 const list=new RegExp(`\\b(no|without)[- ](${things})(?:\\s*,\\s*(?:(?:or|and|nor)\\s+)?|\\s+(?:or|and|nor)\\s+)(?=(?:${things})\\b)`,'g');
 for(let before='';before!==text;){before=text;text=text.replace(list,'$1 $2 $1 ');}
 for(const [word,id] of NO_SUPPLY)take(new RegExp(`\\b(?:no|without)[- ](?:${word})\\b`,'g'),()=>limit(`no ${id==='scarf'?'scarves':id==='pens'?'pens':id}`,x=>!usesSupply(x,id)));
 take(/\b(?:no|nothing to)[- ]print(?:ing)?\b/g,()=>note('Activities run from the screen; the Supplies line says what to gather.'));
 take(/\b(?:virtual|remote(?:[- ](?:workers?|teams?|staff))?|online|zoom)\b(?![- ]control)/g,()=>note('These are written for people in the same room, not for video calls.'));
 take(/\b(?:large|big|huge)[- ](?:groups?|crowds?)\b/g,()=>limit('groups of 30 or more',x=>x.max>=30));
 take(/\bsmall[- ]groups?\b/g,()=>limit('groups of 4',x=>fitsPeople(x,4)));
 take(/\b(?:quiet|calm(?:ing)?|low[- ]energy)\b/g,()=>{limit('low energy',x=>energyIs(x,'low'));note(`Showing low-energy ${plural}. Low energy does not always mean silent.`);soft.push('quiet','calm')});
 take(/\b(?:(?:high|lots of)[- ]energy|energetic|active|(?:get )?(?:the )?wiggles(?: out)?|burn (?:off )?energy)\b/g,()=>{limit('high energy',x=>partsOf(x).some(a=>a.energy==='high'));soft.push('move')});
 take(/\b(?:not|non|nothing|no)[- ]?competit(?:ive|ion)\b|\bno (?:scores?|scoring|winners?)\b|\bco-?operative\b/g,()=>limit('no team scores',x=>partsOf(x).every(a=>!a.scored)));
 take(/\bcompetitive\b|\bwith (?:team )?scores?\b/g,()=>limit('team scores',x=>partsOf(x).some(a=>a.scored)));
 text=text.replace(/\b(?:no|without)[- ](?:talking|speaking|words)\b|\bnon[- ]?verbal\b/g,' silent ');
 take(/\b(?:inter[- ]?generational|mixed[- ]ages?|all ages|family|families|grand(?:parents?|kids?|children)(?: (?:and|with) grand(?:parents?|kids?|children))?)\b/g,()=>limit('children and adults together',x=>x.ages.includes('kids')&&x.ages.some(a=>a==='adults'||a==='seniors')));
 text=text.replace(/\b(?:resident )?mixers?\b|\bnew (?:staff|hires?|employees?|starters?|neighbou?rs?|residents?|members?)\b/g,' icebreaker ')
  .replace(/\bnew (?:co-?workers?|colleagues)\b/g,' icebreaker office ').replace(/\bmeet[- ]and[- ]greet\b/g,' icebreaker ')
  .replace(/\bcamp[- ]?fires?\b/g,' camp ').replace(/\bescape[- ]rooms?\b/g,' puzzle ')
  .replace(/\bhappy hour\b/g,' bar ').replace(/\bdate night\b/g,' datenight ').replace(/\bbrain[- ](?=teaser)/g,' ');
 // An occasion suggests who is coming, unless the search already says.
 let usual=[];
 text=text.replace(/\b(?:baby|bridal|wedding)[- ](?:shower|reception|party)\b|\bweddings?\b/g,()=>{usual=['adults','seniors'];return ' party '})
  .replace(/\bsleep[- ]?overs?\b/g,()=>{usual=['kids','tweens','teens'];return ' party '});
 // Grown-up get-togethers nothing is written for by name: say so, and show what suits adults at a party.
 text=text.replace(/\b(?:(?:girls|guys|ladies|lads|couples|singles)'?[- ]night(?:[- ](?:in|out))?|couples|(?:family |school |class )?reunion|house[- ]?warming(?: party)?|(?:retirement|engagement|bachelor(?:ette)?|hen|stag)[- ](?:party|do)|resident social)\b/g,t=>{
  note(`Nothing here is written especially for “${t}”. These suit a get-together.`);
  if(!/family|school|class/.test(t))usual=['adults','seniors'];
  return ' party ';
 });
 text=text.replace(/\b(?:girl|boy|cub|brownie)[- ]scouts?(?: troop)?\b/g,()=>{usual=['kids','tweens'];return ' '});
 take(/\bboard[- ]games?\b/g,()=>note('There are no board games here. These run from the screen with little to set out.'));
 // "Game night" on its own usually means grown-ups; a stated age or "family" still wins.
 if(/\bgames? night\b/.test(text)){
  soft.push('night','game','quiz','bingo');
  if(!usual.length&&!limits.some(l=>l[0]==='children and adults together'))usual=['adults'];
 }
 take(/\bbrain[- ]breaks?\b/g,()=>{minutes=10});
 take(/\bhalf[- ](?:an[- ])?hour\b/g,()=>{minutes=30});
 take(/\b(?:an|one|1)[- ]hour\b/g,()=>{minutes=60});
 take(/\b(?:\d{1,3}\s*(?:-|–|to)\s*)?(\d{1,3})[- ]?(?:minutes?|mins?)\b/g,(t,n)=>{minutes=+n});
 take(/\b(\d{1,3})\+?[- ]?(?:people|persons|players|guests)\b/g,(t,n)=>{people=+n});
 // "for 50" and "30 kids" are head counts; "for 6 year olds" and "grade 3 kids" are not.
 take(/\bfor (\d{1,3})(?![\d-])(?!\s*(?:to\b|and\b)|[- ]?(?:years?|yrs?|yos?|st|nd|rd|th|grade)\b)/g,(t,n)=>{people=+n});
 text=text.replace(/(?<!(?:grade|ages?|-|–|to|and) *)\b(?<!(?:under|over) +)([1-9]\d{0,2}) (?=(?:(?:college|university|medical|med|law|nursing|grad|graduate|high[- ]school|middle[- ]school|elementary|senior|adult)[- ])?(?:kids|children|adults|seniors|teens|teenagers|students|campers|employees|residents|grown[- ]?ups|undergrads)\b)/g,(t,n)=>{people=+n;return ''});
 text=plain(text);
 // A retreat or offsite for children or a school is not an office event.
 if(/\bage:(?:early|kids|tweens|teens)|\b(?:kids?|children|youth|schools?|camps?|students?)\b/.test(text))text=text.replace(/\b(?:off[- ]?sites?|retreats?)\b/g,' ');
 const places=[];
 for(const [id,re] of Object.entries(PLACE_WORDS))take(re,()=>{if(!places.includes(id))places.push(id)});
 // "office party" or "bar party" means that place, not birthday-party places; at work or a bar it is for grown-ups.
 let adultsOnly=false;
 if(places.length>1&&places.includes('party')){places.splice(places.indexOf('party'),1);soft.push('party');adultsOnly=places.some(p=>p==='office'||p==='venue');}
 const all=text.split(/\s+/).filter(w=>w&&!SKIP.includes(w));
 const ages=all.filter(w=>w.startsWith('age:')).flatMap(w=>w.slice(4).split('|'));
 if(adultsOnly&&!ages.length)ages.push('adults','seniors');
 let words=all.filter(w=>!w.startsWith('age:'));
 const grown=/^(?:adults?|grown-?ups?)$/;
 if(usual.length&&words.some(w=>grown.test(w))){ages.push('adults');words=words.filter(w=>!grown.test(w));}
 if(!ages.length&&!(usual.includes('adults')&&words.some(w=>/^(?:kids?|children)$/.test(w))))ages.push(...usual);
 // Offices and bars are for adults: say so instead of "no activity mentions kids".
 const young=a=>/^(?:early|kids|tweens|teens)$/.test(a);
 if(places.length&&places.every(p=>p==='office'||p==='venue')&&(ages.some(young)||words.some(w=>/^(?:kids?|children|youth)$/.test(w)))){
  note('Activities for offices and bars here are written for adults.');
  words=words.filter(w=>!/^(?:kids?|children|youth)$/.test(w));
  ages.splice(0,ages.length,...ages.filter(a=>!young(a)));
 }
 const minutesOf=x=>x.minutes??(x.parts?partsOf(x).reduce((n,a)=>n+a.minutes,0):Infinity);
 if(places.length)limits.push([places.map(placeName).join(' or '),x=>x.places.some(p=>places.includes(p))]);
 if(ages.length)limits.push([ages.map(ageName).join(' or '),x=>x.ages.some(a=>ages.includes(a))]);
 if(minutes)limits.push([`${minutes} minutes or less`,x=>minutesOf(x)<=minutes]);
 if(people)limits.push([`${people} people`,x=>fitsPeople(x,people)]);
 if(inside)limits.push(['indoors',worksInside]);
 const typed=text.split(/\s+/).filter(Boolean);
 if(!limits.length&&!care&&typed.every(w=>CONTEXT.includes(w))){
  if(typed.includes('recess'))limits.push(['Kids or Tweens',x=>x.ages.some(a=>a==='kids'||a==='tweens')]);
  else if(typed.includes('church'))note('No activity here is written for churches. Read each one and judge for your group.');
  else words=typed;
 }
 return {words,limits,inside,extra,soft,care,minutes,people,ages,places,minutesOf};
}
// A word in the title counts most, then the kind and summary, then the tags (places, ages, supplies).
function wordScore(a,w){
 const fields=[[a.title,100],[name(PG.kinds,a.kind),30],[a.summary,20],[a.say,5],[haystack(a),1]];
 return Math.max(0,...meant(w).map(s=>{const hit=fields.find(([t])=>wordStart(String(t||'').toLowerCase(),s));// "trivia" means quizzes first; guessing games only after them.
  return hit?(w==='trivia'&&s==='guess'?hit[1]*.3:hit[1]+(s===w&&hit[1]>1?1:0)):0}));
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
 const {words,limits,inside,extra,soft,care,minutes,people,ages,places,minutesOf}=readQuery(q,plural),asked=q.trim(),notes=[...extra];
 let dropped=false;
 let pool=list;
 for(const [label,fits] of limits){
  const next=pool.filter(fits);
  if(next.length)pool=next;else dropped=true,notes.push(people>12&&label===`${people} people`?`No single ${noun} here takes ${people} people. Split into smaller groups.`:`No ${noun} here fits “${label}”, so that was left out.`);
 }
 if(!pool.every(x=>energyIs(x,'low'))){const i=notes.findIndex(n=>n.startsWith('Showing low-energy'));if(i>=0)notes.splice(i,1);}
 if(inside&&!dropped)notes.push(`Showing ${plural} that can run indoors.`);
 const scored=scoreAll(pool,words);
 // Words that became a limit still put the closest matches first.
 if(soft.length){const extraScore=new Map(scoreAll(pool,soft).map(r=>[r.x,r.score]));scored.sort((a,b)=>b.found-a.found||b.score-a.score||extraScore.get(b.x)-extraScore.get(a.x));}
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
 // A whole title typed out is the answer, with nothing to explain.
 const whole=list.find(x=>x.title.toLowerCase()===typed);
 if(whole){hits=[whole,...hits.filter(x=>x!==whole)];notes.length=0}
 // A longer slot than any one activity: offer a plan that strings several together.
 let plan='';
 if(noun==='activity'&&!care&&!whole&&!limits.some(([l])=>/energy|seated|movement|scores|together/.test(l))&&minutes&&hits.length&&hits.every(x=>minutesOf(x)<minutes)){
  notes.push(`None of these fills ${minutes} minutes on its own.`);
  plan='quick.html?'+new URLSearchParams(Object.entries({minutes,people,age:ages[0],place:places[0]}).filter(([,v])=>v));
 }
 return {items:hits,note:notes.join(' '),plan};
}
// Only what fits the whole query, best first. Used beside the activity results.
function exactMatches(list,q){
 const {words,limits,care,soft}=readQuery(q);
 // Nothing is put forward beside a health or access need.
 if(care||!words.length&&!limits.length)return [];
 const found=scoreAll(list.filter(x=>limits.every(([,fits])=>fits(x))),words).filter(r=>r.found===words.length);
 // A game night search puts events with "night" in the title first.
 if(soft.includes('night'))for(const r of found)r.score+=wordScore(r.x,'night');
 return found.sort((a,b)=>b.score-a.score);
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
