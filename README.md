# 優惠總整理
六分類：超商、餐飲、外送、交通、購物、旅遊。只列官方公開優惠，標期限/條件/查證日，代碼一鍵複製，搜尋+分類+只看有代碼+隱藏過期，手機優先，無廣告。同品牌上下相鄰排列。
資料：data/deals.json（手工半自動維護，建議每週核對超商餐飲、每月核對外送旅遊購物）。
今日精選：放在 PTT熱門前方。在 deals.json 想精選的條目加 "pick": true（可加 "pickOrder": 數字控制精選內順序，數字小在前），前端自動組成「⭐ 今日精選 M/D・N 則」區塊，分類膠囊列最前也有「今日精選」。精選條目在原分類照常出現。每天更新精選只要改 pick 標記，不用改 HTML/JS；挑選原則：期限最接近到期或折扣最有感，約 5 則、跨分類。
不放：KOL專屬碼、帳號專屬流傳碼、Uber個人推薦碼（條款禁止公開）。
推薦碼預留：蝦皮/KKday/Trip.com/Klook聯盟申請通過後加連結。
部署：Cloudflare Workers（wrangler.toml，name=deals，assets 靜態部署），連 GitHub repo KDGGCoupon/deals-page 自動部署。試水溫階段先用 workers.dev 網址，未綁正式網域。
本機預覽：cd ~/workspace/deals-page && python3 -m http.server 8000
