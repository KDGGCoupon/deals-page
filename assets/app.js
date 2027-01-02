const ICONS={"今日精選":"⭐","PTT熱門":"🔥","各大速食價目表":"📋","超商":"🏪","餐飲":"🍔","外送":"🛵","交通":"🚕","購物":"🛒","旅遊":"✈️","政府補助":"🏠"};
let DATA=null,cat="全部",dealSlug=null,dealMissing=false,scrollToDeal=false;
const $=s=>document.querySelector(s);
function daysLeft(d){if(!d)return null;const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(d+"T00:00:00")-t)/864e5)}
// 每則優惠的固定網址代號：?deal=<品牌 slug>-<內容雜湊>。不靠排序位置，
// 分類/搜尋/精選順序改變都不影響；資料若有 id/slug 欄位優先採用。
const CAT_SLUG={"PTT熱門":"ptt","超商":"store","餐飲":"food","外送":"delivery","交通":"transport","購物":"shopping","旅遊":"travel","政府補助":"subsidy","各大速食價目表":"menu"};
function dealId(it){
 if(it._dealId)return it._dealId;
 const given=String(it.id||it.slug||"").toLowerCase().replace(/[^a-z0-9-]+/g,"-").replace(/^-+|-+$/g,"");
 if(given)return it._dealId=given;
 const base=(String(it.brand||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24).replace(/-+$/,""))||CAT_SLUG[it.cat]||"deal";
 const s=[it.cat,it.brand,it.title,it.code,it.source].join("|");
 let h1=0x811c9dc5,h2=5381;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,0x01000193)>>>0;h2=((h2*33)^c)>>>0}
 return it._dealId=`${base}-${h1.toString(16).padStart(8,"0").slice(0,4)}${h2.toString(16).padStart(8,"0").slice(0,4)}`;
}
function findDeal(slug){return DATA?DATA.items.find(it=>dealId(it)===slug):null}
function dealUrl(it){return `https://deals.kdggcoupon.com/?deal=${encodeURIComponent(dealId(it))}`}
function shareUrl(it){return `${dealUrl(it)}&utm_source=share&utm_medium=community&utm_campaign=2027jan_deals_${encodeURIComponent(dealId(it))}`}
// 活動開始日：優先讀資料的 startDate/start 欄位；沒有時才從期限文字的
// 「M/D–M/D」「M/D 起/開賣/活動日」保守推定。PTT 的日期是發文日、價目表
// 無活動期間，兩者不推定；「至 M/D」是截止日、不是開始日。
function parseStart(it){
 if(it._start!==undefined)return it._start;
 let start=null;
 const raw=it.startDate||it.start||it.beginDate||"";
 if(/^\d{4}-\d{2}-\d{2}/.test(raw))start=new Date(raw.slice(0,10)+"T00:00:00");
 else if(it.cat!=="PTT熱門"&&it.cat!=="各大速食價目表"){
  const text=String(it.deadlineText||"");
  if(!/即日起/.test(text)){
   const m=text.match(/(?:(\d{4})\/)?(\d{1,2})\/(\d{1,2})/);
   if(m){
    const before=text.slice(Math.max(0,m.index-3),m.index);
    const after=text.slice(m.index+m[0].length,m.index+m[0].length+14);
    const isStart=/^\s*(?:[–—~～-]\s*(?:\d{4}\/)?\d{1,2}\/\d{1,2}|起|開賣|活動日|受理|開始)/.test(after)
      ||/^\s*(?:\d{1,2}:\d{2}\s*)?(?:起|開賣|受理|開始)/.test(after);
    if(isStart&&!/至\s*$/.test(before)){
     const dl=it.deadline?new Date(it.deadline+"T00:00:00"):null;
     let y=m[1]?Number(m[1]):(dl?dl.getFullYear():new Date().getFullYear());
     start=new Date(y,Number(m[2])-1,Number(m[3]));
     if(!m[1]&&dl&&start>dl)start=new Date(y-1,Number(m[2])-1,Number(m[3])); // 如 12/23–2027/3/2
    }
   }
  }
 }
 return it._start=start;
}
function fmtMD(d){return `${d.getMonth()+1}/${d.getDate()}`}
function todayISO(){const t=new Date();return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`}
// 精選挑選日讀資料的 pickDate；沒有時退回精選卡最晚的查證日，
// 不用 updatedAt（PTT 輪次會更新它，精選沒重挑不能跟著跳成今天）。
function pickDateStr(){
 if(!DATA)return "";
 if(DATA.pickDate)return DATA.pickDate;
 const vs=DATA.items.filter(it=>it.pick&&it.verified).map(it=>it.verified).sort();
 return vs.length?vs[vs.length-1]:(DATA.updatedAt||"");
}
function pickIsToday(){return pickDateStr()===todayISO()}
// 跨日未重挑就老實寫挑選日，不假裝是今天挑的
function pickLabel(){
 const pd=pickDateStr();if(!pd)return "今日精選";
 const p=pd.split("-").map(Number);
 return pickIsToday()?`今日精選 ${p[1]}/${p[2]}`:`精選（${p[1]}/${p[2]}挑選）`;
}
function pickShort(){return pickIsToday()?"今日精選":pickLabel()}
// 頁首總數只計未過期，與預設清單顯示條數一致
function activeCount(){return DATA?DATA.items.filter(it=>statusOf(it).key!=="ended").length:0}
// PTT 最後更新輪次讀資料的 pttUpdatedAt（如 2027-01-01T23:00:00+08:00）；
// 沒有這個欄位就不猜輪次，只寫更新時段。
function pttRoundLabel(){
 const raw=DATA&&DATA.pttUpdatedAt;
 const m=raw&&String(raw).match(/(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})/);
 if(!m)return "";
 return `${Number(m[2])}/${Number(m[3])} ${String(Number(m[4])).padStart(2,"0")}:${m[5]} 輪`;
}
// 狀態只依日期判斷：未開始不寫「剩 X 天」，避免誤認已可用。
function statusOf(it){
 const n=daysLeft(it.deadline),start=parseStart(it),today=new Date();today.setHours(0,0,0,0);
 if(n!==null&&n<0)return{key:"ended",label:"已結束",start,n};
 if(start&&start>today)return{key:"upcoming",label:"尚未開始",start,n};
 return{key:"active",label:"目前可用",start,n};
}
const WD=["週日","週一","週二","週三","週四","週五","週六"];
// 限星期／限時段優惠一律以台北時間判斷，避免裝置時區不同造成進行中／尚未開始誤判。
function taipeiNow(){
 try{
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Taipei",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const get=t=>(parts.find(x=>x.type===t)||{}).value||"";
  const day={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[get("weekday")];
  if(day!==undefined)return{day,minutes:(Number(get("hour"))%24)*60+Number(get("minute"))};
 }catch(e){}
 const n=new Date();return{day:n.getDay(),minutes:n.getHours()*60+n.getMinutes()};
}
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
// R10 P1-4：限時段優惠（deadlineText 含 HH:MM–HH:MM，如萊爾富週六日 10:00–14:00）
function timeWindow(it){
 const m=String(it.deadlineText||"").match(/(\d{1,2}):(\d{2})\s*[–—~～-]\s*(\d{1,2}):(\d{2})/);
 if(!m)return null;
 const pad=n=>String(n).padStart(2,"0");
 return{start:+m[1]*60+ +m[2],end:+m[3]*60+ +m[4],
  startLabel:`${pad(+m[1])}:${m[2]}`,label:`${pad(+m[1])}:${m[2]}–${pad(+m[3])}:${m[4]}`};
}
// R10 P2-5：已結束且期限只寫開賣時間（如「1/1 10:00開賣」、截止日同日）時補上截止時間
function endedDeadlineText(it){
 const text=String(it.deadlineText||"");
 if(!it.deadline||/23:59/.test(text))return text;
 const dl=new Date(it.deadline+"T00:00:00");
 const m=text.match(/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}:\d{2})\s*(?:開賣|起|開始)/);
 if(m&&+m[1]===dl.getMonth()+1&&+m[2]===dl.getDate())
  return text.replace(m[0],`${m[1]}/${m[2]} ${m[3]}–23:59`);
 return text;
}
function badge(it){const st=statusOf(it),n=st.n;
 if(st.key==="upcoming")
  return `<span class="badge status-upcoming">🕐 尚未開始・${fmtMD(st.start)} 開始</span> <span class="badge muted">活動期限 ${it.deadlineText}</span>`;
 if(st.key==="ended")
  return `<span class="badge status-ended">⛔ 已結束</span> <span class="badge exp">期限 ${endedDeadlineText(it)}</span>`;
 const tw=timeWindow(it);
 // R10 P1-2：今日不適用時不再掛綠色「目前可用」，改中性灰底「檔期進行中」，避免紅綠矛盾
 if(it.usableWeekdays&&!it.usableWeekdays.includes(taipeiNow().day)){
  const days=it.usableWeekdays.map(d=>WD[d]).join("、");
  return `<span class="badge not-today">🚫 今日不適用・只有${days}能用</span><span class="badge muted">檔期進行中</span> <span class="badge muted">活動期限 ${it.deadlineText}${n!==null&&n>=0?`・剩 ${n} 天`:""}</span>`;
 }
 // R10 P1-4：「今日可用／目前可用」合併為單一狀態徽章；限時段依系統時間提示開賣／結束
 // R12：未開賣顯示完整時段含結束時間，如「今日10:00–14:00（尚未開賣）」
 let statusBadge;
 if(tw){
  const mins=taipeiNow().minutes;
  statusBadge=mins<tw.start?`<span class="badge soon">⏰ 尚未開始・今日 ${tw.label}</span>`
   :mins>=tw.end?`<span class="badge exp">今日時段已結束・${tw.label}</span>`
   :`<span class="badge status-active">✅ 進行中・今日 ${tw.label}</span>`;
 }else if(it.cat==="PTT熱門"){
  statusBadge=`<span class="badge soon">近期回報可用，需結帳確認</span>`;
 }else if(it.usableWeekdays){
  const days=it.usableWeekdays.map(d=>WD[d]).join("、");
  statusBadge=`<span class="badge status-active">✅ 目前可用・今日可用（${days}限定）</span>`;
 }else statusBadge=`<span class="badge status-active">✅ 目前可用</span>`;
 // 期限徽章去掉已在狀態徽章講過的時段，避免同一時段重複出現
 const dlText=tw?String(it.deadlineText).replace(/\s*\d{1,2}:\d{2}\s*[–—~～-]\s*\d{1,2}:\d{2}/,""):it.deadlineText;
 let main;
 // PTT 沒給期限的卡：發文日/推數照顯示，另外明講期限未提供，不要讓人以為那是截止日
 if(n===null&&it.cat==="PTT熱門")main=`<span class="badge">🔥 ${dlText}</span> <span class="badge no-deadline">官方期限未公開・PTT使用者回報，非官方確認・以原文及結帳為準</span>`;
 else if(n===null)main=`<span class="badge">⏰ ${dlText}</span>`;
 else if(n===0){const now=new Date();
  // R6：當日截止、18:00 後改標今晚倒數，提醒今晚就要用掉
  if(now.getHours()>=18){const mins=Math.max(0,Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate(),23,59)-now)/6e4));
   main=`<span class="badge today">🔥 今晚23:59截止（剩約${Math.max(1,Math.ceil(mins/60))}小時）</span>`;}
  else main=`<span class="badge today">🔥 活動今日結束</span>`;}
 else if(n===1)main=`<span class="badge soon">⏰ 明天結束・剩 1 天・${dlText}</span>`;
 else if(n<=3)main=`<span class="badge soon">⏰ 剩 ${n} 天・${dlText}</span>`;
 else main=`<span class="badge">⏰ 剩 ${n} 天・${dlText}</span>`;
 return `${statusBadge} ${main}`}
function isAffiliate(it){const s=it.source||"";return !!it.affiliate||s.startsWith("/go/")||/aff(clkr|tck|ckr)/.test(s)}
function srcLabel(it){const s=it.source||"";
 if(it.sourceLabel)return it.sourceLabel;
 if(it.cat==="PTT熱門")return "PTT原文（使用者回報，非官方確認）↗";
 if(/supertaste\.tvbs|ettoday|udn\.com|chinatimes|ltn\.com|rti\.org\.tw|nownews|womenshealthmag\.com/.test(s))return "媒體報導 ↗";
 if(/facebook\.com|instagram\.com/.test(s))return "社群來源 ↗";
 if(isAffiliate(it))return "活動頁 ↗";
 return "官方來源 ↗"}
function cleanTitle(it){return it.cat==="PTT熱門"?it.title.replace(/^\s*[\[【][^\]】]+[\]】]\s*/,""):it.title}
function esc(s){return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function card(it){
 const title=cleanTitle(it);
 // PTT 標題在來源端被截斷時（長度達上限且結尾是未完的助詞／標點），顯示層補 … 與原文連結，不改資料內容
 const truncated=it.cat==="PTT熱門"&&it.title.length>=27&&/[的了是在與和及：，、]$/.test(title)&&!/(…|\.\.\.)$/.test(title);
 const r6=r6Badges(it);
 const id=dealId(it);
 return `<article class="card${pttSuspect(it)?" card-suspect":""}${dealSlug===id?" card-target":""}" id="deal-${id}" data-deal="${id}"><div class="brand">${esc(it.brand)}${it.pick?` <span class="badge pick">⭐ ${pickShort()}</span>`:""}</div>
   <div class="title">${esc(title)}${truncated?`… <a class="src" href="${esc(it.source)}" target="_blank" rel="noopener">看原文 ↗</a>`:""}</div>
   ${it.code?`<div class="row"><span class="code">${esc(it.code)}</span><button class="copy" data-code="${esc(it.code)}">複製代碼</button></div>`:""}
   <div class="row">${badge(it)}${r6?" "+r6:""}</div>
   <p class="small">條件：${esc(it.condition)}</p>
   ${it.link?`<div class="row"><a class="copy" style="text-decoration:none" href="${it.link}">看完整價目表 →</a></div>`:""}
   <div class="card-foot"><p class="verified"><span>最後查證日：${it.verified}</span><a class="src" href="${it.source}" target="_blank" rel="noopener">${srcLabel(it)}</a>${isAffiliate(it)?' <span class="badge muted">分潤連結</span>':""}${it.source2?` <a class="src" href="${esc(it.source2)}" target="_blank" rel="noopener">${esc(it.source2Label||"第二來源 ↗")}</a>`:""}</p><span class="card-actions"><a class="permalink" href="/?deal=${id}" aria-label="這則優惠的固定連結：${esc(title)}">固定連結</a><button type="button" class="share-btn" data-share="${id}" aria-label="分享：${esc(title)}">🔗 分享</button></span></div>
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
 const st=statusOf(it);
 const lines=[`💰 ${priceHook?priceHook+"｜":""}【${it.brand}】${cleanTitle(it)}`];
 if(st.key==="upcoming")lines.push(`🕐 尚未開始，${fmtMD(st.start)} 才開始，先不要白跑`);
 else if(st.key==="ended")lines.push("⛔ 這則優惠已結束");
 else if(it.usableWeekdays&&!it.usableWeekdays.includes(taipeiNow().day))
  lines.push(`🚫 今日不適用，只有${it.usableWeekdays.map(d=>WD[d]).join("、")}能用（檔期進行中）`);
 else{const tw=timeWindow(it),mins=taipeiNow().minutes;
  lines.push(tw?(mins<tw.start?`⏰ 尚未開始・今日 ${tw.label}`:mins>=tw.end?`今日時段已結束（${tw.label}）`:`✅ 進行中・今日 ${tw.label}`):(it.cat==="PTT熱門"?"近期回報可用，需結帳確認（PTT使用者回報，非官方確認）":"✅ 目前可用"));}
 if(pttSuspect(it))lines.push("⚠ 推文回報疑額滿，先確認還有沒有");
 if(pttEarly(it))lines.push("🌅 早場限定");
 if(point)lines.push(`條件：${point}`);
 if(it.code)lines.push(`代碼：${it.code}`);
 // 寄杯期限已分寫購買／兌換時不補「（至 …）」，deadline 是購買截止、不是兌換期限
 lines.push(`期限：${it.deadlineText||"見來源"}${it.deadline&&!/兌換期限/.test(it.deadlineText||"")&&!(it.deadlineText||"").includes(it.deadline.slice(0,4))?`（至 ${it.deadline.split("-").map(Number).join("/")}）`:""}`);
 lines.push(`這則優惠：${shareUrl(it)}`);
 lines.push(`${srcLabel(it).replace(/ ↗$/,"")}：${abs(it.link||it.source)}${isAffiliate(it)?"（分潤連結）":""}`);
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
// 網址狀態：?deal=<固定代號> 或 #deal-<固定代號> 直達單卡；
// ?cat=<分類>&q=<搜尋> 還原分類與搜尋。使用者改分類/搜尋時同步回網址
// （replaceState 不塞歷史紀錄），複製網址給朋友就是同一個結果。
function readUrlState(){
 const p=new URLSearchParams(location.search);
 const hashDeal=(location.hash||"").match(/^#deal-([a-z0-9-]+)$/i);
 dealSlug=p.get("deal")||(hashDeal?hashDeal[1]:null);
 dealMissing=false;
 const cats=["全部","今日精選",...(DATA?DATA.categories:[])];
 cat=cats.includes(p.get("cat"))?p.get("cat"):"全部";
 $("#q").value=p.get("q")||"";
 if(p.has("code"))$("#onlyCode").checked=p.get("code")==="1";
 if(p.has("expired"))$("#hideExpired").checked=p.get("expired")!=="show";
 scrollToDeal=!!dealSlug;
}
function syncUrl(){
 const p=new URLSearchParams();
 if(dealSlug&&!dealMissing)p.set("deal",dealSlug);
 else{
  if(cat!=="全部")p.set("cat",cat);
  const q=$("#q").value.trim();if(q)p.set("q",q);
  if($("#onlyCode").checked)p.set("code","1");
  if(!$("#hideExpired").checked)p.set("expired","show");
 }
 const qs=p.toString();
 history.replaceState(null,"",location.pathname+(qs?"?"+qs:""));
}
function markTabs(){document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x.dataset.cat===cat))}
function navTo(c){dealSlug=null;dealMissing=false;cat=c;$("#q").value="";markTabs();syncUrl();render();window.scrollTo({top:0,behavior:"smooth"})}
function dealBanner(it){
 const st=statusOf(it);
 const msg=st.key==="ended"?"⛔ 這則優惠已結束，下面是它的內容；回分類看看目前還能用的優惠。"
  :st.key==="upcoming"?`🕐 這則優惠尚未開始，${fmtMD(st.start)} 才開始，先不要白跑。`
  :"📌 這是這則優惠的固定連結，分享給朋友會直接看到這一張。";
 return `<div class="deal-banner${st.key==="ended"?" deal-banner-ended":""}" role="status"><p>${msg}</p><div class="deal-banner-btns"><button type="button" class="copy" data-nav-cat="${esc(it.cat)}">回「${esc(it.cat)}」分類</button><button type="button" class="copy copy-ghost" data-nav-cat="全部">看全部優惠</button></div></div>`;
}
function missingBanner(){
 return `<div class="deal-banner deal-banner-ended" role="alert"><p>⚠ 找不到這則優惠，可能已下架或連結失效。回分類看看目前還能用的優惠。</p><div class="deal-banner-btns">${cat!=="全部"?`<button type="button" class="copy" data-nav-cat="${esc(cat)}">回「${esc(cat)}」分類</button>`:""}<button type="button" class="copy copy-ghost" data-nav-cat="全部">看全部優惠</button></div></div>`;
}
function bindCards(){
 document.querySelectorAll("button.copy[data-code]").forEach(b=>b.onclick=async()=>{
  const ok=await copyText(b.dataset.code);
  b.textContent=ok?"已複製 ✓":"複製失敗，請長按代碼";
  setTimeout(()=>b.textContent="複製代碼",1500)});
 document.querySelectorAll("[data-nav-cat]").forEach(b=>b.onclick=()=>navTo(b.dataset.navCat));
 document.querySelectorAll(".share-btn").forEach(b=>b.onclick=async()=>{
  const it=findDeal(b.dataset.share);if(!it)return;
  if(typeof gtag==="function")gtag("event","share_click",{site:location.hostname,content_type:"deal",deal_id:dealId(it),cat:it.cat,status:statusOf(it).key});
  const ok=await copyText(shareText(it));
  if(ok){b.textContent="已複製 ✓ 貼給朋友吧";setTimeout(()=>b.textContent="🔗 分享",1800)}
  else{b.textContent="複製失敗";setTimeout(()=>b.textContent="🔗 分享",1800);
   window.prompt("複製失敗，請手動複製這則優惠的連結：",shareUrl(it));}});
}
// R10 P3-4：更新日期旁註明更新週期，深夜未到更新點不誤會資料停更
function updatedNote(){return `更新於 ${DATA.updatedAt.split("-").map(Number).join("/")}（每日更新，PTT熱門 08/11/15/19/23 時）`}
function render(){
 // 固定網址直達：只顯示該卡（含已結束的，讓收到連結的人看到狀態而不是空白）
 if(dealSlug){
  const it=findDeal(dealSlug);
  if(it){
   $("#updated").textContent=`共 ${activeCount()} 條優惠・${updatedNote()}`;
   $("#list").innerHTML=dealBanner(it)+`<h2>${ICONS[it.cat]||"🎁"} ${esc(it.cat)}</h2>`+card(it);
   $("#empty").hidden=true;
   bindCards();
   if(scrollToDeal){scrollToDeal=false;
    requestAnimationFrame(()=>{const el=document.getElementById("deal-"+dealId(it));
     if(el)el.scrollIntoView({block:"start",behavior:"smooth"})});}
   return;
  }
  dealMissing=true; // 失效連結：提示後照常顯示分類/搜尋結果，不給空白頁
 }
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
   html+=`<h2>⭐ ${pickLabel()}・${picks.length} 則</h2>`+(picks.some(isAffiliate)?`<p class="small">部分連結含分潤，價格不會因此變貴。</p>`:"");
   pickCount=picks.length;
   html+=picks.map(card).join("");
  }
  if(cat==="今日精選")items=[];
  else if(cat==="全部")items=items.filter(it=>!it.pick);
 }
 // 「全部」預設清單：還沒開始的收成最後的「即將開始」區塊，目前可用的在前。
 // 搜尋/只看代碼時不收，讓人直接找到；分類篩選下照常留在該分類（卡上標尚未開始）。
 let upcoming=[];
 if(cat==="全部"&&!q&&!only){
  upcoming=items.filter(it=>statusOf(it).key==="upcoming")
   .sort((a,b)=>(statusOf(a).start-statusOf(b).start)||(catOrder[a.cat]-catOrder[b.cat]));
  if(upcoming.length)items=items.filter(it=>statusOf(it).key!=="upcoming");
 }
 const shown=pickCount+items.length+upcoming.length;
 for(const it of items){
  if(it.cat!==last){last=it.cat;html+=`<h2>${ICONS[it.cat]||"🎁"} ${it.cat}</h2>`;
   if(it.cat==="PTT熱門"){const r=pttRoundLabel();
    html+=`<p class="small">${r?`最後更新：${r}・`:""}沒標期限的以原文為準，點「PTT原文」看最新推文。</p>`;}}
  html+=card(it)}
 if(upcoming.length){
  html+=`<h2>🕐 即將開始・${upcoming.length} 則</h2><p class="small">還沒開始，先看好日期，開始那天再來用，不要白跑。</p>`;
  html+=upcoming.map(card).join("");
 }
 const total=activeCount();
 $("#updated").textContent=`共 ${total} 條優惠${shown!==total?`・顯示 ${shown} 條${!hide&&shown>total?"（含已過期）":""}`:""}・${updatedNote()}`;
 $("#list").innerHTML=(dealMissing?missingBanner():"")+html;
 const emptyEl=$("#empty");emptyEl.hidden=html.length>0;
 if(!html.length){
  const elsewhere=q?DATA.items.filter(it=>(it.brand+it.title+it.code+it.cat).toLowerCase().includes(q)).length:0;
  emptyEl.innerHTML=(cat!=="全部"||q)
   ?`目前分類「${cat}」${q?`＋搜尋「${esc(q)}」`:""}沒有符合的優惠${elsewhere?`，但全部資料中有 ${elsewhere} 條符合搜尋`:""}。<br><button class="copy" id="clearFilter" style="margin-top:10px">清除分類／搜尋全部</button>`
   :"沒有符合的優惠，換個關鍵字試試。";
  const cf=$("#clearFilter");if(cf)cf.onclick=()=>{dealSlug=null;dealMissing=false;cat="全部";$("#q").value="";markTabs();syncUrl();render()};
 }
 bindCards();
}
// R6：頁面開著跨過 11:00／18:00 或整點時自動重繪，讓早場／今晚倒數標籤跟上時間
let lastHour=Math.floor(taipeiNow().minutes/60);
setInterval(()=>{const h=Math.floor(taipeiNow().minutes/60);
 if(DATA&&h!==lastHour){lastHour=h;render()}},30000);
fetch("data/deals.json",{cache:"no-cache"}).then(r=>r.json()).then(d=>{DATA=d;
 $("#updated").textContent=`共 ${activeCount()} 條優惠・更新於 ${d.updatedAt.split("-").map(Number).join("/")}（每日更新，PTT熱門 08/11/15/19/23 時）`;
 readUrlState(); // 先還原 ?deal=／?cat=&q=，分類膠囊才會亮在正確位置
 const cats=["全部","今日精選",...d.categories];
 $("#tabs").innerHTML=`<a class="tab tab-link" href="/coffee-deals">☕ 咖啡比較 →</a>`+cats.map(c=>`<button class="tab${c===cat?" on":""}" data-cat="${c}">${c==="全部"?"全部":c==="今日精選"?"⭐ "+pickShort():(ICONS[c]||"🎁")+" "+c}</button>`).join("");
 document.querySelectorAll("button.tab").forEach(b=>b.onclick=()=>{dealSlug=null;dealMissing=false;cat=b.dataset.cat;markTabs();syncUrl();render()});
 ["q","onlyCode","hideExpired"].forEach(id=>$("#"+id).addEventListener("input",()=>{dealSlug=null;dealMissing=false;syncUrl();render()}));
 window.addEventListener("popstate",()=>{readUrlState();markTabs();render()});
 render();
}).catch(()=>{$("#list").innerHTML="<p>資料載入失敗，請重新整理。</p>"});
