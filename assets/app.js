const ICONS={"今日精選":"⭐","PTT熱門":"🔥","各大速食價目表":"📋","超商":"🏪","餐飲":"🍔","外送":"🛵","交通":"🚕","購物":"🛒","旅遊":"✈️","政府補助":"🏠"};
let DATA=null,cat="全部";
const $=s=>document.querySelector(s);
function daysLeft(d){if(!d)return null;const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(d+"T00:00:00")-t)/864e5)}
const WD=["週日","週一","週二","週三","週四","週五","週六"];
function badge(it){const n=daysLeft(it.deadline);
 // 今日不適用優先且獨占一排，避免與「活動今日結束」並列被誤讀成今天可用
 if(it.usableWeekdays&&!(n!==null&&n<0)){
  const today=new Date().getDay(),ok=it.usableWeekdays.includes(today);
  const days=it.usableWeekdays.map(d=>WD[d]).join("、");
  if(!ok)return `<span class="badge not-today">🚫 今日不適用・只有${days}能用</span><span class="badge muted">活動期限 ${it.deadlineText}${n!==null&&n>=0?`・剩 ${n} 天`:""}</span>`;
 }
 let main;
 if(n===null)main=`<span class="badge">⏰ ${it.deadlineText}</span>`;
 else if(n<0)main=`<span class="badge exp">已過期 ${it.deadlineText}</span>`;
 else if(n===0)main=`<span class="badge today">🔥 活動今日結束</span>`;
 else if(n===1)main=`<span class="badge soon">⏰ 明天結束・剩 1 天・${it.deadlineText}</span>`;
 else if(n<=3)main=`<span class="badge soon">⏰ 剩 ${n} 天・${it.deadlineText}</span>`;
 else main=`<span class="badge">⏰ 剩 ${n} 天・${it.deadlineText}</span>`;
 if(it.usableWeekdays&&!(n!==null&&n<0)){
  const days=it.usableWeekdays.map(d=>WD[d]).join("、");
  main+=` <span class="badge">✅ 今日可用（${days}限定）</span>`;
 }
 return main}
function srcLabel(it){const s=it.source||"";
 if(it.cat==="PTT熱門")return "PTT原文 ↗";
 if(/supertaste\.tvbs|ettoday|udn\.com|chinatimes|ltn\.com/.test(s))return "媒體來源 ↗";
 if(/facebook\.com/.test(s))return "品牌社群來源 ↗";
 if(s.startsWith("/go/")||/aff(clkr|tck|ckr)/.test(s))return "官方來源（含分潤連結）↗";
 return "官方來源 ↗"}
function cleanTitle(it){return it.cat==="PTT熱門"?it.title.replace(/^\s*[\[【][^\]】]+[\]】]\s*/,""):it.title}
function esc(s){return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function card(it){
 const title=cleanTitle(it);
 // PTT 標題在來源端被截斷時（長度達上限且結尾是未完的助詞／標點），顯示層補 … 與原文連結，不改資料內容
 const truncated=it.cat==="PTT熱門"&&it.title.length>=27&&/[的了是在與和及：，、]$/.test(title)&&!/(…|\.\.\.)$/.test(title);
 return `<article class="card"><div class="brand">${esc(it.brand)}${it.pick?' <span class="badge pick">⭐ 今日精選</span>':""}</div>
   <div class="title">${esc(title)}${truncated?`… <a class="src" href="${esc(it.source)}" target="_blank" rel="noopener">看原文 ↗</a>`:""}</div>
   ${it.code?`<div class="row"><span class="code">${esc(it.code)}</span><button class="copy" data-code="${esc(it.code)}">複製代碼</button></div>`:""}
   <div class="row">${badge(it)}</div>
   <p class="small">條件：${esc(it.condition)}</p>
   ${it.link?`<div class="row"><a class="copy" style="text-decoration:none" href="${it.link}">看完整價目表 →</a></div>`:""}
   <p class="verified">最後查證日：${it.verified}・<a class="src" href="${it.source}" target="_blank" rel="noopener">${srcLabel(it)}</a></p>
  </article>`}
function render(){
 const q=$("#q").value.trim().toLowerCase(),only=$("#onlyCode").checked,hide=$("#hideExpired").checked;
 let items=DATA.items.filter(it=>{
  if(cat==="今日精選"&&!it.pick)return false;
  if(cat!=="全部"&&cat!=="今日精選"&&it.cat!==cat)return false;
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
 let html="",last="",pickCount=0;
 if(cat==="全部"||cat==="今日精選"){
  const picks=items.filter(it=>it.pick).sort((a,b)=>(a.pickOrder||99)-(b.pickOrder||99));
  if(picks.length){
   const now=new Date();
   html+=`<h2>⭐ 今日精選 ${now.getMonth()+1}/${now.getDate()}・${picks.length} 則</h2><p class="small">部分連結含分潤，價格不會因此變貴。</p>`;
   pickCount=picks.length;
   html+=picks.map(card).join("");
  }
  if(cat==="今日精選")items=[];
  else if(cat==="全部")items=items.filter(it=>!it.pick);
 }
 const shown=pickCount+items.length;
 for(const it of items){
  if(it.cat!==last){last=it.cat;html+=`<h2>${ICONS[it.cat]||"🎁"} ${it.cat}</h2>`}
  html+=card(it)}
 $("#updated").textContent=`共 ${DATA.items.length} 條優惠${shown!==DATA.items.length?`・顯示 ${shown} 條`:""}・更新於 ${DATA.updatedAt.split("-").map(Number).join("/")}`;
 $("#list").innerHTML=html;
 const emptyEl=$("#empty");emptyEl.hidden=html.length>0;
 if(!html.length){
  const elsewhere=q?DATA.items.filter(it=>(it.brand+it.title+it.code+it.cat).toLowerCase().includes(q)).length:0;
  emptyEl.innerHTML=(cat!=="全部"||q)
   ?`目前分類「${cat}」${q?`＋搜尋「${esc(q)}」`:""}沒有符合的優惠${elsewhere?`，但全部資料中有 ${elsewhere} 條符合搜尋`:""}。<br><button class="copy" id="clearFilter" style="margin-top:10px">清除分類／搜尋全部</button>`
   :"沒有符合的優惠，換個關鍵字試試。";
  const cf=$("#clearFilter");if(cf)cf.onclick=()=>{cat="全部";$("#q").value="";
   document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x.dataset.cat==="全部"));render()};
 }
 document.querySelectorAll(".copy").forEach(b=>b.onclick=async()=>{
  try{await navigator.clipboard.writeText(b.dataset.code)}catch(e){}
  b.textContent="已複製 ✓";setTimeout(()=>b.textContent="複製代碼",1500)});
}
fetch("data/deals.json",{cache:"no-cache"}).then(r=>r.json()).then(d=>{DATA=d;
 $("#updated").textContent=`共 ${d.items.length} 條優惠・更新於 ${d.updatedAt.split("-").map(Number).join("/")}`;
 const cats=["全部","今日精選",...d.categories];
 $("#tabs").innerHTML=cats.map(c=>`<button class="tab${c===cat?" on":""}" data-cat="${c}">${c==="全部"?"全部":(ICONS[c]||"🎁")+" "+c}</button>`).join("");
 document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{cat=b.dataset.cat;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x===b));render()});
 ["q","onlyCode","hideExpired"].forEach(id=>$("#"+id).addEventListener("input",render));
 render();
}).catch(()=>{$("#list").innerHTML="<p>資料載入失敗，請重新整理。</p>"});
