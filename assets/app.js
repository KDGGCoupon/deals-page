const ICONS={"PTT熱門":"🔥","各大速食價目表":"📋","超商":"🏪","餐飲":"🍔","外送":"🛵","交通":"🚕","購物":"🛒","旅遊":"✈️"};
let DATA=null,cat="全部";
const $=s=>document.querySelector(s);
function daysLeft(d){if(!d)return null;const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(d+"T00:00:00")-t)/864e5)}
function badge(it){const n=daysLeft(it.deadline);if(n===null)return `<span class="badge">⏰ ${it.deadlineText}</span>`;
 if(n<0)return `<span class="badge exp">已過期 ${it.deadlineText}</span>`;
 if(n===0)return `<span class="badge today">🔥 今天最後一天</span>`;
 if(n<=3)return `<span class="badge soon">⏰ 剩 ${n} 天・${it.deadlineText}</span>`;
 return `<span class="badge">⏰ ${it.deadlineText}</span>`}
function esc(s){return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function render(){
 const q=$("#q").value.trim().toLowerCase(),only=$("#onlyCode").checked,hide=$("#hideExpired").checked;
 let items=DATA.items.filter(it=>{
  if(cat!=="全部"&&it.cat!==cat)return false;
  if(only&&!it.code)return false;
  const n=daysLeft(it.deadline);if(hide&&n!==null&&n<0)return false;
  if(q&&!(it.brand+it.title+it.code+it.cat).toLowerCase().includes(q))return false;
  return true});
 const brandKey=b=>b.split("×")[0].trim().replace(/\s*24h$/,"");
 const catOrder=Object.fromEntries(DATA.categories.map((c,i)=>[c,i]));
 const groupEarliest={};
 for(const it of items){const k=it.cat+"|"+brandKey(it.brand);const d=it.deadline||"9999-12-31";
  if(!groupEarliest[k]||d<groupEarliest[k])groupEarliest[k]=d}
 items.sort((a,b)=>{
  if(catOrder[a.cat]!==catOrder[b.cat])return catOrder[a.cat]-catOrder[b.cat];
  if(a.cat==="PTT熱門")return (b.pushes||0)-(a.pushes||0);
  const ga=groupEarliest[a.cat+"|"+brandKey(a.brand)],gb=groupEarliest[b.cat+"|"+brandKey(b.brand)];
  if(ga!==gb)return ga<gb?-1:1;
  const ba=brandKey(a.brand),bb=brandKey(b.brand);
  if(ba!==bb)return ba<bb?-1:1;
  return (a.deadline||"9999")<(b.deadline||"9999")?-1:1});
 let html="",last="";
 for(const it of items){
  if(it.cat!==last){last=it.cat;html+=`<h2>${ICONS[it.cat]} ${it.cat}</h2>`}
  html+=`<article class="card"><div class="brand">${esc(it.brand)}</div>
   <div class="title">${esc(it.title)}</div>
   ${it.code?`<div class="row"><span class="code">${esc(it.code)}</span><button class="copy" data-code="${esc(it.code)}">複製代碼</button></div>`:""}
   <div class="row">${badge(it)}</div>
   <p class="small">條件：${esc(it.condition)}</p>
   ${it.link?`<div class="row"><a class="copy" style="text-decoration:none" href="${it.link}">看完整價目表 →</a></div>`:""}
   <p class="small">查證日：${it.verified}・<a class="src" href="${it.source}" target="_blank" rel="noopener">${it.cat==="PTT熱門"?"PTT原文 ↗":"官方來源 ↗"}</a></p>
  </article>`}
 $("#list").innerHTML=html;$("#empty").hidden=items.length>0;
 document.querySelectorAll(".copy").forEach(b=>b.onclick=async()=>{
  try{await navigator.clipboard.writeText(b.dataset.code)}catch(e){}
  b.textContent="已複製 ✓";setTimeout(()=>b.textContent="複製代碼",1500)});
}
fetch("data/deals.json").then(r=>r.json()).then(d=>{DATA=d;
 $("#updated").textContent=`查證日 ${d.updatedAt}・共 ${d.items.length} 條`;
 const cats=["全部",...d.categories];
 $("#tabs").innerHTML=cats.map(c=>`<button class="tab${c===cat?" on":""}" data-cat="${c}">${c==="全部"?"全部":ICONS[c]+" "+c}</button>`).join("");
 document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{cat=b.dataset.cat;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x===b));render()});
 ["q","onlyCode","hideExpired"].forEach(id=>$("#"+id).addEventListener("input",render));
 render();
}).catch(()=>{$("#list").innerHTML="<p>資料載入失敗，請重新整理。</p>"});
