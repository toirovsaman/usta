import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('_site');
const site = 'https://usta.tj';
const supabaseUrl = process.env.USTA_SUPABASE_URL;
const anonKey = process.env.USTA_SUPABASE_ANON_KEY;
const esc = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = value => {
  try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; }
};

let template = await readFile(path.join(root, 'index.html'), 'utf8');
template = template.replace('__USTA_GOOGLE_SITE_VERIFICATION__', esc(googleVerification)).replace('<!-- USTA_YANDEX_METRIKA -->', metrikaSnippet);
await writeFile(path.join(root, 'index.html'), template);
const fallbackImage = site + '/og-cover.jpg';
const googleVerification = process.env.USTA_GOOGLE_SITE_VERIFICATION || '__USTA_GOOGLE_SITE_VERIFICATION__';
const metrikaId = process.env.USTA_YANDEX_METRIKA_ID || '';
const metrikaSnippet = /^\\d+$/.test(metrikaId)
  ? '<script type="text/javascript">(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r)return}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js?id='+metrikaId+'","ym");ym('+metrikaId+',"init",{ssr:true,webvisor:true,clickmap:true,trackLinks:true,accurateTrackBounce:true});</script>'
  : '<!-- Set USTA_YANDEX_METRIKA_ID repository secret to enable Yandex Metrica -->';
let listings = [];

if (supabaseUrl && anonKey) {
  const endpoint = new URL('/rest/v1/listings', supabaseUrl);
  endpoint.searchParams.set('select','public_id,title,description,photo_url,photo_urls,price,village,status,is_paused,created_at');
  endpoint.searchParams.set('status','eq.active');
  endpoint.searchParams.set('is_paused','eq.false');
  endpoint.searchParams.set('order','created_at.desc');
  endpoint.searchParams.set('limit','5000');
  const response = await fetch(endpoint, { headers: { apikey: anonKey, Authorization: 'Bearer ' + anonKey } });
  if (!response.ok) throw new Error('Supabase listing export failed: HTTP ' + response.status);
  listings = await response.json();
}

const urls = [site + '/'];
for (const item of listings) {
  if (!item.public_id) continue;
  const id = String(item.public_id);
  const title = (item.title || 'Объявление') + ' — USTA';
  const description = [item.description, item.village, item.price ? item.price + ' TJS' : ''].filter(Boolean).join(' · ').slice(0,300) || 'Объявление на маркетплейсе USTA.';
  const images = Array.isArray(item.photo_urls) ? item.photo_urls : [];
  const image = safeUrl(images[0] || item.photo_url) || fallbackImage;
  const url = site + '/listing/' + encodeURIComponent(id) + '/';
  const page = template
    .replace(/<title>[^<]*<\/title>/i, '<title>' + esc(title) + '</title>')
    .replace(/<meta name="description"[^>]*>/i, '<meta name="description" content="' + esc(description) + '">')
    .replace(/<link rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + esc(url) + '">')
    .replace(/<meta property="og:type"[^>]*>/i, '<meta property="og:type" content="product">')
    .replace(/<meta property="og:title"[^>]*>/i, '<meta property="og:title" content="' + esc(title) + '">')
    .replace(/<meta property="og:description"[^>]*>/i, '<meta property="og:description" content="' + esc(description) + '">')
    .replace(/<meta property="og:url"[^>]*>/i, '<meta property="og:url" content="' + esc(url) + '">')
    .replace(/<meta property="og:image"[^>]*>/i, '<meta property="og:image" content="' + esc(image) + '">')
    .replace(/<meta name="twitter:title"[^>]*>/i, '<meta name="twitter:title" content="' + esc(title) + '">')
    .replace(/<meta name="twitter:description"[^>]*>/i, '<meta name="twitter:description" content="' + esc(description) + '">')
    .replace(/<meta name="twitter:image"[^>]*>/i, '<meta name="twitter:image" content="' + esc(image) + '">');
  const folder = path.join(root, 'listing', id);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, 'index.html'), page);
  urls.push(url);
}

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(url => '  <url><loc>' + esc(url) + '</loc></url>').join('\n') +
  '\n</urlset>\n';
await writeFile(path.join(root, 'sitemap.xml'), xml);
console.log('Generated SEO pages:', listings.length, '| sitemap URLs:', urls.length);
