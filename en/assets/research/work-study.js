(()=>{
 'use strict';
 const groups={
  memory:[['base','none',"No memory"],['base','raw_experience',"Original experience"],['base','structured',"Structured experience"],['base','relevant',"Compact memory"]],
  matched:[['base','none',"Original base (reference)"],['teacher-731','none',"Teacher SFT parent model"],['rl-matched-sft','none',"Parent model → Continue SFT"],['episodic-731','none',"Parent model → Episode RL"]],
  seeds:[['base','none',"Basic model"],['self-731','none','SFT / 731'],['self-947','none','SFT / 947'],['self-1201','none','SFT / 1201']]
 };
 const descriptions={memory:"Freezes the same base and does not update the weights. Relevant is a compact top-1 memory with proven sources and is not equivalent to strict suitability filtering. 99/120 is the contextual conditional benefit, not the weight internalization benefit.",matched:"teacher-731 is the common parent checkpoint and has had 48 SFT updates. Both incremental branches have 7 updates, 535,322 processing tokens, and optimized seed 731; they do not include parent training, nor do they represent equal GPU time/FLOPs including all costs such as rollout. RL Complete Episode REINFORCE class update for current strategy.",seeds:"The 475 self-generated successful samples come from the same collection snapshot and were trained with three optimized seeds; they are not three independent data collections. None of the Test/OOD wins exceeded the current baseline."};
 const strengths={memory:"Freeze Base/Context Conditional Comparison/Exploratory Comparison",matched:"Exploratory / single optimization seed 731 / teacher SFT warm start",seeds:"Three optimized seeds / share one collection / no improvement observed in this round"};
 const byId=id=>document.getElementById(id);
 const buttons=[...document.querySelectorAll('[data-branch],[data-split]')];
 let branch='memory',split='test',rows=[];
 const percent=row=>(Number(row.win_rate)*100).toFixed(1)+'%';
 const total=row=>row.victories+"/en/"+row.episodes;
 function find(name,mode='none'){const row=rows.find(r=>r.split===split&&r.name===name&&r.mode===mode);if(!row)throw Error("Missing freeze experiment row:"+split+"/en/"+name+"/en/"+mode);return row;}
 function render(){
  const selected=groups[branch].map(([name,mode,label])=>({row:find(name,mode),label}));
  const bars=byId('wr-bars'),table=byId('wr-table');bars.replaceChildren();table.replaceChildren();
  selected.forEach(({row,label})=>{
   const rate=Number(row.win_rate)*100,bar=document.createElement('div');bar.className='wr-bar-row';bar.dataset.name=row.name;
   const name=document.createElement('span');name.textContent=label;
   const track=document.createElement('div');track.className='wr-bar-track';const fill=document.createElement('div');fill.className='wr-bar-fill';fill.style.width=rate+'%';track.append(fill);
   const value=document.createElement('span');value.className='wr-bar-value';value.textContent=percent(row);bar.append(name,track,value);bars.append(bar);
   const tr=document.createElement('tr');tr.dataset.name=row.name;[label,total(row),percent(row)].forEach(text=>{const td=document.createElement('td');td.textContent=text;tr.append(td)});table.append(tr);
  });
  bars.setAttribute('aria-busy','false');bars.setAttribute('aria-label',split.toUpperCase()+" Mission success rate; see the table below for exact data");
  byId('wr-condition').textContent=descriptions[branch];byId('wr-strength').textContent=strengths[branch];
  byId('wr-scope').textContent=({memory:"Frozen Base",matched:"Parent model pairing/seed 731",seeds:"Shared collection/three optimized seeds"})[branch]+' / '+split.toUpperCase();
  byId('wr-lineage').hidden=branch!=='matched';
  const base=find('base');let finding;
  if(branch==='memory'){
   const compact=find('base','relevant');finding=`Compact memory ${total(compact)}（${percent(compact)}), no memory ${total(base)}（${percent(base)}). Poor ${((Number(compact.win_rate)-Number(base.win_rate))*100).toFixed(1)} percentage points, resulting from changes in contextual conditions, are not evidence of parameter internalization.`;
   if(split==='ood')finding+=" OOD is still a variation of the rules of the same game and does not represent cross-task generalization.";
  }else if(branch==='matched'){
   const parent=find('teacher-731'),sft=find('rl-matched-sft'),rl=find('episodic-731');finding=`Teacher-parent model ${total(parent)}; Starting from this parent model, continue SFT ${total(sft)}（${percent(sft)}), complete Episode RL ${total(rl)}（${percent(rl)}). RL relative pairing SFT difference ${((Number(rl.win_rate)-Number(sft.win_rate))*100).toFixed(1)} percentage points, covering only one training seed, not purely autonomous discovery.`;
  }else{finding=`Three self-generated SFT optimization seeds are ${total(find('self-731'))}（${percent(find('self-731'))}), and the baseline ${total(base)} Same. The three seeds share a collection snapshot, which cannot prove the equivalence of future tasks.`;}
  byId('wr-finding').textContent=finding;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.branch?b.dataset.branch===branch:b.dataset.split===split)));
 }
 function dataFailure(error){
  rows=[];document.querySelector('.wr-result-panel').hidden=true;byId('wr-lineage').hidden=true;byId('wr-strength').textContent="Data not loaded/experimental control not displayed";byId('wr-bars').replaceChildren();byId('wr-table').replaceChildren();byId('wr-bars').setAttribute('aria-busy','false');byId('wr-bars').setAttribute('aria-label',"Experimental data loading failed");byId('wr-data-error').hidden=false;
  byId('wr-finding').textContent="The experimental data is not loaded and the preset results are not displayed. Please try again or check the original evidence at the end of the page.";byId('wr-condition').textContent="Charts, tables, and conclusions all await the same frozen data.";buttons.forEach(b=>b.disabled=true);
 }
 async function loadResults(){
  byId('wr-data-error').hidden=true;buttons.forEach(b=>b.disabled=true);byId('wr-bars').setAttribute('aria-busy','true');byId('wr-retry').disabled=true;
  try{
   const response=await fetch("/en/assets/research/case-a-evidence.json");if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();
   if(!Array.isArray(data.rows)||!data.rows.length)throw Error("Lack of experimental data");
   rows=data.rows;
   for(const candidate of ['test','ood'])for(const group of Object.values(groups))for(const [name,mode] of group){
    const row=rows.find(r=>r.split===candidate&&r.name===name&&r.mode===mode);const n=candidate==='test'?120:48;
    if(!row||!Number.isFinite(Number(row.win_rate))||Number(row.episodes)!==n||!Number.isInteger(Number(row.victories))||Number(row.victories)<0||Number(row.victories)>n||Math.abs(Number(row.win_rate)-Number(row.victories)/n)>1e-8)throw Error("Incomplete or invalid frozen data");
   }
   render();document.querySelector('.wr-result-panel').hidden=false;buttons.forEach(b=>b.disabled=false);
  }catch(error){dataFailure(error)}finally{byId('wr-retry').disabled=false;}
 }
 buttons.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.branch)branch=b.dataset.branch;else split=b.dataset.split;try{render()}catch(error){dataFailure(error)}}));
 byId('wr-retry').addEventListener('click',loadResults);loadResults();
 // Local navigation: native keyboard behavior, current-section text and horizontal containment.
 const menu=document.querySelector('.wr-menu'),nav=byId('wr-mobile-nav');
 menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.hidden=!open;menu.querySelector('span').textContent=open?'−':'＋'});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!nav.hidden){nav.hidden=true;menu.setAttribute('aria-expanded','false');menu.querySelector('span').textContent='＋';menu.focus()}});
 const index=document.querySelector('.wr-index'),links=[...index.querySelectorAll('a')],sections=links.map(a=>document.querySelector(a.getAttribute('href')));let pending=false,current='';
 function trackSection(){pending=false;const edge=index.getBoundingClientRect().bottom+80;let active=sections[0];for(const section of sections){if(section.getBoundingClientRect().top<=edge)active=section;}
  if(!active||active.id===current)return;current=active.id;
  links.forEach(a=>{if(a.hash==='#'+current){a.setAttribute('aria-current','location');const r=a.getBoundingClientRect(),n=index.getBoundingClientRect();if(r.left<n.left||r.right>n.right)index.scrollLeft+=r.left-n.left-12;}else a.removeAttribute('aria-current')});
 }
 window.addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(trackSection)}},{passive:true});window.addEventListener('resize',trackSection);trackSection();
 document.querySelectorAll('[data-game]').forEach(button=>button.addEventListener('click',()=>{const game=button.dataset.game;document.querySelectorAll('[data-game]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===game)));document.querySelectorAll('[data-game-panel]').forEach(p=>p.hidden=p.dataset.gamePanel!==game)}));
 // Aggregate-only evidence browser. No synthetic intermediate states or playback controls.
 const select=byId('wr-rpg-condition');let gameplay;
 function renderBrowser(){
  const row=gameplay.rpg.rows.find(r=>r.name===select.value);if(!row)throw Error("Missing RPG summary");
  const state=row.end_state,fields=[["Model conditions",row.condition],["World / training seed",row.world_seed+' / 731'],["Evaluation window",row.game_minutes+" Game minutes / 10 days"],["Terminal Survival/Hunger",(state.alive?"survive":"Death")+' / '+state.hunger.estado],["End point money",row.end_money],["Final rations",row.end_portable_food_days+" days"],["End-point intragastric ration",state.hunger.diasEnEstomago+" days"],["Native perception increment",row.insight_pp+" percentage points"],["Observed consumption",row.observed_money_decreases],["Total number of actions performed",row.steps+"(aggregated, non-ability score)"]];
  const dl=byId('wr-browser-details');dl.replaceChildren();fields.forEach(([label,value])=>{const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;div.append(dt,dd);dl.append(div)});
  const names={esperar:"Waiting",contemplar:"Enlightenment",trabajar:"work",comprar_racion:"Buying grain"};
  byId('wr-browser-actions').textContent="Action count (without sequence):"+Object.entries(names).map(([key,label])=>label+' '+(row.actions[key]||0)+" times").join(' / ')+". Original action letters and step-by-step tool responses to be accessed.";
  byId('wr-browser-hash').textContent='Episode SHA-256: '+row.episode_sha256;
  byId('wr-browser-status').textContent="Current:"+row.condition+" / Archive endpoint summary / Non-step-by-step playback";
 }
 select.addEventListener('change',renderBrowser);
 fetch("/en/assets/research/gameplay-evidence.json").then(r=>{if(!r.ok)throw Error("Game summary loading failed");return r.json()}).then(data=>{
  if(!Array.isArray(data.rpg?.rows)||data.rpg.rows.length!==4||data.rpg.rows.some(r=>!r.end_state||!r.actions))throw Error("Missing endpoint record");
  gameplay=data;select.replaceChildren();data.rpg.rows.forEach(row=>{const option=document.createElement('option');option.value=row.name;option.textContent=row.condition;select.append(option)});select.disabled=false;renderBrowser();
 }).catch(()=>{byId('wr-browser-status').textContent="Game summary data failed to load; original step-by-step trajectory still needs to be accessed. You can download the footer JSON for verification, or refresh and try again.";select.disabled=true;});
})();
