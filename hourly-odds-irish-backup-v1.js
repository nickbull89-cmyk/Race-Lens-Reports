/* Race Lens hourly observed WIN odds. Display-only DOM; no rank, score, sort or benchmark mutations. */
(function(){
"use strict";
const SCHEMA="race-lens-hourly-odds-v1";
const fmt=t=>new Date(t).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"});
const time=t=>Date.parse(t);
function irishSource(b){
 if(b.source!=="IrishRacing.com WIN fallback"||b.primaryMissing!==true||typeof b.sourceUrl!=="string")return false;
 try{const u=new URL(b.sourceUrl);return u.protocol==="https:"&&u.hostname==="www.irishracing.com"&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/odds-comparison\/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)-[0-9]{1,2}(?:st|nd|rd|th)-[A-Za-z]{3}-[0-9]{4}\/[A-Za-z0-9%_-]+\/[0-2][0-9][0-5][0-9](?:\/(?:byprice|bysaddleno|byrunner))?$/.test(u.pathname);}catch(e){return false;}
}

function matchBook(sidecar,venue,race,publishedAt,now){
 if(!sidecar||sidecar.schema!==SCHEMA||!Array.isArray(sidecar.races)||!race||!Array.isArray(race.runners)||
    !Number.isFinite(time(publishedAt))||time(sidecar.reportPublishedAt)!==time(publishedAt))return null;
 const candidates=sidecar.races.filter(b=>b&&b.venue===venue&&time(b.offAt)===time(race.offAt));
 if(candidates.length!==1)return null;
 const b=candidates[0], t=time(b.observedAt), off=time(race.offAt);
 if(!Number.isFinite(t)||!Number.isFinite(off)||t<time(publishedAt)||t>=off||t>now||
    b.bookmaker!=="Bet365"||b.market!=="WIN"||!(b.source==="Racing Odds"||irishSource(b))||!Array.isArray(b.runners))return null;
 const ids=new Set(race.runners.map(h=>h.id)),q=new Map();
 if(ids.size!==race.runners.length||b.runners.length!==ids.size||![...ids].every(x=>typeof x==="string"&&x.length))return null;
 for(const h of b.runners){
   if(!h||!ids.has(h.id)||q.has(h.id))return null;
   if(h.status==="ACTIVE"){if(typeof h.odds!=="string"||!/^[1-9][0-9]*\/[1-9][0-9]*$/.test(h.odds))return null;}
   else if(h.status!=="WITHDRAWN"||h.odds!==null)return null;
   q.set(h.id,h);
 }
 if(![...q.values()].some(h=>h.status==="ACTIVE"))return null;
 return {book:b,quotes:q,closed:now>=off,stale:now<off&&now-t>75*60000};
}
if(typeof module!=="undefined"&&module.exports){module.exports={matchBook};return;}
const host=document.querySelector("#race-overview"),tag=document.querySelector("#public-card"),head=document.querySelector("#race-head"),viewRoot=document.querySelector("#view");
if(!host||!tag||!head||!viewRoot||typeof current!=="function"||document.querySelector("#hourly-odds-status"))return;
let publishedAt;try{publishedAt=JSON.parse(tag.textContent).publishedAt;}catch(e){return;}
const style=document.createElement("style");
style.textContent=[
 "#hourly-odds-status{margin:6px 16px 2px;padding:5px 10px;border-left:3px solid #779865;background:#f1f5eb;color:#46624e;font-size:11px;line-height:1.45;border-radius:5px}",
 ".gridtable th.latest-win-odds,.gridtable td.latest-win-odds{min-width:72px;width:80px;white-space:nowrap;text-align:center;font-variant-numeric:tabular-nums}",
 ".gridtable th.latest-win-odds{padding:6px 7px;background:#e3eedb;color:#28553e}.gridtable th.latest-win-odds small{display:block;font-size:9px;letter-spacing:0;text-transform:none}",
 ".gridtable td.latest-win-odds{font-weight:740;color:#164d3b}.gridtable td.latest-win-odds.missing{font-weight:500;color:#63756b}.gridtable td.latest-win-odds.odds-withdrawn{font-size:10px;color:#79551b;font-weight:650}",
 ".gridtable.focused-grid .lock{width:43%}.gridtable.focused-grid th.latest-win-odds,.gridtable.focused-grid td.latest-win-odds{width:76px;min-width:0}",
 ".quick-name .latest-win-odds-badge{display:inline-block;margin-top:4px;background:#e4efdd;border-radius:5px;color:#164d3b;padding:2px 5px;font-size:11px;font-weight:760}",
 ".profile-observed-odds{font-variant-numeric:tabular-nums;border-top:1px solid #dbe4da;padding-top:5px}"
].join("\n");
document.head.append(style);
const note=document.createElement("p");note.id="hourly-odds-status";note.setAttribute("role","status");note.setAttribute("aria-live","polite");host.after(note);
let sidecar=null,loading=true,unavailable=false;
function el(tag,txt){const x=document.createElement(tag);x.textContent=txt;return x;}
const marker="[data-hourly-odds]";
function describe(matched){
 if(!matched)return loading?"Latest observed Bet365 WIN odds: checking for a verified hourly snapshot…":"Latest observed Bet365 WIN odds: no verified hourly snapshot for this race. The original market benchmark remains unchanged.";
 const {book,closed,stale}=matched;
 return (closed?"Closed · last recorded pre-off odds":stale?"Stale · last recorded odds":"Delayed hourly observations")+
 " · Bet365 WIN · observed "+fmt(book.observedAt)+(unavailable?" · refresh unavailable":"")+
 " · Display only. Rankings and morning Mkt Top 3 unchanged.";
}
function odds(matched,id){
 const q=matched?.quotes.get(id);
 if(q)return {text:q.status==="WITHDRAWN"?"Withdrawn":q.odds,withdrawn:q.status==="WITHDRAWN",missing:false,title:(irishSource(matched.book)?"IrishRacing.com fallback | ":"")+"Bet365 WIN · observed "+fmt(matched.book.observedAt)+(matched.closed?" · race closed":matched.stale?" · stale":" · delayed snapshot")}; 
 return {text:"—",withdrawn:false,missing:true,title:"No verified hourly WIN quote available"};
}
function makeValue(tag,matched,id,cls){
 const q=odds(matched,id),x=el(tag,q.text);x.dataset.hourlyOdds="value";x.className=cls+(q.missing?" missing":"")+(q.withdrawn?" odds-withdrawn":"");x.title=q.title;x.setAttribute("aria-label",q.text+"; "+q.title);return x;
}
function insertTable(table,matched){
 const hrow=table.querySelector("thead tr");if(!hrow||!hrow.firstElementChild)return;
 const header=el("th","Latest WIN odds");header.scope="col";header.className="num latest-win-odds";header.dataset.hourlyOdds="heading";header.append(el("small","Bet365 · hourly"));header.title="Latest verified observation, display only; not a sort or ranking input.";hrow.firstElementChild.after(header);
 for(const row of table.querySelectorAll("tbody tr")){
  const id=row.querySelector("[data-runner]")?.getAttribute("data-runner");
  if(!id||!row.firstElementChild)continue;
  row.firstElementChild.after(makeValue("td",matched,id,"num latest-win-odds"));
 }
}
function quickId(n,race){
 const txt=[...n.childNodes].filter(x=>x.nodeType===3).map(x=>x.textContent).join("").trim();
 const cloth=n.querySelector("small")?.textContent?.match(/^No\.\s*(\d+)/)?.[1];
 const found=race.runners.filter(h=>h.name===txt&&String(h.cloth)===cloth);
 return found.length===1?found[0].id:null;
}
function draw(){
 // Disconnect while making our own display-only changes, so rendering cannot recurse.
 observer.disconnect();
 try{
  let m,r;try{[m,r]=current();}catch(e){return;}
  viewRoot.querySelectorAll(marker).forEach(x=>x.remove());
  let matched=null;
  if(typeof data!=="undefined"&&data?.mode==="public"&&time(data.publishedAt)===time(publishedAt))
   matched=matchBook(sidecar,m.venue,r,publishedAt,Date.now());
  const message=describe(matched);note.textContent=message;
  if(matched&&irishSource(matched.book)){const a=el("a"," IrishRacing.com (backup source)");a.href=matched.book.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";note.append(a);}

  viewRoot.querySelectorAll("table.gridtable").forEach(t=>insertTable(t,matched));
  viewRoot.querySelectorAll(".quick-name").forEach(n=>{
   const id=quickId(n,r);if(!id)return;
   const x=makeValue("span",matched,id,"latest-win-odds-badge");x.textContent="WIN "+x.textContent;n.append(el("br",""),x);
   x.previousElementSibling.dataset.hourlyOdds="linebreak";
  });
  // Compare-two/expanded companion evidence: use exact unique names only.
  viewRoot.querySelectorAll("article.evidence").forEach(a=>{
   const name=a.querySelector("h3")?.textContent, list=a.querySelector("dl.metrics");if(!name||!list)return;
   const found=r.runners.filter(h=>h.name===name);if(found.length!==1)return;
   const block=el("div","");block.className="profile-observed-odds";block.dataset.hourlyOdds="profile";
   block.append(el("dt","Latest observed WIN odds"),makeValue("dd",matched,found[0].id,""));list.append(block);
  });
 }finally{observer.observe(head,{childList:true,subtree:true});observer.observe(viewRoot,{childList:true,subtree:true});}
}
async function refresh(){
 try{
   const res=await fetch(new URL("latest-odds.json",location.href),{cache:"no-store",credentials:"same-origin"});
   if(!res.ok)throw Error("missing");
   const v=await res.json();
   if(v.schema!==SCHEMA||time(v.reportPublishedAt)!==time(publishedAt))throw Error("wrong report");
   sidecar=v;unavailable=false;
 }catch(e){unavailable=true;}
 finally{loading=false;draw();}
}
const observer=new MutationObserver(draw);
draw();refresh();setInterval(refresh,60000);
})();
