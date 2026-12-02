(()=>{
 'use strict';
 const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';let data,step=1,exampleKey='response',position=0;
 const metrics={loss:"Total training loss",fixed_prefix_token_loss:"Fixed prefix Token Loss",value_token_loss:"Numeric Token Loss"};
 const explanations={goal_relevance:"How relevant an event is to a given goal is not equivalent to how much the character generally values that goal.",perceived_gain:"Subjectively perceived additional goal progress relative to a baseline.",perceived_cost:"A subjectively perceived additional hindrance or loss relative to a baseline.",expectancy_violation:"The degree to which an event violates existing expectations does not equal the objective rarity of the event.",claim_acceptance:"Endorsement of a given claim does not amount to fondness for the source or compliance with the requirement.",coping_potential:"The current subjective response judgment is not the objective winning rate.",engagement_readiness:"The preparation of an investment in a designated action does not mean that the action has taken place.",withdrawal_readiness:"The preparation to stop or withdraw from the action need not be complementary to the investment.",resistance_readiness:"Preparation to oppose external demands or arrangements, not just withdrawal."};
 function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
 function svgNode(tag,attrs,text){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!==undefined)e.textContent=text;return e;}
 function plot(svg,points,{label,yMax=1,xTicks,selected=0}){
  const width=Math.round(svg.getBoundingClientRect().width);if(width<10)return;
  const height=svg.id==='pk-training-chart'&&innerWidth>809?320:280,left=48,right=18,top=25,bottom=40;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('aria-label',label);svg.replaceChildren();
  const xs=points.map(p=>p.x),lo=Math.min(...xs),hi=Math.max(...xs);const x=v=>left+(v-lo)/(hi-lo||1)*(width-left-right),y=v=>height-bottom-v/yMax*(height-top-bottom);
  [0,.25,.5,.75,1].forEach(t=>{const yy=y(t*yMax);svg.append(svgNode('line',{x1:left,x2:width-right,y1:yy,y2:yy,stroke:'#e8e8e8'}));svg.append(svgNode('text',{x:left-10,y:yy+4,'text-anchor':'end',fill:'#666','font-size':11,'font-family':'Inter Display, sans-serif'},(t*yMax).toFixed(yMax<.1?3:2)))});
  (xTicks||xs).forEach(t=>svg.append(svgNode('text',{x:x(t),y:height-14,'text-anchor':'middle',fill:'#666','font-size':11,'font-family':'Inter Display, sans-serif'},t)));
  svg.append(svgNode('path',{d:points.map((p,i)=>(i?'L':'M')+x(p.x).toFixed(3)+' '+y(p.y).toFixed(3)).join(' '),fill:'none',stroke:'#111','stroke-width':1.8,'stroke-linejoin':'round'}));
  const current=points[selected]||points[0];svg.append(svgNode('circle',{cx:x(current.x),cy:y(current.y),r:4,fill:'#fff',stroke:'#111','stroke-width':1.8}));
 }
 function renderTraining(){
  if(!data)return;const field=$('pk-loss').value,row=data.training_rows[step-1];
  plot($('pk-training-chart'),data.training_rows.map(r=>({x:r.step,y:r[field]})),{label:`${metrics[field]}Message:  ${step} Step by step ${row[field]}`,yMax:Math.max(...data.training_rows.map(r=>r[field]))*1.1,xTicks:[1,40,80,120],selected:step-1});
  $('pk-step-label').textContent=step+' / 120';$('pk-training-value').textContent=`Step ${row.step} / epoch ${row.epoch} · ${metrics[field]} = ${row[field].toFixed(6)}. This is the actual training record of this step, not the verification score.`;
 }
 const percent=v=>v===null?"Insufficient support":(v*100).toFixed(2)+'%';
 function renderComparison(){
  const scope=$('pk-scope').value,group=data.comparisons[scope];$('pk-metric-bars').replaceChildren();$('pk-metric-table').replaceChildren();
  for(const row of group.rows){
   const metric=node('div',undefined,'pk-metric');metric.append(node('span',row.label,'pk-metric-label'));
   for(const [key,label] of [['new','0.8B'],['old','1.7B']]){
    const line=node('div',undefined,'pk-track-row');line.append(node('span',label));const track=node('div',undefined,'pk-track');
    if(row[key]!==null){const fill=node('div',undefined,'pk-fill'+(key==='old'?' old':''));fill.style.width=row[key]*100+'%';track.append(fill)}
    line.append(track,node('b',percent(row[key])));metric.append(line);
   }
   $('pk-metric-bars').append(metric);const tr=node('tr');tr.dataset.metric=row.metric;
   for(const text of [row.label,percent(row.new),percent(row.old),row.delta===null?"Insufficient support":(row.delta>0?'+':'')+(row.delta*100).toFixed(2)])tr.append(node('td',text));
   if(row.delta!==null&&row.delta<0)tr.lastChild.dataset.direction='down';$('pk-metric-table').append(tr);
  }
  const findings={overall:"The overall visible response of the confirmation set is 44.64%, which is lower than the old reference 46.43%; stability 86.11% vs. 95.83%, and situational adjustment 16.67% vs. 33.33%. Correct formatting does not replace these acceptance items.",domain_self_efficacy:"It can be seen that the response and trend are both 100%, but the curve stability is only 37.50% compared to 100% for the old reference. Being able to change with the input does not mean that the response is stable enough.",pre_event_available_energy:"The visible response is 81.25% versus 87.50% for the old reference; the trend is 100% versus 87.50%. Different sub-items should be accepted separately, not just the improvement items.",autonomy_priority:"Visible responses, trends, and situational adjustments are all 0. A stable curve of 100% does not mean effectiveness, and a stable curve may be obtained if the output does not change.",pre_event_mental_occupation:"It can be seen that the response is 0 and the trend is 37.50%. Invariants are not supported by qualified references, retain missing values, and do not zero-fill or pass."};
  $('pk-comparison-finding').textContent=group.label+'：'+findings[scope];$('pk-table-caption').textContent=group.label+" / Report the defined qualification curve and mechanism indicators, non-input classification accuracy";
 }
 const basisLabels={strong:"Strong support",indirect:"Indirect support",prior:"Prior estimate",insufficient:"Insufficient support"};
 function currentExample(){return data.examples.find(e=>e.key===exampleKey);}
 function renderExample(){
  const example=currentExample(),record=example.records[position];
  $('pk-example-description').textContent="Scenario: "+example.description_zh;$('pk-record-id').textContent=record.id;
  $('pk-context').replaceChildren();
  const fields={pre_event_background:"Background before the incident",current_event:"Current events",evaluation_target:"Evaluation target",comparison_baseline:"Baseline"};
  for(const [key,label] of Object.entries(fields)){const div=node('div');div.append(node('dt',label+' / '+key),node('dd',record.input.context[key].value===null?"Not provided":record.input.context[key].value));$('pk-context').append(div)}
  $('pk-features').replaceChildren();Object.entries(record.input.features).forEach(([field,v])=>{const tr=node('tr');tr.append(node('td',field),node('td',v.value===null?"null / not provided":v.value));$('pk-features').append(tr)});
  $('pk-output').replaceChildren();for(const [field,label] of Object.entries(data.contract.axis_labels_zh)){
   const reference=record.reference_sidecar[field]||(field===example.axis?record.reference_sidecar:null),basis=reference?.basis;
   const tr=node('tr');tr.dataset.axis=field;tr.append(node('td',label),node('td',record.values[field].toFixed(2)),node('td',basis?(basisLabels[basis]||basis):"This example is not provided"));$('pk-output').append(tr);
  }
  $('pk-raw-output').textContent=record.raw_output;$('pk-raw-hash').textContent="Raw JSON SHA-256 shown: "+record.raw_output_sha256+"\nOriginal generated evidence file SHA-256: "+record.source_evidence_sha256;
  if(example.axis){
   $('pk-example-chart').hidden=false;plot($('pk-example-chart'),example.records.map(r=>({x:r.input.features[example.feature].value,y:r.values[example.axis]})),{label:`${example.feature} When changing ${example.axis}, five real output points`,yMax:1,xTicks:[.1,.3,.5,.7,.9],selected:position});
   const first=example.records[0].values[example.axis],last=example.records.at(-1).values[example.axis];
   $('pk-example-curve-note').textContent=`Horizontal axis:${example.feature}; Vertical axis:${example.axis}(0–1). archive output ${first.toFixed(2)} → ${last.toFixed(2)}, poor ${(last-first).toFixed(2)}; Report visible response determination ${example.tests.visible_response===1?"Using":"Failed"}. Reference is synthetic indirect evidence, independent psychological truth.`;
  }else{$('pk-example-chart').hidden=true;$('pk-example-curve-note').textContent="This class has only one frozen example and no response curve is drawn. Partial axis references rely on a priori estimates and cannot be used to verify the psychological accuracy of the model.";}
 }
 function changeExample(){
  exampleKey=$('pk-example').value;position=0;$('pk-copy-status').textContent='';const example=currentExample();$('pk-position').replaceChildren();
  example.records.forEach((record,i)=>{const option=node('option',record.position===undefined||record.position===null?"Single sealed record":({domain_self_efficacy:"Self-efficacy",pre_event_available_energy:"Available energy"}[example.feature]||example.feature)+' = '+record.position);option.value=i;$('pk-position').append(option)});
  $('pk-position').disabled=example.records.length===1;renderExample();
 }
 function validate(d){
  if(d.training_rows?.length!==120||d.validation?.length!==3||d.examples?.length!==3||Object.keys(d.contract?.outputs||{}).length!==9)throw Error("Research data is incomplete");
  d.training_rows.forEach((r,i)=>{if(r.step!==i+1||Object.keys(metrics).some(k=>!Number.isFinite(r[k])))throw Error("Invalid training record")});
  if(Object.values(d.comparisons).some(g=>g.rows.some(r=>['new','old'].some(k=>r[k]!==null&&(!Number.isFinite(r[k])||r[k]<0||r[k]>1)))))throw Error("Invalid indicator");
  for(const e of d.examples)for(const r of e.records){const parsed=JSON.parse(r.raw_output);if(Object.keys(parsed).length!==9||Object.keys(d.contract.outputs).some(k=>parsed[k].value!==r.values[k]))throw Error("Raw output is inconsistent");}
 }
 async function load(){
  $('pk-load-error').hidden=true;$('pk-retry').disabled=true;
  try{const response=await fetch("/en/assets/research/psychological-kernel-evidence.json",{cache:'no-store'});if(!response.ok)throw Error("Study data loading failed");const d=await response.json();validate(d);data=d;
   $('pk-axes').replaceChildren();Object.entries(d.contract.axis_labels_zh).forEach(([key,label])=>{const article=node('article');article.append(node('h3',label),node('code',key),node('p',explanations[key]));$('pk-axes').append(article)});
   $('pk-epochs').replaceChildren();d.validation.forEach(r=>{const epoch=node('div',undefined,'pk-epoch');epoch.dataset.selected=String(r.epoch===2);epoch.append(node('span','EPOCH '+r.epoch),node('strong',r.score.toFixed(4)),node('small',r.epoch===2?"Locked/fixed validation set highest score":"Not selected"));$('pk-epochs').append(epoch)});
   ['pk-loss','pk-step','pk-scope','pk-example','pk-copy'].forEach(id=>$(id).disabled=false);$('pk-selection-rule').textContent="Original report selection rules (original English text):"+d.selection_rule;renderTraining();renderComparison();changeExample();
  }catch(error){data=undefined;['pk-loss','pk-step','pk-scope','pk-example','pk-position','pk-copy'].forEach(id=>$(id).disabled=true);$('pk-load-error').hidden=false;$('pk-training-chart').replaceChildren();$('pk-example-chart').replaceChildren();$('pk-metric-bars').replaceChildren();$('pk-metric-table').replaceChildren();$('pk-training-value').textContent="Study data not loaded; indicative numbers are not used for clarification. Please try again or check the independent report.";$('pk-comparison-finding').textContent="Data is not loaded and itemized comparison is not displayed.";}finally{$('pk-retry').disabled=false;}
 }
 $('pk-loss').addEventListener('change',renderTraining);$('pk-step').addEventListener('input',()=>{step=Number($('pk-step').value);renderTraining()});$('pk-scope').addEventListener('change',renderComparison);$('pk-example').addEventListener('change',changeExample);$('pk-position').addEventListener('change',()=>{position=Number($('pk-position').value);$('pk-copy-status').textContent='';renderExample()});$('pk-retry').addEventListener('click',load);
 $('pk-copy').addEventListener('click',async()=>{$('pk-copy-status').textContent="Copying…";try{await navigator.clipboard.writeText(currentExample().records[position].raw_output);$('pk-copy-status').textContent="Original JSON copied."}catch{$('pk-copy-status').textContent="The browser does not allow copying. You can select the original JSON above and copy it."}});
 new ResizeObserver(()=>{if(data){renderTraining();renderExample()}}).observe($('pk-training-chart'));
 // Same native navigation behavior and current-section convention as Case A.
 const menu=document.querySelector('.wr-menu'),mobile=$('wr-mobile-nav');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));mobile.hidden=!open;menu.querySelector('span').textContent=open?'−':'＋'});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!mobile.hidden){mobile.hidden=true;menu.setAttribute('aria-expanded','false');menu.querySelector('span').textContent='＋';menu.focus()}});
 const index=document.querySelector('.wr-index'),links=[...index.querySelectorAll('a')],sections=links.map(a=>document.querySelector(a.hash));let pending=false,current='';
 function track(){pending=false;const edge=index.getBoundingClientRect().bottom+80;let active=sections[0];for(const section of sections){if(section.getBoundingClientRect().top<=edge)active=section;}if(active.id===current)return;current=active.id;links.forEach(a=>{if(a.hash==='#'+current){a.setAttribute('aria-current','location');const r=a.getBoundingClientRect(),n=index.getBoundingClientRect();if(r.left<n.left||r.right>n.right)index.scrollLeft+=r.left-n.left-12;}else a.removeAttribute('aria-current')});}
 window.addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(track)}},{passive:true});window.addEventListener('resize',track);track();load();
})();
