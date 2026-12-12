/* LinguaAI PDF worksheet annotations: editable, styled, persistent per account/book/page. */
(function(){
"use strict";
const DEFAULT={color:"#174caa",size:14,width:31,bold:false,italic:false,underline:false};
const COLORS=["#174caa","#111827","#c62828","#17834b","#7c3aed"];
const timers=new Map();
let active=null,selected=null;
function validNumber(x,fallback,min,max){const n=Number(x);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback}
function cleanStyle(s){return {color:/^#[0-9a-f]{6}$/i.test(s?.color||"")?s.color:DEFAULT.color,size:validNumber(s?.size,DEFAULT.size,10,26),width:validNumber(s?.width,DEFAULT.width,15,85),bold:!!s?.bold,italic:!!s?.italic,underline:!!s?.underline}}
function read(key){try{const o=JSON.parse(localStorage.getItem(key)||"null");return o&&typeof o==="object"&&o.pages&&typeof o.pages==="object"?o:{version:1,savedAt:0,pages:{}}}catch(e){return {version:1,savedAt:0,pages:{}}}}
function value(ctx){return read(ctx.key)}
function store(ctx,data){if(ctx.owner!==ctx.getOwner())return;data.version=1;data.savedAt=Date.now();try{localStorage.setItem(ctx.key,JSON.stringify(data))}catch(e){status("Kayıt hatası: "+e.message);return}status("✓ Cihazda kaydedildi");const name=ctx.key;if(timers.has(name))clearTimeout(timers.get(name));timers.set(name,setTimeout(()=>{timers.delete(name);cloudUpload(ctx).catch(e=>status("Cihazda kayıtlı · bulut hatası: "+e.message))},1100))}
function status(t){const el=document.getElementById("pdfNoteStatus");if(el)el.textContent=t}
async function cloudUpload(ctx){if(ctx.owner!==ctx.getOwner())return;const c=await ctx.cloud();if(!c)return;const snap=read(ctx.key);if(!snap.savedAt)return;const path=c.uid+"/"+ctx.bookId+".annotations.json";const r=await c.store.upload(path,new Blob([JSON.stringify(snap)],{type:"application/json"}),{upsert:true});if(r.error)throw r.error;status("✓ Cihazda ve bulutta kayıtlı")}
async function pull(ctx){if(ctx.owner!==ctx.getOwner())return;const c=await ctx.cloud();if(!c)return;const p=c.uid+"/"+ctx.bookId+".annotations.json";const r=await c.store.download(p);if(r.error){return}let remote;try{remote=JSON.parse(await r.data.text())}catch(e){return}if(!remote||typeof remote.pages!=="object")return;const local=read(ctx.key);if(Number(remote.savedAt)>Number(local.savedAt)){localStorage.setItem(ctx.key,JSON.stringify(remote))}else if(Number(local.savedAt)>Number(remote.savedAt)){cloudUpload(ctx).catch(()=>{})}}
function legacy(ctx,data){try{const old=JSON.parse(localStorage.getItem(ctx.legacyKey)||"[]");if(!Array.isArray(old)||!old.length||data.pages[ctx.page]?.length)return data;data.pages[ctx.page]=old.filter(n=>n&&n.text).map(n=>({id:crypto.randomUUID(),text:String(n.text),x:validNumber(n.x,8,0,95),y:validNumber(n.y,8,0,98),style:cleanStyle(n)}));store(ctx,data)}catch(e){}return data}
function toFont(style,host){return Math.max(9,Math.round(cleanStyle(style).size*(host.clientWidth/410)))+"px"}
function applyStyle(el,n,host){const p=cleanStyle(n.style);el.style.left=n.x+"%";el.style.top=n.y+"%";el.style.width=Math.min(p.width,98-n.x)+"%";el.style.fontSize=toFont(p,host);el.style.fontWeight=p.bold?"700":"400";el.style.fontStyle=p.italic?"italic":"normal";el.style.textDecoration=p.underline?"underline":"none";el.style.color=p.color}
function fit(el){el.style.height="auto";el.style.height=Math.max(parseFloat(getComputedStyle(el).fontSize)*1.5,el.scrollHeight+2)+"px"}
function tools(ctx,host,rerender){
  const toolbar=document.createElement("section");toolbar.className="pdfNoteTools";toolbar.setAttribute("aria-label","PDF yazı biçimlendirme");
  toolbar.innerHTML='<div class="pdfNoteTitle"><b>✍️ PDF üzerine yaz</b><span id="pdfNoteStatus">Boşluğa dokunarak yaz</span></div><div class="pdfNoteControls"><span class="pdfNoteColors" id="pdfNoteColors"></span><input id="pdfNoteColor" type="color" aria-label="Özel yazı rengi" value="#174caa"><select id="pdfNoteSize" aria-label="Yazı boyutu"><option value="10">10</option><option value="12">12</option><option value="14">14</option><option value="16">16</option><option value="20">20</option><option value="26">26</option></select><button type="button" id="pdfNoteNormal" aria-label="Normal yazı">İnce</button><button type="button" id="pdfNoteBold" aria-label="Kalın yazı"><b>B</b></button><button type="button" id="pdfNoteItalic" aria-label="İtalik"><i>I</i></button><button type="button" id="pdfNoteUnderline" aria-label="Altı çizili"><u>U</u></button><select id="pdfNoteWidth" aria-label="Yazı alanı genişliği"><option value="20">Dar</option><option value="31">Orta</option><option value="45">Geniş</option><option value="65">Çok geniş</option></select><button type="button" id="pdfNoteLeft" aria-label="Sola taşı">←</button><button type="button" id="pdfNoteRight" aria-label="Sağa taşı">→</button><button type="button" id="pdfNoteUp" aria-label="Yukarı taşı">↑</button><button type="button" id="pdfNoteDown" aria-label="Aşağı taşı">↓</button><button type="button" id="pdfNoteSave">✓ Kaydet</button><button type="button" id="pdfNoteDelete">Sil</button></div>';
  document.getElementById("pdfCanvas").before(toolbar);
  const preference=cleanStyle(JSON.parse(localStorage.getItem(ctx.prefKey)||"null"));
  function selection(){const data=value(ctx);const found=selected&&data.pages[ctx.page]?.find(n=>n.id===selected);return {data,note:found}}
  function refresh(){const {note}=selection(),s=cleanStyle(note?.style||preference);
    toolbar.querySelector("#pdfNoteSize").value=String(s.size);
    toolbar.querySelector("#pdfNoteWidth").value=String(s.width);
    toolbar.querySelector("#pdfNoteColor").value=s.color;
    for(const id of ["pdfNoteBold","pdfNoteItalic","pdfNoteUnderline"])toolbar.querySelector("#"+id).setAttribute("aria-pressed",String(s[id.slice(7).toLowerCase()]||false));
    toolbar.querySelector("#pdfNoteNormal").setAttribute("aria-pressed",String(!s.bold));
    toolbar.querySelector("#pdfNoteDelete").disabled=!note;
  }
  const colors=toolbar.querySelector("#pdfNoteColors");
  COLORS.forEach(c=>{const b=document.createElement("button");b.type="button";b.className="pdfColorDot";b.style.background=c;b.title=c;b.setAttribute("aria-label","Yazı rengi "+c);b.onclick=()=>change({color:c});colors.appendChild(b)});
  function change(props){
    const {data,note}=selection();
    if(note){note.style={...cleanStyle(note.style),...props};store(ctx,data);rerender(note.id)}
    else{Object.assign(preference,props);localStorage.setItem(ctx.prefKey,JSON.stringify(preference))}
    refresh()
  }
  toolbar.querySelector("#pdfNoteColor").oninput=e=>change({color:e.target.value});
  toolbar.querySelector("#pdfNoteSize").onchange=e=>change({size:Number(e.target.value)});
  toolbar.querySelector("#pdfNoteWidth").onchange=e=>change({width:Number(e.target.value)});
  toolbar.querySelector("#pdfNoteNormal").onclick=()=>change({bold:false});
  toolbar.querySelector("#pdfNoteBold").onclick=()=>{const {note}=selection();change({bold:!cleanStyle(note?.style||preference).bold})};
  toolbar.querySelector("#pdfNoteItalic").onclick=()=>{const {note}=selection();change({italic:!cleanStyle(note?.style||preference).italic})};
  toolbar.querySelector("#pdfNoteUnderline").onclick=()=>{const {note}=selection();change({underline:!cleanStyle(note?.style||preference).underline})};
  [["Left",-0.6,0],["Right",0.6,0],["Up",0,-0.5],["Down",0,0.5]].forEach(([id,dx,dy])=>{
    toolbar.querySelector("#pdfNote"+id).onclick=()=>{const {data,note}=selection();if(!note)return;note.x=validNumber(note.x+dx,note.x,0,96);note.y=validNumber(note.y+dy,note.y,0,96);store(ctx,data);rerender(note.id)}
  });
  toolbar.querySelector("#pdfNoteSave").onclick=()=>{const {data,note}=selection();if(!note)return;const el=host.querySelector('[data-pdf-note-id="'+note.id+'"]');if(el)note.text=el.value;store(ctx,data);if(el)el.blur();status("✓ Cevap kaydedildi")};
  toolbar.querySelector("#pdfNoteDelete").onclick=()=>{const {data,note}=selection();if(!note)return;if(!confirm("Bu cevabı silmek istiyor musun?"))return;data.pages[ctx.page]=data.pages[ctx.page].filter(n=>n.id!==note.id);selected=null;store(ctx,data);rerender();refresh()};
  refresh();
  return {refresh,preference}
}
function mount(host,ctx){if(!host||ctx.owner!==ctx.getOwner())return;
  active=ctx;selected=null;let data=legacy(ctx,value(ctx)),items=data.pages[ctx.page]||[];
  const layer=document.createElement("div");layer.className="pdfNoteLayer";layer.style.cssText="position:absolute;inset:0;pointer-events:none;z-index:6";host.appendChild(layer);
  let control=null;
  function paint(focusId){if(!host.isConnected)return;data=value(ctx);items=data.pages[ctx.page]||[];layer.replaceChildren();
    for(const note of items){
      const el=document.createElement("textarea");el.className="pdfNoteEntry";el.dataset.pdfNoteId=note.id;el.value=note.text||"";el.rows=1;el.setAttribute("aria-label","PDF cevap alanı");
      el.readOnly=!ctx.edit();el.tabIndex=ctx.edit()?0:-1;el.style.cssText="position:absolute;pointer-events:"+(ctx.edit()?"auto":"none")+";background:transparent;border:0;resize:none;padding:0;overflow:hidden;white-space:pre-wrap;line-height:1.24;z-index:1;outline:0;font-family:Arial,sans-serif;box-sizing:border-box";
      applyStyle(el,note,host);layer.appendChild(el);fit(el);
      const select=()=>{if(!ctx.edit())return;selected=note.id;control?.refresh()};
      el.addEventListener("focus",select);el.addEventListener("click",e=>{e.stopPropagation();select()});
      el.addEventListener("input",()=>{const obj=value(ctx),found=obj.pages[ctx.page]?.find(x=>x.id===note.id);if(!found)return;found.text=el.value;store(ctx,obj);fit(el)});
      el.addEventListener("blur",()=>{const obj=value(ctx),found=obj.pages[ctx.page]?.find(x=>x.id===note.id);if(found&&found.text!==el.value){found.text=el.value;store(ctx,obj)}});
    }
    if(focusId){const el=[...layer.querySelectorAll("textarea")].find(x=>x.dataset.pdfNoteId===focusId);if(el){el.focus({preventScroll:true});el.setSelectionRange(el.value.length,el.value.length)}}
  }
  if(ctx.edit())control=tools(ctx,host,paint);
  host.addEventListener("click",e=>{
    if(!ctx.edit()||!host.isConnected)return;
    if(e.target.closest(".pdfNoteEntry"))return;
    if(e.target.closest(".pdfNoteTools"))return;
    e.preventDefault();e.stopPropagation();
    const r=host.getBoundingClientRect();if(!r.width||!r.height)return;
    const px=validNumber((e.clientX-r.left)/r.width*100,10,0,97),py=validNumber((e.clientY-r.top)/r.height*100,10,0,97);
    const obj=value(ctx),id=crypto.randomUUID();
    const prefs=cleanStyle(control?.preference||DEFAULT);
    const note={id,text:"",x:px,y:py,style:{...prefs}};
    (obj.pages[ctx.page]||(obj.pages[ctx.page]=[])).push(note);
    selected=id;store(ctx,obj);paint(id);control?.refresh();
  },true);
  paint()
}
const css=document.createElement("style");css.textContent=".pdfNoteTools{position:sticky;top:0;z-index:35;border:1px solid var(--ln,#dce5ed);border-radius:14px;background:var(--sf,#fff);padding:10px;margin:6px 0;box-shadow:0 3px 14px #0001}.pdfNoteTitle{display:flex;justify-content:space-between;gap:12px;align-items:center;font-size:13px;margin-bottom:8px}.pdfNoteTitle span{font-size:11px;color:var(--mut,#697685)}.pdfNoteControls{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.pdfNoteControls button,.pdfNoteControls select,.pdfNoteControls input{height:34px;background:var(--sf,#fff);border:1px solid var(--ln,#dce5ed);border-radius:7px;padding:4px 8px;font-size:13px;color:var(--ink,#152335)}.pdfNoteControls button[aria-pressed=true]{background:var(--b1,#2b4d8f);color:#fff}.pdfNoteColors{display:flex;gap:3px}.pdfNoteControls .pdfColorDot{width:24px;height:24px;border-radius:50%;border:1px solid #0002;padding:0}.pdfNoteControls input[type=color]{width:32px;padding:2px}.pdfNoteEntry:focus{outline:2px dashed #2563eb!important;outline-offset:2px;background:#ffffffd8!important}.pdfNoteControls #pdfNoteDelete{color:#bb2828}.pdfNoteControls button:disabled{opacity:.35}";document.head.appendChild(css);
window.LinguaPDFAnnotations={mount,pull};
})();