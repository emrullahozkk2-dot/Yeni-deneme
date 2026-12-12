/* LinguaAI PDF worksheet annotations: editable, styled, persistent per account/book/page. */
(function(){
"use strict";
const DEFAULT={color:"#174caa",size:14,width:31,bold:false,italic:false,underline:false};
const COLORS=["#174caa","#111827","#c62828","#17834b","#7c3aed"];
const timers=new Map();
let active=null,selected=null,mode="text";
function validNumber(x,fallback,min,max){const n=Number(x);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback}
function cleanStyle(s){return {color:/^#[0-9a-f]{6}$/i.test(s?.color||"")?s.color:DEFAULT.color,size:validNumber(s?.size,DEFAULT.size,10,26),width:validNumber(s?.width,DEFAULT.width,15,85),bold:!!s?.bold,italic:!!s?.italic,underline:!!s?.underline}}
function read(key){try{const o=JSON.parse(localStorage.getItem(key)||"null");return o&&typeof o==="object"&&o.pages&&typeof o.pages==="object"?o:{version:1,savedAt:0,pages:{}}}catch(e){return {version:1,savedAt:0,pages:{}}}}
function value(ctx){return read(ctx.key)}
function store(ctx,data){if(ctx.owner!==ctx.getOwner())return;data.version=1;data.savedAt=Date.now();try{localStorage.setItem(ctx.key,JSON.stringify(data))}catch(e){status("Kayıt hatası: "+e.message);return}status("✓ Cihazda kaydedildi");const name=ctx.key;if(timers.has(name))clearTimeout(timers.get(name));timers.set(name,setTimeout(()=>{timers.delete(name);cloudUpload(ctx).catch(e=>status("Cihazda kayıtlı · bulut hatası: "+e.message))},1100))}
function status(t){const el=document.getElementById("pdfNoteStatus");if(el)el.textContent=t}
async function cloudUpload(ctx){if(ctx.owner!==ctx.getOwner())return;const c=await ctx.cloud();if(!c)return;const snap=read(ctx.key);if(!snap.savedAt)return;const path=c.uid+"/"+ctx.bookId+".annotations.json";const r=await c.store.upload(path,new Blob([JSON.stringify(snap)],{type:"application/json"}),{upsert:true});if(r.error)throw r.error;status("✓ Cihazda ve bulutta kayıtlı")}
async function pull(ctx){if(ctx.owner!==ctx.getOwner())return;const c=await ctx.cloud();if(!c)return;const p=c.uid+"/"+ctx.bookId+".annotations.json";const r=await c.store.download(p);if(r.error){return}let remote;try{remote=JSON.parse(await r.data.text())}catch(e){return}if(!remote||typeof remote.pages!=="object")return;const local=read(ctx.key);if(Number(remote.savedAt)>Number(local.savedAt)){localStorage.setItem(ctx.key,JSON.stringify(remote))}else if(Number(local.savedAt)>Number(remote.savedAt)){cloudUpload(ctx).catch(()=>{})}}
function legacy(ctx,data){try{const old=JSON.parse(localStorage.getItem(ctx.legacyKey)||"[]");if(!Array.isArray(old)||!old.length||Object.prototype.hasOwnProperty.call(data.pages,ctx.page))return data;data.pages[ctx.page]=old.filter(n=>n&&n.text).map(n=>({id:crypto.randomUUID(),text:String(n.text),x:validNumber(n.x,8,0,95),y:validNumber(n.y,8,0,98),style:cleanStyle(n)}));store(ctx,data)}catch(e){}return data}
function toFont(style,host){return Math.max(9,Math.round(cleanStyle(style).size*(host.clientWidth/410)))+"px"}
function applyStyle(el,n,host){const p=cleanStyle(n.style);el.style.left=n.x+"%";el.style.top=n.y+"%";el.style.width=Math.min(p.width,98-n.x)+"%";el.style.fontSize=toFont(p,host);el.style.fontWeight=p.bold?"700":"400";el.style.fontStyle=p.italic?"italic":"normal";el.style.textDecoration=p.underline?"underline":"none";el.style.color=n.grade?.status==="correct"?"#16803c":n.grade?.status==="wrong"?"#c62828":p.color}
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
    toolbar.querySelector("#pdfNote"+id).onclick=()=>{const {data,note}=selection();if(!note)return;delete note.grade;note.x=validNumber(note.x+dx,note.x,0,96);note.y=validNumber(note.y+dy,note.y,0,96);store(ctx,data);rerender(note.id)}
  });
  toolbar.querySelector("#pdfNoteSave").onclick=()=>{const {data,note}=selection();if(!note)return;const el=host.querySelector('[data-pdf-note-id="'+note.id+'"]');if(el)note.text=el.value;store(ctx,data);if(el)el.blur();status("✓ Cevap kaydedildi")};
  toolbar.querySelector("#pdfNoteDelete").onclick=()=>{const {data,note}=selection();if(!note)return;if(!confirm("Bu cevabı silmek istiyor musun?"))return;data.pages[ctx.page]=data.pages[ctx.page].filter(n=>n.id!==note.id);selected=null;store(ctx,data);rerender();refresh()};
  const check=document.createElement("button");check.type="button";check.textContent="✓ Sayfayı kontrol et";toolbar.appendChild(check);
  const report=document.createElement("div");report.style.cssText="font-size:13px;white-space:pre-wrap;margin-top:8px";report.setAttribute("aria-live","polite");toolbar.appendChild(report);
  function showReport(){const notes=(value(ctx).pages[ctx.page]||[]).filter(n=>n.text.trim());const graded=notes.filter(n=>n.grade);report.textContent=graded.length?graded.filter(n=>n.grade.status==="correct").length+" doğru · "+graded.filter(n=>n.grade.status==="wrong").length+" yanlış · "+graded.filter(n=>n.grade.status==="uncertain").length+" belirsiz\n"+graded.map(n=>n.text+": "+n.grade.explanation+(n.grade.expected?" → "+n.grade.expected:"")).join("\n"):"";}
  async function evaluate(single){if(check.disabled)return;const notes=(value(ctx).pages[ctx.page]||[]).filter(n=>n.text.trim()&&(!single||n.id===single));if(!notes.length){report.textContent="Önce cevap yaz. El yazısı henüz otomatik değerlendirilmiyor.";return}check.disabled=true;report.textContent="Cevaplar inceleniyor…";try{const results=await ctx.grade(notes.map(n=>({id:n.id,text:n.text,x:n.x,y:n.y})));if(!Array.isArray(results))throw Error("Geçerli değerlendirme alınamadı");if(ctx.owner!==ctx.getOwner())return;const d=value(ctx);for(const n of notes){const current=d.pages[ctx.page]?.find(x=>x.id===n.id);if(!current||current.text!==n.text||current.x!==n.x||current.y!==n.y)continue;const g=results.find(x=>x.id===n.id);const status=g&&["correct","wrong","uncertain"].includes(g.status)&&typeof g.explanation==="string"?g.status:"uncertain";current.grade={status,explanation:String(g?.explanation||"Cevap alanı güvenilir biçimde belirlenemedi.").slice(0,500),expected:status==="wrong"?String(g?.expected||"").slice(0,200):""};}store(ctx,d);if(host.isConnected){rerender();showReport()}}catch(e){report.textContent="Kontrol yapılamadı: "+e.message+". Cevapların kayıtlı."}finally{check.disabled=false}}
  check.onclick=()=>evaluate(null);
  const save=toolbar.querySelector("#pdfNoteSave"),original=save.onclick;save.textContent="✓ Kaydet ve kontrol et";save.onclick=()=>{const id=selected;original();if(id)evaluate(id)};
  refresh();showReport();
  return {refresh,preference}
}
function inkLayer(host,ctx,layer,control,paint){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 1000 1000");svg.setAttribute("preserveAspectRatio","none");svg.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden";layer.prepend(svg);
 const get=()=>value(ctx), list=d=>((d.ink||(d.ink={}))[ctx.page]||((d.ink)[ctx.page]=[]));
 const pos=e=>{const r=host.getBoundingClientRect();return [validNumber((e.clientX-r.left)/r.width*1000,0,0,1000),validNumber((e.clientY-r.top)/r.height*1000,0,0,1000)]};
 const draw=(n)=>{const p=document.createElementNS(ns,"polyline");p.setAttribute("points",n.points.map(q=>q.join(",")).join(" "));p.setAttribute("fill","none");p.setAttribute("stroke",n.color);p.setAttribute("stroke-width",String(n.width));p.setAttribute("stroke-linecap","round");p.setAttribute("stroke-linejoin","round");p.style.pointerEvents=ctx.edit()&&mode==="move"?"stroke":"none";svg.appendChild(p);if(ctx.edit()&&mode==="move")drag(p,n.id,true);return p};
 function drag(el,id,ink){el.style.touchAction="none";el.addEventListener("pointerdown",e=>{if(mode!=="move"||!ctx.edit())return;e.preventDefault();e.stopPropagation();const start=pos(e),d=get(),n=ink?list(d).find(x=>x.id===id):d.pages[ctx.page]?.find(x=>x.id===id);if(!n)return;selected=ink?null:id;control?.refresh();el.setPointerCapture(e.pointerId);let dx=0,dy=0;const move=v=>{const q=pos(v);dx=q[0]-start[0];dy=q[1]-start[1];if(ink){dx=Math.max(-Math.min(...n.points.map(p=>p[0])),Math.min(1000-Math.max(...n.points.map(p=>p[0])),dx));dy=Math.max(-Math.min(...n.points.map(p=>p[1])),Math.min(1000-Math.max(...n.points.map(p=>p[1])),dy));el.setAttribute("transform","translate("+dx+" "+dy+")")}else{el.style.left=validNumber(n.x+dx/10,n.x,0,96)+"%";el.style.top=validNumber(n.y+dy/10,n.y,0,96)+"%"}};
 const end=v=>{el.removeEventListener("pointermove",move);el.removeEventListener("pointerup",end);el.removeEventListener("pointercancel",cancel);const fresh=get(),item=ink?list(fresh).find(x=>x.id===id):fresh.pages[ctx.page]?.find(x=>x.id===id);if(item){if(ink)item.points=item.points.map(p=>[p[0]+dx,p[1]+dy]);else{delete item.grade;item.x=validNumber(item.x+dx/10,item.x,0,96);item.y=validNumber(item.y+dy/10,item.y,0,96)}store(ctx,fresh)}paint()};
 const cancel=()=>{el.removeEventListener("pointermove",move);el.removeEventListener("pointerup",end);el.removeEventListener("pointercancel",cancel);paint()};el.addEventListener("pointermove",move);el.addEventListener("pointerup",end);el.addEventListener("pointercancel",cancel)})}
 list(get()).forEach(draw);if(ctx.edit()&&mode==="move")layer.querySelectorAll("textarea").forEach(el=>{el.readOnly=true;el.style.cursor="move";drag(el,el.dataset.pdfNoteId,false)});
 if(ctx.edit()&&mode==="pen"){svg.style.pointerEvents="auto";svg.style.touchAction="none";let stroke=null,path=null,pid=null;svg.onpointerdown=e=>{if(pid!==null||e.button!==0)return;e.preventDefault();pid=e.pointerId;svg.setPointerCapture(pid);const q=pos(e);stroke={id:crypto.randomUUID(),color:control.preference.color,width:control.preference.bold?5:2.5,points:[q,[q[0]+.1,q[1]+.1]]};path=draw(stroke)};svg.onpointermove=e=>{if(e.pointerId!==pid||!stroke)return;for(const v of (e.getCoalescedEvents?.()||[e]))stroke.points.push(pos(v));path.setAttribute("points",stroke.points.map(q=>q.join(",")).join(" "))};const finish=e=>{if(e.pointerId!==pid||!stroke)return;const d=get();list(d).push(stroke);store(ctx,d);stroke=null;pid=null;path=null};svg.onpointerup=finish;svg.onpointercancel=finish}
}
function mount(host,ctx){if(!host||ctx.owner!==ctx.getOwner())return;
  active=ctx;selected=null;let data=legacy(ctx,value(ctx)),items=data.pages[ctx.page]||[];
  const layer=document.createElement("div");layer.className="pdfNoteLayer";layer.style.cssText="position:absolute;inset:0;pointer-events:none;z-index:6";host.appendChild(layer);
  let control=null;
  function paint(focusId){if(!host.isConnected)return;data=value(ctx);items=data.pages[ctx.page]||[];layer.replaceChildren();
    for(const note of items){
      const el=document.createElement("textarea");el.className="pdfNoteEntry";el.dataset.pdfNoteId=note.id;el.value=note.text||"";el.rows=1;el.setAttribute("aria-label","PDF cevap alanı");
      el.readOnly=!ctx.edit()||mode!=="text";el.tabIndex=ctx.edit()?0:-1;el.style.cssText="position:absolute;pointer-events:"+(ctx.edit()&&mode!=="pen"?"auto":"none")+";background:transparent;border:0;resize:none;padding:0;overflow:hidden;white-space:pre-wrap;line-height:1.24;z-index:1;outline:0;font-family:Arial,sans-serif;box-sizing:border-box";
      applyStyle(el,note,host);layer.appendChild(el);fit(el);
      const select=()=>{if(!ctx.edit()||mode!=="text")return;selected=note.id;control?.refresh()};
      el.addEventListener("focus",select);el.addEventListener("click",e=>{e.stopPropagation();select()});
      el.addEventListener("input",()=>{const obj=value(ctx),found=obj.pages[ctx.page]?.find(x=>x.id===note.id);if(!found)return;found.text=el.value;delete found.grade;el.style.color=cleanStyle(found.style).color;store(ctx,obj);fit(el)});
      el.addEventListener("blur",()=>{const obj=value(ctx),found=obj.pages[ctx.page]?.find(x=>x.id===note.id);if(found&&found.text!==el.value){found.text=el.value;delete found.grade;store(ctx,obj)}});
    }
    inkLayer(host,ctx,layer,control,paint);if(focusId&&mode==="text"){const el=[...layer.querySelectorAll("textarea")].find(x=>x.dataset.pdfNoteId===focusId);if(el){el.focus({preventScroll:true});el.setSelectionRange(el.value.length,el.value.length)}}
  }
  if(ctx.edit()){control=tools(ctx,host,paint);const bar=document.createElement("div");bar.className="pdfModeBar";for(const [m,label] of [["text","⌨ Metin"],["pen","✎ Kalem"],["move","✥ Taşı"]]){const b=document.createElement("button");b.type="button";b.textContent=label;b.setAttribute("aria-pressed",String(mode===m));b.onclick=()=>{mode=m;selected=null;for(const x of bar.querySelectorAll("button"))x.setAttribute("aria-pressed",String(x===b));control.refresh();paint()};bar.appendChild(b)}const undo=document.createElement("button");undo.textContent="↶ Son çizgiyi sil";undo.onclick=()=>{const d=value(ctx),a=d.ink?.[ctx.page];if(a?.length){a.pop();store(ctx,d);paint()}};bar.appendChild(undo);document.getElementById("pdfCanvas").before(bar)}
  host.addEventListener("click",e=>{
    if(!ctx.edit()||!host.isConnected||mode!=="text")return;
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
const extra=document.createElement("style");extra.textContent=".pdfModeBar{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.pdfModeBar button{min-height:44px;padding:8px 12px;border-radius:8px}.pdfModeBar button[aria-pressed=true]{background:#294b86;color:white}.pdfNoteEntry{min-width:0!important;min-height:0!important}.pdfNoteTools{max-width:100%;box-sizing:border-box}@media(min-width:768px){#pdfReader{max-width:1100px;margin-inline:auto}#pdfCanvas{max-width:100%;margin-inline:auto}.pdfNoteControls button,.pdfNoteControls select{min-height:40px}}";document.head.appendChild(extra);window.LinguaPDFAnnotations={mount,pull};
})();