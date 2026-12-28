#!/usr/bin/env python3
import json, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path

API="https://olo-api.kfcclub.com.tw"
H={"Content-Type":"application/json","Origin":"https://www.kfcclub.com.tw","Referer":"https://www.kfcclub.com.tw/","User-Agent":"Mozilla/5.0 (compatible; menu-collector/1.0)"}
TODAY=datetime.now(timezone(timedelta(hours=8))).strftime("%Y/%m/%d")

def post(path,payload,retries=3):
    for a in range(retries):
        req=urllib.request.Request(API+path,data=json.dumps(payload).encode(),headers=H)
        try:
            with urllib.request.urlopen(req,timeout=25) as r:
                return json.loads(r.read().decode('utf-8','replace'))
        except Exception:
            if a<retries-1: time.sleep(1+a)
    return None

def checkout(fd):
    price=int(fd.get("Upa_Group") or 0)
    extra=0
    for g in fd.get("Details") or []:
        prices=[m.get("MListPrice") or 0 for m in g.get("MList") or []]
        if prices and g.get("MinCount"):
            extra+=min(prices)*g["MinCount"]
    return price+extra, extra

combos=[]
for mp,mpn in [("1","早餐"),("2","正餐")]:
 for ot,otn in [("2","自取"),("1","外送")]:
  base={"mealperiod":mp,"ordertype":ot,"channel":"2","orderdate":TODAY}
  menus=(post("/menu/v1/GetQueryMenu",{**base,"menuid":""}) or {}).get("Data",{}).get("Menu") or []
  # union: all-at-once + per-menu
  cat_items={}  # menuid -> {fcode:item}
  cat_title={}
  def add_foods(foods):
      for f in foods or []:
          mid=f.get("MenuID"); cat_title[mid]=(f.get("Title") or "").strip()
          d=cat_items.setdefault(mid,{})
          for it in f.get("Details") or []:
              d[it["Fcode"]]=it
  d=post("/menu/v1/GetQueryFood",{**base,"menuid":"","shopcode":""})
  add_foods((d or {}).get("Data",{}).get("Foods"))
  for m in menus:
      cat_title[m["MenuID"]]=m["Title"].strip()
      d=post("/menu/v1/GetQueryFood",{**base,"menuid":str(m["MenuID"]),"shopcode":""})
      add_foods((d or {}).get("Data",{}).get("Foods"))
  # expand variants via detail for each unique fcode
  uniq={}
  for mid,items in cat_items.items():
      for fc,it in items.items(): uniq.setdefault(fc,it)
  def detail(fc):
      d=post("/menu/v1/GetQueryFoodDetail",{**base,"fcode":fc,"menuid":""})
      return fc, ((d or {}).get("Data") or {}).get("FoodDetail") or []
  with ThreadPoolExecutor(8) as ex:
      details=dict(ex.map(detail, list(uniq.keys())))
  categories=[]
  seen_global=set()
  for m in sorted(menus,key=lambda x:(x.get("Sort",99),x["MenuID"])):
      mid=m["MenuID"]; items=cat_items.get(mid,{})
      out=[]
      for fc,it in sorted(items.items(),key=lambda kv: kv[1].get("Sort",99)):
          variants=details.get(fc) or []
          if not variants:
              out.append({"fcode":fc,"name":it["Name"],"price":it.get("Upa_Group"),"checkoutPrice":it.get("Upa_Group"),"mandatoryExtra":0,"soldOut":it.get("SoldOut",False),"variantOf":None,"detailMissing":True})
              seen_global.add(fc); continue
          for fd in variants:
              cp,extra=checkout(fd)
              # 列表價才是官網顯示/結帳價；套餐明細 Upa_Group 不含中杯飲料38，
              # 飲料組不在 Details 裡（實測34個套餐列表價=明細價+38，其餘103個相等）
              if fd.get("Fcode")==fc:
                  cp=it.get("Upa_Group")
              elif any(k in (fd.get("Name") or "") for k in ("A經典餐","B雞汁飯餐","C雙享餐","XL全明星餐")):
                  cp+=38; extra+=38
              out.append({"fcode":fd.get("Fcode"),"name":fd.get("Name"),"price":fd.get("Upa_Group"),"listPrice":it.get("Upa_Group") if fd.get("Fcode")==fc else None,"originalPrice":fd.get("Original_Price"),"checkoutPrice":cp,"mandatoryExtra":extra,"soldOut":fd.get("SoldOut",False),"limitShop":fd.get("isLimitShopNoSale",False),"variantOf":fc if fd.get("Fcode")!=fc else None,"startDate":(it.get("StartDate") or "")[:10],"endDate":(it.get("EndDate") or "")[:10]})
              seen_global.add(fd.get("Fcode"))
      # dedupe within category by fcode keep first
      ded=[]; s=set()
      for o in out:
          if o["fcode"] in s: continue
          s.add(o["fcode"]); ded.append(o)
      categories.append({"menuId":mid,"title":m["Title"].strip(),"sort":m.get("Sort"),"items":ded})
  # categories found only via all-at-once (not in menu list)
  menu_ids={m["MenuID"] for m in menus}
  for mid,items in cat_items.items():
      if mid in menu_ids or not items: continue
      out=[]
      for fc,it in items.items():
          for fd in details.get(fc) or []:
              cp,extra=checkout(fd)
              if fd.get("Fcode")==fc:
                  cp=it.get("Upa_Group")
              elif any(k in (fd.get("Name") or "") for k in ("A經典餐","B雞汁飯餐","C雙享餐","XL全明星餐")):
                  cp+=38; extra+=38
              out.append({"fcode":fd.get("Fcode"),"name":fd.get("Name"),"price":fd.get("Upa_Group"),"listPrice":it.get("Upa_Group") if fd.get("Fcode")==fc else None,"originalPrice":fd.get("Original_Price"),"checkoutPrice":cp,"mandatoryExtra":extra,"soldOut":fd.get("SoldOut",False),"limitShop":fd.get("isLimitShopNoSale",False),"variantOf":fc if fd.get("Fcode")!=fc else None})
              seen_global.add(fd.get("Fcode"))
      ded=[]; s=set()
      for o in out:
          if o["fcode"] in s: continue
          s.add(o["fcode"]); ded.append(o)
      categories.append({"menuId":mid,"title":cat_title.get(mid,str(mid)),"sort":999,"items":ded})
  total_rows=sum(len(c["items"]) for c in categories)
  combos.append({"mealPeriod":mpn,"orderType":otn,"mealperiod":mp,"ordertype":ot,"categories":categories,"categoryCount":len([c for c in categories if c["items"]]),"listedCategoryCount":len(categories),"itemRows":total_rows,"uniqueItems":len(seen_global)})
  print(mpn,otn,"分類(有品項)",combos[-1]["categoryCount"],"/",len(categories),"列",total_rows,"不重複",len(seen_global),flush=True)
  for c in categories: print(" ",c["menuId"],c["title"],len(c["items"]))

payload={"brand":"肯德基 KFC","updatedAt":datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d"),"fetchedAt":datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),"source":"https://olo-api.kfcclub.com.tw/menu/v1/GetQueryMenu + GetQueryFood + GetQueryFoodDetail（免登入，shopcode 空字串）","note":"價格為官網點餐系統未選門市的預設價；外送價多數比自取高；部分分類為期間限定/預訂快取/限定門市，實際以官網選門市後為準。checkoutPrice 以官網列表價為準；套餐變體=明細Upa_Group+必選加價+中杯飲料38（飲料組不在明細Details，實測列表價差額驗證）。","combos":combos}
out=Path.home()/"workspace/deals-page/data/menu-kfc.json"
out.write_text(json.dumps(payload,ensure_ascii=False,indent=1),encoding="utf-8")
print("written",out)
