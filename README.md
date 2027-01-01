# 優惠總整理
六分類：超商、餐飲、外送、交通、購物、旅遊。只列官方公開優惠，標期限/條件/查證日，代碼一鍵複製，搜尋+分類+只看有代碼+隱藏過期，手機優先，無廣告。同品牌上下相鄰排列。
資料：data/deals.json（手工半自動維護，建議每週核對超商餐飲、每月核對外送旅遊購物）。
今日精選：放在 PTT熱門前方。在 deals.json 想精選的條目加 "pick": true（可加 "pickOrder": 數字控制精選內順序，數字小在前），前端自動組成「⭐ 今日精選 M/D・N 則」區塊，分類膠囊列最前也有「今日精選」。精選條目在原分類照常出現。每天更新精選只要改 pick 標記，不用改 HTML/JS；挑選原則：期限最接近到期或折扣最有感，約 5 則、跨分類。
不放：KOL專屬碼、帳號專屬流傳碼、Uber個人推薦碼（條款禁止公開）。
推薦碼預留：蝦皮/KKday/Trip.com/Klook聯盟申請通過後加連結。
部署：Cloudflare Workers（wrangler.toml，name=deals，assets 靜態部署），連 GitHub repo KDGGCoupon/deals-page 自動部署。試水溫階段先用 workers.dev 網址，未綁正式網域。
本機預覽：cd ~/workspace/deals-page && python3 -m http.server 8000

## 固定網址與狀態標籤（2027-01-02）
- 每則優惠固定網址：`https://deals.kdggcoupon.com/?deal=<代號>`（也支援 `#deal-<代號>`），開啟只顯示該卡並捲到卡片；已結束仍顯示內容與「回分類」按鈕，找不到（已下架）顯示失效提示並回分類/全部。代號由分類+品牌+標題+代碼+來源雜湊產生，不靠排序；**改標題或來源會換代號、舊連結失效**，改字前先想清楚。資料若加 `"id"` 或 `"slug"` 欄位會優先用它當代號（建議新上架的長期優惠加固定 id）。
- 分類/搜尋網址還原：`?cat=餐飲&q=拿鐵`（另支援 `code=1` 只看有代碼、`expired=show` 顯示已過期）；使用者改分類/搜尋時網址自動同步，複製網址就是同一個結果。
- 分享鈕複製文案含名稱/狀態/條件/代碼/期限，連結帶 `utm_source=share&utm_medium=community&utm_campaign=2027jan_deals_<代號>`；GA 事件 `share_click`（參數 site/content_type/deal_id/cat/status，不含個資）。
- 狀態標籤依日期判斷：尚未開始（只寫開始日、不寫剩幾天）/目前可用/已結束。開始日優先讀資料 `"startDate": "2027-01-04"`（或 start/beginDate）；沒有時從 deadlineText 的「M/D–M/D」「M/D 起/開賣/活動日」推定，PTT（發文日）與價目表不推定。**新優惠若開始日在未來，請加 startDate 或把期限文字寫成「M/D–M/D」**，才不會被誤標目前可用。

## SEO 初始 HTML 與主題頁（2027-01-02）
- 首頁與主題頁由 `worker.js` 在伺服器回應時依 `data/deals.json` 即時把未過期優惠摘要（名稱／價格或未提供／期限／查證日）寫進 `<!--SEO-SUMMARY:START-->…<!--SEO-SUMMARY:END-->`，不等 JS；PTT 熱門等資料更新自動反映。首頁 JS 渲染整段取代 `#list`，不會與摘要重複。靜態檔裡烘好的摘要是 Worker 未介入時的備援，改版面後可用 `SEO_DEALS_JSON=<正式站deals.json快照> node scripts/seo_bake.mjs` 重新烘焙（避免烘進本機未推送資料）。
- 常青主題頁：`/coffee-deals`（超商咖啡）、`/delivery-deals`（外送優惠碼）、`/travel-deals`（旅遊優惠碼），各自獨立 title/h1/說明/自我 canonical，首頁與主題頁互相內連；`.html` 舊路徑 301 到無副檔名。
- `?deal=` 等一般參數 canonical 合併首頁（分享仍可用）；主題頁自我 canonical，不指向首頁。
- `sitemap.xml` 由 Worker 動態產生：lastmod＝各頁主要內容實質更新日（首頁＝deals.json 更新日、主題頁＝該主題最新查證日、價目表＝各自資料更新日），不輸出 priority/changefreq；靜態 sitemap.xml 為備援。
