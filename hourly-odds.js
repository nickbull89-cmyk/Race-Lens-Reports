/* Race Lens delayed WIN market panel. No rank or original benchmark mutation. */
(function(){
"use strict";
const SCHEMA="race-lens-hourly-odds-v1";
const fmt=t=>new Date(t).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"});
const time=t=>Date.parse(t);
function matchBook(sidecar, venue, race, publishedAt, now){
 if(!sidecar || sidecar.schema!==SCHEMA || !Array.isArray(sidecar.races) ||
    !Number.isFinite(time(publishedAt)) || time(sidecar.reportPublishedAt)!==time(publishedAt))return null;
 const candidates=sidecar.races.filter(b=>b.venue===venue && time(b.offAt)===time(race.offAt));
 if(candidates.length!==1)return null;
 const b=candidates[0], t=time(b.observedAt), off=time(race.offAt);
 if(!Number.isFinite(t)||!Number.isFinite(off)||t<time(publishedAt)||t>=off||t>now||
    b.bookmaker!=="Bet365"||b.market!=="WIN"||b.source!=="Racing Odds"||!Array.isArray(b.runners))return null;
 const ids=new Set(race.runners.map(h=>h.id)), q=new Map();
 if(ids.size!==race.runners.length||b.runners.length!==ids.size)return null;
 for(const h of b.runners){
   if(!ids.has(h.id)||q.has(h.id))return null;
   if(h.status==="ACTIVE"){if(typeof h.odds!=="string"||!/^[1-9][0-9]*\/[1-9][0-9]*$/.test(h.odds))return null;}
   else if(h.status!=="WITHDRAWN"||h.odds!==null)return null;
   q.set(h.id,h);
 }
 if(![...q.values()].some(h=>h.status==="ACTIVE"))return null;
 return {book:b,quotes:q,closed:now>=off,stale:now<off&&now-t>75*60000};
}
if(typeof module!=="undefined"&&module.exports){module.exports={matchBook};return;}
const host=document.querySelector("#race-overview"), tag=document.querySelector("#public-card"), head=document.querySelector("#race-head");
if(!host||!tag||!head||typeof current!=="function")return;
let publishedAt;try{publishedAt=JSON.parse(tag.textContent).publishedAt;}catch(e){return;}
const panel=document.createElement("section");panel.className="race-overview";
panel.setAttribute("aria-label","Delayed Bet365 WIN odds");
const title=document.createElement("h3");title.textContent="Latest observed WIN odds · hourly";
const note=document.createElement("p");note.setAttribute("aria-live","polite");
const details=document.createElement("div");details.style.overflowX="auto";
panel.append(title,note,details);host.after(panel);
let sidecar=null, loading=true, unavailable=false;
function el(name,txt){const x=document.createElement(name);x.textContent=txt;return x;}
function draw(){
 let m,r;try{[m,r]=current();}catch(e){return;}
 details.replaceChildren();
 const matched=matchBook(sidecar,m.venue,r,publishedAt,Date.now());
 if(!matched){note.textContent=loading?"Looking for the latest verified snapshot…":
   "No hourly snapshot available for this race. Original report benchmark remains unchanged.";return;}
 const {book,quotes,closed,stale}=matched;
 note.textContent=(closed?"Closed · last recorded pre-off snapshot":stale?"Stale · last recorded snapshot":"Delayed snapshot")+
  " · Bet365 WIN · observed "+fmt(book.observedAt)+(unavailable?" · refresh unavailable":"")+
  ". These are observations, not live prices. Evidence ranks and the morning market benchmark remain unchanged.";
 const table=document.createElement("table");table.style.width="100%";table.style.fontSize="13px";
 const hr=document.createElement("tr");for(const x of ["Rank","Horse","Latest WIN odds"])hr.append(el("th",x));
 const thead=document.createElement("thead");thead.append(hr);table.append(thead);
 const tbody=document.createElement("tbody");
 for(const h of [...r.runners].sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||a.name.localeCompare(b.name))){
   const q=quotes.get(h.id), tr=document.createElement("tr");
   tr.append(el("td",String(h.rank??"—")),el("td",h.name),el("td",q.status==="WITHDRAWN"?"Withdrawn":q.odds));tbody.append(tr);
 }
 table.append(tbody);details.append(table);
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
new MutationObserver(draw).observe(head,{childList:true,subtree:true});
draw();refresh();setInterval(refresh,60000);
})();