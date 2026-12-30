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

  let route = 'home';
  let category = 'all';
  let search = '';
  let currentListing = null;
  let listings = [];
  let subscriptions = null;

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
    listings = window.USTA_AUTH ? await window.USTA_AUTH.allListings() : [];
  }

  function categoryLabel(code) {
    const found = categories.find(([key]) => key === code);
    return found ? found[1] : code;
  }

  function filteredListings(kind) {
    const query = search.trim().toLowerCase();
    return listings.filter(item =>
      (!kind || item.kind === kind) &&
      (category === 'all' || item.cat === category) &&
      (!query || [item.title, item.desc, item.village, item.name].join(' ').toLowerCase().includes(query))
    );
  }

  function listingCard(item) {
    const card = el('article', { className: 'usta-card' });
    const button = el('button', { type: 'button', className: 'usta-card-button' });
    button.onclick = () => openListing(item);
    const photo = el('div', { className: 'usta-card-photo' });
    if (item.photo) {
      const img = el('img', { src: item.photo, alt: item.title });
      photo.append(img);
    } else {
      photo.append(textNode(categoryLabel(item.cat)));
    }
    const content = el('div', { className: 'usta-card-content' });
    content.append(
      el('div', { className: 'usta-price', textContent: item.price ? `${item.price} TJS` : 'Договорная цена' }),
      el('h3', { textContent: item.title }),
      el('div', { className: 'usta-card-meta' },
        el('span', { textContent: item.village || categoryLabel(item.cat) }),
        el('span', { textContent: item.kind === 'need' ? 'Нужен мастер' : 'Услуга' }))
    );
    button.append(photo, content);
    card.append(button);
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
    const panel = el('section', { className: 'usta-hero-panel' });
    panel.append(
      el('div', { className: 'usta-eyebrow', textContent: 'USTA Marketplace' }),
      el('h1', { textContent: 'Найдите специалиста или получите заказ' }),
      el('p', { textContent: 'Актуальные объявления мастеров и клиентов в одном месте.' })
    );
    const form = el('form', { className: 'usta-search' });
    const input = el('input', { type: 'search', placeholder: 'Что ищете?', value: search, autocomplete: 'off' });
    const submit = el('button', { type: 'submit', className: 'usta-primary-button', textContent: 'Найти' });
    form.onsubmit = event => { event.preventDefault(); search = input.value.trim(); render(); };
    form.append(input, submit);
    panel.append(form);

    const subscription = el('section', { className: 'usta-panel usta-subscription' });
    subscription.append(
      el('small', { textContent: 'Подписка USTA' }),
      el('strong', { textContent: '100 TJS' }),
      el('span', { textContent: 'Доступ на 3 месяца' }),
      el('button', {
        type: 'button',
        className: 'usta-primary-button',
        textContent: 'Выбрать подписку',
        onclick: () => openPayment('subscription')
      })
    );
    return el('section', { className: 'usta-hero' }, panel, subscription);
  }

  function renderHome() {
    app().replaceChildren(
      hero(),
      el('div', { className: 'usta-section-head' },
        el('div', {}, el('h2', { textContent: 'Категории' }), el('p', { textContent: 'Выберите направление специалиста' })),
        el('span', { className: 'usta-muted', textContent: `${filteredListings('offer').length} объявлений` })),
      categoryRow(),
      el('div', { className: 'usta-section-head' },
        el('div', {}, el('h2', { textContent: 'Популярные услуги' }), el('p', { textContent: 'Актуальные предложения специалистов' }))),
      el('section', { className: 'usta-grid' },
        ...(filteredListings('offer').length
          ? filteredListings('offer').map(listingCard)
          : [emptyState('Объявлений пока нет', 'Опубликуйте первое объявление или измените фильтр.')]))
    );
  }

  function renderNeeds() {
    app().replaceChildren(
      el('div', { className: 'usta-section-head' },
        el('div', {}, el('h2', { textContent: 'Нужен мастер' }), el('p', { textContent: 'Запросы клиентов на услуги' }))),
      categoryRow(),
      el('section', { className: 'usta-grid' },
        ...(filteredListings('need').length
          ? filteredListings('need').map(listingCard)
          : [emptyState('Запросов пока нет', 'Новые запросы появятся здесь после публикации.')]))
    );
  }

  function listingForm() {
    if (!window.USTA_AUTH || !window.USTA_AUTH.session) {
      window.USTA_AUTH && window.USTA_AUTH.showAuthModal();
      return;
    }
    const panel = el('section', { className: 'usta-panel usta-form' });
    const kind = el('select');
    [['offer','Предоставляю услугу'],['need','Ищу мастера']].forEach(([value,label]) =>
      kind.append(el('option', { value, textContent: label })));
    const cat = el('select');
    categories.slice(1).forEach(([value,label]) => cat.append(el('option', { value, textContent: label })));
    const title = el('input', { type: 'text', maxLength: 80, placeholder: 'Краткое название объявления' });
    const desc = el('textarea', { maxLength: 1000, placeholder: 'Подробно опишите услугу или задачу' });
    const price = el('input', { type: 'number', min: '0', step: '1', placeholder: 'Цена в TJS' });
    const village = el('input', { type: 'text', maxLength: 80, placeholder: 'Город или район' });
    const name = el('input', { type: 'text', maxLength: 80, placeholder: 'Имя' });
    const phone = el('input', { type: 'tel', maxLength: 20, placeholder: 'Телефон' });
    const photoFile = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    const error = el('p', { className: 'usta-error' });
    const submit = el('button', { type: 'button', className: 'usta-primary-button', textContent: 'Опубликовать' });

    function field(label, control) {
      return el('div', { className: 'usta-field' }, el('label', { textContent: label }), control);
    }
    submit.onclick = async () => {
      const digits = phone.value.replace(/\D/g,'');
      if (!title.value.trim() || digits.length < 9 || digits.length > 15) {
        error.textContent = 'Укажите название и телефон длиной от 9 до 15 цифр.';
        return;
      }
      submit.disabled = true;
      error.textContent = '';
      let photo = '';
      if (photoFile.files[0]) {
        photo = await readImage(photoFile.files[0]);
      }
      try {
        const saved = await window.USTA_AUTH.saveListing({
          kind: kind.value, cat: cat.value, title: title.value.trim(), desc: desc.value.trim(),
          price: price.value, village: village.value.trim(), name: name.value.trim(),
          phone: phone.value.trim(), photo
        });
        toast('Объявление опубликовано');
        await loadListings();
        openListing(saved);
      } catch (err) {
        error.textContent = err.message || 'Не удалось опубликовать объявление.';
      } finally {
        submit.disabled = false;
      }
    };
    panel.append(
      el('div', { className: 'usta-section-head' },
        el('div', {}, el('h2', { textContent: 'Новое объявление' }), el('p', { textContent: 'Первое объявление бесплатно на 7 дней' }))),
      el('div', { className: 'usta-form-grid' },
        field('Тип объявления', kind), field('Категория', cat)),
      field('Название', title),
      field('Описание', desc),
      el('div', { className: 'usta-form-grid' },
        field('Цена, TJS', price), field('Город или район', village)),
      el('div', { className: 'usta-form-grid' },
        field('Имя', name), field('Телефон', phone)),
      field('Фото', photoFile),
      error,
      submit
    );
    app().replaceChildren(panel);
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }

  function openListing(item) {
    currentListing = item;
    route = 'listing';
    const detail = el('section', { className: 'usta-detail' });
    const photo = el('div', { className: 'usta-detail-photo' });
    if (item.photo) photo.append(el('img', { src: item.photo, alt: item.title }));
    else photo.append(textNode(categoryLabel(item.cat)));
    const info = el('div', { className: 'usta-panel' });
    info.append(
      el('div', { className: 'usta-eyebrow', textContent: categoryLabel(item.cat) }),
      el('h1', { textContent: item.title }),
      el('div', { className: 'usta-price', textContent: item.price ? `${item.price} TJS` : 'Договорная цена' }),
      el('p', { textContent: item.desc || 'Описание не указано.' }),
      el('p', { className: 'usta-muted', textContent: [item.village, item.name].filter(Boolean).join(' · ') || 'Контактные данные не указаны' })
    );
    if (item.phone) {
      const digits = item.phone.replace(/\D/g,'');
      info.append(el('div', { className: 'usta-detail-actions' },
        el('a', { href: `tel:+${digits}`, textContent: 'Позвонить' }),
        el('a', { href: `https://wa.me/${digits}`, target: '_blank', rel: 'noopener', textContent: 'Написать в WhatsApp' })
      ));
    }
    if (window.USTA_AUTH && window.USTA_AUTH.session &&
        (window.USTA_AUTH.profile && window.USTA_AUTH.profile.id)) {
      info.append(el('div', { className: 'usta-detail-actions' },
        el('button', {
          type: 'button',
          textContent: 'Открыть объявление на 7 дней',
          onclick: () => openPayment('listing', item)
        }),
        el('button', {
          type: 'button',
          textContent: 'Удалить объявление',
          onclick: async () => {
            if (!confirm('Удалить объявление?')) return;
            await window.USTA_AUTH.deleteListing(item.id);
            await loadListings();
            route = 'home';
            render();
          }
        })
      ));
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
    const card = el('div', { className: 'usta-auth-card g' });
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
    card.append(
      el('h2', { textContent: title }),
      el('p', { className: 'usta-muted', textContent: amount }),
      el('h3', { textContent: 'Способ оплаты' }),
      options,
      el('p', { className: 'usta-muted', textContent: 'Оплата активируется только после подтверждения провайдером и серверной проверкой.' }),
      error,
      submit,
      el('button', { type: 'button', className: 'usta-link usta-full', textContent: 'Отмена', onclick: () => backdrop.remove() })
    );
    backdrop.append(card);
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

  async function render() {
    await loadListings();
    if (route === 'home') renderHome();
    else if (route === 'needs') renderNeeds();
    else if (route === 'form') listingForm();
    else if (route === 'top') await renderTop();
    else if (route === 'listing' && currentListing) openListing(currentListing);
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
      ['Главная','home'],['Нужен мастер','needs'],['Разместить объявление','form'],['TOP-100','top'],
      ['Политика конфиденциальности','privacy'],['Настройки конфиденциальности','cookies']
    ].forEach(([label,key]) => {
      menu.append(el('button', {
        type: 'button',
        textContent: label,
        onclick: () => {
          closeDrawer();
          if (key === 'privacy') window.USTA_AUTH && window.USTA_AUTH.showPrivacyPolicy();
          else if (key === 'cookies') window.USTA_AUTH && window.USTA_AUTH.showCookieSettings();
          else { route = key; render(); }
        }
      }));
    });
    if (window.USTA_AUTH && window.USTA_AUTH.session) {
      if (window.USTA_AUTH.profile && window.USTA_AUTH.profile.role === 'admin') {
        menu.append(el('button', { type:'button', textContent:'Административная панель', onclick: () => location.assign('/admin') }));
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
    route = 'home';
    render();
  });

  window.USTA_MARKET = { openPayment, render, toast };
  document.addEventListener('DOMContentLoaded', () => render());
})();
