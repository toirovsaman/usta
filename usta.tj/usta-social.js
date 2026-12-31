(function () {
  'use strict';
  const auth = () => window.USTA_AUTH;
  const client = () => auth() && auth().client;
  const publicClient = () => auth() && auth().publicClient;
  const userId = () => auth() && auth().session && auth().session.user.id;
  const node = (tag, props = {}, ...children) => {
    const item = document.createElement(tag);
    Object.assign(item, props);
    children.forEach(child => { if (child) item.append(child); });
    return item;
  };
  const notify = message => {
    const toast = document.getElementById('toast');
    if (toast) { toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2800); }
  };
  async function countFor(column, id) {
    const { count, error } = await client().from('user_follows').select('follower_id', { count: 'exact', head: true }).eq(column, id);
    return error ? 0 : (count || 0);
  }
  async function followButton(profile, following) {
    const button = node('button', { type: 'button', className: 'usta-social-follow' + (following ? ' is-following' : ''), textContent: following ? 'Вы подписаны' : 'Подписаться' });
    button.onclick = async () => {
      button.disabled = true;
      const result = following
        ? await client().from('user_follows').delete().eq('follower_id', userId()).eq('followed_id', profile.id)
        : await client().from('user_follows').insert({ follower_id: userId(), followed_id: profile.id });
      button.disabled = false;
      if (result.error) { notify(result.error.message || 'Не удалось изменить подписку'); return; }
      following = !following;
      button.textContent = following ? 'Вы подписаны' : 'Подписаться';
      button.classList.toggle('is-following', following);
      const profilePanel = document.querySelector('.usta-profile-page');
      const socialPanel = profilePanel && profilePanel.querySelector('.usta-social-panel');
      if (socialPanel) socialPanel.remove();
      if (profilePanel) profilePanel.dataset.socialReady = '0';
      await renderSocialPanel();
    };
    return button;
  }
  async function renderSocialPanel() {
    const panel = document.querySelector('.usta-profile-page');
    if (!panel || panel.dataset.socialReady === '1') return;
    const id = userId(), db = client();
    const profilesDb = publicClient() || db;
    if (!id || !db || !profilesDb) return;
    panel.dataset.socialReady = '1';
    const section = node('section', { className: 'usta-social-panel' });
    section.append(node('h2', { textContent: 'Сообщество' }));
    const followersValue = node('strong', { textContent: '…' });
    followersValue.setAttribute('data-stat', 'followers');
    const followingValue = node('strong', { textContent: '…' });
    followingValue.setAttribute('data-stat', 'following');
    const stats = node('div', { className: 'usta-social-stats' },
      node('div', {}, followersValue, node('span', { textContent: 'Подписчики' })),
      node('div', {}, followingValue, node('span', { textContent: 'Подписки' }))
    );
    section.append(stats);
    const searchForm = node('form', { className: 'usta-social-search' });
    const searchInput = node('input', { type: 'search', placeholder: 'Найти пользователя по имени или @username', maxlength: 60, autocomplete: 'off' });
    const searchButton = node('button', { type: 'submit', className: 'usta-primary-button', textContent: 'Найти' });
    const results = node('div', { className: 'usta-social-results', 'aria-live': 'polite' });
    searchForm.append(searchInput, searchButton);
    searchForm.onsubmit = async event => {
      event.preventDefault();
      const term = searchInput.value.trim().replace(/[%,()]/g, ' ');
      if (term.length < 2) { notify('Введите минимум 2 символа'); return; }
      searchButton.disabled = true;
      results.replaceChildren(node('p', { className: 'usta-muted', textContent: 'Поиск…' }));
      const safe = term.replace(/^@/, '');
      const { data, error } = await profilesDb.from('public_profiles')
        .select('id,username,full_name,avatar_url')
        .or('username.ilike.%' + safe + '%,full_name.ilike.%' + safe + '%')
        .neq('id', id).limit(12);
      searchButton.disabled = false;
      results.replaceChildren();
      if (error) { results.append(node('p', { className: 'usta-muted', textContent: 'Поиск временно недоступен: ' + error.message })); return; }
      if (!data || !data.length) { results.append(node('p', { className: 'usta-muted', textContent: 'Пользователи не найдены.' })); return; }
      for (const profile of data) {
        const { data: relation } = await db.from('user_follows').select('follower_id').eq('follower_id', id).eq('followed_id', profile.id).maybeSingle();
        const avatar = profile.avatar_url
          ? node('img', { src: profile.avatar_url, alt: '', loading: 'lazy' })
          : node('span', { className: 'usta-social-avatar-fallback', textContent: (profile.full_name || profile.username || 'U').charAt(0).toUpperCase() });
        const row = node('article', { className: 'usta-social-user' },
          node('div', { className: 'usta-social-avatar' }, avatar),
          node('div', { className: 'usta-social-user-copy' },
            node('strong', { textContent: profile.full_name || profile.username || 'Пользователь USTA' }),
            node('span', { textContent: profile.username ? '@' + profile.username : 'Профиль USTA' })),
          await followButton(profile, !!relation)
        );
        results.append(row);
      }
    };
    section.append(searchForm, results);
    const followedTitle = node('h3', { textContent: 'Вы подписаны на' });
    const followedList = node('div', { className: 'usta-social-following' });
    section.append(followedTitle, followedList);
    panel.append(section);
    const [followers, following] = await Promise.all([countFor('followed_id', id), countFor('follower_id', id)]);
    stats.querySelector('[data-stat="followers"]').textContent = String(followers);
    stats.querySelector('[data-stat="following"]').textContent = String(following);
    const { data: edges, error } = await db.from('user_follows').select('followed_id').eq('follower_id', id).order('created_at', { ascending: false }).limit(8);
    if (!error && edges && edges.length) {
      const { data: people } = await profilesDb.from('public_profiles').select('id,username,full_name,avatar_url').in('id', edges.map(edge => edge.followed_id));
      (people || []).forEach(person => {
        followedList.append(node('div', { className: 'usta-social-following-item' },
          node('span', { textContent: person.full_name || (person.username ? '@' + person.username : 'Пользователь') }),
          node('button', { type: 'button', className: 'usta-social-unfollow', textContent: 'Отписаться', onclick: async event => {
            event.currentTarget.disabled = true;
            const { error: removeError } = await db.from('user_follows').delete().eq('follower_id', id).eq('followed_id', person.id);
            if (removeError) { notify(removeError.message); event.currentTarget.disabled = false; return; }
            const profilePanel = document.querySelector('.usta-profile-page');
            const socialPanel = profilePanel && profilePanel.querySelector('.usta-social-panel');
            if (socialPanel) socialPanel.remove();
            if (profilePanel) profilePanel.dataset.socialReady = '0';
            await renderSocialPanel();
          } })
        ));
      });
    } else followedList.append(node('p', { className: 'usta-muted', textContent: 'Пока нет подписок.' }));
  }
  function observeProfile() {
    const root = document.getElementById('app');
    if (!root || !window.MutationObserver) return;
    const observer = new MutationObserver(() => {
      const panel = root.querySelector('.usta-profile-page');
      if (panel && panel.dataset.socialReady !== '1' && userId() && client()) renderSocialPanel();
    });
    observer.observe(root, { childList: true, subtree: true });
    if (root.querySelector('.usta-profile-page')) renderSocialPanel();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observeProfile);
  else observeProfile();
})();