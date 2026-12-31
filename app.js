(()=>{"use strict";const $=id=>document.getElementById(id),DB="cr-e-pwa-local";let db,products=[],visits=[],active=null,current=null,stream=null,raf=null,employee="";
const uid=()=>crypto.randomUUID?crypto.randomUUID():"V"+Date.now()+Math.random().toString(36).slice(2),req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),store=(n,m="readonly")=>db.transaction(n,m).objectStore(n),all=n=>req(store(n).getAll()),put=(n,v)=>req(store(n,"readwrite").put(v)),get=(n,k)=>req(store(n).get(k));
function msg(t,b=false){$("message").textContent=t;$("message").classList.toggle("bad",b)}
function shape(p){return{qrId:String(p.qr_id||p.qrId||"").toUpperCase(),itemNo:String(p.product_id||p.itemNo||""),name:String(p.product_name_en||p.name||""),nameZh:String(p.product_name_zh||""),dimensions:p.dimensions||"",moq:p.moq??"",price:p.suggested_price??"",currency:p.currency||"USD",description:p.description||"",image:p.image||""}}
async function init(){db=await new Promise((ok,no)=>{let r=indexedDB.open(DB,4);r.onupgradeneeded=()=>{let d=r.result,defs={catalogue:"qrId",visits:"visitId",settings:"key",customers:"customerId",records:"recordId"};for(let [n,k] of Object.entries(defs))if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:k})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
let cv=await get("settings","catalogueVersion");if(!cv||cv.value!=="mock-v01"){let c=await fetch("./catalogue.json").then(r=>r.json());await new Promise((ok,no)=>{let t=db.transaction("catalogue","readwrite");t.objectStore("catalogue").clear();t.oncomplete=ok;t.onerror=()=>no(t.error)});products=c.products.map(shape);for(let p of products)await put("catalogue",p);await put("settings",{key:"catalogueVersion",value:"mock-v01"})}else products=await all("catalogue");
buildLabels();visits=await all("visits");active=visits.filter(v=>!v.closed).sort((x,y)=>y.startedAt.localeCompare(x.startedAt))[0]||null;let e=await get("settings","employee");if(e){employee=e.value;$("employee").value=employee}
$("employee").onchange=saveEmployee;$("startVisit").onclick=startVisit;$("nextVisit").onclick=nextVisit;$("cardPhoto").onchange=saveCard;$("startCamera").onclick=startCamera;$("stopCamera").onclick=stopCamera;$("manualLookup").onclick=()=>lookup($("manualCode").value);$("manualCode").onkeydown=e=>{if(e.key==="Enter")lookup(e.target.value)};$("saveOffer").onclick=saveOffer;$("exportData").onclick=exportData;$("importData").onchange=importData;render();$("productCount").textContent=products.length+" 款产品";$("net").textContent=navigator.onLine?"在线":"离线";addEventListener("online",()=> $("net").textContent="在线");addEventListener("offline",()=> $("net").textContent="离线")}
async function saveEmployee(){employee=$("employee").value.trim();await put("settings",{key:"employee",value:employee})}
async function startVisit(){await saveEmployee();if(!employee)return msg("请先输入员工姓名",true);if(active&&!active.closed)return msg("当前客户接待已开始");active={visitId:uid(),employee,cardPhoto:"",items:[],startedAt:new Date().toISOString(),closed:false};await persist();render();msg("已开始新客户接待")}
async function nextVisit(){if(!discard())return;if(!active)return startVisit();active.closed=true;active.closedAt=new Date().toISOString();await persist();active=null;await startVisit();msg("上一位客户已保存，已开始下一位客户")}
async function persist(){if(!active)return;active.updatedAt=new Date().toISOString();await put("visits",active);visits=await all("visits");render()}
async function saveCard(){if(!active)return msg("请先开始客户接待",true);let f=$("cardPhoto").files[0];if(!f)return;active.cardPhoto=await new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});active.cardPhotoName=f.name;await persist();$("cardStatus").textContent="名片已保存";$("cardPhoto").value=""}
function lookup(code){if(current||busy)return;let id=String(code||"").trim().toUpperCase(),p=aliases.get(id)?.p||products.find(x=>x.qrId===id||x.itemNo.toUpperCase()===id);if(!p)return msg("未找到产品："+id,true);if(!active)return msg("请先开始客户接待",true);stopCamera();scanner.hidden=true;current=p;let old=active.items.find(x=>x.qrId===p.qrId);$("pCode").textContent=p.itemNo;$("pName").textContent=p.name+" / "+p.nameZh;$("pInfo").textContent=["MOQ "+p.moq,p.dimensions,p.description].filter(Boolean).join(" · ");$("pSuggested").textContent="建议价："+p.currency+" "+p.price;$("offer").value=old?.offer||"";$("offerCurrency").value=old?.currency||p.currency;$("productPanel").hidden=false;$("productPanel").scrollIntoView({block:"nearest"});msg("已识别："+p.itemNo)}
async function saveOffer(){if(!active||!current||busy)return;if($("offer").validity.badInput)return $("offer").reportValidity();busy=true;$("offer").disabled=$("offerCurrency").disabled=true;try{let item=active.items.find(x=>x.qrId===current.qrId);if(!item){item={lineId:uid(),qrId:current.qrId,itemNo:current.itemNo,name:current.name,nameZh:current.nameZh,suggestedPrice:current.price,offer:"",currency:current.currency,scannedAt:new Date().toISOString()};active.items.push(item)}item.offer=$("offer").value.trim();item.currency=$("offerCurrency").value.trim()||"USD";item.updatedAt=new Date().toISOString();await persist();release();$("startCamera").textContent="扫下一款";msg("客户报价已保存")}catch(e){alert("保存失败，请重试")}finally{busy=false;$("offer").disabled=$("offerCurrency").disabled=false}}
function render(){let list=$("customerProducts");list.innerHTML="";if(!active){$("activeLabel").textContent="尚未开始客户接待";$("cardStatus").textContent="名片尚未拍摄";$("nextVisit").disabled=true;return}$("activeLabel").textContent="当前客户 · "+active.items.length+" 款产品";$("cardStatus").textContent=active.cardPhoto?"名片已保存":"名片可随时拍摄";$("nextVisit").disabled=false;for(let i of active.items){let d=document.createElement("div");d.className="product-row";let b=document.createElement("b"),s=document.createElement("small");b.textContent=i.itemNo+" · "+i.name;s.textContent="客户报价："+(i.offer?i.currency+" "+i.offer:"未填写");d.append(b,s);list.append(d)}}
$("cameraPlaceholder").textContent="对准二维码或横放的条形码";
$("manualCode").placeholder="产品编号 / 条码 / QR 编号";
document.querySelector(".scanner h2").textContent="扫描条码或二维码";
const camera=$("video").parentElement, scanner=camera.closest("section");
camera.insertAdjacentHTML("beforeend",'<div id="aim" hidden></div><span id="hint" hidden></span>');
$("saveOffer").insertAdjacentHTML("afterend",'<button class="secondary full" style="margin-top:8px" id="again">跳过，重新扫描</button>');
$("startCamera").textContent="开启扫描 · 0.7";
$("video").style.cssText="position:absolute;inset:0;object-position:center";
$("hint").style.cssText="position:absolute;bottom:6px;background:#000a;color:white;padding:4px 10px;border-radius:20px;pointer-events:none";
$("aim").style.cssText="position:absolute;transform:translate(-50%,-50%);border:2px solid #ffd554;border-radius:14px;box-shadow:0 0 0 1000px #0005;pointer-events:none";
let lastFrame=-1, target, candidate, epoch=0, busy=false, dirty=false;
function aim(x=.5,y=.5){
 target={x,y};candidate=null;
 const size=Math.min(camera.clientWidth,camera.clientHeight)*.54;
 Object.assign($("aim").style,{left:x*100+"%",top:y*100+"%",width:size+"px",height:size+"px",borderColor:"#ffd554"});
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
 scanner.hidden=false;
 $("offer").value="";$("manualCode").value="";
}
function discard(){
 if(busy||dirty&&!confirm("放弃未保存的报价？"))return false;
 release();stopCamera();return true;
}
$("again").onclick=()=>{if(discard())startCamera()};
$("offer").oninput=$("offerCurrency").oninput=()=>dirty=true;
async function startCamera(){
 if(current||busy||$("startCamera").disabled)return;
 if(!active)return alert("请先开始客户接待");
 const token=++epoch,v=$("video");
 $("startCamera").disabled=true;$("stopCamera").disabled=false;
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
  if(token!==epoch){s.getTracks().forEach(t=>t.stop());return}
  stream=s;v.srcObject=s;v.hidden=false;$("cameraPlaceholder").hidden=true;
  await v.play();if(token!==epoch)return;
  $("hint").hidden=$("aim").hidden=false;
  aim();camera.scrollIntoView({block:"nearest"});loop();
 }catch(e){if(token===epoch){stopCamera();$("cameraPlaceholder").textContent="摄像头无法启动，请检查权限或输入编号"}}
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
 const side=Math.min(w,h)*.74/scale,n=Math.min(640,Math.round(side));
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
 epoch++;clearTimeout(raf);candidate=null;
 stream?.getTracks().forEach(t=>t.stop());stream=null;
 $("video").srcObject=null;$("video").hidden=$("aim").hidden=$("hint").hidden=true;
 $("cameraPlaceholder").hidden=false;$("startCamera").disabled=false;$("stopCamera").disabled=true;
}
function exportData(){let o={format:"RICON-EXHIBITION-1",employee,exportedAt:new Date().toISOString(),visits};let a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:"application/json"}));a.href=u;a.download="RICON_"+(employee||"Employee")+"_Exhibition.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
async function importData(e){let merged=await all("visits"),n=0;for(let f of e.target.files||[]){try{let o=JSON.parse(await f.text());if(o.format!=="RICON-EXHIBITION-1")throw Error("文件格式不符");for(let v of o.visits||[])if(!merged.some(x=>x.visitId===v.visitId)){merged.push(v);await put("visits",v);n++}}catch(x){alert(f.name+"："+x.message)}}visits=merged;msg("已合并 "+n+" 次接待记录");e.target.value=""}
document.addEventListener("DOMContentLoaded",()=>init().catch(e=>msg("初始化失败："+e.message,true)))})();