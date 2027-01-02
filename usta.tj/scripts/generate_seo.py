#!/usr/bin/env python3
"""Generate public SEO pages and sitemap for USTA during GitHub Pages deployment."""
import html
import json
import os
import re
import urllib.parse
import urllib.request
from pathlib import Path

SITE = Path("_site")
BASE = "https://usta.tj"
SUPABASE_URL = os.environ.get("USTA_SUPABASE_URL", "").rstrip("/")
ANON_KEY = os.environ.get("USTA_SUPABASE_ANON_KEY", "")
GOOGLE_TOKEN = os.environ.get("USTA_GOOGLE_SITE_VERIFICATION", "").strip()
YANDEX_ID = os.environ.get("USTA_YANDEX_METRIKA_ID", "").strip()

def replace_meta(document, selector, value):
    escaped = html.escape(str(value or ""), quote=True)
    pattern = re.compile(r'(<meta\\s+' + selector + r'="[^"]+"\\s+content=")[^"]*(")', re.I)
    return pattern.sub(lambda match: match.group(1) + escaped + match.group(2), document, count=1)

def set_meta(document, selector, value):
    escaped = html.escape(str(value or ""), quote=True)
    pattern = re.compile(r'(<meta\\s+' + selector + r'="[^"]+"\\s+content=")[^"]*(")', re.I)
    if pattern.search(document):
        return pattern.sub(lambda match: match.group(1) + escaped + match.group(2), document, count=1)
    return document.replace("</head>", f'<meta {selector}="description" content="{escaped}">\\n</head>')

def get_listings():
    if not SUPABASE_URL or not ANON_KEY:
        return []
    query = urllib.parse.urlencode({
        "select": "public_id,title,description,price,village,photo_url,photo_urls,updated_at,created_at,status,is_paused",
        "public_id": "not.is.null",
        "status": "eq.active",
        "is_paused": "eq.false",
        "order": "updated_at.desc",
        "limit": "50000"
    })
    request = urllib.request.Request(
        SUPABASE_URL + "/rest/v1/listings?" + query,
        headers={"apikey": ANON_KEY, "Authorization": "Bearer " + ANON_KEY, "Accept": "application/json"}
    )
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            data = json.loads(response.read().decode("utf-8"))
        return [row for row in data if row.get("public_id") and row.get("status", "active") == "active" and not row.get("is_paused", False)]
    except Exception as error:
        print("::warning::Could not fetch public USTA listings for sitemap: " + str(error))
        return []

def meta_page(template, row):
    title = str(row.get("title") or "Объявление") + " — USTA"
    description = " · ".join(str(value) for value in [
        row.get("description"), row.get("village"),
        (str(row.get("price")) + " TJS") if row.get("price") else ""
    ] if value)[:300] or "Объявление на маркетплейсе USTA в Таджикистане."
    photos = row.get("photo_urls") if isinstance(row.get("photo_urls"), list) else []
    image = (photos[0] if photos else None) or row.get("photo_url") or BASE + "/og-cover.jpg"
    url = BASE + "/listing/" + urllib.parse.quote(str(row["public_id"]), safe="") + "/"
    document = template
    document = re.sub(r"<title>.*?</title>", "<title>" + html.escape(title) + "</title>", document, count=1, flags=re.I|re.S)
    document = set_meta(document, 'name', description)
    document = set_meta(document, 'property', description)
    document = document.replace('property="og:type" content="website"', 'property="og:type" content="product"')
    document = document.replace('property="og:title" content="USTA — маркетплейс Таджикистана"', 'property="og:title" content="' + html.escape(title, quote=True) + '"')
    document = document.replace('property="og:description" content="Стройматериалы, товары, аренда и услуги мастеров в Таджикистане."', 'property="og:description" content="' + html.escape(description, quote=True) + '"')
    document = document.replace('property="og:url" content="https://usta.tj/"', 'property="og:url" content="' + url + '"')
    document = document.replace('property="og:image" content="https://usta.tj/og-cover.jpg"', 'property="og:image" content="' + html.escape(image, quote=True) + '"')
    document = document.replace('name="twitter:title" content="USTA — маркетплейс Таджикистана"', 'name="twitter:title" content="' + html.escape(title, quote=True) + '"')
    document = document.replace('name="twitter:description" content="Стройматериалы, товары, аренда и услуги мастеров в Таджикистане."', 'name="twitter:description" content="' + html.escape(description, quote=True) + '"')
    document = document.replace('name="twitter:image" content="https://usta.tj/og-cover.jpg"', 'name="twitter:image" content="' + html.escape(image, quote=True) + '"')
    document = document.replace('rel="canonical" href="https://usta.tj/"', 'rel="canonical" href="' + url + '"')
    return document

def main():
    template_path = SITE / "index.html"
    if not template_path.exists():
        raise SystemExit("GitHub Pages index.html missing")
    template = template_path.read_text(encoding="utf-8")
    if GOOGLE_TOKEN:
        template = template.replace('__USTA_GOOGLE_SITE_VERIFICATION__', html.escape(GOOGLE_TOKEN, quote=True))
    else:
        template = re.sub(r'\\s*<meta name="google-site-verification" content="__USTA_GOOGLE_SITE_VERIFICATION__">', '', template)
    (SITE / "index.html").write_text(template, encoding="utf-8")
    (SITE / "seo-config.js").write_text(
        "window.USTA_SEO_CONFIG = " + json.dumps({"yandexMetrikaId": YANDEX_ID}, ensure_ascii=False) + ";\\n",
        encoding="utf-8"
    )
    urls = [BASE + "/"]
    privacy = SITE / "privacy-policy.html"
    if privacy.exists():
        urls.append(BASE + "/privacy-policy.html")
    listings = get_listings()
    for row in listings:
        public_id = str(row["public_id"])
        path = SITE / "listing" / public_id / "index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(meta_page(template, row), encoding="utf-8")
        urls.append(BASE + "/listing/" + urllib.parse.quote(public_id, safe="") + "/")
    entries = []
    for url in urls:
        entries.append("  <url><loc>" + html.escape(url) + "</loc><changefreq>daily</changefreq><priority>" + ("1.0" if url == BASE + "/" else "0.7") + "</priority></url>")
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\\n' + "\\n".join(entries) + "\\n</urlset>\\n"
    (SITE / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    print(f"Generated sitemap with {len(urls)} URLs ({len(listings)} public listings).")

if __name__ == "__main__":
    main()
