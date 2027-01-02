import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('payment migration contains every required order status', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  for (const status of ['pending','processing','paid','failed','cancelled','refunded']) {
    assert.match(sql, new RegExp(status));
  }
});

test('payment migration contains required financial tables', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  for (const table of [
    'payment_orders','payment_transactions','payment_webhook_events',
    'subscription_plans','user_subscriptions','auction_events',
    'auction_positions','auction_bids'
  ]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
  }
});

test('public marketplace has no demo markers or fake auction content', async () => {
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(html + market, /\bDEMO\b|DEMO MODE|TEST MODE|Fake (?:balance|listing|bid|payment)/i);
});

test('subscription amount is 10000 minor units', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /values \('usta_3_month','USTA Subscription',10000,'TJS',90\)/);
});

test('payment activation RPC is not executable by public or authenticated users', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /revoke execute on function public\.confirm_paid_order\(uuid\) from public/);
  assert.match(sql, /revoke execute on function public\.confirm_paid_order\(uuid\) from authenticated/);
});

test('auction ranking is unlimited and recalculated from paid bid amounts', async () => {
  const sql = await readFile(new URL('supabase/migrations/20261231142311_unlimited_amount_ranked_top.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(sql, /position=1/);
  assert.match(market, /order\('amount_minor',\{ascending:false\}\)/);
  assert.ok(sql.includes("status in ('pending','paid','won','lost','refunded','cancelled')"));
  assert.match(market, /position:1,amountMinor:minor/);
  assert.match(market, /Позиция рассчитывается автоматически/);
  assert.match(market, /postgres_changes/);
  assert.match(market, /ТОП-1/);
});


test('favorites and messaging schema is protected by participant RLS', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300004_favorites_messages_storage.sql', root), 'utf8');
  for (const table of ['favorites','conversations','conversation_messages']) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
  }
  assert.match(sql, /favorites_owner_read/);
  assert.match(sql, /conversation_messages_participant_read/);
  assert.match(sql, /conversation_messages_participant_insert/);
  assert.match(sql, /get_or_create_conversation/);
  assert.match(sql, /sender_id = auth\.uid\(\)/);
});

test('marketplace UI wires favorites, buyer-seller chat and image storage', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  assert.match(market, /textContent:'Избранное'/);
  assert.match(market, /route\s*=\s*'favorites'/);
  assert.match(html, /data-bottom-route="messages"/);
  assert.match(market, /function toggleFavorite/);
  assert.match(market, /function renderMessages/);
  assert.match(market, /get_or_create_conversation/);
  assert.match(market, /uploadListingPhoto/);
});

test('blue design system and installable app shell are present', async () => {
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  const theme = await readFile(new URL('usta-blue-theme.css', root), 'utf8');
  const manifest = await readFile(new URL('manifest.webmanifest', root), 'utf8');
  const serviceWorker = await readFile(new URL('sw.js', root), 'utf8');
  assert.match(html, /usta-blue-theme\.css/);
  assert.match(theme, /--usta-accent:#0b84ff/);
  assert.match(manifest, /"display": "standalone"/);
  assert.match(serviceWorker, /addEventListener\("fetch"/);
});


test('published listings cannot be edited and marketplace filters remain', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /function listingForm\(existing = null\)/);
  assert.match(market, /if \(existing\) \{ toast\('Опубликованные объявления нельзя редактировать\.'\); return; \}/);
  assert.doesNotMatch(market, /\.update\(payload\)\.eq\('id',existing\.id\)/);
  assert.match(market, /cityFilter/);
  assert.match(market, /minPriceFilter/);
  assert.match(market, /maxPriceFilter/);
});

test('listing cards use a square swipe gallery and the add form exposes key fields', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  assert.match(market, /usta-card-gallery-track/);
  assert.match(market, /photo_urls/);
  assert.match(market, /field\('Раздел',section,true\)/);
  assert.match(market, /field\('Фото и видео',photoFile,true\)/);
  assert.match(market, /Объявление создано/);
  assert.match(market, /Загружено '\+uploadedCount\+' из '\+selectedPhotos\.length/);
  assert.match(styles, /\.usta-card-gallery\s*\{[^}]*aspect-ratio:1\/1/s);
});


test('v63 publishing shows progress, notifications persist as read, and story views sync across devices', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const styles = await readFile(new URL('usta-listing-gallery.css', root), 'utf8');
  assert.match(market, /submit\.setAttribute\('aria-busy','true'\)/);
  assert.match(market, /Загружено '\+uploadedCount\+'/);
  assert.match(market, /user_story_views/);
  assert.match(market, /update\(\{is_read:true\}\)/);
  assert.match(market, /Opening this screen marks notifications as read/);
  assert.match(auth, /Входим…/);
  assert.match(auth, /Создаём аккаунт…/);
  assert.match(styles, /touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail-photo>img,\.usta-detail-photo>video[\s\S]*?object-fit:contain!important/);
});

test('auction board uses a public-safe bid mirror and displays listing photos', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20261231135758_auction_public_board.sql', root), 'utf8');
  assert.match(market, /auction_public_bids/);
  assert.match(market, /usta-auction-row/);
  assert.match(market, /listing\.photo_urls/);
  assert.match(migration, /alter table public\.auction_public_bids enable row level security/);
  assert.match(migration, /grant select on table public\.auction_public_bids to anon, authenticated/);
  assert.match(migration, /revoke all on table public\.auction_public_bids from public, anon, authenticated/);
});

test('chat messages are enabled for Supabase realtime', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300004_favorites_messages_storage.sql', root), 'utf8');
  assert.match(sql, /alter publication supabase_realtime add table public\.conversation_messages/);
  assert.match(sql, /revoke update on public\.conversation_messages from authenticated/);
  assert.match(sql, /grant update\(read_at\) on public\.conversation_messages to authenticated/);
});

test('listing details show call, WhatsApp and in-app message actions with expiry progress', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-whatsapp-button/);
  assert.match(market, /startConversation\(item\)/);
  assert.match(market, /contactIcon\('call'\)/);
  assert.match(market, /usta-detail-message-standalone/);
  assert.match(market, /durationLabel/);
  assert.match(market, /usta-listing-time-track/);
  assert.match(styles, /\.usta-whatsapp-button[^{]*\{[^}]*background:#171717/s);
});

test('permanent top promotion accepts bids without a closing timestamp', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /event\.ends_at==='infinity'/);
});

test('Instagram-style profile includes posts, follower counts and subscription stories', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  assert.match(market, /async function renderProfile\(profileId = null\)/);
  assert.match(market, /user_follows/);
  assert.match(market, /usta-profile-post-grid/);
  assert.match(market, /user_stories/);
  assert.match(market, /usta-stories/);
  assert.match(migration, /user_stories_insert_subscribed/);
  assert.match(migration, /subscription_expires_at>now\(\)/);
  assert.match(styles, /\.usta-profile-post-grid/);
  assert.match(styles, /\.usta-story-viewer/);
});

test('admin dashboard uses an admin-only RPC and page-view analytics', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  assert.match(market, /get_usta_admin_dashboard/);
  assert.match(market, /trackPageView/);
  assert.match(migration, /page_view_events/);
  assert.match(migration, /if coalesce\(v_role,''\) <> 'admin' then raise exception 'Недостаточно прав'/);
  assert.match(migration, /get_usta_admin_dashboard/);
});

test('new channels open immediately after creation and receive Telegram-style handles', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  assert.match(market, /p_username:handle\.value/);
  assert.match(market, /openCommunity\(result\.data\)/);
  assert.match(market, /community\.username/);
  assert.match(migration, /alter table public\.communities add column if not exists username/);
});

test('category tiles use photographic assets and compact icon-only navigation', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  assert.match(market, /images\.unsplash\.com/);
  assert.match(styles, /usta-bottom-item>span:not\(\.usta-bottom-icon\)\{display:none!important\}/);
});

test('pause and resume refresh server data and preserve permanent admin listings', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const sql = await readFile(new URL('supabase/migrations/20261231142311_unlimited_amount_ranked_top.sql', root), 'utf8');
  assert.match(market, /await loadListings\(\);\s*await render\(\);/);
  assert.match(sql, /v_listing\.opening_type = 'admin'/);
  assert.match(sql, /expires_at = 'infinity'::timestamptz/);
});


test('listing public IDs are stable, unique and searchable with views and reports protected by RLS', async () => {
  const migration = await readFile(new URL('supabase/migrations/202701010001_listing_ids_views_reports.sql', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(migration, /create sequence if not exists public\.listing_public_id_seq/);
  assert.match(migration, /create unique index if not exists listings_public_id_uidx/);
  assert.match(migration, /public_id between 1000000000 and 9999999999/);
  assert.match(migration, /create table if not exists public\.listing_views/);
  assert.match(migration, /create table if not exists public\.listing_reports/);
  assert.match(migration, /listing_reports_owner_insert/);
  assert.match(migration, /listing_reports_admin_read/);
  assert.match(auth, /public_id: row\.public_id/);
  assert.match(market, /const idSearch = \/\^\\d\{8,10\}\$\//);
  assert.match(market, /listingShareUrl/);
  assert.match(market, /trackListingView/);
  assert.match(market, /reportListing/);
  assert.match(market, /Скопировать ID/);
  assert.match(market, /Обращения · /);
  assert.match(market, /Просмотры · /);
  assert.match(market, /searchParams\.set\('listing'/);
});


test('navigation route and message thread survive reload; profile is available in drawer', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /function persistNavigationState\(\)/);
  assert.match(market, /function restoreNavigationState\(\)/);
  assert.match(market, /localStorage\.setItem\('usta_last_route',route\)/);
  assert.match(market, /messages\/.*currentConversationId/);
  assert.match(market, /\['user','Профиль','profile'\]/);
  assert.doesNotMatch(market, /window\.addEventListener\('popstate',[\s\S]*?route = 'home';/);
});

test('new listing form draft restores selected options and typed values after reload', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /usta_listing_draft_v1/);
  assert.match(market, /savedDraft\.section/);
  assert.match(market, /savedDraft\.cat/);
  assert.match(market, /savedDraft\.price/);
  assert.match(market, /Черновик восстановлен/);
  assert.match(market, /localStorage\.removeItem\(draftKey\)/);
});


test('communities are created through an authenticated RPC with a database-enforced admin bypass', async () => {
  const sql = await readFile(new URL('supabase/migrations/20270101065929_communities_and_admin_creation.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(sql, /alter table public\.communities enable row level security/);
  assert.match(sql, /alter table public\.community_members enable row level security/);
  assert.match(sql, /coalesce\(v_profile\.role,''\) <> 'admin'/);
  assert.match(sql, /public\.create_community/);
  assert.match(sql, /grant execute on function public\.create_community\(text,text,text,text\) to authenticated/);
  assert.match(market, /rpc\('create_community'/);
  assert.match(market, /auth\.isAdmin\|\|hasSubscription/);
  assert.match(market, /function renderCommunities/);
  assert.match(market, /rpc\('join_community'/);
});

test('public listing like count is aggregated without exposing favorite rows', async () => {
  const sql = await readFile(new URL('supabase/migrations/20270101070340_public_listing_like_counts.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(sql, /security definer/);
  assert.match(sql, /count\(\*\)::bigint/);
  assert.match(sql, /grant execute on function public\.get_listing_like_count\(uuid\) to anon, authenticated/);
  assert.match(market, /rpc\('get_listing_like_count'/);
});

test('privacy page, cookie consent and branded startup assets are shipped in the app shell', async () => {
  const page = await readFile(new URL('privacy-policy.html', root), 'utf8');
  const index = await readFile(new URL('index.html', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  const manifest = await readFile(new URL('manifest.webmanifest', root), 'utf8');
  assert.match(page, /id="cookies"/);
  assert.match(page, /openCookieSettings/);
  assert.match(auth, /showCookieBanner\(\);/);
  assert.match(index, /usta-startup-logo/);
  assert.match(manifest, /#173b72/);
  assert.match(sw, /usta-shell-v\d+/);
  assert.match(sw, /privacy-policy\.html/);
});


test('community feed includes group posts, channel announcements, comments and reactions with realtime refresh', async () => {
  const sql = await readFile(new URL('supabase/migrations/20270101110000_community_posts_comments_reactions.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const counters = await readFile(new URL('supabase/migrations/20270101113000_community_post_public_counters.sql', root), 'utf8');
  const realtime = await readFile(new URL('supabase/migrations/20270101114500_community_post_stats_realtime.sql', root), 'utf8');
  assert.match(sql, /create table public\.community_posts/);
  assert.match(sql, /create table public\.community_post_comments/);
  assert.match(sql, /create table public\.community_post_reactions/);
  assert.match(sql, /Members can post in groups and owners can post in channels/);
  assert.match(sql, /Group members can comment/);
  assert.match(sql, /alter publication supabase_realtime add table public\.community_posts/);
  assert.match(market, /async function renderCommunity/);
  assert.match(market, /function openCommunity/);
  assert.match(sql, /community_post_reactions/);
  assert.match(market, /from\('community_post_stats'\)/);
  assert.match(counters, /private\.sync_community_post_stats/);
  assert.match(counters, /create table public\.community_post_stats/);
  assert.match(realtime, /alter publication supabase_realtime add table public\.community_post_stats/);
  assert.match(market, /community_posts/);
  assert.match(market, /community_post_comments/);
  assert.match(market, /community_post_reactions/);
  assert.match(market, /community\/\'\+encodeURIComponent\(currentCommunityId\)/);
  assert.match(market, /usta-community-\W/);
});

test('custom categories are shared and listing cards in My are portrait-first', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const css = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101120000_custom_categories.sql', root), 'utf8');
  assert.match(market, /from\('custom_categories'\)/);
  assert.match(market, /categoryValue = 'custom:' \+ savedCategory\.id/);
  assert.match(market, /function categoryOptions/);
  assert.match(migration, /custom_categories_public_read/);
  assert.match(migration, /custom_categories_authenticated_insert/);
  assert.match(css, /usta-mine-listing[^}]*display:flex[^}]*flex-direction:column/s);
  assert.match(css, /aspect-ratio:4\/5/);
  assert.match(css, /usta-bottom-nav[^}]*backdrop-filter:none/s);
});

test('admin dashboard exposes daily traffic, popular routes and recent activity', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101140000_admin_dashboard_activity_details.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  assert.match(market, /visits_by_day/);
  assert.match(market, /top_routes/);
  assert.match(market, /recent_activity/);
  assert.match(migration, /visits_by_day/);
  assert.match(migration, /Недостаточно прав/);
  assert.match(styles, /\.usta-admin-chart/);
});


test('Instagram post actions, video uploads and random public IDs are wired', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701010002_random_public_listing_ids.sql', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(market, /usta-post-actions/);
  assert.match(market, /get_listing_like_count/);
  assert.match(market, /shareListing\(item\)/);
  assert.match(market, /video\/mp4,video\/webm/);
  assert.match(market, /isVideoMedia/);
  assert.match(migration, /generate_listing_public_id/);
  assert.match(migration, /random\(\)/);
  assert.doesNotMatch(html, /data-header-route="favorites"/);
});


test('profile editing, avatar uploads and Instagram post author actions are wired', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101150000_profile_edit_avatar_storage.sql', root), 'utf8');
  assert.match(market, /Редактировать профиль/);
  assert.match(market, /profiles'\)\.update\(\{full_name:cleanName,username:handle\}/);
  assert.match(market, /storage\.from\('usta-avatars'\)/);
  assert.match(market, /Добавить историю/);
  assert.match(market, /\['camera','Добавить историю','add-story'\]/);
  assert.match(market, /usta-post-author/);
  assert.match(market, /usta-detail-like/);
  assert.match(market, /innerHTML:'♡'/);
  assert.doesNotMatch(market, /♥ Нравится|♡ Нравится/);
  assert.match(auth, /refreshProfile: loadProfile/);
  assert.match(migration, /profiles_username_lower_uidx/);
  assert.match(migration, /usta-avatars/);
});


test('custom categories are shared, visible in all sections and update live', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101160000_custom_categories_realtime.sql', root), 'utf8');
  assert.match(market, /table:'custom_categories'/);
  assert.match(market, /usta-shared-custom-categories/);
  assert.match(market, /categoryOptions\('catalog'\),\.\.\.categoryOptions\('services'\)/);
  assert.match(market, /key\.startsWith\('custom:'\)/);
  assert.match(market, /customCategories=refreshed\.data\|\|\[\]/);
  assert.match(migration, /alter publication supabase_realtime add table public\.custom_categories/i);
});

test('profile hides internal access labels and keeps owner controls', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(market, /permanentAdmin\?'Администратор'/);
  assert.doesNotMatch(market, /Доступ USTA/);
  assert.match(market, /editListingPrice/);
  assert.match(market, /usta-owner-action/);
});


test('gallery-first listing uploads accept videos and stories can be video', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101170000_video_stories_gallery.sql', root), 'utf8');
  assert.match(market, /usta-youtube-upload/);
  assert.match(market, /accept:'image\/jpeg,image\/png,image\/webp,video\/mp4,video\/webm,video\/quicktime,video\/x-m4v',multiple:true/);
  assert.match(market, /function renderSearch\(\)/);
  assert.match(market, /else if \(route === 'search'\) renderSearch\(\)/);
  assert.match(market, /Поиск публикаций/);
  assert.match(market, /isVideoMedia\(story\.media_url\)\?el\('video'/);
  assert.match(market, /video\/quicktime/);
  assert.match(migration, /update storage\.buckets[\s\S]*where id='usta-stories'/);
  assert.match(migration, /video\/x-m4v/);
});

test('profile avatar has no plus badge and still opens the two media actions', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(market, /usta-profile-avatar-edit/);
  assert.match(market, /Добавить фото профиля/);
  assert.match(market, /Добавить историю/);
  assert.match(market, /showProfileMediaMenu\(\)/);
});


test('Instagram-style direct messages, profile actions, and instant likes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101180000_instagram_messages_community_media.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-social.css', root), 'utf8');
  assert.match(market, /get_or_create_direct_conversation/);
  assert.match(market, /startDirectConversation\(targetId\)/);
  assert.match(market, /usta-message-search/);
  assert.match(market, /usta-conversation-avatar/);
  assert.match(market, /const appendMessage=async/);
  assert.match(market, /like\.textContent='♥ '/);
  assert.doesNotMatch(market, /if \(route === 'favorites'\) renderFavorites\(\);[\s\S]*?else renderHome\(\);/);
  assert.match(market, /textContent:'Сообщение'/);
  assert.match(market, /textContent:isFollowing\?'Вы подписаны':'Подписаться'/);
  assert.match(market, /showCommunityCreationMenu/);
  assert.match(market, /media_paths:paths/);
  assert.match(market, /createSignedUrl\(path,3600\)/);
  assert.match(migration, /get_or_create_direct_conversation/);
  assert.match(migration, /conversations_direct_pair_uidx/);
  assert.match(migration, /community-media/);
  assert.match(migration, /add column if not exists media_paths/);
  assert.match(styles, /usta-message-search/);
  assert.match(styles, /usta-story-ring\.is-viewed/);
  assert.match(styles, /translateY\(2px\)/);
});

test('stories use colored unseen rings and gray viewed rings; admins bypass subscription', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-social.css', root), 'utf8');
  assert.match(market, /storyWasViewed/);
  assert.match(market, /markStoryViewed/);
  assert.match(market, /profile\.role==='admin'\|\|/);
  assert.match(migration, /p\.role='admin' or p\.subscription_expires_at>now\(\)/);
  assert.match(styles, /background:#f5c400/);
  assert.match(styles, /background:#b8c0ca/);
});


test('Instagram stories have age labels, camera capture and a gallery fallback', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-social.css', root), 'utf8');
  assert.match(market, /function storyAge\(/);
  assert.match(market, /navigator\.mediaDevices\?\.getUserMedia/);
  assert.match(market, /facingMode:\{ideal:facing\}/);
  assert.match(market, /openStoryViewer\(story,/);
  assert.match(market, /usta-camera-shutter/);
  assert.match(styles, /usta-camera-overlay/);
});

test('listing contact and copy/share actions are placed before title and price', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const open = market.slice(market.indexOf('async function openListing'), market.indexOf('function openPayment'));
  assert.ok(open.indexOf('listingTools,') < open.indexOf("textContent: item.title"));
  assert.ok(open.indexOf('Написать в USTA') < open.indexOf("textContent: item.title"));
  assert.doesNotMatch(open, /usta-detail-message-standalone.*info\.append/);
});

test('plus create menu opens publication, story and community choices', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.match(index, /data-bottom-create/);
  assert.match(market, /function showCreateMenu\(\)/);
  assert.match(market, /История/);
  assert.match(market, /Публикация/);
});

test('listing media picker supports replace, remove, reorder and multiple additions', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /let selectedMediaFiles=\[\]/);
  assert.match(market, /moveSelectedMedia/);
  assert.match(market, /Заменить файл/);
  assert.match(market, /Удалить файл/);
  assert.match(market, /const selectedPhotos=selectedMediaFiles\.slice\(0,10\)/);
});
test('listing media galleries use fixed 9:16 frames and contain original media without stretching', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const listingCard = market.slice(market.indexOf('function listingCard(item)'), market.indexOf('function compactCount'));
  assert.match(listingCard, /frame\.style\.aspectRatio='9 \/ 16'/);
  assert.match(styles, /\.usta-card-gallery-track\{[^}]*overflow-x:auto/s);
  assert.match(styles, /\.usta-card-gallery-frame[\s\S]*?aspect-ratio:9\/16!important/);
  assert.match(styles, /object-fit:contain!important/);
});
test('all dynamically created input text stays visible in light and dark themes', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(styles, /#app input:not\(\[type=file\]\)/);
  assert.match(styles, /-webkit-text-fill-color:#f4f7fb!important/);
});


test('listing actions copy ID by tapping the ID, share inline, and provide a dedicated message action; Russian only', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const tools = market.slice(market.indexOf('const listingTools='), market.indexOf("info.append(", market.indexOf('const listingTools=')));
  assert.match(tools, /usta-listing-id/);
  assert.match(tools, /copyText\(String\(item.public_id\)/);
  assert.match(tools, /Поделиться/);
  assert.doesNotMatch(tools, /Скопировать ID/);
  assert.match(market, /usta-detail-message-standalone/);
  assert.match(market, /startConversation\(item\)/);
  assert.match(market, /currentLanguage='ru'/);
  assert.doesNotMatch(market, /const languagePicker=/);
  assert.match(styles, /\.usta-listing-tools\{display:flex!important/);
  assert.match(styles, /\.usta-listing-copy-button/);
});


test('active bottom navigation highlights only the icon glyph without a filled tile in light or dark mode', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(styles, /v50: active bottom navigation highlights the glyph only/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-item:not\(\.usta-bottom-create\)\.is-active\{color:#f5c400!important\}/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-item:not\(\.usta-bottom-create\)\.is-active\{[\s\S]*?background:transparent!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-item:not\(\.usta-bottom-create\)\.is-active\{background:transparent!important;color:#f5c400!important\}/);
  assert.match(styles, /data-bottom-route="home"\]\.is-active \.usta-bottom-icon svg path:first-child/);
});


test('selected listing media can be reordered by holding its position handle and dragging', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /reorderTimer=setTimeout\([\s\S]*?360\)/);
  assert.match(market, /document\.elementFromPoint\(e\.clientX,e\.clientY\)/);
  assert.match(market, /selectedMediaFiles\.splice\(targetIndex,0,moving\)/);
  assert.match(market, /selectedMediaPositions\.splice\(targetIndex,0,movingPosition\)/);
  assert.match(market, /photoPreview\.classList\.add\('is-reordering'\)/);
  assert.match(styles, /\.usta-upload-crop-frame[\s\S]*?touch-action:none!important/);
});

test('search discovery shows existing active publications before a query and monochrome controls', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const search = market.slice(market.indexOf('function renderSearch'), market.indexOf('function renderNeeds'));
  assert.match(search, /Популярные публикации/);
  assert.match(search, /\.slice\(0,12\)/);
  assert.match(search, /matches\.map\(listingCard\)/);
  assert.match(search, /Ничего не найдено/);
  assert.match(styles, /v50: neutral monochrome controls/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-create[\s\S]*?background:#171717!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-create[\s\S]*?background:#f2f2f2!important/);
});


test('create button stays circular and yellow, with install/update controls and profile spacing', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /Скачать приложение/);
  assert.match(market, /Обновить приложение/);
  assert.match(market, /function installUstaApp/);
  assert.match(market, /function updateUstaApp/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-create[\s\S]*?border-radius:50%!important/);
  assert.match(styles, /background:#f6d54a!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-create svg\{stroke:#fff!important\}/);
  assert.match(styles, /\.usta-profile-edit-button[\s\S]*?width:80%!important/);
  assert.match(styles, /margin:0 0 5px 10%!important/);
});

test('mobile form fields stay editable and camera permission errors explain recovery', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /Закройте другие всплывающие окна/);
  assert.match(styles, /\.usta-create-form input[\s\S]*?user-select:text!important/);
});


test('search has visual categories and individually removable recent queries', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-search-category-grid/);
  assert.match(market, /usta-search-history-remove/);
  assert.match(market, /usta-search-history/);
  assert.match(styles, /\.usta-search-category-card/);
});

test('listing media supports full-fit feed display and zoomable swipe gallery', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /openListingMediaViewer/);
  assert.match(market, /usta-media-lightbox-dots/);
  assert.match(styles, /object-fit:contain!important/);
  assert.match(styles, /\.usta-media-lightbox-stage/);
});

test('listing share includes chats, communities and external share services', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  for (const text of ['conversation_messages','community_posts','community_members','wa.me','t.me/share/url','instagram.com']) assert.ok(market.includes(text), 'missing share destination: '+text);
  assert.match(styles, /\.usta-share-sheet/);
  assert.match(styles, /\.usta-share-targets/);
});

test('create glyph has dark contrast in light theme and white contrast in dark theme', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-create svg[\s\S]*?stroke:#17212f!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-create svg[\s\S]*?stroke:#fff!important/);
});


test('listing upload preview uses a draggable 9:16 media frame and percentage offsets', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-upload-crop-frame/);
  assert.match(market, /selectedMediaPositions/);
  assert.match(market, /photo_positions:selectedPositions/);
  assert.match(market, /setProperty\('--usta-media-x'/);
  assert.match(market, /setProperty\('--usta-media-y'/);
  assert.match(styles, /aspect-ratio:9\/16!important/);
  assert.match(styles, /touch-action:none!important/);
  assert.match(styles, /object-fit:contain!important/);
});

test('listing card and detail preserve media offsets from the listing record', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  assert.match(market, /item\.photoPositions&&item\.photoPositions\[index\]/);
  assert.match(market, /item\.photoPositions&&item\.photoPositions\[index\]/);
  assert.match(auth, /photo_positions: Array\.isArray\(ad\.photoPositions\)/);
  assert.match(auth, /photoPositions: Array\.isArray\(row\.photo_positions\)/);
});

test('database migration adds JSONB offsets for listing media', async () => {
  const sql = await readFile(new URL('supabase/migrations/202701020001_listing_media_positions.sql', root), 'utf8');
  assert.match(sql, /add column if not exists photo_positions jsonb not null default '\[\]'::jsonb/i);
});

test('application refresh uses a refresh icon and waits for the service worker', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  assert.match(market, /usta-app-refresh-mark/);
  assert.match(market, /controllerchange/);
  assert.match(html, /updateViaCache:"none"/);
  assert.match(sw, /usta-shell-v75/);
  assert.match(sw, /cache: "no-store"/);
});


test('v56 fixes active icon fills, horizontal media swipes, sun glow, profile covers, community writing and like tap halo', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const profile = market.slice(market.indexOf('async function renderProfile'), market.indexOf('async function installUstaApp'));
  const community = market.slice(market.indexOf('async function renderCommunity'), market.indexOf('async function renderMessages'));
  assert.match(styles, /data-bottom-route="home"\]\.is-active \.usta-bottom-icon svg path/);
  assert.match(styles, /data-theme-choice="light"[\s\S]*?drop-shadow/);
  assert.match(styles, /\.usta-card-gallery-track,[\s\S]*?scroll-snap-type:x mandatory/);
  assert.match(styles, /\.usta-profile-page \.usta-profile-post[\s\S]*?aspect-ratio:9\/16/);
  assert.match(styles, /\.usta-profile-page \.usta-profile-post img,[\s\S]*?object-fit:contain/);
  assert.match(styles, /\.usta-post-like:active[\s\S]*?background:transparent!important/);
  assert.match(market, /usta-community-write-button/);
  assert.match(community, /const target=feed\.querySelector\('\.usta-instagram-composer textarea'\)/);
  assert.match(profile, /item\.photoPositions&&item\.photoPositions\[0\]/);
  assert.match(market, /searchParams\.set\('v','62'\)/);
});


test('v60 navigation icons fill solidly with theme-aware contrast and no clip-path wave', async () => {
  const index = await readFile(new URL('index.html', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.doesNotMatch(index, /clipPath|usta-nav-liquid/);
  assert.doesNotMatch(styles, /sin\(/);
  assert.match(styles, /is-active[^]*?fill:currentColor!important/);
  assert.match(styles, /--usta-nav-cutout:#fff/);
  assert.match(styles, /--usta-nav-cutout:#101318/);
});


test('v58 update button is manual-only and disabled when no waiting worker exists', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  assert.match(market, /checkUstaAppUpdate/);
  assert.match(market, /setUpdateButtonAvailability\(button,!!registration\.waiting/);
  assert.match(market, /Новых обновлений нет/);
  assert.match(market, /registration\.waiting\.postMessage\(\{type:'SKIP_WAITING'\}\)/);
  assert.doesNotMatch(sw, /install[^]*?skipWaiting\(\)/);
});
test('v58 home feed galleries support pointer swipe and media stays fully contained', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /function attachHorizontalMediaSwipe/);
  assert.match(market, /pointermove/);
  assert.match(market, /attachHorizontalMediaSwipe\(track/);
  assert.match(styles, /\.usta-pro-feed \.usta-card-gallery-frame>video[\s\S]*?object-fit:contain!important/);
  assert.match(styles, /\.usta-pro-feed \.usta-card-gallery-frame:not\(\.is-video\)>img[\s\S]*?object-fit:contain!important/);
  assert.match(styles, /\.usta-community-media-frame img,.usta-community-media-frame video[\s\S]*?object-fit:contain!important/);
});
test('v58 profile engagement is one bottom row with likes left and views right', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-profile-post-stats/);
  assert.match(styles, /usta-profile-post-stats[\s\S]*?justify-content:space-between/);
});
test('v58 community profile photos use owner-only updates and compact headers', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020002_community_avatar_path.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /uploadCommunityAvatar/);
  assert.match(market, /avatar_path/);
  assert.match(market, /usta-community-avatar-input/);
  assert.match(styles, /usta-community-feed-heading\.usta-telegram-community-header[\s\S]*?min-height:54px/);
  assert.match(migration, /create policy "Community owners can update avatar path"/);
  assert.match(migration, /storage\.objects\.name/);
});


test('v59 media swipes use touch and pointer handlers without cancelling vertical page scroll', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const swipe = market.slice(market.indexOf('function attachHorizontalMediaSwipe'), market.indexOf('function listingCard'));
  assert.match(swipe, /pointerdown/);
  assert.match(swipe, /pointermove/);
  assert.doesNotMatch(swipe, /touchstart|touchmove/);
  assert.match(swipe, /native horizontal scrolling/);
  assert.match(swipe, /track\.scrollLeft=pointer\.left-dx/);
  assert.match(swipe, /event\.pointerType==='touch'/);
  assert.match(styles, /\.usta-card-gallery-track,\.usta-community-post-track[\s\S]*?touch-action:pan-x pan-y!important/);
});

test('v59 story likes, notifications, and story navigation are wired to persistent database tables', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020003_story_likes_notifications.sql', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  for (const value of ['user_story_likes','user_notifications','story_like','story_comment','follow','openNotifications','startNotificationUpdates','pointerup']) assert.ok(market.includes(value), 'missing '+value);
  assert.match(html, /data-notifications/);
  assert.match(migration, /usta_notify_story_like/);
  assert.match(migration, /usta_notify_story_comment/);
  assert.match(migration, /usta_notify_follow/);
});


test('v60 auth supports email and username sign-in, strong passwords, Google and field-level errors', async () => {
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const edge = await readFile(new URL('supabase/functions/username-login/index.ts', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020004_username_login_chat_attachments.sql', root), 'utf8');
  assert.match(auth, /functions\/v1\/username-login/);
  assert.match(auth, /setSession\(\{access_token:result\.access_token,refresh_token:result\.refresh_token\}\)/);
  assert.match(auth, /strongPassword=value=>/);
  assert.match(auth, /is-invalid/);
  assert.match(auth, /Войти с Google/);
  assert.match(auth, /Войти с email/);
  assert.doesNotMatch(auth, /gmailView|Войти через Gmail/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /Неверное имя пользователя или пароль/);
  assert.match(migration, /profiles_username_lower_uidx/);
});

test('v60 direct chats and communities support voice, media, location, and Telegram-style message views', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020004_username_login_chat_attachments.sql', root), 'utf8');
  assert.match(market, /usta-chat-attachment-audio/);
  assert.match(market, /usta-chat-attach-menu/);
  assert.match(market, /Отменить отправку/);
  assert.match(market, /uploadPrivateChatFile/);
  assert.match(market, /downloadPrivateChatFile/);
  assert.doesNotMatch(market, /createSignedUrl\(message\.media_path/);
  assert.match(market, /controller\?\.abort\(\)/);
  assert.match(market, /media_name/);
  assert.match(market, /geolocation\.getCurrentPosition/);
  assert.match(market, /media_types:mediaTypes/);
  assert.match(market, /media_path:mediaPath/);
  assert.match(market, /route='messages';currentConversationId=conversation\.id/);
  assert.match(styles, /usta-telegram-chat/);
  assert.match(styles, /is-group-chat/);
  assert.match(migration, /chat-media/);
  assert.match(migration, /latitude double precision/);
});

test('v60 notifications are rendered as a dedicated route rather than a modal', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /route='notifications';/);
  assert.match(market, /async function renderNotificationsPage/);
  assert.match(market, /route === 'notifications'/);
  assert.match(styles, /usta-notifications-page/);
  assert.doesNotMatch(market, /usta-notifications-backdrop/);
});


test('v61 story replies are sent to a direct conversation and story comment UI is removed', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const story = market.slice(market.indexOf('async function openStoryViewer'), market.indexOf('function renderLoadingSkeleton'));
  assert.match(story, /startDirectConversation\(story\.user_id\)/);
  assert.match(story, /from\('conversation_messages'\)\.insert/);
  assert.match(story, /usta-story-chat-reply-form/);
  assert.doesNotMatch(story, /user_story_comments|usta-story-comment-list|Комментарии/);
});

test('v61 listing media is displayed after listing information and profile listing views are hidden', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /detail\.append\(photo, info\)/);
  const profile = market.slice(market.indexOf('async function renderProfile'), market.indexOf('async function installUstaApp'));
  assert.doesNotMatch(profile, /usta-profile-post-meta is-views/);
});

test('v61 confirms sign-out and styles viewed story rings yellow', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /confirm\('Выйти из аккаунта\?'/);
  assert.match(styles, /\.usta-story-ring\.is-viewed\{border:3px solid #f5c400/);
});


test('v62 removes upload helper copy and keeps listing media above details', async () => {
 const market=await readFile(new URL('usta-market.js',root),'utf8');
 assert.doesNotMatch(market,/Сначала добавьте медиа, затем заполните название и детали/);
 assert.match(market,/detail\.append\(photo, info\)/);
});

test('v62 active navigation icons remain dark in light theme and sun/moon have distinct glow', async () => {
 const styles=await readFile(new URL('usta-v38-glass-social.css',root),'utf8');
 assert.match(styles,/html:not\(\.usta-dark\) \.usta-bottom-nav \.usta-bottom-item\.is-active[^]*?color:#17212f!important/);
 assert.match(styles,/data-theme-choice="light"\] svg\{filter:drop-shadow/);
 assert.match(styles,/data-theme-choice="dark"\] svg\{filter:drop-shadow/);
});


test('v64 listing detail offers in-app chat under WhatsApp and avoids self-chat', async () => {
 const market=await readFile(new URL('usta-market.js',root),'utf8');
 assert.match(market,/textContent:isOwnListing\?'Это ваше объявление':'Написать в Usta'/);
 assert.match(market,/startConversation\(item\)/);
 assert.match(market,/M20 11\.5a7\.5 7\.5 0 0 1-7\.5 7\.5H6/);
 assert.match(market,/M20\.52 3\.48A11\.8 11\.8 0 0 0 1\.9 17\.7/);
});

test('v64 WhatsApp, owner actions, heart fill and active theme glow have dedicated styles', async () => {
 const styles=await readFile(new URL('usta-v38-glass-social.css',root),'utf8');
 assert.match(styles,/background:#25D366!important/);
 assert.match(styles,/color:#fff!important/);
 assert.match(styles,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(styles,/\.usta-detail-like\.is-liked svg path\{fill:#e5484d!important/);
 assert.match(styles,/\.usta-drawer-theme-button\.is-active\[data-theme-choice="light"\] svg\{filter:drop-shadow/);
 assert.match(styles,/\.usta-drawer-theme-button\.is-active\[data-theme-choice="dark"\] svg\{filter:drop-shadow/);
});

test('v65 listing galleries use native horizontal touch scrolling in feed and detail with aligned media positions', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const detail = market.slice(market.indexOf('async function openListing(item)'), market.indexOf('async function installUstaApp'));
  assert.match(detail, /usta-detail-gallery-track/);
  assert.match(detail, /attachHorizontalMediaSwipe\(track/);
  assert.match(detail, /setProperty/);
  assert.match(detail, /--usta-media-x/);
  assert.match(styles, /\.usta-card-gallery-track,\.usta-community-post-track\{[\s\S]*?touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail-gallery-frame>img,\.usta-detail-gallery-frame>video[\s\S]*?object-fit:contain!important/);
});

test('v65 direct and community chats support attachment menu, author cancellation and participant-only storage', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020005_chat_message_cancellation_and_files.sql', root), 'utf8');
  assert.match(market, /usta-chat-attach-menu/);
  assert.match(market, /chooseCommunityFiles\('Файл'/);
  assert.match(market, /media_names:mediaNames/);
  assert.match(market, /message\.media_type==='file'/);
  assert.match(market, /usta-community-chat-composer/);
  assert.match(market, /conversation_messages'\)\.delete\(\)\.eq\('id',message\.id\)/);
  assert.match(market, /community_posts'\)\.delete\(\)\.eq\('id',post\.id\)/);
  assert.match(styles, /\.usta-chat-mode \.usta-bottom-nav\{display:none!important\}/);
  assert.match(styles, /\.usta-chat-mode \.usta-community-page\.is-telegram-channel/);
  assert.match(styles, /\.usta-chat-input-field>textarea[\s\S]*?min-width:0!important/);
  assert.match(styles, /\.usta-chat-input-field>\.usta-chat-send[\s\S]*?width:44px!important/);
  assert.match(migration, /conversation_messages_sender_delete/);
  assert.match(migration, /community_media_member_read/);
  assert.match(migration, /chat_media_sender_delete/);
});


test('v66 listing likes update counts optimistically and reconcile without resetting existing likes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const toggle = market.slice(market.indexOf('async function toggleFavorite'), market.indexOf('function renderFavorites'));
  assert.match(toggle, /const previousCount = countNode \? Math\.max\(0,Number\(countNode\.dataset\.count\|\|0\)\) : 0/);
  assert.match(toggle, /countNode\.dataset\.count=String\(nextCount\)/);
  assert.match(toggle, /const countResult=await auth\.client\.rpc\('get_listing_like_count'/);
  assert.match(toggle, /if \(result\.error\)/);
  assert.match(market, /likeCount\.dataset\.count='0';likeCount\.dataset\.version='0'/);
  assert.match(market, /if\(Number\(likeCount\.dataset\.version\|\|0\)!==countVersion\)return/);
});


test('search provides live people/category/listing suggestions and a round submit control', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-market.css', root), 'utf8');
  assert.match(market, /public_profiles.*username\.ilike/);
  assert.match(market, /Пользователи/);
  assert.match(market, /Категории/);
  assert.match(market, /Объявления/);
  assert.match(market, /usta-search-round-button/);
  assert.match(market, /addEventListener\('input'/);
  assert.match(styles, /\.usta-search-round-button/);
});


test('v68 restores document scrolling and keeps listing/profile media uncropped', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(styles, /html,body\{[\s\S]*overflow-y:auto!important/);
  assert.match(styles, /#app\{[\s\S]*overflow:visible!important/);
  assert.match(styles, /\.usta-detail-gallery-frame>img[\s\S]*object-fit:contain!important/);
  assert.match(styles, /\.usta-profile-page \.usta-profile-post img[\s\S]*object-fit:contain!important/);
  assert.match(html, /usta-v38-glass-social\.css\?v=75/);
});


test('v69 home search remains editable and opens the live searchable page on submit', async () => {
  const source = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(source, /input\.addEventListener\('input'/);
  assert.doesNotMatch(source, /input\.addEventListener\('focus',[\s\S]*route = 'search'/);
  assert.match(source, /form\.onsubmit = event => \{ event\.preventDefault\(\); search = input\.value\.trim\(\); route = 'search'/);
  assert.match(source, /Поиск публикаций, пользователей и категорий/);
  assert.match(styles, /usta-pro-search-panel \.usta-search input[\s\S]*pointer-events:auto!important/);
  assert.match(html, /usta-market\.js\?v=75/);
});


test('v70 listing gallery keeps a measurable media frame and supports horizontal touch swipes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(market, /photo\.classList\.add\('has-gallery'\)/);
  assert.match(styles, /\.usta-detail>\.usta-detail-photo\.has-gallery[\s\S]*height:min\(66svh,620px\)!important/);
  assert.match(styles, /\.usta-detail-gallery-track,[\s\S]*?touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail>\.usta-detail-photo\.has-gallery>\.usta-detail-gallery-track[\s\S]*overflow-x:auto!important/);
  assert.match(html, /usta-market\.js\?v=75/);
});


test('drawer theme selector uses animated sun and moon controls and persists selected theme', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.match(market, /usta-theme-orbit/);
  assert.match(market, /ustaSunGlow/);
  assert.match(market, /ustaMoonGlow/);
  assert.match(market, /drawThemeOrbs/);
  assert.match(market, /localStorage\.setItem\('usta-theme'/);
  assert.match(styles, /usta-orb-shine/);
  assert.match(index, /usta-market\.js\?v=75/);
});


test('theme orbs are initialized only after the drawer controls are attached', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /content\.append\(menu,settings\);\s*setTheme\(document\.documentElement\.classList\.contains\('usta-dark'\)\);/);
  assert.doesNotMatch(market, /appearance\.append\(orbit\);\s*setTheme\(/);
});


test('listing gallery supports horizontal touch and pointer swipes while preserving vertical page scroll', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /event\.pointerType==='touch'/);
  assert.match(market, /pointer\.horizontal=true/);
  assert.match(market, /track\.scrollLeft=pointer\.left-dx/);
  assert.match(market, /track\.style\.touchAction='pan-x pan-y'/);
  assert.match(styles, /v73 — top-positioned sun\/moon and reliable pointer-driven media swipes/);
  assert.match(styles, /\.usta-detail-gallery-track,[\s\S]*?touch-action:pan-y!important/);
});

test('theme selector keeps sun and moon as separate visible controls', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const draw = market.slice(market.indexOf('function drawThemeOrbs'), market.indexOf('function setTheme'));
  assert.ok(draw.includes('button.dataset.themeChoice'));
  assert.match(draw, /'28%'/);
  assert.match(draw, /'72%'/);
  assert.ok(draw.includes("button.style.opacity='1'"));
  assert.ok(!draw.includes('scale(') && !draw.includes('x:-4') && !draw.includes('.24') && !draw.includes('.38'));
});


test('v74 keeps homepage search editable and uses touch listeners for horizontal galleries', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const hero = market.slice(market.indexOf('function hero()'), market.indexOf('async function loadHomeStories'));
  const swipe = market.slice(market.indexOf('function attachHorizontalMediaSwipe'), market.indexOf('function listingCard'));
  assert.match(hero, /input\.addEventListener\('input'/);
  assert.doesNotMatch(hero, /input\.addEventListener\('focus'[\s\S]*?route = 'search'/);
  assert.doesNotMatch(swipe, /touchstart|touchmove/);
  assert.match(swipe, /Touch is handled by the browser's native horizontal scrolling/);
  assert.match(swipe, /event\.pointerType==='touch'/);
  assert.match(styles, /v75 — native touch gallery scrolling and two separate theme controls/);
  assert.match(styles, /overflow-y:auto!important/);
  assert.match(styles, /object-fit:contain!important/);
});


test('v75 galleries use native horizontal touch scrolling rather than custom touch interception', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const swipe = market.slice(market.indexOf('function attachHorizontalMediaSwipe'), market.indexOf('function listingCard'));
  assert.match(swipe, /touchAction='pan-x pan-y'/);
  assert.match(swipe, /native horizontal scrolling/);
  assert.doesNotMatch(swipe, /addEventListener\('touchmove'/);
  assert.match(styles, /\.usta-detail-gallery-track,[\s\S]*?touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail-gallery-track img,[\s\S]*?touch-action:pan-x pan-y!important/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('payment migration contains every required order status', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  for (const status of ['pending','processing','paid','failed','cancelled','refunded']) {
    assert.match(sql, new RegExp(status));
  }
});

test('payment migration contains required financial tables', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  for (const table of [
    'payment_orders','payment_transactions','payment_webhook_events',
    'subscription_plans','user_subscriptions','auction_events',
    'auction_positions','auction_bids'
  ]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
  }
});

test('public marketplace has no demo markers or fake auction content', async () => {
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(html + market, /\bDEMO\b|DEMO MODE|TEST MODE|Fake (?:balance|listing|bid|payment)/i);
});

test('subscription amount is 10000 minor units', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /values \('usta_3_month','USTA Subscription',10000,'TJS',90\)/);
});

test('payment activation RPC is not executable by public or authenticated users', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300002_payments_auctions.sql', root), 'utf8');
  assert.match(sql, /revoke execute on function public\.confirm_paid_order\(uuid\) from public/);
  assert.match(sql, /revoke execute on function public\.confirm_paid_order\(uuid\) from authenticated/);
});

test('auction ranking is unlimited and recalculated from paid bid amounts', async () => {
  const sql = await readFile(new URL('supabase/migrations/20261231142311_unlimited_amount_ranked_top.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(sql, /position=1/);
  assert.match(market, /order\('amount_minor',\{ascending:false\}\)/);
  assert.ok(sql.includes("status in ('pending','paid','won','lost','refunded','cancelled')"));
  assert.match(market, /position:1,amountMinor:minor/);
  assert.match(market, /Позиция рассчитывается автоматически/);
  assert.match(market, /postgres_changes/);
  assert.match(market, /ТОП-1/);
});


test('favorites and messaging schema is protected by participant RLS', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300004_favorites_messages_storage.sql', root), 'utf8');
  for (const table of ['favorites','conversations','conversation_messages']) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
  }
  assert.match(sql, /favorites_owner_read/);
  assert.match(sql, /conversation_messages_participant_read/);
  assert.match(sql, /conversation_messages_participant_insert/);
  assert.match(sql, /get_or_create_conversation/);
  assert.match(sql, /sender_id = auth\.uid\(\)/);
});

test('marketplace UI wires favorites, buyer-seller chat and image storage', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  assert.match(market, /textContent:'Избранное'/);
  assert.match(market, /route\s*=\s*'favorites'/);
  assert.match(html, /data-bottom-route="messages"/);
  assert.match(market, /function toggleFavorite/);
  assert.match(market, /function renderMessages/);
  assert.match(market, /get_or_create_conversation/);
  assert.match(market, /uploadListingPhoto/);
});

test('blue design system and installable app shell are present', async () => {
  const html = await readFile(new URL('index_(1).html', root), 'utf8');
  const theme = await readFile(new URL('usta-blue-theme.css', root), 'utf8');
  const manifest = await readFile(new URL('manifest.webmanifest', root), 'utf8');
  const serviceWorker = await readFile(new URL('sw.js', root), 'utf8');
  assert.match(html, /usta-blue-theme\.css/);
  assert.match(theme, /--usta-accent:#0b84ff/);
  assert.match(manifest, /"display": "standalone"/);
  assert.match(serviceWorker, /addEventListener\("fetch"/);
});


test('published listings cannot be edited and marketplace filters remain', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /function listingForm\(existing = null\)/);
  assert.match(market, /if \(existing\) \{ toast\('Опубликованные объявления нельзя редактировать\.'\); return; \}/);
  assert.doesNotMatch(market, /\.update\(payload\)\.eq\('id',existing\.id\)/);
  assert.match(market, /cityFilter/);
  assert.match(market, /minPriceFilter/);
  assert.match(market, /maxPriceFilter/);
});

test('listing cards use a square swipe gallery and the add form exposes key fields', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  assert.match(market, /usta-card-gallery-track/);
  assert.match(market, /photo_urls/);
  assert.match(market, /field\('Раздел',section,true\)/);
  assert.match(market, /field\('Фото и видео',photoFile,true\)/);
  assert.match(market, /Объявление создано/);
  assert.match(market, /Загружено '\+uploadedCount\+' из '\+selectedPhotos\.length/);
  assert.match(styles, /\.usta-card-gallery\s*\{[^}]*aspect-ratio:1\/1/s);
});


test('v63 publishing shows progress, notifications persist as read, and story views sync across devices', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const styles = await readFile(new URL('usta-listing-gallery.css', root), 'utf8');
  assert.match(market, /submit\.setAttribute\('aria-busy','true'\)/);
  assert.match(market, /Загружено '\+uploadedCount\+'/);
  assert.match(market, /user_story_views/);
  assert.match(market, /update\(\{is_read:true\}\)/);
  assert.match(market, /Opening this screen marks notifications as read/);
  assert.match(auth, /Входим…/);
  assert.match(auth, /Создаём аккаунт…/);
  assert.match(styles, /touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail-photo>img,\.usta-detail-photo>video[\s\S]*?object-fit:contain!important/);
});

test('auction board uses a public-safe bid mirror and displays listing photos', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20261231135758_auction_public_board.sql', root), 'utf8');
  assert.match(market, /auction_public_bids/);
  assert.match(market, /usta-auction-row/);
  assert.match(market, /listing\.photo_urls/);
  assert.match(migration, /alter table public\.auction_public_bids enable row level security/);
  assert.match(migration, /grant select on table public\.auction_public_bids to anon, authenticated/);
  assert.match(migration, /revoke all on table public\.auction_public_bids from public, anon, authenticated/);
});

test('chat messages are enabled for Supabase realtime', async () => {
  const sql = await readFile(new URL('supabase/migrations/202612300004_favorites_messages_storage.sql', root), 'utf8');
  assert.match(sql, /alter publication supabase_realtime add table public\.conversation_messages/);
  assert.match(sql, /revoke update on public\.conversation_messages from authenticated/);
  assert.match(sql, /grant update\(read_at\) on public\.conversation_messages to authenticated/);
});

test('listing details show call, WhatsApp and in-app message actions with expiry progress', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-whatsapp-button/);
  assert.match(market, /startConversation\(item\)/);
  assert.match(market, /contactIcon\('call'\)/);
  assert.match(market, /usta-detail-message-standalone/);
  assert.match(market, /durationLabel/);
  assert.match(market, /usta-listing-time-track/);
  assert.match(styles, /\.usta-whatsapp-button[^{]*\{[^}]*background:#171717/s);
});

test('permanent top promotion accepts bids without a closing timestamp', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /event\.ends_at==='infinity'/);
});

test('Instagram-style profile includes posts, follower counts and subscription stories', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  assert.match(market, /async function renderProfile\(profileId = null\)/);
  assert.match(market, /user_follows/);
  assert.match(market, /usta-profile-post-grid/);
  assert.match(market, /user_stories/);
  assert.match(market, /usta-stories/);
  assert.match(migration, /user_stories_insert_subscribed/);
  assert.match(migration, /subscription_expires_at>now\(\)/);
  assert.match(styles, /\.usta-profile-post-grid/);
  assert.match(styles, /\.usta-story-viewer/);
});

test('admin dashboard uses an admin-only RPC and page-view analytics', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  assert.match(market, /get_usta_admin_dashboard/);
  assert.match(market, /trackPageView/);
  assert.match(migration, /page_view_events/);
  assert.match(migration, /if coalesce\(v_role,''\) <> 'admin' then raise exception 'Недостаточно прав'/);
  assert.match(migration, /get_usta_admin_dashboard/);
});

test('new channels open immediately after creation and receive Telegram-style handles', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  assert.match(market, /p_username:handle\.value/);
  assert.match(market, /openCommunity\(result\.data\)/);
  assert.match(market, /community\.username/);
  assert.match(migration, /alter table public\.communities add column if not exists username/);
});

test('category tiles use photographic assets and compact icon-only navigation', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  assert.match(market, /images\.unsplash\.com/);
  assert.match(styles, /usta-bottom-item>span:not\(\.usta-bottom-icon\)\{display:none!important\}/);
});

test('pause and resume refresh server data and preserve permanent admin listings', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const sql = await readFile(new URL('supabase/migrations/20261231142311_unlimited_amount_ranked_top.sql', root), 'utf8');
  assert.match(market, /await loadListings\(\);\s*await render\(\);/);
  assert.match(sql, /v_listing\.opening_type = 'admin'/);
  assert.match(sql, /expires_at = 'infinity'::timestamptz/);
});


test('listing public IDs are stable, unique and searchable with views and reports protected by RLS', async () => {
  const migration = await readFile(new URL('supabase/migrations/202701010001_listing_ids_views_reports.sql', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(migration, /create sequence if not exists public\.listing_public_id_seq/);
  assert.match(migration, /create unique index if not exists listings_public_id_uidx/);
  assert.match(migration, /public_id between 1000000000 and 9999999999/);
  assert.match(migration, /create table if not exists public\.listing_views/);
  assert.match(migration, /create table if not exists public\.listing_reports/);
  assert.match(migration, /listing_reports_owner_insert/);
  assert.match(migration, /listing_reports_admin_read/);
  assert.match(auth, /public_id: row\.public_id/);
  assert.match(market, /const idSearch = \/\^\\d\{8,10\}\$\//);
  assert.match(market, /listingShareUrl/);
  assert.match(market, /trackListingView/);
  assert.match(market, /reportListing/);
  assert.match(market, /Скопировать ID/);
  assert.match(market, /Обращения · /);
  assert.match(market, /Просмотры · /);
  assert.match(market, /searchParams\.set\('listing'/);
});


test('navigation route and message thread survive reload; profile is available in drawer', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /function persistNavigationState\(\)/);
  assert.match(market, /function restoreNavigationState\(\)/);
  assert.match(market, /localStorage\.setItem\('usta_last_route',route\)/);
  assert.match(market, /messages\/.*currentConversationId/);
  assert.match(market, /\['user','Профиль','profile'\]/);
  assert.doesNotMatch(market, /window\.addEventListener\('popstate',[\s\S]*?route = 'home';/);
});

test('new listing form draft restores selected options and typed values after reload', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /usta_listing_draft_v1/);
  assert.match(market, /savedDraft\.section/);
  assert.match(market, /savedDraft\.cat/);
  assert.match(market, /savedDraft\.price/);
  assert.match(market, /Черновик восстановлен/);
  assert.match(market, /localStorage\.removeItem\(draftKey\)/);
});


test('communities are created through an authenticated RPC with a database-enforced admin bypass', async () => {
  const sql = await readFile(new URL('supabase/migrations/20270101065929_communities_and_admin_creation.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(sql, /alter table public\.communities enable row level security/);
  assert.match(sql, /alter table public\.community_members enable row level security/);
  assert.match(sql, /coalesce\(v_profile\.role,''\) <> 'admin'/);
  assert.match(sql, /public\.create_community/);
  assert.match(sql, /grant execute on function public\.create_community\(text,text,text,text\) to authenticated/);
  assert.match(market, /rpc\('create_community'/);
  assert.match(market, /auth\.isAdmin\|\|hasSubscription/);
  assert.match(market, /function renderCommunities/);
  assert.match(market, /rpc\('join_community'/);
});

test('public listing like count is aggregated without exposing favorite rows', async () => {
  const sql = await readFile(new URL('supabase/migrations/20270101070340_public_listing_like_counts.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(sql, /security definer/);
  assert.match(sql, /count\(\*\)::bigint/);
  assert.match(sql, /grant execute on function public\.get_listing_like_count\(uuid\) to anon, authenticated/);
  assert.match(market, /rpc\('get_listing_like_count'/);
});

test('privacy page, cookie consent and branded startup assets are shipped in the app shell', async () => {
  const page = await readFile(new URL('privacy-policy.html', root), 'utf8');
  const index = await readFile(new URL('index.html', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  const manifest = await readFile(new URL('manifest.webmanifest', root), 'utf8');
  assert.match(page, /id="cookies"/);
  assert.match(page, /openCookieSettings/);
  assert.match(auth, /showCookieBanner\(\);/);
  assert.match(index, /usta-startup-logo/);
  assert.match(manifest, /#173b72/);
  assert.match(sw, /usta-shell-v\d+/);
  assert.match(sw, /privacy-policy\.html/);
});


test('community feed includes group posts, channel announcements, comments and reactions with realtime refresh', async () => {
  const sql = await readFile(new URL('supabase/migrations/20270101110000_community_posts_comments_reactions.sql', root), 'utf8');
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const counters = await readFile(new URL('supabase/migrations/20270101113000_community_post_public_counters.sql', root), 'utf8');
  const realtime = await readFile(new URL('supabase/migrations/20270101114500_community_post_stats_realtime.sql', root), 'utf8');
  assert.match(sql, /create table public\.community_posts/);
  assert.match(sql, /create table public\.community_post_comments/);
  assert.match(sql, /create table public\.community_post_reactions/);
  assert.match(sql, /Members can post in groups and owners can post in channels/);
  assert.match(sql, /Group members can comment/);
  assert.match(sql, /alter publication supabase_realtime add table public\.community_posts/);
  assert.match(market, /async function renderCommunity/);
  assert.match(market, /function openCommunity/);
  assert.match(sql, /community_post_reactions/);
  assert.match(market, /from\('community_post_stats'\)/);
  assert.match(counters, /private\.sync_community_post_stats/);
  assert.match(counters, /create table public\.community_post_stats/);
  assert.match(realtime, /alter publication supabase_realtime add table public\.community_post_stats/);
  assert.match(market, /community_posts/);
  assert.match(market, /community_post_comments/);
  assert.match(market, /community_post_reactions/);
  assert.match(market, /community\/\'\+encodeURIComponent\(currentCommunityId\)/);
  assert.match(market, /usta-community-\W/);
});

test('custom categories are shared and listing cards in My are portrait-first', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const css = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101120000_custom_categories.sql', root), 'utf8');
  assert.match(market, /from\('custom_categories'\)/);
  assert.match(market, /categoryValue = 'custom:' \+ savedCategory\.id/);
  assert.match(market, /function categoryOptions/);
  assert.match(migration, /custom_categories_public_read/);
  assert.match(migration, /custom_categories_authenticated_insert/);
  assert.match(css, /usta-mine-listing[^}]*display:flex[^}]*flex-direction:column/s);
  assert.match(css, /aspect-ratio:4\/5/);
  assert.match(css, /usta-bottom-nav[^}]*backdrop-filter:none/s);
});

test('admin dashboard exposes daily traffic, popular routes and recent activity', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101140000_admin_dashboard_activity_details.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-reference-redesign.css', root), 'utf8');
  assert.match(market, /visits_by_day/);
  assert.match(market, /top_routes/);
  assert.match(market, /recent_activity/);
  assert.match(migration, /visits_by_day/);
  assert.match(migration, /Недостаточно прав/);
  assert.match(styles, /\.usta-admin-chart/);
});


test('Instagram post actions, video uploads and random public IDs are wired', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701010002_random_public_listing_ids.sql', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(market, /usta-post-actions/);
  assert.match(market, /get_listing_like_count/);
  assert.match(market, /shareListing\(item\)/);
  assert.match(market, /video\/mp4,video\/webm/);
  assert.match(market, /isVideoMedia/);
  assert.match(migration, /generate_listing_public_id/);
  assert.match(migration, /random\(\)/);
  assert.doesNotMatch(html, /data-header-route="favorites"/);
});


test('profile editing, avatar uploads and Instagram post author actions are wired', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101150000_profile_edit_avatar_storage.sql', root), 'utf8');
  assert.match(market, /Редактировать профиль/);
  assert.match(market, /profiles'\)\.update\(\{full_name:cleanName,username:handle\}/);
  assert.match(market, /storage\.from\('usta-avatars'\)/);
  assert.match(market, /Добавить историю/);
  assert.match(market, /\['camera','Добавить историю','add-story'\]/);
  assert.match(market, /usta-post-author/);
  assert.match(market, /usta-detail-like/);
  assert.match(market, /innerHTML:'♡'/);
  assert.doesNotMatch(market, /♥ Нравится|♡ Нравится/);
  assert.match(auth, /refreshProfile: loadProfile/);
  assert.match(migration, /profiles_username_lower_uidx/);
  assert.match(migration, /usta-avatars/);
});


test('custom categories are shared, visible in all sections and update live', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101160000_custom_categories_realtime.sql', root), 'utf8');
  assert.match(market, /table:'custom_categories'/);
  assert.match(market, /usta-shared-custom-categories/);
  assert.match(market, /categoryOptions\('catalog'\),\.\.\.categoryOptions\('services'\)/);
  assert.match(market, /key\.startsWith\('custom:'\)/);
  assert.match(market, /customCategories=refreshed\.data\|\|\[\]/);
  assert.match(migration, /alter publication supabase_realtime add table public\.custom_categories/i);
});

test('profile hides internal access labels and keeps owner controls', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(market, /permanentAdmin\?'Администратор'/);
  assert.doesNotMatch(market, /Доступ USTA/);
  assert.match(market, /editListingPrice/);
  assert.match(market, /usta-owner-action/);
});


test('gallery-first listing uploads accept videos and stories can be video', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101170000_video_stories_gallery.sql', root), 'utf8');
  assert.match(market, /usta-youtube-upload/);
  assert.match(market, /accept:'image\/jpeg,image\/png,image\/webp,video\/mp4,video\/webm,video\/quicktime,video\/x-m4v',multiple:true/);
  assert.match(market, /function renderSearch\(\)/);
  assert.match(market, /else if \(route === 'search'\) renderSearch\(\)/);
  assert.match(market, /Поиск публикаций/);
  assert.match(market, /isVideoMedia\(story\.media_url\)\?el\('video'/);
  assert.match(market, /video\/quicktime/);
  assert.match(migration, /update storage\.buckets[\s\S]*where id='usta-stories'/);
  assert.match(migration, /video\/x-m4v/);
});

test('profile avatar has no plus badge and still opens the two media actions', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.doesNotMatch(market, /usta-profile-avatar-edit/);
  assert.match(market, /Добавить фото профиля/);
  assert.match(market, /Добавить историю/);
  assert.match(market, /showProfileMediaMenu\(\)/);
});


test('Instagram-style direct messages, profile actions, and instant likes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101180000_instagram_messages_community_media.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-social.css', root), 'utf8');
  assert.match(market, /get_or_create_direct_conversation/);
  assert.match(market, /startDirectConversation\(targetId\)/);
  assert.match(market, /usta-message-search/);
  assert.match(market, /usta-conversation-avatar/);
  assert.match(market, /const appendMessage=async/);
  assert.match(market, /like\.textContent='♥ '/);
  assert.doesNotMatch(market, /if \(route === 'favorites'\) renderFavorites\(\);[\s\S]*?else renderHome\(\);/);
  assert.match(market, /textContent:'Сообщение'/);
  assert.match(market, /textContent:isFollowing\?'Вы подписаны':'Подписаться'/);
  assert.match(market, /showCommunityCreationMenu/);
  assert.match(market, /media_paths:paths/);
  assert.match(market, /createSignedUrl\(path,3600\)/);
  assert.match(migration, /get_or_create_direct_conversation/);
  assert.match(migration, /conversations_direct_pair_uidx/);
  assert.match(migration, /community-media/);
  assert.match(migration, /add column if not exists media_paths/);
  assert.match(styles, /usta-message-search/);
  assert.match(styles, /usta-story-ring\.is-viewed/);
  assert.match(styles, /translateY\(2px\)/);
});

test('stories use colored unseen rings and gray viewed rings; admins bypass subscription', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/20270101130000_instagram_stories_admin_analytics.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-social.css', root), 'utf8');
  assert.match(market, /storyWasViewed/);
  assert.match(market, /markStoryViewed/);
  assert.match(market, /profile\.role==='admin'\|\|/);
  assert.match(migration, /p\.role='admin' or p\.subscription_expires_at>now\(\)/);
  assert.match(styles, /background:#f5c400/);
  assert.match(styles, /background:#b8c0ca/);
});


test('Instagram stories have age labels, camera capture and a gallery fallback', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-social.css', root), 'utf8');
  assert.match(market, /function storyAge\(/);
  assert.match(market, /navigator\.mediaDevices\?\.getUserMedia/);
  assert.match(market, /facingMode:\{ideal:facing\}/);
  assert.match(market, /openStoryViewer\(story,/);
  assert.match(market, /usta-camera-shutter/);
  assert.match(styles, /usta-camera-overlay/);
});

test('listing contact and copy/share actions are placed before title and price', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const open = market.slice(market.indexOf('async function openListing'), market.indexOf('function openPayment'));
  assert.ok(open.indexOf('listingTools,') < open.indexOf("textContent: item.title"));
  assert.ok(open.indexOf('Написать в USTA') < open.indexOf("textContent: item.title"));
  assert.doesNotMatch(open, /usta-detail-message-standalone.*info\.append/);
});

test('plus create menu opens publication, story and community choices', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.match(index, /data-bottom-create/);
  assert.match(market, /function showCreateMenu\(\)/);
  assert.match(market, /История/);
  assert.match(market, /Публикация/);
});

test('listing media picker supports replace, remove, reorder and multiple additions', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /let selectedMediaFiles=\[\]/);
  assert.match(market, /moveSelectedMedia/);
  assert.match(market, /Заменить файл/);
  assert.match(market, /Удалить файл/);
  assert.match(market, /const selectedPhotos=selectedMediaFiles\.slice\(0,10\)/);
});
test('listing media galleries use fixed 9:16 frames and contain original media without stretching', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const listingCard = market.slice(market.indexOf('function listingCard(item)'), market.indexOf('function compactCount'));
  assert.match(listingCard, /frame\.style\.aspectRatio='9 \/ 16'/);
  assert.match(styles, /\.usta-card-gallery-track\{[^}]*overflow-x:auto/s);
  assert.match(styles, /\.usta-card-gallery-frame[\s\S]*?aspect-ratio:9\/16!important/);
  assert.match(styles, /object-fit:contain!important/);
});
test('all dynamically created input text stays visible in light and dark themes', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(styles, /#app input:not\(\[type=file\]\)/);
  assert.match(styles, /-webkit-text-fill-color:#f4f7fb!important/);
});


test('listing actions copy ID by tapping the ID, share inline, and provide a dedicated message action; Russian only', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const tools = market.slice(market.indexOf('const listingTools='), market.indexOf("info.append(", market.indexOf('const listingTools=')));
  assert.match(tools, /usta-listing-id/);
  assert.match(tools, /copyText\(String\(item.public_id\)/);
  assert.match(tools, /Поделиться/);
  assert.doesNotMatch(tools, /Скопировать ID/);
  assert.match(market, /usta-detail-message-standalone/);
  assert.match(market, /startConversation\(item\)/);
  assert.match(market, /currentLanguage='ru'/);
  assert.doesNotMatch(market, /const languagePicker=/);
  assert.match(styles, /\.usta-listing-tools\{display:flex!important/);
  assert.match(styles, /\.usta-listing-copy-button/);
});


test('active bottom navigation highlights only the icon glyph without a filled tile in light or dark mode', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(styles, /v50: active bottom navigation highlights the glyph only/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-item:not\(\.usta-bottom-create\)\.is-active\{color:#f5c400!important\}/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-item:not\(\.usta-bottom-create\)\.is-active\{[\s\S]*?background:transparent!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-item:not\(\.usta-bottom-create\)\.is-active\{background:transparent!important;color:#f5c400!important\}/);
  assert.match(styles, /data-bottom-route="home"\]\.is-active \.usta-bottom-icon svg path:first-child/);
});


test('selected listing media can be reordered by holding its position handle and dragging', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /reorderTimer=setTimeout\([\s\S]*?360\)/);
  assert.match(market, /document\.elementFromPoint\(e\.clientX,e\.clientY\)/);
  assert.match(market, /selectedMediaFiles\.splice\(targetIndex,0,moving\)/);
  assert.match(market, /selectedMediaPositions\.splice\(targetIndex,0,movingPosition\)/);
  assert.match(market, /photoPreview\.classList\.add\('is-reordering'\)/);
  assert.match(styles, /\.usta-upload-crop-frame[\s\S]*?touch-action:none!important/);
});

test('search discovery shows existing active publications before a query and monochrome controls', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const search = market.slice(market.indexOf('function renderSearch'), market.indexOf('function renderNeeds'));
  assert.match(search, /Популярные публикации/);
  assert.match(search, /\.slice\(0,12\)/);
  assert.match(search, /matches\.map\(listingCard\)/);
  assert.match(search, /Ничего не найдено/);
  assert.match(styles, /v50: neutral monochrome controls/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-create[\s\S]*?background:#171717!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-create[\s\S]*?background:#f2f2f2!important/);
});


test('create button stays circular and yellow, with install/update controls and profile spacing', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /Скачать приложение/);
  assert.match(market, /Обновить приложение/);
  assert.match(market, /function installUstaApp/);
  assert.match(market, /function updateUstaApp/);
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-create[\s\S]*?border-radius:50%!important/);
  assert.match(styles, /background:#f6d54a!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-create svg\{stroke:#fff!important\}/);
  assert.match(styles, /\.usta-profile-edit-button[\s\S]*?width:80%!important/);
  assert.match(styles, /margin:0 0 5px 10%!important/);
});

test('mobile form fields stay editable and camera permission errors explain recovery', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /Закройте другие всплывающие окна/);
  assert.match(styles, /\.usta-create-form input[\s\S]*?user-select:text!important/);
});


test('search has visual categories and individually removable recent queries', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-search-category-grid/);
  assert.match(market, /usta-search-history-remove/);
  assert.match(market, /usta-search-history/);
  assert.match(styles, /\.usta-search-category-card/);
});

test('listing media supports full-fit feed display and zoomable swipe gallery', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /openListingMediaViewer/);
  assert.match(market, /usta-media-lightbox-dots/);
  assert.match(styles, /object-fit:contain!important/);
  assert.match(styles, /\.usta-media-lightbox-stage/);
});

test('listing share includes chats, communities and external share services', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  for (const text of ['conversation_messages','community_posts','community_members','wa.me','t.me/share/url','instagram.com']) assert.ok(market.includes(text), 'missing share destination: '+text);
  assert.match(styles, /\.usta-share-sheet/);
  assert.match(styles, /\.usta-share-targets/);
});

test('create glyph has dark contrast in light theme and white contrast in dark theme', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(styles, /\.usta-bottom-nav>\.usta-bottom-create svg[\s\S]*?stroke:#17212f!important/);
  assert.match(styles, /html\.usta-dark \.usta-bottom-nav>\.usta-bottom-create svg[\s\S]*?stroke:#fff!important/);
});


test('listing upload preview uses a draggable 9:16 media frame and percentage offsets', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-upload-crop-frame/);
  assert.match(market, /selectedMediaPositions/);
  assert.match(market, /photo_positions:selectedPositions/);
  assert.match(market, /setProperty\('--usta-media-x'/);
  assert.match(market, /setProperty\('--usta-media-y'/);
  assert.match(styles, /aspect-ratio:9\/16!important/);
  assert.match(styles, /touch-action:none!important/);
  assert.match(styles, /object-fit:contain!important/);
});

test('listing card and detail preserve media offsets from the listing record', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  assert.match(market, /item\.photoPositions&&item\.photoPositions\[index\]/);
  assert.match(market, /item\.photoPositions&&item\.photoPositions\[index\]/);
  assert.match(auth, /photo_positions: Array\.isArray\(ad\.photoPositions\)/);
  assert.match(auth, /photoPositions: Array\.isArray\(row\.photo_positions\)/);
});

test('database migration adds JSONB offsets for listing media', async () => {
  const sql = await readFile(new URL('supabase/migrations/202701020001_listing_media_positions.sql', root), 'utf8');
  assert.match(sql, /add column if not exists photo_positions jsonb not null default '\[\]'::jsonb/i);
});

test('application refresh uses a refresh icon and waits for the service worker', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  assert.match(market, /usta-app-refresh-mark/);
  assert.match(market, /controllerchange/);
  assert.match(html, /updateViaCache:"none"/);
  assert.match(sw, /usta-shell-v75/);
  assert.match(sw, /cache: "no-store"/);
});


test('v56 fixes active icon fills, horizontal media swipes, sun glow, profile covers, community writing and like tap halo', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const profile = market.slice(market.indexOf('async function renderProfile'), market.indexOf('async function installUstaApp'));
  const community = market.slice(market.indexOf('async function renderCommunity'), market.indexOf('async function renderMessages'));
  assert.match(styles, /data-bottom-route="home"\]\.is-active \.usta-bottom-icon svg path/);
  assert.match(styles, /data-theme-choice="light"[\s\S]*?drop-shadow/);
  assert.match(styles, /\.usta-card-gallery-track,[\s\S]*?scroll-snap-type:x mandatory/);
  assert.match(styles, /\.usta-profile-page \.usta-profile-post[\s\S]*?aspect-ratio:9\/16/);
  assert.match(styles, /\.usta-profile-page \.usta-profile-post img,[\s\S]*?object-fit:contain/);
  assert.match(styles, /\.usta-post-like:active[\s\S]*?background:transparent!important/);
  assert.match(market, /usta-community-write-button/);
  assert.match(community, /const target=feed\.querySelector\('\.usta-instagram-composer textarea'\)/);
  assert.match(profile, /item\.photoPositions&&item\.photoPositions\[0\]/);
  assert.match(market, /searchParams\.set\('v','62'\)/);
});


test('v60 navigation icons fill solidly with theme-aware contrast and no clip-path wave', async () => {
  const index = await readFile(new URL('index.html', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.doesNotMatch(index, /clipPath|usta-nav-liquid/);
  assert.doesNotMatch(styles, /sin\(/);
  assert.match(styles, /is-active[^]*?fill:currentColor!important/);
  assert.match(styles, /--usta-nav-cutout:#fff/);
  assert.match(styles, /--usta-nav-cutout:#101318/);
});


test('v58 update button is manual-only and disabled when no waiting worker exists', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  assert.match(market, /checkUstaAppUpdate/);
  assert.match(market, /setUpdateButtonAvailability\(button,!!registration\.waiting/);
  assert.match(market, /Новых обновлений нет/);
  assert.match(market, /registration\.waiting\.postMessage\(\{type:'SKIP_WAITING'\}\)/);
  assert.doesNotMatch(sw, /install[^]*?skipWaiting\(\)/);
});
test('v58 home feed galleries support pointer swipe and media stays fully contained', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /function attachHorizontalMediaSwipe/);
  assert.match(market, /pointermove/);
  assert.match(market, /attachHorizontalMediaSwipe\(track/);
  assert.match(styles, /\.usta-pro-feed \.usta-card-gallery-frame>video[\s\S]*?object-fit:contain!important/);
  assert.match(styles, /\.usta-pro-feed \.usta-card-gallery-frame:not\(\.is-video\)>img[\s\S]*?object-fit:contain!important/);
  assert.match(styles, /\.usta-community-media-frame img,.usta-community-media-frame video[\s\S]*?object-fit:contain!important/);
});
test('v58 profile engagement is one bottom row with likes left and views right', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /usta-profile-post-stats/);
  assert.match(styles, /usta-profile-post-stats[\s\S]*?justify-content:space-between/);
});
test('v58 community profile photos use owner-only updates and compact headers', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020002_community_avatar_path.sql', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /uploadCommunityAvatar/);
  assert.match(market, /avatar_path/);
  assert.match(market, /usta-community-avatar-input/);
  assert.match(styles, /usta-community-feed-heading\.usta-telegram-community-header[\s\S]*?min-height:54px/);
  assert.match(migration, /create policy "Community owners can update avatar path"/);
  assert.match(migration, /storage\.objects\.name/);
});


test('v59 media swipes use touch and pointer handlers without cancelling vertical page scroll', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const swipe = market.slice(market.indexOf('function attachHorizontalMediaSwipe'), market.indexOf('function listingCard'));
  assert.match(swipe, /pointerdown/);
  assert.match(swipe, /pointermove/);
  assert.doesNotMatch(swipe, /touchstart|touchmove/);
  assert.match(swipe, /native horizontal scrolling/);
  assert.match(swipe, /track\.scrollLeft=pointer\.left-dx/);
  assert.match(swipe, /event\.pointerType==='touch'/);
  assert.match(styles, /\.usta-card-gallery-track,\.usta-community-post-track[\s\S]*?touch-action:pan-x pan-y!important/);
});

test('v59 story likes, notifications, and story navigation are wired to persistent database tables', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020003_story_likes_notifications.sql', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  for (const value of ['user_story_likes','user_notifications','story_like','story_comment','follow','openNotifications','startNotificationUpdates','pointerup']) assert.ok(market.includes(value), 'missing '+value);
  assert.match(html, /data-notifications/);
  assert.match(migration, /usta_notify_story_like/);
  assert.match(migration, /usta_notify_story_comment/);
  assert.match(migration, /usta_notify_follow/);
});


test('v60 auth supports email and username sign-in, strong passwords, Google and field-level errors', async () => {
  const auth = await readFile(new URL('usta-auth.js', root), 'utf8');
  const edge = await readFile(new URL('supabase/functions/username-login/index.ts', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020004_username_login_chat_attachments.sql', root), 'utf8');
  assert.match(auth, /functions\/v1\/username-login/);
  assert.match(auth, /setSession\(\{access_token:result\.access_token,refresh_token:result\.refresh_token\}\)/);
  assert.match(auth, /strongPassword=value=>/);
  assert.match(auth, /is-invalid/);
  assert.match(auth, /Войти с Google/);
  assert.match(auth, /Войти с email/);
  assert.doesNotMatch(auth, /gmailView|Войти через Gmail/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /Неверное имя пользователя или пароль/);
  assert.match(migration, /profiles_username_lower_uidx/);
});

test('v60 direct chats and communities support voice, media, location, and Telegram-style message views', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020004_username_login_chat_attachments.sql', root), 'utf8');
  assert.match(market, /usta-chat-attachment-audio/);
  assert.match(market, /usta-chat-attach-menu/);
  assert.match(market, /Отменить отправку/);
  assert.match(market, /uploadPrivateChatFile/);
  assert.match(market, /downloadPrivateChatFile/);
  assert.doesNotMatch(market, /createSignedUrl\(message\.media_path/);
  assert.match(market, /controller\?\.abort\(\)/);
  assert.match(market, /media_name/);
  assert.match(market, /geolocation\.getCurrentPosition/);
  assert.match(market, /media_types:mediaTypes/);
  assert.match(market, /media_path:mediaPath/);
  assert.match(market, /route='messages';currentConversationId=conversation\.id/);
  assert.match(styles, /usta-telegram-chat/);
  assert.match(styles, /is-group-chat/);
  assert.match(migration, /chat-media/);
  assert.match(migration, /latitude double precision/);
});

test('v60 notifications are rendered as a dedicated route rather than a modal', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /route='notifications';/);
  assert.match(market, /async function renderNotificationsPage/);
  assert.match(market, /route === 'notifications'/);
  assert.match(styles, /usta-notifications-page/);
  assert.doesNotMatch(market, /usta-notifications-backdrop/);
});


test('v61 story replies are sent to a direct conversation and story comment UI is removed', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const story = market.slice(market.indexOf('async function openStoryViewer'), market.indexOf('function renderLoadingSkeleton'));
  assert.match(story, /startDirectConversation\(story\.user_id\)/);
  assert.match(story, /from\('conversation_messages'\)\.insert/);
  assert.match(story, /usta-story-chat-reply-form/);
  assert.doesNotMatch(story, /user_story_comments|usta-story-comment-list|Комментарии/);
});

test('v61 listing media is displayed after listing information and profile listing views are hidden', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /detail\.append\(photo, info\)/);
  const profile = market.slice(market.indexOf('async function renderProfile'), market.indexOf('async function installUstaApp'));
  assert.doesNotMatch(profile, /usta-profile-post-meta is-views/);
});

test('v61 confirms sign-out and styles viewed story rings yellow', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /confirm\('Выйти из аккаунта\?'/);
  assert.match(styles, /\.usta-story-ring\.is-viewed\{border:3px solid #f5c400/);
});


test('v62 removes upload helper copy and keeps listing media above details', async () => {
 const market=await readFile(new URL('usta-market.js',root),'utf8');
 assert.doesNotMatch(market,/Сначала добавьте медиа, затем заполните название и детали/);
 assert.match(market,/detail\.append\(photo, info\)/);
});

test('v62 active navigation icons remain dark in light theme and sun/moon have distinct glow', async () => {
 const styles=await readFile(new URL('usta-v38-glass-social.css',root),'utf8');
 assert.match(styles,/html:not\(\.usta-dark\) \.usta-bottom-nav \.usta-bottom-item\.is-active[^]*?color:#17212f!important/);
 assert.match(styles,/data-theme-choice="light"\] svg\{filter:drop-shadow/);
 assert.match(styles,/data-theme-choice="dark"\] svg\{filter:drop-shadow/);
});


test('v64 listing detail offers in-app chat under WhatsApp and avoids self-chat', async () => {
 const market=await readFile(new URL('usta-market.js',root),'utf8');
 assert.match(market,/textContent:isOwnListing\?'Это ваше объявление':'Написать в Usta'/);
 assert.match(market,/startConversation\(item\)/);
 assert.match(market,/M20 11\.5a7\.5 7\.5 0 0 1-7\.5 7\.5H6/);
 assert.match(market,/M20\.52 3\.48A11\.8 11\.8 0 0 0 1\.9 17\.7/);
});

test('v64 WhatsApp, owner actions, heart fill and active theme glow have dedicated styles', async () => {
 const styles=await readFile(new URL('usta-v38-glass-social.css',root),'utf8');
 assert.match(styles,/background:#25D366!important/);
 assert.match(styles,/color:#fff!important/);
 assert.match(styles,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(styles,/\.usta-detail-like\.is-liked svg path\{fill:#e5484d!important/);
 assert.match(styles,/\.usta-drawer-theme-button\.is-active\[data-theme-choice="light"\] svg\{filter:drop-shadow/);
 assert.match(styles,/\.usta-drawer-theme-button\.is-active\[data-theme-choice="dark"\] svg\{filter:drop-shadow/);
});

test('v65 listing galleries use native horizontal touch scrolling in feed and detail with aligned media positions', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const detail = market.slice(market.indexOf('async function openListing(item)'), market.indexOf('async function installUstaApp'));
  assert.match(detail, /usta-detail-gallery-track/);
  assert.match(detail, /attachHorizontalMediaSwipe\(track/);
  assert.match(detail, /setProperty/);
  assert.match(detail, /--usta-media-x/);
  assert.match(styles, /\.usta-card-gallery-track,\.usta-community-post-track\{[\s\S]*?touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail-gallery-frame>img,\.usta-detail-gallery-frame>video[\s\S]*?object-fit:contain!important/);
});

test('v65 direct and community chats support attachment menu, author cancellation and participant-only storage', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const migration = await readFile(new URL('supabase/migrations/202701020005_chat_message_cancellation_and_files.sql', root), 'utf8');
  assert.match(market, /usta-chat-attach-menu/);
  assert.match(market, /chooseCommunityFiles\('Файл'/);
  assert.match(market, /media_names:mediaNames/);
  assert.match(market, /message\.media_type==='file'/);
  assert.match(market, /usta-community-chat-composer/);
  assert.match(market, /conversation_messages'\)\.delete\(\)\.eq\('id',message\.id\)/);
  assert.match(market, /community_posts'\)\.delete\(\)\.eq\('id',post\.id\)/);
  assert.match(styles, /\.usta-chat-mode \.usta-bottom-nav\{display:none!important\}/);
  assert.match(styles, /\.usta-chat-mode \.usta-community-page\.is-telegram-channel/);
  assert.match(styles, /\.usta-chat-input-field>textarea[\s\S]*?min-width:0!important/);
  assert.match(styles, /\.usta-chat-input-field>\.usta-chat-send[\s\S]*?width:44px!important/);
  assert.match(migration, /conversation_messages_sender_delete/);
  assert.match(migration, /community_media_member_read/);
  assert.match(migration, /chat_media_sender_delete/);
});


test('v66 listing likes update counts optimistically and reconcile without resetting existing likes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const toggle = market.slice(market.indexOf('async function toggleFavorite'), market.indexOf('function renderFavorites'));
  assert.match(toggle, /const previousCount = countNode \? Math\.max\(0,Number\(countNode\.dataset\.count\|\|0\)\) : 0/);
  assert.match(toggle, /countNode\.dataset\.count=String\(nextCount\)/);
  assert.match(toggle, /const countResult=await auth\.client\.rpc\('get_listing_like_count'/);
  assert.match(toggle, /if \(result\.error\)/);
  assert.match(market, /likeCount\.dataset\.count='0';likeCount\.dataset\.version='0'/);
  assert.match(market, /if\(Number\(likeCount\.dataset\.version\|\|0\)!==countVersion\)return/);
});


test('search provides live people/category/listing suggestions and a round submit control', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-market.css', root), 'utf8');
  assert.match(market, /public_profiles.*username\.ilike/);
  assert.match(market, /Пользователи/);
  assert.match(market, /Категории/);
  assert.match(market, /Объявления/);
  assert.match(market, /usta-search-round-button/);
  assert.match(market, /addEventListener\('input'/);
  assert.match(styles, /\.usta-search-round-button/);
});


test('v68 restores document scrolling and keeps listing/profile media uncropped', async () => {
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(styles, /html,body\{[\s\S]*overflow-y:auto!important/);
  assert.match(styles, /#app\{[\s\S]*overflow:visible!important/);
  assert.match(styles, /\.usta-detail-gallery-frame>img[\s\S]*object-fit:contain!important/);
  assert.match(styles, /\.usta-profile-page \.usta-profile-post img[\s\S]*object-fit:contain!important/);
  assert.match(html, /usta-v38-glass-social\.css\?v=75/);
});


test('v69 home search remains editable and opens the live searchable page on submit', async () => {
  const source = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(source, /input\.addEventListener\('input'/);
  assert.doesNotMatch(source, /input\.addEventListener\('focus',[\s\S]*route = 'search'/);
  assert.match(source, /form\.onsubmit = event => \{ event\.preventDefault\(\); search = input\.value\.trim\(\); route = 'search'/);
  assert.match(source, /Поиск публикаций, пользователей и категорий/);
  assert.match(styles, /usta-pro-search-panel \.usta-search input[\s\S]*pointer-events:auto!important/);
  assert.match(html, /usta-market\.js\?v=75/);
});


test('v70 listing gallery keeps a measurable media frame and supports horizontal touch swipes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(market, /photo\.classList\.add\('has-gallery'\)/);
  assert.match(styles, /\.usta-detail>\.usta-detail-photo\.has-gallery[\s\S]*height:min\(66svh,620px\)!important/);
  assert.match(styles, /\.usta-detail-gallery-track,[\s\S]*?touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail>\.usta-detail-photo\.has-gallery>\.usta-detail-gallery-track[\s\S]*overflow-x:auto!important/);
  assert.match(html, /usta-market\.js\?v=75/);
});


test('drawer theme selector uses animated sun and moon controls and persists selected theme', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.match(market, /usta-theme-orbit/);
  assert.match(market, /ustaSunGlow/);
  assert.match(market, /ustaMoonGlow/);
  assert.match(market, /drawThemeOrbs/);
  assert.match(market, /localStorage\.setItem\('usta-theme'/);
  assert.match(styles, /usta-orb-shine/);
  assert.match(index, /usta-market\.js\?v=75/);
});


test('theme orbs are initialized only after the drawer controls are attached', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  assert.match(market, /content\.append\(menu,settings\);\s*setTheme\(document\.documentElement\.classList\.contains\('usta-dark'\)\);/);
  assert.doesNotMatch(market, /appearance\.append\(orbit\);\s*setTheme\(/);
});


test('listing gallery supports horizontal touch and pointer swipes while preserving vertical page scroll', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  assert.match(market, /event\.pointerType==='touch'/);
  assert.match(market, /pointer\.horizontal=true/);
  assert.match(market, /track\.scrollLeft=pointer\.left-dx/);
  assert.match(market, /track\.style\.touchAction='pan-x pan-y'/);
  assert.match(styles, /v73 — top-positioned sun\/moon and reliable pointer-driven media swipes/);
  assert.match(styles, /\.usta-detail-gallery-track,[\s\S]*?touch-action:pan-y!important/);
});

test('theme selector keeps sun and moon as separate visible controls', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const draw = market.slice(market.indexOf('function drawThemeOrbs'), market.indexOf('function setTheme'));
  assert.ok(draw.includes('button.dataset.themeChoice'));
  assert.match(draw, /'28%'/);
  assert.match(draw, /'72%'/);
  assert.ok(draw.includes("button.style.opacity='1'"));
  assert.ok(!draw.includes('scale(') && !draw.includes('x:-4') && !draw.includes('.24') && !draw.includes('.38'));
});


test('v74 keeps homepage search editable and uses touch listeners for horizontal galleries', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const hero = market.slice(market.indexOf('function hero()'), market.indexOf('async function loadHomeStories'));
  const swipe = market.slice(market.indexOf('function attachHorizontalMediaSwipe'), market.indexOf('function listingCard'));
  assert.match(hero, /input\.addEventListener\('input'/);
  assert.doesNotMatch(hero, /input\.addEventListener\('focus'[\s\S]*?route = 'search'/);
  assert.doesNotMatch(swipe, /touchstart|touchmove/);
  assert.match(swipe, /Touch is handled by the browser's native horizontal scrolling/);
  assert.match(swipe, /event\.pointerType==='touch'/);
  assert.match(styles, /v75 — native touch gallery scrolling and two separate theme controls/);
  assert.match(styles, /overflow-y:auto!important/);
  assert.match(styles, /object-fit:contain!important/);
});


test('v75 galleries use native horizontal touch scrolling rather than custom touch interception', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const swipe = market.slice(market.indexOf('function attachHorizontalMediaSwipe'), market.indexOf('function listingCard'));
  assert.match(swipe, /touchAction='pan-x pan-y'/);
  assert.match(swipe, /native horizontal scrolling/);
  assert.doesNotMatch(swipe, /addEventListener\('touchmove'/);
  assert.match(styles, /\.usta-detail-gallery-track,[\s\S]*?touch-action:pan-x pan-y!important/);
  assert.match(styles, /\.usta-detail-gallery-track img,[\s\S]*?touch-action:pan-x pan-y!important/);
});

test('v75 sun and moon remain separately visible side by side in both themes', async () => {
  const market = await readFile(new URL('usta-market.js', root), 'utf8');
  const styles = await readFile(new URL('usta-v38-glass-social.css', root), 'utf8');
  const draw = market.slice(market.indexOf('function drawThemeOrbs'), market.indexOf('function setTheme'));
  assert.match(draw, /data-theme-choice==='light'\?'28%'\s*:\s*'72%'/);
  assert.ok(draw.includes("button.style.opacity='1'"));
  assert.ok(!draw.includes('scale(') && !draw.includes('x:-4') && !draw.includes('.24') && !draw.includes('.38'));
  assert.match(styles, /\.usta-theme-orb\[data-theme-choice="light"\]\{left:28%!important\}/);
  assert.match(styles, /\.usta-theme-orb\[data-theme-choice="dark"\]\{left:72%!important\}/);
});
