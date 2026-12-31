(function () {
  'use strict';

  const categories = [
    ['all','Все'],['plumb','Сантехник'],['elec','Электрик'],['weld','Сварщик'],
    ['repair','Техника'],['build','Строитель'],['wood','Плотник'],['paint','Маляр'],
    ['tile','Плиточник'],['roof','Кровельщик'],['furn','Мебельщик'],['auto','Автомастер'],
    ['cond','Кондиционер'],['phonefix','Телефоны'],['clean','Уборка'],['move','Грузчик'],
    ['garden','Садовник'],['sew','Швея'],['cook','Повар'],['hair','Парикмахер'],
    ['teach','Репетитор'],['drive','Водитель']
  ];

  const serviceCategories = categories.slice(1);
  const materialCategories = [
    ['cement','Цемент и смеси'],['brick','Кирпич и блоки'],['sand','Песок и щебень'],
    ['metal','Металл и арматура'],['lumber','Пиломатериалы'],['roofing','Кровельные материалы'],
    ['insulation','Утеплители'],['paint-material','Краски и покрытия'],['tools-material','Инструменты'],
    ['other-material','Другое']
  ];
  const goodsCategories = [
    ['equipment','Оборудование'],['furniture','Мебель'],['electronics','Электроника'],
    ['home-goods','Товары для дома'],['clothing','Одежда'],['other-goods','Другое']
  ];
  const categorySets = {
    materials: materialCategories,
    services: serviceCategories,
    goods: goodsCategories,
    catalog: [...materialCategories, ...goodsCategories]
  };
  const sectionNames = {
    materials: 'Стройматериалы',
    services: 'Мастера и услуги',
    goods: 'Товары и аренда',
    catalog: 'Товары'
  };

  let route = 'home';
  let category = 'all';
  let selectedSection = 'all';
  let categoriesExpanded = false;
  let search = '';
  let cityFilter = '';
  let minPriceFilter = '';
  let maxPriceFilter = '';
  let currentListing = null;
  let listings = [];
  let databaseReady = false;
  let subscriptions = null;
  let favoriteIds = new Set();
  let currentConversationId = null;
  let messageChannel = null;
  let deferredInstallPrompt = null;
  let unreadMessageCount = 0;

  const app = () => document.getElementById('app');
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const child of children) {
      if (child !== undefined && child !== null) node.append(child);
    }
    return node;
  };
  function textNode(text) { return document.createTextNode(text); }
  function toast(message) {
    const node = document.getElementById('toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove('show'), 3200);
  }

  async function loadListings() {
    databaseReady = !!(window.USTA_AUTH && window.USTA_AUTH.client);
    listings = window.USTA_AUTH ? await window.USTA_AUTH.allListings() : [];
    favoriteIds = new Set();
    const auth = window.USTA_AUTH;
    if (auth && auth.session && auth.client) {
      const { data, error } = await auth.client.from('favorites').select('listing_id').eq('user_id', auth.session.user.id);
      if (!error) favoriteIds = new Set((data || []).map(row => row.listing_id));
      await refreshUnreadCount();
    }
  }

  async function toggleFavorite(item) {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session) { auth && auth.showAuthModal(); return; }
    if (!auth.client) { toast('База данных не подключена.'); return; }
    const exists = favoriteIds.has(item.id);
    const result = exists
      ? await auth.client.from('favorites').delete().eq('listing_id', item.id).eq('user_id', auth.session.user.id)
      : await auth.client.from('favorites').insert({ listing_id: item.id, user_id: auth.session.user.id });
    if (result.error) { toast(result.error.message || 'Не удалось изменить избранное.'); return; }
    if (exists) favoriteIds.delete(item.id); else favoriteIds.add(item.id);
    if (route === 'favorites') renderFavorites();
    else renderHome();
  }

  function renderFavorites() {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session) {
      app().replaceChildren(el('section',{className:'usta-panel usta-feature-page'},
        el('h1',{textContent:'Избранное'}),
        el('p',{className:'usta-muted',textContent:'Войдите, чтобы сохранять интересные объявления.'}),
        el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>auth&&auth.showAuthModal()})));
      return;
    }
    const saved = listings.filter(item => favoriteIds.has(item.id) && item.status === 'active' && !item.is_paused && (!item.expires_at || new Date(item.expires_at).getTime() > Date.now()));
    app().replaceChildren(
      el('div',{className:'usta-section-head'},el('div',{},el('h1',{textContent:'Избранное'}),el('p',{textContent:saved.length+' сохранённых объявлений'}))),
      el('section',{className:'usta-grid'},...(saved.length?saved.map(listingCard):[emptyState('Пока ничего нет','Нажимайте на сердечко в карточке объявления, чтобы сохранить его здесь.')]))
    );
  }

  async function startConversation(item) {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session) { auth && auth.showAuthModal(); return; }
    if (item.user_id === auth.session.user.id) { toast('Это ваше объявление.'); return; }
    if (!auth.client) { toast('База данных не подключена.'); return; }
    const { data, error } = await auth.client.rpc('get_or_create_conversation', { p_listing_id: item.id });
    if (error) { toast(error.message || 'Не удалось открыть чат.'); return; }
    currentConversationId = data;
    route = 'messages';
    await renderMessages(currentConversationId);
    updateBottomNav();
  }

  function showSocialCreationOffer(kind) {
    const overlay=el('div',{className:'usta-subscription-offer'});
    const card=el('section',{className:'usta-subscription-offer-card'},
      el('button',{type:'button',className:'usta-offer-close',textContent:'×',onclick:()=>overlay.remove(),'aria-label':'Закрыть'}),
      el('div',{className:'usta-offer-icon',textContent:'✦'}),
      el('h2',{textContent:'Создание '+kind}),
      el('p',{textContent:'Создавайте собственные сообщества USTA, приглашайте участников и публикуйте материалы. Эта возможность доступна с подпиской USTA.'}),
      el('strong',{textContent:'100 сомони · 3 месяца'}),
      el('button',{type:'button',className:'usta-primary-button',textContent:'Посмотреть подписку',onclick:()=>{overlay.remove();openPayment('subscription');}}),
      el('button',{type:'button',className:'usta-link',textContent:'Позже',onclick:()=>overlay.remove()})
    );
    overlay.append(card);
    overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});
    document.body.append(overlay);
  }

  async function renderMessages(conversationId) {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session) {
      app().replaceChildren(el('section',{className:'usta-panel usta-feature-page'},
        el('h1',{textContent:'Сообщения'}),
        el('p',{className:'usta-muted',textContent:'Войдите, чтобы переписываться с продавцами и покупателями.'}),
        el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>auth&&auth.showAuthModal()})));
      return;
    }
    const client = auth.client;
    if (!client) { app().replaceChildren(emptyState('Чаты недоступны','Сначала подключите базу данных USTA.')); return; }
    const userId = auth.session.user.id;
    if (!conversationId) {
      if (messageChannel) { client.removeChannel(messageChannel); messageChannel = null; }
      app().replaceChildren(el('div',{className:'usta-loading',textContent:'Загрузка сообщений…'}));
      const { data, error } = await client.from('conversations')
        .select('id,listing_id,buyer_id,seller_id,listing_title,listing_photo_url,updated_at')
        .or('buyer_id.eq.'+userId+',seller_id.eq.'+userId)
        .order('updated_at',{ascending:false});
      if (error) { app().replaceChildren(emptyState('Не удалось загрузить чаты',error.message)); return; }
      const rows = data || [];
      const { data: unreadRows } = await client.from('conversation_messages').select('conversation_id').neq('sender_id',userId).is('read_at',null);
      const unreadCounts = (unreadRows || []).reduce((acc,row)=>{acc[row.conversation_id]=(acc[row.conversation_id]||0)+1;return acc;},{});
      const list = el('section',{className:'usta-conversation-list'});
      rows.forEach(conversation => {
        const isBuyer = conversation.buyer_id === userId;
        const title = conversation.listing_title || 'Объявление';
        list.append(el('button',{type:'button',className:'usta-conversation-card',onclick:()=>{currentConversationId=conversation.id;renderMessages(conversation.id);}},
          el('span',{className:'usta-conversation-avatar',textContent:isBuyer?'П':'С'}),
          el('span',{className:'usta-conversation-copy'},
            el('strong',{textContent:title}),
            el('small',{textContent:isBuyer?'Вы интересовались объявлением':'Покупатель написал по вашему объявлению'})),
          ...(unreadCounts[conversation.id]?[el('span',{className:'usta-unread-badge',textContent:String(unreadCounts[conversation.id])})]:[]),
          el('span',{className:'usta-conversation-arrow',textContent:'›'})));
      });
      const actions = el('div',{className:'usta-message-actions'},
        el('button',{type:'button',className:'usta-secondary-button',textContent:'＋ Создать группу',onclick:()=>showSocialCreationOffer('группы')}),
        el('button',{type:'button',className:'usta-secondary-button',textContent:'＋ Создать канал',onclick:()=>showSocialCreationOffer('канала')})
      );
      app().replaceChildren(
        el('div',{className:'usta-message-topbar'},el('h1',{textContent:'Сообщения'}),actions),
        ...(rows.length?[list]:[])
      );
      return;
    }

    const { data: conversation, error: conversationError } = await client.from('conversations')
      .select('id,listing_id,buyer_id,seller_id,listing_title')
      .eq('id',conversationId).maybeSingle();
    if (conversationError || !conversation) { app().replaceChildren(emptyState('Чат недоступен','Переписка не найдена или у вас нет доступа.')); return; }
    if (messageChannel) client.removeChannel(messageChannel);
    const { data: messages, error } = await client.from('conversation_messages')
      .select('id,sender_id,body,created_at,read_at')
      .eq('conversation_id',conversationId).order('created_at',{ascending:true}).limit(300);
    if (error) { app().replaceChildren(emptyState('Не удалось загрузить сообщения',error.message)); return; }
    await client.from('conversation_messages').update({read_at:new Date().toISOString()})
      .eq('conversation_id',conversationId).neq('sender_id',userId).is('read_at',null);
    await refreshUnreadCount();
    updateBottomNav();
    const back = el('button',{type:'button',className:'usta-secondary-button',textContent:'← Все сообщения',onclick:()=>{currentConversationId=null;renderMessages();}});
    const thread = el('div',{className:'usta-message-thread'});
    (messages || []).forEach(message => {
      const mine = message.sender_id === userId;
      thread.append(el('div',{className:'usta-message-row'+(mine?' mine':'')},
        el('div',{className:'usta-message-bubble'},
          el('p',{textContent:message.body}),
          el('time',{textContent:new Date(message.created_at).toLocaleString('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}))));
    });
    const composer = el('form',{className:'usta-message-composer'});
    const input = el('textarea',{rows:2,maxLength:4000,placeholder:'Напишите сообщение…',required:true});
    const send = el('button',{type:'submit',className:'usta-primary-button',textContent:'Отправить'});
    composer.onsubmit = async event => {
      event.preventDefault();
      const body = input.value.trim();
      if (!body) return;
      send.disabled = true;
      const { error: sendError } = await client.from('conversation_messages').insert({conversation_id:conversationId,sender_id:userId,body});
      send.disabled = false;
      if (sendError) { toast(sendError.message || 'Не удалось отправить сообщение.'); return; }
      await renderMessages(conversationId);
    };
    composer.append(input,send);
    app().replaceChildren(
      el('div',{className:'usta-message-heading'},back,el('div',{},el('strong',{textContent:conversation.listing_title||'Переписка'}),el('p',{className:'usta-muted',textContent:'Сообщения по объявлению'}))),
      thread,composer
    );
    thread.scrollTop = thread.scrollHeight;
    messageChannel = client.channel('usta-chat-' + conversationId)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'conversation_messages',filter:'conversation_id=eq.'+conversationId},()=>{
        if(route==='messages' && currentConversationId===conversationId) renderMessages(conversationId);
      }).subscribe();
  }

  async function refreshUnreadCount() {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session || !auth.client) { unreadMessageCount = 0; return; }
    const { count, error } = await auth.client.from('conversation_messages')
      .select('id',{count:'exact',head:true})
      .neq('sender_id',auth.session.user.id).is('read_at',null);
    unreadMessageCount = error ? 0 : (count || 0);
  }

  function categoryLabel(code) {
    for (const list of Object.values(categorySets)) {
      const found = list.find(([key]) => key === code);
      if (found) return found[1];
    }
    return code || 'Другое';
  }

  function filteredListings(kind) {
    const query = search.trim().toLowerCase();
    return listings.filter(item =>
      item.status === 'active' &&
      (!item.expires_at || new Date(item.expires_at).getTime() > Date.now()) &&
      (!kind || item.kind === kind) &&
      (selectedSection === 'all' || (selectedSection === 'catalog' ? ['materials','goods'].includes(item.section) : item.section === selectedSection)) &&
      (category === 'all' || item.cat === category) &&
      !item.is_paused &&
      (!query || [item.title, item.desc, item.village, item.name, item.subcategory].join(' ').toLowerCase().includes(query)) &&
      (!cityFilter || String(item.village || '').toLowerCase().includes(cityFilter.toLowerCase())) &&
      (!minPriceFilter || (item.price !== '' && Number(item.price) >= Number(minPriceFilter))) &&
      (!maxPriceFilter || (item.price !== '' && Number(item.price) <= Number(maxPriceFilter)))
    );
  }

  function listingCard(item) {
    const card = el('article', { className: 'usta-card' });
    const cardPhotos = item.photos && item.photos.length ? item.photos : (item.photo ? [item.photo] : []);
    const gallery = el('div', { className:'usta-card-gallery', 'aria-label':'Фотографии объявления' });
    if (cardPhotos.length) {
      const track = el('div', { className:'usta-card-gallery-track' });
      const dots = el('div', { className:'usta-card-gallery-dots', 'aria-hidden':'true' });
      const dotNodes = cardPhotos.map((_,index)=>el('span',{className:'usta-card-gallery-dot'+(index===0?' active':'')}));
      cardPhotos.forEach((url,index)=>{
        const frame=el('div',{className:'usta-card-gallery-frame'});
        frame.append(el('img',{src:url,alt:item.title+' — фото '+(index+1),loading:'lazy'}));
        track.append(frame);
      });
      dots.append(...dotNodes);
      if(cardPhotos.length>1){
        track.addEventListener('scroll',()=>{
          const index=Math.max(0,Math.min(cardPhotos.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))));
          dotNodes.forEach((dot,i)=>dot.classList.toggle('active',i===index));
        },{passive:true});
      } else dots.hidden=true;
      gallery.append(track,dots);
    } else {
      gallery.classList.add('is-empty');
      gallery.append(textNode(categoryLabel(item.cat)));
    }
    const contentButton = el('button', { type:'button', className:'usta-card-content-button', 'aria-label':'Открыть объявление: '+item.title });
    const content = el('div', { className: 'usta-card-content' });
    const modeLabel = item.listing_mode === 'rent' ? 'Аренда' : item.section === 'services' ? 'Услуга' : 'Продажа';
    const priceLabel = item.price ? `${item.price} TJS${item.listing_mode === 'rent' ? ' / ' + ({hour:'час',day:'день',week:'неделю',month:'месяц'}[item.rental_period] || 'период') : ''}` : 'Договорная цена';
    content.append(
      el('div', { className:'usta-price', textContent:priceLabel }),
      el('h3', { textContent:item.title }),
      el('div', { className:'usta-card-meta' },
        el('span', { textContent:item.village || categoryLabel(item.cat) }),
        el('span', { textContent:modeLabel }))
    );
    contentButton.append(content);
    contentButton.onclick=()=>openListing(item);
    card.append(gallery,contentButton);
    const favorite = el('button',{type:'button',className:'usta-favorite-toggle'+(favoriteIds.has(item.id)?' saved':''),textContent:favoriteIds.has(item.id)?'♥':'♡',title:favoriteIds.has(item.id)?'Убрать из избранного':'В избранное','aria-label':favoriteIds.has(item.id)?'Убрать из избранного':'В избранное'});
    favorite.onclick = event => { event.stopPropagation(); toggleFavorite(item); };
    card.append(favorite);
    return card;
  }

  function categoryRow() {
    const row = el('div', { className: 'usta-category-row' });
    categories.forEach(([key, label]) => {
      const button = el('button', {
        type: 'button',
        className: `usta-category${key === category ? ' active' : ''}`,
        textContent: label
      });
      button.onclick = () => { category = key; render(); };
      row.append(button);
    });
    return row;
  }

  function emptyState(title, description) {
    return el('div', { className: 'usta-empty' },
      el('div', {},
        el('strong', { textContent: title }),
        el('span', { textContent: description })));
  }

  function hero() {
    const panel = el('section', { className: 'usta-hero-panel usta-pro-search-panel' });
    const form = el('form', { className: 'usta-search' });
    const input = el('input', { type: 'search', placeholder: 'Поиск товаров, материалов и мастеров', value: search, autocomplete: 'off', 'aria-label': 'Поиск по объявлениям' });
    const submit = el('button', { type: 'submit', className: 'usta-primary-button usta-search-submit', title: 'Найти', 'aria-label': 'Найти' });
    submit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"></circle><path d="m16 16 4.2 4.2"></path></svg>';
    form.onsubmit = event => { event.preventDefault(); search = input.value.trim(); render(); };
    form.append(input, submit);
    panel.append(form);
    return panel;
  }

  function renderHome() {
    const panel = hero();
    const sectionButtons = el('div', { className: 'usta-pro-sections', role: 'group', 'aria-label': 'Тип объявлений' });
    [
      ['catalog','Материалы и товары'],
      ['services','Мастера и услуги']
    ].forEach(([key,title]) => {
      const b = el('button', { type:'button', className:'usta-pro-section'+(selectedSection===key?' active':''), textContent:title, 'aria-pressed':String(selectedSection===key) });
      b.onclick = () => { selectedSection = key; category = 'all'; categoriesExpanded = false; render(); };
      sectionButtons.append(b);
    });
    const filters = el('div', { className:'usta-category-row usta-pro-categories'+(categoriesExpanded?' is-expanded':'') });
    const visibleCategories = selectedSection === 'all' ? serviceCategories : (categorySets[selectedSection] || []);
    [['all','Все'],...visibleCategories].forEach(([key,label]) => {
      const b = el('button',{type:'button',className:`usta-category${key===category?' active':''}`,textContent:label});
      b.onclick=()=>{category=key;render();};
      filters.append(b);
    });
    const advancedFilters = el('form',{className:'usta-advanced-filters'});
    const city = el('input',{type:'search',placeholder:'Город или район',value:cityFilter});
    const minPrice = el('input',{type:'number',min:'0',placeholder:'Цена от',value:minPriceFilter});
    const maxPrice = el('input',{type:'number',min:'0',placeholder:'Цена до',value:maxPriceFilter});
    const applyFilters = el('button',{type:'submit',className:'usta-primary-button',textContent:'Фильтры'});
    advancedFilters.onsubmit = event => {
      event.preventDefault();
      cityFilter = city.value.trim();
      minPriceFilter = minPrice.value.trim();
      maxPriceFilter = maxPrice.value.trim();
      render();
    };
    advancedFilters.append(city,minPrice,maxPrice,applyFilters);
    const results = filteredListings('offer');
    const heading = el('div',{className:'usta-pro-feed-heading'},
      el('div',{},el('h2',{textContent:selectedSection==='all'?'':sectionNames[selectedSection]})),
      el('div',{className:'usta-pro-feed-actions'},
        el('button',{type:'button',className:'usta-pro-filter-toggle',textContent:categoriesExpanded?'Скрыть категории':'Категории',hidden:selectedSection==='all',onclick:()=>{categoriesExpanded=!categoriesExpanded;filters.classList.toggle('is-expanded',categoriesExpanded);}}),
        el('button',{type:'button',className:'usta-pro-filter-toggle',textContent:'Фильтры',onclick:()=>advancedFilters.classList.toggle('is-open')}))
    );
    app().replaceChildren(
      panel,
      sectionButtons,
      filters,
      ...(results.length?[heading,advancedFilters,el('section',{className:'usta-grid usta-pro-feed'},...results.map(listingCard))]:[])
    );
  }

  function renderNeeds() {
    route = 'home';
    selectedSection = 'services';
    category = 'all';
    renderHome();
  }

  function listingForm(existing = null) {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session) { auth && auth.showAuthModal(); return; }
    if (existing && existing.user_id !== auth.session.user.id) { toast('Редактировать можно только своё объявление.'); return; }
    const panel = el('section', { className:'usta-panel usta-form' });
    const section = el('select');
    [['materials','Стройматериалы'],['services','Мастер / Услуга'],['goods','Товары и аренда']].forEach(([v,l])=>section.append(el('option',{value:v,textContent:l})));
    const mode = el('select');
    const cat = el('select');
    const customCat = el('input',{type:'text',placeholder:'Если нет в списке — укажите свою категорию'});
    const subcategory = el('input',{type:'text',placeholder:'Название товара, материала или специализация'});
    const title = el('input',{type:'text',maxLength:80,placeholder:'Название объявления',required:true});
    const desc = el('textarea',{maxLength:3000,rows:3,placeholder:'Кратко опишите товар или услугу (необязательно)'});
    const price = el('input',{type:'number',min:'0',step:'1',placeholder:'Цена в сомони'});
    const rentalPeriod = el('select');
    [['hour','За час'],['day','За день'],['week','За неделю'],['month','За месяц']].forEach(([v,l])=>rentalPeriod.append(el('option',{value:v,textContent:l})));
    const village = el('input',{type:'text',maxLength:80,placeholder:'Город или район'});
    const name = el('input',{type:'text',maxLength:80,placeholder:'Имя'});
    const phone = el('input',{type:'tel',maxLength:20,placeholder:'Телефон'});
    const photoFile = el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',multiple:true});
    const photoHint = el('p',{className:'usta-muted',textContent:'До 10 фотографий · JPG, PNG или WebP · до 8 МБ каждая'});
    const photoPreview = el('div',{className:'usta-upload-previews'});
    photoFile.onchange=()=>{const files=Array.from(photoFile.files||[]);photoPreview.replaceChildren(...files.slice(0,10).map(file=>{const img=el('img',{alt:file.name});img.src=URL.createObjectURL(file);return el('div',{className:'usta-upload-preview'},img);}));if(files.length>10)photoHint.textContent='Выбрано '+files.length+' файлов. Будут загружены первые 10.';else photoHint.textContent='Выбрано фотографий: '+files.length+' из 10.';};
    const error = el('p',{className:'usta-error'});
    function field(label,control){return el('div',{className:'usta-field'},el('label',{textContent:label}),control);}
    function refreshOptions(){
      const set=categorySets[section.value]||goodsCategories;
      cat.replaceChildren(...set.map(([v,l])=>el('option',{value:v,textContent:l})),el('option',{value:'__custom__',textContent:'Другая категория'}));
      mode.replaceChildren();
      if(section.value==='services') mode.append(el('option',{value:'service',textContent:'Предоставляю услугу'}));
      else mode.append(el('option',{value:'sale',textContent:'Продажа'}),el('option',{value:'rent',textContent:'Аренда'}));
      rentalPeriod.hidden=mode.value!=='rent';
    }
    section.onchange=refreshOptions;
    mode.onchange=()=>{rentalPeriod.hidden=mode.value!=='rent';};
    cat.onchange=()=>{customCat.hidden=cat.value!=='__custom__';};
    refreshOptions();
    if(existing){
      section.value=existing.section||'services'; refreshOptions();
      mode.value=existing.listing_mode||'service';
      subcategory.value=existing.subcategory||'';
      title.value=existing.title||''; desc.value=existing.desc||'';
      price.value=existing.price||''; village.value=existing.village||'';
      name.value=existing.name||''; phone.value=existing.phone||'';
      rentalPeriod.value=existing.rental_period||'day';
      if([...cat.options].some(option=>option.value===existing.cat)) cat.value=existing.cat;
      else {cat.value='__custom__';customCat.value=existing.cat||'';}
      customCat.hidden=cat.value!=='__custom__';
      rentalPeriod.hidden=mode.value!=='rent';
    } else { customCat.hidden=true; rentalPeriod.hidden=true; }
    const submit=el('button',{type:'button',className:'usta-primary-button',textContent:existing?'Сохранить изменения':'Опубликовать объявление'});
    submit.onclick=async()=>{
      const digits=phone.value.replace(/\D/g,'');
      if(!title.value.trim()||digits.length<9||digits.length>15){error.textContent='Укажите название и корректный телефон.';return;}
      const selectedPhotos=Array.from(photoFile.files||[]).slice(0,10);
      if(!existing&&!selectedPhotos.length){error.textContent='Добавьте хотя бы одну фотографию.';return;}
      if(cat.value==='__custom__'&&!customCat.value.trim()){error.textContent='Введите название своей категории.';return;}
      if(mode.value==='rent'&&!rentalPeriod.value){error.textContent='Выберите период аренды.';return;}
      submit.disabled=true;error.textContent='';
      try{
        const uploadedPhotos=selectedPhotos.length?await Promise.all(selectedPhotos.map(uploadListingPhoto)):(existing?(existing.photos&&existing.photos.length?existing.photos:(existing.photo?[existing.photo]:[])):[]);
        const photo=uploadedPhotos[0]||null;
        const payload={
          kind:'offer',section:section.value,listing_mode:mode.value,
          cat:cat.value==='__custom__'?customCat.value.trim():cat.value,
          subcategory:subcategory.value.trim(),title:title.value.trim(),description:desc.value.trim()||null,
          price:price.value?Number(price.value):null,village:village.value.trim(),name:name.value.trim(),
          phone:phone.value.trim(),photo_url:photo,photo_urls:uploadedPhotos,rental_period:mode.value==='rent'?rentalPeriod.value:null
        };
        let saved;
        if(existing){
          const {data,error:updateError}=await auth.client.from('listings').update(payload).eq('id',existing.id).eq('user_id',auth.session.user.id).select().single();
          if(updateError) throw updateError;
          saved=auth.client && data ? {
            ...existing,cat:data.cat,title:data.title,desc:data.description,price:data.price?String(data.price):'',
            village:data.village,name:data.name,phone:data.phone,photo:data.photo_url,photos:data.photo_urls||[data.photo_url].filter(Boolean),section:data.section,
            listing_mode:data.listing_mode,subcategory:data.subcategory,rental_period:data.rental_period
          } : existing;
          toast('Изменения сохранены');
        } else {
          saved=await auth.saveListing({...payload,desc:payload.description,photo});
          toast('Объявление опубликовано. Оно находится в разделе «Мои».');
        }
        route='mine';\n        await render();\n        updateBottomNav();
      }catch(err){error.textContent=err.message||'Не удалось сохранить объявление.';}
      finally{submit.disabled=false;}
    };
    const advanced = el('details',{className:'usta-form-advanced'},
      el('summary',{textContent:'Дополнительные сведения'}),
      field('Направление',section),field('Тип публикации',mode),field('Категория',cat),field('Своя категория',customCat),
      field('Уточнение',subcategory),field('Описание',desc),
      el('div',{className:'usta-form-grid'},field('Период аренды',rentalPeriod),field('Город или район',village)),
      field('Имя',name)
    );
    panel.append(
      el('div',{className:'usta-form-title'},el('h1',{textContent:existing?'Изменить объявление':'Новое объявление'}),el('p',{textContent:'Заполните основные данные и добавьте фотографию.'})),
      field('Заголовок объявления',title),
      el('div',{className:'usta-form-grid'},field('Цена, сомони',price),field('Телефон',phone)),
      field(existing?'Добавить фотографии':'Фотографии',photoFile),photoHint,photoPreview,
      advanced,
      existing&&(existing.photos||existing.photo)?el('p',{className:'usta-muted',textContent:'Новые фото заменят текущие. Без новых фото старые сохранятся.'}):null,
      error,submit
    );
    app().replaceChildren(panel);
  }

  async function uploadListingPhoto(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Поддерживаются JPG, PNG и WebP.');
    if (file.size > 8 * 1024 * 1024) throw new Error('Размер фотографии не должен превышать 8 МБ.');
    const auth = window.USTA_AUTH;
    if (!auth || !auth.client || !auth.session) throw new Error('Сначала подключите аккаунт и базу данных.');
    const ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
    const path = auth.session.user.id + '/' + crypto.randomUUID() + '.' + ext;
    const { error } = await auth.client.storage.from('listing-photos').upload(path, file, { contentType:file.type, upsert:false });
    if (error) throw error;
    const { data } = auth.client.storage.from('listing-photos').getPublicUrl(path);
    if (!data || !data.publicUrl) throw new Error('Не удалось получить ссылку на фотографию.');
    return data.publicUrl;
  }

  async function openListing(item) {
    currentListing = item;
    route = 'listing';
    const detail = el('section', { className: 'usta-detail' });
    const photo = el('div', { className: 'usta-detail-photo usta-photo-gallery' });
    const detailPhotos = item.photos && item.photos.length ? item.photos : (item.photo ? [item.photo] : []);
    if (detailPhotos.length) {
      const mainImage = el('img', { src: detailPhotos[0], alt: item.title });
      photo.append(mainImage);
      if (detailPhotos.length > 1) {
        const thumbs = el('div', { className: 'usta-photo-thumbs', 'aria-label': 'Фотографии объявления' });
        detailPhotos.forEach((url,index)=>thumbs.append(el('button',{type:'button',className:'usta-photo-thumb'+(index===0?' active':''),'aria-label':'Фото '+(index+1),onclick:()=>{mainImage.src=url;thumbs.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===index));}},el('img',{src:url,alt:'Фото '+(index+1)}))));
        photo.append(thumbs);
      }
    } else photo.append(textNode(categoryLabel(item.cat)));
    const info = el('div', { className: 'usta-panel' });
    info.append(
      el('div', { className: 'usta-eyebrow', textContent: sectionNames[item.section] + ' · ' + categoryLabel(item.cat) }),
      el('h1', { textContent: item.title }),
      el('div', { className: 'usta-price', textContent: item.price ? `${item.price} TJS` : 'Договорная цена' }),
      el('p', { textContent: item.desc || 'Описание не указано.' }),
      el('p', { className:'usta-muted', textContent:item.listing_mode==='rent'?'Аренда · '+({hour:'за час',day:'за день',week:'за неделю',month:'за месяц'}[item.rental_period]||'период'):(item.section==='services'?'Услуга':'Продажа') }),
      el('p', { className: 'usta-muted', textContent: [item.village, item.name].filter(Boolean).join(' · ') || 'Контактные данные не указаны' })
    );
    if (item.status === 'pending_payment' && window.USTA_AUTH && window.USTA_AUTH.profile && item.user_id === window.USTA_AUTH.profile.id) {
      info.append(el('p',{className:'usta-muted',textContent:'Для публикации на 7 дней требуется оплата 10 сомони. Подписка USTA на 3 месяца также откроет публикацию.'}));
      info.append(el('button',{type:'button',className:'usta-primary-button',textContent:'Оплатить 10 сомони и опубликовать',onclick:()=>openPayment('listing',item)}));
    }
    if (item.phone) {
      const digits = item.phone.replace(/\D/g,'');
      info.append(el('div', { className: 'usta-detail-actions' },
        el('a', { href: `tel:+${digits}`, textContent: 'Позвонить' }),
        el('a', { href: `https://wa.me/${digits}`, target: '_blank', rel: 'noopener', textContent: 'Написать в WhatsApp' })
      ));
    }
    const signedInUserId = window.USTA_AUTH && window.USTA_AUTH.session && window.USTA_AUTH.session.user.id;
    if (signedInUserId && item.user_id === signedInUserId) {
      const ownerActions = el('div', { className: 'usta-detail-actions' });
      if (item.status !== 'pending_payment') {
        ownerActions.append(el('button',{type:'button',className:'usta-primary-button',textContent:'Продлить / открыть публикацию',onclick:()=>openPayment('listing',item)}));
      }
      ownerActions.append(el('button',{type:'button',textContent:'Удалить объявление',onclick:async()=>{
        if(!confirm('Удалить объявление?')) return;
        try { await window.USTA_AUTH.deleteListing(item.id); await loadListings(); route='mine'; render(); }
        catch(error) { toast(error.message || 'Не удалось удалить объявление.'); }
      }}));
      info.append(ownerActions);
    }
    if (signedInUserId && item.user_id !== signedInUserId) {
      const auth = window.USTA_AUTH;
      const { data: blockRow, error: blockReadError } = await auth.client.from('user_blocks')
        .select('blocked_id').eq('blocker_id', signedInUserId).eq('blocked_id', item.user_id).maybeSingle();
      const blockButton = el('button', {
        type:'button',
        className:'usta-secondary-button usta-block-user',
        textContent:blockRow ? 'Разблокировать пользователя' : 'Заблокировать пользователя',
        onclick:async()=>{
          blockButton.disabled=true;
          try {
            if(blockRow) {
              const {error}=await auth.client.from('user_blocks').delete().eq('blocker_id',signedInUserId).eq('blocked_id',item.user_id);
              if(error) throw error;
              toast('Пользователь разблокирован.');
              await loadListings();
              openListing(item);
            } else {
              if(!confirm('Заблокировать этого пользователя? Вы больше не будете видеть его объявления и не сможете переписываться.')) return;
              const {error}=await auth.client.from('user_blocks').insert({blocker_id:signedInUserId,blocked_id:item.user_id});
              if(error) throw error;
              toast('Пользователь заблокирован.');
              route='home';
              await render();
            }
          } catch(error) { toast(error.message||'Не удалось изменить блокировку.'); }
          finally { blockButton.disabled=false; }
        }
      });
      if(blockReadError) blockButton.disabled=true;
      info.append(el('div',{className:'usta-detail-actions'},blockButton,
        el('button',{type:'button',className:'usta-primary-button',textContent:'Написать продавцу',onclick:()=>startConversation(item)})));
    } else if (!signedInUserId) {
      info.append(el('div',{className:'usta-detail-actions'},el('button',{type:'button',className:'usta-primary-button',textContent:'Войти и написать продавцу',onclick:()=>window.USTA_AUTH&&window.USTA_AUTH.showAuthModal()})));
    }
    detail.append(photo, info);
    app().replaceChildren(detail);
  }

  function openPayment(purpose, listing, auctionContext) {
    if (!window.USTA_AUTH || !window.USTA_AUTH.session) {
      window.USTA_AUTH && window.USTA_AUTH.showAuthModal();
      return;
    }
    const backdrop = el('div', { className: 'usta-modal-backdrop' });
    const card = el('div', { className: 'usta-auth-card g usta-payment-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'usta-payment-title' });
    const title = purpose === 'subscription'
      ? 'Подписка USTA'
      : purpose === 'listing'
        ? 'Открытие объявления'
        : purpose === 'auction'
          ? 'Оплата ставки TOP-100'
          : 'Оплата';
    const amount = purpose === 'subscription'
      ? '100 TJS'
      : purpose === 'auction'
        ? `${Math.max(1, Number(auctionContext.amountMinor || 0) / 100)} TJS`
        : '10 TJS';
    let provider = 'dc';
    const options = el('div', { className: 'usta-payment-grid' });
    [['dc','Dushanbe City'],['eskhata','Eskhata'],['alif','Alif'],['visa','Visa']].forEach(([key,label]) => {
      const button = el('button', { type: 'button', className: `usta-payment-option${key === provider ? ' selected' : ''}`, textContent: label });
      button.onclick = () => {
        provider = key;
        [...options.children].forEach(node => node.classList.remove('selected'));
        button.classList.add('selected');
      };
      options.append(button);
    });
    const error = el('p', { className: 'usta-error' });
    const submit = el('button', { type: 'button', className: 'main usta-full', textContent: 'Продолжить к оплате' });
    submit.onclick = async () => {
      submit.disabled = true;
      error.textContent = '';
      try {
        const supabase = window.USTA_AUTH.client;
        const idempotency = crypto.randomUUID();
        let orderId;
        if (purpose === 'subscription') {
          const { data, error: rpcError } = await supabase.rpc('create_subscription_order', {
            p_provider: provider, p_idempotency_key: idempotency
          });
          if (rpcError) throw rpcError;
          orderId = data;
        } else if (purpose === 'auction') {
          const { data, error: rpcError } = await supabase.rpc('create_auction_bid_order', {
            p_provider: provider,
            p_event_id: auctionContext.eventId,
            p_listing_id: listing.id,
            p_position: auctionContext.position,
            p_amount_minor: auctionContext.amountMinor,
            p_idempotency_key: idempotency
          });
          if (rpcError) throw rpcError;
          orderId = data;
        } else {
          const { data, error: rpcError } = await supabase.rpc('create_listing_payment_order', {
            p_provider: provider, p_listing_id: listing.id, p_idempotency_key: idempotency
          });
          if (rpcError) throw rpcError;
          orderId = data;
        }
        const { data, error: fnError } = await supabase.functions.invoke('payment-create', {
          body: { order_id: orderId, listing_id: listing ? listing.id : null }
        });
        if (fnError) throw fnError;
        if (!data || !data.checkout_url) {
          throw new Error(data && data.error
            ? data.error
            : 'Платёжный провайдер ещё не подключён. Необходимо настроить API credentials.');
        }
        location.assign(data.checkout_url);
      } catch (err) {
        error.textContent = err.message || 'Не удалось создать платёж.';
      } finally {
        submit.disabled = false;
      }
    };
    const closeModal = () => { backdrop.remove(); document.removeEventListener('keydown', handleEscape); };
    const handleEscape = event => { if (event.key === 'Escape') closeModal(); };
    const heading = el('h2', { id: 'usta-payment-title', textContent: title });
    card.append(
      el('button', { type: 'button', className: 'usta-payment-close', textContent: '×', 'aria-label': 'Закрыть окно оплаты', onclick: closeModal }),
      heading,
      el('p', { className: 'usta-muted', textContent: amount }),
      el('h3', { textContent: 'Способ оплаты' }),
      options,
      el('p', { className: 'usta-muted', textContent: 'Оплата активируется только после подтверждения провайдером и серверной проверкой.' }),
      error,
      submit,
      el('button', { type: 'button', className: 'usta-link usta-full', textContent: 'Отмена', onclick: closeModal })
    );
    backdrop.append(card);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) closeModal(); });
    document.addEventListener('keydown', handleEscape);
    document.body.append(backdrop);
  }

  async function renderTop() {
    app().replaceChildren(el('div', { className: 'usta-loading', textContent: 'Загрузка аукционов…' }));
    const supabase = window.USTA_AUTH && window.USTA_AUTH.client;
    if (!supabase) {
      app().replaceChildren(emptyState('Аукцион недоступен', 'Настройте подключение базы данных.'));
      return;
    }
    const { data, error } = await supabase
      .from('auction_events')
      .select('*')
      .eq('status','active')
      .order('ends_at', { ascending: true })
      .limit(1);
    if (error) {
      app().replaceChildren(emptyState('Аукцион недоступен', 'Не удалось загрузить данные.'));
      return;
    }
    if (!data || !data.length) {
      app().replaceChildren(
        el('div', { className: 'usta-section-head' },
          el('div', {}, el('h2', { textContent: 'TOP-100' }), el('p', { textContent: 'Актуальные позиции участников' }))),
        emptyState('Активных аукционов нет', 'Новый аукцион будет показан здесь после запуска администратором.')
      );
      return;
    }
    const event = data[0];
    const positions = await supabase.from('auction_positions').select('*').eq('event_id', event.id).order('position');
    const ownListings = listings.filter(item =>
      window.USTA_AUTH.profile && item.user_id === window.USTA_AUTH.profile.id
    );
    const bidPanel = el('section', { className: 'usta-panel' });
    bidPanel.append(el('h3', { textContent: 'Подача ставки' }));
    if (!window.USTA_AUTH.session) {
      bidPanel.append(el('p', { className: 'usta-muted', textContent: 'Для участия войдите в аккаунт.' }));
    } else if (!ownListings.length) {
      bidPanel.append(el('p', { className: 'usta-muted', textContent: 'Для ставки сначала опубликуйте объявление.' }));
    } else {
      const listingSelect = el('select');
      ownListings.forEach(item => listingSelect.append(el('option', { value:item.id, textContent:item.title })));
      const positionSelect = el('select');
      (positions.data || []).filter(position => position.status === 'open')
        .forEach(position => positionSelect.append(el('option', { value:String(position.position), textContent:`Позиция ${position.position}` })));
      const amount = el('input', { type:'number', min:'100', step:'1', placeholder:'Ставка, TJS' });
      const submit = el('button', {
        type:'button', className:'usta-primary-button', textContent:'Перейти к оплате ставки',
        onclick: () => {
          const minor = Math.round(Number(amount.value) * 100);
          const listing = ownListings.find(item => item.id === listingSelect.value);
          if (!listing || minor <= 0 || !positionSelect.value) {
            toast('Выберите объявление, позицию и сумму ставки.');
            return;
          }
          openPayment('auction', listing, {
            eventId:event.id,
            position:Number(positionSelect.value),
            amountMinor:minor
          });
        }
      });
      bidPanel.append(
        el('div', { className:'usta-form-grid' },
          el('div', { className:'usta-field' }, el('label', { textContent:'Моё объявление' }), listingSelect),
          el('div', { className:'usta-field' }, el('label', { textContent:'Позиция TOP-100' }), positionSelect)),
        el('div', { className:'usta-field' }, el('label', { textContent:'Ставка в TJS' }), amount),
        submit
      );
    }
    app().replaceChildren(
      el('div', { className: 'usta-section-head' },
        el('div', {}, el('h2', { textContent: event.title }), el('p', { textContent: `Завершение: ${new Date(event.ends_at).toLocaleString('ru-RU')}` })),
      el('section', { className: 'usta-panel' },
        ...(positions.data && positions.data.length
          ? positions.data.map(position => el('div', { className: 'usta-top-row' },
            el('div', { className: 'usta-position', textContent: position.position }),
            el('div', {}, el('strong', { textContent: position.status === 'filled' ? 'Позиция занята' : 'Свободная позиция' })),
            el('span', { className: 'usta-muted', textContent: position.status })))
          : [emptyState('Позиции не созданы', 'Администратор ещё не сформировал позиции аукциона.')]))),
      bidPanel
    );
  }

  function renderMine() {
    const mine=listings.filter(x=>window.USTA_AUTH.profile&&x.user_id===window.USTA_AUTH.profile.id);
    const wrap=el('section',{className:'usta-grid'});
    mine.forEach(item=>{
      const card=el('article',{className:'usta-panel'});
      card.append(listingCard(item));
      const permanent = item.opening_type === 'admin' || (item.opening_type === 'subscription' && !item.expires_at);
      const remaining=item.is_paused&&item.opening_type!=='subscription'?Number(item.paused_remaining_seconds||0):Math.max(0,Math.floor((new Date(item.expires_at||0).getTime()-Date.now())/1000));
      const days=Math.ceil(remaining/86400);
      card.append(el('p',{className:'usta-muted',textContent:item.status==='pending_payment'?'Ожидает оплаты':(permanent?'Без срока действия':(item.is_paused?'На паузе · осталось '+days+' дн.':'Осталось '+days+' дн.'))}));
      const canResume = !!item.is_paused;
      const canPause = item.status === 'active' && !item.is_paused && (!item.expires_at || new Date(item.expires_at).getTime() > Date.now());
      const toggle = el('button',{
        type:'button',
        className:'usta-listing-status-toggle '+(canResume?'is-resume':'is-pause'),
        textContent:canResume?'▶':'Ⅱ',
        title:canResume?'Продолжить публикацию':'Приостановить публикацию',
        'aria-label':canResume?'Продолжить публикацию':'Приостановить публикацию',
        disabled:canResume ? (item.opening_type==='subscription' && item.expires_at && new Date(item.expires_at).getTime()<=Date.now()) : !canPause,
        onclick:async()=>{
          toggle.disabled=true;
          try{
            if(item.is_paused) await window.USTA_AUTH.resumeListing(item.id);
            else await window.USTA_AUTH.pauseListing(item.id);
            await render();
            toast(item.is_paused?'Публикация возобновлена':'Публикация приостановлена');
          } catch(e){
            toast(e.message||'Не удалось изменить статус');
            toggle.disabled=false;
          }
        }
      });
      card.append(toggle);
      wrap.append(card);
    });
    if (!window.USTA_AUTH || !window.USTA_AUTH.session) {
      app().replaceChildren(el('section',{className:'usta-panel usta-feature-page'},el('h1',{textContent:'Мои объявления'}),el('p',{className:'usta-muted',textContent:'Войдите, чтобы управлять своими публикациями.'}),el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>window.USTA_AUTH&&window.USTA_AUTH.showAuthModal()})));
      return;
    }
    app().replaceChildren(...(mine.length?[wrap]:[]));
  }

  function renderProfile() {
    const auth = window.USTA_AUTH;
    const signedIn = !!(auth && auth.session);
    const profile = auth && auth.profile ? auth.profile : {};
    const panel = el('section', { className: 'usta-panel usta-profile-page' });
    const name = profile.full_name || profile.name || (profile.email ? profile.email.split('@')[0] : 'Пользователь USTA');
    if (signedIn) {
      const avatar = el('div', { className: 'usta-profile-avatar', textContent: String(name).trim().charAt(0).toUpperCase() || 'U' });
      panel.append(
        el('div', { className: 'usta-profile-summary' }, avatar,
          el('div', {}, el('strong', { textContent: name }),
            el('p', { className: 'usta-muted', textContent: profile.email || auth.session.user && auth.session.user.email || '' })))
      );
      const installButton = el('button',{type:'button',className:'usta-secondary-button',textContent:'Установить приложение USTA',onclick:async()=>{
        if(deferredInstallPrompt){
          await deferredInstallPrompt.prompt();
          const choice=await deferredInstallPrompt.userChoice;
          deferredInstallPrompt=null;
          toast(choice.outcome==='accepted'?'USTA добавлен на главный экран.':'Установка отменена.');
        } else toast('Откройте меню браузера и выберите «Добавить на главный экран».');
      }});
      panel.append(installButton);
      const permanentAdmin = profile.role === 'admin';
      const subscriptionActive = permanentAdmin || !!(profile.subscription_expires_at && (profile.subscription_expires_at === 'infinity' || new Date(profile.subscription_expires_at).getTime() > Date.now()));
      panel.append(el('div',{className:'usta-profile-subscription'},
        el('div',{},el('strong',{textContent:permanentAdmin?'Администратор · безлимит':subscriptionActive?'Подписка активна':'Подписка не активна'}),
          el('p',{className:'usta-muted',textContent:permanentAdmin?'Подписка и публикации без ограничений':subscriptionActive?(profile.subscription_expires_at === 'infinity'?'Действует бессрочно':'Действует до '+new Date(profile.subscription_expires_at).toLocaleDateString('ru-RU')):'100 сомони · 3 месяца'})),
        permanentAdmin ? null : el('button',{type:'button',className:'usta-primary-button',textContent:subscriptionActive?'Продлить':'Подключить',onclick:()=>openPayment('subscription')})
      ));
      panel.append(
        el('button', { type: 'button', className: 'usta-secondary-button', textContent: 'Избранное', onclick: () => { route = 'favorites'; render(); } }),
        el('button', { type: 'button', className: 'usta-secondary-button', textContent: 'Мои объявления', onclick: () => { route = 'mine'; render(); } }),
        el('button', { type: 'button', className: 'usta-secondary-button', textContent: 'Политика конфиденциальности', onclick: () => auth.showPrivacyPolicy && auth.showPrivacyPolicy() }),
        el('button', { type: 'button', className: 'usta-secondary-button', textContent: 'Настройки cookies', onclick: () => auth.showCookieSettings && auth.showCookieSettings() })
      );
      if (profile.role === 'admin') panel.append(el('button', { type: 'button', className: 'usta-secondary-button', textContent: 'Административная панель', onclick: () => location.assign(new URL('admin', location.origin + location.pathname.replace(/[^/]*$/, '')).href) }));
      panel.append(
        el('button', { type: 'button', className: 'usta-primary-button', textContent: 'Выйти из аккаунта', onclick: async () => { await auth.signOut(); route = 'home'; render(); } }),
        el('button', { type: 'button', className: 'usta-link', textContent: 'Удалить аккаунт', onclick: () => auth.deleteAccount && auth.deleteAccount() })
      );
    } else {
      panel.append(el('button',{type:'button',className:'usta-secondary-button',textContent:'Установить приложение USTA',onclick:()=>{
        if(deferredInstallPrompt) deferredInstallPrompt.prompt();
        else toast('Откройте меню браузера и выберите «Добавить на главный экран».');
      }}));
      panel.append(
        el('p', { className: 'usta-muted', textContent: 'После входа здесь будут ваши данные, объявления и настройки.' }),
        el('button', { type: 'button', className: 'usta-primary-button', textContent: 'Войти или зарегистрироваться', onclick: () => auth && auth.showAuthModal() })
      );
    }
    app().replaceChildren(panel);
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });

  function updateBottomNav() {
    const activeRoute = route === 'listing' ? 'home' : route;
    document.querySelectorAll('[data-bottom-route]').forEach(button => {
      const isActive = button.dataset.bottomRoute === activeRoute;
      button.classList.toggle('is-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const messagesButton = document.querySelector('[data-bottom-route="messages"]');
    if (messagesButton) {
      const oldBadge = messagesButton.querySelector('.usta-nav-badge');
      if (oldBadge) oldBadge.remove();
      if (unreadMessageCount > 0) messagesButton.append(el('span',{className:'usta-nav-badge',textContent:unreadMessageCount>99?'99+':String(unreadMessageCount)}));
    }
    const profileButton = document.querySelector('[data-bottom-profile]');
    if (profileButton) {
      const isActive = activeRoute === 'profile';
      profileButton.classList.toggle('is-active', isActive);
      if (isActive) profileButton.setAttribute('aria-current','page');
      else profileButton.removeAttribute('aria-current');
    }
  }

  async function render() {
    if (route !== 'messages' && messageChannel && window.USTA_AUTH && window.USTA_AUTH.client) {
      window.USTA_AUTH.client.removeChannel(messageChannel);
      messageChannel = null;
    }
    await loadListings();
    if (route === 'materials') { selectedSection='catalog'; category='all'; route='home'; renderHome(); }
    else if (route === 'services') { selectedSection='services'; category='all'; route='home'; renderHome(); }
    else if (route === 'goods') { selectedSection='catalog'; category='all'; route='home'; renderHome(); }
    else if (route === 'home') renderHome();
    else if (route === 'mine') renderMine();
    else if (route === 'favorites') renderFavorites();
    else if (route === 'messages') await renderMessages(currentConversationId);
    else if (route === 'profile') renderProfile();
    else if (route === 'form') listingForm();
    else if (route === 'top') await renderTop();
    else if (route === 'listing' && currentListing) openListing(currentListing);
    updateBottomNav();
  }

  function openDrawer() {
    const drawer = document.getElementById('ustaDrawer');
    const shade = document.getElementById('ustaShade');
    const content = document.getElementById('ustaDrawerContent');
    content.replaceChildren();

    if (window.USTA_AUTH && window.USTA_AUTH.session) {
      const profile = el('div', { className: 'usta-drawer-profile' },
        el('strong', { textContent: (window.USTA_AUTH.profile && (window.USTA_AUTH.profile.full_name || window.USTA_AUTH.profile.email)) || 'Аккаунт USTA' }));
      content.append(profile);
    }
    const menu = el('div', { className: 'usta-drawer-menu' });
    [
      ['Главная','home'],['Подать объявление','form'],['Нужен мастер','services'],['Выйти в топ','top'],['Язык','language'],['Тема','theme']
    ].forEach(([label,key]) => {
      menu.append(el('button', {
        type: 'button',
        textContent: label,
        onclick: () => {
          closeDrawer();
          if (key === 'privacy') window.USTA_AUTH && window.USTA_AUTH.showPrivacyPolicy();
          else if (key === 'cookies') window.USTA_AUTH && window.USTA_AUTH.showCookieSettings();
          else if (key === 'language') toast('Выбор языка будет доступен после подключения переводов.');
          else if (key === 'theme') { document.documentElement.classList.toggle('usta-dark'); try { localStorage.setItem('usta-theme',document.documentElement.classList.contains('usta-dark')?'dark':'light'); } catch (_) {} }
          else if (key === 'favorites') { route='favorites'; render(); }
          else { if(key==='services'){selectedSection='services';route='home';} else if(key==='mine'){route='mine';} else route = key; render(); }
        }
      }));
    });
    if (window.USTA_AUTH && window.USTA_AUTH.session) {
      if (window.USTA_AUTH.profile && window.USTA_AUTH.profile.role === 'admin') {
        menu.append(el('button', { type:'button', textContent:'Административная панель', onclick: () => location.assign(new URL('admin', location.origin + location.pathname.replace(/[^/]*$/, '')).href) }));
      }
      menu.append(el('button', { type:'button', textContent:'Выйти', onclick: async () => { await window.USTA_AUTH.signOut(); closeDrawer(); location.reload(); } }));
      menu.append(el('button', { type:'button', textContent:'Удалить аккаунт', onclick: () => window.USTA_AUTH.deleteAccount() }));
    } else {
      menu.append(el('button', { type:'button', textContent:'Войти или зарегистрироваться', onclick: () => { closeDrawer(); window.USTA_AUTH && window.USTA_AUTH.showAuthModal(); } }));
    }
    content.append(menu);
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden','false');
    shade.classList.add('open');
  }

  function closeDrawer() {
    document.getElementById('ustaDrawer').classList.remove('open');
    document.getElementById('ustaDrawer').setAttribute('aria-hidden','true');
    document.getElementById('ustaShade').classList.remove('open');
  }

  document.addEventListener('click', event => {
    const bottomRouteButton = event.target.closest('[data-bottom-route]');
    if (bottomRouteButton) {
      route = bottomRouteButton.dataset.bottomRoute;
      if (route === 'home') { selectedSection = 'all'; category = 'all'; search = ''; }
      render();
      return;
    }
    if (event.target.closest('[data-bottom-profile]')) {
      route = 'profile';
      render();
      return;
    }
    if (event.target.closest('[data-toggle-theme]')) {
      const dark = document.documentElement.classList.toggle('usta-dark');
      try { localStorage.setItem('usta-theme', dark ? 'dark' : 'light'); } catch (_) {}
      return;
    }
    if (event.target.closest('[data-open-language]')) {
      toast('Переключение языка появится после подключения полного перевода.');
      return;
    }
    const routeButton = event.target.closest('[data-route]');
    if (routeButton) {
      route = routeButton.dataset.route;
      render();
    }
    if (event.target.closest('[data-create-listing]')) { route = 'form'; render(); }
    if (event.target.closest('[data-open-menu]')) openDrawer();
    if (event.target.closest('[data-close-drawer]')) closeDrawer();
  });

  window.addEventListener('popstate', () => {
    if (messageChannel && window.USTA_AUTH && window.USTA_AUTH.client) { window.USTA_AUTH.client.removeChannel(messageChannel); messageChannel = null; }
    currentConversationId = null;
    route = 'home';
    render();
  });

  window.USTA_MARKET = { openPayment, render, toast };
  document.addEventListener('DOMContentLoaded', () => {
    try {
      if (localStorage.getItem('usta-theme') === 'dark') document.documentElement.classList.add('usta-dark');
    } catch (_) {}
    render();
  });
})();
