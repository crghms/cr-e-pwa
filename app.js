(()=>{"use strict";const $=id=>document.getElementById(id),DB="cr-e-pwa-local";let db,products=[],visits=[],active=null,current=null,stream=null,raf=null,employee="";
const uid=()=>crypto.randomUUID?crypto.randomUUID():"V"+Date.now()+Math.random().toString(36).slice(2),req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),store=(n,m="readonly")=>db.transaction(n,m).objectStore(n),all=n=>req(store(n).getAll()),put=(n,v)=>req(store(n,"readwrite").put(v)),get=(n,k)=>req(store(n).get(k));
function msg(t,b=false){$("message").textContent=t;$("message").classList.toggle("bad",b)}
function shape(p){const {image, ...details}=p;return{details,qrId:String(p.qr_id||p.qrId||"").toUpperCase(),itemNo:String(p.product_id||p.itemNo||""),name:String(p.product_name_en||p.name||""),nameZh:String(p.product_name_zh||""),dimensions:p.dimensions||"",moq:p.moq??"",price:p.suggested_price??"",currency:p.currency||"USD",description:p.description||"",image:p.image||""}}
async function init(){db=await new Promise((ok,no)=>{let r=indexedDB.open(DB,4);r.onupgradeneeded=()=>{let d=r.result,defs={catalogue:"qrId",visits:"visitId",settings:"key",customers:"customerId",records:"recordId"};for(let [n,k] of Object.entries(defs))if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:k})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
let cv=await get("settings","catalogueVersion");if(!cv||cv.value!=="mock-v01-details"){let c=await fetch("./catalogue.json").then(r=>r.json());await new Promise((ok,no)=>{let t=db.transaction("catalogue","readwrite");t.objectStore("catalogue").clear();t.oncomplete=ok;t.onerror=()=>no(t.error)});products=c.products.map(shape);for(let p of products)await put("catalogue",p);await put("settings",{key:"catalogueVersion",value:"mock-v01-details"})}else products=await all("catalogue");
buildLabels();
visits=await all("visits");
employee=(await get("settings","employee"))?.value||"";
$("employee").value=employee;
$("menu").onclick=options;
$("startVisit").onclick=enter;
$("add").onclick=addVisit;
$("prev").onclick=()=>move(-1);
$("next").onclick=()=>move(1);
$("pick").onclick=pick;
$("close").onclick=()=>sheet.close();
$("startCamera").onclick=startCamera;
$("stopCamera").onclick=stopCamera;
$("manual").onclick=()=>openSheet("codes","输入编号","manualCode");
$("manualLookup").onclick=()=>lookup($("manualCode").value);
$("saveOffer").onclick=saveOffer;
$("exportData").onclick=exportData;
$("importData").onchange=importData;
$("note").onclick=()=>{$("nickname").value=active.note||"";openSheet("memo",label(active),"nickname")};
$("saveNote").onclick=()=>update({note:$("nickname").value.trim()});
$("photo").onclick=()=>{
 stopCamera();
 if(!active.cardPhoto)return take();
 $("card").src=active.cardPhoto;
 openSheet("picture",label(active));
};
$("retake").onclick=take;
$("cardPhoto").onchange=saveCard;
for(const [field,button] of Object.entries({employee:"startVisit",manualCode:"manualLookup",nickname:"saveNote",offer:"saveOffer"}))
 $(field).onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();$(button).click()}};
if(employee)restore();else options();
}
const sheet=$("sheet"), drafts=new Map();
let contact=null,gesture=null;
function openSheet(id,title,input){
 if(busy)return;
 stopCamera();
 for(const name of ["options","clients","memo","codes","picture"])$(name).hidden=name!==id;
 $("title").textContent=title;$("close").hidden=!active;
 if(!sheet.open)sheet.showModal();
 if(input)$(input).focus();
}
sheet.oncancel=e=>{if(!active)e.preventDefault()};
function options(){
 $("employee").value=employee;$("tools").hidden=!active;
 $("startVisit").textContent=active?"返回接待":"开始接待";
 openSheet("options",active?"设置与导出":"首次使用",active?null:"employee");
}
async function enter(){
 const name=$("employee").value.trim();if(!name||busy)return;
 await put("settings",{key:"employee",value:name});
 employee=name;sheet.close();restore();
}
function mine(){return visits.filter(v=>v.employee===employee).sort((a,b)=>a.startedAt.localeCompare(b.startedAt))}
function label(v){return "客户 "+String(v.number).padStart(2,"0")}
function time(v){return new Date(v.startedAt).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"})}
function restore(){
 const list=mine();
 let n=list.reduce((m,v)=>Math.max(m,Number(v.number)||0),0);
 for(const v of list)if(!v.number){v.number=++n;put("visits",v).catch(()=>msg("编号保存失败",true))}
 const last=list.find(v=>v.visitId===localStorage.getItem("last:"+employee));
 if(list.length)select(last||list[list.length-1]);else addVisit();
}
async function addVisit(){
 if(busy)return;
 stopCamera();busy=true;
 const v={visitId:uid(),employee,number:mine().reduce((m,v)=>Math.max(m,v.number||0),0)+1,
 cardPhoto:"",items:[],startedAt:new Date().toISOString(),closed:false};
 try{await put("visits",v);visits.push(v);select(v)}
 catch(e){alert("新客户保存失败，请检查本机存储空间");if(!active){busy=false;options()}}
 finally{busy=false}
}
function select(v){
 stopCamera();release();active=v;
 $("deck").hidden=false;
 localStorage.setItem("last:"+employee,v.visitId);
 render();$("customerProducts").scrollTop=0;
 const d=draft(v);
 if(d)lookup(d.id,d);
}
function move(step){
 if(busy||!active)return;
 const list=mine(),v=list[list.indexOf(active)+step];
 if(v)select(v);
}
$("deck").addEventListener("touchstart",e=>{
 gesture=e.touches.length===1&&!e.target.closest("input,.camera")?e.touches[0]:null;
},{passive:true});
$("deck").addEventListener("touchend",e=>{
 if(!gesture)return;
 const end=e.changedTouches[0],dx=end.clientX-gesture.clientX,dy=end.clientY-gesture.clientY;
 gesture=null;
 if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6){if(e.cancelable)e.preventDefault();move(dx<0?1:-1)}
},{passive:false});
function row(root,name,sub,right,fn){
 const button=document.createElement("button"),span=document.createElement("span"),small=document.createElement("small"),b=document.createElement("b");
 button.className="item";span.textContent=name;small.textContent=sub;b.textContent=right;
 span.append(small);button.append(span,b);button.onclick=fn;root.append(button);
}
function pick(){
 const root=$("clients");root.replaceChildren();
 for(const v of mine().reverse())row(root,label(v)+" "+(v.note||""),new Date(v.startedAt).toLocaleDateString()+" "+time(v)+(v.cardPhoto?" · 有名片":""),draft(v)?"草稿":v.items.length+" 款",()=>{sheet.close();select(v)});
 openSheet("clients","选择客户");
}
function render(){
 const list=mine(),i=list.indexOf(active);
 $("prev").disabled=i<=0;$("next").disabled=i>=list.length-1;
 $("activeLabel").textContent=label(active)+" ▾";$("stamp").textContent=time(active)+" · 左右滑动";
 $("note").textContent=active.note||"＋ 速记";$("photo").textContent=active.cardPhoto?"查看名片":"拍名片";
 $("count").textContent="已记录 · "+active.items.length+" 款";
 msg(current?"报价草稿":active.items.length?"点产品改价":"可直接扫码，无需名片");
 const root=$("customerProducts");root.replaceChildren();
 for(const item of [...active.items].reverse())row(root,item.nameZh||item.name,item.itemNo,item.offer?item.currency+" "+item.offer:"待报价",()=>lookup(item.qrId));
}
async function update(fields,v=active){
 if(busy)return false;
 busy=true;
 try{
  const value={...v,...fields,updatedAt:new Date().toISOString()};
  await put("visits",value);Object.assign(v,value);
  if(v===active){sheet.close();render()}
  return true;
 }catch(e){alert("保存失败，请检查存储空间后重试");return false}
 finally{busy=false}
}
function take(){contact=active;sheet.close();$("cardPhoto").click()}
async function saveCard(){
 const v=contact,f=$("cardPhoto").files[0];if(!v||!f)return;
 $("cardPhoto").value="";
 try{
  const photo=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
  while(busy)await new Promise(resolve=>setTimeout(resolve,50));
  await update({cardPhoto:photo,cardPhotoName:f.name},v);
 }catch(e){alert("名片读取失败，请重拍")}
}
function draft(v){return drafts.get(v.visitId)||JSON.parse(localStorage.getItem("quote:"+v.visitId)||"null")}
function remember(){
 if(!current)return;
 const d={id:current.qrId,offer:$("offer").value,currency:$("offerCurrency").value,dirty};
 drafts.set(active.visitId,d);
 try{localStorage.setItem("quote:"+active.visitId,JSON.stringify(d))}catch{msg("草稿仅暂存于本次打开期间",true)}
}
function forget(){drafts.delete(active.visitId);localStorage.removeItem("quote:"+active.visitId)}
function lookup(code,d){
 if(current||busy)return;
 const id=String(code||"").trim().toUpperCase();
 const p=aliases.get(id)?.p||products.find(x=>x.qrId===id||x.itemNo.toUpperCase()===id);
 if(!p)return alert("未找到产品："+id);
 if(!active)return;
 sheet.close();stopCamera();current=p;
 const old=active.items.find(x=>x.qrId===p.qrId);
 $("pCode").textContent=p.itemNo;$("pName").textContent=p.nameZh+" · "+p.name;
 $("pInfo").textContent="MOQ "+p.moq+"  ·  "+p.dimensions;
 $("pSuggested").textContent="建议 "+p.currency+" "+p.price;
 $("offer").value=d?.offer??old?.offer??"";$("offerCurrency").value=d?.currency??old?.currency??p.currency;
 $("productPanel").hidden=false;$("idle").hidden=true;$("customerProducts").hidden=true;
 dirty=!!d?.dirty;remember();msg("报价草稿");
}
async function saveOffer(){
 if(!active||!current||busy)return;
 const offer=$("offer").value.trim().replace(",",".");
 if(offer&&!/^\d*\.?\d+$/.test(offer))return alert("请输入有效价格");
 const p=current,items=active.items.slice(),index=items.findIndex(i=>i.qrId===p.qrId);
 const item={...(items[index]||{lineId:uid(),qrId:p.qrId,itemNo:p.itemNo,name:p.name,nameZh:p.nameZh,suggestedPrice:p.price,productSnapshot:structuredClone(p.details),scannedAt:new Date().toISOString()}),offer,currency:$("offerCurrency").value.trim()||p.currency,updatedAt:new Date().toISOString()};
 if(index<0)items.push(item);else items[index]=item;
 $("offer").disabled=$("offerCurrency").disabled=true;
 if(await update({items})){forget();release();render();msg("已保存 · "+p.itemNo)}
 $("offer").disabled=$("offerCurrency").disabled=false;
}
const camera=$("video").parentElement, scanner=camera.closest("section");
camera.insertAdjacentHTML("beforeend",'<div id="aim" hidden></div><span id="hint" hidden></span>');
$("video").style.cssText="position:absolute;inset:0;object-position:center";
$("hint").style.cssText="position:absolute;bottom:6px;background:#000a;color:white;padding:4px 10px;border-radius:20px;pointer-events:none";
$("aim").style.cssText="position:absolute;transform:translate(-50%,-50%);border:2px solid #ffd554;border-radius:14px;box-shadow:0 0 0 1000px #0005;pointer-events:none";
let lastFrame=-1, target, candidate, epoch=0, busy=false, dirty=false;
function aim(x=.5,y=.5){
 target={x,y};candidate=null;
 const size=camera.clientWidth*.7;
 Object.assign($("aim").style,{left:x*100+"%",top:y*100+"%",width:size+"px",height:size*.36+"px",borderColor:"#ffd554"});
 $("hint").textContent="点击目标中心，条码请横放";
}
camera.onclick=e=>{
 if(!stream)return;
 const r=camera.getBoundingClientRect();
 aim((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
};
function release(){
 current=null;dirty=false;
 $("productPanel").hidden=true;
 $("idle").hidden=false;$("customerProducts").hidden=false;
 $("offer").value="";$("manualCode").value="";
}
function discard(){
 if(busy||dirty&&!confirm("放弃未保存的报价？"))return false;
 forget();release();stopCamera();render();return true;
}
$("again").onclick=()=>{discard()};
$("offer").oninput=$("offerCurrency").oninput=()=>{dirty=true;remember()};
async function startCamera(){
 if(current||busy||$("startCamera").disabled)return;
 if(!active)return alert("请先开始客户接待");
 scanner.hidden=false;$("idle").hidden=true;
 const token=++epoch,v=$("video");
 $("startCamera").disabled=true;$("stopCamera").disabled=false;
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
  if(token!==epoch){s.getTracks().forEach(t=>t.stop());return}
  stream=s;v.srcObject=s;v.hidden=false;$("cameraPlaceholder").hidden=true;
  await v.play();if(token!==epoch)return;
  $("hint").hidden=$("aim").hidden=false;
  aim();camera.scrollIntoView({block:"nearest"});loop();
 }catch(e){if(token===epoch){stopCamera();msg("相机不可用，请输编号",true)}}
}
// Code 128 set C. Match only the current catalogue's eight-digit test aliases.
const widths="212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
const aliases=new Map();
function buildLabels(){
 for(const p of products){
  if(!/^RICON-[A-F0-9]{16}$/.test(p.qrId))continue;
  const id=String(parseInt(p.qrId.slice(6,14),16)%100000000).padStart(8,"0");
  const pairs=id.match(/../g).map(Number);
  const check=pairs.reduce((sum,v,i)=>sum+(i+1)*v,105)%103;
  const runs=[105,...pairs,check,106].map(i=>widths[i]).join("").split("").map(Number);
  aliases.set(id,aliases.has(id)?null:{runs,p});
 }
}
function readBars(data,n){
 const mid=n>>1;
 for(const offset of [0,-.045,.045,-.09,.09]){
  const y=Math.round(mid+n*offset),line=new Uint8Array(n);
  let lo=255,hi=0;
  for(let x=0;x<n;x++){
   const i=4*(y*n+x),v=(data[i]+2*data[i+1]+data[i+2])>>2;
   line[x]=v;lo=Math.min(lo,v);hi=Math.max(hi,v);
  }
  if(hi-lo<65)continue;
  const edges=[],cut=(hi+lo)/2;
  for(let x=1;x<n;x++)if((line[x]<cut)!==(line[x-1]<cut))edges.push(x);
  for(let a=0;a+43<edges.length;a++){
   const left=edges[a],right=edges[a+43],unit=(right-left)/79,x=(left+right)/2;
   if(line[left]>=cut||unit<1.55||Math.abs(x-mid)>.15*n||
      left-(edges[a-1]??0)<4*unit||(edges[a+44]??n)-right<4*unit)continue;
   for(const entry of aliases.values()){
    if(!entry)continue;
    for(const reverse of [false,true]){
     let error=0;
     for(let j=0;j<43;j++){
      const diff=(edges[a+j+1]-edges[a+j])/unit-entry.runs[reverse?42-j:j];
      error+=diff*diff;
      if(Math.abs(diff)>.95||error>5)break;
      if(j===42){
       const point={x,y};
       return {data:entry.p.qrId,location:{topLeftCorner:point,topRightCorner:point,bottomLeftCorner:point,bottomRightCorner:point}};
      }
     }
    }
   }
  }
 }
}
function loop(){
 if(!stream||current)return;
 const v=$("video"),c=$("canvas"),w=camera.clientWidth,h=camera.clientHeight;
 raf=setTimeout(loop,90);
 if(v.readyState<2||!w||!h||!v.videoWidth||document.hidden){candidate=null;return}
 // Undo object-fit:cover to sample the visible target in sensor pixels.
 if(v.currentTime===lastFrame)return;
 lastFrame=v.currentTime;
 const scale=Math.max(w/v.videoWidth,h/v.videoHeight);
 const cx=v.videoWidth/2+(target.x-.5)*w/scale,cy=v.videoHeight/2+(target.y-.5)*h/scale;
 const side=w*.94/scale,n=Math.min(640,Math.round(side));
 if(n<20)return;
 if(c.width!==n)c.width=c.height=n;
 const ctx=c.getContext("2d",{willReadFrequently:true});
 ctx.fillStyle="white";ctx.fillRect(0,0,n,n);
 ctx.drawImage(v,cx-side/2,cy-side/2,side,side,0,0,n,n);
 const pixels=ctx.getImageData(0,0,n,n).data;
 const r=readBars(pixels,n)||jsQR(pixels,n,n,{inversionAttempts:"dontInvert"});
 const now=performance.now();
 if(!r){if(candidate&&now-candidate.time>260){candidate=null;$("aim").style.borderColor="#ffd554";$("hint").textContent="点击目标中心，条码请横放"}return}
 const l=r.location,pts=[l.topLeftCorner,l.topRightCorner,l.bottomLeftCorner,l.bottomRightCorner];
 const mean=k=>pts.reduce((sum,p)=>sum+p[k],0)/(4*n);
 const x=mean("x"),y=mean("y"),id=r.data.trim().toUpperCase();
 if(Math.hypot(x-.5,y-.5)>.155){
  candidate=null;$("hint").textContent="请点击标签中心";return
 }
 if(!products.some(p=>p.qrId===id||p.itemNo.toUpperCase()===id)){
  candidate=null;$("hint").textContent="未找到产品编号";return
 }
 if(!candidate||candidate.id!==id||now-candidate.time>260||Math.hypot(x-candidate.x,y-candidate.y)>.075)
  candidate={id,x,y,start:now,count:0};
 candidate.time=now;candidate.count++;
 $("aim").style.borderColor="#56edac";$("hint").textContent="请保持稳定…";
 if(candidate.count>=3&&now-candidate.start>=280)lookup(id);
}
function stopCamera(){
 scanner.hidden=true;$("idle").hidden=!!current;epoch++;clearTimeout(raf);candidate=null;
 stream?.getTracks().forEach(t=>t.stop());stream=null;
 $("video").srcObject=null;$("video").hidden=$("aim").hidden=$("hint").hidden=true;
 $("cameraPlaceholder").hidden=false;$("startCamera").disabled=false;$("stopCamera").disabled=true;
}
function exportData(){let o={format:"RICON-EXHIBITION-1",schemaVersion:2,employee,exportedAt:new Date().toISOString(),visits};let a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:"application/json"}));a.href=u;a.download="RICON_"+(employee||"Employee")+"_Exhibition_"+Date.now()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
async function importData(e){if(busy)return;busy=true;try{let merged=visits,n=0;for(let f of e.target.files||[]){try{let o=JSON.parse(await f.text());if(o.format!=="RICON-EXHIBITION-1")throw Error("文件格式不符");for(let v of o.visits||[])if(!merged.some(x=>x.visitId===v.visitId)){if(!Array.isArray(v.items)||!v.visitId||!v.startedAt||!v.employee)throw Error("记录不完整");v.number=1+merged.reduce((n,x)=>x.employee===v.employee?Math.max(n,x.number||0):n,0);await put("visits",v);merged.push(v);n++}}catch(x){alert(f.name+"："+x.message)}}sheet.close();render();msg("已合并 "+n+" 次接待记录");e.target.value=""}finally{busy=false}}
document.addEventListener("DOMContentLoaded",()=>init().catch(e=>alert("初始化失败："+e.message)))})();