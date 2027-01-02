#!/usr/bin/env python3
"""Generate crawlable listing pages, sitemap and analytics config for GitHub Pages."""
import html, os, re, urllib.parse, urllib.request
from pathlib import Path
SITE=Path("_site"); BASE="https://usta.tj"
SUPABASE_URL=os.environ.get("USTA_SUPABASE_URL","").rstrip("/")
ANON_KEY=os.environ.get("USTA_SUPABASE_ANON_KEY","")
GOOGLE_TOKEN=os.environ.get("USTA_GOOGLE_SITE_VERIFICATION","").strip()
YANDEX_ID=os.environ.get("USTA_YANDEX_METRIKA_ID","").strip()
def esc(v): return html.escape(str(v or ""),quote=True)
def set_meta(doc,attr,key,value):
    pat=re.compile(r'(<meta '+attr+r'="'+re.escape(key)+r'" content=")[^"]*(")',re.I)
    out=pat.sub(lambda m:m.group(1)+esc(value)+m.group(2),doc,count=1)
    return out if out!=doc else doc.replace("</head>",f'<meta {attr}="{key}" content="{esc(value)}">\n</head>')
def fetch_listings():
    if not SUPABASE_URL or not ANON_KEY: raise RuntimeError("Supabase deploy secrets missing; cannot build listing sitemap")
    q=urllib.parse.urlencode({"select":"public_id,title,description,price,village,photo_url,photo_urls,updated_at,created_at,status,is_paused","public_id":"not.is.null","status":"eq.active","is_paused":"eq.false","order":"updated_at.desc","limit":"50000"})
    req=urllib.request.Request(SUPABASE_URL+"/rest/v1/listings?"+q,headers={"apikey":ANON_KEY,"Authorization":"Bearer "+ANON_KEY,"Accept":"application/json"})
    with urllib.request.urlopen(req,timeout=30) as res: rows=__import__("json").loads(res.read().decode())
    return [r for r in rows if r.get("public_id") and r.get("status","active")=="active" and not r.get("is_paused",False)]
def main():
    index=SITE/"index.html"
    if not index.exists(): raise SystemExit("GitHub Pages index.html missing")
    template=index.read_text(encoding="utf-8")
    if GOOGLE_TOKEN: template=template.replace("__USTA_GOOGLE_SITE_VERIFICATION__",esc(GOOGLE_TOKEN))
    else: template=template.replace('<meta name="google-site-verification" content="__USTA_GOOGLE_SITE_VERIFICATION__">',"")
    analytics=""
    if YANDEX_ID.isdigit():
        analytics=('<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r)return}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js?id='+YANDEX_ID+'","ym");ym('+YANDEX_ID+',"init",{webvisor:true,clickmap:true,trackLinks:true,accurateTrackBounce:true});</script>')
    else: print("::warning::Set USTA_YANDEX_METRIKA_ID secret to activate Yandex Metrica.")
    template=template.replace("<!-- USTA_YANDEX_METRIKA -->","")
    index.write_text(template,encoding="utf-8")
    (SITE/"seo-config.js").write_text("window.USTA_SEO_CONFIG = "+__import__("json").dumps({"yandexMetrikaId":YANDEX_ID})+";\\n",encoding="utf-8")
    urls=[BASE+"/"]
    privacy=SITE/"privacy-policy.html"
    if privacy.exists(): urls.append(BASE+"/privacy-policy.html")
    for row in fetch_listings():
        pid=str(row["public_id"]); title=(row.get("title") or "Объявление")+" — USTA"
        desc=" · ".join(str(v) for v in [row.get("description"),row.get("village"),(str(row.get("price"))+" TJS") if row.get("price") else ""] if v)[:300] or "Объявление на маркетплейсе USTA в Таджикистане."
        photos=row.get("photo_urls") if isinstance(row.get("photo_urls"),list) else []
        image=photos[0] if photos else row.get("photo_url") or BASE+"/og-cover.jpg"
        if not str(image).startswith(("https://","http://")): image=BASE+"/og-cover.jpg"
        url=BASE+"/listing/"+urllib.parse.quote(pid,safe="")+"/"; page=template
        page=re.sub(r'<title>.*?</title>','<title>'+esc(title)+'</title>',page,count=1,flags=re.I|re.S)
        page=set_meta(page,"name","description",desc)
        for key,val in [("og:type","product"),("og:title",title),("og:description",desc),("og:url",url),("og:image",image)]:
            page=set_meta(page,"property",key,val)
        for key,val in [("twitter:title",title),("twitter:description",desc),("twitter:image",image)]:
            page=set_meta(page,"name",key,val)
        page=re.sub(r'(<link rel="canonical" href=")[^"]*(")',lambda m:m.group(1)+esc(url)+m.group(2),page,count=1,flags=re.I)
        target=SITE/"listing"/pid/"index.html"; target.parent.mkdir(parents=True,exist_ok=True); target.write_text(page,encoding="utf-8")
        urls.append(url)
    entries=['  <url><loc>'+esc(u)+'</loc></url>' for u in urls]
    xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"\n".join(entries)+"\n</urlset>\n"
    (SITE/"sitemap.xml").write_text(xml,encoding="utf-8")
    print("Generated SEO pages:",len(urls)-1,"public listings; sitemap URLs:",len(urls))
if __name__=="__main__": main()
