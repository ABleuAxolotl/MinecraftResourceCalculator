// ---- Your Inventory (Materials plan page) ----
// Add what you own by hand (click an item), paste a list, or upload a screenshot of your in-game inventory.
// What you own is subtracted from the plan (S.have). The "Recommended recipes" switch now lives on the Materials plan page.
(function(){
  if(PAGE!="inventory")return;
  const P=$("invPanel"),esc=s=>String(s).replace(/[<>&"]/g,"");
  let built=false,editing=null,lastKey="",delMode=false;
  // ---------- undo toast ----------
  let undoSnap=null,toastT=null;
  const snap=()=>JSON.stringify(S.have);
  function toast(msg,before){
    undoSnap=before;const t=$("ivToast");
    t.innerHTML=`<span>${esc(msg)}</span>${before?`<button class="btn pri" type="button" id="ivUndo">Undo</button>`:""}<button class="x" type="button" id="ivToastX" aria-label="Dismiss">×</button>`;
    t.hidden=false;clearTimeout(toastT);toastT=setTimeout(hideToast,10000);
  }
  function hideToast(){clearTimeout(toastT);$("ivToast").hidden=true;undoSnap=null}
  $("ivToast").addEventListener("click",e=>{
    if(e.target.closest("#ivToastX"))return hideToast();
    if(e.target.closest("#ivUndo")&&undoSnap){S.have=JSON.parse(undoSnap);hideToast();plan();drawGrid2()}
  });

  // ---------- panel ----------
  function build(){
    built=true;
    P.innerHTML=`<div class="invtop">
      <div class="invbar">
        <button class="btn pri" id="ivAddBtn" type="button">+ Add an item</button>
        <button class="btn pri" id="ivPasteBtn" type="button">Paste a list</button>
        <button class="btn pri" id="ivShotBtn" type="button">Upload a screenshot</button>
        <button class="btn" id="ivClear" type="button">Clear inventory</button>
        <button class="btn danger" id="ivDel" type="button">Delete an item</button>
        <span class="vsep" aria-hidden="true"></span>
        <button class="btn" id="ivExp" type="button" title="Save your inventory as a file">Export</button>
        <button class="btn" id="ivImp" type="button" title="Load an inventory file">Import</button>
        <input type="file" id="ivImpFile" accept=".json,application/json" hidden>
      </div>
      <div class="delbar" id="ivDelBar" hidden><span>Delete mode: click an item's × to remove it from your inventory.</span><button class="btn danger" id="ivDelDone" type="button">Done</button></div>
      <input id="ivq" class="search" type="search" placeholder="Search your items…" aria-label="Search your items" autocomplete="off">
      <div class="invbar">
        <div class="seg" id="ivSort" role="group" aria-label="Item order"><button class="tab" type="button" data-sort="game">Game order</button><button class="tab" type="button" data-sort="az">A–Z</button></div>
        <span class="hint" id="ivCount" style="margin:0"></span>
      </div>
      <p class="hint" style="margin:0">Only the items you own are shown. Click one to change its amount (set it to 0 to remove it). The Materials plan subtracts what you own.</p>
    </div>
    <div class="gw"><div class="grid" id="ivGrid"></div></div>`;
    $("ivq").oninput=e=>{S.q=e.target.value;drawGrid2()};
    $("ivSort").onclick=e=>{const b=e.target.closest("[data-sort]");if(!b)return;S.az=b.dataset.sort=="az";try{localStorage.setItem(AZK,S.az?"1":"0")}catch(x){}drawGrid2()};
    let clrT=null;const clrBtn=$("ivClear"),clrReset=()=>{clearTimeout(clrT);clrT=null;clrBtn.textContent="Clear inventory";clrBtn.classList.remove("danger")};
    clrBtn.onclick=()=>{
      if(!clrT){const n=Object.keys(S.have).filter(id=>S.have[id]>0&&I[id]).length;clrBtn.textContent=`Click again to clear all ${n} item${n==1?"":"s"}`;clrBtn.classList.add("danger");clrT=setTimeout(clrReset,4000);return}
      clrReset();const b=snap();S.have={};plan();drawGrid2();toast("Inventory cleared.",b)};
    clrBtn.addEventListener("blur",clrReset);
    $("ivExp").onclick=exportInv;$("ivImp").onclick=()=>$("ivImpFile").click();$("ivImpFile").onchange=e=>{readImport(e.target.files[0]);e.target.value=""};
    $("ivDel").onclick=()=>setDelMode(!delMode);$("ivDelDone").onclick=()=>setDelMode(false);
    $("ivAddBtn").onclick=openPick;
    $("ivPasteBtn").onclick=openPaste;$("ivShotBtn").onclick=openShot;
    const g=$("ivGrid");
    g.onclick=e=>{const s=e.target.closest(".slot");if(!s||e.target.closest(".ivqin"))return;if(delMode)setHave(s.dataset.id,0);else openEdit(s)};
    document.addEventListener("pointerdown",e=>{if(editing&&!e.target.closest(".ivqin"))commitEdit()},true);
    drawGrid2();
  }
  function ids2(){
    const q=S.q.trim().toLowerCase(),pos={};BOARD.forEach((id,i)=>pos[id]=i);
    let ids=Object.keys(S.have).filter(id=>S.have[id]>0&&I[id]&&!id.startsWith("__")&&(!q||I[id].name.toLowerCase().includes(q)));
    ids.sort(S.az?(a,b)=>I[a].name.localeCompare(I[b].name,undefined,{numeric:true}):(a,b)=>(pos[a]??1e9)-(pos[b]??1e9));
    return ids;
  }
  const tileStk=(n,id)=>stackOf(id)==1?(n>1?n+" slots":""):stackTxt(n,id);
  function slotHtml(id){const it=I[id],n=S.have[id]||0;
    return `<button class="slot named${n?" has":""}" data-id="${id}" title="${esc(it.name)}" aria-label="${esc(it.name)}">${icon(it)}${slotNm(id)}${n?`<span class="cnt">${n}</span>`:""}${n&&tileStk(n,id)?`<small class="stk">${esc(tileStk(n,id))}</small>`:""}${delMode?'<span class="dx" aria-hidden="true">×</span>':""}</button>`}
  function setDelMode(on){
    delMode=!!on;commitEdit();
    $("ivDel").textContent=delMode?"Exit delete mode":"Delete an item";
    $("ivDelBar").hidden=!delMode;$("ivGrid").classList.toggle("delmode",delMode);drawGrid2();
  }
  function drawGrid2(){
    commitEdit();
    const ids=ids2(),g=$("ivGrid");
    const owned=Object.keys(S.have).some(id=>S.have[id]>0&&I[id]);
    g.innerHTML=ids.length?ids.map(slotHtml).join(""):`<p class="empty big">${owned?"None of your items match \""+esc(S.q)+"\".":"Your inventory is empty. Add an item, paste a list or upload a screenshot."}</p>`;
    sync();
  }
  function sync(){
    if(!built)return;
    document.querySelectorAll("#ivSort [data-sort]").forEach(b=>b.setAttribute("aria-selected",String((b.dataset.sort=="az")==!!S.az)));
    const owned=Object.keys(S.have).filter(id=>S.have[id]>0&&I[id]).length;
    $("ivCount").textContent=`${owned} item${owned==1?"":"s"} owned`;
    $("ivClear").disabled=!owned;
    if(!owned&&delMode){delMode=false;$("ivDel").textContent="Delete an item";$("ivDelBar").hidden=true;$("ivGrid").classList.remove("delmode")}
    $("ivDel").disabled=!owned;$("ivExp").disabled=!owned;const pc=document.getElementById("planCount");if(pc)pc.textContent="";
  }
  build();

  // ---------- inline amount ----------
  function setHave(id,v){
    if(v>0)S.have[id]=v;else{if(S.have[id])toast("Removed "+I[id].name+".",snap());delete S.have[id]}
    plan();drawGrid2();
  }
  function openEdit(s){
    commitEdit();const id=s.dataset.id;editing=id;s.classList.add("sel");
    const c=s.querySelector(".cnt");if(c)c.hidden=true;const sk=s.querySelector(".stk");if(sk)sk.hidden=true;
    const i=document.createElement("input");i.type="number";i.min=0;i.className="ivqin";i.value=S.have[id]||0;i.setAttribute("aria-label","Amount of "+I[id].name);
    i.onkeydown=e=>{if(e.key=="Enter"){e.preventDefault();commitEdit()}else if(e.key=="Escape"){e.preventDefault();closeEdit()}};
    s.appendChild(i);i.focus();i.select();
  }
  function closeEdit(){
    if(!editing)return;const s=document.querySelector(`#ivGrid .slot[data-id="${editing}"]`);editing=null;
    if(s){s.classList.remove("sel");const i=s.querySelector(".ivqin");if(i)i.remove();const c=s.querySelector(".cnt");if(c)c.hidden=false;const sk=s.querySelector(".stk");if(sk)sk.hidden=false}
  }
  function commitEdit(){
    if(!editing)return;const id=editing,s=document.querySelector(`#ivGrid .slot[data-id="${id}"]`),i=s&&s.querySelector(".ivqin"),raw=i?i.value:"";
    closeEdit();if(raw==="")return;setHave(id,Math.max(0,Math.floor(+raw)||0));
  }

  // ---------- add one item by hand ----------
  let pickQ="";
  function drawPick(){
    const q=pickQ.trim().toLowerCase(),inB=new Set(BOARD),ok=id=>I[id]&&!id.startsWith("__")&&!HID.has(id)&&!(S.surv&&notSurv(id))&&(!q||I[id].name.toLowerCase().includes(q));
    const ids=BOARD.filter(ok).concat(q?Object.keys(I).filter(id=>!inB.has(id)&&ok(id)):[]);
    $("ivPickGrid").innerHTML=ids.length?ids.map(id=>`<button class="slot named${S.have[id]?" has":""}" type="button" data-id="${id}" title="${esc(I[id].name)}" aria-label="${esc(I[id].name)}">${icon(I[id])}${slotNm(id)}${S.have[id]?`<span class="cnt">${S.have[id]}</span>`:""}${S.have[id]&&tileStk(S.have[id],id)?`<small class="stk">${esc(tileStk(S.have[id],id))}</small>`:""}</button>`).join(""):`<p class="empty big">No items found.</p>`;
  }
  // Click an item: an amount box opens inside it (new items start at 1). Enter or a click anywhere else confirms.
  // The window stays open. It closes with ×, a click outside the box, or Enter when no amount is being edited.
  let pEd=null;
  function pickSlot(id){return document.querySelector(`#ivPickGrid .slot[data-id="${id}"]`)}
  function pickPaint(id){
    const b=pickSlot(id);if(!b)return;const n=S.have[id]||0;
    b.classList.toggle("has",n>0);let c=b.querySelector(".cnt");
    if(n>0){if(!c){c=document.createElement("span");c.className="cnt";b.appendChild(c)}c.textContent=n;c.hidden=false}else if(c)c.remove();
    let k=b.querySelector(".stk");const t=n>0?tileStk(n,id):"";
    if(t){if(!k){k=document.createElement("small");k.className="stk";b.appendChild(k)}k.textContent=t;k.hidden=false}else if(k)k.remove();
  }
  function pickClose(){ // remove the amount box without saving
    if(!pEd)return;const id=pEd,b=pickSlot(id);pEd=null;
    if(b){b.classList.remove("sel");const i=b.querySelector(".ivqin");if(i)i.remove();const c=b.querySelector(".cnt");if(c)c.hidden=false;const k=b.querySelector(".stk");if(k)k.hidden=false}
  }
  function pickCommit(){
    if(!pEd)return false;const id=pEd,b=pickSlot(id),i=b&&b.querySelector(".ivqin"),raw=i?i.value:"";
    pickClose();
    if(raw!==""){const v=Math.max(0,Math.floor(+raw)||0);if(v>0)S.have[id]=v;else delete S.have[id];plan();drawGrid2();pickPaint(id)}
    return true;
  }
  function pickOpenEdit(b){
    pickCommit();const id=b.dataset.id;pEd=id;b.classList.add("sel");
    const c=b.querySelector(".cnt");if(c)c.hidden=true;const k=b.querySelector(".stk");if(k)k.hidden=true;
    const i=document.createElement("input");i.type="number";i.min=0;i.className="ivqin";i.value=S.have[id]||1;i.setAttribute("aria-label","Amount of "+I[id].name);
    i.onkeydown=e=>{
      if(e.key=="Enter"){e.preventDefault();e.stopPropagation();pickCommit();$("ivPickQ").focus()}
      else if(e.key=="Escape"){e.preventDefault();e.stopPropagation();pickClose();$("ivPickQ").focus()}
    };
    b.appendChild(i);i.focus();i.select();
  }
  function openPick(){pEd=null;pickQ="";$("ivPickQ").value="";drawPick();$("ivPick").showModal();$("ivPickQ").focus()}
  $("ivPickQ").oninput=e=>{pickCommit();pickQ=e.target.value;drawPick()};
  const closePick=()=>{pickCommit();$("ivPick").close()};
  $("ivPickClose").onclick=closePick;
  $("ivPick").addEventListener("cancel",e=>{if(pEd){e.preventDefault();pickClose()}}); // Esc cancels the amount box first
  $("ivPick").addEventListener("keydown",e=>{
    if(e.key!="Enter"||e.target.closest(".ivqin")||e.target.closest(".slot"))return;
    e.preventDefault();closePick(); // Enter again (nothing being edited) closes
  });
  $("ivPick").addEventListener("click",e=>{
    if(e.target==$("ivPick"))return closePick();
    if(e.target.closest(".ivqin"))return;
    const b=e.target.closest(".slot");
    if(b)pickOpenEdit(b);else pickCommit(); // a click anywhere else confirms
  });

  // ---------- export / import (a .json file) ----------
  function exportInv(){
    const items=Object.keys(S.have).filter(id=>S.have[id]>0&&I[id]&&!id.startsWith("__")).map(id=>({id,name:I[id].name,amount:S.have[id]}));
    if(!items.length)return;
    const d=new Date(),pad=n=>String(n).padStart(2,"0"),stamp=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
    const blob=new Blob([JSON.stringify({app:"minecraft-resource-calculator",type:"inventory",version:1,exported:d.toISOString(),items},null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`minecraft-inventory-${stamp}.json`;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    toast(`Exported ${items.length} item${items.length==1?"":"s"} to ${a.download}.`,null);
  }
  // accepts this app's export, or a plain {"oak_log":64} map, or a list of {id|name, amount}
  function parseImport(txt){
    let d;try{d=JSON.parse(txt)}catch(e){return null}
    const src=d&&typeof d=="object"?(d.items||d.have||d):null;if(!src||typeof src!="object")return null;
    const map={},miss=[],entries=Array.isArray(src)?src.filter(x=>x&&typeof x=="object").map(x=>({key:x.id||x.name,id:x.id,name:x.name,n:+(x.amount??x.n??x.count??x.qty)})):Object.keys(src).map(k=>({key:k,id:k,name:k,n:+(src[k]&&typeof src[k]=="object"?(src[k].amount??src[k].n??src[k].count):src[k])}));
    entries.forEach(x=>{
      if(!isFinite(x.n)||x.n<=0)return;
      const id=(x.id&&I[x.id]&&!String(x.id).startsWith("__"))?x.id:(x.name?BBParse.find(String(x.name)):null);
      if(!id){miss.push(String(x.key));return}
      map[id]=(map[id]||0)+Math.floor(x.n);
    });
    return{found:Object.keys(map).map(id=>({id,n:map[id]})),miss};
  }
  let impFound=[];
  function readImport(file){
    if(!file)return;
    const r=new FileReader();
    r.onload=()=>{
      const p=parseImport(String(r.result));
      if(!p||(!p.found.length&&!p.miss.length)){toast("That file has no inventory in it.",null);return}
      impFound=p.found;$("ivimFile").textContent=file.name;
      $("ivimCount").textContent="Found "+p.found.length+(p.found.length==1?" item":" items");
      $("ivimSum").textContent=p.found.length?p.found.reduce((a,b)=>a+b.n,0).toLocaleString()+" pieces":"";
      $("ivimPrev").innerHTML=p.found.map(f=>`<div class="row">${icon(I[f.id])}<div class="t">${esc(I[f.id].name)}</div><b>${f.n}</b></div>`).join("")
        +(p.miss.length?`<div class="plmiss"><b>Not recognised (${p.miss.length}):</b><br>${p.miss.map(esc).join("<br>")}</div>`:"");
      $("ivimAdd").disabled=$("ivimReplace").disabled=!p.found.length;
      $("ivImpD").showModal();
    };
    r.onerror=()=>toast("The file could not be read.",null);
    r.readAsText(file);
  }
  $("ivimClose").onclick=$("ivimCancel").onclick=()=>$("ivImpD").close();
  $("ivimAdd").onclick=()=>{applyInv(impFound,false);$("ivImpD").close()};
  $("ivimReplace").onclick=()=>{applyInv(impFound,true);$("ivImpD").close()};
  $("ivImpD").addEventListener("click",e=>{if(e.target==$("ivImpD"))$("ivImpD").close()});

  // ---------- add to inventory (shared by paste + screenshot) ----------
  function applyInv(list,replace){
    const b=snap(),cnt=list.filter(f=>I[f.id]&&f.n>0).length;
    if(replace)S.have={};
    list.forEach(f=>{if(I[f.id]&&f.n>0)S.have[f.id]=(replace?0:(S.have[f.id]||0))+f.n});
    drawGrid2();plan();
    toast(replace?`Inventory replaced (${cnt} item${cnt==1?"":"s"}).`:`Added ${cnt} item${cnt==1?"":"s"}.`,b);
  }

  // ---------- paste a list ----------
  let pfound=[],pmiss=[];
  function pasteDraw(){
    const r=BBParse.parseText($("ivpText").value);pfound=r.found;pmiss=r.miss;
    $("ivpCount").textContent="Found "+pfound.length+(pfound.length==1?" item":" items");
    $("ivpSum").textContent=pfound.length?pfound.reduce((a,b)=>a+b.n,0).toLocaleString()+" pieces":"";
    $("ivpPrev").innerHTML=(pfound.length?pfound.map(f=>`<div class="row">${icon(I[f.id])}<div class="t">${esc(I[f.id].name)}</div><b>${f.n}</b></div>`).join(""):`<p class="empty">${$("ivpText").value.trim()?"Nothing recognised yet.":"Your items show up here as you paste."}</p>`)
      +(pmiss.length?`<div class="plmiss"><b>Not recognised (${pmiss.length}):</b><br>${pmiss.map(esc).join("<br>")}</div>`:"");
    $("ivpAdd").disabled=$("ivpReplace").disabled=!pfound.length;
  }
  function openPaste(){$("ivPaste").showModal();pasteDraw();$("ivpText").focus()}
  $("ivpText").oninput=pasteDraw;
  $("ivpClose").onclick=$("ivpCancel").onclick=()=>$("ivPaste").close();
  $("ivpAdd").onclick=()=>{applyInv(pfound,false);$("ivpText").value="";$("ivPaste").close()};
  $("ivpReplace").onclick=()=>{applyInv(pfound,true);$("ivpText").value="";$("ivPaste").close()};
  const readTxt=f=>{if(!f)return;const r=new FileReader();r.onload=()=>{$("ivpText").value=($("ivpText").value?$("ivpText").value+"\n":"")+r.result;pasteDraw()};r.readAsText(f)};
  $("ivpFile").onchange=e=>{readTxt(e.target.files[0]);e.target.value=""};
  $("ivPaste").addEventListener("click",e=>{if(e.target==$("ivPaste"))$("ivPaste").close()});
  $("ivPaste").addEventListener("dragover",e=>e.preventDefault());
  $("ivPaste").addEventListener("drop",e=>{e.preventDefault();readTxt(e.dataTransfer.files&&e.dataTransfer.files[0])});

  // ---------- screenshot import ----------
  // 1) find the inventory slots (Minecraft draws a dark #373737 line along the top of every slot), 2) read the stack count (white 5x7 digits),
  // 3) match the icon in the slot with the textures (12x12 colour signatures from js/icon-sigs.js). You review everything before it is added.
  const DIGITS={0:[".###.","#...#","#..##","#.#.#","##..#","#...#",".###."],1:["..#..",".##..","..#..","..#..","..#..","..#..",".###."],
    2:[".###.","#...#","....#","...#.","..#..",".#...","#####"],3:[".###.","#...#","....#","..##.","....#","#...#",".###."],
    4:["...#.","..##.",".#.#.","#..#.","#####","...#.","...#."],5:["#####","#....","####.","....#","....#","#...#",".###."],
    6:["..##.",".#...","#....","####.","#...#","#...#",".###."],7:["#####","....#","...#.","..#..",".#...",".#...",".#..."],
    8:[".###.","#...#","#...#",".###.","#...#","#...#",".###."],9:[".###.","#...#","#...#",".####","....#","...#.",".##.."]};
  // The newer Minecraft font draws some digits differently (the 4 has its stem in the last column). Variants are tried too, the closest one wins.
  const ALT={4:[["...##","..#.#",".#..#","#...#","#####","....#","....#"]]};
  const VARS=[];Object.keys(DIGITS).forEach(d=>VARS.push([d,DIGITS[d]]));Object.keys(ALT).forEach(d=>ALT[d].forEach(g=>VARS.push([d,g])));
  // each digit trimmed to its ink columns, as a list of 7 row-bitstrings
  const GLY=Object.keys(DIGITS).map(k=>{const rows=DIGITS[k];let c0=5,c1=-1;rows.forEach(r=>{for(let i=0;i<5;i++)if(r[i]=="#"){c0=Math.min(c0,i);c1=Math.max(c1,i)}});
    return{d:k,w:c1-c0+1,rows:rows.map(r=>r.slice(c0,c1+1))}});
  let sigs=null,cands=null,sigPromise=null;
  function loadSigs(){
    if(sigPromise)return sigPromise;
    sigPromise=new Promise((res,rej)=>{
      if(window.BB_SIGS)return res();
      const sc=document.createElement("script");sc.src="js/icon-sigs.js";sc.onload=()=>res();sc.onerror=()=>{sigPromise=null;rej(new Error("Could not load js/icon-sigs.js"))};document.head.appendChild(sc);
    }).then(()=>{
      const N=BB_SIGS.n,dec=b=>{const t=atob(b),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};
      cands=[];const seen=new Set();
      Object.keys(I).forEach(id=>{const it=I[id];if(id.startsWith("__")||!it.img||seen.has(it.img))return;const b=BB_SIGS.s[it.img];if(!b)return;seen.add(it.img);cands.push({id,sig:dec(b)})});
    });
    return sigPromise;
  }
  function pixelsOf(img){const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0);return{W,H,D:g.getImageData(0,0,W,H).data}}
  function findSlots(W,H,D){
    const dark=i=>{const r=D[i],g=D[i+1],b=D[i+2];return Math.abs(r-55)<=16&&Math.abs(g-55)<=16&&Math.abs(b-55)<=16};
    const runs=[],hist={};
    for(let y=0;y<H;y++){let x=0;while(x<W){if(dark((y*W+x)*4)){let x0=x;while(x<W&&dark((y*W+x)*4))x++;const len=x-x0;if(len>=10&&len<=W/2){runs.push({x:x0,y,len});hist[len]=(hist[len]||0)+1}}else x++}}
    if(!runs.length)return null;
    // most common run length (+-1 px) = the top edge of a slot
    let L=0,best=0;for(const k in hist){const l=+k,c=(hist[l-1]||0)+hist[l]+(hist[l+1]||0);if(c>best){best=c;L=l}}
    let top=runs.filter(r=>Math.abs(r.len-L)<=1);
    // keep only the first row of a thick (scaled) line
    const key=new Set(top.map(r=>r.x+","+r.y));top=top.filter(r=>!key.has(r.x+","+(r.y-1)));
    // GUI scale from the distance between neighbouring slots on one row (18 units); fall back to run length / 17
    const rows={};top.forEach(r=>{(rows[r.y]=rows[r.y]||[]).push(r.x)});const dh={};
    for(const y in rows){const xs=rows[y].sort((a,b)=>a-b);for(let i=1;i<xs.length;i++){const d=xs[i]-xs[i-1];if(d>=L*0.9)dh[d]=(dh[d]||0)+1}}
    let pitch=0,pb=0;for(const k in dh){if(dh[k]>pb){pb=dh[k];pitch=+k}}
    let s=pitch?pitch/18:L/17;if(Math.abs(s-Math.round(s))<0.08)s=Math.round(s);
    if(s<1||s>16||Math.abs(L-17*s)>Math.max(3,s*1.6))s=L/17;
    // a real slot also has a dark line down its left edge and a white line along its bottom edge (ignores dark/white spots inside item icons)
    const real=r=>{let d=0,w=0;for(let k=1;k<=8;k++){const p=sample(D,W,H,r.x+s*.5,r.y+(k+.5)*s);if(p&&p[0]<100&&p[1]<100&&p[2]<100)d++;
      if(k<=4){const q=sample(D,W,H,r.x+(k+.5)*s,r.y+17.5*s);if(q&&q[0]>212&&q[1]>212&&q[2]>212)w++}} // the bottom line is only checked near the top-left: stack counts are drawn over the rest
      return d>=7&&(w>=3||d==8)};
    const good=top.filter(real).sort((a,b)=>a.y-b.y||a.x-b.x),uniq=[];
    good.forEach(r=>{if(!uniq.some(q=>Math.abs(q.x-r.x)<=s*3&&Math.abs(q.y-r.y)<=s*3))uniq.push(r)}); // a noisy (blurry or compressed) line can be found twice
    return{slots:uniq.map(r=>({x:r.x+s,y:r.y+s})),s,L};
  }
  const sample=(D,W,H,x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return null;const i=(y*W+x)*4;return[D[i],D[i+1],D[i+2]]};
  function readCount(W,H,D,ox,oy,s){
    // The stack count is drawn at a fixed place: right-aligned, each digit takes 6 units (5 ink + 1 gap), rows 9..15 of the slot.
    // Digits are white with a dark shadow one unit down-right. For 1..4 digits, compare each cell with the digit bitmaps.
    const U=16,rows=[];
    for(let v=9;v<=15;v++){const row=[];for(let u=0;u<U;u++){
      const p=sample(D,W,H,ox+(u+.5)*s,oy+(v+.5)*s),q=sample(D,W,H,ox+(u+1.5)*s,oy+(v+1.5)*s);
      row.push(!!p&&p[0]>=228&&p[1]>=228&&p[2]>=228&&!!q&&(q[0]<135||(q[0]>=228&&q[1]>=228)))}rows.push(row)}
    const ink=(r,u)=>u>=0&&u<U&&rows[r][u]?1:0;
    const total=rows.reduce((a,r)=>a+r.filter(Boolean).length,0);
    let best={cost:total,n:0,digits:""};          // n = 0 digits: nothing is written, the stack is 1
    for(let n=1;n<=4;n++){
      const o0=17-6*n;let cost=0,txt="";
      for(let k=0;k<n;k++){const o=o0+6*k;let bd=null,bs=99;
        for(const [d,G] of VARS){let diff=0;for(let r=0;r<7;r++)for(let c=0;c<5;c++)if(ink(r,o+c)!=(G[r][c]=="#"?1:0))diff++;if(diff<bs){bs=diff;bd=d}}
        cost+=bs;txt+=bd}
      for(let r=0;r<7;r++)for(let u=0;u<Math.min(o0,U);u++)cost+=ink(r,u); // ink left of the digits means this is not the number
      if(cost<best.cost){best={cost,n,digits:txt}}}
    if(best.n==0)return{n:1,ok:total<=3,digits:0};
    return{n:Math.min(+best.digits,9999),ok:best.cost<=6,digits:best.n,cost:best.cost};
  }
  function slotSig(W,H,D,ox,oy,s){
    const N=BB_SIGS.n,sig=new Float32Array(N*N*3),sz=16*s;
    for(let cy=0;cy<N;cy++)for(let cx=0;cx<N;cx++){
      const x0=Math.floor(ox+cx*sz/N),x1=Math.max(x0+1,Math.floor(ox+(cx+1)*sz/N)),y0=Math.floor(oy+cy*sz/N),y1=Math.max(y0+1,Math.floor(oy+(cy+1)*sz/N));
      let r=0,g=0,b=0,n=0;for(let y=y0;y<y1&&y<H;y++)for(let x=x0;x<x1&&x<W;x++){const i=(y*W+x)*4;r+=D[i];g+=D[i+1];b+=D[i+2];n++}
      const k=(cy*N+cx)*3;if(n){sig[k]=r/n;sig[k+1]=g/n;sig[k+2]=b/n}
    }
    return sig;
  }
  function matchSig(sig,digits){
    const N=BB_SIGS.n,res=[];
    for(const c of cands){let d=0,w=0;
      for(let cy=0;cy<N;cy++)for(let cx=0;cx<N;cx++){const k=(cy*N+cx)*3,wt=(digits&&cy>=Math.floor(9*N/16)&&cx>=Math.floor((17-6*digits)*N/16))?0:(cx>=N/2&&cy>=N*.55)?.5:1;
        const dr=sig[k]-c.sig[k],dg=sig[k+1]-c.sig[k+1],db=sig[k+2]-c.sig[k+2];d+=wt*(dr*dr+dg*dg+db*db);w+=wt}
      res.push({id:c.id,d:Math.sqrt(d/w/3)})}
    res.sort((a,b)=>a.d-b.d);return res.slice(0,6);
  }
  function isEmpty(sig){
    const n=sig.length/3;let mr=0,mg=0,mb=0;for(let i=0;i<n;i++){mr+=sig[i*3];mg+=sig[i*3+1];mb+=sig[i*3+2]}mr/=n;mg/=n;mb/=n;
    let mx=0;for(let i=0;i<n;i++)mx=Math.max(mx,Math.abs(sig[i*3]-mr),Math.abs(sig[i*3+1]-mg),Math.abs(sig[i*3+2]-mb));
    return mx<30;
  }
  function thumb(img,ox,oy,s){const c=document.createElement("canvas");c.width=c.height=48;const g=c.getContext("2d");g.imageSmoothingEnabled=false;
    try{g.drawImage(img,ox,oy,16*s,16*s,0,0,48,48)}catch(e){}return c.toDataURL()}
  async function analyze(img){
    await loadSigs();
    const {W,H,D}=pixelsOf(img),f=findSlots(W,H,D);
    if(!f||!f.slots.length)return{slots:[],s:0};
    const out=[];
    f.slots.sort((a,b)=>a.y-b.y||a.x-b.x).forEach(p=>{
      if(p.x+16*f.s>W+1||p.y+16*f.s>H+1)return;
      const sig=slotSig(W,H,D,p.x,p.y,f.s);if(isEmpty(sig))return;
      const cnt=readCount(W,H,D,p.x,p.y,f.s),m=matchSig(sig,cnt.digits);
      out.push({x:p.x,y:p.y,thumb:thumb(img,p.x,p.y,f.s),cands:m,id:m[0].id,n:cnt.n,cok:cnt.ok,conf:m[0].d<22?"good":m[0].d<38?"ok":"low"});
    });
    const xs=f.slots.map(p=>p.x),ys=f.slots.map(p=>p.y),s2=f.s;
    return{slots:out,s:f.s,total:f.slots.length,W,H,box:{x0:Math.min(...xs),y0:Math.min(...ys),x1:Math.max(...xs)+16*s2,y1:Math.max(...ys)+16*s2}};
  }

  // ---------- screenshot dialog ----------
  const showCols=on=>{$("ivsCols").hidden=!on;$("ivsTools").hidden=!on};
  let shotSlots=[],shotUrl=null,shotDim=null;
  const names=()=>{const dl=$("ivNames");if(!dl.children.length)dl.innerHTML=Object.keys(I).filter(id=>!id.startsWith("__")).map(id=>`<option value="${esc(I[id].name)}"></option>`).join("")};
  function openShot(){$("ivShot").showModal();names();if(!shotSlots.length)shotMsg("Upload, drop or paste (Ctrl+V) a screenshot of your Minecraft inventory, chest or shulker box. It works best with the default look at any GUI scale. You can fix anything before adding.")}
  function shotMsg(t,err){$("ivsMsg").textContent=t;$("ivsMsg").classList.toggle("err",!!err);}
  function drawBoxes(){
    if(!shotDim)return;const {W,H,s}=shotDim;fitShot();
    $("ivsBoxes").innerHTML=shotSlots.map((x,i)=>x.del?"":`<button type="button" class="shbox ${x.conf}${x.cok?"":" chk"}" data-box="${i}" aria-label="Slot ${i+1}" style="left:${x.x/W*100}%;top:${x.y/H*100}%;width:${16*s/W*100}%;height:${16*s/H*100}%"></button>`).join("");
  }
  // show just the inventory window (zoomed in) so slots are easy to compare; "Show whole screenshot" switches back
  function fitShot(){
    const d=shotDim,w=$("ivsWin"),n=$("ivsInner");if(!d||!w)return;
    if(d.full||!d.box){w.style.paddingTop=d.H/d.W*100+"%";n.style.cssText="left:0;top:0;width:100%";$("ivsZoom").textContent="Zoom to the inventory";return}
    const s=d.s,x0=Math.max(0,d.box.x0-12*s),y0=Math.max(0,d.box.y0-24*s),x1=Math.min(d.W,d.box.x1+12*s),y1=Math.min(d.H,d.box.y1+12*s),cw=x1-x0,ch=y1-y0;
    w.style.paddingTop=ch/cw*100+"%";
    n.style.cssText=`width:${d.W/cw*100}%;left:${-x0/cw*100}%;top:${-y0/ch*100}%`;
    $("ivsZoom").textContent="Show whole screenshot";
  }
  function hlBox(list,on){[].concat(list).forEach(i=>{const b=document.querySelector(`#ivsBoxes [data-box="${i}"]`);if(b)b.classList.toggle("hl",on)})}
  // Identical items (same matched item) share one card with their total; "Group identical items" off gives one card per slot.
  let shotGroup=true;
  function groups(){
    const live=[];shotSlots.forEach((x,i)=>{if(!x.del)live.push(i)});
    if(!shotGroup)return live.map(i=>[i]);
    const m=new Map();live.forEach(i=>{const k=shotSlots[i].id||("?"+i);if(!m.has(k))m.set(k,[]);m.get(k).push(i)});
    return [...m.values()];
  }
  const worst=g=>g.some(i=>shotSlots[i].conf=="low")?"low":g.some(i=>shotSlots[i].conf=="ok")?"ok":"good";
  function drawShot(){
    $("ivsAdd").disabled=$("ivsReplace").disabled=!shotSlots.some(x=>x.id&&x.n>0&&!x.del);
    const gs=groups();
    $("ivsGrid").innerHTML=gs.map(g=>{
      const x=shotSlots[g[0]],tot=g.reduce((a,i)=>a+shotSlots[i].n,0),bad=g.filter(i=>!shotSlots[i].cok).length,st=x.id?stackTxt(tot,x.id):"";
      return `<div class="shc ${worst(g)}${bad?" chk":""}" data-s="${g.join(",")}">
      <div class="shpair"><img class="shth" src="${x.thumb}" alt="Your screenshot">${g.length>1?`<span class="shmore" title="${g.length} slots">×${g.length}</span>`:""}<span aria-hidden="true">→</span>${x.id?icon(I[x.id]):""}</div>
      <b>${x.id?esc(I[x.id].name):"Unknown"}</b>${g.length>1?`<small class="hint" style="margin:0">${g.length} slots, total below</small>`:""}
      <label class="shn">${g.length>1?"Total":"Amount"} <input type="number" min="0" value="${tot}" data-n="1"></label>
      ${st?`<small class="shst">${esc(st)}</small>`:""}
      ${bad?`<small class="warn">${g.length>1?`Could not read ${bad} of ${g.length} amounts. Turn off grouping to check each slot.`:"Could not read the amount. Please check."}</small>`:""}
      <div class="shalt">${x.cands.slice(0,5).map(c=>`<button type="button" class="alt${c.id==x.id?" on":""}" data-alt="${c.id}" title="${esc(I[c.id].name)}">${icon(I[c.id])}</button>`).join("")}</div>
      <input class="shother" list="ivNames" placeholder="Other item…" data-other="1" aria-label="Choose another item">
      <button class="x shx" type="button" data-del="1" aria-label="Remove">×</button></div>`}).join("");
    drawBoxes();
    const k=shotSlots.filter(x=>!x.del);
    $("ivsCount").textContent=k.length?(gs.length<k.length?`${k.length} slots found in ${gs.length} groups. Check each one, then add.`:`${k.length} slot${k.length==1?"":"s"} found. Check each one, then add.`):"";
  }
  async function handleImage(file){
    if(!file||!/^image\//.test(file.type)){shotMsg("That file is not an image.",true);return}
    shotMsg("Reading your screenshot…");$("ivsGrid").innerHTML="";showCols(false);shotSlots=[];shotDim=null;$("ivsAdd").disabled=$("ivsReplace").disabled=true;
    if(shotUrl)URL.revokeObjectURL(shotUrl);const url=shotUrl=URL.createObjectURL(file),img=new Image();
    try{
      await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error("The image could not be opened."));img.src=url});
      const r=await analyze(img);
      if(!r.slots.length){shotMsg(r.s?"The slots look empty. Try a screenshot with items in it.":"No inventory slots were found. Use a screenshot of the inventory screen in the default look, not zoomed or cropped, or paste a list instead.",true);return}
      shotSlots=r.slots;shotDim={W:r.W,H:r.H,s:r.s,box:r.box,full:false};$("ivsImg").src=url;showCols(true);shotMsg(`GUI scale ×${+r.s.toFixed(2)}. ${r.slots.length} filled slot${r.slots.length==1?"":"s"} of ${r.total}.`);drawShot();
    }catch(e){shotMsg(e.message||"Something went wrong reading the screenshot.",true)}
    finally{if(!shotSlots.length&&shotUrl===url){URL.revokeObjectURL(url);shotUrl=null}}
  }
  $("ivsFile").onchange=e=>{handleImage(e.target.files[0]);e.target.value=""};
  $("ivShot").addEventListener("dragover",e=>{e.preventDefault();$("ivShot").classList.add("drop")});
  ["dragleave","drop"].forEach(ev=>$("ivShot").addEventListener(ev,e=>{e.preventDefault();$("ivShot").classList.remove("drop")}));
  $("ivShot").addEventListener("drop",e=>handleImage(e.dataTransfer.files&&e.dataTransfer.files[0]));
  document.addEventListener("paste",e=>{if(!$("ivShot").open)return;const it=[...(e.clipboardData&&e.clipboardData.items||[])].find(x=>x.type.startsWith("image/"));if(it){e.preventDefault();handleImage(it.getAsFile())}});
  $("ivsClose").onclick=$("ivsCancel").onclick=()=>$("ivShot").close();
  const cardList=t=>{const c=t.closest&&t.closest(".shc");return c?c.dataset.s.split(",").map(Number):null};
  $("ivShot").addEventListener("click",e=>{
    const t=e.target;if(t==$("ivShot"))return $("ivShot").close();
    const alt=t.closest("[data-alt]");if(alt){cardList(alt).forEach(i=>{shotSlots[i].id=alt.dataset.alt});drawShot();return}
    const del=t.closest("[data-del]");if(del){cardList(del).forEach(i=>{shotSlots[i].del=true});drawShot();return}
  });
  $("ivsGrid").addEventListener("change",e=>{
    const t=e.target,g=cardList(t);if(!g)return;
    if(t.dataset.n!=null){const v=Math.max(0,Math.floor(+t.value)||0);g.forEach((i,k)=>{shotSlots[i].n=k?0:v;shotSlots[i].cok=true});drawShot()} // a group's total sits on its first slot
    else if(t.dataset.other!=null){const id=BBParse.find(t.value);if(id){const x=shotSlots[g[0]];if(!x.cands.some(c=>c.id==id))x.cands.unshift({id,d:0});g.forEach(i=>{shotSlots[i].id=id;shotSlots[i].cands=x.cands});drawShot()}else t.value=""}
  });
  $("ivsGroup").onchange=e=>{shotGroup=e.target.checked;drawShot()};
  function shotList(){const m={};shotSlots.forEach(x=>{if(x.del||!x.id||!(x.n>0))return;m[x.id]=(m[x.id]||0)+x.n});return Object.keys(m).map(id=>({id,n:m[id]}))}
  function shotReset(){shotSlots=[];shotDim=null;$("ivsGrid").innerHTML="";$("ivsBoxes").innerHTML="";showCols(false);$("ivsImg").removeAttribute("src");if(shotUrl){URL.revokeObjectURL(shotUrl);shotUrl=null}}
  $("ivsAdd").onclick=()=>{applyInv(shotList(),false);shotReset();$("ivShot").close()};
  $("ivsReplace").onclick=()=>{applyInv(shotList(),true);shotReset();$("ivShot").close()};
  $("ivsZoom").onclick=()=>{if(shotDim){shotDim.full=!shotDim.full;fitShot()}};
  // hover or focus a slot card to see where it is in the screenshot; click a box in the screenshot to jump to its card
  const cardOf=cardList;
  $("ivsGrid").addEventListener("mouseover",e=>{const i=cardOf(e.target);if(i!=null)hlBox(i,true)});
  $("ivsGrid").addEventListener("mouseout",e=>{const i=cardOf(e.target);if(i!=null)hlBox(i,false)});
  $("ivsGrid").addEventListener("focusin",e=>{const i=cardOf(e.target);if(i!=null)hlBox(i,true)});
  $("ivsGrid").addEventListener("focusout",e=>{const i=cardOf(e.target);if(i!=null)hlBox(i,false)});
  $("ivsBoxes").addEventListener("click",e=>{const b=e.target.closest("[data-box]");if(!b)return;const c=[...document.querySelectorAll("#ivsGrid .shc")].find(c=>c.dataset.s.split(",").includes(b.dataset.box));
    if(c){c.scrollIntoView({block:"nearest"});c.classList.add("flash");setTimeout(()=>c.classList.remove("flash"),900)}});
  window.BBShot={analyze,findSlots,readCount}; // exposed for testing
})();

;(function(){const b=document.body;b.classList.add("boot");setTimeout(()=>b.classList.remove("boot"),1400)})();
