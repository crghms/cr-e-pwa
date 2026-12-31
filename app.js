(()=>{"use strict";
const $=id=>document.getElementById(id),DB="cr-e-pwa-local";let db,products=[],customers=[],records=[],current=null,stream=null,raf=null,last="",lastAt=0,images=[];
const uid=()=>("R"+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join(""));
const rid=()=>crypto.randomUUID?.()||uid()+Date.now();
const esc=s=>String(s??"");
function req(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function store(n,m="readonly"){return db.transaction(n,m).objectStore(n)}
async function all(n){return req(store(n).getAll())}async function put(n,v){return req(store(n,"readwrite").put(v))}async function del(n,k){return req(store(n,"readwrite").delete(k))}async function clear(n){return req(store(n,"readwrite").clear())}
function say(t,bad=false){$("message").textContent=t;$("message").classList.toggle("bad",bad)}
function net(){$("net").textContent=navigator.onLine?"在线":"离线"}
function normalize(p,fromStore=false){const id=esc(p.qrId||p.QR_UID||p["QR编号"]||(fromStore?p.id:"")||"").trim().toUpperCase()||uid();return{ id,qrId:id,itemNo:esc(p.itemNo||p.sku||p["图片名称"]||p.id||id),series:esc(p.series||p["系列"]),name:esc(p.name||p["描述"]||p.description||p.itemNo||id),description:esc(p.description||p["描述"]),packaging:esc(p.packaging||p["包装"]),price:esc(p.price??p["价格"]??p.suggestedPrice),currency:esc(p.currency||p["币种"]),moq:esc(p.moq??p["MOQ"]),remark:esc(p.remark||p["备注"]),factory:esc(p.factory||p["工厂"]),dimensions:esc(p.dimensions||p["尺寸"]),imageName:esc(p.imageName||p["图片名称"]||p.itemNo||id),image:p.image||"",uid:p.uid||rid()}}
async function init(){db=await new Promise((ok,no)=>{let r=indexedDB.open(DB,2);r.onupgradeneeded=()=>{let d=r.result;for(let n of ["catalogue","customers","records","settings"])if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:n==="settings"?"key":n==="customers"?"customerId":n==="records"?"recordId": "qrId"})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
products=(await all("catalogue")).map(p=>normalize(p,true));customers=await all("customers");records=await all("records");bind();renderAll();let s=await req(store("settings").get("session"));if(s)$("employee").value=s.employee||"";net();diag()}
function bind(){
$("catalogueFile").onchange=async e=>{try{let f=e.target.files[0];if(f)await importCatalogueFile(f)}catch(x){alert("目录导入失败："+x.message)}e.target.value=""};
$("imageFiles").onchange=async e=>{images=Array.from(e.target.files||[]);$("imageCount").textContent=images.length+" 张图片待匹配"};
$("demo").onclick=()=>importDemo();
$("saveSession").onclick=saveSession;$("newCustomer").onclick=()=>{clearCustomerForm();$("customerForm").hidden=false;$("customerName").focus()};
$("cancelCustomer").onclick=()=>{$("customerForm").hidden=true};
$("saveCustomer").onclick=saveCustomer;$("customerPhoto").onchange=()=>{$("photoName").textContent=$("customerPhoto").files[0]?.name||"未选择照片"};
$("customerSelect").onchange=()=>{};
$("exportCatalogue").onclick=exportCatalogue;$("printQr").onclick=printQr;$("start").onclick=start;$("stop").onclick=stop;$("lookup").onclick=()=>lookup($("manual").value);$("manual").onkeydown=e=>{if(e.key==="Enter")lookup(e.target.value)};
$("saveSelection").onclick=saveSelection;$("exportExcel").onclick=exportExcel;$("exportJson").onclick=exportEmployeeJson;$("mergeFiles").onchange=mergeFiles;
$("clearLocal").onclick=async()=>{if(confirm("清除本机所有测试目录、客户和选品记录？此操作不可撤销。")){for(const n of ["catalogue","customers","records"])await clear(n);products=[];customers=[];records=[];renderAll();$("product").hidden=true;say("本机测试数据已清除")}};
addEventListener("online",net);addEventListener("offline",net);document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
}
async function importDemo(){const a=await fetch("./demo-catalogue.json").then(r=>r.json());await replaceCatalogue(a.map(p=>normalize(p,false)));say("已载入 10 款模拟产品，并为本次共享目录生成随机 QR 编号。")}
async function importCatalogueFile(f){let data;if(/\.json$/i.test(f.name)){data=JSON.parse(await f.text())}else if(/\.csv$/i.test(f.name)){data=XLSX.utils.sheet_to_json(XLSX.read(await f.arrayBuffer(),{type:"array"}).Sheets[XLSX.read(await f.arrayBuffer(),{type:"array"}).SheetNames[0]],{defval:""})}else{let w=XLSX.read(await f.arrayBuffer(),{type:"array"});data=XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:""})}let a=Array.isArray(data)?data:(data.products||[]);if(!a.length)throw Error("未找到产品数据");let normalized=a.map(p=>normalize(p,false));await attachImages(normalized);await replaceCatalogue(normalized)}
async function attachImages(a){for(const f of images){let base=f.name.replace(/\.[^.]+$/,"").toUpperCase(),p=a.find(x=>x.imageName.toUpperCase()===base||x.itemNo.toUpperCase()===base);if(p)p.image=await dataUrl(f)}}
function dataUrl(f){return new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)})}
async function replaceCatalogue(a){let seen=new Set();for(let p of a){if(seen.has(p.qrId))throw Error("重复产品编号："+p.qrId);seen.add(p.qrId)}await clear("catalogue");for(let p of a)await put("catalogue",p);products=a;renderAll();say("产品目录导入成功："+a.length+" 款。")}
async function saveSession(){await put("settings",{key:"session",employee:$("employee").value.trim()});say("员工信息已保存。")}
function clearCustomerForm(){for(let id of ["customerName","contact","phone","email","offer","customerNotes"])$(id).value="";$("customerPhoto").value="";$("photoName").textContent="未选择照片"}
function showCustomer(c){$("customerName").value=c.company||"";$("contact").value=c.contact||"";$("phone").value=c.phone||"";$("email").value=c.email||"";$("offer").value=c.offer||"";$("customerNotes").value=c.notes||"";$("customerForm").hidden=false;$("saveCustomer").dataset.edit=c.customerId}
async function saveCustomer(){let company=$("customerName").value.trim();if(!company)return alert("请填写客户公司名称");let edit=$("saveCustomer").dataset.edit,c=customers.find(x=>x.customerId===edit),photo=$("customerPhoto").files[0]?await dataUrl($("customerPhoto").files[0]):(c?.photo||"");let obj={customerId:edit||rid(),company,contact:$("contact").value.trim(),phone:$("phone").value.trim(),email:$("email").value.trim(),offer:$("offer").value.trim(),notes:$("customerNotes").value.trim(),photo,updatedAt:new Date().toISOString()};await put("customers",obj);customers=await all("customers");$("customerForm").hidden=true;delete $("saveCustomer").dataset.edit;clearCustomerForm();renderCustomers();$("customerSelect").value=obj.customerId;say("客户资料已保存。")}
function renderCustomers(){$("customerSelect").innerHTML='<option value="">选择客户…</option>'+customers.map(c=>'<option value="'+c.customerId+'">'+safe(c.company)+(c.contact?" · "+safe(c.contact):"")+"</option>").join("");$("customerCount").textContent=customers.length+" 位客户"}
function safe(s){return esc(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderProducts(){$("catalogueCount").textContent=products.length+" 款产品"}
function renderRecords(){$("recordCount").textContent=records.length+" 条选品记录";let root=$("records");root.innerHTML="";if(!records.length){root.className="empty";root.textContent="尚无选品记录";return}root.className="";for(let r of [...records].sort((a,b)=>b.timestamp.localeCompare(a.timestamp))){let d=document.createElement("div");d.className="record";let left=document.createElement("span"),b=document.createElement("b"),sm=document.createElement("small");b.textContent=r.productName+" · "+r.itemNo;sm.textContent=r.customerName+" / "+r.employee+" · "+r.qrId+(r.remark?" · "+r.remark:"");left.append(b,sm);let q=document.createElement("b");q.textContent="× "+r.quantity;d.append(left,q);root.append(d)}}
function renderAll(){renderProducts();renderCustomers();renderRecords()}
function lookup(code){let id=esc(code).trim().toUpperCase(),p=products.find(x=>x.qrId===id||x.itemNo.toUpperCase()===id);if(!p){current=null;$("product").hidden=true;say("未找到产品编号："+id,true);return}current=p;$("code").textContent=p.qrId;$("name").textContent=p.name;$("details").textContent=[p.itemNo,p.series?"系列："+p.series:"",p.description,p.packaging?"包装："+p.packaging:"",p.price?"价格："+(p.currency?p.currency+" ":"")+p.price:"",p.moq?"MOQ："+p.moq:"",p.factory?"工厂："+p.factory:"",p.dimensions?"尺寸："+p.dimensions:"",p.remark].filter(Boolean).join(" · ");$("productImage").src=p.image||"";$("productImage").hidden=!p.image;$("qty").value=1;$("remark").value="";$("product").hidden=false;say("已匹配："+p.name)}
async function start(){if(!products.length)return say("请先导入产品目录。",true);try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});$("video").srcObject=stream;await $("video").play();$("video").hidden=false;$("placeholder").hidden=true;$("cameraStatus").textContent="摄像头已开启";$("start").disabled=true;$("stop").disabled=false;say("二维码只用于本地识别，不录制或上传视频。");loop()}catch(e){say("摄像头启动失败："+e.message,true)}}
function loop(){if(!stream)return;let v=$("video"),c=$("canvas"),ctx=c.getContext("2d",{willReadFrequently:true});if(v.readyState>=2&&v.videoWidth){c.width=v.videoWidth;c.height=v.videoHeight;ctx.drawImage(v,0,0,c.width,c.height);let d=ctx.getImageData(0,0,c.width,c.height),r=window.jsQR?.(d.data,c.width,c.height,{inversionAttempts:"attemptBoth"});if(r?.data){let now=Date.now();if(r.data!==last||now-lastAt>1800){last=r.data;lastAt=now;lookup(r.data)}}}raf=requestAnimationFrame(loop)}
function stop(){if(raf)cancelAnimationFrame(raf);raf=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$("video").srcObject=null;$("video").hidden=true;$("placeholder").hidden=false;$("cameraStatus").textContent="未启动";$("start").disabled=false;$("stop").disabled=true}
async function saveSelection(){if(!current)return;let employee=$("employee").value.trim(),customerId=$("customerSelect").value,c=customers.find(x=>x.customerId===customerId),quantity=Number($("qty").value);if(!employee)return alert("请填写员工姓名");if(!c)return alert("请先建立并选择客户");if(!Number.isInteger(quantity)||quantity<1)return alert("数量必须为正整数");let r={recordId:rid(),employee,customerId:c.customerId,customerName:c.company,contact:c.contact,phone:c.phone,productUid:current.uid,qrId:current.qrId,itemNo:current.itemNo,productName:current.name,series:current.series,price:current.price,currency:current.currency,quantity,remark:$("remark").value.trim(),timestamp:new Date().toISOString()};await put("records",r);records=await all("records");renderRecords();say("已加入 "+c.company+" 的选品清单。")}
async function exportCatalogue(){if(!products.length)return alert("请先载入产品目录");download(JSON.stringify({format:"RICON-CATALOGUE-1",exportedAt:new Date().toISOString(),products},null,2),"RICON_Test_Catalogue.json","application/json")}
async function printQr(){
 if(!products.length)return alert("请先导入产品目录");
 if(!window.QRCode)return alert("QR 生成组件未加载，请刷新应用后重试。");
 const root=$("qrPrint");root.innerHTML="";root.hidden=false;root.className="qr-sheet";
 const heading=document.createElement("h2");heading.textContent="RICON 产品 QR 标签";root.append(heading);
 const hint=document.createElement("p");hint.textContent="二维码仅包含随机编号。保存图片后可通过 iPhone 系统分享或打印。";root.append(hint);
 const canvas=document.createElement("canvas"),cols=2,cellW=420,cellH=390,pad=40,rows=Math.ceil(products.length/cols);
 canvas.width=cols*cellW+pad*2;canvas.height=rows*cellH+pad*2;
 const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
 for(let i=0;i<products.length;i++){
  const p=products[i],tmp=document.createElement("div");tmp.style.position="fixed";tmp.style.left="-10000px";document.body.append(tmp);
  new QRCode(tmp,{text:p.qrId,width:220,height:220,correctLevel:QRCode.CorrectLevel.M});
  await new Promise(resolve=>setTimeout(resolve,40));
  const source=tmp.querySelector("canvas")||tmp.querySelector("img");
  if(source){if(source.tagName==="IMG"&&!source.complete)await new Promise(resolve=>{source.onload=resolve;source.onerror=resolve});
   const x=pad+(i%cols)*cellW,y=pad+Math.floor(i/cols)*cellH;
   ctx.strokeStyle="#d7dee8";ctx.strokeRect(x,y,cellW-18,cellH-18);ctx.drawImage(source,x+(cellW-220)/2,y+20,220,220);
   ctx.fillStyle="#132238";ctx.textAlign="center";ctx.font="bold 22px sans-serif";ctx.fillText(p.itemNo+" · "+p.name,x+(cellW-18)/2,y+275,cellW-40);
   ctx.font="16px monospace";ctx.fillText(p.qrId,x+(cellW-18)/2,y+310,cellW-40);
  }
  tmp.remove();
 }
 canvas.className="qr-preview";root.append(canvas);
 const actions=document.createElement("div");actions.className="qr-actions";
 const save=document.createElement("button");save.className="btn primary";save.textContent="保存 QR 标签图片";
 save.onclick=()=>{const link=document.createElement("a");link.href=canvas.toDataURL("image/png");link.download="RICON_QR_Labels.png";link.click()};
 const share=document.createElement("button");share.className="btn soft";share.textContent="分享 / 打印";
 share.onclick=async()=>{try{const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));const file=new File([blob],"RICON_QR_Labels.png",{type:"image/png"});
  if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:"RICON QR Labels"});
  else{const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)}
 }catch(e){if(e.name!=="AbortError")alert("分享失败："+e.message)}};
 const close=document.createElement("button");close.className="btn line";close.textContent="关闭预览";close.onclick=()=>{root.hidden=true;root.innerHTML=""};
 actions.append(save,share,close);root.append(actions);root.scrollIntoView({behavior:"smooth",block:"start"});
}
async function exportEmployeeJson(){let emp=$("employee").value.trim();if(!emp)return alert("请填写员工姓名");let ids=new Set(records.map(r=>r.customerId)),cs=customers.filter(c=>ids.has(c.customerId));download(JSON.stringify({format:"RICON-EMPLOYEE-1",exportedAt:new Date().toISOString(),employee:emp,customers:cs,records},null,2),"RICON_"+emp+"_Exhibition_Data.json","application/json")}
function download(text,name,type){let u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
async function mergeFiles(e){let files=Array.from(e.target.files||[]);let addC=0,addR=0,skip=0;for(let f of files){try{let o=JSON.parse(await f.text());if(o.format!=="RICON-EMPLOYEE-1")throw Error("不是员工导出文件");for(let c of o.customers||[]){if(!customers.some(x=>x.customerId===c.customerId)){await put("customers",c);customers.push(c);addC++}}for(let r of o.records||[]){if(!records.some(x=>x.recordId===r.recordId)){await put("records",r);records.push(r);addR++}else skip++}}catch(err){alert(f.name+"：导入失败，"+err.message)}}renderAll();$("mergeStatus").textContent="新增客户 "+addC+" 位；新增选品 "+addR+" 条；重复跳过 "+skip+" 条。";e.target.value=""}
async function exportExcel(){if(!records.length&&!customers.length)return alert("目前没有客户或选品记录");let wb=XLSX.utils.book_new();let cr=customers.map(c=>({"客户ID":c.customerId,"公司":c.company,"联系人":c.contact,"电话":c.phone,"邮箱":c.email,"客户出价":c.offer,"备注":c.notes,"名片照片已保存":c.photo?"是":"否"}));let rr=records.map(r=>({"员工":r.employee,"客户公司":r.customerName,"联系人":r.contact,"电话":r.phone,"产品编号":r.itemNo,"QR编号":r.qrId,"产品名称":r.productName,"系列":r.series,"参考价格":r.price,"币种":r.currency,"需求数量":r.quantity,"备注":r.remark,"记录时间":r.timestamp,"记录ID":r.recordId}));let follow=records.filter(r=>r.remark).map(r=>({"客户":r.customerName,"产品":r.itemNo,"员工":r.employee,"跟进事项":r.remark,"记录时间":r.timestamp}));let stats=[...new Set(records.map(r=>r.employee))].map(n=>({"员工":n,"选品条数":records.filter(r=>r.employee===n).length,"涉及客户":new Set(records.filter(r=>r.employee===n).map(r=>r.customerId)).size}));XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(cr),"客户资料");XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rr),"产品选品");XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(follow),"跟进事项");XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(stats),"员工汇总");XLSX.writeFile(wb,"RICON_Exhibition_Master_"+new Date().toISOString().slice(0,10)+".xlsx")}
function diag(){let a=[["HTTPS",isSecureContext],["摄像头",!!navigator.mediaDevices?.getUserMedia],["QR识别",!!window.jsQR],["QR生成",!!window.QRCode],["Excel",!!window.XLSX],["IndexedDB",!!window.indexedDB],["Service Worker","serviceWorker"in navigator]];$("diag").innerHTML=a.map(x=>x[0]+"："+(x[1]?"支持":"不支持")).join("<br>")}
addEventListener("DOMContentLoaded",()=>init().catch(e=>alert("初始化失败："+e.message)));
})();