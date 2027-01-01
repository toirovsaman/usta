(function () {
  'use strict';

  const config = window.USTA_SUPABASE_CONFIG || {};
  const POLICY_VERSION = '1.0';
  let client = null;
  let session = null;
  let profile = null;
  let authModal = null;

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const child of children) {
      if (child !== undefined && child !== null) node.append(child);
    }
    return node;
  }

  function text(textValue, cls) {
    return el('span', { textContent: textValue, className: cls || '' });
  }

  function messageFromError(error) {
    const message = (error && (error.message || error.error_description)) || '';
    if (/invalid login credentials|Invalid login credentials/i.test(message)) return 'Неверный Email или пароль.';
    if (/email not confirmed/i.test(message)) return 'Подтвердите Email по ссылке из письма.';
    if (/already registered|already been registered|User already registered/i.test(message)) return 'Пользователь с таким Email уже зарегистрирован.';
    if (/password/i.test(message) && /weak|characters/i.test(message)) return 'Пароль должен содержать минимум 8 символов и заглавную букву.';
    if (/rate limit/i.test(message)) return 'Слишком много попыток. Повторите позже.';
    if (/otp_expired|expired/i.test(message)) return 'Срок действия ссылки истёк. Запросите новую.';
    return 'Не удалось выполнить действие. Проверьте данные и подключение.';
  }

  function initClient() {
    if (!config.url || !config.anonKey) return null;
    if (!window.supabase || !window.supabase.createClient) return null;
    return window.supabase.createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  async function loadProfile() {
    if (!client || !session) { profile = null; return null; }
    const { data, error } = await client.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (!error) profile = data;
    return profile;
  }

  async function ensureProfile() {
    await loadProfile();
    if (!profile && session) {
      const metadata = session.user.user_metadata || {};
      await client.from('profiles').upsert({
        id: session.user.id,
        email: (session.user.email || '').toLowerCase(),
        username: metadata.username || (session.user.email || '').split('@')[0],
        full_name: metadata.full_name || metadata.name || '',
        avatar_url: metadata.avatar_url || metadata.picture || null
      }, { onConflict: 'id' });
      await loadProfile();
    }
  }

  function closeAuthModal() {
    if (authModal) authModal.remove();
    authModal = null;
  }

  function showAuthModal(mode = 'login') {
    closeAuthModal();
    const backdrop = el('div', { className: 'usta-modal-backdrop' });
    const card = el('div', { className: 'usta-auth-card g' });
    const title = el('h2', { textContent: mode === 'reset' ? 'Восстановление пароля' : 'Войти в USTA' });
    const subtitle = el('p', { className: 'usta-muted', textContent: 'Управляйте объявлениями и подпиской в одном аккаунте.' });
    const error = el('p', { className: 'usta-error' });
    error.setAttribute('aria-live', 'polite');
    const tabs = el('div', { className: 'usta-tabs' });

    function setMessage(textValue, success) {
      error.textContent = textValue;
      error.className = success ? 'usta-success' : 'usta-error';
    }

    function field(label, type = 'text', name = '') {
      const input = el('input', { type, name, autocomplete: type === 'password' ? 'current-password' : 'email' });
      input.placeholder = label;
      input.setAttribute('aria-label', label);
      return input;
    }

    function googleButton() {
      const button = el('button', { type: 'button', className: 'usta-google usta-full', textContent: 'Google' });
      button.onclick = async () => {
        if (!client) return setMessage('Supabase не настроен. Добавьте public URL и anon key.');
        const { error: oauthError } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: location.origin + location.pathname.replace(/admin\/?$/, '') }
        });
        if (oauthError) setMessage(messageFromError(oauthError), false);
      };
      return button;
    }

    if (!config.url || !config.anonKey) {
      card.append(title, subtitle, el('p', { className: 'usta-error', textContent: 'Авторизация пока не настроена: добавьте public Supabase URL и anon key в config.js.' }), el('button', { type: 'button', className: 'usta-full', textContent: 'Закрыть', onclick: closeAuthModal }));
      backdrop.append(card);
      document.body.append(backdrop);
      authModal = backdrop;
      return;
    }

    function gmailView() {
      card.replaceChildren(title,subtitle,tabs);
      const email=field('Ваш адрес Gmail','email','email'); email.placeholder='name@gmail.com'; email.autocomplete='email';
      const password=field('Пароль','password','password');
      const submit=el('button',{type:'button',className:'main usta-full',textContent:'Войти через Gmail'});
      submit.onclick=async()=>{
        if(!/@gmail\.com$/i.test(email.value.trim())) return setMessage('Введите адрес, заканчивающийся на @gmail.com.',false);
        if(!password.value) return setMessage('Введите пароль.',false);
        submit.disabled=true;
        const {error:loginError}=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value});
        submit.disabled=false;
        if(loginError) return setMessage(messageFromError(loginError),false);
        await ensureProfile(); closeAuthModal(); location.replace(location.origin+location.pathname.replace(/[^/]*$/,''));
      };
      card.append(email,password,submit,el('button',{type:'button',className:'usta-link usta-full',textContent:'Назад',onclick:loginView}),error);
    }

    function loginView() {
      card.replaceChildren(title, subtitle);
      const google = googleButton();
      const gmail = el('button',{type:'button',className:'usta-gmail usta-full',textContent:'Gmail',onclick:()=>gmailView()});
      card.append(tabs, google, gmail, el('div', { className: 'usta-divider', textContent: 'или Email' }));
      const email = field('Email', 'email', 'email');
      email.autocomplete = 'email';
      const password = field('Пароль', 'password', 'password');
      const forgot = el('button', { type: 'button', className: 'usta-link', textContent: 'Забыли пароль?' });
      forgot.onclick = () => resetView();
      const submit = el('button', { type: 'button', className: 'main usta-full', textContent: 'Войти' });
      submit.onclick = async () => {
        if (!email.value.trim() || !password.value) return setMessage('Введите Email и пароль.', false);
        submit.disabled = true;
        const { error: loginError } = await client.auth.signInWithPassword({ email: email.value.trim(), password: password.value });
        submit.disabled = false;
        if (loginError) return setMessage(messageFromError(loginError), false);
        await ensureProfile();
        closeAuthModal();
        location.href = location.origin + location.pathname.replace(/[^/]*$/, '');
      };
      card.append(email, password, forgot, submit, error);
      tabs.replaceChildren(
        el('button', { type: 'button', className: 'on', textContent: 'Вход' }),
        el('button', { type: 'button', textContent: 'Регистрация', onclick: registerView })
      );
      card.prepend(tabs);
    }

    function registerView() {
      card.replaceChildren(title, subtitle);
      const username = field('Имя пользователя');
      const email = field('Email', 'email');
      email.autocomplete = 'email';
      const password = field('Пароль', 'password');
      password.autocomplete = 'new-password';
      const confirm = field('Повторите пароль', 'password');
      confirm.autocomplete = 'new-password';
      const submit = el('button', { type: 'button', className: 'main usta-full', textContent: 'Создать аккаунт' });
      submit.onclick = async () => {
        const em = email.value.trim();
        if (!username.value.trim()) return setMessage('Введите имя пользователя.', false);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return setMessage('Введите корректный Email.', false);
        if (password.value.length < 8 || !/[A-ZА-Я]/.test(password.value) || !/\d/.test(password.value)) {
          return setMessage('Пароль должен содержать минимум 8 символов, заглавную букву и цифру.', false);
        }
        if (password.value !== confirm.value) return setMessage('Пароли не совпадают.', false);
        submit.disabled = true;
        const { data, error: signUpError } = await client.auth.signUp({
          email: em,
          password: password.value,
          options: {
            emailRedirectTo: location.origin + location.pathname.replace(/[^/]*$/, ''),
            data: { username: username.value.trim(), full_name: username.value.trim() }
          }
        });
        submit.disabled = false;
        if (signUpError) return setMessage(messageFromError(signUpError), false);
        if (data && data.user && data.user.identities && data.user.identities.length === 0) {
          return setMessage('Пользователь с таким Email уже зарегистрирован.', false);
        }
        setMessage('Аккаунт создан. Проверьте Email и перейдите по ссылке подтверждения.', true);
      };
      card.append(tabs, googleButton(), el('div', { className: 'usta-divider', textContent: 'или Email' }), username, email, password, confirm, submit, error);
      tabs.replaceChildren(
        el('button', { type: 'button', textContent: 'Вход', onclick: loginView }),
        el('button', { type: 'button', className: 'on', textContent: 'Регистрация' })
      );
    }

    function resetView() {
      card.replaceChildren(el('h2', { textContent: 'Восстановление пароля' }), subtitle);
      const email = field('Email', 'email');
      const submit = el('button', { type: 'button', className: 'main usta-full', textContent: 'Отправить ссылку' });
      submit.onclick = async () => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return setMessage('Введите корректный Email.', false);
        submit.disabled = true;
        const { error: resetError } = await client.auth.resetPasswordForEmail(email.value.trim(), {
          redirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') + '?reset=1'
        });
        submit.disabled = false;
        if (resetError) return setMessage(messageFromError(resetError), false);
        setMessage('Ссылка для восстановления отправлена на Email.', true);
      };
      card.append(email, submit, el('button', { type: 'button', className: 'usta-link usta-full', textContent: 'Вернуться ко входу', onclick: loginView }), error);
    }

    tabs.replaceChildren();
    card.append(title, subtitle, tabs);
    backdrop.append(card);
    document.body.append(backdrop);
    authModal = backdrop;
    loginView();
  }

  async function showPasswordRecovery() {
    if (!client) return;
    closeAuthModal();
    const backdrop = el('div', { className: 'usta-modal-backdrop' });
    const card = el('div', { className: 'usta-auth-card g' });
    const password = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Новый пароль' });
    const confirm = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Повторите новый пароль' });
    const err = el('p', { className: 'usta-error' });
    const submit = el('button', { type: 'button', className: 'main usta-full', textContent: 'Сохранить пароль' });
    submit.onclick = async () => {
      if (password.value.length < 8 || !/[A-ZА-Я]/.test(password.value) || !/\d/.test(password.value)) {
        err.textContent = 'Пароль должен содержать минимум 8 символов, заглавную букву и цифру.';
        return;
      }
      if (password.value !== confirm.value) { err.textContent = 'Пароли не совпадают.'; return; }
      submit.disabled = true;
      const { error } = await client.auth.updateUser({ password: password.value });
      submit.disabled = false;
      if (error) err.textContent = messageFromError(error);
      else {
        backdrop.remove();
        history.replaceState({}, '', location.pathname);
        location.reload();
      }
    };
    card.append(el('h2', { textContent: 'Новый пароль' }), password, confirm, submit, err);
    backdrop.append(card);
    document.body.append(backdrop);
  }

  function addPrivacyAndAccountMenu() {
    const aside = document.querySelector('aside');
    if (!aside) return;
    const existing = aside.querySelector('.usta-account-menu');
    if (existing) existing.remove();
    const menu = el('div', { className: 'usta-account-menu card g' });
    const privacy = el('button', { type: 'button', className: 'usta-link usta-full', textContent: 'Политика конфиденциальности' });
    privacy.onclick = () => showPrivacyPolicy();
    const cookies = el('button', { type: 'button', className: 'usta-link usta-full', textContent: 'Настройки конфиденциальности' });
    cookies.onclick = () => showCookieBanner(true);
    menu.append(privacy, cookies);
    if (session) {
      const profileName = el('p', { className: 'usta-muted', textContent: profile ? (profile.full_name || profile.email) : (session.user.email || '') });
      const logout = el('button', { type: 'button', className: 'usta-logout-button usta-full', textContent: 'Выйти из аккаунта', onclick: async () => { logout.disabled=true; try { await signOut(); const drawer=document.getElementById('ustaDrawer'); if(drawer) drawer.classList.remove('is-open','open'); const shade=document.getElementById('ustaShade'); if(shade) shade.classList.remove('is-open','open'); location.replace(location.origin+location.pathname.replace(/[^/]*$/,'')); } catch(e) { logout.disabled=false; alert(messageFromError(e)); } } });
      const remove = el('button', { type: 'button', className: 'usta-full', textContent: 'Удалить аккаунт', onclick: deleteAccount });
      menu.prepend(profileName);
      menu.append(logout);
      if (isAdmin()) {
        const admin = el('button', { type: 'button', className: 'usta-full', textContent: 'Админ-панель', onclick: () => location.assign(location.pathname.replace(/[^/]*$/, 'admin') ) });
        menu.append(admin);
      }
      menu.append(remove);
    } else {
      const login = el('button', { type: 'button', className: 'main usta-full', textContent: 'Войти / зарегистрироваться', onclick: () => showAuthModal() });
      menu.append(login);
    }
    aside.append(menu);
  }

  function isAdmin() {
    return !!profile && profile.role === 'admin';
  }

  async function adminSetBlocked(id, blocked) {
    const { error } = await client.rpc('admin_set_blocked', { target_id: id, blocked });
    if (error) throw error;
  }

  async function adminSetSubscription(id, type, expiresAt) {
    const { error } = await client.rpc('admin_set_subscription', {
      target_id: id,
      subscription_type: type,
      expires_at: expiresAt
    });
    if (error) throw error;
  }

  async function adminSetListingStatus(id, status) {
    const { error } = await client.rpc('admin_set_listing_status', { target_id: id, new_status: status });
    if (error) throw error;
  }

  function showAdmin() {
    if (!session) return showAuthModal();
    if (!isAdmin()) {
      const backdrop = el('div', { className: 'usta-modal-backdrop' });
      const card = el('div', { className: 'usta-admin-card g' });
      card.append(el('h2', { textContent: 'Доступ запрещён' }), el('p', { textContent: 'Для этой страницы нужна роль администратора.' }), el('button', { type: 'button', className: 'main usta-full', textContent: 'На главную', onclick: () => { backdrop.remove(); history.replaceState({}, '', '/'); location.reload(); } }));
      backdrop.append(card);
      document.body.append(backdrop);
      return;
    }
    renderAdmin();
  }

  async function renderAdmin() {
    const backdrop = el('div', { className: 'usta-modal-backdrop' });
    const card = el('div', { className: 'usta-admin-card g' });
    card.append(el('h2', { textContent: 'Административная панель USTA' }), text('Проверка прав выполняется серверными функциями Supabase.', 'usta-muted'));
    const search = el('input', { type: 'search', placeholder: 'Поиск по Email' });
    const usersWrap = el('div', { className: 'usta-table-wrap' });
    const listingsWrap = el('div', { className: 'usta-table-wrap' });
    const financeWrap = el('div', { className: 'usta-table-wrap' });
    const reportsWrap = el('div', { className: 'usta-table-wrap' });

    async function loadUsers() {
      const query = client.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
      if (search.value.trim()) query.ilike('email', '%' + search.value.trim() + '%');
      const { data, error } = await query;
      if (error) {
        usersWrap.replaceChildren(text('Не удалось загрузить пользователей.', 'usta-error'));
        return;
      }
      const table = el('table', { className: 'usta-table' });
      table.append(el('thead', {}, el('tr', {},
        el('th', { textContent: 'Email' }), el('th', { textContent: 'Роль' }),
        el('th', { textContent: 'Подписка' }), el('th', { textContent: 'До' }), el('th', { textContent: 'Действие' })
      )));
      const body = el('tbody');
      (data || []).forEach(user => {
        const blocked = user.is_blocked;
        const permanentAdmin = user.role === 'admin';
        const expires = el('input', { type: 'datetime-local' });
        if (!permanentAdmin && user.subscription_expires_at && user.subscription_expires_at !== 'infinity') {
          expires.value = new Date(user.subscription_expires_at).toISOString().slice(0, 16);
        }
        const type = permanentAdmin
          ? el('span', { className: 'usta-admin-unlimited', textContent: 'Безлимит' })
          : el('select');
        if (!permanentAdmin) {
          ['none', 'usta_3_month'].forEach(v => type.append(el('option', { value: v, textContent: v, selected: v === user.subscription_type })));
        }
        const toggle = el('button', { type: 'button', textContent: blocked ? 'Разблокировать' : 'Заблокировать' });
        toggle.onclick = async () => {
          try { await adminSetBlocked(user.id, !blocked); await loadUsers(); } catch (e) { alert(messageFromError(e)); }
        };
        const save = el('button', { type: 'button', textContent: permanentAdmin ? 'Без ограничений' : 'Сохранить подписку', disabled: permanentAdmin });
        save.onclick = async () => {
          try {
            await adminSetSubscription(user.id, type.value, expires.value ? new Date(expires.value).toISOString() : null);
            await loadUsers();
          } catch (e) { alert(messageFromError(e)); }
        };
        body.append(el('tr', {},
          el('td', { textContent: user.email || '' }),
          el('td', { textContent: user.role }),
          el('td', {}, type),
          el('td', { textContent: permanentAdmin ? 'Бессрочно' : '' }, ...(permanentAdmin ? [] : [expires])),
          el('td', {}, el('div', { className: 'usta-actions' }, toggle, save))
        ));
      });
      table.append(body);
      usersWrap.replaceChildren(table);
    }

    async function loadListings() {
      const { data, error } = await client.from('listings').select('*').order('created_at', { ascending: false }).limit(200);
      if (error) { listingsWrap.replaceChildren(text('Не удалось загрузить объявления.', 'usta-error')); return; }
      const table = el('table', { className: 'usta-table' });
      table.append(el('thead', {}, el('tr', {},
        el('th', { textContent: 'Название' }), el('th', { textContent: 'Статус' }), el('th', { textContent: 'Создано' }), el('th', { textContent: 'Действие' })
      )));
      const body = el('tbody');
      (data || []).forEach(ad => {
        const status = el('select');
        ['active', 'hidden', 'blocked', 'pending_payment'].forEach(v => status.append(el('option', { value: v, textContent: v, selected: v === ad.status })));
        const save = el('button', { type: 'button', textContent: 'Применить' });
        save.onclick = async () => {
          try { await adminSetListingStatus(ad.id, status.value); await loadListings(); } catch (e) { alert(messageFromError(e)); }
        };
        body.append(el('tr', {},
          el('td', { textContent: ad.title }),
          el('td', {}, status),
          el('td', { textContent: new Date(ad.created_at).toLocaleString('ru-RU') }),
          el('td', {}, save)
        ));
      });
      table.append(body);
      listingsWrap.replaceChildren(table);
    }

    async function loadFinance() {
      const { data, error } = await client
        .from('payment_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) {
        financeWrap.replaceChildren(text('Финансовые данные недоступны.', 'usta-error'));
        return;
      }
      const paid = (data || []).filter(order => order.status === 'paid');
      const refunded = (data || []).filter(order => order.status === 'refunded');
      const subscriptionIncome = paid.filter(order => order.purpose === 'subscription')
        .reduce((sum, order) => sum + order.amount_minor, 0);
      const listingIncome = paid.filter(order => order.purpose === 'listing_opening')
        .reduce((sum, order) => sum + order.amount_minor, 0);
      const auctionIncome = paid.filter(order => order.purpose === 'auction_bid')
        .reduce((sum, order) => sum + order.amount_minor, 0);
      const total = paid.reduce((sum, order) => sum + order.amount_minor, 0)
        - refunded.reduce((sum, order) => sum + order.amount_minor, 0);
      const summary = el('div', { className: 'usta-admin-tools' },
        el('div', { className: 'usta-panel', textContent: `Подтверждено: ${(total / 100).toFixed(2)} TJS` }),
        el('div', { className: 'usta-panel', textContent: `Транзакций: ${paid.length}` }),
        el('div', { className: 'usta-panel', textContent: `Подписки: ${(subscriptionIncome / 100).toFixed(2)} TJS` }),
        el('div', { className: 'usta-panel', textContent: `Объявления: ${(listingIncome / 100).toFixed(2)} TJS` }),
        el('div', { className: 'usta-panel', textContent: `Аукцион: ${(auctionIncome / 100).toFixed(2)} TJS` }),
        el('div', { className: 'usta-panel', textContent: `Возвраты: ${(refunded.reduce((s,o) => s + o.amount_minor,0)/100).toFixed(2)} TJS` }));

      const table = el('table', { className: 'usta-table' });
      table.append(el('thead', {}, el('tr', {},
        el('th', { textContent: 'Дата' }), el('th', { textContent: 'Назначение' }),
        el('th', { textContent: 'Провайдер' }), el('th', { textContent: 'Сумма' }), el('th', { textContent: 'Статус' })
      )));
      const body = el('tbody');
      (data || []).forEach(order => body.append(el('tr', {},
        el('td', { textContent: new Date(order.created_at).toLocaleString('ru-RU') }),
        el('td', { textContent: order.purpose }),
        el('td', { textContent: order.provider }),
        el('td', { textContent: `${(order.amount_minor / 100).toFixed(2)} ${order.currency}` }),
        el('td', { textContent: order.status })
      )));
      table.append(body);
      financeWrap.replaceChildren(summary, table);
    }

    async function loadReports() {
      const {data,error}=await client.from('listing_reports')
        .select('id,reason,details,created_at,listing_id,listings(title,public_id)')
        .order('created_at',{ascending:false}).limit(300);
      if(error){reportsWrap.replaceChildren(text('Не удалось загрузить жалобы.', 'usta-error'));return;}
      if(!data||!data.length){reportsWrap.replaceChildren(text('Новых жалоб нет.', 'usta-muted'));return;}
      const table=el('table',{className:'usta-table'});
      table.append(el('thead',{},el('tr',{},
        el('th',{textContent:'Объявление'}),el('th',{textContent:'ID'}),el('th',{textContent:'Причина'}),el('th',{textContent:'Подробности'}),el('th',{textContent:'Дата'})
      )));
      const body=el('tbody');
      const reasonLabels={spam:'Спам',fraud:'Мошенничество',wrong_info:'Неверная информация',prohibited:'Запрещённый контент',other:'Другое'};
      data.forEach(report=>{
        const listing=report.listings||{};
        body.append(el('tr',{},
          el('td',{textContent:listing.title||'Объявление удалено'}),
          el('td',{textContent:listing.public_id?String(listing.public_id):'—'}),
          el('td',{textContent:reasonLabels[report.reason]||report.reason}),
          el('td',{textContent:report.details||'—'}),
          el('td',{textContent:new Date(report.created_at).toLocaleString('ru-RU')})
        ));
      });
      table.append(body);
      reportsWrap.replaceChildren(table);
    }

    search.oninput = () => loadUsers();
    const close = el('button', { type: 'button', className: 'main usta-full', textContent: 'Закрыть', onclick: () => { backdrop.remove(); history.replaceState({}, '', '/'); location.reload(); } });
    card.append(search,
      el('h3', { textContent: 'Пользователи' }), usersWrap,
      el('h3', { textContent: 'Объявления' }), listingsWrap,
      el('h3', { textContent: 'Финансы' }), financeWrap,
      close);
    backdrop.append(card);
    document.body.append(backdrop);
    await Promise.all([loadUsers(), loadListings(), loadFinance(), loadReports()]);
  }

  function getConsent() {
    try {
      const value = JSON.parse(localStorage.getItem('usta_cookie_consent'));
      if (value && value.version === POLICY_VERSION) return value;
    } catch (_) {}
    return null;
  }

  function saveConsent(analytics, marketing) {
    const consent = {
      necessary: true,
      analytics: !!analytics,
      marketing: !!marketing,
      consentedAt: new Date().toISOString(),
      version: POLICY_VERSION
    };
    localStorage.setItem('usta_cookie_consent', JSON.stringify(consent));
    if (session && client) {
      client.from('cookie_consents').upsert({
        user_id: session.user.id,
        policy_version: POLICY_VERSION,
        analytical: !!analytics,
        marketing: !!marketing,
        consented_at: consent.consentedAt,
        updated_at: consent.consentedAt
      }).then(() => {});
    }
  }

  function showPrivacyPolicy() {
    const backdrop = el('div', { className: 'usta-modal-backdrop' });
    const card = el('div', { className: 'usta-policy-card g' });
    card.innerHTML = `
      <h2>Политика обработки персональных данных USTA</h2>
      <p>Версия политики: ${POLICY_VERSION}. Дата вступления в силу: 30 декабря 2026 года.</p>
      <h3>Какие данные собираются</h3>
      <ul>
        <li>Email и имя пользователя для идентификации и связи.</li>
        <li>Аватар и имя профиля, полученные после входа или добавленные пользователем.</li>
        <li>Данные объявлений: описание, категория, цена, город или село, телефон и фото.</li>
        <li>Технические данные сессии Supabase и настройки cookies.</li>
      </ul>
      <h3>Назначение данных</h3>
      <p>Email используется для входа, подтверждения аккаунта, восстановления пароля и важных уведомлений. Имя и фотография отображаются в профиле и объявлениях по выбору пользователя.</p>
      <h3>Хранение и защита</h3>
      <p>Данные аккаунта и объявления хранятся в Supabase. Доступы защищены RLS и серверными проверками ролей. Пароли хранятся только в Supabase Auth и не сохраняются в cookies или локальном хранилище.</p>
      <h3>Cookies</h3>
      <p>Необходимые cookies обеспечивают работу сайта и авторизации. Аналитические и маркетинговые категории загружаются только после отдельного согласия.</p>
      <h3>Удаление аккаунта</h3>
      <p>Пользователь может запросить удаление в настройках профиля. При удалении удаляются профиль, объявления и связанные персональные данные, если для обязательного хранения не требуется иное по применимому законодательству.</p>
      <h3>Связь</h3>
      <p>По вопросам конфиденциальности обратитесь к администрации USTA по адресу: stoirov407@gmail.com.</p>
      <button type="button" class="main usta-full" data-close>Закрыть</button>`;
    card.querySelector('[data-close]').onclick = () => {
      backdrop.remove();
      history.replaceState({}, '', '/');
      location.reload();
    };
    backdrop.append(card);
    document.body.append(backdrop);
  }

  function showCookieBanner(forceSettings = false) {
    if (!forceSettings && getConsent()) return;
    const old = document.querySelector('.usta-cookie-backdrop');
    if (old) old.remove();
    const backdrop = el('div', { className: 'usta-cookie-backdrop' });
    const card = el('div', { className: 'usta-cookie-card g' });
    card.append(el('h3', { textContent: 'Конфиденциальность и cookies' }), el('p', { className: 'usta-muted', textContent: 'Мы используем необходимые cookies. Необязательные cookies включаются только с вашего согласия.' }));
    const settings = el('div', { className: 'usta-cookie-settings', hidden: true });
    const analytics = el('input', { type: 'checkbox' });
    const marketing = el('input', { type: 'checkbox' });
    if (getConsent()) { analytics.checked = !!getConsent().analytics; marketing.checked = !!getConsent().marketing; }
    settings.append(
      el('div', { className: 'usta-cookie-row' }, el('span', { textContent: 'Необходимые cookies' }), el('input', { type: 'checkbox', checked: true, disabled: true })),
      el('div', { className: 'usta-cookie-row' }, el('span', { textContent: 'Аналитические cookies' }), analytics),
      el('div', { className: 'usta-cookie-row' }, el('span', { textContent: 'Маркетинговые cookies' }), marketing)
    );
    const accept = el('button', { type: 'button', className: 'main', textContent: 'Принять все' });
    accept.onclick = () => { saveConsent(true, true); backdrop.remove(); };
    const reject = el('button', { type: 'button', textContent: 'Отклонить необязательные' });
    reject.onclick = () => { saveConsent(false, false); backdrop.remove(); };
    const configure = el('button', { type: 'button', textContent: 'Настроить' });
    configure.onclick = () => {
      if (!settings.hidden) {
        saveConsent(analytics.checked, marketing.checked);
        backdrop.remove();
        return;
      }
      settings.hidden = false;
      configure.textContent = 'Сохранить настройки';
    };
    card.append(settings, el('div', { className: 'usta-cookie-actions' }, accept, reject, configure));
    const policy = el('button', { type: 'button', className: 'usta-link', textContent: 'Политика конфиденциальности' });
    policy.onclick = () => showPrivacyPolicy();
    card.append(policy);
    backdrop.append(card);
    document.body.append(backdrop);
  }

  async function deleteAccount() {
    if (!client || !session) return;
    if (!confirm('Удалить аккаунт и связанные персональные данные USTA? Это действие необратимо.')) return;
    const { error } = await client.rpc('delete_my_account');
    if (error) { alert(messageFromError(error)); return; }
    await client.auth.signOut();
    location.reload();
  }

  async function signOut() {
    if (client) await client.auth.signOut();
    session = null;
    profile = null;
  }

  async function saveListing(ad) {
    if (!client || !session) throw new Error('Требуется авторизация');
    const payload = {
      user_id: session.user.id,
      kind: 'offer',
      section: ad.section || 'services',
      listing_mode: ad.listing_mode || 'service',
      subcategory: ad.subcategory || null,
      rental_period: ad.rental_period || null,
      cat: ad.cat,
      title: ad.title,
      description: ad.desc || null,
      price: ad.price ? Number(ad.price) : null,
      village: ad.village || null,
      name: ad.name || null,
      phone: ad.phone || null,
      photo_url: ad.photo || null,
      photo_urls: Array.isArray(ad.photos) && ad.photos.length ? ad.photos : (Array.isArray(ad.photo_urls) && ad.photo_urls.length ? ad.photo_urls : (ad.photo ? [ad.photo] : []))
    };
    const { data, error } = await client.from('listings').insert(payload).select().single();
    if (error) throw error;
    return mapListing(data);
  }

  function mapListing(row) {
    return {
      id: row.id,
      public_id: row.public_id == null ? '' : String(row.public_id),
      view_count: Number(row.view_count || 0),
      created_at: row.created_at || null,
      updated_at: row.updated_at || row.created_at || null,
      user_id: row.user_id,
      kind: row.kind,
      cat: row.cat,
      title: row.title,
      desc: row.description,
      price: row.price ? String(row.price) : '',
      village: row.village,
      name: row.name,
      phone: row.phone,
      photo: row.photo_url,
      photos: Array.isArray(row.photo_urls) && row.photo_urls.length ? row.photo_urls : (row.photo_url ? [row.photo_url] : []),
      demo: false,
      ver: false,
      section: row.section || 'services',
      listing_mode: row.listing_mode || 'service',
      subcategory: row.subcategory || '',
      rental_period: row.rental_period || '',
      is_paused: !!row.is_paused,
      paused_remaining_seconds: row.paused_remaining_seconds,
      expires_at: row.expires_at === 'infinity' ? null : row.expires_at,
      opening_type: row.opening_type || 'free',
      status: row.status || 'active'
    };
  }

  async function allListings() {
    if (!client) return [];
    const { data, error } = await client.from('listings').select('*').order('created_at', { ascending: false });
    if (error) return [];
    return (data || []).map(mapListing);
  }

  async function deleteListing(id) {
    if (!client) throw new Error('Supabase не настроен');
    const { error } = await client.from('listings').delete().eq('id', id);
    if (error) throw error;
  }

  async function pauseListing(id) {
    if (!client || !session) throw new Error('Требуется авторизация');
    const { data, error } = await client.rpc('pause_my_listing', { p_listing_id: id });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  async function resumeListing(id) {
    if (!client || !session) throw new Error('Требуется авторизация');
    const { data, error } = await client.rpc('resume_my_listing', { p_listing_id: id });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  window.USTA_AUTH = {
    client,
    get session() { return session; },
    get profile() { return profile; },
    get isAdmin() { return isAdmin(); },
    showAuthModal,
    showCookieSettings: () => showCookieBanner(true),
    showPrivacyPolicy,
    signOut,
    deleteAccount,
    saveListing,
    allListings,
    deleteListing,
    pauseListing,
    resumeListing
  };

  async function bootstrap() {
    client = initClient();
    window.USTA_AUTH.client = client;
    if (client) {
      const { data } = await client.auth.getSession();
      session = data.session;
      if (session) await ensureProfile();
      client.auth.onAuthStateChange(async (_event, nextSession) => {
        session = nextSession;
        window.USTA_AUTH.client = client;
        if (session) await ensureProfile();
        else profile = null;
        addPrivacyAndAccountMenu();
      });
    }

    const path = location.pathname.replace(/\/+$/, '');
    if (/\/admin$/.test(path)) {
      if (session) await ensureProfile();
      showAdmin();
    } else if (/\/privacy-policy$/.test(path)) {
      showPrivacyPolicy();
    } else if (/reset=1/.test(location.search) && session) {
      showPasswordRecovery();
    }

    addPrivacyAndAccountMenu();
    showCookieBanner();
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
