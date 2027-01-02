/* Race Lens personal shortlist v1.0 — local browser only; never model inputs. */
(() => {
  "use strict";
  const STORE = "race-lens:personal-shortlist:v1";
  const LIMIT = 400;
  const node = document.getElementById("public-card");
  if (!node) return;
  let card;
  try { card = JSON.parse(node.textContent); } catch (_) { return; }
  if (card?.mode !== "public" || !Array.isArray(card.meetings)) return;

  const plain = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v);
  const dateOK = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const timeOK = (v) => typeof v === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
  const clean = (o) => {
    if (!o || !dateOK(o.date) || !timeOK(o.time) || !plain(o.venue, 120) || !plain(o.name, 180) || !plain(o.id, 120)) return null;
    return { date:o.date, venue:o.venue, time:o.time, id:o.id, name:o.name,
      cloth:plain(String(o.cloth??""),20) ? String(o.cloth) : "" };
  };
  const keyFor = (o) => JSON.stringify([o.date,o.venue,o.time,o.id,o.name]);
  const knownById = new Map(), byRace = new Map();
  for (const m of card.meetings) {
    if (!m || !Array.isArray(m.races)) continue;
    for (const r of m.races) {
      if (!r || !Array.isArray(r.runners)) continue;
      const day = typeof r.offAt==="string" && dateOK(r.offAt.slice(0,10)) ? r.offAt.slice(0,10) : String(card.publishedAt??"").slice(0,10);
      const raceList = [];
      for (const h of r.runners) {
        const item=clean({date:day,venue:m.venue,time:r.time,id:h.id,name:h.name,cloth:h.cloth});
        if (!item) continue;
        if (knownById.has(item.id)) return; // public IDs must be unique for exact controls
        knownById.set(item.id,item);raceList.push(item);
      }
      byRace.set(JSON.stringify([m.venue,r.time]),raceList);
    }
  }
  if (!knownById.size) return;

  let saved = new Map(), persistent = true, message = "";
  function parse(raw) {
    let rows=[];
    try { const decoded=JSON.parse(raw??"[]"); if (Array.isArray(decoded)) rows=decoded; } catch (_) {}
    const out = new Map();
    for (const row of rows.slice(0,LIMIT)) { const x=clean(row); if (x) out.set(keyFor(x),x); }
    return out;
  }
  try { saved = parse(localStorage.getItem(STORE)); } catch (_) { persistent=false; }
  function writeList() {
    try { localStorage.setItem(STORE,JSON.stringify([...saved.values()])); persistent=true; }
    catch (_) { persistent=false; }
  }
  const el=(tag,cls,text)=>{
    const e=document.createElement(tag); if(cls)e.className=cls;
    if(text!==undefined)e.textContent=text;return e;
  };
  const btn=(cls,text,action)=>{
    const b=el("button",cls,text);b.type="button";b.addEventListener("click",action);return b;
  };
  const raceHash=(x)=>"#race="+encodeURIComponent(x.venue)+"@"+x.time;
  const raceUrl=(x)=>{
    const hereDate=String(card.publishedAt??"").slice(0,10);
    return (x.date===hereDate? "" : "../"+x.date+"/analysis.html")+raceHash(x);
  };
  const toggle=btn("rl-shortlist-toggle","My shortlist (0)",()=>{
    drawList();
    if (typeof panel.showModal === "function") { if(!panel.open)panel.showModal(); }
    else { panel.setAttribute("open",""); }
    close.focus();
  });
  toggle.id="rl-shortlist-toggle";toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","rl-shortlist-dialog");
  const panel=el("dialog","rl-shortlist-dialog");panel.id="rl-shortlist-dialog";panel.setAttribute("aria-labelledby","rl-shortlist-heading");
  const head=el("div","rl-shortlist-heading");
  const title=el("h2","","My shortlist");title.id="rl-shortlist-heading";
  const close=btn("rl-shortlist-close","Close",()=>{
    if(typeof panel.close==="function")panel.close();else panel.removeAttribute("open");
    toggle.focus();
  });
  head.append(title,close);
  const note=el("p","rl-shortlist-note","Your saved runners only. Personal reference, not a model selection or betting instruction. Saved in this browser; nothing is sent to a server.");
  const region=el("div","rl-shortlist-list");region.setAttribute("aria-label","Saved runners");
  const live=el("p","rl-shortlist-status");live.id="rl-shortlist-status";live.setAttribute("role","status");live.setAttribute("aria-live","polite");
  panel.append(head,note,live,region);
  panel.addEventListener("close",()=>toggle.focus());
  document.body.append(panel);

  const announcer=el("span","rl-shortlist-sr");announcer.setAttribute("role","status");announcer.setAttribute("aria-live","polite");document.body.append(announcer);
  const selectionButtons=new Map();
  function paintButton(b,item) {
    const checked=saved.has(keyFor(item));
    const lab=(checked?"Remove ":"Save ")+item.name+(checked?" from shortlist":" to shortlist");
    if(b.getAttribute("aria-pressed")!==String(checked)) b.setAttribute("aria-pressed",String(checked));
    if(b.getAttribute("aria-label")!==lab)b.setAttribute("aria-label",lab);
    if(b.title!==lab)b.title=lab;
    const next=checked?"✓":"＋"; if(b.textContent!==next)b.textContent=next;
  }
  function updateButtons() {
    for(const [b,item] of selectionButtons) {
      if(!b.isConnected){selectionButtons.delete(b);continue;}
      paintButton(b,item);
    }
    const text="My shortlist ("+saved.size+")";if(toggle.textContent!==text)toggle.textContent=text;
  }
  function saveOrRemove(item) {
    const k=keyFor(item);
    if(saved.has(k)){saved.delete(k);message="Removed "+item.name+" from your shortlist.";}
    else if(saved.size<LIMIT){saved.set(k,item);message="Saved "+item.name+" to your shortlist.";}
    else {message="Your shortlist is full. Remove a saved runner first.";}
    writeList();updateButtons();
    announcer.textContent=message+(persistent?"":" Browser storage unavailable.");
    if(panel.open)drawList();
  }
  function createSave(item){
    const b=btn("rl-shortlist-save","",ev=>{
      // neither a sort, runner-notes action, comparison selection nor a details expansion
      ev.stopPropagation();ev.preventDefault();saveOrRemove(item);
    });
    b.dataset.rlShortlistId=item.id;selectionButtons.set(b,item);paintButton(b,item);return b;
  }
  function drawList() {
    region.replaceChildren();
    const status=(message?message+" ":"")+(persistent?"":"Browser storage is unavailable; this list lasts only while this page is open.");
    live.textContent=status;
    if(!saved.size){region.append(el("p","rl-shortlist-empty","No saved runners yet. Use the ＋ button beside any runner to add one."));return;}
    const sorted=[...saved.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.venue.localeCompare(b.venue)||a.name.localeCompare(b.name));
    for(const item of sorted){
      const row=el("article","rl-shortlist-item");
      const content=el("div","rl-shortlist-item-info");
      const a=el("a","rl-shortlist-race-link",item.name);
      a.href=raceUrl(item);a.setAttribute("aria-label",item.name+", "+item.venue+" "+item.time+" on "+item.date+"; open race");
      a.addEventListener("click",()=>{
        // The layout's hash router handles the navigation. Close dialog before leaving.
        if(typeof panel.close==="function")panel.close();else panel.removeAttribute("open");
      });
      content.append(a,el("p","rl-shortlist-race-meta",item.date+" · "+item.venue+" "+item.time+(item.cloth?" · No. "+item.cloth:"")));
      const remove=btn("rl-shortlist-remove","Remove",()=>{
        const oldIndex=Array.from(region.querySelectorAll(".rl-shortlist-remove")).indexOf(remove);
        saveOrRemove(item);
        const remain=region.querySelectorAll(".rl-shortlist-remove");
        (remain[Math.min(oldIndex,remain.length-1)]||close).focus();
      });
      remove.setAttribute("aria-label","Remove "+item.name+" from shortlist");
      row.append(content,remove);region.append(row);
    }
  }
  function currentRaceItems(){
    const m=document.querySelector('#meetings [aria-pressed="true"][data-index]');
    const r=document.querySelector('#races [aria-pressed="true"][data-index]');
    if(!m||!r) return [];
    const meeting=card.meetings[Number(m.dataset.index)];
    const race=meeting?.races[Number(r.dataset.index)];
    if(!race) return [];
    // Protect against Open local card intentionally showing different data from public-card.
    if(m.querySelector("strong")?.textContent.trim()!==meeting.venue ||
      r.querySelector("strong")?.textContent.trim()!==race.time) return [];
    return byRace.get(JSON.stringify([meeting.venue,race.time]))||[];
  }
  function sync(){
    const anchor=document.getElementById("rl-shortlist-nav")||document.querySelector("header.header .nav");
    if(anchor&&toggle.parentNode!==anchor)anchor.append(toggle);
    const entries=currentRaceItems();
    const byId=new Map(entries.map(e=>[e.id,e]));
    const view=document.getElementById("view");
    if(view){
      // Original field and companion table rows, not any generated notes content.
      for(const runner of view.querySelectorAll("button.runner[data-runner]")){
        const item=byId.get(runner.dataset.runner);
        if(!item || runner.textContent.trim()!==item.name) continue;
        const parent=runner.parentElement;
        if(!parent||parent.querySelector(".rl-shortlist-save"))continue;
        runner.insertAdjacentElement("afterend",createSave(item));
      }
      // Legacy quick view: add a sibling control rather than a button nested in summary.
      for(const row of view.querySelectorAll("details.quick-row")){
        if(row.parentElement?.classList.contains("rl-shortlist-quick-row"))continue;
        const nameBox=row.querySelector(".quick-name");
        if(!nameBox)continue;
        const name=(Array.from(nameBox.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join("")).trim();
        const cloth=nameBox.querySelector("small")?.textContent??"";
        const items=entries.filter(e=>e.name===name&&cloth.startsWith("No. "+e.cloth+" "));
        if(items.length!==1)continue;
        const wrapper=el("div","rl-shortlist-quick-row");
        row.before(wrapper);wrapper.append(row,createSave(items[0]));
        wrapper.parentElement?.classList.add("rl-shortlist-quick");
      }
    }
    // Optional separate card markup; same identity validation if future layout uses it.
    for(const row of document.querySelectorAll("[data-rl-mobile-runner]")){
      const item=byId.get(row.dataset.rlMobileRunner),actions=row.querySelector(".rl-mobile-actions");
      if(item&&actions&&!actions.querySelector(".rl-shortlist-save"))actions.append(createSave(item));
    }
    updateButtons();
  }
  let scheduled=false;
  const queue=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;sync();});};
  const observer=new MutationObserver(queue);observer.observe(document.body,{childList:true,subtree:true});
  window.addEventListener("storage",e=>{if(e.key===STORE||e.key===null){saved=parse(e.key===null?null:e.newValue);persistent=true;message="Shortlist updated in another tab.";updateButtons();if(panel.open)drawList();}});
  // The older public layout has no hash routing. Permit the same links there if no new nav exists.
  function fallbackRoute(){
    if(document.getElementById("rl-shortlist-nav"))return;
    const match=/^#race=(.+)@((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(location.hash);
    if(!match)return;
    let venue;try{venue=decodeURIComponent(match[1]);}catch(_){return;}
    const mi=card.meetings.findIndex(m=>m.venue===venue);if(mi<0)return;
    const ri=card.meetings[mi].races.findIndex(r=>r.time===match[2]);if(ri<0)return;
    const mb=document.querySelector('#meetings [data-index="'+mi+'"]');if(!mb)return;
    if(mb.getAttribute("aria-pressed")!=="true")mb.click();
    const rb=document.querySelector('#races [data-index="'+ri+'"]');if(rb&&rb.getAttribute("aria-pressed")!=="true")rb.click();
  }
  window.addEventListener("hashchange",fallbackRoute);
  sync();
  // Wait for deferred layout asset before deciding whether legacy hash routing is necessary.
  requestAnimationFrame(fallbackRoute);
})();

