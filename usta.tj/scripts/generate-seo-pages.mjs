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

const template = await readFile(path.join(root, 'index.html'), 'utf8');
const fallbackImage = site + '/og-cover.jpg';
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
