/* Race Lens unified layout v2: display-only enhancement. Does not replace frozen card data, results, prices or ranks. */
(function () {
"use strict";
const q=(s,r=document)=>r.querySelector(s);
const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const byId=id=>document.getElementById(id);
const cssClass="rl-layout-v1";
const hashFor=(venue,time)=>"#race="+encodeURIComponent(venue)+"@"+time;
function decodeHash(hash) {
 const match=/^#race=(.+)@(\d{2}:\d{2})$/.exec(hash);
 if(!match)return null;
 try{return {venue:decodeURIComponent(match[1]),time:match[2]};}catch(_){return null;}
}
function start(){
 if(document.documentElement.classList.contains(cssClass)||!byId("public-card")||typeof current!=="function"||!Array.isArray(data?.meetings)||data.mode!=="public")return;
 const board=q("main.wrap.board"), card=q("#race-main>.card"), host=byId("view"), selector=q(".selector",board), anchor=byId("race-head"), toolbar=q(".toolbar",card);
 if(!board||!card||!host||!selector||!anchor||!toolbar||!Array.isArray(columns)||!byKey.ability)return;
 // Keep the existing renderers and controls. Add an existing independent performance-ability metric to the primary table.
 const originalColumns=columns.slice();
 const find=k=>originalColumns.find(x=>x[0]===k);
 const ability=["rlability","Ability",h=>h.ability,"num rl-frozen-ability"];
 // Rank and WIN odds plus the core reading columns; every former companion field
 // is displayed by default and remains available in the expanded runner profile.
 const cc=k=>companionColumns.find(x=>x[0]===k);
 // Use distinct comparison columns rather than concealing related fields in one stacked cell.
 const context=JSON.parse(byId("rl-verified-local-evidence")?.textContent||"{}");
 const stallContext=JSON.parse(byId("rl-stall-evidence")?.textContent||"{}");
 const yardContext=JSON.parse(byId("rl-yard-evidence")?.textContent||"{}");
 const olderPace=h=>{const note=known(context[h.id]?.historicalOpeningContext);if(!note)return null;const m=String(note).match(/^Prior opening comment:\s*([^()]+)\(/i);return m?"Prior: "+m[1].trim()+" (non-comparable)":note;};
 const stallDisplay=h=>known(h.stallSample)||known(stallContext[h.id]?.stallSample);
 const yardDisplay=h=>yardText(h)||(yardContext[h.id]&&yardContext[h.id].starts>0?(yardContext[h.id].top3+"/"+yardContext[h.id].starts+" top 3 · "+yardContext[h.id].wins+" wins"):null);
 const broadCourse=(h,k)=>{const note=known(context[h.id]?.[k==="trainerTrack"?"trainerCourseContext":"jockeyCourseContext"]);if(!note)return null;const m=String(note).match(/(\d+\/\d+) top-three/);return m?m[1]+" (all codes)":note;};
 const coursePart=(h,k)=>{const v=known(h[k]);return v==null?broadCourse(h,k):String(v).split(" vs ")[0].replace(/^(True|False)\//,(_,b)=>(b==="True"?"1":"0")+"/").replace(/ here$/,"");};
 const finish=h=>[known(h.rtvFinishContext),known(h.finishCommentContext),known(context[h.id]?.historicalFinishContext)].filter(Boolean).join(" · ")||null;
 columns.splice(0,columns.length,
  ability,find("factor"),byKey.oradv,find("fitness"),byKey.form,find("or"),find("market"),byKey.ability,find("dsr"),byKey.trend,
  ["pace","Pace",h=>known(h.style)||known(h.styleContext)||olderPace(h),"narrow"],["finishEvidence","Finishing evidence",finish,"narrow rl-finishing-evidence",false],
  byKey.trip,["stalls","Stall record",stallDisplay,"narrow",false],byKey.draw,
  cc("class"),byKey.margin,byKey.opposition,["yard","Trainer 14d",yardDisplay,"narrow",false],
  ["age","Age",h=>h.age,"num"],["sex","Sex",h=>known(h.sex),"num",false],find("weight"),["penalty","Penalty",h=>h.penalty,"num",false],
  ["connections","Trainer / Jockey",h=>known(h.trainer)||known(h.jockey),"connection rl-combined-connections",false],
  ["trainerCourse","Trainer course",h=>coursePart(h,"trainerTrack"),"course-cell",false],["jockeyCourse","Jockey course",h=>coursePart(h,"jockeyTrack"),"course-cell",false]);
 const desktopExtra=new Set(["ability","dsr","pace","setup","class","lastrace","yard","agesex","weight","connections","track"]);
 const secondaryLabels=new Set(["Performance Ability","DSR","Pace","Setup","Class","Last Race","Yard","Age/Sex","Wt(lbs)","Connections (T/J)","Track Affinity (T/J)"]);
 const currentRows=()=>data.meetings.flatMap((m,i)=>m.races.map((r,j)=>({m,r,i,j})));
 const indexOf=(m,r)=>currentRows().findIndex(x=>x.m===m&&x.r===r);
 let routeLock=false, last="", indexSource=null, initialRoute=current();
 let menu,meetings,previous,next,prevLabel,nextLabel,raceReadout,sortMenu,headlineLine; const remembered=new Map(); let lastMeeting=null;
 const sticky=e("nav",null,"wrap rl-daily-nav");sticky.setAttribute("aria-label","Race navigation");sticky.id="rl-daily-nav";
 const top=e("div",null,"rl-meeting-picker");sticky.append(top);
 const label=e("label","Meeting","rl-meeting-label");label.htmlFor="rl-jump-race";
 menu=e("select");menu.id="rl-jump-race";menu.setAttribute("aria-label","Choose meeting");top.append(label,menu);
 const timeGrid=e("div",null,"rl-current-times");timeGrid.setAttribute("role","group");timeGrid.setAttribute("aria-label","Race times at selected meeting");sticky.append(timeGrid);
 const row=e("div",null,"rl-nav-row");sticky.append(row);
 previous=e("button","‹","rl-nav-arrow");previous.type="button";previous.id="rl-layout-prev";previous.setAttribute("aria-label","Previous race");
 next=e("button","›","rl-nav-arrow");next.type="button";next.id="rl-layout-next";next.setAttribute("aria-label","Next race");
 raceReadout=e("span","","rl-race-readout");raceReadout.setAttribute("aria-live","polite");
 const shortlist=e("div");shortlist.id="rl-shortlist-nav";
 const meetingsButton=e("button","Meetings","rl-meetings-return");meetingsButton.type="button";meetingsButton.setAttribute("aria-label","Return to meeting and race-time selection");
 meetingsButton.addEventListener("click",()=>{window.scrollTo({top:0,behavior:"instant"});menu.focus({preventScroll:true});});
 row.append(meetingsButton,previous,next,raceReadout,shortlist);
 const foot=e("div",null,"rl-nav-foot");
 prevLabel=e("span","");nextLabel=e("span","");
 foot.append(prevLabel,nextLabel);sticky.append(foot);
 const idx=e("details",null,"wrap rl-meeting-browser");idx.id="rl-meeting-browser";
 const idxSum=e("summary",null,"rl-meeting-summary");idxSum.append(e("strong","Today's meetings"),e("span","","rl-meeting-count"));idx.append(idxSum);
 const cards=e("div",null,"rl-meeting-grid");idx.append(cards);meetings=idx;
 // Open the daily directory on desktop; compact on narrow screens and when a reader arrives at a shared race.
 idx.open=false;
 board.before(sticky,idx);
 const details=e("details",null,"wrap rl-global-details");details.id="rl-global-details";details.append(e("summary","Report coverage, methodology & text-only view"));
 const body=e("div",null,"rl-global-body");details.append(body);
 board.after(details);
 const footer=q(".footer",board);if(footer){footer.classList.add("wrap","rl-final-footer");details.after(footer);}
 const conventional=e("details",null,"rl-alt-controls");conventional.append(e("summary","Alternative meeting and race controls"),selector);body.append(conventional);
 // Preserve original DOM nodes, events, id anchors and detailed evidence, reducing only visual priority.
 for(const id of ["rl-race-index","rl-provisional","rl-static-report"]){const n=byId(id);if(n)body.append(n);}
 const held=byId("held-note");if(held)body.append(held);
 for(const n of document.querySelectorAll("section.wrap>details")){const s=n.querySelector(":scope>summary");if(s&&s.textContent.trim().startsWith("Missing ratings and Ability"))body.append(n.parentElement);}
 for(const n of [...document.querySelectorAll("body>details")]){if(q("summary",n)?.textContent.trim().startsWith("Additional verified prior-run references"))body.append(n);}
 const detailBlocks=e("section",null,"rl-race-support");detailBlocks.setAttribute("aria-label","Race context and comparison");detailBlocks.id="rl-race-support";
 const detailTitle=e("h3","Race evidence & comparison","rl-support-heading");detailBlocks.append(detailTitle);host.after(detailBlocks);
 const reveal=(title,id)=>{const d=e("details",null,"rl-support-item");d.id=id;d.append(e("summary",title));detailBlocks.append(d);return d;};
 const companion=reveal("Race shape, pace & context","rl-support-companion");
 const shape=e("div",null,"rl-unified-shape");companion.append(shape);

 const overview=byId("race-overview"),brief=q("#race-main>.brief");
 if(overview)overview.classList.add("rl-race-overview-top");if(brief)companion.append(brief);
 const quality=reveal("Data quality, score treatment & model version","rl-support-quality");
 const supplement=e("p","","rl-coverage-line");quality.append(supplement);
 const oddsSummary=e("p","","rl-compact-odds");oddsSummary.id="rl-compact-odds";oddsSummary.setAttribute("role","status");quality.append(oddsSummary);
 let oddsObserved=null,oddsObserver=null;
 function syncOddsNote(){
  if(!oddsObserved)return;
  const full=oddsObserved.textContent.trim();let short="";
  if(full.includes("checking for"))short="WIN odds: checking";
  else if(full.includes("no verified hourly snapshot"))short="WIN odds: unavailable";
  else{
   const observed=full.match(/observed\s+([^·]+?)(?=\s*·|$)/i);
   if(observed){const state=full.startsWith("Closed")?"Last pre-off":full.startsWith("Stale")?"Stale":"Delayed";short="Bet365 WIN · "+observed[1].trim()+" · "+state+(full.includes("refresh unavailable")?" · refresh unavailable":"");}
   else if(full)short=full;
  }
  if(oddsSummary.textContent!==short)oddsSummary.textContent=short;
  oddsSummary.title=full;
 }
 const market=reveal("Evidence vs market benchmark","rl-support-market");
 const notes=reveal("Reading guide & table definitions","rl-support-definitions");
 const factor=byId("factor-compare");if(factor)detailBlocks.insertBefore(factor,quality);
 headlineLine=e("p","","rl-coverage-line");
 anchor.after(headlineLine);
 const tools=e("details",null,"rl-mobile-tools");tools.id="rl-mobile-tools";tools.append(e("summary","Runner tools: search, focus & compare"));const toolBody=e("div",null,"rl-mobile-tools-body");tools.append(toolBody);toolbar.append(tools);
 for(const id of ["metric-focus-wrap","search","pair-tools"]){const node=byId(id);if(node)toolBody.append(node);}
 tools.open=false;
 const mobileHint=e("p","Tap a horse to expand detailed evidence.","rl-mobile-hint");host.before(mobileHint);
 const compact=e("div",null,"rl-layout-controls");host.classList.add("rl-show-extra");

 const sortLabel=e("label","Sort runners","rl-mobile-sort");sortMenu=e("select");sortMenu.setAttribute("aria-label","Sort runners");sortMenu.id="rl-mobile-sort";
 for(const [key,name] of [["rank","Evidence rank"],["runner","Horse name"],["rlability","Ability"],["factor","Factor Score"],["oradv","OR advantage"],["or","Official rating"],["ability","Performance Ability"],["dsr","Days since run"],["market","Mkt Top 3"]]){const op=e("option",name);op.value=key;sortMenu.append(op);}
 sortLabel.append(sortMenu);
 sortMenu.addEventListener("change",()=>{sortKey=sortMenu.value;sortDir=["rlability","factor","oradv","or","ability","market"].includes(sortKey)?-1:1;focusMetric="";showView();});
 compact.append(sortLabel);toolbar.append(compact);
 // This new display column sorts its own frozen field; Quick and Companion retain their separate performance/OR meaning.
 host.addEventListener("click",evt=>{const button=evt.target.closest("[data-sort=rlability]");if(!button||view!=="rank")return;evt.preventDefault();evt.stopPropagation();sortDir=sortKey==="rlability"?-sortDir:-1;sortKey="rlability";showView();q("[data-sort=rlability]",host)?.focus({preventScroll:true});},true);
 byId("metric-focus").addEventListener("change",evt=>{if(evt.target.value!=="rlability"||view!=="rank")return;evt.stopImmediatePropagation();focusMetric="rlability";sortKey="rlability";sortDir=-1;showView();},true);
 function relocate(){
  const lateIndex=byId("rl-race-index");if(lateIndex&&lateIndex.parentElement!==body)body.prepend(lateIndex);
  const p=byId("rl-headline");if(p&&p.parentElement!==card)anchor.after(p);
  const after=p||anchor;
  if(overview&&overview.previousElementSibling!==after)after.after(overview);
  const qualityAnchor=overview||after;if(headlineLine.previousElementSibling!==qualityAnchor)qualityAnchor.after(headlineLine);
  const x=byId("rl-quality");if(x&&x.parentElement!==quality)quality.append(x);
  const z=byId("rl-model-version");if(z&&z.parentElement!==quality)quality.append(z);
  const mk=byId("rl-market-compare");if(mk&&mk.parentElement!==market)market.append(mk);
  const odds=byId("hourly-odds-status");if(odds&&odds.parentElement!==quality)quality.append(odds);
  if(odds&&oddsObserved!==odds){oddsObserver?.disconnect();oddsObserved=odds;odds.hidden=true;oddsObserver=new MutationObserver(syncOddsNote);oddsObserver.observe(odds,{childList:true,subtree:true,characterData:true});}
  syncOddsNote();
  const print=q(".rl-print-button",card);if(print&&print.parentElement!==toolBody)toolBody.append(print);
  const qualityLabel=x?q(".rl-quality-title",x):null;
  const n=qualityLabel?.textContent?.trim()||"";
  if(headlineLine.textContent!==n)headlineLine.textContent=n;
  const defs=q(".table-note",host);
  // Keep original note from every render; if present update reading guide, not a duplicate visible block.
  if(defs){notes.querySelector(".rl-layout-note")?.remove();defs.classList.add("rl-layout-note");notes.append(defs);}
 }
 function tidyCopy(){
  const overviewNote=byId("race-writeup-note");if(overviewNote){overviewNote.hidden=true;if(overviewNote.textContent)overviewNote.textContent="";}
  const badge=q("#race-overview-title .trial");if(badge)badge.remove();
  const panel=byId("rl-headline");
  if(panel){
   for(const el of panel.querySelectorAll(":scope > small"))if(el.textContent.trim()==="Original evidence ranking; check runner status and results separately.")el.remove();
   const reason=q(".rl-headline-top > div:last-child > small",panel);
   if(reason&&reason.textContent.includes("Descriptive only; not calibrated confidence."))reason.textContent=reason.textContent.replace("Descriptive only; not calibrated confidence.","Not a calibrated confidence score.");
  }
  const quick=q(".quick-context",host);
  if(quick&&quick.textContent.includes("Market is separate from evidence rank. Tap any runner for details.")){
   const before=quick.textContent.split(". Market is separate from evidence rank.")[0];
   quick.textContent=before+". Tap a horse for details.";
  }
  const helper=byId("table-help");if(helper&&helper.textContent.startsWith("Tap a heading to sort, tick two horses"))helper.textContent="Sort by heading; tick two horses to compare. Swipe across; horse names stay fixed.";
  const footer=byId("footnote");if(footer&&footer.textContent.startsWith("Frozen pre-race ranks; later display-only evidence"))footer.textContent="Pre-race rankings frozen. Odds are timestamped and separate from rankings. Research only.";
 }
 function decorate(){
  relocate();tidyCopy();
  const [meeting,race]=current(),shapeHTML=companionShape(race);
  const n=race.runners.length,aw=meeting.code==="AW";
  const stallCount=race.runners.filter(h=>!!stallContext[h.id]).length, yardCount=race.runners.filter(h=>!!yardContext[h.id]).length;
  const line=(aw?"Historical stall records: "+stallCount+"/"+n+" additional records. Same AW course near nominal trip (within 0.5f), prior 365 days; descriptive, not draw bias or a ranking input. ":"")+(yardCount?"Trainer 14d: "+yardCount+" additional exact trainer records. ":"")+"Earlier non-comparable pace and all-code course records are labelled as context only. Evidence rank and frozen scores unchanged.";
  if(supplement.textContent!==line)supplement.textContent=line;
  // Native profile renderers still own runner identity; fill only values from the new display overlays.
  for(const article of host.querySelectorAll("article.evidence")){
   const h=race.runners.find(x=>x.name===q("h3",article)?.textContent);if(!h)continue;
   for(const dt of article.querySelectorAll("dt")){
    const dd=dt.nextElementSibling;if(!dd)continue;
    let val=null,note=null;
    if(dt.textContent==="Stall record"&&stallContext[h.id]&&!known(h.stallSample)){val=stallContext[h.id].stallSample;note=stallContext[h.id].stallNote;}
    else if(dt.textContent==="Yard 14d"&&yardContext[h.id]&&!h.yard14){val=yardDisplay(h);note=yardContext[h.id].note;}
    if(val&&dd.textContent!==val)dd.textContent=val;if(note)dd.title=note;
   }
  }
  if(shape.dataset.race!==race.time+"|"+current()[0].venue){shape.innerHTML=shapeHTML;shape.dataset.race=race.time+"|"+current()[0].venue;}
  const table=q("table.gridtable:not(.companion-grid)",host), isRank=view==="rank";
  sortLabel.hidden=!isRank;
  if(sortMenu.value!==sortKey)sortMenu.value=sortKey;
  if(!table||!isRank)return;
  table.classList.add("rl-primary-table");
  const headings=[...table.querySelectorAll("thead tr>th")];
  const extraHeading=th=>{
   const sort=th.querySelector("[data-sort]")?.dataset.sort;
   return desktopExtra.has(sort)||secondaryLabels.has((th.querySelector("[data-sort]")?.textContent||th.textContent).replace(/[▲▼]/g,"").trim())||th.classList.contains("connection")||th.classList.contains("course-cell");
  };
  const headingLabel=th=>th.matches(".latest-win-odds")?"WIN odds":th.matches(".lock")?"Rank / Horse":(th.querySelector("[data-sort]")?.textContent||th.textContent).replace(/[▲▼]/g,"").trim();
  headings.forEach(th=>{th.dataset.rlSecondary=extraHeading(th)?"true":"false";th.scope="col";});
  const runnerMap=new Map(current()[1].runners.map(h=>[h.id,h]));
  for(const r of table.querySelectorAll("tbody tr")){
   const h=runnerMap.get(q("[data-runner]",r)?.dataset.runner), score=q(".rl-frozen-ability",r);
   if(score&&h?.ability!=null&&h.abilityTier&&!q("[data-rl-ability-tier]",score)){const tier=e("small",h.abilityTier,"metric-sub");tier.dataset.rlAbilityTier="true";score.append(tier);score.title="Frozen Ability: "+h.ability+"/100 · "+h.abilityTier+"; independent Performance Ability and OR advantage are separate metrics in the unified field.";} 
   [...r.cells].forEach((cell,i)=>{const th=headings[i];if(!th)return;const name=headingLabel(th);
    cell.dataset.rlLabel=name;cell.dataset.rlSecondary=th.dataset.rlSecondary;
    if(!h)return;
    const k=th.querySelector("[data-sort]")?.dataset.sort;
    const setReason=(v,title)=>{if(cell.textContent.trim()!==v)cell.textContent=v;if(title)cell.title=title;};
    if(name==="Stall record"){
      if(stallContext[h.id]&&!known(h.stallSample))cell.title=stallContext[h.id].stallNote;
      else if(!stallDisplay(h)&&/NH|HURDLE|CHASE|BUMPER/i.test(meeting.code||""))setReason("N/A","No starting stalls in this discipline.");
    }
    if(name==="Trainer 14d"&&yardContext[h.id]&&!h.yard14)cell.title=yardContext[h.id].note;
    if(k==="pace"&&!known(h.style)&&!known(h.styleContext)&&olderPace(h))cell.title=context[h.id].historicalOpeningContext;
    if(name==="Trainer course"&&!known(h.trainerTrack)&&context[h.id]?.trainerCourseContext)cell.title=context[h.id].trainerCourseContext;
    if(name==="Jockey course"&&!known(h.jockeyTrack)&&context[h.id]?.jockeyCourseContext)cell.title=context[h.id].jockeyCourseContext;
    if(k==="or"&&h.or==null&&h.orAvailabilityContext)setReason("Not published",h.orAvailabilityContext);
    if(k==="oradv"&&h.orAdvantage==null)setReason(h.or==null?"Unrated":(h.orCoverage==="UNAVAILABLE_FEWER_THAN_THREE"?"Fewer than 3 rated":"Unavailable"),h.or==null?"No published official rating.":"Insufficient comparable official ratings; no OR advantage inferred.");
    if(name==="Trainer / Jockey"){
     const trainer=known(h.trainer),jockey=known(h.jockey);
     const key=String(trainer)+"|"+String(jockey);
     if(cell.dataset.rlConnectionKey!==key){
      const t=e("span",null,"rl-connection-line"),j=e("span",null,"rl-connection-line");
      t.append(e("b","T:","rl-connection-label"),document.createTextNode(" "+(trainer||"Not supplied")));
      j.append(e("b","J:","rl-connection-label"),document.createTextNode(" "+(jockey||"Not supplied")));
      cell.replaceChildren(t,j);cell.dataset.rlConnectionKey=key;cell.title="Trainer: "+(trainer||"Not supplied")+"; Jockey: "+(jockey||"Not supplied");
     }
    }
    if(name==="Penalty"&&h.penalty==null)setReason("Not supplied","No explicit penalty information supplied; not a verified zero.");
    if(k==="draw"&&!known(h.draw)&&/NH|HURDLE|CHASE|BUMPER/i.test(meeting.code||""))setReason("N/A","No starting stalls in this discipline.");
   });
  }
 }
 function drawIndex(){
  if(indexSource===data)return;
  indexSource=data;cards.replaceChildren();menu.replaceChildren();
  for(const m of data.meetings){
   const c=e("section",null,"rl-meeting-card"),h=e("h2",m.venue,"rl-meeting-title");
   h.append(e("small",m.races.length+" races · "+m.code));c.append(h);
   const list=e("div",null,"rl-meeting-times");c.append(list);cards.append(c);
   const op=e("option",m.venue+" ("+m.races.length+")");op.value=m.venue;menu.append(op);
   for(const r of m.races){
    const route=hashFor(m.venue,r.time);
    const link=e("a",r.time,"rl-meeting-race");link.href=route;link.dataset.rlRace=route;
    link.title=r.title;link.setAttribute("aria-label",m.venue+" "+r.time+" − "+r.title);
    const ranked=r.runners.filter(h=>h.rank!=null).length;
    if(!ranked)link.dataset.rlUnranked="true";
    else if(ranked<r.runners.length)link.dataset.rlPartial="true";
    link.addEventListener("click",evt=>{if(evt.button!==0||evt.ctrlKey||evt.metaKey||evt.shiftKey||evt.altKey)return;evt.preventDefault();openRace(m.venue,r.time,{scroll:true});});
    list.append(link);

   }

  }
  q(".rl-meeting-count",idxSum).textContent=data.meetings.length+" meetings · "+currentRows().length+" races"+(data.heldCount?" · "+data.heldCount+" unavailable":"");
 }
 function syncNav(){
  drawIndex();const [m,r]=current(),route=hashFor(m.venue,r.time),all=currentRows(),i=indexOf(m,r);
  menu.value=m.venue;remembered.set(m.venue,r.time);
  if(lastMeeting!==m){lastMeeting=m;timeGrid.replaceChildren();for(const race of m.races){
   const link=e("a",race.time,"rl-time-button");link.href=hashFor(m.venue,race.time);link.dataset.time=race.time;
   const ranked=race.runners.filter(h=>h.rank!=null).length;
   if(!ranked)link.dataset.rlUnranked="true";else if(ranked<race.runners.length)link.dataset.rlPartial="true";
   link.setAttribute("aria-label",m.venue+" "+race.time+" - "+race.title+(!ranked?" (unranked)":""));
   link.addEventListener("click",evt=>{if(evt.button!==0||evt.ctrlKey||evt.metaKey||evt.shiftKey||evt.altKey)return;evt.preventDefault();openRace(m.venue,race.time,{scroll:true});});timeGrid.append(link);
  }}
  for(const a of timeGrid.children){if(a.dataset.time===r.time)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
  sticky.style.setProperty("--rl-sticky-offset",(-row.offsetTop+5)+"px");
  sticky.style.setProperty("--rl-nav-rail-height",(row.offsetHeight+12)+"px");
  for(const a of cards.querySelectorAll("[data-rl-race]")){if(a.dataset.rlRace===route)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
  previous.disabled=i<=0;next.disabled=i<0||i>=all.length-1;
  previous.title=i>0?"Previous: "+all[i-1].m.venue+" "+all[i-1].r.time:"No previous race";next.title=i>=0&&i<all.length-1?"Next: "+all[i+1].m.venue+" "+all[i+1].r.time:"No next race";
  prevLabel.textContent=i>0?"Previous: "+all[i-1].m.venue+" "+all[i-1].r.time:"";
  nextLabel.textContent=i>=0&&i<all.length-1?"Next: "+all[i+1].m.venue+" "+all[i+1].r.time:"";
  raceReadout.textContent=(m.races.indexOf(r)+1)+"/"+m.races.length+" · "+r.time;raceReadout.setAttribute("aria-label","Race "+(m.races.indexOf(r)+1)+" of "+m.races.length+" at "+m.venue+" "+r.time);
  if(last&&last!==route&&!routeLock&&location.hash!==route)history.pushState(null,"",route);
  last=route;
 }
 function scrollRace(){meetings.open=false;const target=byId("race-main");if(target){target.style.scrollMarginTop=(row.offsetHeight+20)+"px";target.scrollIntoView({block:"start",behavior:"instant"});target.focus({preventScroll:true});}}
 function openRace(venue,time,{scroll=false,push=true}={}){
  const match=currentRows().find(x=>x.m.venue===venue&&x.r.time===time);if(!match)return false;
  const route=hashFor(venue,time);
  routeLock=true;
  try{
   if(push&&location.hash!==route)history.pushState(null,"",route);
   if(mi!==match.i||ri!==match.j){mi=match.i;ri=match.j;raceReset();render();}
   syncNav();decorate();
  }finally{routeLock=false;}
  if(scroll)scrollRace();
  return true;
 }
 window.RaceLensLayout={deepLink:hashFor,openRace};
 const measureNav=()=>{sticky.style.setProperty("--rl-sticky-offset",(-row.offsetTop+5)+"px");sticky.style.setProperty("--rl-nav-rail-height",(row.offsetHeight+12)+"px");};
 window.addEventListener("resize",measureNav);if(window.ResizeObserver)new ResizeObserver(measureNav).observe(sticky);
 menu.addEventListener("change",()=>{const m=data.meetings.find(x=>x.venue===menu.value);if(m?.races.length)openRace(m.venue,remembered.get(m.venue)||m.races[0].time,{scroll:false});});
 previous.addEventListener("click",()=>{const x=currentRows()[indexOf(...current())-1];if(x)openRace(x.m.venue,x.r.time,{scroll:true});});
 next.addEventListener("click",()=>{const x=currentRows()[indexOf(...current())+1];if(x)openRace(x.m.venue,x.r.time,{scroll:true});});
 function routeFromAddress(){
  const x=decodeHash(location.hash);
  if(x)openRace(x.venue,x.time,{push:false,scroll:true});
  else if(!location.hash&&initialRoute)openRace(initialRoute[0].venue,initialRoute[1].time,{push:false,scroll:false});
  else if(location.hash.startsWith("#rl-static-race-")||location.hash==="#rl-static-report"){details.open=true;const st=byId("rl-static-report");if(st)st.open=true;}
 }
 window.addEventListener("hashchange",routeFromAddress);
 window.addEventListener("popstate",routeFromAddress);
 let scheduled=false;
 const schedule=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;syncNav();decorate();});};
 new MutationObserver(schedule).observe(anchor,{childList:true,subtree:true});
 new MutationObserver(schedule).observe(host,{childList:true,subtree:true});
 document.documentElement.classList.add(cssClass);
 // Use the same original rank table on mobile and desktop, so quote and selection controls stay authoritative.
 view="rank";showView();syncNav();decorate();
 if(decodeHash(location.hash))routeFromAddress();else if(location.hash.startsWith("#rl-static-"))routeFromAddress();
}
if(document.readyState!=="complete")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
