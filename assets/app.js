const ICONS={"今日精選":"⭐","PTT熱門":"🔥","各大速食價目表":"📋","超商":"🏪","餐飲":"🍔","外送":"🛵","交通":"🚕","購物":"🛒","旅遊":"✈️","政府補助":"🏠"};
let DATA=null,cat="全部";
const $=s=>document.querySelector(s);
function daysLeft(d){if(!d)return null;const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(d+"T00:00:00")-t)/864e5)}
const WD=["週日","週一","週二","週三","週四","週五","週六"];
// R6：PTT 推文回報疑額滿偵測（沒了／額滿／已結束／搶光等），命中者加警示並往後排
function pttSuspect(it){
 if(it.cat!=="PTT熱門")return false;
 const text=`${it.title||""} ${it.condition||""}`;
 const re=/(回報沒了|推文[^，。；]{0,12}沒了|已經沒了|已沒了|沒了|額滿|名額已滿|已滿額|已結束|活動結束|結束了|搶光|搶完|領完|已搶完|已領完)/g;
 let m;
 while((m=re.exec(text))){
  const before=text.slice(Math.max(0,m.index-4),m.index),after=text.slice(m.index+m[0].length,m.index+m[0].length+3);
  if(/(尚未|還沒|未|沒|不|非)$/.test(before))continue; // 「尚未額滿」等否定不算
  if(after.startsWith("為止"))continue; // 「額滿為止／送完為止」是期限說明、不是已額滿
  return true;
 }
 return false;
}
// R6：PTT 早場限定偵測（11點後券變灰／早餐時段等），只看 PTT，避免一般餐飲卡誤標
function pttEarly(it){
 if(it.cat!=="PTT熱門")return false;
 return /(11\s*點後|11:00\s*後|上午\s*11|早餐時段|早餐店|早餐限定|僅早餐|限早餐|早場)/.test(`${it.title||""} ${it.condition||""}`);
}
function r6Badges(it){
 let h="";
 if(pttSuspect(it))h+=`<span class="badge warn">⚠ 推文回報疑額滿</span>`;
 if(pttEarly(it))h+=`<span class="badge early">🌅 早場限定${new Date().getHours()>=11?"・現在可能已過早場時段":""}</span>`;
 return h;
}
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
 else if(n===0){const now=new Date();
  // R6：當日截止、18:00 後改標今晚倒數，提醒今晚就要用掉
  if(now.getHours()>=18){const mins=Math.max(0,Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate(),23,59)-now)/6e4));
   main=`<span class="badge today">🔥 今晚23:59截止（剩約${Math.max(1,Math.ceil(mins/60))}小時）</span>`;}
  else main=`<span class="badge today">🔥 活動今日結束</span>`;}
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
 const r6=r6Badges(it);
 return `<article class="card${pttSuspect(it)?" card-suspect":""}"><div class="brand">${esc(it.brand)}${it.pick?' <span class="badge pick">⭐ 今日精選</span>':""}</div>
   <div class="title">${esc(title)}${truncated?`… <a class="src" href="${esc(it.source)}" target="_blank" rel="noopener">看原文 ↗</a>`:""}</div>
   ${it.code?`<div class="row"><span class="code">${esc(it.code)}</span><button class="copy" data-code="${esc(it.code)}">複製代碼</button></div>`:""}
   <div class="row">${badge(it)}${r6?" "+r6:""}</div>
   <p class="small">條件：${esc(it.condition)}</p>
   ${it.link?`<div class="row"><a class="copy" style="text-decoration:none" href="${it.link}">看完整價目表 →</a></div>`:""}
   <div class="card-foot"><p class="verified">最後查證日：${it.verified}・<a class="src" href="${it.source}" target="_blank" rel="noopener">${srcLabel(it)}</a></p><button type="button" class="share-btn" data-share="${DATA.items.indexOf(it)}" aria-label="分享：${esc(title)}">🔗 分享</button></div>
  </article>`}
// R6：每卡分享文字＝標題＋重點（條件）＋期限＋來源，複製後可直接貼給朋友
function shareText(it){
 const abs=u=>{try{return new URL(u,location.href).href}catch(e){
  if(!u)return u;if(/^https?:\/\//.test(u))return u;
  return "https://deals.kdggcoupon.com"+(u.startsWith("/")?u:"/"+u)}};
 const point=(it.condition||"").length>140?(it.condition||"").slice(0,140)+"…":(it.condition||"");
 // 分享第一行先講價格優惠：從標題／條件抽最有感的價格詞（只用原文數字，不推算）
 const priceHook=(()=>{const t=`${cleanTitle(it)} ${it.condition||""}`;
  const pats=[/買\s*\d+\s*送\s*\d+/,/買一送一/,/第\s*\d+\s*(?:份|件|杯)[^，。；\s]{0,6}半價/,/最高折\s*[\d,]+\s*元?/,/省\s*[\d,]+\s*元/,/[\d.]+\s*折/,/折\s*[\d,]+\s*元/,/[\d,]+\s*元起/,/免費[^，。；\s]{0,8}/,/[\d,]+\s*元/];
  for(const re of pats){const m=t.match(re);if(m)return m[0].replace(/\s+/g,"")}
  return ""})();
 const lines=[`💰 ${priceHook?priceHook+"｜":""}【${it.brand}】${cleanTitle(it)}`];
 if(pttSuspect(it))lines.push("⚠ 推文回報疑額滿，先確認還有沒有");
 if(pttEarly(it))lines.push("🌅 早場限定");
 if(point)lines.push(`重點：${point}`);
 if(it.code)lines.push(`代碼：${it.code}`);
 lines.push(`期限：${it.deadlineText||"見來源"}${it.deadline&&!(it.deadlineText||"").includes(it.deadline.slice(0,4))?`（至 ${it.deadline.split("-").map(Number).join("/")}）`:""}`);
 lines.push(`來源：${abs(it.link||it.source)}`);
 lines.push("Deals 蒂爾絲優惠總整理：https://deals.kdggcoupon.com/");
 lines.push("🍗 肯德基優惠碼：https://kdggcoupon.com/｜🍕 必勝客優惠碼：https://psk.kdggcoupon.com/");
 return lines.join("\n");
}
async function copyText(text){
 try{await navigator.clipboard.writeText(text);return true}catch(e){}
 const ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";
 document.body.appendChild(ta);ta.select();let ok=false;
 try{ok=document.execCommand("copy")}catch(e){}
 document.body.removeChild(ta);return ok;
}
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
  if(a.cat==="PTT熱門"){const sa=pttSuspect(a)?1:0,sb=pttSuspect(b)?1:0;
   if(sa!==sb)return sa-sb; // R6：推文回報疑額滿往後排，再比推數
   return (b.pushes||0)-(a.pushes||0)}
  const ga=groupEarliest[a.cat+"|"+brandKey(a.brand)],gb=groupEarliest[b.cat+"|"+brandKey(b.brand)];
  if(ga!==gb)return ga<gb?-1:1;
  const ba=brandKey(a.brand),bb=brandKey(b.brand);
  if(ba!==bb)return ba<bb?-1:1;
  return (a.deadline||"9999")<(b.deadline||"9999")?-1:1});
 let html="",last="",pickCount=0;
 if(cat==="全部"||cat==="今日精選"){
  const picks=items.filter(it=>it.pick).sort((a,b)=>((pttSuspect(a)?1:0)-(pttSuspect(b)?1:0))||((a.pickOrder||99)-(b.pickOrder||99)));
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
 document.querySelectorAll("button.copy[data-code]").forEach(b=>b.onclick=async()=>{
  const ok=await copyText(b.dataset.code);
  b.textContent=ok?"已複製 ✓":"複製失敗，請長按代碼";
  setTimeout(()=>b.textContent="複製代碼",1500)});
 document.querySelectorAll(".share-btn").forEach(b=>b.onclick=async()=>{
  const it=DATA.items[Number(b.dataset.share)];if(!it)return;
  const ok=await copyText(shareText(it));
  if(typeof gtag==="function")gtag("event","card_share_click",{site:location.hostname,cat:it.cat});
  b.textContent=ok?"已複製 ✓ 貼給朋友吧":"複製失敗，請再試一次";
  setTimeout(()=>b.textContent="🔗 分享",1800)});
}
// R6：頁面開著跨過 11:00／18:00 或整點時自動重繪，讓早場／今晚倒數標籤跟上時間
let lastHour=new Date().getHours();
setInterval(()=>{const h=new Date().getHours();
 if(DATA&&h!==lastHour){lastHour=h;render()}},30000);
fetch("data/deals.json",{cache:"no-cache"}).then(r=>r.json()).then(d=>{DATA=d;
 $("#updated").textContent=`共 ${d.items.length} 條優惠・更新於 ${d.updatedAt.split("-").map(Number).join("/")}`;
 const cats=["全部","今日精選",...d.categories];
 $("#tabs").innerHTML=cats.map(c=>`<button class="tab${c===cat?" on":""}" data-cat="${c}">${c==="全部"?"全部":(ICONS[c]||"🎁")+" "+c}</button>`).join("");
 document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{cat=b.dataset.cat;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x===b));render()});
 ["q","onlyCode","hideExpired"].forEach(id=>$("#"+id).addEventListener("input",render));
 render();
}).catch(()=>{$("#list").innerHTML="<p>資料載入失敗，請重新整理。</p>"});
