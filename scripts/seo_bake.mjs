// 把 Worker 即時產生的 SEO 摘要烘回靜態 HTML 與 sitemap.xml，作為
// Worker 未介入時的備援內容。平常首頁／主題頁由 worker.js 依
// data/deals.json 即時注入，不需要手動跑；改版面或資料大改後可執行：
//   node scripts/seo_bake.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILES = {
  "/": "index.html",
  "/coffee-deals": "coffee-deals.html",
  "/delivery-deals": "delivery-deals.html",
  "/travel-deals": "travel-deals.html",
  "/sitemap.xml": "sitemap.xml",
};
const env = {
  ASSETS: {
    async fetch(input) {
      const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
      const rel = FILES[url.pathname] || url.pathname.replace(/^\//, "");
      // SEO_DEALS_JSON 可指定正式站現行 deals.json 快照來烘焙，
      // 避免把本機尚未推送的資料烘進初始 HTML。
      const path = url.pathname === "/data/deals.json" && process.env.SEO_DEALS_JSON
        ? process.env.SEO_DEALS_JSON : join(ROOT, rel);
      if (!existsSync(path)) return new Response("not found", { status: 404 });
      const type = rel.endsWith(".json") ? "application/json"
        : rel.endsWith(".xml") ? "application/xml" : "text/html; charset=utf-8";
      return new Response(readFileSync(path), { status: 200, headers: { "Content-Type": type } });
    },
  },
};

const worker = (await import(join(ROOT, "worker.js"))).default;
for (const [route, file] of Object.entries(FILES)) {
  const res = await worker.fetch(new Request("https://deals.kdggcoupon.com" + route), env);
  const body = await res.text();
  if (res.status !== 200) throw new Error(route + " -> HTTP " + res.status);
  if (route !== "/sitemap.xml" && !body.includes("最後查證日："))
    throw new Error(route + " 摘要缺少查證日，拒絕烘焙");
  writeFileSync(join(ROOT, file), body);
  console.log("baked", route, "->", file, body.length, "chars");
}
console.log("done");
