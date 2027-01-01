(function () {
  'use strict';
  const auth = () => window.USTA_AUTH;
  const client = () => auth() && auth().client;
  const userId = () => auth() && auth().session && auth().session.user.id;
  const node = (tag, props = {}, ...children) => {
    const item = document.createElement(tag);
    const translated={...props};
    ['textContent','placeholder','title','aria-label'].forEach(key=>{if(key in translated&&window.USTA_TRANSLATE)translated[key]=window.USTA_TRANSLATE(translated[key]);});
    Object.assign(item, translated);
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
    if (!id || !db) return;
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
    const followedTitle = node('h3', { textContent: 'Вы подписаны на' });
    const followedList = node('div', { className: 'usta-social-following' });
    section.append(followedTitle, followedList);
    panel.append(section);
    const [followers, following] = await Promise.all([countFor('followed_id', id), countFor('follower_id', id)]);
    stats.querySelector('[data-stat="followers"]').textContent = String(followers);
    stats.querySelector('[data-stat="following"]').textContent = String(following);
    const { data: edges, error } = await db.from('user_follows').select('followed_id').eq('follower_id', id).order('created_at', { ascending: false }).limit(8);
    if (!error && edges && edges.length) {
      const { data: people } = await db.from('public_profiles').select('id,username,full_name,avatar_url').in('id', edges.map(edge => edge.followed_id));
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
  // Profile counters and follow actions are rendered in the main Instagram-style profile header.
  // The former separate “Сообщество” panel is intentionally not mounted.
})();