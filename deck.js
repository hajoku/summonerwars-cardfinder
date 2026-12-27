(async()=>{
const D=await fetch('data/cards.json?v=202612272007').then(r=>r.json());
const BY=Object.fromEntries(D.cards.map(c=>[c.n,c]));
let DECK={};
try{DECK=JSON.parse(localStorage.getItem('sw-deck')||'{}')||{};}catch(e){DECK={};}
const SP='start:';
for(const k of Object.keys(DECK)){
  const rn=(D.renamed||{})[k];if(rn&&BY[rn]&&DECK[k]>0){DECK[rn]=(DECK[rn]||0)+DECK[k];delete DECK[k];continue;}  // cards renamed to match the app
  if(k.startsWith(SP)&&BY[k.slice(SP.length)]&&DECK[k]>0){const n=k.slice(SP.length);DECK[n]=(DECK[n]||0)+DECK[k];}
  if(k.startsWith(SP)||!BY[k]||!(DECK[k]>0))delete DECK[k];
}
const saveDeck=()=>{try{localStorage.setItem('sw-deck',JSON.stringify(DECK));}catch(e){}};
saveDeck();
const cnt=name=>DECK[name]||0;
let mode='search';

const $=id=>document.getElementById(id);
const CLS={Unit:['Summoner Unit','Champion Unit','Common Unit'],Event:['Standard Event','Epic Event']};
const PH=['Summon Phase','Move Phase','Build Phase','Attack Phase','Magic Phase','Any Phase'];
const st={kind:'Unit',sy:new Set(),cls:new Set(),ph:new Set(),g:new Set(),struct:'',mr:'',kw:new Set(),kwm:''};
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
$('symChips').innerHTML=D.syms.map(s=>`<button type="button" class="sym" data-s="${s}" aria-pressed="false" aria-label="${s}" title="${s}"><img src="img/symbols/${s}.png" alt=""></button>`).join('');
const chipHtml=a=>a.map(s=>`<button type="button" class="chip" data-s="${s}" aria-pressed="false">${s.replace(' Phase','')}</button>`).join('');
$('ph').innerHTML=chipHtml(PH);
function setKind(k){st.kind=k;st.cls.clear();st.ph.clear();st.g.clear();st.mr='';$('cls').innerHTML=chipHtml(CLS[k]);
  $('grps').innerHTML=D.gorder[k].map(g=>`<button type="button" class="chip" data-s="${g}" aria-pressed="false" title="${esc(D.groups[k][g].join(', '))}">${g}</button>`).join('');
  $('grpLbl').textContent=k==='Unit'?'Ability groups':'Effect groups';$('grpHint').textContent=k==='Unit'?'Hover a group to see its abilities.':'Hover a group to see its events.';$('grpN').textContent='';
  $('ph').querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed','false'));
  $('mr').querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',i===0));
  if(k==='Event'){$('strMin').value='';$('strMax').value='';if($('sort').value==='str')$('sort').value='n';}
  document.querySelectorAll('[data-for]').forEach(el=>el.hidden=el.dataset.for!==k);
  $('kind').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===k));
  $('q').placeholder=k==='Unit'?'Name, ability, text …':'Name, effect text …';}
setKind('Unit');
// owned factions (personal setting, stored on the device)
let UNOWNED=new Set();try{UNOWNED=new Set(JSON.parse(localStorage.getItem('sw-unowned')||'[]'));}catch(e){}
$('own').innerHTML=D.facs.map(f=>`<button type="button" class="chip" data-f="${esc(f)}" aria-pressed="${!UNOWNED.has(f)}">${esc(f)}</button>`).join('');
function ownSync(){
  try{localStorage.setItem('sw-unowned',JSON.stringify([...UNOWNED]));}catch(e){}
  $('own').querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',!UNOWNED.has(b.dataset.f)));
  $('ownN').textContent=UNOWNED.size?`(${D.facs.length-UNOWNED.size}/${D.facs.length})`:'';
}
ownSync();
$('own').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;const f=b.dataset.f;UNOWNED.has(f)?UNOWNED.delete(f):UNOWNED.add(f);ownSync();render();});
$('ownAll').addEventListener('click',()=>{UNOWNED.clear();ownSync();render();});
$('ownNone').addEventListener('click',()=>{UNOWNED=new Set(D.facs);ownSync();render();});
function toggle(set,btn){const v=btn.dataset.s;set.has(v)?set.delete(v):set.add(v);btn.setAttribute('aria-pressed',set.has(v));$('symChips').classList.toggle('none',st.sy.size===0);render();}
$('symChips').addEventListener('click',e=>{const b=e.target.closest('.sym');if(b)toggle(st.sy,b);});
$('cls').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b)toggle(st.cls,b);});
$('ph').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b)toggle(st.ph,b);});
$('grps').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b){toggle(st.g,b);$('grpN').textContent=st.g.size?`(${st.g.size})`:'';}});
$('kind').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.v!==st.kind){setKind(b.dataset.v);render();}});
// keywords: words from card names that other cards refer to (in the name and/or mentioned in the text)
$('kws').innerHTML=chipHtml(D.keywords||[]);
$('kws').querySelectorAll('.chip').forEach(b=>{const k=b.dataset.s,nn=D.cards.filter(c=>(c.kn||[]).includes(k)).length,nm=D.cards.filter(c=>(c.km||[]).includes(k)).length;b.title=`${nn} with “${k}” in the name, ${nm} mentioning it`;});
$('kws').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b){toggle(st.kw,b);$('kwN').textContent=st.kw.size?`(${st.kw.size})`:'';}});
$('kwm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.kwm=b.dataset.v;$('kwm').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));render();});
$('mr').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.mr=b.dataset.v;$('mr').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));render();});
$('struct').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.struct=b.dataset.v;$('struct').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));render();});
['q','sort','costMin','costMax','strMin','strMax','hpMin','hpMax'].forEach(id=>$(id).addEventListener('input',()=>render()));
$('reset').addEventListener('click',()=>{st.sy.clear();st.struct='';st.kw.clear();st.kwm='';$('kwN').textContent='';$('kwm').querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',i===0));setKind(st.kind);
  document.querySelectorAll('.sym,.chip').forEach(c=>c.setAttribute('aria-pressed','false'));$('symChips').classList.add('none');
  $('struct').querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',i===0));
  ['q','costMin','costMax','strMin','strMax','hpMin','hpMax'].forEach(id=>$(id).value='');render();});
const n=id=>{const v=$(id).value.trim();return v===''?null:Number(v);};
function inRange(v,lo,hi){if(lo===null&&hi===null)return true;if(v===null||v===undefined)return false;return (lo===null||v>=lo)&&(hi===null||v<=hi);}
let limit=60, view='list';
try{view=localStorage.getItem('sw-view')||'list';}catch(e){}
function setView(v){view=v;$('view').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===v));try{localStorage.setItem('sw-view',v);}catch(e){}}
setView(view);
$('view').addEventListener('click',e=>{const b=e.target.closest('button');if(b){setView(b.dataset.v);render(false);}});
$('list').addEventListener('click',e=>{const h=e.target.closest('th[data-k]');if(h){$('sort').value=h.dataset.k;render(false);}});
function sortCards(r){const key=$('sort').value,num=['cost','str','hp'].includes(key);
  return r.sort((a,b)=>{if(num){const x=a[key]??-1,y=b[key]??-1;if(x!==y)return y-x;}else if(key==='f'&&a.f!==b.f)return a.f.localeCompare(b.f);return a.n.localeCompare(b.n);});}
function render(reset=true){
  if(mode==='deck'){renderDeck();return;}
  syncUrl();
  if(reset)limit=60;
  const q=$('q').value.trim().toLowerCase(), key=$('sort').value;
  const cm=n('costMin'),cM=n('costMax'),sm=n('strMin'),sM=n('strMax'),hm=n('hpMin'),hM=n('hpMax');
  const r=D.cards.filter(c=>{
    if(c.t!==st.kind)return false;
    if(st.cls.size&&!st.cls.has(c.cls))return false;
    if(st.ph.size&&!st.ph.has(c.ph))return false;
    if(st.mr&&c.mr!==st.mr)return false;
    if(st.g.size&&!c.g.some(x=>st.g.has(x)))return false;
    if(st.kw.size&&!((st.kwm!=='text'&&(c.kn||[]).some(k=>st.kw.has(k)))||(st.kwm!=='name'&&(c.km||[]).some(k=>st.kw.has(k)))))return false;
    if(st.struct!==''&&c.st!==(st.struct==='1'))return false;
    if(UNOWNED.has(c.f))return false;
    if(st.sy.size&&!c.sy.some(s=>st.sy.has(s)))return false;
    if(!inRange(c.cost,cm,cM)||!inRange(c.hp,hm,hM)||!inRange(c.str,sm,sM))return false;
    if(q&&!(c.n+' '+c.f+' '+c.tx+' '+c.cls+' '+(c.ph||'')).toLowerCase().includes(q))return false;
    return true;});
  sortCards(r);
  const tot=D.cards.filter(c=>c.t===st.kind).length, word=st.kind==='Unit'?'units':'events';
  const txt=`${r.length} of ${tot} ${word}`;$('count').textContent=txt;$('count2').textContent=txt;
  const shown=r.slice(0,limit);
  $('list').innerHTML=shown.length?(view==='table'?table(shown):shown.map(c=>card(c)).join(''))+(r.length>limit?`<button class="more" type="button" id="more">Show ${r.length-limit} more</button>`:''):`<div class="empty">No card matches these filters. Loosen a filter or reset them.</div>`;
  const m=$('more');if(m)m.onclick=()=>{limit+=100;render(false);};
}
const dice=s=>s.replace(/\[(special|melee|ranged)\]/g,'<img class="die" src="img/icons/die_$1.png" alt="$1" title="$1">');
// a faction usually has one epic event (2 copies); some have two different ones (1 copy each)
const epicsOf=f=>D.cards.filter(x=>x.cls==='Epic Event'&&x.f===f);
const epicOk=(own,EP)=>own.length>0&&EP.length===own.length&&EP.every(c=>own.includes(c)&&DECK[c.n]===2/own.length);
function fmt(c){return dice(esc(c.tx)).split(' // ').map(p=>{const m=p.match(/^([^.]{2,32})\. (.*)$/);return c.t==='Unit'&&m?`<span class="ab">${m[1]}${/[!?]$/.test(m[1])?'':'.'}</span> ${m[2]}`:p;}).join('<br>');}
function abNames(c){return c.tx.split(' // ').map(p=>{const i=p.indexOf('. ');const nm=i>0&&i<34?p.slice(0,i):p;return `<span title="${esc(p)}">${esc(nm)}</span>`;}).join(', ');}
function table(rows,kind=st.kind,pre=''){
  const U=kind==='Unit', key=$('sort').value;
  const cols=U?[['Name','n'],['Faction','f'],['Class'],['Struct.'],['Cost','cost'],['Life','hp'],['Str.','str'],['Attack'],['Symbols'],['Abilities']]
              :[['Name','n'],['Faction','f'],['Class'],['Struct.'],['Cost','cost'],['Life','hp'],['Phase'],['Symbols'],['Effect']];
  cols.unshift(['Deck']);
  const head=cols.map(([l,k])=>k?`<th class="s${k===key?' on':''}" data-k="${k}" scope="col">${l}</th>`:`<th scope="col">${l}</th>`).join('');
  const v=x=>x===null||x===undefined?'':x;
  const body=rows.map(c=>{
    const sy=c.sy.map(s=>`<img src="img/symbols/${s}.png" alt="${s}" title="${s}">`).join('');
    const common=`<td class="nm">${esc(c.n)}</td><td class="fa">${esc(c.f)}</td><td class="cl">${c.c}</td><td class="ctr">${c.st?'<span class="yes">✓</span>':''}</td><td class="num">${v(c.cost)}</td><td class="num">${v(c.hp)}</td>`;
    return `<tr data-card="${esc(pre+c.n)}"${cnt(pre+c.n)?' class="indeck"':''}><td class="dkc">${ctl(c,pre)}</td>`+common+(U?`<td class="num">${v(c.str)}</td><td>${c.mr}</td>`:`<td class="cl">${esc((c.ph||'').replace(' Phase',''))}</td>`)+`<td class="sy">${sy}</td>`+`<td class="tx">${fmt(c)}</td></tr>`;}).join('');
  return `<div class="tbl"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function ctl(c,pre=''){const key=pre+c.n,k=cnt(key);return `<div class="dk${k?' on':''}" data-n="${esc(key)}"><button type="button" class="dm" aria-label="Remove one ${esc(c.n)}"${k?'':' disabled'}>−</button><span class="dn" aria-live="polite">${k}</span><button type="button" class="dp" aria-label="Add one ${esc(c.n)}">+</button></div>`;}
function card(c,pre=''){
  const syms=c.sy.map(s=>`<img src="img/symbols/${s}.png" alt="${s}" title="${s}">`).join('');
  const stats=[];
  if(c.cost!==null)stats.push(`<span class="stat"><i>Cost</i>${c.cost}</span>`);
  if(c.hp!==null)stats.push(`<span class="stat"><i>Life</i>${c.hp}</span>`);
  if(c.str!==null)stats.push(`<span class="stat"><i>${c.mr==='Ranged'?'Ranged':'Melee'}</i>${c.str}</span>`);
  const tags=[];if(c.st)tags.push('Structure');if(c.lim)tags.push('Limited');if(c.ph)tags.push(c.ph);
  const tx=dice(esc(c.tx)).split(' // ').map(p=>{const m=p.match(/^([^.]{2,32})\. (.*)$/);return c.t==='Unit'&&m?`<span class="ab">${m[1]}${/[!?]$/.test(m[1])?'':'.'}</span> ${m[2]}`:p;}).join('<br>');
  return `<article class="card${cnt(pre+c.n)?' indeck':''}" data-card="${esc(pre+c.n)}"><div class="top"><div class="nm"><b>${esc(c.n)}</b><small>${esc(c.f)} · ${c.cls}</small></div><div class="syms">${syms}</div>${ctl(c,pre)}</div>
  <div class="stats">${stats.join('')}${tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div><p class="tx">${tx}</p></article>`;
}
// ---- deck ----
const ORDER=[['Summoner Unit','Summoner'],['Champion Unit','Champions'],['Common Unit','Commons'],['Epic Event','Epic Events'],['Standard Event','Standard Events']];
function change(key,d){
  const before=cnt(key), k=Math.max(0,before+d);
  setCount(key,k);
  // convenience: adding a summoner also adds its starting units and 2x its epic event (all removable)
  const c=BY[key];
  if(c.cls==='Summoner Unit'&&before===0&&k>0){
    const eps=epicsOf(c.f);
    eps.forEach(e=>{if(!cnt(e.n))setCount(e.n,2/eps.length);});
    (D.start[c.f]||[]).forEach(n=>setCount(n,cnt(n)+1));
  }
  badge();
  if(mode==='deck')renderDeck();
}
function setCount(key,k){
  if(k)DECK[key]=k;else delete DECK[key];
  saveDeck();
  document.querySelectorAll(`.dk[data-n="${CSS.escape(key)}"]`).forEach(el=>{
    el.classList.toggle('on',k>0);el.querySelector('.dn').textContent=k;el.querySelector('.dm').disabled=!k;});
  document.querySelectorAll(`[data-card="${CSS.escape(key)}"]`).forEach(el=>el.classList.toggle('indeck',k>0));
}
function total(){return Object.values(DECK).reduce((a,b)=>a+b,0);}
function badge(){$('deckN').textContent=total();}
function checks(cards){
  const out=[];const add=(ok,txt)=>out.push({ok,txt});
  const of=cls=>cards.filter(c=>c.cls===cls);
  const sum=a=>a.reduce((x,c)=>x+DECK[c.n],0);
  const S=of('Summoner Unit'), CH=of('Champion Unit'), CO=of('Common Unit'), EP=of('Epic Event'), SE=of('Standard Event');
  const ns=sum(S);
  add(ns===1, ns===1?`1 summoner (${S[0].n})`:`Exactly 1 summoner needed (has ${ns})`);
  const summ=ns===1?S[0]:null;
  const start=summ&&D.start[summ.f]||[];
  // starting units come on top of 3 champions + 16 commons and don't count toward the copy limits
  const stC=start.filter(n=>BY[n].cls==='Champion Unit'), stO=start.filter(n=>BY[n].cls==='Common Unit');
  const extra=n=>start.filter(x=>x===n).length;
  const plus=(k,l)=>k?` (${l} + ${k} starting unit${k>1?'s':''})`:'';
  if(summ){
    if(D.start[summ.f]){
      const miss=start.filter(n=>!cnt(n));
      add(!miss.length, miss.length?`Starting units missing: ${miss.join(', ')}`:`Starting units included: ${start.join(', ')}`);
    }else add(false,`Starting units for ${summ.f} are not in the data yet`);
  }
  const nc=sum(CH), wantC=3+stC.length;
  add(nc===wantC, nc===wantC?`${wantC} champions${plus(stC.length,3)}`:`Exactly ${wantC} champions needed${plus(stC.length,3)} (has ${nc})`);
  const dupC=CH.filter(c=>DECK[c.n]>1);
  add(!dupC.length, dupC.length?`Each champion only once, starting units included (${dupC.map(c=>c.n).join(', ')})`:'Each champion at most once');
  const no=sum(CO), want=16+stO.length;
  add(no===want, no===want?`${want} commons${plus(stO.length,16)}`:`Exactly ${want} commons needed${plus(stO.length,16)} (has ${no})`);
  const overC=CO.filter(c=>DECK[c.n]>4+extra(c.n));
  add(!overC.length, overC.length?`At most 4 copies per common, plus the starting unit (${overC.map(c=>c.n).join(', ')})`:'At most 4 copies per common (starting units extra)');
  const nst=sum(SE), overS=SE.filter(c=>DECK[c.n]>2);
  add(nst===6, nst===6?'6 standard events':`Exactly 6 standard events needed (has ${nst})`);
  add(!overS.length, overS.length?`At most 2 copies per standard event (${overS.map(c=>c.n).join(', ')})`:'At most 2 copies per standard event');
  const ne=sum(EP);
  if(summ){
    const own=epicsOf(summ.f),want=own.map(e=>`${2/own.length}× ${e.n}`).join(' + ')||'the summoner’s epic event';
    const ok=epicOk(own,EP);
    add(ok, ok?`${want} (epic event${own.length>1?'s':''} of ${summ.n})`:`Epic events must be ${want} (has ${ne}${EP.some(c=>!own.includes(c))?', including another faction’s epic':''})`);
    const sy=new Set(summ.sy);
    const bad=cards.filter(c=>c.cls!=='Summoner Unit'&&c.cls!=='Epic Event'&&!c.sy.some(s=>sy.has(s)));
    add(!bad.length, bad.length?`Cards without a matching deck symbol: ${bad.map(c=>c.n).join(', ')}`:'All cards share a deck symbol with the summoner');
  }else{
    add(ne===2,`Exactly 2 epic events needed (has ${ne})`);
    add(false,'Deck symbols and starting units can only be checked once a summoner is chosen');
  }
  // export needs only what the app derives from the faction: 1 summoner, 2x its epic event, its starting units
  let exportable=false;
  if(summ){
    exportable=epicOk(epicsOf(summ.f),EP)&&start.every(n=>cnt(n)>=1)&&!!D.start[summ.f];
  }
  return {list:out,legal:out.every(x=>x.ok),summ,exportable};
}
function renderDeck(){
  const cards=Object.keys(DECK).map(k=>BY[k]);
  const tot=total();
  const chk=checks(cards);
  $('deckTot').innerHTML=`${tot} cards <span class="legal ${chk.legal?'ok':'bad'}">${chk.legal?'✓ Legal deck':'✗ Not legal yet'}</span>`;
  lastChk=chk;$('exportDeck').hidden=!EXPORT_ON;$('exportHint').hidden=!EXPORT_ON||chk.exportable;$('exportDeck').disabled=!chk.exportable;
  const per=ORDER.map(([cls,l])=>[l,cards.filter(c=>c.cls===cls).reduce((a,c)=>a+DECK[c.n],0)]);
  $('deckSum').innerHTML=per.map(([l,n])=>`<span class="pill">${l} <b>${n}</b></span>`).join('');
  $('deckStats').hidden=!tot;if(tot)$('statBody').innerHTML=stats(cards,chk.summ);
  $('deckChecks').innerHTML=chk.list.map(x=>`<li class="${x.ok?'ok':'bad'}"><span aria-hidden="true">${x.ok?'✓':'✗'}</span> ${esc(x.txt)}</li>`).join('')+`<li class="info"><span aria-hidden="true">ℹ</span> Gates (one 10-life, three 5-life) are part of every deck and not listed here.</li>`;
  $('count2').textContent=tot===1?'1 card in deck':`${tot} cards in deck`;
  if(!tot){$('list').innerHTML=`<div class="empty">Your deck is empty. Switch to Search and use the + buttons to add cards.</div>`;return;}
  const rank=c=>ORDER.findIndex(([cls])=>cls===c.cls);
  const sec=(l,n,body)=>`<section class="dsec"><h3 class="dgh"><span>${l}</span><span>${n}</span></h3>${body}</section>`;
  let html='';
  const units=sortCards(cards.filter(c=>c.t==='Unit')).sort((a,b)=>rank(a)-rank(b));
  if(units.length)html+=sec('Units',units.reduce((a,c)=>a+DECK[c.n],0),view==='table'?table(units,'Unit'):units.map(c=>card(c)).join(''));
  const evs=sortCards(cards.filter(c=>c.t==='Event')).sort((a,b)=>rank(a)-rank(b));
  if(evs.length)html+=sec('Events',evs.reduce((a,c)=>a+DECK[c.n],0),view==='table'?table(evs,'Event'):evs.map(c=>card(c)).join(''));
  $('list').innerHTML=html;
}
function stats(cards,summ){
  // ALL: every copy in the deck (gates are never part of DECK). PILE: draw pile = without summoners and one copy of each starting unit.
  const ALL=[];for(const c of cards)for(let i=0;i<DECK[c.n];i++)ALL.push(c);
  const skip={};if(summ)(D.start[summ.f]||[]).forEach(n=>skip[n]=(skip[n]||0)+1);
  const PILE=ALL.filter(c=>{if(c.cls==='Summoner Unit')return false;if(skip[c.n]){skip[c.n]--;return false;}return true;});
  const U=PILE.filter(c=>c.t==='Unit'),E=PILE.filter(c=>c.t==='Event');
  const CB=PILE.filter(c=>typeof c.cost==='number'),LB=ALL.filter(c=>typeof c.hp==='number'),SB=ALL.filter(c=>c.t==='Unit'&&typeof c.str==='number');
  const avg=(a,k)=>{const v=a.filter(c=>typeof c[k]==='number');return v.length?(v.reduce((s,c)=>s+c[k],0)/v.length).toFixed(1):'–';};
  const sum=(a,k)=>a.reduce((s,c)=>s+(typeof c[k]==='number'?c[k]:0),0);
  let h='';
  const typ=c=>c.t==='Event'?'e':c.mr==='Ranged'?'r':'m';
  const chart=(title,sub,base,k,lo)=>{
    if(!base.length)return '';
    const vals=base.map(c=>c[k]);const a=Math.min(...vals),b=Math.max(...vals);
    const by=Array.from({length:b-a+1},()=>({m:0,r:0,e:0}));base.forEach(c=>by[c[k]-a][typ(c)]++);
    const top=Math.max(...by.map(x=>x.m+x.r+x.e)),px=n=>top?Math.round(n/top*80):0;
    const seg=(cl,n,l)=>n?`<span class="bar ${cl}" style="height:${px(n)}px" title="${n} ${l}"></span>`:'';
    const tot=vals.reduce((s,v)=>s+v,0);
    return `<div class="sgrp"><div class="stl">${title} <span>${sub}</span></div>
      <div class="curve${by.length>10?' dense':''}">${by.map((x,i)=>{const n=x.m+x.r+x.e;return `<div class="cb"><div class="bw"><span class="cn">${n||''}</span>${seg('e',x.e,'events')}${seg('r',x.r,'ranged')}${seg('m',x.m,'melee')}</div><span class="cl">${i+a}</span></div>`;}).join('')}</div>
      <div class="sline"><span>Ø <b>${(tot/vals.length).toFixed(1)}</b></span><span>Total <b>${tot}</b></span><span>Cards <b>${vals.length}</b></span></div></div>`;
  };
  if(ALL.length){
    const stc=ALL.filter(c=>c.st).length;
    h+=`<div class="legend"><span><i class="m"></i>Melee</span><span><i class="r"></i>Ranged</span><span><i class="e"></i>Events</span>${stc?`<span>Structures <b>${stc}</b></span>`:''}</div>`;
    h+=chart('Cost','(draw pile)',CB,'cost',0);
    h+=chart('Life','(incl. summoner &amp; structure events)',LB,'hp',1);
    h+=chart('Strength','(all units incl. summoner)',SB,'str',1);
  }
  if(E.length){
    const ph={};E.forEach(c=>{const k=(c.ph||'Other').replace(' Phase','');ph[k]=(ph[k]||0)+1;});
    h+=`<div class="sgrp"><div class="stl">Events by phase <span>(${E.length} events)</span></div><div class="sgrid">${Object.entries(ph).map(([k,n])=>`<span>${esc(k)} <b>${n}</b></span>`).join('')}</div></div>`;
  }
  return h||'<p class="hint">Add cards besides the summoner to see statistics.</p>';
}
// ---- share link & export ----
// Card codes are the app's own.
const EXPORT_ON=true;
let lastChk=null;
const BYID=Object.fromEntries(D.cards.map(c=>[c.id,c]));
const crank=c=>({'Summoner Unit':0,'Champion Unit':1,'Common Unit':2,'Epic Event':3,'Standard Event':4})[c.cls];
const byOrder=(a,b)=>crank(a)-crank(b)||a.id.localeCompare(b.id,undefined,{numeric:true});
let NAME='';try{NAME=localStorage.getItem('sw-name')||'';}catch(e){}
$('deckName').value=NAME;
$('deckName').addEventListener('input',e=>{NAME=e.target.value;try{localStorage.setItem('sw-name',NAME);}catch(e){}});
function encodeDeck(deck){
  return Object.keys(deck).map(n=>BY[n]).sort(byOrder).map(c=>c.id+(deck[c.n]>1?'x'+deck[c.n]:'')).join('.');
}
function decodeDeck(s){
  const out={};let bad=0;
  for(const part of (s||'').split('.')){
    const m=part.match(/^([a-z0-9-]+?)(?:x(\d+))?$/);
    if(!m||!BYID[m[1]]){if(part)bad++;continue;}
    const c=BYID[m[1]];out[c.n]=(out[c.n]||0)+Math.min(99,Number(m[2]||1));
  }
  return {deck:out,bad};
}
function showOut(label,text,dl){
  $('out').hidden=false;$('outLbl').textContent=label;$('outTxt').value=text;$('outMsg').textContent='';
  $('outDl').hidden=!dl;$('outDl').onclick=dl||null;
  $('outTxt').rows=Math.min(8,Math.max(2,Math.ceil(text.length/60)));
}
async function copyOut(){
  const v=$('outTxt').value;
  try{await navigator.clipboard.writeText(v);$('outMsg').textContent='Copied to clipboard.';}
  catch(e){$('outTxt').focus();$('outTxt').select();$('outMsg').textContent='Copy was blocked by the browser. The text is selected, copy it manually.';}
}
$('outCopy').addEventListener('click',copyOut);
$('outClose').addEventListener('click',()=>{$('out').hidden=true;});
$('shareDeck').addEventListener('click',()=>{
  if(!total()){showOut('Share link','Add cards first, then share the deck.');return;}
  const q=new URLSearchParams();q.set('deck',encodeDeck(DECK));if(NAME.trim())q.set('name',NAME.trim());
  const url=location.origin+location.pathname+'#'+q.toString();
  showOut('Share link (works for any deck, legal or not)',url);copyOut();
});
$('exportDeck').addEventListener('click',()=>{
  if(!EXPORT_ON||!lastChk||!lastChk.exportable)return;
  const summ=lastChk.summ, start=[...(D.start[summ.f]||[])];
  // the app's list is the draw pile: no summoner, no starting units, no 10-life gate; plus 3 five-life gates
  const pile={...DECK};delete pile[summ.n];
  start.forEach(n=>{pile[n]--;if(!pile[n])delete pile[n];});
  const codes=[];
  Object.keys(pile).map(n=>BY[n]).sort(byOrder).forEach(c=>{for(let i=0;i<pile[c.n];i++)codes.push(c.id);});
  codes.push('g1','g1','g1');
  const title=NAME.trim()||'New Deck';
  const json=JSON.stringify({title,deck:{faction:summ.f,deck:codes.join(' ')}});
  showOut('Export for the app (JSON)',json,()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    a.download=(title.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_')||'deck')+'.json';
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
  });
  copyOut();
});
// import a deck exported from the app
const ALIAS=D.codeAlias||{};
const cardByCode=code=>BYID[code]||(ALIAS[code]?BY[ALIAS[code]]:null);
function parseAppDeck(text){
  let o;
  try{o=JSON.parse(text.trim());}catch(e){throw new Error('This is not valid JSON. Paste the full text the app exported, starting with { and ending with }.');}
  const fac=o&&o.deck&&o.deck.faction, list=o&&o.deck&&o.deck.deck;
  if(typeof fac!=='string'||typeof list!=='string')throw new Error('The JSON needs a "deck" object with "faction" and "deck" fields, as the app exports it.');
  const summ=D.cards.find(c=>c.cls==='Summoner Unit'&&c.f.toLowerCase()===fac.trim().toLowerCase());
  if(!summ)throw new Error(`Unknown faction “${fac}”.`);
  const deck={[summ.n]:1};
  (D.start[summ.f]||[]).forEach(n=>deck[n]=(deck[n]||0)+1);
  const unknown=[];let gates=0;
  for(const code of list.trim().split(/\s+/).filter(Boolean)){
    if(/^g\d+$/.test(code)){gates++;continue;}
    const c=cardByCode(code);
    if(!c){unknown.push(code);continue;}
    deck[c.n]=(deck[c.n]||0)+1;
  }
  return {deck,title:typeof o.title==='string'?o.title:'',unknown,summ};
}
$('importDeck').addEventListener('click',()=>{$('out').hidden=true;$('imp').hidden=false;$('impMsg').textContent='Importing replaces your current deck.';$('impTxt').focus();});
$('impClose').addEventListener('click',()=>{$('imp').hidden=true;});
$('impGo').addEventListener('click',()=>{
  try{
    const r=parseAppDeck($('impTxt').value);
    applyDeck(r.deck,r.title);
    $('impTxt').value='';$('imp').hidden=true;
    renderDeck();
    if(r.unknown.length){$('out').hidden=false;$('outLbl').textContent='Import finished with warnings';$('outTxt').value=`Unknown card codes skipped: ${r.unknown.join(', ')}`;$('outDl').hidden=true;$('outMsg').textContent='';}
  }catch(e){$('impMsg').textContent=e.message;}
});
// faction starter decks (from the app)
$('starterSel').innerHTML+=Object.keys(D.starter||{}).map(f=>`<option>${esc(f)}</option>`).join('');
$('starterSel').addEventListener('change',e=>{$('loadStarter').disabled=!e.target.value;});
$('loadStarter').addEventListener('click',()=>{
  const f=$('starterSel').value;if(!f)return;
  if(total()&&!confirm(`Replace your current deck with the ${f} starter deck?`))return;
  const r=parseAppDeck(JSON.stringify({title:`${f} (starter)`,deck:{faction:f,deck:D.starter[f]}}));
  applyDeck(r.deck,r.title);renderDeck();
  $('starterSel').value='';$('loadStarter').disabled=true;
});
// opening a shared link
let pending=null;
function clearHash(){try{history.replaceState(null,'',location.pathname+location.search);}catch(e){location.hash='';}}
function applyDeck(deck,name){
  DECK={...deck};saveDeck();
  if(name!==undefined){NAME=name;$('deckName').value=name;try{localStorage.setItem('sw-name',name);}catch(e){}}
  badge();render(false);
}
function readHash(){
  const h=location.hash.replace(/^#/,'');if(!h)return;
  const q=new URLSearchParams(h);
  if(!q.has('deck')){if(SKEYS.some(k=>q.has(k))){applySearch(q);setMode('search');}return;}
  const {deck,bad}=decodeDeck(q.get('deck')),name=q.get('name')||'';
  clearHash();
  const n=Object.values(deck).reduce((a,b)=>a+b,0);
  if(!total()||encodeDeck(deck)===encodeDeck(DECK)){applyDeck(deck,name);setMode('deck');return;}
  pending={deck,name};
  $('incomingTxt').textContent=`This link contains a deck${name?` “${name}”`:''} with ${n} cards${bad?` (${bad} unknown card code${bad>1?'s':''} skipped)`:''}. Replace your current deck (${total()} cards)?`;
  $('incoming').hidden=false;
}
$('inReplace').addEventListener('click',()=>{if(pending){applyDeck(pending.deck,pending.name);pending=null;}$('incoming').hidden=true;setMode('deck');});
$('inKeep').addEventListener('click',()=>{pending=null;$('incoming').hidden=true;});
window.addEventListener('hashchange',readHash);
// ---- search state in the URL ----
let booting=true;
const SKEYS=['kind','q','sy','kw','kwm','cls','ph','g','struct','mr','cost','hp','str','sort','view'];
function searchParams(){
  const q=new URLSearchParams();
  const range=(a,b)=>{const x=$(a).value.trim(),y=$(b).value.trim();return x||y?`${x}-${y}`:'';};
  const put=(k,v)=>{if(v)q.set(k,v);};
  if(st.kind!=='Unit')q.set('kind','event');
  put('q',$('q').value.trim());
  put('sy',[...st.sy].join(','));
  put('cls',[...st.cls].map(c=>c.split(' ')[0].toLowerCase()).join(','));
  put('ph',[...st.ph].map(c=>c.split(' ')[0].toLowerCase()).join(','));
  put('g',[...st.g].join(','));
  put('kw',[...st.kw].join(','));put('kwm',st.kwm);
  put('struct',st.struct===''?'':st.struct==='1'?'yes':'no');
  put('mr',st.mr.toLowerCase());
  put('cost',range('costMin','costMax'));put('hp',range('hpMin','hpMax'));put('str',range('strMin','strMax'));
  if($('sort').value!=='n')q.set('sort',$('sort').value);
  if(view==='table')q.set('view','table');
  return q;
}
function syncUrl(){
  if(booting||mode!=='search')return;
  const s=searchParams().toString();
  try{history.replaceState(null,'',location.pathname+location.search+(s?'#'+s:''));}catch(e){}
}
function applySearch(q){
  setKind(q.get('kind')==='event'?'Event':'Unit');
  const list=k=>(q.get(k)||'').split(',').map(s=>s.trim()).filter(Boolean);
  const pick=(set,box,vals,match)=>{set.clear();$(box).querySelectorAll('[data-s]').forEach(b=>{const on=vals.some(v=>match(b.dataset.s,v));if(on)set.add(b.dataset.s);b.setAttribute('aria-pressed',on);});};
  const lc=s=>s.toLowerCase();
  pick(st.sy,'symChips',list('sy'),(s,v)=>lc(s)===lc(v));$('symChips').classList.toggle('none',!st.sy.size);
  pick(st.cls,'cls',list('cls'),(s,v)=>lc(s.split(' ')[0])===lc(v)||lc(s)===lc(v));
  pick(st.ph,'ph',list('ph'),(s,v)=>lc(s.split(' ')[0])===lc(v)||lc(s)===lc(v));
  pick(st.g,'grps',list('g'),(s,v)=>lc(s)===lc(v));
  $('grpN').textContent=st.g.size?`(${st.g.size})`:'';if(st.g.size)$('grpBox').open=true;
  pick(st.kw,'kws',list('kw'),(s,v)=>lc(s)===lc(v));$('kwN').textContent=st.kw.size?`(${st.kw.size})`:'';if(st.kw.size)$('kwBox').open=true;
  const seg=(id,val)=>{$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===val));};
  {const v=lc(q.get('kwm')||'');st.kwm=v==='name'||v==='text'?v:'';seg('kwm',st.kwm);}
  const s=q.get('struct');st.struct=s==='yes'?'1':s==='no'?'0':'';seg('struct',st.struct);
  const m=lc(q.get('mr')||'');st.mr=m==='melee'?'Melee':m==='ranged'?'Ranged':'';seg('mr',st.mr);
  $('q').value=q.get('q')||'';
  const rng=(k,a,b)=>{const [x='',y='']=(q.get(k)||'').split('-');$(a).value=/^\d+$/.test(x)?x:'';$(b).value=/^\d+$/.test(y)?y:'';};
  rng('cost','costMin','costMax');rng('hp','hpMin','hpMax');rng('str','strMin','strMax');
  const so=q.get('sort');$('sort').value=['f','cost','hp','str'].includes(so)?so:'n';
  setView(q.get('view')==='table'?'table':view);
}
$('shareSearch').addEventListener('click',async()=>{
  const url=location.origin+location.pathname+(searchParams().toString()?'#'+searchParams().toString():'');
  const msg=$('shareSearchMsg');
  try{await navigator.clipboard.writeText(url);msg.textContent='Link copied.';}
  catch(e){msg.innerHTML='';const i=document.createElement('input');i.value=url;i.readOnly=true;i.className='linkbox';msg.appendChild(i);i.focus();i.select();}
});
function setMode(m){mode=m;
  $('tabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===m));
  document.querySelector('.wrap').classList.toggle('deckmode',m==='deck');
  $('deckView').hidden=m!=='deck';
  document.querySelector('#sort option[value="str"]').hidden=m==='deck'?false:st.kind!=='Unit';
  render(false);
  try{localStorage.setItem('sw-mode',m);}catch(e){}
  if(m==='deck'&&!booting){try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.v!==mode)setMode(b.dataset.v);});
document.addEventListener('click',e=>{
  const p=e.target.closest('.dk .dp'),m=e.target.closest('.dk .dm');
  if(p||m){change((p||m).closest('.dk').dataset.n,p?1:-1);return;}
});
let armed=null;
$('clearDeck').addEventListener('click',()=>{
  const b=$('clearDeck');
  if(!total())return;
  if(!b.classList.contains('warn')){b.classList.add('warn');b.textContent='Tap again to clear';clearTimeout(armed);armed=setTimeout(()=>{b.classList.remove('warn');b.textContent='Clear deck';},3000);return;}
  clearTimeout(armed);b.classList.remove('warn');b.textContent='Clear deck';
  DECK={};saveDeck();badge();renderDeck();
});
badge();
render();
let m0='search';try{m0=localStorage.getItem('sw-mode')||'search';}catch(e){}
setMode(m0==='deck'?'deck':'search');
readHash();
booting=false;syncUrl();
})();
