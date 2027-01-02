(function () {
  'use strict';

  const config = window.USTA_SUPABASE_CONFIG || {};
  const POLICY_VERSION = '1.2';
  const PRIVACY_VERSION = '1.0';
  const SITE_URL = 'https://toirovsaman.github.io/usta/';
  let client = null;
  let session = null;
  let profile = null;
  let authModal = null;
  let authModalKeyHandler = null;

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    const translated={...props};
    ['textContent','placeholder','title','aria-label'].forEach(key=>{if(key in translated&&window.USTA_TRANSLATE)translated[key]=window.USTA_TRANSLATE(translated[key]);});
    Object.assign(node, translated);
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
    if (/password/i.test(message) && /weak|characters/i.test(message)) return 'Пароль должен содержать минимум 10 символов, заглавную и строчную буквы, цифру и символ.';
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
    if (authModalKeyHandler) document.removeEventListener('keydown', authModalKeyHandler);
    authModalKeyHandler = null;
  }

  function showAuthModal(mode = 'login') {
    closeAuthModal();
    const backdrop=el('div',{className:'usta-modal-backdrop'});
    const card=el('section',{className:'usta-auth-card usta-auth-clean',role:'dialog','aria-modal':'true','aria-label':'Вход в USTA'});
    const title=el('h2',{className:'usta-auth-title',textContent:'USTA'});
    const closeButton=el('button',{type:'button',className:'usta-auth-close',textContent:'×','aria-label':'Закрыть окно входа',onclick:closeAuthModal});
    const heading=el('div',{className:'usta-auth-heading'},title,closeButton);
    const tabs=el('nav',{className:'usta-tabs usta-auth-tabs','aria-label':'Авторизация'});
    const error=el('p',{className:'usta-error','aria-live':'polite'});
    const formArea=el('div',{className:'usta-auth-form-area'});
    const icon=(kind)=>{
      const svg=el('span',{className:'usta-auth-button-icon','aria-hidden':'true'});
      if(kind==='google')svg.innerHTML='<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.64 5.93c4.46-4.12 7.13-10.2 7.13-17.58z"/><path fill="#FBBC05" d="M10.54 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.87l-7.64-5.93c-2.12 1.42-4.84 2.27-8.26 2.27-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
      else svg.innerHTML='<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>';
      return svg;
    };
    const field=(placeholder,type,name,autocomplete)=>{
      const input=el('input',{type,name,placeholder,autocomplete:autocomplete||'off',className:'usta-auth-input',spellcheck:false});
      input.setAttribute('aria-label',placeholder);
      input.addEventListener('input',()=>{input.classList.remove('is-invalid');input.removeAttribute('aria-invalid');});
      return input;
    };
    const clearError=()=>{error.textContent='';error.className='usta-error';};
    const fail=(input,message)=>{
      if(input){input.classList.add('is-invalid');input.setAttribute('aria-invalid','true');input.focus();}
      error.textContent=message;error.className='usta-error';
    };
    const success=message=>{error.textContent=message;error.className='usta-success';};
    const strongPassword=value=>value.length>=10&&/[A-ZА-Я]/.test(value)&&/[a-zа-я]/.test(value)&&/\d/.test(value)&&/[^A-Za-zА-Яа-я0-9]/.test(value);
    const googleButton=()=>{
      const button=el('button',{type:'button',className:'usta-auth-choice usta-google usta-full'});
      button.append(icon('google'),el('span',{textContent:'Войти с Google'}));
      button.onclick=async()=>{
        if(button.disabled)return;
        if(tabs.querySelector('button.on')&&tabs.querySelector('button.on').textContent==='Регистрация'){
          const consent=formArea.querySelector('.usta-consent-check');
          if(!consent||!consent.checked){fail(null,'Для регистрации через Google подтвердите согласие на обработку персональных данных.');return;}
          localStorage.setItem('usta_pending_privacy_consent',JSON.stringify({version:PRIVACY_VERSION,consentedAt:new Date().toISOString()}));
        }
        clearError();button.disabled=true;button.setAttribute('aria-busy','true');
        try{const {error:oauthError}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:SITE_URL}});if(oauthError)fail(null,messageFromError(oauthError));}
        catch(error){fail(null,messageFromError(error));}
        finally{button.disabled=false;button.removeAttribute('aria-busy');}
      };
      return button;
    };
    const emailChoice=()=>{
      const button=el('button',{type:'button',className:'usta-auth-choice usta-email-choice usta-full'});
      button.append(icon('email'),el('span',{textContent:'Войти с email'}));
      button.onclick=emailLoginView;
      return button;
    };
    const setTab=(active)=>{
      tabs.replaceChildren(
        el('button',{type:'button',className:active==='login'?'on':'',textContent:'Войти',onclick:loginView}),
        el('button',{type:'button',className:active==='register'?'on':'',textContent:'Регистрация',onclick:registerView})
      );
    };
    const finishLogin=async()=>{
      await ensureProfile();closeAuthModal();
      location.replace(location.origin+location.pathname.replace(/[^/]*$/,''));
    };
    function loginView(){
      clearError();setTab('login');
      formArea.replaceChildren(googleButton(),el('div',{className:'usta-divider',textContent:'или'}),emailChoice());
      card.replaceChildren(heading,tabs,formArea,error);
    }
    function emailLoginView(){
      clearError();setTab('login');
      const identifier=field('Email или имя пользователя','text','identifier','username');
      const password=field('Пароль','password','password','current-password');
      const forgot=el('button',{type:'button',className:'usta-link',textContent:'Забыли пароль?',onclick:resetView});
      const submit=el('button',{type:'button',className:'main usta-full',textContent:'Войти'});
      submit.onclick=async()=>{
        if(submit.disabled)return;
        clearError();const value=identifier.value.trim();
        if(!value){fail(identifier,'Введите Email или имя пользователя.');return;}
        if(value.includes('@')&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)){fail(identifier,'Проверьте адрес Email.');return;}
        if(!password.value){fail(password,'Введите пароль.');return;}
        submit.disabled=true;submit.setAttribute('aria-busy','true');submit.textContent='Входим…';
        try{
          let loginError=null;
          if(value.includes('@')){
            const result=await client.auth.signInWithPassword({email:value.toLowerCase(),password:password.value});loginError=result.error;
          }else{
            const response=await fetch(config.url+'/functions/v1/username-login',{method:'POST',headers:{'Content-Type':'application/json','apikey':config.anonKey},body:JSON.stringify({username:value.replace(/^@/,'').toLowerCase(),password:password.value})});
            const result=await response.json();
            if(!response.ok)loginError={message:result.error||'Неверное имя пользователя или пароль.'};
            else{const {error:setError}=await client.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token});loginError=setError;}
          }
          if(loginError){fail(password,messageFromError(loginError));return;}
          await finishLogin();
        }catch(error){fail(null,messageFromError(error));}
        finally{submit.disabled=false;submit.removeAttribute('aria-busy');submit.textContent='Войти';}
      };
      formArea.replaceChildren(identifier,password,forgot,submit,el('button',{type:'button',className:'usta-link usta-full',textContent:'Назад',onclick:loginView}));
      card.replaceChildren(heading,tabs,formArea,error);
      identifier.focus();
    }
    function registerView(){
      clearError();setTab('register');
      const username=field('Имя пользователя','text','username','username');
      const email=field('Email','email','email','email');
      const password=field('Надёжный пароль','password','password','new-password');
      const confirm=field('Повторите пароль','password','confirm','new-password');
      const hint=el('small',{className:'usta-password-hint',textContent:'От 10 символов: заглавная и строчная буква, цифра и символ.'});
      const privacyConsent=el('input',{type:'checkbox',className:'usta-consent-check'});
      const privacyLabel=el('label',{className:'usta-consent-label'},privacyConsent,el('span',{},'Я согласен(на) на обработку персональных данных согласно ',el('a',{href:SITE_URL+'privacy-policy.html',target:'_blank',rel:'noopener',textContent:'Политике конфиденциальности'})));
      const submit=el('button',{type:'button',className:'main usta-full',textContent:'Создать аккаунт'});
      submit.onclick=async()=>{
        if(submit.disabled)return;
        clearError();const name=username.value.trim().replace(/^@/,'').toLowerCase(),em=email.value.trim().toLowerCase();
        if(!/^[a-z0-9_]{3,32}$/.test(name)){fail(username,'Имя: 3–32 символа, латинские буквы, цифры и _.');return;}
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){fail(email,'Введите корректный Email.');return;}
        if(!strongPassword(password.value)){fail(password,'Пароль недостаточно надёжный. Используйте все указанные требования.');return;}
        if(password.value!==confirm.value){fail(confirm,'Пароли не совпадают.');return;}
        if(!privacyConsent.checked){fail(null,'Для создания аккаунта подтвердите согласие на обработку персональных данных.');return;}
        submit.disabled=true;submit.setAttribute('aria-busy','true');submit.textContent='Создаём аккаунт…';
        try{
          const {data,error:signUpError}=await client.auth.signUp({email:em,password:password.value,options:{emailRedirectTo:SITE_URL,data:{username:name,full_name:name,privacy_consent_version:PRIVACY_VERSION,privacy_consent_at:new Date().toISOString(),privacy_consent_purpose:'Создание аккаунта и предоставление функций USTA'}}});
          if(signUpError){const msg=messageFromError(signUpError);fail(/email|registered/i.test(signUpError.message||'')?email:password,msg);return;}
          if(data&&data.user&&data.user.identities&&data.user.identities.length===0){fail(email,'Этот Email уже зарегистрирован.');return;}
          formArea.replaceChildren(el('div',{className:'usta-email-confirm-card'},el('div',{className:'usta-email-confirm-icon',textContent:'✉'}),el('h3',{textContent:'Проверьте почту'}),el('p',{textContent:'Мы отправили письмо для подтверждения адреса. Нажмите синюю кнопку в письме — USTA откроется автоматически, повторный вход не потребуется.'}),el('small',{textContent:'Если письма нет, проверьте папку «Спам».'})));
        }catch(error){fail(null,messageFromError(error));}
        finally{submit.disabled=false;submit.removeAttribute('aria-busy');submit.textContent='Создать аккаунт';}
      };
      formArea.replaceChildren(googleButton(),el('div',{className:'usta-divider',textContent:'или'}),username,email,password,hint,confirm,privacyLabel,submit);
      card.replaceChildren(heading,tabs,formArea,error);
    }
    function resetView(){
      clearError();setTab('login');
      const email=field('Email','email','email','email');
      const submit=el('button',{type:'button',className:'main usta-full',textContent:'Отправить ссылку'});
      submit.onclick=async()=>{
        clearError();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())){fail(email,'Введите корректный Email.');return;}
        submit.disabled=true;const {error:resetError}=await client.auth.resetPasswordForEmail(email.value.trim().toLowerCase(),{redirectTo:SITE_URL+'?reset=1'});submit.disabled=false;
        if(resetError)fail(email,messageFromError(resetError));else success('Ссылка отправлена на Email.');
      };
      formArea.replaceChildren(email,submit,el('button',{type:'button',className:'usta-link usta-full',textContent:'Назад',onclick:emailLoginView}));
      card.replaceChildren(heading,tabs,formArea,error);
    }
    if(!config.url||!config.anonKey){
      card.append(heading,el('p',{className:'usta-error',textContent:'Авторизация не настроена.'}));
    }else loginView();
    backdrop.append(card);document.body.append(backdrop);authModal=backdrop;
    backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeAuthModal();});
    authModalKeyHandler=event=>{if(event.key==='Escape'&&authModal===backdrop){event.preventDefault();closeAuthModal();}};
    document.addEventListener('keydown',authModalKeyHandler);
    closeButton.focus();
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
      if (password.value.length < 10 || !/[A-ZА-Я]/.test(password.value) || !/[a-zа-я]/.test(password.value) || !/\d/.test(password.value) || !/[^A-Za-zА-Яа-я0-9]/.test(password.value)) {
        err.textContent = 'Пароль должен содержать минимум 8 символов, заглавную букву и цифру.';
        return;
      }
      if (password.value !== confirm.value) { confirm.classList.add('is-invalid');confirm.setAttribute('aria-invalid','true');err.textContent = 'Пароли не совпадают.'; return; }
      submit.disabled = true;
      const { error } = await client.auth.updateUser({ password: password.value });
      submit.disabled = false;
      if (error) {password.classList.add('is-invalid');password.setAttribute('aria-invalid','true');err.textContent = messageFromError(error);}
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
    // The main USTA drawer owns privacy and account actions; remove the legacy duplicate.
    const aside=document.getElementById('ustaDrawer');
    if(aside){const old=aside.querySelector('.usta-account-menu');if(old)old.remove();}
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

    const broadcastTitle=el('input',{type:'text',maxLength:140,placeholder:'Заголовок уведомления'});
    const broadcastBody=el('textarea',{rows:3,maxLength:2000,placeholder:'Текст уведомления'});
    const broadcastUrl=el('input',{type:'url',placeholder:'Ссылка (необязательно)'});
    const broadcastStatus=el('p',{className:'usta-muted','aria-live':'polite'});
    const broadcastButton=el('button',{type:'button',className:'main usta-full',textContent:'Отправить всем пользователям'});
    broadcastButton.onclick=async()=>{
      const title=broadcastTitle.value.trim(),body=broadcastBody.value.trim(),url=broadcastUrl.value.trim();
      if(title.length<2||!body){broadcastStatus.textContent='Заполните заголовок и текст.';return;}
      if(url&&!url.toLowerCase().startsWith('https://')){broadcastStatus.textContent='Ссылка должна начинаться с https://';return;}
      if(!confirm('Отправить системное уведомление каждому пользователю USTA?'))return;
      broadcastButton.disabled=true;broadcastStatus.textContent='Отправляем…';
      const {data,error}=await client.rpc('admin_broadcast_notification',{p_title:title,p_body:body,p_target_url:url||null});
      broadcastButton.disabled=false;
      if(error){broadcastStatus.textContent='Не удалось отправить: '+(error.message||'ошибка');return;}
      broadcastStatus.textContent='Уведомление отправлено пользователям: '+data;
      broadcastTitle.value='';broadcastBody.value='';broadcastUrl.value='';
    };
    const broadcastWrap=el('section',{className:'usta-admin-broadcast'},el('h3',{textContent:'Системная рассылка'}),el('p',{className:'usta-muted',textContent:'Сообщение появится в личных уведомлениях каждого пользователя.'}),broadcastTitle,broadcastBody,broadcastUrl,broadcastButton,broadcastStatus);
    search.oninput = () => loadUsers();
    const close = el('button', { type: 'button', className: 'main usta-full', textContent: 'Закрыть', onclick: () => { backdrop.remove(); history.replaceState({}, '', '/'); location.reload(); } });
    card.append(broadcastWrap,search,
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

  let metricaLoaded = false;
  function applyAnalyticsConsent(consent) {
    window['disableYaCounter116865506'] = !(consent && consent.analytics);
    if (!consent || !consent.analytics || metricaLoaded) return;
    metricaLoaded = true;
    window.ym = window.ym || function(){(window.ym.a=window.ym.a||[]).push(arguments);};
    window.ym.l = Date.now();
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    script.onerror = () => { metricaLoaded = false; };
    document.head.appendChild(script);
    window.ym(116865506, 'init', {
      clickmap: false,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
      defer: true
    });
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
    applyAnalyticsConsent(consent);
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
    location.assign(new URL('privacy-policy.html', document.baseURI).href);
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
    const signedOutUserId=session&&session.user&&session.user.id;
    if(window.USTA_CLEAR_CHAT_OFFLINE&&signedOutUserId)await window.USTA_CLEAR_CHAT_OFFLINE(signedOutUserId);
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
      photo_urls: Array.isArray(ad.photos) && ad.photos.length ? ad.photos : (Array.isArray(ad.photo_urls) && ad.photo_urls.length ? ad.photo_urls : (ad.photo ? [ad.photo] : [])),
      photo_positions: Array.isArray(ad.photoPositions) ? ad.photoPositions.map(position=>({x:Math.max(-45,Math.min(45,Number(position&&position.x)||0)),y:Math.max(-45,Math.min(45,Number(position&&position.y)||0))})) : []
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
      photoPositions: Array.isArray(row.photo_positions) ? row.photo_positions : [],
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
    getCookieConsent: getConsent,
    showPrivacyPolicy,
    signOut,
    deleteAccount,
    saveListing,
    allListings,
        refreshProfile: loadProfile,
deleteListing,
    pauseListing,
    resumeListing
  };

  async function savePendingPrivacyConsent() {
    if(!client||!session)return;
    const metadata=session.user.user_metadata||{};
    let pending=null;
    try{pending=JSON.parse(localStorage.getItem('usta_pending_privacy_consent')||'null');}catch(_){}
    const version=metadata.privacy_consent_version|| (pending&&pending.version);
    const consentedAt=metadata.privacy_consent_at|| (pending&&pending.consentedAt);
    if(!version||!consentedAt)return;
    const {error}=await client.from('personal_data_consents').upsert({user_id:session.user.id,policy_version:version,purpose:metadata.privacy_consent_purpose||'Создание аккаунта и предоставление функций USTA',consented_at:consentedAt,source:'signup'},{onConflict:'user_id,policy_version',ignoreDuplicates:true});
    if(!error)localStorage.removeItem('usta_pending_privacy_consent');
  }

  async function bootstrap() {
    client = initClient();
    window.USTA_AUTH.client = client;
    if (client) {
      const { data } = await client.auth.getSession();
      session = data.session;
      if (session) { await ensureProfile(); await savePendingPrivacyConsent(); }
      client.auth.onAuthStateChange((_event, nextSession) => {
        // Never await Supabase queries inside this callback: it can hold the auth lock
        // and leave OAuth sign-in/sign-out stuck on an infinite loading screen.
        session = nextSession;
        window.USTA_AUTH.client = client;
        if (!session) {
          profile = null;
          addPrivacyAndAccountMenu();
          window.dispatchEvent(new CustomEvent('usta:auth-ready', { detail: { authenticated: false } }));
          return;
        }
        Promise.resolve().then(async () => {
          try {
            await ensureProfile();
            await savePendingPrivacyConsent();
          } catch (error) {
            console.warn('[USTA] Profile refresh after auth change failed:', error);
          } finally {
            addPrivacyAndAccountMenu();
            window.dispatchEvent(new CustomEvent('usta:auth-ready', { detail: { authenticated: !!session } }));
          }
        });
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
    applyAnalyticsConsent(getConsent());
    showCookieBanner();
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();