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
  let currentProfileId = null;
  let category = 'all';
  let selectedSection = 'all';
  let categoriesExpanded = false;
  let search = '';
  let cityFilter = '';
  let minPriceFilter = '';
  let maxPriceFilter = '';
  let currentListing = null;
  let listings = [];
  let listingsLoadedAt = 0;
  let listingsRefreshInFlight = null;
  let messageListCache = null;
  let communityListCache = null;
  let messageTab = 'chats';
  let currentLanguage = 'ru';
  let customCategories = [];
  let databaseReady = false;
  let subscriptions = null;
  let customCategoryChannel = null;
  let favoriteIds = new Set();
  let topRanks = new Map();
  let auctionChannel = null;
  let currentConversationId = null;
  let currentCommunityId = null;
  let communityFeedChannel = null;
  let messageChannel = null;
  let deferredInstallPrompt = null;
  let unreadMessageCount = 0;
  let notificationChannel = null;
  let sharedListingHandled = false;
  const listingAuthorCache = new Map();

  const app = () => document.getElementById('app');
  const languageLabels = {ru:'Русский'};
  const translations = {
    en:{
      'Главная':'Home','Подать объявление':'Post an ad','Мои объявления':'My listings','Сообщения':'Messages','Профиль':'Profile','Добавить историю':'Add story','Ваша история':'Your story','Избранное':'Favorites','Поиск':'Search','Нужен мастер':'Find a professional','Выйти в топ':'Promote listing','Админ-панель':'Admin dashboard','Светлая тема':'Light theme','Тёмная тема':'Dark theme','Политика конфиденциальности':'Privacy policy','Настройки cookies':'Cookie settings','Войти или зарегистрироваться':'Sign in or register','Выйти из аккаунта':'Sign out','Удалить аккаунт':'Delete account','Создать':'Create','Создать сообщество':'Create space','Поиск сообщений и людей…':'Search messages and people…','Напишите сообщение…':'Write a message…','Отправить':'Send','Личные переписки':'Private chats','Чаты':'Chats','Группы':'Groups','Каналы':'Channels','Пока нет сообщений':'No messages yet','Когда вам напишут или вы начнёте переписку, она появится здесь.':'New conversations will appear here.','Публикации':'Posts','Подписчики':'Followers','Подписки':'Following','Редактировать профиль':'Edit profile','Сообщение':'Message','Подписаться':'Follow','Вы подписаны':'Following'
    },
    uz:{
      'Главная':'Bosh sahifa','Подать объявление':'E’lon joylash','Мои объявления':'E’lonlarim','Сообщения':'Xabarlar','Профиль':'Profil','Добавить историю':'Hikoya qo‘shish','Ваша история':'Hikoyangiz','Избранное':'Sevimlilar','Поиск':'Qidirish','Нужен мастер':'Usta kerak','Выйти в топ':'TOP ga chiqarish','Админ-панель':'Admin panel','Светлая тема':'Yorug‘ mavzu','Тёмная тема':'Qorong‘i mavzu','Политика конфиденциальности':'Maxfiylik siyosati','Настройки cookies':'Cookie sozlamalari','Войти или зарегистрироваться':'Kirish yoki ro‘yxatdan o‘tish','Выйти из аккаунта':'Hisobdan chiqish','Удалить аккаунт':'Hisobni o‘chirish','Создать':'Yaratish','Создать сообщество':'Guruh yoki kanal yaratish','Поиск сообщений и людей…':'Xabarlar va odamlarni qidirish…','Напишите сообщение…':'Xabar yozing…','Отправить':'Yuborish','Личные переписки':'Shaxsiy chatlar','Чаты':'Chatlar','Группы':'Guruhlar','Каналы':'Kanallar','Пока нет сообщений':'Hozircha xabarlar yo‘q','Публикации':'E’lonlar','Подписчики':'Obunachilar','Подписки':'Obunalar','Редактировать профиль':'Profilni tahrirlash','Сообщение':'Xabar','Подписаться':'Obuna bo‘lish','Вы подписаны':'Obuna bo‘lgansiz'
    },
    tg:{
      'Главная':'Асосӣ','Подать объявление':'Эълон гузоштан','Мои объявления':'Эълонҳои ман','Сообщения':'Паёмҳо','Профиль':'Профил','Добавить историю':'Ҳикоя илова кардан','Ваша история':'Ҳикояи шумо','Избранное':'Дӯстдоштаҳо','Поиск':'Ҷустуҷӯ','Нужен мастер':'Усто лозим','Выйти в топ':'Ба боло баровардан','Админ-панель':'Панели админ','Светлая тема':'Мавзӯи равшан','Тёмная тема':'Мавзӯи торик','Политика конфиденциальности':'Сиёсати махфият','Настройки cookies':'Танзимоти cookies','Войти или зарегистрироваться':'Ворид шудан ё сабти ном','Выйти из аккаунта':'Баромадан','Удалить аккаунт':'Ҳисобро нест кардан','Создать':'Эҷод кардан','Создать сообщество':'Гурӯҳ ё канал эҷод кардан','Поиск сообщений и людей…':'Ҷустуҷӯи паёмҳо ва одамон…','Напишите сообщение…':'Паём нависед…','Отправить':'Фиристодан','Личные переписки':'Чатҳои шахсӣ','Чаты':'Чатҳо','Группы':'Гурӯҳҳо','Каналы':'Каналҳо','Пока нет сообщений':'Ҳоло паём нест','Публикации':'Нашрияҳо','Подписчики':'Обунакунандагон','Подписки':'Обунаҳо','Редактировать профиль':'Таҳрири профил','Сообщение':'Паём','Подписаться':'Обуна шудан','Вы подписаны':'Шумо обуна ҳастед'
    }
  };
  Object.assign(translations.en,{'Материалы и товары':'Materials & goods','Мастера и услуги':'Professionals & services','Рекомендуемые категории':'Recommended categories','Популярное':'Popular','Все':'All','Название':'Name','Описание':'Description','Доступ':'Access','Открытое — видно всем':'Public — visible to everyone','Закрытое — только участникам':'Private — members only','Новое сообщество':'New group or channel','Группа':'Group','Канал':'Channel','Создать':'Create','Опубликовать':'Publish','Напишите публикацию…':'Write a post…','Добавить фото или видео':'Add photos or video','Можно добавить до 10 фото или видео.':'Add up to 10 photos or videos.','Это имя уже используется.':'This name is already taken.','Использованы запрещённые символы.':'Some characters are not allowed.','Название должно содержать от 3 до 60 символов.':'Name must be 3–60 characters.','Чаты':'Chats','Поиск':'Search','Войти':'Sign in','Избранное':'Saved','Удалить':'Delete','Вступить':'Join','Владелец':'Owner','Пока нет публикаций':'No posts yet','Общение':'Discussion','Лента публикаций':'Post feed','Пространство для общения':'Group chat','Написать комментарий…':'Write a comment…','Отправить':'Send','Поделиться':'Share','Язык':'Language'});
  Object.assign(translations.uz,{'Материалы и товары':'Materiallar va mahsulotlar','Мастера и услуги':'Ustalar va xizmatlar','Рекомендуемые категории':'Tavsiya etilgan kategoriyalar','Популярное':'Mashhur','Все':'Barchasi','Название':'Nomi','Описание':'Tavsif','Доступ':'Kirish','Открытое — видно всем':'Ochiq — hammaga ko‘rinadi','Закрытое — только участникам':'Yopiq — faqat a’zolar uchun','Новое сообщество':'Yangi guruh yoki kanal','Группа':'Guruh','Канал':'Kanal','Создать':'Yaratish','Опубликовать':'Joylash','Напишите публикацию…':'Post yozing…','Добавить фото или видео':'Rasm yoki video qo‘shish','Можно добавить до 10 фото или видео.':'10 tagacha rasm yoki video qo‘shish mumkin.','Это имя уже используется.':'Bu nom band.','Использованы запрещённые символы.':'Taqiqlangan belgilar ishlatilgan.','Название должно содержать от 3 до 60 символов.':'Nom 3–60 belgidan iborat bo‘lishi kerak.','Чаты':'Chatlar','Поиск':'Qidirish','Войти':'Kirish','Избранное':'Saqlanganlar','Удалить':'O‘chirish','Вступить':'Qo‘shilish','Владелец':'Egasi','Пока нет публикаций':'Hozircha postlar yo‘q','Общение':'Muloqot','Лента публикаций':'Postlar lentasi','Пространство для общения':'Guruh suhbati','Написать комментарий…':'Izoh yozing…','Отправить':'Yuborish','Поделиться':'Ulashish','Язык':'Til'});
  Object.assign(translations.tg,{'Материалы и товары':'Мавод ва молҳо','Мастера и услуги':'Устоҳо ва хизматрасонӣ','Рекомендуемые категории':'Категорияҳои тавсияшуда','Популярное':'Машҳур','Все':'Ҳама','Название':'Ном','Описание':'Тавсиф','Доступ':'Дастрасӣ','Открытое — видно всем':'Кушода — барои ҳама','Закрытое — только участникам':'Пӯшида — танҳо барои аъзоён','Новое сообщество':'Гурӯҳ ё канали нав','Группа':'Гурӯҳ','Канал':'Канал','Создать':'Эҷод кардан','Опубликовать':'Нашр кардан','Напишите публикацию…':'Матн нависед…','Добавить фото или видео':'Иловаи акс ё видео','Можно добавить до 10 фото или видео.':'То 10 акс ё видео илова кардан мумкин аст.','Это имя уже используется.':'Ин ном аллакай истифода мешавад.','Использованы запрещённые символы.':'Аломатҳои манъшуда истифода шудаанд.','Название должно содержать от 3 до 60 символов.':'Ном бояд аз 3 то 60 аломат бошад.','Чаты':'Чатҳо','Поиск':'Ҷустуҷӯ','Войти':'Ворид шудан','Избранное':'Маҳбубҳо','Удалить':'Нест кардан','Вступить':'Ҳамроҳ шудан','Владелец':'Соҳиб','Пока нет публикаций':'Ҳоло нашрия нест','Общение':'Муошират','Лента публикаций':'Навори нашрияҳо','Пространство для общения':'Чати гурӯҳӣ','Написать комментарий…':'Шарҳ нависед…','Отправить':'Фиристодан','Поделиться':'Мубодила','Язык':'Забон'});
  Object.assign(translations.en,{
    'Войдите, чтобы сохранять интересные объявления.':'Sign in to save listings.','Войдите, чтобы переписываться с продавцами и покупателями.':'Sign in to message buyers and sellers.','Не удалось загрузить сообщества.':'Could not load groups and channels.','Создание сообщества':'Create a group or channel','Посмотреть подписку':'View subscription','Позже':'Later','Пока нет групп':'No groups yet','Пока нет каналов':'No channels yet','Присоединитесь, чтобы публиковать и комментировать.':'Join to post and comment.','Публиковать здесь может владелец сообщества.':'Only the channel owner can publish here.','Напишите сообщение…':'Write a message…','Ответить на историю…':'Reply to story…','Комментарии временно недоступны.':'Comments are temporarily unavailable.','Пока нет ответов.':'No replies yet.','Ответы':'Replies','Копировать':'Copy','Автор объявления':'Listing author','Город или район':'City or district','Цена от':'Minimum price','Цена до':'Maximum price','Фильтры':'Filters','Введите свою категорию':'Enter your category','Что предлагаете?':'What are you offering?','Опишите состояние, характеристики и условия (необязательно)':'Describe condition, features and terms (optional)','Цена в сомони':'Price in somoni','Как к вам обращаться':'Your name','Добавьте до 10 фото или видео из галереи телефона. Фото до 8 МБ, видео до 50 МБ.':'Add up to 10 photos or videos from your phone. Photos up to 8 MB, videos up to 50 MB.','Предоставляю услугу':'I provide a service','Опубликовать объявление':'Publish listing','Выберите файлы прямо из галереи телефона. Можно добавить до 10 файлов.':'Choose files from your phone gallery. Up to 10 files.','Создать публикацию':'Create post','Опубликовано: ':'Published: ','Обновлено: ':'Updated: ','Просмотры: ':'Views: ','Скопировать ID':'Copy ID','Пожаловаться':'Report','Написать в USTA':'Message on USTA','Позвонить':'Call','Продлить / открыть публикацию':'Renew / open post','Удалить объявление':'Delete listing','Комментарии':'Comments','Напишите комментарий…':'Write a comment…','Продолжить к оплате':'Continue to payment','Способ оплаты':'Payment method','Отмена':'Cancel','Фото не добавлено':'No photo added','Ставка':'Bid','Продвинуть объявление':'Promote listing','Приём ставок завершён. Текущий рейтинг сохранён.':'Bidding has ended. Current ranking is saved.','Войти и продвинуть объявление':'Sign in to promote this listing','Сначала опубликуйте объявление и дождитесь его активации.':'Publish the listing and wait for activation first.','Сумма в сомони, от 1':'Amount in somoni, min. 1','Поднять в топ':'Move to top','Моё объявление':'My listing','Сумма ставки, сомони':'Bid amount, somoni','Мои объявления':'My listings','Войдите, чтобы управлять своими публикациями.':'Sign in to manage your posts.','Добавьте подпись…':'Add a caption…','Добавить фото профиля':'Add profile photo','Имя':'Name','Сохранить':'Save','Профиль':'Profile','публикации':'posts','подписчики':'followers','подписки':'following','Редактировать профиль':'Edit profile','Ваша история':'Your story','Общая статистика платформы':'Platform overview','Обновить':'Refresh','Посещения за 7 дней':'Visits in 7 days','Популярные разделы':'Popular sections','Последняя активность':'Recent activity','Политика конфиденциальности':'Privacy policy','Настройки cookies':'Cookie settings','Удалить аккаунт':'Delete account','Выйти из аккаунта':'Sign out','Войти или зарегистрироваться':'Sign in or register'
  });
  Object.assign(translations.uz,{
    'Войдите, чтобы сохранять интересные объявления.':'E’lonlarni saqlash uchun tizimga kiring.','Войдите, чтобы переписываться с продавцами и покупателями.':'Xaridorlar va sotuvchilar bilan yozishish uchun kiring.','Не удалось загрузить сообщества.':'Guruh va kanallarni yuklab bo‘lmadi.','Создание сообщества':'Guruh yoki kanal yaratish','Посмотреть подписку':'Obunani ko‘rish','Позже':'Keyinroq','Пока нет групп':'Hozircha guruhlar yo‘q','Пока нет каналов':'Hozircha kanallar yo‘q','Присоединитесь, чтобы публиковать и комментировать.':'Post va izoh yozish uchun qo‘shiling.','Публиковать здесь может владелец сообщества.':'Bu yerda faqat kanal egasi post joylay oladi.','Напишите сообщение…':'Xabar yozing…','Ответить на историю…':'Hikoyaga javob yozing…','Комментарии временно недоступны.':'Izohlar vaqtincha ishlamayapti.','Пока нет ответов.':'Hozircha javoblar yo‘q.','Ответы':'Javoblar','Копировать':'Nusxalash','Автор объявления':'E’lon muallifi','Город или район':'Shahar yoki tuman','Цена от':'Eng kam narx','Цена до':'Eng yuqori narx','Фильтры':'Filtrlar','Введите свою категорию':'Kategoriyani kiriting','Что предлагаете?':'Nima taklif qilasiz?','Опишите состояние, характеристики и условия (необязательно)':'Holati va xususiyatlarini yozing (ixtiyoriy)','Цена в сомони':'Somonida narx','Как к вам обращаться':'Ismingiz','Предоставляю услугу':'Xizmat ko‘rsataman','Опубликовать объявление':'E’lonni joylash','Создать публикацию':'Post yaratish','Скопировать ID':'ID nusxalash','Пожаловаться':'Shikoyat qilish','Позвонить':'Qo‘ng‘iroq qilish','Удалить объявление':'E’lonni o‘chirish','Комментарии':'Izohlar','Продолжить к оплате':'To‘lovga o‘tish','Способ оплаты':'To‘lov usuli','Отмена':'Bekor qilish','Фото не добавлено':'Rasm qo‘shilmagan','Ставка':'Taklif','Продвинуть объявление':'E’lonni ilgari surish','Поднять в топ':'TOP ga ko‘tarish','Моё объявление':'Mening e’lonim','Мои объявления':'E’lonlarim','Добавить фото профиля':'Profil rasmini qo‘shish','Имя':'Ism','Сохранить':'Saqlash','Профиль':'Profil','публикации':'postlar','подписчики':'obunachilar','подписки':'obunalar','Редактировать профиль':'Profilni tahrirlash','Ваша история':'Hikoyangiz','Обновить':'Yangilash','Популярные разделы':'Mashhur bo‘limlar','Последняя активность':'So‘nggi faollik','Политика конфиденциальности':'Maxfiylik siyosati','Настройки cookies':'Cookie sozlamalari','Удалить аккаунт':'Hisobni o‘chirish','Выйти из аккаунта':'Hisobdan chiqish','Войти или зарегистрироваться':'Kirish yoki ro‘yxatdan o‘tish'
  });
  Object.assign(translations.tg,{
    'Войдите, чтобы сохранять интересные объявления.':'Барои нигоҳ доштани эълонҳо ворид шавед.','Войдите, чтобы переписываться с продавцами и покупателями.':'Барои муошират бо харидорон ва фурӯшандагон ворид шавед.','Не удалось загрузить сообщества.':'Гурӯҳҳо ва каналҳо бор нашуданд.','Создание сообщества':'Эҷоди гурӯҳ ё канал','Посмотреть подписку':'Дидани обуна','Позже':'Баъдтар','Пока нет групп':'Ҳоло гурӯҳ нест','Пока нет каналов':'Ҳоло канал нест','Присоединитесь, чтобы публиковать и комментировать.':'Барои нашр ва шарҳ додан ҳамроҳ шавед.','Публиковать здесь может владелец сообщества.':'Танҳо соҳиби канал метавонад нашр кунад.','Напишите сообщение…':'Паём нависед…','Ответить на историю…':'Ба ҳикоя ҷавоб диҳед…','Комментарии временно недоступны.':'Шарҳҳо муваққатан дастрас нестанд.','Пока нет ответов.':'Ҳоло ҷавоб нест.','Ответы':'Ҷавобҳо','Копировать':'Нусхабардорӣ','Автор объявления':'Муаллифи эълон','Город или район':'Шаҳр ё ноҳия','Цена от':'Нархи аз','Цена до':'Нархи то','Фильтры':'Филтрҳо','Введите свою категорию':'Категорияро ворид кунед','Что предлагаете?':'Чӣ пешниҳод мекунед?','Опишите состояние, характеристики и условия (необязательно)':'Ҳолат ва хусусиятҳоро нависед (ихтиёрӣ)','Цена в сомони':'Нарх бо сомонӣ','Как к вам обращаться':'Номи шумо','Предоставляю услугу':'Хизмат пешниҳод мекунам','Опубликовать объявление':'Эълонро нашр кардан','Создать публикацию':'Эҷоди нашрия','Скопировать ID':'Нусхаи ID','Пожаловаться':'Шикоят кардан','Позвонить':'Занг задан','Удалить объявление':'Нест кардани эълон','Комментарии':'Шарҳҳо','Продолжить к оплате':'Гузаштан ба пардохт','Способ оплаты':'Усули пардохт','Отмена':'Бекор кардан','Фото не добавлено':'Акс илова нашудааст','Ставка':'Пешниҳод','Продвинуть объявление':'Пешбурди эълон','Поднять в топ':'Ба боло баровардан','Моё объявление':'Эълони ман','Мои объявления':'Эълонҳои ман','Добавить фото профиля':'Иловаи акси профил','Имя':'Ном','Сохранить':'Нигоҳ доштан','Профиль':'Профил','публикации':'нашрияҳо','подписчики':'обунакунандагон','подписки':'обунаҳо','Редактировать профиль':'Таҳрири профил','Ваша история':'Ҳикояи шумо','Обновить':'Навсозӣ','Популярные разделы':'Қисмҳои машҳур','Последняя активность':'Фаъолияти охирин','Политика конфиденциальности':'Сиёсати махфият','Настройки cookies':'Танзимоти cookies','Удалить аккаунт':'Ҳисобро нест кардан','Выйти из аккаунта':'Баромадан','Войти или зарегистрироваться':'Ворид шудан ё сабти ном'
  });
  Object.assign(translations.en,{
    'Сантехник':'Plumber','Электрик':'Electrician','Сварщик':'Welder','Техника':'Appliances','Строитель':'Builder','Плотник':'Carpenter','Маляр':'Painter','Плиточник':'Tiler','Кровельщик':'Roofer','Мебельщик':'Furniture maker','Автомастер':'Auto mechanic','Кондиционер':'Air conditioning','Телефоны':'Phones','Уборка':'Cleaning','Грузчик':'Mover','Садовник':'Gardener','Швея':'Tailor','Повар':'Cook','Парикмахер':'Hairdresser','Репетитор':'Tutor','Водитель':'Driver','Цемент и смеси':'Cement and mixes','Кирпич и блоки':'Bricks and blocks','Песок и щебень':'Sand and gravel','Металл и арматура':'Metal and rebar','Пиломатериалы':'Lumber','Кровельные материалы':'Roofing materials','Утеплители':'Insulation','Краски и покрытия':'Paints and coatings','Инструменты':'Tools','Оборудование':'Equipment','Электроника':'Electronics','Товары для дома':'Home goods','Одежда':'Clothing','Стройматериалы':'Building materials','Товары и аренда':'Goods and rentals','Продажа':'For sale','Аренда':'Rent','Услуга':'Service','Другое':'Other','Город или район':'City or district','Договорная цена':'Negotiable price'
  });
  Object.assign(translations.uz,{
    'Сантехник':'Santexnik','Электрик':'Elektrik','Сварщик':'Payvandchi','Техника':'Maishiy texnika','Строитель':'Quruvchi','Плотник':'Duradgor','Маляр':'Bo‘yoqchi','Плиточник':'Plitkachi','Кровельщик':'Tom ustasi','Мебельщик':'Mebel ustasi','Автомастер':'Avto usta','Кондиционер':'Konditsioner','Телефоны':'Telefonlar','Уборка':'Tozalash','Грузчик':'Yuk tashuvchi','Садовник':'Bog‘bon','Швея':'Tikuvchi','Повар':'Oshpaz','Парикмахер':'Sartarosh','Репетитор':'Repetitor','Водитель':'Haydovchi','Цемент и смеси':'Sement va qorishmalar','Кирпич и блоки':'G‘isht va bloklar','Песок и щебень':'Qum va shag‘al','Металл и арматура':'Metall va armatura','Пиломатериалы':'Yog‘och materiallar','Кровельные материалы':'Tom yopish materiallari','Утеплители':'Issiqlik izolyatsiyasi','Краски и покрытия':'Bo‘yoqlar va qoplamalar','Инструменты':'Asboblar','Оборудование':'Uskunalar','Электроника':'Elektronika','Товары для дома':'Uy jihozlari','Одежда':'Kiyim','Стройматериалы':'Qurilish materiallari','Товары и аренда':'Mahsulotlar va ijara','Продажа':'Sotuv','Аренда':'Ijara','Услуга':'Xizmat','Другое':'Boshqa','Город или район':'Shahar yoki tuman','Договорная цена':'Kelishiladi'
  });
  Object.assign(translations.tg,{
    'Сантехник':'Сантехник','Электрик':'Барқчӣ','Сварщик':'Кафшергар','Техника':'Техника','Строитель':'Сохтмончӣ','Плотник':'Дуредгар','Маляр':'Рангмол','Плиточник':'Плиткачӣ','Кровельщик':'Бомпӯш','Мебельщик':'Устои мебел','Автомастер':'Устои мошин','Кондиционер':'Кондиционер','Телефоны':'Телефонҳо','Уборка':'Тозакунӣ','Грузчик':'Боркаш','Садовник':'Боғбон','Швея':'Дӯзанда','Повар':'Ошпаз','Парикмахер':'Ороишгар','Репетитор':'Репетитор','Водитель':'Ронанда','Цемент и смеси':'Семент ва омехтаҳо','Кирпич и блоки':'Хишт ва блокҳо','Песок и щебень':'Рег ва шағал','Металл и арматура':'Металл ва арматура','Пиломатериалы':'Маводи чӯб','Кровельные материалы':'Маводи бомпӯшӣ','Утеплители':'Маводи гармнигоҳдор','Краски и покрытия':'Ранг ва рӯйпӯшҳо','Инструменты':'Асбобҳо','Оборудование':'Таҷҳизот','Электроника':'Электроника','Товары для дома':'Молҳои хона','Одежда':'Либос','Стройматериалы':'Маводи сохтмон','Товары и аренда':'Молҳо ва иҷора','Продажа':'Фурӯш','Аренда':'Иҷора','Услуга':'Хизмат','Другое':'Дигар','Город или район':'Шаҳр ё ноҳия','Договорная цена':'Нарх мувофиқа мешавад'
  });
  Object.assign(translations.en,{'Изменить цену':'Edit price','На паузу':'Pause','Продолжить':'Resume','Написать':'Message','Скопировать ID':'Copy ID','Опубликовано: ':'Published: ','Обновлено: ':'Updated: ','Просмотры: ':'Views: ','Лайки':'Likes','Пока нет публикаций':'No posts yet','Язык':'Language'});
  Object.assign(translations.uz,{'Изменить цену':'Narxni o‘zgartirish','На паузу':'To‘xtatish','Продолжить':'Davom ettirish','Написать':'Yozish','Скопировать ID':'ID nusxalash','Опубликовано: ':'Joylangan: ','Обновлено: ':'Yangilangan: ','Просмотры: ':'Ko‘rishlar: ','Лайки':'Yoqtirishlar','Пока нет публикаций':'Hozircha postlar yo‘q','Язык':'Til'});
  Object.assign(translations.tg,{'Изменить цену':'Тағйири нарх','На паузу':'Таваққуф','Продолжить':'Идома додан','Написать':'Навиштан','Скопировать ID':'Нусхаи ID','Опубликовано: ':'Нашр шуд: ','Обновлено: ':'Навсозӣ: ','Просмотры: ':'Тамошо: ','Лайки':'Лайкҳо','Пока нет публикаций':'Ҳоло нашрия нест','Язык':'Забон'});
  function translateValue(value){
    if(typeof value!=='string'||currentLanguage==='ru')return value;
    return (translations[currentLanguage]||{})[value]||value;
  }
  window.USTA_TRANSLATE=translateValue;
  function drawThemeOrbs(dark){
    const orbit=document.querySelector('.usta-theme-orbit');
    const sun=document.querySelector('.usta-theme-orb[data-theme-choice="light"]');
    const moon=document.querySelector('.usta-theme-orb[data-theme-choice="dark"]');
    if(!orbit||!sun||!moon)return;
    orbit.classList.toggle('is-night',!!dark);
    orbit.classList.toggle('is-day',!dark);
    [[sun,!dark],[moon,!!dark]].forEach(([button,active])=>{
      // Keep legacy inline values for older browser/test compatibility;
      // v86 CSS !important rules control the animated sky positions.
      button.style.left=button.dataset.themeChoice==='light'?'28%':'72%';
      button.style.top='50%';
      button.style.transform='translate(-50%,-50%)';
      button.style.opacity=active?'1':'.38';
      button.style.transition='filter 220ms ease,transform 220ms ease';
      button.classList.toggle('is-active',active);
      button.setAttribute('aria-pressed',active?'true':'false');
      button.setAttribute('aria-label',button.dataset.themeChoice==='light'?'Светлая тема':'Тёмная тема');
    });
  }
  function setTheme(dark){
    const nextDark=!!dark;
    const changed=document.documentElement.dataset.theme!==(nextDark?'dark':'light');
    document.documentElement.classList.toggle('usta-dark',nextDark);
    if(document.body)document.body.classList.toggle('usta-dark',nextDark);
    document.documentElement.dataset.theme=nextDark?'dark':'light';
    document.documentElement.style.colorScheme=nextDark?'dark':'light';
    const themeMeta=document.querySelector('meta[name="theme-color"]');
    if(themeMeta)themeMeta.setAttribute('content',nextDark?'#101318':'#ffffff');
    document.querySelectorAll('[data-theme-choice]').forEach(button=>{const active=button.dataset.themeChoice===(nextDark?'dark':'light');button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',active?'true':'false');});
    drawThemeOrbs(nextDark);
    try{localStorage.setItem('usta-theme',nextDark?'dark':'light');}catch(_){}
  }
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    const translated={...props};
    ['textContent','placeholder','title','aria-label'].forEach(key=>{if(key in translated)translated[key]=translateValue(translated[key]);});
    Object.assign(node, translated);
    for (const child of children) {
      if (child !== undefined && child !== null) node.append(child);
    }
    return node;
  };
  function textNode(text) { return document.createTextNode(text); }
  function contactIcon(kind) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','22');svg.setAttribute('height','22');
    svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');
    svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
    if(kind==='whatsapp'){
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');
      const bubble=document.createElementNS('http://www.w3.org/2000/svg','path');
      bubble.setAttribute('class','usta-whatsapp-bubble');bubble.setAttribute('d','M20.52 3.48A11.8 11.8 0 0 0 1.9 17.7L.2 24l6.5-1.7a11.8 11.8 0 0 0 5.6 1.4h.01A11.8 11.8 0 0 0 20.52 3.48z');
      bubble.setAttribute('fill','none');bubble.setAttribute('stroke','currentColor');
      const handset=document.createElementNS('http://www.w3.org/2000/svg','path');
      handset.setAttribute('class','usta-whatsapp-handset');handset.setAttribute('d','M16.75 13.96c-.27-.14-1.6-.79-1.85-.88-.25-.09-.43-.14-.61.14-.18.27-.7.88-.86 1.06-.16.18-.32.2-.59.07-.27-.14-1.14-.42-2.17-1.34-.8-.71-1.34-1.59-1.5-1.86-.16-.27-.02-.42.12-.56.12-.12.27-.32.4-.48.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.48-.07-.14-.61-1.47-.84-2.01-.22-.53-.45-.46-.61-.47l-.52-.01c-.18 0-.48.07-.73.34-.25.27-.96.94-.96 2.3s.98 2.67 1.12 2.85c.14.18 1.93 2.95 4.68 4.14.65.28 1.16.45 1.56.57.65.21 1.24.18 1.71.11.52-.08 1.6-.65 1.82-1.28.23-.63.23-1.17.16-1.28-.07-.11-.25-.18-.52-.32z');
      handset.setAttribute('fill','currentColor');handset.setAttribute('stroke','none');
      svg.append(bubble,handset);return svg;
    }
    const paths={
      call:['M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.63 2.62a2 2 0 0 1-.45 2.11L8 9.73a16 16 0 0 0 6 6l1.28-1.28a2 2 0 0 1 2.11-.45c.84.3 1.72.51 2.62.63A2 2 0 0 1 22 16.92z'],
      whatsapp:['M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z','M9 9a5 5 0 0 0 6 6l1-1-2-2-1 1a3 3 0 0 1-2-2l1-1-2-2z'],
      message:['M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5z','M8 11h8','M8 14h5']
    };
    (paths[kind]||paths.message).forEach(d=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);svg.append(p);});
    return svg;
  }
  function toast(message) {
    const node = document.getElementById('toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove('show'), 3200);
  }

  async function loadListings(force = false) {
    if(!force && listingsLoadedAt && Date.now()-listingsLoadedAt<15000){updateHeaderStats();return;}
    if(listingsRefreshInFlight)return listingsRefreshInFlight;
    listingsRefreshInFlight=(async()=>{
      databaseReady = !!(window.USTA_AUTH && window.USTA_AUTH.client);
      listings = window.USTA_AUTH ? await window.USTA_AUTH.allListings() : [];
      const categoryAuth = window.USTA_AUTH;
      customCategories = [];
      if (categoryAuth && categoryAuth.client) {
        const categoryResult = await categoryAuth.client.from('custom_categories')
          .select('id,section,name,normalized_name').order('name',{ascending:true}).limit(1000);
        if (!categoryResult.error) customCategories = categoryResult.data || [];
        if (!customCategoryChannel) {
          customCategoryChannel = categoryAuth.client.channel('usta-shared-custom-categories')
            .on('postgres_changes',{event:'*',schema:'public',table:'custom_categories'},async()=>{
              const refreshed=await categoryAuth.client.from('custom_categories')
                .select('id,section,name,normalized_name').order('name',{ascending:true}).limit(1000);
              if (!refreshed.error) {customCategories=refreshed.data||[];if(route==='home')renderHome();}
            }).subscribe();
        }
      }
      updateHeaderStats();await refreshTopRanks();favoriteIds=new Set();
      const auth=window.USTA_AUTH;
      if(auth&&auth.session&&auth.client){
        const {data,error}=await auth.client.from('favorites').select('listing_id').eq('user_id',auth.session.user.id);
        if(!error)favoriteIds=new Set((data||[]).map(row=>row.listing_id));
        await refreshUnreadCount();
      }
      listingsLoadedAt=Date.now();
    })();
    try{return await listingsRefreshInFlight;}finally{listingsRefreshInFlight=null;}
  }


  function formatListingDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('ru-RU',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  }

  async function copyText(value, successMessage) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        const field=el('textarea',{value,style:'position:fixed;opacity:0;pointer-events:none'});
        document.body.append(field);field.select();
        const copied=document.execCommand('copy');field.remove();
        if(!copied) throw new Error('copy_failed');
      }
      toast(successMessage || 'Скопировано.');
    } catch (_) { toast('Не удалось скопировать.'); }
  }

  function listingShareUrl(item) {
    const url=new URL(location.href);
    url.search='';
    url.hash='';
    url.searchParams.set('listing',String(item.public_id));
    return url.toString();
  }

  async function shareListing(item) {
    const auth=window.USTA_AUTH;
    const url=listingShareUrl(item);
    const title=item.title||'Объявление USTA';
    const overlay=el('div',{className:'usta-share-overlay',role:'dialog','aria-modal':'true','aria-label':'Поделиться объявлением'});
    const sheet=el('section',{className:'usta-share-sheet'});
    const close=()=>overlay.remove();
    const searchInput=el('input',{type:'search',className:'usta-share-search',placeholder:'Найти человека', 'aria-label':'Найти человека'});
    const searchButton=el('button',{type:'button',className:'usta-share-search-button','aria-label':'Найти человека',title:'Найти человека',innerHTML:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',onclick:()=>searchInput.focus()});
    const searchBar=el('div',{className:'usta-share-searchbar'},searchInput,searchButton);
    const targets=el('div',{className:'usta-share-targets'});
    const status=el('p',{className:'usta-share-status','aria-live':'polite'});
    const sendButton=el('button',{type:'button',className:'usta-share-send',textContent:'Отправить',hidden:true});
    const shareText='Объявление USTA: '+title+'\n'+url;
    const iconButton=(label,svg,handler,extra='')=>el('button',{type:'button',className:'usta-share-icon-button '+extra,'aria-label':label,title:label,innerHTML:svg,onclick:handler});
    const iconSvg=(body)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+body+'</svg>';
    const external=el('div',{className:'usta-share-external'},
      iconButton('Копировать ссылку',iconSvg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'),()=>copyText(url,'Ссылка на объявление скопирована.'),'copy'),
      iconButton('WhatsApp',iconSvg('<path d="M20.2 11.8a8.2 8.2 0 0 1-12.1 7.1L3 20l1.2-4.8a8.2 8.2 0 1 1 16-3.4z"/><path d="M8.2 7.8c.3-.5.7-.5 1-.1l1.1 1.7c.2.3.1.6-.2.9l-.6.6c.6 1.2 1.5 2.1 2.8 2.7l.6-.7c.2-.3.5-.3.8-.2l1.8.9c.4.2.5.6.3 1-.4.8-1.2 1.2-2.1 1.1-3.4-.5-6.7-3.7-7.1-7.1-.1-.4.5-.8 1.6-.8z"/>'),()=>window.open('https://wa.me/?text='+encodeURIComponent(shareText),'_blank','noopener,noreferrer'),'whatsapp'),
      iconButton('Telegram',iconSvg('<path d="m21 3-4 18-6.2-6-3.7 3.5.7-6.3L21 3z"/><path d="m7.8 12.2 8.7-5.5-5.7 8.3"/>'),()=>window.open('https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(title),'_blank','noopener,noreferrer'),'telegram'),
      iconButton('Instagram',iconSvg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>'),async()=>{await copyText(url,'Ссылка скопирована. Откройте Instagram и вставьте её в сообщение или историю.');window.open('https://www.instagram.com/','_blank','noopener,noreferrer');},'instagram')
    );
    sheet.append(el('div',{className:'usta-share-heading'},el('button',{type:'button',textContent:'×','aria-label':'Закрыть',onclick:close})),searchBar,targets,sendButton,status,external);
    overlay.append(sheet);overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
    document.body.append(overlay);
    let entries=[];
    const selected=new Set();
    const entryKey=entry=>entry.type+':'+entry.id;
    const draw=()=>{
      const query=searchInput.value.trim().toLowerCase();
      const visible=entries.filter(entry=>(entry.label+' '+(entry.subtitle||'')).toLowerCase().includes(query));
      targets.replaceChildren(...(visible.length?visible.map(entry=>{
        const key=entryKey(entry),isSelected=selected.has(key);
        const avatar=el('span',{className:'usta-share-target-avatar'});
        if(entry.avatarUrl)avatar.append(el('img',{src:entry.avatarUrl,alt:'',loading:'lazy'}));
        else avatar.textContent=entry.avatar||(entry.type==='chat'?'●':entry.type==='group'?'👥':'📢');
        return el('button',{type:'button',className:'usta-share-target'+(isSelected?' is-selected':''),'aria-pressed':String(isSelected),onclick:()=>{
          if(selected.has(key))selected.delete(key);else selected.add(key);
          draw();
        }},avatar,el('span',{className:'usta-share-target-name',textContent:entry.label}),el('span',{className:'usta-share-target-check',textContent:isSelected?'✓':''}));
      }):[el('p',{className:'usta-muted',textContent:'Ничего не найдено.'})]));
      sendButton.hidden=selected.size===0;
      sendButton.textContent=selected.size>1?'Отправить ('+selected.size+')':'Отправить';
    };
    searchInput.addEventListener('input',draw);
    sendButton.addEventListener('click',async()=>{
      if(!auth||!auth.client||!auth.session||!selected.size)return;
      sendButton.disabled=true;
      const chosen=entries.filter(entry=>selected.has(entryKey(entry)));
      let sent=0;
      for(const entry of chosen){
        const result=entry.type==='chat'
          ?await auth.client.from('conversation_messages').insert({conversation_id:entry.id,sender_id:auth.session.user.id,body:shareText})
          :await auth.client.from('community_posts').insert({community_id:entry.id,author_id:auth.session.user.id,body:shareText,media_paths:[]});
        if(result.error){status.textContent='Не удалось отправить: '+entry.label+'. '+(result.error.message||'');continue;}
        sent++;
      }
      selected.clear();draw();sendButton.disabled=false;
      status.textContent=sent===chosen.length?'Отправлено: '+sent+'.':'Отправлено '+sent+' из '+chosen.length+'.';
      if(sent)toast('Ссылка отправлена.');
    });
    if(auth&&auth.session&&auth.client){
      status.textContent='Загружаем недавние чаты и сообщества…';
      const userId=auth.session.user.id;
      const [chatsResult,communitiesResult,membershipsResult]=await Promise.all([
        auth.client.from('conversations').select('id,buyer_id,seller_id,listing_title,updated_at').or('buyer_id.eq.'+userId+',seller_id.eq.'+userId).order('updated_at',{ascending:false}).limit(30),
        auth.client.from('communities').select('id,owner_id,kind,name,username,description,visibility,avatar_path').order('created_at',{ascending:false}).limit(100),
        auth.client.from('community_members').select('community_id').eq('user_id',userId)
      ]);
      const chats=chatsResult.data||[];
      const otherIds=[...new Set(chats.map(row=>row.buyer_id===userId?row.seller_id:row.buyer_id))];
      const peopleResult=otherIds.length?await auth.client.from('public_profiles').select('id,full_name,username,avatar_url').in('id',otherIds):{data:[]};
      const people=new Map((peopleResult.data||[]).map(person=>[person.id,person]));
      const seenPeople=new Set();
      entries=chats.filter(row=>{const peerId=row.buyer_id===userId?row.seller_id:row.buyer_id;if(seenPeople.has(peerId))return false;seenPeople.add(peerId);return true;}).map(row=>{const other=people.get(row.buyer_id===userId?row.seller_id:row.buyer_id)||{};return {type:'chat',id:row.id,label:other.full_name||(other.username?'@'+other.username:row.listing_title||'Чат'),subtitle:'Личная переписка',avatarUrl:other.avatar_url||'',avatar:(other.full_name||other.username||'U').slice(0,1).toUpperCase()};});
      const joinedCommunityIds=new Set((membershipsResult.data||[]).map(row=>row.community_id));
      const joinedRows=(communitiesResult.data||[]).filter(row=>row.owner_id===userId||joinedCommunityIds.has(row.id));
      const paths=[...new Set(joinedRows.map(row=>row.avatar_path).filter(Boolean))];
      const signedUrls=new Map();
      if(paths.length){const signed=await auth.client.storage.from('community-media').createSignedUrls(paths,3600);if(!signed.error)(signed.data||[]).forEach(row=>{if(row.path&&row.signedUrl)signedUrls.set(row.path,row.signedUrl);});}
      joinedRows.forEach(row=>entries.push({type:row.kind==='group'?'group':'channel',id:row.id,label:row.name,subtitle:row.kind==='group'?'Группа':'Канал',avatar:row.kind==='group'?'👥':'📢',avatarUrl:signedUrls.get(row.avatar_path)||''}));
      status.textContent=entries.length?'Выберите один или несколько контактов, затем нажмите «Отправить».':'Пока нет чатов и сообществ.';
      draw();
    }else{
      status.textContent='Войдите в USTA, чтобы отправлять публикации в чаты, группы и каналы.';
      draw();
    }
    return overlay;
  }

  async function trackListingView(item) {
    const auth=window.USTA_AUTH;
    if(!auth || !auth.client || !item || !item.id) return;
    if(auth.session && auth.session.user.id===item.user_id) return;
    let visitorKey='';
    try {
      visitorKey=localStorage.getItem('usta_visitor_key')||'';
      if(!visitorKey){visitorKey=crypto.randomUUID();localStorage.setItem('usta_visitor_key',visitorKey);}
    } catch (_) { visitorKey=crypto.randomUUID(); }
    const result=await auth.client.from('listing_views').upsert({listing_id:item.id,visitor_key:visitorKey},{onConflict:'listing_id,visitor_key',ignoreDuplicates:true});
    if(result.error) return;
    const response=await auth.client.from('listings').select('view_count').eq('id',item.id).maybeSingle();
    if(response.data) item.view_count=Number(response.data.view_count||0);
  }

  async function reportListing(item) {
    const auth=window.USTA_AUTH;
    if(!auth || !auth.session){auth&&auth.showAuthModal();return;}
    const reason=window.prompt('Причина жалобы:\
1 — Спам\
2 — Мошенничество\
3 — Неверная информация\
4 — Запрещённый контент\
5 — Другое','1');
    if(reason===null)return;
    const reasons={'1':'spam','2':'fraud','3':'wrong_info','4':'prohibited','5':'other'};
    if(!reasons[reason.trim()]){toast('Выберите причину от 1 до 5.');return;}
    const details=window.prompt('Дополнительные сведения (необязательно):','')||null;
    const result=await auth.client.from('listing_reports').insert({listing_id:item.id,reporter_id:auth.session.user.id,reason:reasons[reason.trim()],details:details});
    if(result.error){toast(result.error.code==='23505'?'Вы уже отправляли жалобу на это объявление.':(result.error.message||'Не удалось отправить жалобу.'));return;}
    toast('Жалоба отправлена на проверку.');
  }

  function listingStatus(item) {
    if(item.status==='pending_payment') return 'Ожидает оплаты';
    if(item.is_paused) return 'На паузе';
    if(item.status!=='active' || (item.expires_at && new Date(item.expires_at).getTime()<=Date.now())) return 'Истекло';
    return 'Активно';
  }
  async function refreshTopRanks(eventId = null) {
    const supabase = window.USTA_AUTH && window.USTA_AUTH.client;
    topRanks = new Map();
    if (!supabase) return topRanks;
    if (!eventId) {
      const { data: activeEvents } = await supabase.from('auction_events')
        .select('id').eq('status','active').order('ends_at',{ascending:true}).limit(1);
      eventId = activeEvents && activeEvents[0] && activeEvents[0].id;
      if (!eventId) {
        const { data: settledEvents } = await supabase.from('auction_events')
          .select('id').eq('status','settled').order('settled_at',{ascending:false}).limit(1);
        eventId = settledEvents && settledEvents[0] && settledEvents[0].id;
      }
    }
    if (!eventId) return topRanks;
    const { data, error } = await supabase.from('auction_public_bids')
      .select('listing_id,amount_minor,created_at')
      .eq('event_id',eventId).in('status',['paid','won'])
      .order('amount_minor',{ascending:false}).order('created_at',{ascending:true});
    if (error) return topRanks;
    (data || []).forEach((bid,index) => {
      if (!topRanks.has(bid.listing_id)) topRanks.set(bid.listing_id,index+1);
    });
    return topRanks;
  }

  async function toggleFavorite(item,button=null,countNode=null) {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session) { auth && auth.showAuthModal(); return; }
    if (!auth.client) { toast('База данных не подключена.'); return; }
    const exists = favoriteIds.has(item.id);
    const previousCount = countNode ? Math.max(0,Number(countNode.dataset.count||0)) : 0;
    const nextCount = Math.max(0,previousCount+(exists?-1:1));
    const version = countNode ? Number(countNode.dataset.version||0)+1 : 0;

    // Optimistic UI: update the heart and count before waiting for Supabase.
    if (exists) favoriteIds.delete(item.id); else favoriteIds.add(item.id);
    if (countNode) {
      countNode.dataset.count=String(nextCount);
      countNode.dataset.version=String(version);
      countNode.textContent=countNode.classList.contains('usta-post-like-count')?String(nextCount):compactCount(nextCount);
    }
    if(button) {
      button.classList.toggle('is-liked',!exists);
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8z"/></svg>';
      button.disabled=true;
    }

    const result = exists
      ? await auth.client.from('favorites').delete().eq('listing_id', item.id).eq('user_id', auth.session.user.id)
      : await auth.client.from('favorites').insert({ listing_id: item.id, user_id: auth.session.user.id });

    if (result.error) {
      if (exists) favoriteIds.add(item.id); else favoriteIds.delete(item.id);
      if (countNode && Number(countNode.dataset.version||0)===version) {
        countNode.dataset.count=String(previousCount);
        countNode.textContent=countNode.classList.contains('usta-post-like-count')?String(previousCount):compactCount(previousCount);
      }
      if(button)button.classList.toggle('is-liked',exists);
      toast(result.error.message || 'Не удалось изменить лайк.');
      if(button)button.disabled=false;
      return;
    }

    // Reconcile with the server's authoritative count, without allowing an
    // older initial count request to overwrite the optimistic update.
    if(countNode) {
      const countResult=await auth.client.rpc('get_listing_like_count',{p_listing_id:item.id});
      if(!countResult.error && Number(countNode.dataset.version||0)===version) {
        const confirmed=Math.max(0,Number(countResult.data||0));
        countNode.dataset.count=String(confirmed);
        countNode.textContent=countNode.classList.contains('usta-post-like-count')?String(confirmed):compactCount(confirmed);
      }
    }
    if(button)button.disabled=false;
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
    await auth.client.from('chat_hidden_conversations').delete().eq('user_id',auth.session.user.id).eq('conversation_id',data);
    currentConversationId = data;
    route = 'messages';
    await renderMessages(currentConversationId);
    updateBottomNav();
  }

  async function startDirectConversation(recipientId) {
    const auth=window.USTA_AUTH;if(!auth||!auth.session){auth&&auth.showAuthModal();return;}
    if(!auth.client||!recipientId||recipientId===auth.session.user.id)return;
    const {data,error}=await auth.client.rpc('get_or_create_direct_conversation',{p_recipient_id:recipientId});
    if(error){toast(error.message||'Не удалось начать переписку.');return;}
    await auth.client.from('chat_hidden_conversations').delete().eq('user_id',auth.session.user.id).eq('conversation_id',data);
    currentConversationId=data;messageListCache=null;route='messages';currentProfileId=null;persistNavigationState();await renderMessages(data);updateBottomNav();
  }

  function showCreateMenu(){
    const overlay=el('div',{className:'usta-modal-backdrop usta-create-menu-backdrop'});
    const card=el('section',{className:'usta-create-menu-card',role:'dialog','aria-modal':'true','aria-label':'Создать'});
    const close=el('button',{type:'button',className:'usta-offer-close',textContent:'×','aria-label':'Закрыть',onclick:()=>overlay.remove()});
    const choose=(icon,title,description,action)=>el('button',{type:'button',className:'usta-create-choice',onclick:()=>{overlay.remove();action();}},
      el('span',{className:'usta-create-choice-icon','aria-hidden':'true',textContent:icon}),
      el('span',{className:'usta-create-choice-copy'},el('strong',{textContent:title}),el('small',{textContent:description})),
      el('span',{className:'usta-create-choice-arrow','aria-hidden':'true',textContent:'›'}));
    card.append(close,el('h2',{textContent:'Создать'}),el('p',{className:'usta-muted',textContent:'Выберите, что хотите добавить.'}),
      choose('▧','Публикация','Фото или видео, описание и данные объявления',()=>{route='form';render();}),
      choose('◉','История','Фото или видео на 24 часа',()=>addUserStory()),
      choose('☷','Группа или канал','Создать пространство для общения',()=>{route='messages';render();setTimeout(showCommunityCreationMenu,120);})
    );
    overlay.append(card);overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});document.body.append(overlay);
  }

  function showCommunityCreationMenu(){
    const {card,overlay}=profileModal('Создать');
    card.append(
      el('button',{type:'button',className:'usta-profile-menu-action',textContent:'Группа',onclick:()=>{overlay.remove();showSocialCreationOffer('group');}}),
      el('button',{type:'button',className:'usta-profile-menu-action',textContent:'Канал',onclick:()=>{overlay.remove();showSocialCreationOffer('channel');}})
    );
  }

  function openCommunityCreator(kind) {
    const auth=window.USTA_AUTH;
    if(!auth||!auth.session){auth&&auth.showAuthModal();return;}
    const overlay=el('div',{className:'usta-modal-backdrop'});
    const card=el('form',{className:'usta-community-modal'});
    const name=el('input',{type:'text',maxLength:60,minLength:3,required:true,placeholder:'Название',autocomplete:'off'});
    const description=el('textarea',{rows:2,maxLength:500,placeholder:'Описание (необязательно)'});
    const handle=el('input',{type:'text',maxLength:32,placeholder:'@username',autocomplete:'off',spellcheck:false});
    const avatarInput=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',className:'usta-community-avatar-input'});
    const avatarPreview=el('span',{className:'usta-community-avatar-preview',textContent:kind==='group'?'👥':'📢'});
    const avatarChoose=el('button',{type:'button',className:'usta-community-avatar-choose',textContent:'Добавить фото профиля',onclick:()=>avatarInput.click()});
    avatarInput.addEventListener('change',()=>{const file=avatarInput.files&&avatarInput.files[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){avatarInput.value='';toast('Выберите JPG, PNG или WebP до 8 МБ.');return;}avatarPreview.replaceChildren(el('img',{src:URL.createObjectURL(file),alt:'Предпросмотр фото сообщества'}));avatarChoose.textContent='Изменить фото';});
    const visibility=el('select');
    visibility.append(el('option',{value:'public',textContent:'Открытое — видно всем'}),el('option',{value:'private',textContent:'Закрытое — только участникам'}));
    const error=el('p',{className:'usta-error','aria-live':'polite'});
    const submit=el('button',{type:'submit',className:'usta-primary-button',textContent:'Создать'});
    let nameCheckTimer=null,checkToken=0,nameAvailable=false;
    const validName=value=>/^[\p{L}\p{N}][\p{L}\p{N} .-]{1,58}[\p{L}\p{N}]$/u.test(value);
    const checkName=async()=>{
      const value=name.value.trim(),token=++checkToken;
      if(value.length<3){nameAvailable=false;error.textContent='Название должно содержать от 3 до 60 символов.';error.classList.add('is-invalid');submit.disabled=true;return false;}
      if(!validName(value)){nameAvailable=false;error.textContent='Использованы запрещённые символы.';error.classList.add('is-invalid');submit.disabled=true;return false;}
      const {data,error:queryError}=await auth.client.from('communities').select('id').ilike('name',value).limit(1);
      if(token!==checkToken)return false;
      if(queryError){nameAvailable=false;error.textContent='Не удалось проверить название. Повторите попытку.';error.classList.add('is-invalid');submit.disabled=true;return false;}
      nameAvailable=!(data&&data.length);
      error.textContent=nameAvailable?'':'Это имя уже используется.';
      error.classList.toggle('is-invalid',!nameAvailable);submit.disabled=!nameAvailable;
      return nameAvailable;
    };
    name.addEventListener('input',()=>{
      clearTimeout(nameCheckTimer);
      const value=name.value.trim();
      if(value.length>=3&&!validName(value)){nameAvailable=false;error.textContent='Использованы запрещённые символы.';error.classList.add('is-invalid');submit.disabled=true;return;}
      nameAvailable=false;submit.disabled=true;error.textContent='';error.classList.remove('is-invalid');
      nameCheckTimer=setTimeout(checkName,300);
    });
    handle.addEventListener('input',()=>{handle.value=handle.value.replace(/^@/,'').toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,32);});
    card.append(
      el('button',{type:'button',className:'usta-offer-close',textContent:'×','aria-label':'Закрыть',onclick:()=>overlay.remove()}),
      el('div',{className:'usta-community-symbol',textContent:kind==='group'?'👥':'📢'}),
      el('h2',{textContent:kind==='group'?'Новая группа':'Новый канал'}),
      avatarPreview,avatarChoose,avatarInput,
      el('label',{textContent:'Название'}),name,
      el('label',{textContent:'Описание'}),description,
      el('label',{textContent:'Имя пользователя'}),handle,
      el('label',{textContent:'Доступ'}),visibility,
      error,submit
    );
    submit.disabled=true;
    card.onsubmit=async event=>{
      event.preventDefault();submit.disabled=true;error.textContent='';
      if(!await checkName())return;
      const username=handle.value.trim();
      if(username&&!/^[a-z0-9_]{3,32}$/.test(username)){error.textContent='@username: только латинские буквы, цифры и _. Минимум 3 символа.';error.classList.add('is-invalid');submit.disabled=false;return;}
      const result=await auth.client.rpc('create_community',{p_name:name.value.trim(),p_description:description.value.trim(),p_kind:kind,p_visibility:visibility.value,p_username:handle.value.trim()||null});
      if(result.error){submit.disabled=false;
        const message=result.error.message||'Не удалось создать.';
        error.textContent=/duplicate|unique|уже занят|имя уже/i.test(message)?'Это имя уже используется.':/символ|invalid.*name/i.test(message)?'Использованы запрещённые символы.':message;
        error.classList.add('is-invalid');
        if(/подписк/i.test(message)&&!auth.isAdmin)showSocialCreationOffer(kind);
        return;
      }
      let avatarSaved=false;
      const avatarFile=avatarInput.files&&avatarInput.files[0];
      if(avatarFile){try{await uploadCommunityAvatar(auth.client,result.data,auth.session.user.id,avatarFile);avatarSaved=true;}catch(uploadError){toast('Сообщество создано, но фото не загрузилось: '+(uploadError.message||''));}}
      submit.disabled=false;overlay.remove();communityListCache=null;
      if(!avatarFile||avatarSaved)toast(kind==='group'?'Группа создана.':'Канал создан.');
      openCommunity(result.data);
    };
    overlay.append(card);overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});
    document.body.append(overlay);name.focus();
  }

  function showSocialCreationOffer(kind) {
    const auth=window.USTA_AUTH;
    if(auth&&auth.session&&auth.client){
      const expires=auth.profile&&auth.profile.subscription_expires_at;
      const hasSubscription=expires&&new Date(expires).getTime()>Date.now();
      if(auth.isAdmin||hasSubscription){openCommunityCreator(kind);return;}
    }
    const overlay=el('div',{className:'usta-subscription-offer'});
    const card=el('section',{className:'usta-subscription-offer-card'},
      el('button',{type:'button',className:'usta-offer-close',textContent:'×',onclick:()=>overlay.remove(),'aria-label':'Закрыть'}),
      el('div',{className:'usta-offer-icon',textContent:kind==='group'?'👥':'📢'}),
      el('h2',{textContent:'Создание сообщества'}),
      el('p',{textContent:'Создание пространств доступно с активной подпиской USTA.'}),
      el('strong',{textContent:'100 сомони · 3 месяца'}),
      el('button',{type:'button',className:'usta-primary-button',textContent:'Посмотреть подписку',onclick:()=>{overlay.remove();openPayment('subscription');}}),
      el('button',{type:'button',className:'usta-link',textContent:'Позже',onclick:()=>overlay.remove()})
    );
    overlay.append(card);overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});document.body.append(overlay);
  }

  async function renderCommunities(client,userId,kind=null) {
    const section=el('section',{className:'usta-community-section usta-telegram-list'});
    let communities,members;
    if(communityListCache&&communityListCache.userId===userId&&Date.now()-communityListCache.at<15000){
      communities=communityListCache.communities;members=communityListCache.members;
    }else{
      const [communityResult,memberResult]=await Promise.all([
        client.from('communities').select('id,owner_id,kind,name,username,description,visibility,avatar_path,created_at').order('created_at',{ascending:false}).limit(60),
        client.from('community_members').select('community_id').eq('user_id',userId)
      ]);
      if(communityResult.error){section.append(el('p',{className:'usta-muted',textContent:'Не удалось загрузить сообщества.'}));return section;}
      communities=communityResult.data||[];members=memberResult.data||[];
      communityListCache={userId,communities,members,at:Date.now()};
    }
    const joined=new Set((members||[]).map(row=>row.community_id));
    const avatarUrls=new Map();
    const avatarPaths=[...new Set((communities||[]).map(item=>item.avatar_path).filter(Boolean))];
    if(avatarPaths.length){
      const signed=await client.storage.from('community-media').createSignedUrls(avatarPaths,3600);
      if(!signed.error)(signed.data||[]).forEach(row=>{if(row.path&&row.signedUrl)avatarUrls.set(row.path,row.signedUrl);});
    }
    const list=el('div',{className:'usta-community-list'});
    (communities||[]).filter(item=>!kind||item.kind===kind).forEach(item=>{
      const own=item.owner_id===userId, isJoined=joined.has(item.id);
      const tile=el('article',{className:'usta-community-card',role:'button',tabIndex:0,onclick:()=>openCommunity(item.id),onkeydown:event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openCommunity(item.id);}}});tile.dataset.search=(item.name+' '+(item.username||'')+' '+(item.description||'')).toLowerCase();
      const communityAvatar=el('span',{className:'usta-community-avatar'});
      const avatarUrl=avatarUrls.get(item.avatar_path);
      if(avatarUrl)communityAvatar.append(el('img',{src:avatarUrl,alt:'',loading:'lazy'}));else communityAvatar.textContent=item.kind==='group'?'👥':'📢';
      tile.append(
        communityAvatar,
        el('div',{className:'usta-community-copy'},
          el('strong',{textContent:item.name}),
          el('small',{textContent:(item.kind==='group'?'Общение':'Публикации')+' · @'+(item.username||'usta')}),
          ...(item.description?[el('p',{textContent:item.description})]:[])
        )
      );
      if(own) tile.append(el('span',{className:'usta-community-owner',textContent:'Владелец'}));
      else if(isJoined) tile.append(el('span',{className:'usta-community-owner',textContent:'Вы участник'}));
      const controls=el('div',{className:'usta-community-card-actions'});
      if(!own&&!isJoined&&item.visibility==='public'){
        controls.append(el('button',{type:'button',className:'usta-secondary-button usta-community-join',textContent:'Вступить',onclick:async event=>{
          event.stopPropagation();const button=event.currentTarget;button.disabled=true;
          const result=await client.rpc('join_community',{p_community_id:item.id});
          if(result.error){button.disabled=false;toast(result.error.message||'Не удалось вступить.');return;}
          communityListCache=null;toast('Вы вступили в сообщество.');await renderMessages();
        }}));
      }
      tile.append(controls);
      list.append(tile);
    });
    if(!(communities||[]).some(item=>!kind||item.kind===kind)) list.append(emptyState(kind==='group'?'Пока нет групп':kind==='channel'?'Пока нет каналов':'Пока нет сообществ','Создайте первое пространство для общения.'));
    section.append(list);return section;
  }

  function openUserProfile(userId) { currentProfileId=userId; route='profile'; currentCommunityId=null; currentConversationId=null; trackPageView(); render(); }

  function openCommunity(communityId) {
    currentCommunityId=communityId;
    currentConversationId=null;
    route='community';
    trackPageView();
    render();
  }

  async function uploadCommunityAvatar(client,communityId,userId,file,oldPath=null){
    const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
    if(!file||!extensions[file.type])throw new Error('Для фото сообщества выберите JPG, PNG или WebP.');
    if(file.size>8*1024*1024)throw new Error('Фото сообщества должно быть не больше 8 МБ.');
    const path=communityId+'/'+userId+'/avatar-'+crypto.randomUUID()+'.'+extensions[file.type];
    const uploaded=await client.storage.from('community-media').upload(path,file,{contentType:file.type,upsert:false});
    if(uploaded.error)throw uploaded.error;
    const saved=await client.from('communities').update({avatar_path:path}).eq('id',communityId).eq('owner_id',userId).select('avatar_path').maybeSingle();
    if(saved.error||!saved.data){await client.storage.from('community-media').remove([path]);throw saved.error||new Error('Нет прав изменить фото сообщества.');}
    if(oldPath&&oldPath!==path)await client.storage.from('community-media').remove([oldPath]);
    const signed=await client.storage.from('community-media').createSignedUrl(path,3600);
    return {path,url:signed.data&&signed.data.signedUrl||''};
  }

  async function renderCommunity(communityId) {
    clearPrivateChatMediaUrls();
    const auth=window.USTA_AUTH;
    const client=auth&&auth.client;
    if(!client){app().replaceChildren(emptyState('Сообщества недоступны','Подключение к базе данных не настроено.'));return;}
    app().replaceChildren(renderLoadingSkeleton('feed',4));
    const {data:community,error:communityError}=await client.from('communities')
      .select('id,owner_id,kind,name,username,description,visibility,allow_comments,avatar_path,created_at')
      .eq('id',communityId).maybeSingle();
    if(communityError||!community){app().replaceChildren(emptyState('Сообщество недоступно','Возможно, оно закрыто или удалено.'));return;}
    const userId=auth.session?auth.session.user.id:null;
    const isOwner=!!(userId&&community.owner_id===userId);
    let communityAvatarUrl='';
    if(community.avatar_path){const signed=await client.storage.from('community-media').createSignedUrl(community.avatar_path,3600);if(!signed.error&&signed.data)communityAvatarUrl=signed.data.signedUrl;}
    let isMember=isOwner;
    if(userId&&!isOwner){
      const membership=await client.from('community_members').select('community_id')
        .eq('community_id',communityId).eq('user_id',userId).maybeSingle();
      isMember=!!membership.data;
    }
    if(community.visibility==='private'&&!isMember){
      app().replaceChildren(el('section',{className:'usta-panel usta-community-page'},
        el('button',{type:'button',className:'usta-secondary-button',textContent:'← Сообщения',onclick:()=>{route='messages';currentCommunityId=null;render();}}),
        el('h1',{textContent:community.name}),emptyState('Закрытое сообщество','Публикации доступны только участникам.')));
      return;
    }
    const {data:posts,error}=await client.from('community_posts')
      .select('id,community_id,author_id,body,media_paths,media_types,media_names,latitude,longitude,created_at,updated_at')
      .eq('community_id',communityId).order('created_at',{ascending:community.kind==='group'}).limit(60);
    if(error){app().replaceChildren(emptyState('Не удалось загрузить ленту',error.message));return;}
    const rows=posts||[];
    const mediaUrlMap=new Map();
    await Promise.all(rows.flatMap(post=>(post.media_paths||[]).map(async path=>{const url=await downloadPrivateChatFile(client,'community-media',path);if(url)mediaUrlMap.set(path,url);} )));
    const authorIds=[...new Set(rows.map(post=>post.author_id))];
    const profileResult=authorIds.length?await client.from('public_profiles').select('id,full_name,username,avatar_url').in('id',authorIds):{data:[]};
    const profileMap=new Map((profileResult.data||[]).map(profile=>[profile.id,profile]));
    const postIds=rows.map(post=>post.id);
    const commentResult=community.allow_comments&&postIds.length
      ?await client.from('community_post_comments').select('id,post_id,author_id,body,created_at').in('post_id',postIds).order('created_at',{ascending:true})
      :{data:[]};
    const comments=commentResult.data||[];
    const commentAuthors=[...new Set(comments.map(comment=>comment.author_id))];
    const commentProfileResult=commentAuthors.length
      ?await client.from('public_profiles').select('id,full_name,username,avatar_url').in('id',commentAuthors)
      :{data:[]};
    const commentProfileMap=new Map((commentProfileResult.data||[]).map(profile=>[profile.id,profile]));
    const [statsResult,ownReactions]=await Promise.all([
      postIds.length?client.from('community_post_stats').select('post_id,reaction_count,comment_count').in('post_id',postIds):Promise.resolve({data:[]}),
      userId&&postIds.length?client.from('community_post_reactions').select('post_id').eq('user_id',userId).in('post_id',postIds):Promise.resolve({data:[]})
    ]);
    const statsMap=new Map((statsResult.data||[]).map(stat=>[stat.post_id,stat]));
    const reacted=new Set((ownReactions.data||[]).map(row=>row.post_id));
    const countMap=new Map((statsResult.data||[]).map(stat=>[stat.post_id,Number(stat.reaction_count||0)]));
    const back=el('button',{type:'button',className:'usta-community-back',textContent:'‹',title:'Назад к сообщениям','aria-label':'Назад к сообщениям',onclick:()=>{route='messages';currentCommunityId=null;render();}});
    const avatarPicker=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',className:'usta-community-avatar-input'});
    const avatar=el(isOwner?'button':'div',{type:isOwner?'button':undefined,className:'usta-community-avatar'+(isOwner?' is-editable':''),title:isOwner?'Изменить фото сообщества':'Фото сообщества','aria-label':isOwner?'Изменить фото сообщества':'Фото сообщества',onclick:()=>{if(isOwner)avatarPicker.click();}});
    const drawAvatar=url=>{avatar.replaceChildren();if(url)avatar.append(el('img',{src:url,alt:'Фото сообщества',loading:'lazy'}));else avatar.textContent=community.kind==='group'?'👥':'📢';if(isOwner)avatar.append(el('span',{className:'usta-community-avatar-edit',textContent:'+'}));};
    drawAvatar(communityAvatarUrl);
    avatarPicker.addEventListener('change',async()=>{const file=avatarPicker.files&&avatarPicker.files[0];if(!file)return;try{avatar.disabled=true;const saved=await uploadCommunityAvatar(client,community.id,userId,file,community.avatar_path);community.avatar_path=saved.path;communityAvatarUrl=saved.url;drawAvatar(saved.url);communityListCache=null;toast('Фото сообщества обновлено.');}catch(error){toast(error.message||'Не удалось обновить фото сообщества.');}finally{avatar.disabled=false;avatarPicker.value='';}});
    const writeButton=el('button',{type:'button',className:'usta-community-write-button',textContent:'Написать',onclick:()=>{
      if(!userId){auth.showAuthModal();return;}
      const target=feed.querySelector('.usta-instagram-composer textarea')||feed.querySelector('.usta-comment-form input');
      if(target){target.scrollIntoView({behavior:'smooth',block:'center'});target.focus();}
      else toast('Здесь пока нет поля для публикации.');
    }});
    const heading=el('header',{className:'usta-community-feed-heading usta-telegram-community-header'},
      back,avatar,avatarPicker,
      el('div',{className:'usta-community-copy'},el('h1',{textContent:community.name}),el('p',{textContent:'@'+(community.username||'usta')})),
      ...(isOwner?[el('span',{className:'usta-community-owner',textContent:'Владелец'})]:[]),
      writeButton
    );
    const feed=el('section',{className:'usta-community-feed'});
    let communityComposer=null;
    if((community.kind==='group'&&isMember)||(community.kind==='channel'&&isOwner)){
      const composer=el('form',{className:'usta-post-composer usta-instagram-composer usta-community-chat-composer'+(community.kind==='group'?' usta-group-composer':'')});
      const input=el('textarea',{rows:2,maxLength:5000,placeholder:'Напишите публикацию…'});
      const photoPicker=el('input',{type:'file',accept:'image/*,video/*,audio/*,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip',multiple:true,className:'usta-community-photo-picker'});
      let pendingLocation=null,activeCommunitySend=null;
      const photoHint=el('small',{className:'usta-muted',textContent:'Можно добавить до 10 файлов.'});
      photoPicker.onchange=()=>{photoHint.textContent=[...(photoPicker.files||[])].length+' из 10 выбрано';};
      const attachMenu=el('div',{className:'usta-chat-attach-menu usta-community-attach-menu',hidden:true});
      const addMedia=el('button',{type:'button',className:'usta-add-media-button usta-chat-tool',textContent:'＋',title:'Прикрепить','aria-label':'Прикрепить',onclick:()=>attachMenu.hidden=!attachMenu.hidden});
      const chooseCommunityFiles=(label,accept)=>el('button',{type:'button',textContent:label,onclick:()=>{photoPicker.accept=accept;photoPicker.multiple=label!=='Файл';attachMenu.hidden=true;photoPicker.click();}});
      const locationChoice=el('button',{type:'button',textContent:'Местоположение',onclick:()=>{
        attachMenu.hidden=true;
        if(!navigator.geolocation){toast('Геолокация не поддерживается.');return;}
        locationChoice.disabled=true;navigator.geolocation.getCurrentPosition(pos=>{pendingLocation={latitude:pos.coords.latitude,longitude:pos.coords.longitude};photoHint.textContent='Местоположение добавлено';locationChoice.disabled=false;},()=>{locationChoice.disabled=false;toast('Разрешите доступ к геолокации.');},{enableHighAccuracy:true,timeout:12000});
      }});
      attachMenu.append(chooseCommunityFiles('Фото','image/*'),chooseCommunityFiles('Видео','video/*'),chooseCommunityFiles('Файл','application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip'),locationChoice);
      const submit=el('button',{type:'submit',className:'usta-chat-send',textContent:'➤','aria-label':community.kind==='group'?'Отправить':'Опубликовать'});
      const cancelUpload=el('button',{type:'button',className:'usta-chat-cancel-upload',textContent:'Отменить отправку',hidden:true,onclick:()=>{if(activeCommunitySend){activeCommunitySend.cancelled=true;activeCommunitySend.controller?.abort();cancelUpload.disabled=true;cancelUpload.textContent='Отменяем…';}}});
      const field=el('div',{className:'usta-chat-input-field usta-community-composer-field'},addMedia,attachMenu,input,submit);
      composer.append(field,el('div',{className:'usta-composer-actions'},photoHint,photoPicker,cancelUpload));
      composer.onsubmit=async event=>{
        event.preventDefault();const body=input.value.trim(),files=[...(photoPicker.files||[])];if(!body&&!files.length&&!pendingLocation)return;
        if(files.length>10){toast('Можно добавить не больше 10 фото или видео.');return;}
        const allowed={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','audio/webm':'webm','audio/mp4':'m4a','audio/ogg':'ogg','audio/mpeg':'mp3','application/pdf':'pdf','text/plain':'txt','application/msword':'doc','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx','application/vnd.ms-excel':'xls','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'xlsx','application/vnd.ms-powerpoint':'ppt','application/vnd.openxmlformats-officedocument.presentationml.presentation':'pptx','application/zip':'zip'};
        if(files.some(file=>!allowed[file.type]||file.size>(file.type.startsWith('video/')?100:file.type.startsWith('audio/')?25:12)*1024*1024)){toast('Фото и файлы до 12 МБ, видео до 100 МБ, аудио до 25 МБ.');return;}
        submit.disabled=true;const paths=[],mediaTypes=[],mediaNames=[];activeCommunitySend={cancelled:false,controller:new AbortController()};cancelUpload.hidden=false;cancelUpload.disabled=false;cancelUpload.textContent='Отменить отправку';
        for(const file of files){
          const ext=allowed[file.type],path=communityId+'/'+userId+'/'+crypto.randomUUID()+'.'+ext;
          try{
            await uploadPrivateChatFile('community-media',path,file,activeCommunitySend.controller.signal);
          }catch(uploadError){
            const wasCancelled=activeCommunitySend?.cancelled||uploadError.name==='AbortError';
            if(paths.length)await client.storage.from('community-media').remove(paths);
            if(wasCancelled)await client.storage.from('community-media').remove([path]);
            submit.disabled=false;activeCommunitySend=null;cancelUpload.hidden=true;cancelUpload.disabled=false;
            toast(wasCancelled?'Отправка отменена.':uploadError.message||'Не удалось загрузить медиа.');return;
          }
          paths.push(path);mediaTypes.push(file.type.startsWith('audio/')?'audio':file.type.startsWith('video/')?'video':file.type.startsWith('image/')?'image':'file');mediaNames.push(file.name);
          if(activeCommunitySend.cancelled){await client.storage.from('community-media').remove(paths);submit.disabled=false;activeCommunitySend=null;cancelUpload.hidden=true;toast('Отправка отменена.');return;}
        }
        if(activeCommunitySend.cancelled){if(paths.length)await client.storage.from('community-media').remove(paths);submit.disabled=false;activeCommunitySend=null;cancelUpload.hidden=true;toast('Отправка отменена.');return;}
        const result=await client.from('community_posts').insert({community_id:communityId,author_id:userId,body:body||' ',media_paths:paths,media_types:mediaTypes,media_names:mediaNames,latitude:pendingLocation?.latitude??null,longitude:pendingLocation?.longitude??null});
        submit.disabled=false;activeCommunitySend=null;cancelUpload.hidden=true;cancelUpload.disabled=false;
        if(result.error){if(paths.length)await client.storage.from('community-media').remove(paths);toast(result.error.message||'Не удалось опубликовать.');return;}
        pendingLocation=null;photoPicker.value='';toast(community.kind==='group'?'Сообщение отправлено.':'Публикация добавлена.');await renderCommunity(communityId);
      };
      communityComposer=composer;feed.append(composer);
    }else if(community.kind==='group'&&!isMember&&community.visibility==='public'){
      feed.append(el('p',{className:'usta-community-feed-hint',textContent:'Присоединитесь, чтобы публиковать и комментировать.'}));
    }else if(community.kind==='channel'&&!isOwner){
      feed.append(el('p',{className:'usta-community-feed-hint',textContent:'Публиковать здесь может владелец сообщества.'}));
    }
    if(!rows.length)feed.append(emptyState('Пока нет публикаций',community.kind==='channel'?'В этой ленте ещё нет публикаций.':'Будьте первым — начните обсуждение.'));
    rows.forEach(post=>{
      const profile=profileMap.get(post.author_id)||{};
      const authorName=profile.full_name||profile.username||'Участник USTA';
      const avatar=el('span',{className:'usta-post-avatar'});
      if(profile.avatar_url)avatar.append(el('img',{src:profile.avatar_url,alt:'',loading:'lazy'}));else avatar.textContent=authorName.slice(0,1).toUpperCase();
      const postCard=el('article',{className:'usta-post-card'+(community.kind==='group'?' usta-group-message'+(post.author_id===userId?' mine':''):'')});
      if(post.author_id===userId){
        let holdTimer=null,holdTriggered=false;
        const cancelCommunityPost=async()=>{
          if(!confirm('Отменить отправку? Сообщение и вложения будут удалены у всех участников.'))return;
          postCard.classList.add('is-removing');
          if(post.media_paths?.length){const fileRemoval=await client.storage.from('community-media').remove(post.media_paths);if(fileRemoval.error){postCard.classList.remove('is-removing');toast(fileRemoval.error.message||'Не удалось удалить вложения.');return;}}
          const removed=await client.from('community_posts').delete().eq('id',post.id).eq('author_id',userId);
          if(removed.error){postCard.classList.remove('is-removing');toast(removed.error.message||'Не удалось отменить отправку.');return;}
          postCard.remove();
        };
        postCard.addEventListener('pointerdown',()=>{holdTriggered=false;holdTimer=setTimeout(()=>{holdTriggered=true;cancelCommunityPost();},560);},{passive:true});
        ['pointerup','pointercancel','pointerleave'].forEach(name=>postCard.addEventListener(name,()=>{if(holdTimer)clearTimeout(holdTimer);holdTimer=null;},{passive:true}));
        postCard.addEventListener('contextmenu',event=>{event.preventDefault();if(!holdTriggered)cancelCommunityPost();});
      }
      const meta=el('div',{className:'usta-post-author'},avatar,
        el('div',{className:'usta-community-copy'},el('button',{type:'button',className:'usta-post-author-link',textContent:authorName,onclick:()=>openUserProfile(post.author_id)}),
          el('small',{textContent:new Date(post.created_at).toLocaleString('ru-RU',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})})));
      if(userId&&(post.author_id===userId||isOwner)){
        meta.append(el('button',{type:'button',className:'usta-post-delete',textContent:'Удалить',onclick:async()=>{
          if(!confirm('Удалить эту публикацию?'))return;
          const result=await client.from('community_posts').delete().eq('id',post.id);
          if(result.error){toast(result.error.message||'Не удалось удалить.');return;}
          await renderCommunity(communityId);
        }}));
      }
      const body=el('p',{className:'usta-post-body',textContent:post.body});
      const media=el('div',{className:'usta-community-post-media'});
      const mediaTrack=el('div',{className:'usta-community-post-track'});
      (post.media_paths||[]).forEach((path,index)=>{
        const url=mediaUrlMap.get(path);if(!url)return;
        const mediaType=(post.media_types||[])[index]||(isVideoMedia(path)?'video':/\.(webm|m4a|ogg|mp3)(?:[?#]|$)/i.test(path)?'audio':'image');
        const frame=el('div',{className:'usta-community-media-frame'+(mediaType==='video'?' is-video':mediaType==='audio'?' is-audio':'')});
        if(mediaType==='audio'){
          frame.append(el('audio',{src:url,controls:true,preload:'metadata','aria-label':'Голосовое сообщение'}));
        }else if(mediaType==='video'){
          const video=el('video',{src:url,muted:true,loop:true,playsInline:true,preload:'metadata','aria-label':'Видео публикации '+(index+1)});
          video.addEventListener('click',()=>{video.muted=!video.muted;video.play().catch(()=>{});});
          video.addEventListener('loadedmetadata',()=>{if(video.videoWidth&&video.videoHeight)frame.style.aspectRatio=video.videoWidth+'/'+video.videoHeight;},{once:true});observeInstagramVideo(video);frame.append(video);
        }else if(mediaType==='file'){
          frame.classList.add('is-file');frame.append(el('a',{className:'usta-community-file-link',href:url,target:'_blank',rel:'noopener noreferrer',download:(post.media_names||[])[index]||'',textContent:'📎 '+((post.media_names||[])[index]||'Открыть файл')}));
        }else{const photo=el('img',{src:url,alt:'Фото публикации',loading:'lazy',decoding:'async'});photo.addEventListener('load',()=>{frame.style.aspectRatio=photo.naturalWidth+'/'+photo.naturalHeight;},{once:true});frame.append(photo);}
        mediaTrack.append(frame);
      });
      const mediaDots=el('div',{className:'usta-community-media-dots'});
      if(mediaTrack.children.length>1){
        for(let n=0;n<mediaTrack.children.length;n++)mediaDots.append(el('span',{className:n===0?'active':''}));
        attachHorizontalMediaSwipe(mediaTrack,active=>[...mediaDots.children].forEach((dot,n)=>dot.classList.toggle('active',n===active)));
      }
      media.append(mediaTrack,...(mediaDots.childNodes.length?[mediaDots]:[]));
      const actions=el('div',{className:'usta-post-actions'});
      const like=el('button',{type:'button',className:'usta-post-like'+(reacted.has(post.id)?' is-liked':''),textContent:(reacted.has(post.id)?'♥ ':'♡ ')+(countMap.get(post.id)||0),disabled:!userId, title:userId?'Лайк':'Войдите, чтобы поставить реакцию',onclick:async()=>{
        like.disabled=true;
        const wasLiked=reacted.has(post.id);
        const result=wasLiked?await client.from('community_post_reactions').delete().eq('post_id',post.id).eq('user_id',userId):await client.from('community_post_reactions').insert({post_id:post.id,user_id:userId});
        if(result.error){toast(result.error.message||'Не удалось изменить лайк.');like.disabled=false;return;}
        if(wasLiked){reacted.delete(post.id);countMap.set(post.id,Math.max(0,(countMap.get(post.id)||0)-1));like.classList.remove('is-liked');}
        else{reacted.add(post.id);countMap.set(post.id,(countMap.get(post.id)||0)+1);like.classList.add('is-liked');}
        like.textContent='♥ '+(countMap.get(post.id)||0);like.disabled=false;
      }});
      actions.append(like,el('span',{className:'usta-post-comment-count',textContent:community.allow_comments?'💬 '+Number((statsMap.get(post.id)||{}).comment_count||0):''}));
      if(post.latitude!=null&&post.longitude!=null){const href='https://www.google.com/maps?q='+encodeURIComponent(post.latitude+','+post.longitude);postCard.append(el('a',{className:'usta-chat-location-link',href,target:'_blank',rel:'noopener noreferrer',textContent:'⌖ Открыть местоположение'}));}
      postCard.append(meta,...(post.body?[body]:[]),...(mediaTrack.children.length?[media]:[]),...(community.kind==='group'?[]:[actions]));
      if(community.allow_comments&&community.kind!=='group'){
        const postComments=comments.filter(comment=>comment.post_id===post.id);
        const commentList=el('div',{className:'usta-post-comments'});
        postComments.forEach(comment=>{
          const commenter=commentProfileMap.get(comment.author_id)||{};
          commentList.append(el('div',{className:'usta-post-comment'},
            el('strong',{textContent:commenter.full_name||commenter.username||'Участник'}),
            el('p',{textContent:comment.body}),
            el('time',{textContent:new Date(comment.created_at).toLocaleString('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})})));
        });
        if(userId&&isMember){
          const commentForm=el('form',{className:'usta-comment-form'});
          const commentInput=el('input',{type:'text',maxLength:2000,required:true,placeholder:'Написать комментарий…'});
          const commentButton=el('button',{type:'submit',textContent:'Отправить'});
          commentForm.append(commentInput,commentButton);
          commentForm.onsubmit=async event=>{
            event.preventDefault();const body=commentInput.value.trim();if(!body)return;
            commentButton.disabled=true;
            const result=await client.from('community_post_comments').insert({post_id:post.id,author_id:userId,body});
            commentButton.disabled=false;
            if(result.error){toast(result.error.message||'Не удалось отправить комментарий.');return;}
            await renderCommunity(communityId);
          };
          commentList.append(commentForm);
        }
        postCard.append(commentList);
      }
      feed.append(postCard);
    });
    if(community.kind==='group'&&communityComposer)feed.append(communityComposer);
    app().replaceChildren(el('section',{className:'usta-community-page'+(community.kind==='group'?' is-group-chat':' is-telegram-channel')},heading,feed));
    if(communityFeedChannel)client.removeChannel(communityFeedChannel);
    communityFeedChannel=client.channel('usta-community-'+communityId)
      .on('postgres_changes',{event:'*',schema:'public',table:'community_posts',filter:'community_id=eq.'+communityId},()=>{
        if(route==='community'&&currentCommunityId===communityId)renderCommunity(communityId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'community_post_comments'},()=>{
        if(route==='community'&&currentCommunityId===communityId&&community.allow_comments)renderCommunity(communityId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'community_post_stats'},()=>{
        if(route==='community'&&currentCommunityId===communityId)renderCommunity(communityId);
      }).subscribe();
  }

  async function renderMessages(conversationId,conversationIds) {
    clearPrivateChatMediaUrls();
    currentConversationId=conversationId||null;
    document.body.classList.toggle('usta-chat-mode',!!conversationId);
    trackPageView();persistNavigationState();
    const auth=window.USTA_AUTH;
    if(!auth||!auth.session){
      app().replaceChildren(el('section',{className:'usta-panel usta-feature-page'},
        el('h1',{textContent:'Сообщения'}),
        el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>auth&&auth.showAuthModal()})));
      return;
    }
    const client=auth.client;
    if(!client){app().replaceChildren(emptyState('Чаты недоступны','Подключение к базе данных не настроено.'));return;}
    const userId=auth.session.user.id;
    if(!conversationId){
      if(messageChannel){client.removeChannel(messageChannel);messageChannel=null;}
      app().replaceChildren(renderLoadingSkeleton('messages',7));
      let rows,unreadCounts,people,lastMessages;
      if(messageListCache&&messageListCache.userId===userId&&Date.now()-messageListCache.at<15000){
        rows=messageListCache.rows;unreadCounts={...messageListCache.unreadCounts};people=new Map(messageListCache.people);lastMessages=new Map(messageListCache.lastMessages);
      }else{
        const {data,error}=await client.from('conversations').select('id,listing_id,buyer_id,seller_id,listing_title,listing_photo_url,updated_at')
          .or('buyer_id.eq.'+userId+',seller_id.eq.'+userId).order('updated_at',{ascending:false});
        if(error){
          const cachedIndex=await loadChatOfflineIndex(userId);
          if(!cachedIndex){app().replaceChildren(emptyState('Не удалось загрузить чаты',navigator.onLine?error.message:'Нет интернета и нет сохранённых чатов на этом устройстве.'));return;}
          rows=cachedIndex.rows||[];unreadCounts=cachedIndex.unreadCounts||{};people=new Map(cachedIndex.people||[]);lastMessages=new Map(cachedIndex.lastMessages||[]);
        }else{
          rows=data||[];
          const hiddenResult=await client.from('chat_hidden_conversations').select('conversation_id').eq('user_id',userId);
          if(hiddenResult.error){
            const cachedIndex=await loadChatOfflineIndex(userId);
            if(!cachedIndex){app().replaceChildren(emptyState('Не удалось загрузить чаты',hiddenResult.error.message));return;}
            rows=cachedIndex.rows||[];unreadCounts=cachedIndex.unreadCounts||{};people=new Map(cachedIndex.people||[]);lastMessages=new Map(cachedIndex.lastMessages||[]);
          }else{
            const hiddenIds=new Set((hiddenResult.data||[]).map(row=>row.conversation_id));
            rows=rows.filter(row=>!hiddenIds.has(row.id));
            const ids=rows.map(row=>row.id);
            const counterpartIds=[...new Set(rows.map(row=>row.buyer_id===userId?row.seller_id:row.buyer_id))];
            const [unreadResult,peopleResult,lastResult]=await Promise.all([
              client.from('conversation_messages').select('conversation_id').neq('sender_id',userId).is('read_at',null),
              counterpartIds.length?client.from('public_profiles').select('id,full_name,username,avatar_url').in('id',counterpartIds):Promise.resolve({data:[]}),
              ids.length?client.from('conversation_messages').select('conversation_id,body,sender_id,created_at,media_type,media_path,latitude,longitude').in('conversation_id',ids).order('created_at',{ascending:false}).limit(1000):Promise.resolve({data:[]})
            ]);
            unreadCounts=(unreadResult.data||[]).reduce((acc,row)=>{acc[row.conversation_id]=(acc[row.conversation_id]||0)+1;return acc;},{});
            people=new Map((peopleResult.data||[]).map(person=>[person.id,person]));
            lastMessages=new Map();(lastResult.data||[]).forEach(message=>{if(!lastMessages.has(message.conversation_id))lastMessages.set(message.conversation_id,message);});
            await saveChatOfflineIndex(userId,rows,unreadCounts,[...people.entries()],[...lastMessages.entries()]);
          }
        }
        messageListCache={userId,rows,unreadCounts:{...unreadCounts},people:[...people.entries()],lastMessages:[...lastMessages.entries()],at:Date.now()};
      }
      const grouped=new Map();
      rows.forEach(row=>{const peer=row.buyer_id===userId?row.seller_id:row.buyer_id;if(!grouped.has(peer))grouped.set(peer,{peer,rows:[],last:null,unread:0,canonical:row});const g=grouped.get(peer);g.rows.push(row);g.unread+=unreadCounts[row.id]||0;const lm=lastMessages.get(row.id);if(lm&&(!g.last||new Date(lm.created_at)>new Date(g.last.created_at)))g.last=lm;if(new Date(row.updated_at)>new Date(g.canonical.updated_at))g.canonical=row;});
      const list=el('section',{className:'usta-conversation-list'});
      const searchBox=el('input',{type:'search',className:'usta-message-search',placeholder:'Поиск…'});
      [...grouped.values()].forEach(group=>{
        const conversation=group.canonical;const allIds=group.rows.map(row=>row.id);const last=group.last;
        const otherId=group.peer,person=people.get(otherId)||{};
        const title=person.full_name||(person.username?'@'+person.username:(conversation.listing_title||'Сообщение'));
        const preview=last?(last.sender_id===userId?'Вы: ':'')+(last.media_type==='audio'?'Голосовое сообщение':last.media_type==='image'?'Фото':last.media_type==='video'?'Видео':last.latitude!=null?'Местоположение':last.body||'Вложение'):(conversation.listing_title==='Личное сообщение'?'Начните переписку':'Переписка по объявлению');
        const avatar=el('span',{className:'usta-conversation-avatar'});if(person.avatar_url)avatar.append(el('img',{src:person.avatar_url,alt:'',loading:'lazy'}));else avatar.textContent=title.trim().charAt(0).toUpperCase()||'U';
        const card=el('button',{type:'button',className:'usta-conversation-card',onclick:async event=>{
          event.preventDefault();event.stopPropagation();route='messages';currentConversationId=conversation.id;messageListCache=null;persistNavigationState();updateBottomNav();app().replaceChildren(renderLoadingSkeleton('messages',6));try{await renderMessages(conversation.id,allIds);}catch(error){app().replaceChildren(emptyState('Не удалось открыть чат',error.message||'Попробуйте открыть переписку ещё раз.'));}
        }});
        card.dataset.conversationId=conversation.id;card.dataset.conversationIds=JSON.stringify(allIds);card.dataset.search=(title+' '+preview+' '+(conversation.listing_title||'')).toLowerCase();
        card.append(avatar,el('span',{className:'usta-conversation-copy'},el('strong',{textContent:title}),el('small',{textContent:preview})),
          ...(group.unread?[el('span',{className:'usta-unread-badge',textContent:String(group.unread)})]:[]),
          el('time',{className:'usta-conversation-time',textContent:last?new Date(last.created_at).toLocaleDateString('ru-RU',{day:'2-digit',month:'short'}):''}));
        const remove=el('button',{type:'button',className:'usta-conversation-delete',textContent:'×',title:'Удалить чат','aria-label':'Удалить чат',onclick:async event=>{event.preventDefault();event.stopPropagation();if(!confirm('Удалить чат из вашего списка? У собеседника он останется.'))return;const result=await client.from('chat_hidden_conversations').upsert(allIds.map(id=>({user_id:userId,conversation_id:id})),{onConflict:'user_id,conversation_id',ignoreDuplicates:true});if(result.error){toast(result.error.message||'Не удалось удалить чат.');return;}messageListCache=null;await renderMessages(null);}});
        list.append(el('div',{className:'usta-conversation-item'},card,remove));
      });
      const fuzzyMatch=(query,target)=>{if(!query)return true;const q=query.toLowerCase().replace(/[^\p{L}\p{N}]/gu,''),t=target.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');if(!q)return true;if(t.includes(q))return true;let qi=0;for(const ch of t){if(ch===q[qi])qi++;if(qi===q.length)return true;}return false;};
      const actions=el('div',{className:'usta-message-actions'},el('button',{type:'button',className:'usta-social-create-button',title:'Создать','aria-label':'Создать группу или канал',onclick:showCommunityCreationMenu},el('span',{className:'usta-social-create-icon',textContent:'＋'})));
      const activeKind=messageTab==='groups'?'group':messageTab==='channels'?'channel':null;
      const communities=messageTab==='chats'?null:await renderCommunities(client,userId,activeKind);
      const tabs=el('nav',{className:'usta-message-tabs','aria-label':'Тип переписки'},...['chats','groups','channels'].map(tab=>el('button',{type:'button',className:'usta-message-tab'+(messageTab===tab?' active':''),textContent:tab==='chats'?'Чаты':tab==='groups'?'Группы':'Каналы',onclick:()=>{messageTab=tab;renderMessages(null);}})));
      const messenger=el('section',{className:'usta-messenger-shell'},
        el('header',{className:'usta-message-topbar'},el('h1',{textContent:'Сообщения'}),actions),
        tabs,el('div',{className:'usta-message-search-wrap'},el('span',{className:'usta-message-search-icon','aria-hidden':'true'},'⌕'),searchBox),
        ...(messageTab==='chats'?(rows.length?[list]:[emptyState('Пока нет сообщений','Здесь появятся ваши переписки.')]):[communities]));
      searchBox.addEventListener('input',()=>{const q=searchBox.value.trim();messenger.querySelectorAll('.usta-conversation-card,.usta-community-card').forEach(card=>{card.hidden=!!q&&!fuzzyMatch(q,card.dataset.search||card.textContent||'');});});
      app().replaceChildren(messenger);return;
    }

    let offlineSnapshot=await loadChatOfflineSnapshot(userId,conversationId);
    let conversation,chatProfiles=[],activeConversationIds=[conversationId],messages=[],usingOfflineMessages=!navigator.onLine;
    if(!navigator.onLine){
      if(!offlineSnapshot){app().replaceChildren(emptyState('Нет сохранённых сообщений','Откройте эту переписку при подключённом интернете, чтобы сохранить последние сообщения на устройстве.'));return;}
      conversation=offlineSnapshot.conversation;chatProfiles=offlineSnapshot.profiles||[];messages=offlineSnapshot.messages||[];
      activeConversationIds=offlineSnapshot.activeConversationIds||[conversationId];
    }else{
      const conversationResult=await client.from('conversations').select('id,listing_id,buyer_id,seller_id,listing_title').eq('id',conversationId).maybeSingle();
      conversation=conversationResult.data||offlineSnapshot?.conversation||null;
      if(!conversation){app().replaceChildren(emptyState('Чат недоступен','Переписка не найдена или у вас нет доступа.'));return;}
      if(conversation.buyer_id!==userId&&conversation.seller_id!==userId){app().replaceChildren(emptyState('Нет доступа','Эта переписка вам не принадлежит.'));return;}
      const peerIdForProfiles=conversation.buyer_id===userId?conversation.seller_id:conversation.buyer_id;
      const profilesResult=await client.from('public_profiles').select('id,full_name,username,avatar_url').in('id',[userId,peerIdForProfiles]);
      chatProfiles=profilesResult.data&&profilesResult.data.length?profilesResult.data:(offlineSnapshot?.profiles||[]);
      const peerRowsResult=await client.from('conversations').select('id,buyer_id,seller_id').or('buyer_id.eq.'+userId+',seller_id.eq.'+userId);
      const peerRows=peerRowsResult.data||[{id:conversationId,buyer_id:conversation.buyer_id,seller_id:conversation.seller_id}];
      const hiddenForPeer=await client.from('chat_hidden_conversations').select('conversation_id').eq('user_id',userId);
      const hiddenPeerIds=new Set((hiddenForPeer.data||[]).map(row=>row.conversation_id));
      activeConversationIds=[...new Set([conversationId,...(conversationIds||[]),...(peerRows||[]).filter(row=>(row.buyer_id===userId?row.seller_id:row.buyer_id)===peerIdForProfiles).map(row=>row.id)])].filter(id=>!hiddenPeerIds.has(id));
      if(messageChannel){client.removeChannel(messageChannel);messageChannel=null;}
      const messagesResult=await client.from('conversation_messages').select('id,conversation_id,sender_id,body,created_at,read_at,media_path,media_type,media_name,latitude,longitude,edited_at').in('conversation_id',activeConversationIds).order('created_at',{ascending:true}).limit(500);
      if(messagesResult.error){if(!offlineSnapshot){app().replaceChildren(emptyState('Не удалось загрузить сообщения',messagesResult.error.message));return;}messages=offlineSnapshot.messages||[];usingOfflineMessages=true;}
      else{messages=messagesResult.data||[];await saveChatOfflineSnapshot(userId,conversation,chatProfiles,messages);await client.from('conversation_messages').update({read_at:new Date().toISOString()}).in('conversation_id',activeConversationIds).neq('sender_id',userId).is('read_at',null);}
    }
    if(!conversation){app().replaceChildren(emptyState('Чат недоступен','Переписка не найдена.'));return;}
    const peerId=conversation.buyer_id===userId?conversation.seller_id:conversation.buyer_id;
    const profileMap=new Map((chatProfiles||[]).map(profile=>[profile.id,profile]));
    const otherProfile=profileMap.get(peerId)||{},myProfile=profileMap.get(userId)||{};
    const chatName=otherProfile.full_name||(otherProfile.username?'@'+otherProfile.username:conversation.listing_title||'Сообщение');
    await refreshUnreadCount();updateBottomNav();
    const back=el('button',{type:'button',className:'usta-community-back',textContent:'‹','aria-label':'Назад к чатам',onclick:()=>{currentConversationId=null;messageListCache=null;renderMessages(null);}});
    const thread=el('div',{className:'usta-message-thread'});
    let previousMessageDay='';
    const appendDay=(date)=>{
      const key=date.toLocaleDateString('ru-RU');if(key===previousMessageDay)return;previousMessageDay=key;
      const today=new Date().toLocaleDateString('ru-RU'),yesterday=new Date(Date.now()-86400000).toLocaleDateString('ru-RU');
      const label=key===today?'Сегодня':key===yesterday?'Вчера':date.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:date.getFullYear()===new Date().getFullYear()?undefined:'numeric'});
      thread.append(el('div',{className:'usta-chat-day-divider'},el('span',{textContent:label})));
    };
    const appendMessage=async message=>{
      const date=new Date(message.created_at);appendDay(date);
      const bubble=el('div',{className:'usta-message-bubble'});
      if(message.body&&message.body.trim())bubble.append(el('p',{textContent:message.body}));
      if(message.media_path){
        const url=navigator.onLine?await downloadPrivateChatFile(client,'chat-media',message.media_path):'';
        if(url&&message.media_type==='image')bubble.append(el('img',{className:'usta-chat-attachment-image',src:url,alt:'Фото',loading:'lazy'}));
        else if(url&&message.media_type==='video')bubble.append(el('video',{className:'usta-chat-attachment-video',src:url,controls:true,playsInline:true,preload:'metadata'}));
        else if(url&&message.media_type==='audio')bubble.append(el('audio',{className:'usta-chat-attachment-audio',src:url,controls:true,preload:'metadata'}));
        else if(url&&message.media_type==='file')bubble.append(el('a',{className:'usta-chat-attachment-file',href:url,target:'_blank',rel:'noopener noreferrer',download:message.media_name||'',textContent:'📎 '+(message.media_name||'Открыть файл')}));
        else if(!url)bubble.append(el('small',{className:'usta-chat-offline-attachment',textContent:'📎 '+(message.media_name||'Вложение')+' — недоступно офлайн'}));
      }
      if(message.latitude!=null&&message.longitude!=null){
        const href='https://www.google.com/maps?q='+encodeURIComponent(message.latitude+','+message.longitude);
        bubble.append(el('a',{className:'usta-chat-location-link',href,target:'_blank',rel:'noopener noreferrer',textContent:'⌖ Открыть местоположение'}));
      }
      const isMine=message.sender_id===userId;
      const author=isMine?myProfile:otherProfile;
      const authorName=isMine?(author.full_name||(author.username?'@'+author.username:'Вы')):(author.full_name||(author.username?'@'+author.username:chatName));
      const authorAvatar=el('span',{className:'usta-message-author-avatar'});
      if(author.avatar_url)authorAvatar.append(el('img',{src:author.avatar_url,alt:'',loading:'lazy'}));else authorAvatar.textContent=authorName.trim().charAt(0).toUpperCase()||'U';
      const meta=el('div',{className:'usta-message-meta'},authorAvatar,el('strong',{textContent:authorName}),el('time',{textContent:date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+(message.edited_at?' · изменено':'')}),...(isMine?[el('span',{className:'usta-message-checks','aria-label':message.read_at?'Прочитано':'Отправлено',textContent:message.read_at?'✓✓':'✓'})]:[]));
      const row=el('div',{className:'usta-message-row'+(isMine?' mine':''),dataset:{dayKey:date.toLocaleDateString('ru-RU')}},bubble,meta);
      if(message.sender_id===userId){
        const controls=el('div',{className:'usta-message-own-actions'});
        controls.append(
          el('button',{type:'button',textContent:'Изменить',onclick:async()=>{const next=prompt('Изменить сообщение',message.body||'');if(next===null)return;const value=next.trim();if(!value||value.length>4000){toast('Текст должен содержать от 1 до 4000 символов.');return;}const changed=await client.from('conversation_messages').update({body:value,edited_at:new Date().toISOString()}).eq('id',message.id).eq('sender_id',userId);if(changed.error){toast(changed.error.message||'Не удалось изменить сообщение.');return;}messageListCache=null;await renderMessages(conversationId,activeConversationIds);}}),
          el('button',{type:'button',textContent:'Удалить',onclick:async()=>{if(!confirm('Удалить это сообщение у всех участников?'))return;if(message.media_path){const fileResult=await client.storage.from('chat-media').remove([message.media_path]);if(fileResult.error){toast(fileResult.error.message||'Не удалось удалить вложение.');return;}}const removed=await client.from('conversation_messages').delete().eq('id',message.id).eq('sender_id',userId);if(removed.error){toast(removed.error.message||'Не удалось удалить сообщение.');return;}row.remove();messageListCache=null;}})
        );row.append(controls);
      }
      thread.append(row);
    };
    for(const message of messages||[])await appendMessage(message);
    const chatAvatar=el('span',{className:'usta-conversation-avatar'});if(otherProfile.avatar_url)chatAvatar.append(el('img',{src:otherProfile.avatar_url,alt:'',loading:'lazy'}));else chatAvatar.textContent=chatName.trim().charAt(0).toUpperCase()||'U';
    const offlineStatus=el('div',{className:'usta-chat-offline-status','role':'status',textContent:usingOfflineMessages?'Нет подключения к интернету · сохранённые сообщения':'В сети'});
    const composer=el('form',{className:'usta-message-composer usta-telegram-composer'});
    const input=el('textarea',{rows:1,maxLength:4000,placeholder:'Сообщение…'});
    const fileInput=el('input',{type:'file',accept:'image/*,video/*,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip',className:'usta-chat-file-input'});
    const preview=el('small',{className:'usta-chat-attachment-preview'});
    let pendingFile=null,pendingLocation=null,activeSend=null;
    const send=el('button',{type:'submit',className:'usta-chat-send',textContent:'➤','aria-label':'Отправить'});
    const emoji=el('button',{type:'button',className:'usta-chat-tool usta-chat-emoji',textContent:'☺','aria-label':'Добавить эмодзи',onclick:()=>{const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;input.setRangeText('🙂',start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();}});
    const attach=el('button',{type:'button',className:'usta-chat-tool usta-chat-attach',textContent:'⌁','aria-label':'Прикрепить',onclick:()=>attachMenu.hidden=!attachMenu.hidden});
    const attachMenu=el('div',{className:'usta-chat-attach-menu',hidden:true});
    const chooseAttachment=(label,accept)=>el('button',{type:'button',textContent:label,onclick:()=>{fileInput.accept=accept;attachMenu.hidden=true;fileInput.click();}});
    const locationChoice=el('button',{type:'button',textContent:'Местоположение',onclick:()=>{
      attachMenu.hidden=true;
      if(!navigator.geolocation){toast('Геолокация не поддерживается.');return;}
      locationChoice.disabled=true;navigator.geolocation.getCurrentPosition(position=>{
        pendingLocation={latitude:position.coords.latitude,longitude:position.coords.longitude};pendingFile=null;fileInput.value='';
        preview.textContent='Местоположение готово к отправке';locationChoice.disabled=false;
      },()=>{locationChoice.disabled=false;toast('Не удалось получить местоположение. Разрешите доступ к геолокации.');},{enableHighAccuracy:true,timeout:12000});
    }});
    attachMenu.append(chooseAttachment('Фото','image/*'),chooseAttachment('Видео','video/*'),chooseAttachment('Файл','application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip'),locationChoice);
    fileInput.addEventListener('change',()=>{const file=fileInput.files&&fileInput.files[0];if(!file)return;if(file.size>100*1024*1024){fileInput.value='';toast('Файл должен быть меньше 100 МБ.');return;}pendingFile=file;pendingLocation=null;preview.textContent=file.name;});
    const sendMessage=async event=>{
      event.preventDefault();const body=input.value.trim();if(!body&&!pendingFile&&!pendingLocation)return;
      if(!navigator.onLine){toast('Нет интернета. Черновик останется в поле ввода — отправка доступна после подключения.');return;}
      send.disabled=true;let mediaPath=null,mediaType=null;activeSend={cancelled:false,controller:new AbortController()};cancelUpload.hidden=false;cancelUpload.disabled=false;cancelUpload.textContent='Отменить отправку';
      if(pendingFile){
        const file=pendingFile,ext=(file.name.split('.').pop()||'bin').toLowerCase();
        const allowed=['jpg','jpeg','png','webp','mp4','webm','mov','m4a','ogg','mp3','pdf','txt','doc','docx','xls','xlsx','ppt','pptx','zip'];
        if(!allowed.includes(ext)){send.disabled=false;activeSend=null;cancelUpload.hidden=true;toast('Формат файла не поддерживается.');return;}
        mediaType=file.type.startsWith('audio/')?'audio':file.type.startsWith('video/')?'video':file.type.startsWith('image/')?'image':'file';
        if(!mediaType){send.disabled=false;activeSend=null;cancelUpload.hidden=true;toast('Выберите фото, видео или файл.');return;}
        mediaPath=conversationId+'/'+userId+'/'+crypto.randomUUID()+'.'+ext;
        activeSend.mediaPath=mediaPath;
        try{
          await uploadPrivateChatFile('chat-media',mediaPath,file,activeSend.controller.signal);
        }catch(uploadError){
          const wasCancelled=activeSend?.cancelled||uploadError.name==='AbortError';
          if(wasCancelled)await client.storage.from('chat-media').remove([mediaPath]);
          send.disabled=false;activeSend=null;cancelUpload.hidden=true;cancelUpload.disabled=false;
          toast(wasCancelled?'Отправка отменена.':uploadError.message||'Не удалось загрузить файл.');return;
        }
        if(activeSend?.cancelled){await client.storage.from('chat-media').remove([mediaPath]);send.disabled=false;activeSend=null;cancelUpload.hidden=true;cancelUpload.disabled=false;toast('Отправка отменена.');return;}
      }
      if(activeSend?.cancelled){if(mediaPath)await client.storage.from('chat-media').remove([mediaPath]);send.disabled=false;activeSend=null;cancelUpload.hidden=true;toast('Отправка отменена.');return;}
      const payload={conversation_id:conversationId,sender_id:userId,body:body||' ',media_path:mediaPath,media_type:mediaType,media_name:pendingFile?.name||null,latitude:pendingLocation?.latitude??null,longitude:pendingLocation?.longitude??null};
      const {data:sent,error:sendError}=await client.from('conversation_messages').insert(payload).select('id,sender_id,body,created_at,media_path,media_type,media_name,latitude,longitude').single();
      send.disabled=false;activeSend=null;cancelUpload.hidden=true;cancelUpload.disabled=false;
      if(sendError){if(mediaPath)await client.storage.from('chat-media').remove([mediaPath]);toast(sendError.message||'Не удалось отправить сообщение.');return;}
      messageListCache=null;input.value='';fileInput.value='';pendingFile=null;pendingLocation=null;preview.textContent='';
      await appendMessage(sent);thread.scrollTop=thread.scrollHeight;
    };
    composer.addEventListener('submit',sendMessage);
    const field=el('div',{className:'usta-chat-input-field'},emoji,attach,attachMenu,input,send);
    input.addEventListener('input',()=>{input.style.setProperty('height','48px','important');input.style.setProperty('height',Math.min(input.scrollHeight,120)+'px','important');});
    const cancelUpload=el('button',{type:'button',className:'usta-chat-cancel-upload',textContent:'Отменить отправку',hidden:true,onclick:()=>{if(activeSend){activeSend.cancelled=true;activeSend.controller?.abort();cancelUpload.disabled=true;cancelUpload.textContent='Отменяем…';}}});
    const toolRow=el('div',{className:'usta-chat-tool-row'},preview,fileInput,cancelUpload);
    composer.append(toolRow,field);
    const chatInfo=el('button',{type:'button',className:'usta-chat-header-info','aria-label':'Информация о чате',onclick:()=>{const panel=el('div',{className:'usta-chat-info-overlay'},el('section',{className:'usta-chat-info-panel'},chatAvatar.cloneNode(true),el('h2',{textContent:chatName}),el('p',{textContent:conversation.listing_title&&conversation.listing_title!=='Личное сообщение'?conversation.listing_title:'Личная переписка'}),el('button',{type:'button',className:'usta-chat-info-close',textContent:'Закрыть',onclick:()=>panel.remove()})));panel.addEventListener('click',event=>{if(event.target===panel)panel.remove();});chatShell.append(panel);}} ,chatAvatar.cloneNode(true),el('span',{className:'usta-chat-person'},el('strong',{textContent:chatName}),el('small',{textContent:'нажмите для информации'})));
    const searchToggle=el('button',{type:'button',className:'usta-chat-header-action',title:'Поиск по сообщениям','aria-label':'Поиск по сообщениям',textContent:'⌕'});
    const headerSearch=el('input',{type:'search',className:'usta-chat-inline-search',placeholder:'Поиск по сообщениям…',hidden:true});
    searchToggle.addEventListener('click',()=>{headerSearch.hidden=!headerSearch.hidden;if(!headerSearch.hidden)headerSearch.focus();else{headerSearch.value='';thread.querySelectorAll('.usta-message-row').forEach(row=>row.hidden=false);}});
    headerSearch.addEventListener('input',()=>{const q=headerSearch.value.trim().toLocaleLowerCase('ru');thread.querySelectorAll('.usta-message-row').forEach(row=>{row.hidden=!!q&&!row.textContent.toLocaleLowerCase('ru').includes(q);});});
    const menuToggle=el('button',{type:'button',className:'usta-chat-header-action',title:'Меню','aria-label':'Меню',textContent:'⋮'});
    const headerMenu=el('div',{className:'usta-chat-header-menu',hidden:true});
    headerMenu.append(el('button',{type:'button',textContent:'Поиск по сообщениям',onclick:()=>{headerMenu.hidden=true;searchToggle.click();}}));
    menuToggle.addEventListener('click',()=>{headerMenu.hidden=!headerMenu.hidden;});
    const headerActions=el('div',{className:'usta-chat-header-actions'},searchToggle,menuToggle,headerMenu);
    const chatHeader=el('header',{className:'usta-message-heading usta-telegram-chat-header'},back,chatInfo,headerActions);
    const chatShell=el('section',{className:'usta-chat-shell usta-telegram-chat'},chatHeader,headerSearch,offlineStatus,thread,composer);
    const updateNetworkStatus=()=>{const offline=!navigator.onLine;offlineStatus.classList.toggle('is-offline',offline);offlineStatus.textContent=offline?'Нет подключения к интернету · сохранённые сообщения доступны':'Соединение восстановлено';};
    window.addEventListener('offline',updateNetworkStatus);
    window.addEventListener('online',()=>{updateNetworkStatus();if(route==='messages'&&currentConversationId===conversationId)setTimeout(()=>renderMessages(conversationId,activeConversationIds),700);},{once:true});
    app().replaceChildren(chatShell);thread.scrollTop=thread.scrollHeight;
    if(navigator.onLine)messageChannel=client.channel('usta-chat-'+conversationId).on('postgres_changes',{event:'*',schema:'public',table:'conversation_messages'},payload=>{
      messageListCache=null;
      if(route==='messages'&&currentConversationId===conversationId&&payload.new&&payload.new.sender_id!==userId&&activeConversationIds.includes(payload.new.conversation_id))renderMessages(conversationId,activeConversationIds);
    }).subscribe();
  }
  window.USTA_CLEAR_CHAT_OFFLINE=clearChatOfflineData;

    async function refreshUnreadCount() {
    const auth = window.USTA_AUTH;
    if (!auth || !auth.session || !auth.client) { unreadMessageCount = 0; return; }
    const { count, error } = await auth.client.from('conversation_messages')
      .select('id',{count:'exact',head:true})
      .neq('sender_id',auth.session.user.id).is('read_at',null);
    unreadMessageCount = error ? 0 : (count || 0);
  }

  function categoryLabel(code) {
    if (String(code || '').startsWith('custom:')) {
      const custom = customCategories.find(item => item.id === String(code).slice(7));
      if (custom) return custom.name;
    }
    for (const list of Object.values(categorySets)) {
      const found = list.find(([key]) => key === code);
      if (found) return found[1];
    }
    return code || 'Другое';
  }

  function filteredListings(kind) {
    const query = search.trim().toLowerCase();
    const idSearch = /^\d{8,10}$/.test(query);
    return listings.filter(item =>
      item.status === 'active' &&
      (!item.expires_at || new Date(item.expires_at).getTime() > Date.now()) &&
      (!kind || item.kind === kind) &&
      (idSearch || selectedSection === 'all' || (selectedSection === 'catalog' ? ['materials','goods'].includes(item.section) : item.section === selectedSection)) &&
      (idSearch || category === 'all' || item.cat === category) &&
      !item.is_paused &&
      (!query || (idSearch ? String(item.public_id||'')===query : [item.title, item.desc, item.village, item.name, item.subcategory].join(' ').toLowerCase().includes(query))) &&
      (idSearch || !cityFilter || String(item.village || '').toLowerCase().includes(cityFilter.toLowerCase())) &&
      (idSearch || !minPriceFilter || (item.price !== '' && Number(item.price) >= Number(minPriceFilter))) &&
      (idSearch || !maxPriceFilter || (item.price !== '' && Number(item.price) <= Number(maxPriceFilter)))
    );
  }

  const CHAT_OFFLINE_MAX_MESSAGES=200;
  let chatOfflineDbPromise=null;
  function openChatOfflineDb(){
    if(!('indexedDB' in window))return Promise.reject(new Error('Локальное хранилище недоступно.'));
    if(chatOfflineDbPromise)return chatOfflineDbPromise;
    chatOfflineDbPromise=new Promise((resolve,reject)=>{
      const request=indexedDB.open('usta-chat-offline',1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains('threads'))db.createObjectStore('threads',{keyPath:'key'});
        if(!db.objectStoreNames.contains('indexes'))db.createObjectStore('indexes',{keyPath:'userId'});
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>{chatOfflineDbPromise=null;reject(request.error||new Error('Не удалось открыть локальное хранилище.'));};
      request.onblocked=()=>{chatOfflineDbPromise=null;reject(new Error('Локальное хранилище занято другой вкладкой.'));};
    });
    return chatOfflineDbPromise;
  }
  async function chatOfflineRequest(storeName,mode,action){
    const db=await openChatOfflineDb();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(storeName,mode),store=tx.objectStore(storeName);
      let request;
      try{request=action(store);}catch(error){reject(error);return;}
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('Ошибка локального хранилища.'));
      tx.onabort=()=>reject(tx.error||new Error('Операция локального хранилища отменена.'));
    });
  }
  async function saveChatOfflineSnapshot(userId,conversation,profiles,messages){
    if(!userId||!conversation?.id)return;
    const safeMessages=(messages||[]).slice(-CHAT_OFFLINE_MAX_MESSAGES).map(message=>({...message}));
    const record={key:userId+':'+conversation.id,userId,conversation:{...conversation},profiles:(profiles||[]).map(profile=>({...profile})),messages:safeMessages,savedAt:Date.now()};
    try{await chatOfflineRequest('threads','readwrite',store=>store.put(record));}catch(_){}
  }
  async function loadChatOfflineSnapshot(userId,conversationId){
    if(!userId||!conversationId)return null;
    try{return await chatOfflineRequest('threads','readonly',store=>store.get(userId+':'+conversationId))||null;}catch(_){return null;}
  }
  async function saveChatOfflineIndex(userId,rows,unreadCounts,people,lastMessages){
    if(!userId)return;
    const record={userId,rows:(rows||[]).map(row=>({...row})),unreadCounts:{...(unreadCounts||{})},people:[...(people||[])],lastMessages:[...(lastMessages||[])],savedAt:Date.now()};
    try{await chatOfflineRequest('indexes','readwrite',store=>store.put(record));}catch(_){}
  }
  async function loadChatOfflineIndex(userId){
    if(!userId)return null;
    try{return await chatOfflineRequest('indexes','readonly',store=>store.get(userId))||null;}catch(_){return null;}
  }
  async function clearChatOfflineData(userId){
    if(!userId)return;
    try{
      const db=await openChatOfflineDb();
      await new Promise((resolve,reject)=>{
        const tx=db.transaction(['threads','indexes'],'readwrite'),threads=tx.objectStore('threads'),request=threads.openCursor();
        request.onsuccess=()=>{const cursor=request.result;if(!cursor)return;if(cursor.value.userId===userId)cursor.delete();cursor.continue();};
        tx.objectStore('indexes').delete(userId);
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
      });
    }catch(_){}
  }

  function refreshChatOfflineStatus(){const node=document.querySelector('.usta-chat-offline-status');if(!node)return;const offline=!navigator.onLine;node.textContent=offline?'Нет подключения к интернету · сохранённые сообщения':'В сети';node.classList.toggle('is-offline',offline);node.classList.toggle('is-online',!offline);}
  window.addEventListener('online',refreshChatOfflineStatus);
  window.addEventListener('offline',refreshChatOfflineStatus);
  const privateChatMediaUrls=new Set();
  function clearPrivateChatMediaUrls(){
    for(const url of privateChatMediaUrls)URL.revokeObjectURL(url);
    privateChatMediaUrls.clear();
  }
  async function downloadPrivateChatFile(client,bucket,path){
    const result=await client.storage.from(bucket).download(path);
    if(result.error||!result.data)return '';
    const url=URL.createObjectURL(result.data);
    privateChatMediaUrls.add(url);
    return url;
  }

  async function uploadPrivateChatFile(bucket,path,file,signal){
    const config=window.USTA_SUPABASE_CONFIG||{};
    const token=window.USTA_AUTH&&window.USTA_AUTH.session&&window.USTA_AUTH.session.access_token;
    if(!config.url||!config.anonKey||!token)throw new Error('Сессия истекла. Войдите снова.');
    const objectPath=String(path).split('/').map(encodeURIComponent).join('/');
    const endpoint=config.url.replace(/\/$/,'')+'/storage/v1/object/'+encodeURIComponent(bucket)+'/'+objectPath;
    const response=await fetch(endpoint,{
      method:'POST',
      headers:{apikey:config.anonKey,Authorization:'Bearer '+token,'Content-Type':file.type||'application/octet-stream','x-upsert':'false'},
      body:file,signal
    });
    const payload=await response.json().catch(()=>null);
    if(!response.ok)throw new Error(payload&&(payload.message||payload.error)||'Не удалось загрузить файл.');
    return payload;
  }

  function isVideoMedia(url) { return /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(String(url||'')); }
  function observeInstagramVideo(video){
    video.muted=true;video.loop=true;video.playsInline=true;
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
        if(entry.isIntersecting&&entry.intersectionRatio>=0.45)video.play().catch(()=>{});
        else video.pause();
      }),{threshold:[0,0.45,0.75]});
      observer.observe(video);
      video.addEventListener('emptied',()=>observer.disconnect(),{once:true});
    }else video.play().catch(()=>{});
  }
  function storyWasViewed(id) { try { return (JSON.parse(localStorage.getItem('usta_viewed_stories')||'[]')).includes(id); } catch (_) { return false; } }
  function markStoryViewed(id) { try { const ids=JSON.parse(localStorage.getItem('usta_viewed_stories')||'[]');if(!ids.includes(id)){ids.push(id);localStorage.setItem('usta_viewed_stories',JSON.stringify(ids.slice(-500)));} } catch (_) {} }

  function storyAge(value) {
    const minutes=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/60000));
    if(minutes<1)return 'только что';
    if(minutes<60)return minutes+' мин. назад';
    const hours=Math.floor(minutes/60);if(hours<24)return hours+' ч. назад';
    return Math.floor(hours/24)+' дн. назад';
  }
  async function openStoryViewer(story,person,onClose,storyGroup=null,storyIndex=0) {
    const auth=window.USTA_AUTH, db=auth&&auth.client, viewerId=auth&&auth.session&&auth.session.user.id;
    const own=!!(viewerId&&viewerId===story.user_id);
    if(viewerId&&!own&&db) {
      const seen=await db.from('user_story_views').upsert({story_id:story.id,viewer_id:viewerId},{onConflict:'story_id,viewer_id',ignoreDuplicates:true});
    }
    const overlay=el('div',{className:'usta-story-viewer','data-story-id':story.id,'data-user-id':story.user_id,'data-created-at':story.created_at,onclick:event=>{if(event.target===overlay)close();}});
    const close=()=>{const video=overlay.querySelector('video');if(video)video.pause();const audio=overlay.querySelector('audio.usta-story-audio');if(audio){audio.pause();audio.currentTime=0;}overlay.remove();if(onClose)onClose();};
    const progressCount=storyGroup&&storyGroup.length?storyGroup.length:1;
    const progressParts=Array.from({length:progressCount},(_,index)=>el('span',{className:'usta-story-progress-segment'+(index<storyIndex?' is-complete':index===storyIndex?' is-current':'')},el('i')));
    const progress=el('div',{className:'usta-story-progress'},...progressParts);
    const avatar=el('span',{className:'usta-story-viewer-avatar'});
    if(person.avatar_url)avatar.append(el('img',{src:person.avatar_url,alt:''}));else avatar.textContent=(person.full_name||person.username||'U').slice(0,1).toUpperCase();
    const share=el('button',{type:'button',className:'usta-story-share',textContent:'➤',title:'Поделиться историей',onclick:async()=>{
      const url=new URL(location.href);url.search='';url.hash='profile/'+encodeURIComponent(story.user_id);
      if(navigator.share){try{await navigator.share({title:'История USTA',text:'Посмотри историю в USTA',url:url.toString()});return;}catch(error){if(error&&error.name==='AbortError')return;}}
      await copyText(url.toString(),'Ссылка на профиль с историей скопирована.');
    }});
    const soundButton=el('button',{type:'button',className:'usta-story-sound-button is-unavailable',textContent:'×','aria-label':'Нет звука',title:'В этой истории нет звука',disabled:true});
    const head=el('div',{className:'usta-story-viewer-head'},avatar,
      el('strong',{textContent:person.username?'@'+person.username:(person.full_name||'Пользователь')}),
      el('time',{textContent:storyAge(story.created_at)}),soundButton,
      el('button',{type:'button',className:'usta-story-close',textContent:'×','aria-label':'Закрыть',onclick:close}));
    const isStoryVideo=isVideoMedia(story.media_url);
    const media=isVideoMedia(story.media_url)?el('video',{src:story.media_url,autoplay:true,muted:true,loop:true,playsInline:true,preload:'auto'}):el('img',{src:story.media_url,alt:story.caption||'История'});
    const musicAudio=story.music_url?el('audio',{className:'usta-story-audio',src:story.music_url,preload:'auto',loop:true}):null;
    let soundAvailable=!!story.music_url;
    const updateSoundButton=()=>{
      const muted=soundAvailable&&((musicAudio&&musicAudio.paused)||(!musicAudio&&isStoryVideo&&media.muted));
      soundButton.disabled=!soundAvailable;
      soundButton.classList.toggle('is-unavailable',!soundAvailable);
      soundButton.classList.toggle('is-muted',!!muted);
      soundButton.textContent=soundAvailable?(muted?'🔇':'🔊'):'×';
      soundButton.setAttribute('aria-label',soundAvailable?(muted?'Включить звук':'Выключить звук'):'Нет звука');
      soundButton.title=soundAvailable?soundButton.getAttribute('aria-label'):'В этой истории нет звука';
    };
    const enableSound=()=>{
      if(soundAvailable)return;
      const tracks=media.audioTracks,decoded=Number(media.webkitAudioDecodedByteCount||0);
      if((tracks&&tracks.length>0)||media.mozHasAudio===true||decoded>0){soundAvailable=true;updateSoundButton();}
    };
    if(isStoryVideo&&!story.music_url){
      media.addEventListener('loadedmetadata',enableSound);
      media.addEventListener('loadeddata',enableSound);
      media.addEventListener('timeupdate',enableSound);
    }
    soundButton.onclick=()=>{
      if(!soundAvailable)return;
      if(musicAudio){
        if(musicAudio.paused)musicAudio.play().then(updateSoundButton).catch(()=>{});else{musicAudio.pause();updateSoundButton();}
      }else if(isStoryVideo){media.muted=!media.muted;updateSoundButton();if(!media.muted)media.play().catch(()=>{});}
    };
    updateSoundButton();
    const content=el('div',{className:'usta-story-engagement'});
    const views=el('div',{className:'usta-story-view-count',textContent:''});
    const insights=el('div',{className:'usta-story-insights','aria-label':'Статистика истории'});
    const likes=el('div',{className:'usta-story-like-count'});
    const likeButton=el('button',{type:'button',className:'usta-story-action usta-story-like-button','aria-label':'Нравится',textContent:'♡'});
    const shareButton=el('button',{type:'button',className:'usta-story-share-button','aria-label':'Поделиться историей',textContent:'➤',onclick:()=>share.click()});
    const storyActions=el('div',{className:'usta-story-actions'},likeButton,shareButton);
    const replyInput=el('input',{type:'text',maxLength:1000,placeholder:'Ответить в чат…',className:'usta-story-comment-input'});
    const replySend=el('button',{type:'submit',className:'usta-story-comment-send',textContent:'➤','aria-label':'Отправить в чат'});
    const replyForm=el('form',{className:'usta-story-chat-reply-form',onsubmit:async event=>{
      event.preventDefault();
      if(!viewerId){auth&&auth.showAuthModal();return;}
      const body=replyInput.value.trim();if(!body||own)return;
      replySend.disabled=true;
      try{
        close();
        await startDirectConversation(story.user_id);
        if(!currentConversationId)throw new Error('Не удалось открыть личный чат.');
        const result=await db.from('conversation_messages').insert({conversation_id:currentConversationId,sender_id:viewerId,body});
        if(result.error)throw result.error;
        replyInput.value='';
        await renderMessages(currentConversationId);
        toast('Ответ отправлен в личный чат.');
      }catch(error){toast(error.message||'Не удалось отправить ответ в чат.');}
      finally{replySend.disabled=false;}
    }},replyInput,replySend);
    replyForm.hidden=own;
    let storyLikeRows=[];
    if(db){
      const [likeRows,myLike]=await Promise.all([
        db.from('user_story_likes').select('user_id,created_at').eq('story_id',story.id).order('created_at',{ascending:false}).limit(200),
        viewerId?db.from('user_story_likes').select('id').eq('story_id',story.id).eq('user_id',viewerId).maybeSingle():Promise.resolve({data:null})
      ]);
      storyLikeRows=likeRows.data||[];
      const liked=!!myLike.data;
      likeButton.textContent=liked?'♥':'♡';
      likeButton.classList.toggle('is-liked',liked);
      likeButton.onclick=async()=>{
        if(!viewerId){auth&&auth.showAuthModal();return;}
        likeButton.disabled=true;
        const result=likedNow
          ? await db.from('user_story_likes').delete().eq('story_id',story.id).eq('user_id',viewerId)
          : await db.from('user_story_likes').insert({story_id:story.id,user_id:viewerId});
        likeButton.disabled=false;
        if(result.error){toast(result.error.message||'Не удалось поставить лайк.');return;}
        likedNow=!likedNow;
        storyLikeRows=likedNow?[{user_id:viewerId,created_at:new Date().toISOString()},...storyLikeRows]:storyLikeRows.filter(row=>row.user_id!==viewerId);
        likeButton.textContent=likedNow?'♥':'♡';likeButton.classList.toggle('is-liked',likedNow);
        renderStoryLikeSummary();
      };
      let likedNow=liked;
      const renderStoryLikeSummary=async()=>{
        likes.replaceChildren();
        if(own){
          likes.replaceChildren(el('strong',{textContent:'♥ '+storyLikeRows.length+' лайков'}));
          if(storyLikeRows.length){
            const ids=[...new Set(storyLikeRows.map(row=>row.user_id))];
            const people=await db.from('public_profiles').select('id,username,full_name,avatar_url').in('id',ids);
            const peopleMap=new Map((people.data||[]).map(item=>[item.id,item]));
            const list=el('div',{className:'usta-story-viewers'});
            storyLikeRows.forEach(row=>{const personRow=peopleMap.get(row.user_id)||{};const chip=el('span',{className:'usta-story-viewer-chip'});if(personRow.avatar_url)chip.append(el('img',{src:personRow.avatar_url,alt:'',loading:'lazy'}));chip.append(el('small',{textContent:personRow.username?'@'+personRow.username:(personRow.full_name||'Пользователь')}));list.append(chip);});
            insights.append(list);
          }
        }
      };
      await renderStoryLikeSummary();
    }
    if(own&&db){
      const count=await db.from('user_story_views').select('id',{count:'exact',head:true}).eq('story_id',story.id);
      views.textContent=count.error||!count.count?'':'👁 '+Number(count.count)+' просмотров';
      const viewerRows=await db.from('user_story_views').select('viewer_id,created_at').eq('story_id',story.id).order('created_at',{ascending:false}).limit(100);
      if(!viewerRows.error&&viewerRows.data&&viewerRows.data.length){
        const ids=[...new Set(viewerRows.data.map(row=>row.viewer_id))];
        const people=await db.from('public_profiles').select('id,username,full_name,avatar_url').in('id',ids);
        const map=new Map((people.data||[]).map(p=>[p.id,p]));
        const viewers=el('div',{className:'usta-story-viewers'});
        viewerRows.data.forEach(row=>{const p=map.get(row.viewer_id)||{};const chip=el('span',{className:'usta-story-viewer-chip'});if(p.avatar_url)chip.append(el('img',{src:p.avatar_url,alt:'',loading:'lazy'}));chip.append(el('small',{textContent:p.username?'@'+p.username:(p.full_name||'Пользователь')}));viewers.append(chip);});
        insights.append(views,viewers);
      }else if(!count.error&&count.count)insights.append(views);
    }
    content.append(likes,storyActions,...(!own?[replyForm]:[]),insights);
    let swipeStart=null;
    overlay.addEventListener('pointerdown',event=>{if(event.target.closest('button,input,form'))return;swipeStart={x:event.clientX,y:event.clientY};});
    overlay.addEventListener('pointerup',event=>{
      if(!swipeStart)return;
      const dx=event.clientX-swipeStart.x,dy=event.clientY-swipeStart.y;swipeStart=null;
      if(own&&dy< -45&&Math.abs(dy)>Math.abs(dx)*1.2){insights.classList.add('is-open');return;}
      if(own&&dy>45&&Math.abs(dy)>Math.abs(dx)*1.2){insights.classList.remove('is-open');return;}
      if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.25||!storyGroup||storyGroup.length<2)return;
      const nextIndex=dx<0?storyIndex+1:storyIndex-1;
      if(nextIndex>=0&&nextIndex<storyGroup.length){close();openStoryViewer(storyGroup[nextIndex],person,null,storyGroup,nextIndex);}
    });
    if(storyGroup&&storyGroup.length>1){
      const controls=el('div',{className:'usta-story-nav-controls'});
      const previous=el('button',{type:'button',className:'usta-story-nav-button',textContent:'‹', 'aria-label':'Предыдущая история',disabled:storyIndex<=0,onclick:()=>{close();openStoryViewer(storyGroup[storyIndex-1],person,null,storyGroup,storyIndex-1);}});
      const next=el('button',{type:'button',className:'usta-story-nav-button',textContent:'›', 'aria-label':'Следующая история',disabled:storyIndex>=storyGroup.length-1,onclick:()=>{close();openStoryViewer(storyGroup[storyIndex+1],person,null,storyGroup,storyIndex+1);}});
      controls.append(previous,next);overlay.append(controls);
    }
    overlay.append(progress,head,media,...(story.caption?[el('p',{textContent:story.caption})]:[]),content,...(musicAudio?[musicAudio]:[]));
    document.body.append(overlay);
    const activeProgress=progressParts[storyIndex]&&progressParts[storyIndex].firstElementChild;
    if(isStoryVideo){
      media.addEventListener('timeupdate',()=>{
        if(!activeProgress||!Number.isFinite(media.duration)||media.duration<=0)return;
        activeProgress.style.setProperty('transform','scaleX('+Math.max(0,Math.min(1,media.currentTime/media.duration))+')','important');
      });
      media.addEventListener('ended',()=>{if(!overlay.isConnected)return;if(storyGroup&&storyIndex<storyGroup.length-1){const next=storyGroup[storyIndex+1];close();openStoryViewer(next,person,null,storyGroup,storyIndex+1);}else close();});
    }else{
      const duration=Math.max(1,Math.min(15,Number(story.duration_seconds)||7));
      if(activeProgress){activeProgress.style.animationDuration=duration+'s';activeProgress.classList.add('is-animating');}
      setTimeout(()=>{if(overlay.isConnected)close();},duration*1000);
    }
    if(musicAudio)musicAudio.play().then(updateSoundButton).catch(updateSoundButton);
    return overlay;
  }

  function renderLoadingSkeleton(type='feed',count=4){
    const root=el('section',{className:'usta-loading-skeleton usta-loading-skeleton-'+type,'aria-label':'Загрузка'});
    for(let i=0;i<count;i++){
      if(type==='messages'){
        root.append(el('div',{className:'usta-skeleton-message'},
          el('span',{className:'usta-skeleton-avatar'}),
          el('span',{className:'usta-skeleton-copy'},
            el('i',{className:'usta-skeleton-line wide'}),
            el('i',{className:'usta-skeleton-line medium'})),
          el('i',{className:'usta-skeleton-time'})));
      }else{
        root.append(el('div',{className:'usta-skeleton-post'},
          el('div',{className:'usta-skeleton-post-head'},el('i',{className:'usta-skeleton-avatar'}),el('i',{className:'usta-skeleton-line medium'})),
          el('i',{className:'usta-skeleton-media'}),
          el('i',{className:'usta-skeleton-line wide'}),
          el('i',{className:'usta-skeleton-line short'})));
      }
    }
    return root;
  }

  function attachHorizontalMediaSwipe(track,onIndex){
    let pointer=null,suppressClickUntil=0;
    const width=()=>Math.max(1,track.getBoundingClientRect().width);
    const current=()=>Math.max(0,Math.min(track.children.length-1,Math.round(track.scrollLeft/width())));
    const notify=()=>{if(typeof onIndex==='function')onIndex(current());};
    track.style.overflowX='auto';track.style.overflowY='hidden';
    track.style.webkitOverflowScrolling='touch';track.style.scrollSnapType='x mandatory';
    track.style.touchAction='pan-x pan-y';

    // Touch is handled by the browser's native horizontal scrolling + CSS scroll snap.
    // JavaScript drag is limited to mouse/pen so it cannot intercept Android touch gestures.
    track.addEventListener('pointerdown',event=>{
      if(event.pointerType==='touch'||(event.pointerType==='mouse'&&event.button!==0))return;
      pointer={id:event.pointerId,x:event.clientX,y:event.clientY,left:track.scrollLeft,horizontal:false};
    });
    track.addEventListener('pointermove',event=>{
      if(!pointer||event.pointerId!==pointer.id)return;
      const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
      if(!pointer.horizontal&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.12)pointer.horizontal=true;
      if(pointer.horizontal){if(event.cancelable)event.preventDefault();track.scrollLeft=pointer.left-dx;suppressClickUntil=Date.now()+700;}
    },{passive:false});
    const endPointer=event=>{
      if(!pointer||event.pointerId!==pointer.id)return;
      const moved=pointer.horizontal;pointer=null;
      if(moved){suppressClickUntil=Date.now()+700;track.scrollTo({left:current()*width(),behavior:'smooth'});notify();}
    };
    track.addEventListener('pointerup',endPointer);track.addEventListener('pointercancel',endPointer);
    track.addEventListener('scroll',notify,{passive:true});
    track.addEventListener('dragstart',event=>event.preventDefault());
    track.addEventListener('click',event=>{
      if(Date.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();}
    },true);
  }

    function listingCard(item) {
    const card = el('article', { className: 'usta-card' });
    const cardPhotos = item.photos && item.photos.length ? item.photos : (item.photo ? [item.photo] : []);
    const gallery = el('div', { className:'usta-card-gallery', 'aria-label':'Фотографии объявления' });
    let galleryDots=null;
    if (cardPhotos.length) {
      const track = el('div', { className:'usta-card-gallery-track' });
      galleryDots = el('div', { className:'usta-card-gallery-dots usta-card-gallery-dots-inline', 'aria-hidden':'true' });
      const dotNodes = cardPhotos.map((_,index)=>el('span',{className:'usta-card-gallery-dot'+(index===0?' active':'')}));
      cardPhotos.forEach((url,index)=>{
        const frame=el('div',{className:'usta-card-gallery-frame'+(isVideoMedia(url)?' is-video':'')});
        frame.style.aspectRatio='9 / 16';
        const mediaPosition=normalizeListingMediaPosition(item.photoPositions&&item.photoPositions[index]);
        frame.style.setProperty('--usta-media-x',mediaPosition.x+'%');frame.style.setProperty('--usta-media-y',mediaPosition.y+'%');
        const mediaPlaceholder=el('span',{className:'usta-media-placeholder','aria-hidden':'true'});
        if(isVideoMedia(url)){
          const video=el('video',{src:url,controls:false,muted:true,loop:true,playsInline:true,preload:'metadata','aria-label':item.title+' — видео '+(index+1)});
          const soundButton=el('button',{type:'button',className:'usta-video-sound-toggle is-muted','aria-label':'Включить звук','title':'Включить звук',onclick:event=>{
            event.preventDefault();event.stopPropagation();
            video.muted=!video.muted;
            const muted=video.muted;
            soundButton.classList.toggle('is-muted',muted);
            soundButton.setAttribute('aria-label',muted?'Включить звук':'Выключить звук');
            soundButton.title=muted?'Включить звук':'Выключить звук';
            soundButton.innerHTML=muted
              ?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6m0-6-5 6"/></svg>'
              :'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/></svg>';
            video.play().catch(()=>{});
          }});
          soundButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6m0-6-5 6"/></svg>';
          observeInstagramVideo(video);
          video.addEventListener('loadedmetadata',()=>{mediaPlaceholder.remove();},{once:true});
          video.addEventListener('loadeddata',()=>mediaPlaceholder.remove(),{once:true});
          video.addEventListener('error',()=>mediaPlaceholder.classList.add('is-error'),{once:true});
          frame.append(mediaPlaceholder,video,soundButton);
        }else{
          const photo=el('img',{src:url,alt:item.title+' — фото '+(index+1),loading:'lazy',decoding:'async',fetchPriority:'low',draggable:false});
          photo.addEventListener('load',()=>{mediaPlaceholder.remove();},{once:true});
          photo.addEventListener('error',()=>mediaPlaceholder.classList.add('is-error'),{once:true});
          frame.append(mediaPlaceholder,photo);
        }
        track.append(frame);
      });
      galleryDots.append(...dotNodes);
      if(cardPhotos.length>1)attachHorizontalMediaSwipe(track,index=>dotNodes.forEach((dot,i)=>dot.classList.toggle('active',i===index)));
      else galleryDots.hidden=true;
      gallery.append(track);if(cardPhotos.length>1)gallery.append(galleryDots);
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
      ...(item.desc?[el('p',{className:'usta-card-description',textContent:item.desc})]:[]),
      el('div', { className:'usta-card-meta' },
        el('span', { textContent:item.village || categoryLabel(item.cat) }),
        el('span', { textContent:modeLabel }))
    );
    contentButton.append(content);
    contentButton.onclick=()=>openListing(item);
    gallery.addEventListener('click',()=>openListing(item));
    card.append(gallery,contentButton);
    if(item.public_id) {
      card.append(el('div',{className:'usta-card-public-id'},
        el('span',{textContent:'ID · '+item.public_id}),
        el('button',{type:'button',textContent:'Копировать',onclick:()=>copyText(String(item.public_id),'ID объявления скопирован.')})
      ));
    }
    const topRank = topRanks.get(item.id);
    if (topRank) card.append(el('span',{className:'usta-top-badge',textContent:topRank===1?'★ ТОП-1':'▲ ТОП · '+topRank,'aria-label':'Место в топе: '+topRank}));
    const engagement=el('div',{className:'usta-post-actions'});

    const like=el('button',{type:'button',className:'usta-post-like'+(favoriteIds.has(item.id)?' is-liked':''),'aria-label':'Лайк',title:'Лайк'});
    like.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8z"/></svg>';
    like.onclick=event=>{event.stopPropagation();toggleFavorite(item,like,likeCount);};
    const likeCount=el('span',{className:'usta-post-like-count',textContent:'0'});
    likeCount.dataset.count='0';likeCount.dataset.version='0';
    if(window.USTA_AUTH?.client) {
      const countVersion=Number(likeCount.dataset.version||0);
      window.USTA_AUTH.client.rpc('get_listing_like_count',{p_listing_id:item.id}).then(result=>{
        if(Number(likeCount.dataset.version||0)!==countVersion)return;
        const count=Math.max(0,Number(result.error?0:(result.data||0)));
        likeCount.dataset.count=String(count);likeCount.textContent=String(count);
      }).catch(()=>{});
    }
    const share=el('button',{type:'button',className:'usta-post-share','aria-label':'Поделиться','title':'Поделиться',onclick:event=>{event.stopPropagation();shareListing(item);}});
    share.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2 9.2 14.8M22 2l-8.1 20-4.7-7.2L2 10.1 22 2z"/></svg>';
    engagement.append(like,likeCount,share);card.append(engagement);
    const authorLine=el('button',{type:'button',className:'usta-post-author',onclick:()=>openUserProfile(item.user_id),'aria-label':'Открыть профиль автора'});
    const authorAvatar=el('span',{className:'usta-post-author-avatar'});
    const authorCopy=el('span',{className:'usta-post-author-copy'},el('strong',{textContent:'Автор объявления'}),el('small',{textContent:'@usta'}));
    authorLine.append(authorAvatar,authorCopy);card.append(authorLine);
    if(window.USTA_AUTH?.client){
      const cached=listingAuthorCache.get(item.user_id);
      if(cached){
        authorCopy.querySelector('strong').textContent=cached.full_name||cached.username||'Пользователь USTA';
        authorCopy.querySelector('small').textContent=cached.username?'@'+cached.username:'USTA';
        if(cached.avatar_url)authorAvatar.append(el('img',{src:cached.avatar_url,alt:'',loading:'lazy'}));
        else authorAvatar.textContent=(cached.full_name||cached.username||'U').slice(0,1).toUpperCase();
      }else{
        window.USTA_AUTH.client.from('public_profiles').select('id,username,full_name,avatar_url').eq('id',item.user_id).maybeSingle().then(({data})=>{
          if(!data)return;listingAuthorCache.set(item.user_id,data);
          authorCopy.querySelector('strong').textContent=data.full_name||data.username||'Пользователь USTA';
          authorCopy.querySelector('small').textContent=data.username?'@'+data.username:'USTA';
          authorAvatar.replaceChildren(data.avatar_url?el('img',{src:data.avatar_url,alt:'',loading:'lazy'}):textNode((data.full_name||data.username||'U').slice(0,1).toUpperCase()));
        }).catch(()=>{});
      }
    }
    return card;
  }

  function categoryOptions(sectionKey) {
    const base = categorySets[sectionKey] || goodsCategories;
    const extra = customCategories.filter(item => sectionKey === 'catalog' ? ['materials','goods'].includes(item.section) : item.section === sectionKey)
      .map(item => ['custom:'+item.id,item.name]);
    return [...base,...extra];
  }

  function updateHeaderStats() {
    const node = document.getElementById('ustaHeaderStats');
    if (!node) return;
    const count = listings.filter(item => item.status === 'active' && !item.is_paused).length;
    node.textContent = count.toLocaleString('ru-RU') + ' активных';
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
    const input = el('input', { type: 'search', placeholder: 'Поиск публикаций, пользователей и категорий', value: search, autocomplete: 'off', 'aria-label': 'Поиск публикаций, пользователей и категорий' });
    input.addEventListener('input', () => { search = input.value; });
    const submit = el('button', { type: 'submit', className: 'usta-primary-button usta-search-submit', title: 'Найти', 'aria-label': 'Найти' });
    submit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"></circle><path d="m16 16 4.2 4.2"></path></svg>';
    form.onsubmit = event => { event.preventDefault(); search = input.value.trim(); route = 'search'; render(); const liveInput = app().querySelector('.usta-search-page-input'); if (liveInput) liveInput.focus({ preventScroll: true }); };
    form.append(input, submit);
    panel.append(form);
    return panel;
  }

  async function loadHomeStories() {
    const auth=window.USTA_AUTH;
    if(!auth||!auth.client)return;
    const {data:stories,error}=await auth.client.from('user_stories')
      .select('id,user_id,media_url,caption,music_url,created_at,expires_at')
      .gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(30);
    if(error||!stories||!stories.length)return;
    const ids=[...new Set(stories.map(story=>story.user_id))];
    const {data:profiles}=await auth.client.from('public_profiles').select('id,username,full_name,avatar_url').in('id',ids);
    const people=new Map((profiles||[]).map(person=>[person.id,person]));
    const viewerId=auth.session&&auth.session.user.id,storyIds=stories.map(story=>story.id);
    let serverViewed=new Set();
    if(viewerId&&storyIds.length){const viewedResult=await auth.client.from('user_story_views').select('story_id').eq('viewer_id',viewerId).in('story_id',storyIds);if(!viewedResult.error)serverViewed=new Set((viewedResult.data||[]).map(row=>row.story_id));}
    const strip=el('section',{className:'usta-stories-strip usta-home-stories','aria-label':'Истории'});
    const grouped=new Map();
    stories.forEach(story=>{if(!grouped.has(story.user_id))grouped.set(story.user_id,[]);grouped.get(story.user_id).push(story);});
    grouped.forEach((storyGroup,userId)=>{
      const person=people.get(userId)||{};
      const viewed=storyGroup.every(story=>serverViewed.has(story.id)||storyWasViewed(story.id));
      const button=el('button',{type:'button',className:'usta-story-item'+(viewed?' is-viewed':''),title:person.username?'@'+person.username:'История',onclick:()=>{
        storyGroup.forEach(story=>markStoryViewed(story.id));
        button.classList.add('is-viewed');avatar.classList.add('is-viewed');
        if(viewerId&&auth.client)auth.client.from('user_story_views').upsert(storyGroup.map(story=>({story_id:story.id,viewer_id:viewerId})),{onConflict:'story_id,viewer_id',ignoreDuplicates:true}).then(()=>{}).catch(()=>{});
        openStoryViewer(storyGroup[0],person,null,storyGroup,0);
      }});
      const avatar=el('span',{className:'usta-story-ring'+(viewed?' is-viewed':'')});
      if(person.avatar_url)avatar.append(el('img',{src:person.avatar_url,alt:'',loading:'lazy'}));
      else avatar.textContent=(person.full_name||person.username||'U').slice(0,1).toUpperCase();
      const count=storyGroup.length>1?el('span',{className:'usta-story-count',textContent:String(storyGroup.length)}):null;
      button.append(avatar,...(count?[count]:[]),el('small',{textContent:person.username?'@'+person.username:'Пользователь'}),el('time',{className:'usta-story-age',textContent:storyAge(storyGroup[0].created_at)}));
      strip.append(button);
    });
    const appRoot=app(), first=appRoot.firstElementChild;
    if(first)first.after(strip);else appRoot.prepend(strip);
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
    const recommended=el('section',{className:'usta-recommended-section'},
      el('div',{className:'usta-recommended-heading'},el('h2',{textContent:'Рекомендуемые категории'}),el('span',{textContent:'Популярное'}))
    );
    const recommendedItems=[
      {title:'Цемент и смеси',section:'catalog',category:'cement',image:'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=900&q=85'},
      {title:'Кирпич и блоки',section:'catalog',category:'brick',image:'https://images.unsplash.com/photo-1517581177682-a085bb7ffb15?auto=format&fit=crop&w=900&q=85'},
      {title:'Инструменты',section:'catalog',category:'tools-material',image:'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=85'},
      {title:'Мебель',section:'catalog',category:'furniture',image:'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85'}
    ];
    const recommendedGrid=el('div',{className:'usta-recommended-grid'});
    recommendedItems.forEach((item,index)=>recommendedGrid.append(el('button',{type:'button',className:'usta-recommended-card usta-recommended-card-'+(index===0?'large':index===3?'wide':'small'),onclick:()=>{selectedSection=item.section;category=item.category;categoriesExpanded=true;render();}},
      el('img',{src:item.image,alt:'',loading:'lazy'}),
      el('span',{textContent:item.title}),
      el('span',{className:'usta-recommended-arrow',textContent:'›'})
    )));
    recommended.append(recommendedGrid);
    const filters = el('div', { className:'usta-category-row usta-pro-categories'+(categoriesExpanded?' is-expanded':'') });
    const visibleCategories = selectedSection === 'all' ? [...categoryOptions('catalog'),...categoryOptions('services')] : categoryOptions(selectedSection);
    [['all','Все'],...visibleCategories].forEach(([key,label]) => {
      const b = el('button',{type:'button',className:`usta-category${key===category?' active':''}${key.startsWith('custom:')?' is-custom':''}`,textContent:label});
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
      recommended,
      filters,
      ...(results.length?[heading,advancedFilters,el('section',{className:'usta-grid usta-pro-feed usta-home-feed'},...results.map(listingCard))]:[])
    );
    loadHomeStories();
  }

  function getSearchHistory(){
    try{return JSON.parse(localStorage.getItem('usta-search-history')||'[]').filter(value=>typeof value==='string').slice(0,12);}catch(_){return [];}
  }
  function saveSearchHistory(value){
    const query=String(value||'').trim();if(query.length<2)return;
    const next=[query,...getSearchHistory().filter(item=>item.toLowerCase()!==query.toLowerCase())].slice(0,12);
    try{localStorage.setItem('usta-search-history',JSON.stringify(next));}catch(_){}
  }
  function renderSearch() {
    selectedSection='all';category='all';cityFilter='';minPriceFilter='';maxPriceFilter='';
    const panel=el('section',{className:'usta-search-page usta-search-only'});
    const searchBar=el('form',{className:'usta-search-livebar'});
    const input=el('input',{type:'search',className:'usta-search-page-input',placeholder:'Поиск публикаций, пользователей и категорий',value:search,autocomplete:'off','aria-label':'Поиск публикаций, пользователей и категорий'});
    const submit=el('button',{type:'submit',className:'usta-search-round-button','aria-label':'Искать',title:'Искать'});
    submit.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg>';
    searchBar.append(input,submit);
    const suggestions=el('section',{className:'usta-search-suggestions',hidden:true,'aria-live':'polite'});
    const categoryHeading=el('div',{className:'usta-search-section-heading',textContent:'Категории'});
    const categoryGrid=el('div',{className:'usta-search-category-grid'});
    const categoryItems=[
      {title:'Цемент и смеси',section:'catalog',category:'cement',image:'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=900&q=85',size:'large'},
      {title:'Кирпич и блоки',section:'catalog',category:'brick',image:'https://images.unsplash.com/photo-1517581177682-a085bb7ffb15?auto=format&fit=crop&w=900&q=85'},
      {title:'Инструменты',section:'catalog',category:'tools-material',image:'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=85'},
      {title:'Мебель',section:'catalog',category:'furniture',image:'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85',size:'wide'},
      {title:'Электроника',section:'catalog',category:'electronics',image:'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85'},
      {title:'Мастера и услуги',section:'services',category:'all',image:'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=900&q=85'}
    ];
    categoryItems.forEach(item=>categoryGrid.append(el('button',{type:'button',className:'usta-search-category-card '+(item.size||'small'),onclick:()=>{route='home';selectedSection=item.section;category=item.category;search='';render();}},
      el('img',{src:item.image,alt:'',loading:'lazy'}),el('span',{textContent:item.title}))));
    const historyWrap=el('section',{className:'usta-search-history'});
    const historyHeading=el('div',{className:'usta-search-section-heading',textContent:'Недавние запросы'});
    const historyList=el('div',{className:'usta-search-history-list'});
    const renderHistory=()=>{
      const history=getSearchHistory();
      historyList.replaceChildren(...(history.length?history.map(query=>el('div',{className:'usta-search-history-item'},
        el('button',{type:'button',className:'usta-search-history-query',textContent:query,onclick:()=>{input.value=query;search=query;paint();renderHistory();showSuggestions(query);}}),
        el('button',{type:'button',className:'usta-search-history-remove',textContent:'×','aria-label':'Удалить запрос '+query,onclick:()=>{const next=getSearchHistory().filter(item=>item!==query);try{localStorage.setItem('usta-search-history',JSON.stringify(next));}catch(_){}renderHistory();}})
      )):[el('p',{className:'usta-muted',textContent:'История поиска пока пуста.'})]));
      historyWrap.hidden=!!input.value.trim();
    };
    const heading=el('div',{className:'usta-search-section-heading',textContent:'Популярные публикации'});
    const resultsBox=el('section',{className:'usta-grid usta-pro-feed usta-search-results'});
    const normalize=value=>String(value||'').toLocaleLowerCase('ru').replace(/^@/,'').replace(/[ё]/g,'е').trim();
    const paint=()=>{
      search=input.value.trim();
      const matches=search?filteredListings('offer'):listings.filter(item=>item.status==='active'&&(!item.expires_at||new Date(item.expires_at).getTime()>Date.now())&&!item.is_paused&&item.kind==='offer').sort((a,b)=>(Number(topRanks.get(b.id)||0)-Number(topRanks.get(a.id)||0))||new Date(b.created_at||0)-new Date(a.created_at||0)).slice(0,12);
      heading.textContent=search?'Результаты поиска':'Популярные публикации';
      resultsBox.replaceChildren(...(matches.length?matches.map(listingCard):[el('div',{className:'usta-search-empty'},el('strong',{textContent:search?'Ничего не найдено':'Пока нет опубликованных объявлений'}),el('p',{textContent:search?'Попробуйте похожие варианты в подсказках выше или измените запрос.':'Новые объявления появятся здесь после публикации.'}))]));
      categoryGrid.hidden=!!search;categoryHeading.hidden=!!search;historyWrap.hidden=!!search;
    };
    let suggestionTimer=0,suggestionRequest=0;
    const showSuggestions=async raw=>{
      const query=normalize(raw),request=++suggestionRequest;
      if(query.length<2){suggestions.hidden=true;suggestions.replaceChildren();return;}
      suggestions.hidden=false;suggestions.replaceChildren(el('div',{className:'usta-search-suggestion-loading',textContent:'Ищем совпадения…'}));
      const categoryMatches=categoryItems.filter(item=>normalize(item.title).includes(query)||query.split(/\s+/).some(word=>word.length>2&&normalize(item.title).includes(word))).slice(0,3);
      const listingMatches=listings.filter(item=>item.status==='active'&&!item.is_paused&&item.kind==='offer'&&normalize([item.title,item.desc,item.cat,item.subcategory].join(' ')).includes(query)).slice(0,4);
      let users=[];const client=window.USTA_AUTH&&window.USTA_AUTH.client;
      if(client){const safe=query.replace(/[,%()]/g,' ').trim();if(safe.length>=2){const {data}=await client.from('public_profiles').select('id,username,full_name,avatar_url').or('username.ilike.%'+safe+'%,full_name.ilike.%'+safe+'%').limit(6);users=Array.isArray(data)?data:[];}}
      if(request!==suggestionRequest)return;
      const rows=[];
      if(users.length){rows.push(el('div',{className:'usta-search-suggestion-heading',textContent:'Пользователи'}));users.forEach(user=>{const name=user.full_name||user.username||'Пользователь';const avatar=user.avatar_url?el('img',{src:user.avatar_url,alt:'',loading:'lazy'}):el('span',{className:'usta-search-suggestion-avatar-fallback',textContent:String(name).slice(0,1).toUpperCase()});rows.push(el('button',{type:'button',className:'usta-search-suggestion-row',onclick:()=>{suggestions.hidden=true;currentProfileId=user.id;route='profile';render();}},el('span',{className:'usta-search-suggestion-avatar'},avatar),el('span',{className:'usta-search-suggestion-copy'},el('strong',{textContent:name}),el('small',{textContent:user.username?'@'+user.username:'Профиль'}))));});}
      if(categoryMatches.length){rows.push(el('div',{className:'usta-search-suggestion-heading',textContent:'Категории'}));categoryMatches.forEach(item=>{rows.push(el('button',{type:'button',className:'usta-search-suggestion-row',onclick:()=>{route='home';selectedSection=item.section;category=item.category;search='';render();}},el('span',{className:'usta-search-suggestion-symbol',textContent:'▦'}),el('span',{className:'usta-search-suggestion-copy'},el('strong',{textContent:item.title}),el('small',{textContent:'Категория'}))));});}
      if(listingMatches.length){rows.push(el('div',{className:'usta-search-suggestion-heading',textContent:'Объявления'}));listingMatches.forEach(item=>{rows.push(el('button',{type:'button',className:'usta-search-suggestion-row',onclick:()=>{suggestions.hidden=true;openListing(item);}},el('span',{className:'usta-search-suggestion-symbol',textContent:'⌕'}),el('span',{className:'usta-search-suggestion-copy'},el('strong',{textContent:item.title||'Объявление'}),el('small',{textContent:item.cat||'Объявление'}))));});}
      if(!rows.length)rows.push(el('div',{className:'usta-search-suggestion-empty',textContent:'Похожих пользователей, категорий или объявлений пока нет.'}));
      suggestions.replaceChildren(...rows);
    };
    input.addEventListener('input',()=>{search=input.value;paint();renderHistory();clearTimeout(suggestionTimer);suggestionTimer=setTimeout(()=>showSuggestions(input.value),180);});
    searchBar.addEventListener('submit',event=>{event.preventDefault();saveSearchHistory(input.value);renderHistory();suggestions.hidden=true;paint();input.blur();});
    input.addEventListener('keydown',event=>{if(event.key==='Escape')suggestions.hidden=true;});
    input.addEventListener('change',()=>{saveSearchHistory(input.value);renderHistory();});
    historyWrap.append(historyHeading,historyList);
    panel.append(searchBar,suggestions,categoryHeading,categoryGrid,historyWrap,heading,resultsBox);
    app().replaceChildren(panel);paint();renderHistory();if(input.value.trim())showSuggestions(input.value);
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
    if (existing) { toast('Опубликованные объявления нельзя редактировать.'); return; }

    const panel = el('section', { className:'usta-panel usta-form usta-create-form' });
    const section = el('select');
    [['materials','Стройматериалы'],['goods','Товары и аренда'],['services','Мастер / Услуга']].forEach(([v,l])=>section.append(el('option',{value:v,textContent:l})));
    const mode = el('select');
    const cat = el('select');
    const customCat = el('input',{type:'text',placeholder:'Введите свою категорию',hidden:true});
    const subcategory = el('input',{type:'text',maxLength:80,placeholder:'Например: цемент М400, сварка ворот'});
    const title = el('input',{type:'text',maxLength:80,placeholder:'Что предлагаете?',required:true});
    const desc = el('textarea',{maxLength:3000,rows:4,placeholder:'Опишите состояние, характеристики и условия (необязательно)'});
    const price = el('input',{type:'number',min:'0',step:'1',placeholder:'Цена в сомони'});
    const rentalPeriod = el('select');
    [['hour','За час'],['day','За день'],['week','За неделю'],['month','За месяц']].forEach(([v,l])=>rentalPeriod.append(el('option',{value:v,textContent:l})));
    const village = el('input',{type:'text',maxLength:80,placeholder:'Город или район'});
    const name = el('input',{type:'text',maxLength:80,placeholder:'Как к вам обращаться'});
    const phone = el('input',{type:'tel',maxLength:20,placeholder:'+992 XX XXX XX XX',required:true});
    const photoFile = el('input',{type:'file',accept:'image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/x-m4v',multiple:true,className:'usta-gallery-picker'});
    const photoHint = el('p',{className:'usta-muted usta-upload-hint',textContent:'Добавьте до 10 фото или видео из галереи. Фото до 8 МБ, видео до 50 МБ.'});
    const photoPreview = el('div',{className:'usta-upload-previews'});
    let selectedMediaFiles=[];
    let selectedMediaPositions=[];
    const error = el('p',{className:'usta-error','aria-live':'polite'});
    function field(label,control,required=false){
      return el('div',{className:'usta-field'},el('label',{textContent:label+(required?' *':'')}),control);
    }
    const customCatField=field('Своя категория',customCat);
    const rentalPeriodField=field('Период аренды',rentalPeriod);
    function refreshOptions(){
      const set=categoryOptions(section.value);
      cat.replaceChildren(...set.map(([v,l])=>el('option',{value:v,textContent:l})),el('option',{value:'__custom__',textContent:'Другая категория'}));
      mode.replaceChildren();
      if(section.value==='services') mode.append(el('option',{value:'service',textContent:'Предоставляю услугу'}));
      else mode.append(el('option',{value:'sale',textContent:'Продажа'}),el('option',{value:'rent',textContent:'Аренда'}));
      rentalPeriod.hidden=mode.value!=='rent';
      rentalPeriodField.hidden=mode.value!=='rent';
      customCat.hidden=cat.value!=='__custom__';
      customCatField.hidden=cat.value!=='__custom__';
    }
    section.onchange=refreshOptions;
    mode.onchange=()=>{rentalPeriod.hidden=mode.value!=='rent';rentalPeriodField.hidden=mode.value!=='rent';};
    cat.onchange=()=>{customCat.hidden=cat.value!=='__custom__';customCatField.hidden=cat.value!=='__custom__';};
    const draftKey='usta_listing_draft_v1';
    let savedDraft={};
    try { savedDraft=JSON.parse(localStorage.getItem(draftKey)||'{}')||{}; } catch (_) {}
    if(savedDraft.section) section.value=savedDraft.section;
    refreshOptions();
    if(savedDraft.mode && Array.from(mode.options).some(option=>option.value===savedDraft.mode)) mode.value=savedDraft.mode;
    if(savedDraft.cat && Array.from(cat.options).some(option=>option.value===savedDraft.cat)) cat.value=savedDraft.cat;
    customCat.value=savedDraft.customCat||'';
    subcategory.value=savedDraft.subcategory||'';
    title.value=savedDraft.title||'';
    desc.value=savedDraft.desc||'';
    price.value=savedDraft.price||'';
    if(savedDraft.rentalPeriod) rentalPeriod.value=savedDraft.rentalPeriod;
    village.value=savedDraft.village||'';
    name.value=savedDraft.name||'';
    phone.value=savedDraft.phone||'';
    customCat.hidden=cat.value!=='__custom__';
    customCatField.hidden=cat.value!=='__custom__';
    rentalPeriod.hidden=mode.value!=='rent';
    rentalPeriodField.hidden=mode.value!=='rent';
    const saveDraft=()=>{
      try {
        localStorage.setItem(draftKey,JSON.stringify({
          section:section.value,mode:mode.value,cat:cat.value,customCat:customCat.value,
          subcategory:subcategory.value,title:title.value,desc:desc.value,price:price.value,
          rentalPeriod:rentalPeriod.value,village:village.value,name:name.value,phone:phone.value
        }));
      } catch (_) {}
    };
    [section,mode,cat,customCat,subcategory,title,desc,price,rentalPeriod,village,name,phone]
      .forEach(control=>{control.addEventListener('input',saveDraft);control.addEventListener('change',saveDraft);});
    if(Object.values(savedDraft).some(value=>String(value||'').trim())) {
      photoHint.textContent='Черновик восстановлен. Выбранные фотографии нужно добавить заново.';
    }
    function renderSelectedMedia(){
      photoPreview.replaceChildren();
      selectedMediaFiles.forEach((file,index)=>{
        const url=URL.createObjectURL(file),isVideo=file.type.startsWith('video/');
        const preview=isVideo?el('video',{src:url,muted:true,playsInline:true,preload:'metadata'}):el('img',{src:url,alt:file.name,loading:'lazy',draggable:false});
        const tile=el('div',{className:'usta-upload-preview'+(isVideo?' is-video':'')});
        const cropFrame=el('div',{className:'usta-media-crop-frame usta-upload-crop-frame'});
        const position=selectedMediaPositions[index]||{x:0,y:0};
        const applyPosition=()=>{const p=normalizeListingMediaPosition(selectedMediaPositions[index]);preview.style.setProperty('--usta-media-x',p.x+'%');preview.style.setProperty('--usta-media-y',p.y+'%');};
        applyPosition();cropFrame.append(preview);
        let drag=null;
        cropFrame.addEventListener('pointerdown',event=>{
          if(event.target.closest('button'))return;
          event.preventDefault();event.stopPropagation();
          cropFrame.setPointerCapture(event.pointerId);
          drag={id:event.pointerId,x:event.clientX,y:event.clientY,baseX:normalizeListingMediaPosition(selectedMediaPositions[index]).x,baseY:normalizeListingMediaPosition(selectedMediaPositions[index]).y};
        });
        cropFrame.addEventListener('pointermove',event=>{
          if(!drag||drag.id!==event.pointerId)return;
          event.preventDefault();
          const rect=cropFrame.getBoundingClientRect();
          const current=normalizeListingMediaPosition({x:drag.baseX+(event.clientX-drag.x)/Math.max(1,rect.width)*100,y:drag.baseY+(event.clientY-drag.y)/Math.max(1,rect.height)*100});
          selectedMediaPositions[index]=current;applyPosition();
        });
        const finishCrop=event=>{if(drag&&drag.id===event.pointerId){event.preventDefault();drag=null;}};
        cropFrame.addEventListener('pointerup',finishCrop);
        cropFrame.addEventListener('pointercancel',finishCrop);
        const controls=el('div',{className:'usta-upload-preview-controls'});
        const positionLabel=el('span',{className:'usta-upload-position',textContent:(index+1)+'/'+selectedMediaFiles.length,title:'Удерживайте, чтобы изменить порядок'});
        let reorderTimer=null,reorderPointer=null;
        const clearReorder=()=>{if(reorderTimer){clearTimeout(reorderTimer);reorderTimer=null;}};
        positionLabel.addEventListener('pointerdown',event=>{
          reorderPointer=event.pointerId;
          reorderTimer=setTimeout(()=>{photoPreview.classList.add('is-reordering');positionLabel.classList.add('is-reordering-handle');toast('Перетащите номер на нужную позицию');},360);
          const move=e=>{
            if(e.pointerId!==reorderPointer||!photoPreview.classList.contains('is-reordering'))return;
            e.preventDefault();
            const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.usta-upload-preview');
            if(!target||!photoPreview.contains(target))return;
            const targetIndex=Array.from(photoPreview.children).indexOf(target),from=selectedMediaFiles.indexOf(file);
            if(targetIndex>=0&&from>=0&&targetIndex!==from){
              const [moving]=selectedMediaFiles.splice(from,1);selectedMediaFiles.splice(targetIndex,0,moving);
              const [movingPosition]=selectedMediaPositions.splice(from,1);selectedMediaPositions.splice(targetIndex,0,movingPosition);
              renderSelectedMedia();
            }
          };
          const finish=e=>{
            if(e.pointerId!==reorderPointer)return;
            clearReorder();reorderPointer=null;photoPreview.classList.remove('is-reordering');
            document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',finish);document.removeEventListener('pointercancel',finish);
          };
          document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);
        });
        controls.append(
          positionLabel,
          el('button',{type:'button',className:'usta-media-control',textContent:'↑',title:'Переместить раньше','aria-label':'Переместить раньше',disabled:index===0,onclick:()=>moveSelectedMedia(index,index-1)}),
          el('button',{type:'button',className:'usta-media-control',textContent:'↓',title:'Переместить позже','aria-label':'Переместить позже',disabled:index===selectedMediaFiles.length-1,onclick:()=>moveSelectedMedia(index,index+1)}),
          el('button',{type:'button',className:'usta-media-control',textContent:'↻',title:'Заменить файл','aria-label':'Заменить файл',onclick:()=>{
            const picker=el('input',{type:'file',accept:photoFile.accept});
            picker.onchange=()=>{const replacement=picker.files?.[0];if(!replacement)return;if(!/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime|x-m4v))$/.test(replacement.type)){toast('Формат файла не поддерживается.');return;}if(replacement.size>(replacement.type.startsWith('video/')?50:8)*1024*1024){toast('Файл превышает допустимый размер.');return;}selectedMediaFiles[index]=replacement;selectedMediaPositions[index]={x:0,y:0};renderSelectedMedia();};
            picker.click();
          }}),
          el('button',{type:'button',className:'usta-media-control is-remove',textContent:'×',title:'Удалить файл','aria-label':'Удалить файл',onclick:()=>{selectedMediaFiles.splice(index,1);selectedMediaPositions.splice(index,1);renderSelectedMedia();}})
        );
        tile.append(cropFrame,controls);photoPreview.append(tile);
      });
      photoHint.textContent='Выбрано файлов: '+selectedMediaFiles.length+' из 10. Перемещайте фото и видео пальцем внутри рамки 9:16.';
    }
    function moveSelectedMedia(from,to){
      if(to<0||to>=selectedMediaFiles.length)return;
      const [file]=selectedMediaFiles.splice(from,1);selectedMediaFiles.splice(to,0,file);
      const [position]=selectedMediaPositions.splice(from,1);selectedMediaPositions.splice(to,0,position);
      renderSelectedMedia();
    }
    photoFile.onchange=()=>{
      const incoming=Array.from(photoFile.files||[]);
      const valid=incoming.filter(file=>/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime|x-m4v))$/.test(file.type));
      const remaining=Math.max(0,10-selectedMediaFiles.length);
      const accepted=valid.slice(0,remaining);
      selectedMediaFiles.push(...accepted);
      selectedMediaPositions.push(...accepted.map(()=>({x:0,y:0})));
      photoFile.value='';
      if(incoming.length!==valid.length)toast('Некоторые файлы не поддерживаются.');
      if(valid.length>remaining)toast('Можно добавить не больше 10 файлов.');
      renderSelectedMedia();
    };

    const submit=el('button',{type:'button',className:'usta-primary-button usta-publish-button',textContent:'Опубликовать объявление'});
    submit.onclick=async()=>{
      const digits=phone.value.replace(/\D/g,'');
      const selectedPhotos=selectedMediaFiles.slice(0,10);
      const selectedPositions=selectedMediaPositions.slice(0,10).map(normalizeListingMediaPosition);
      if(!title.value.trim()){error.textContent='Укажите название объявления.';title.focus();return;}
      if(digits.length<9||digits.length>15){error.textContent='Укажите корректный номер телефона.';phone.focus();return;}
      if(!selectedPhotos.length){error.textContent='Добавьте хотя бы одну фотографию или видео.';photoFile.focus();return;}
      if(cat.value==='__custom__'&&!customCat.value.trim()){error.textContent='Введите название своей категории.';customCat.focus();return;}
      if(mode.value==='rent'&&!rentalPeriod.value){error.textContent='Выберите период аренды.';return;}
      if(price.value && Number(price.value)<0){error.textContent='Цена не может быть отрицательной.';return;}
      if(submit.disabled)return;
      submit.disabled=true;submit.setAttribute('aria-busy','true');submit.textContent='Загружаем медиа…';
      error.textContent='';photoHint.textContent='Загружаем фото и видео. Не закрывайте страницу…';
      try{
        let categoryValue = cat.value;
        if (cat.value === '__custom__') {
          const categoryName = customCat.value.trim().replace(/\s+/g,' ');
          const normalizedName = categoryName.toLocaleLowerCase('ru-RU');
          let categoryResult = await auth.client.from('custom_categories').insert({
            section:section.value,name:categoryName,normalized_name:normalizedName
          }).select('id,section,name').single();
          if (categoryResult.error && categoryResult.error.code === '23505') {
            categoryResult = await auth.client.from('custom_categories')
              .select('id,section,name').eq('section',section.value).eq('normalized_name',normalizedName).single();
          }
          if (categoryResult.error || !categoryResult.data) {
            throw new Error(categoryResult.error ? categoryResult.error.message : 'Не удалось сохранить категорию.');
          }
          const savedCategory = categoryResult.data;
          customCategories = [...customCategories.filter(item=>item.id!==savedCategory.id),savedCategory]
            .sort((a,b)=>a.name.localeCompare(b.name,'ru'));
          categoryValue = 'custom:' + savedCategory.id;
        }
        let uploadedCount=0;
        const uploadedPhotos=await Promise.all(selectedPhotos.map(async file=>{const url=await uploadListingPhoto(file);uploadedCount++;photoHint.textContent='Загружено '+uploadedCount+' из '+selectedPhotos.length+' файлов…';submit.textContent='Загружено '+uploadedCount+'/'+selectedPhotos.length;return url;}));
        const payload={
          kind:'offer',
          section:section.value,
          listing_mode:mode.value,
          cat:categoryValue,
          subcategory:subcategory.value.trim(),
          title:title.value.trim(),
          description:desc.value.trim()||null,
          price:price.value?Number(price.value):null,
          village:village.value.trim(),
          name:name.value.trim(),
          phone:phone.value.trim(),
          photo_url:uploadedPhotos[0]||null,
          photo_urls:uploadedPhotos,
          photo_positions:selectedPositions,
          photoPositions:selectedPositions,
          rental_period:mode.value==='rent'?rentalPeriod.value:null
        };
        submit.textContent='Сохраняем объявление…';photoHint.textContent='Медиа загружено. Сохраняем объявление…';
        await auth.saveListing({...payload,desc:payload.description,photo:uploadedPhotos[0],photos:uploadedPhotos,photoPositions:selectedPositions});
        try { localStorage.removeItem(draftKey); } catch (_) {}
        route='mine';toast('Объявление создано.');await render();updateBottomNav();
      }catch(err){
        error.textContent=err.message||'Не удалось опубликовать объявление.';
        photoHint.textContent='Проверьте интернет и попробуйте снова.';
      }finally{submit.disabled=false;submit.removeAttribute('aria-busy');submit.textContent='Опубликовать объявление';}
    };

    const mediaUpload=el('section',{className:'usta-youtube-upload'},
      el('div',{className:'usta-youtube-upload-icon',textContent:'＋'}),
      el('strong',{textContent:'Добавьте фото или видео'}),
      el('p',{textContent:'Выберите файлы прямо из галереи телефона. Можно добавить до 10 файлов.'}),
      field('Фото и видео',photoFile,true),
      photoHint,
      photoPreview
    );
    panel.append(
      el('div',{className:'usta-form-title'},el('h1',{textContent:'Создать публикацию'}),),
      mediaUpload,
      field('Название публикации',title,true),
      field('Описание',desc),
      el('div',{className:'usta-create-form-grid'},
        field('Раздел',section,true),
        field('Тип публикации',mode,true),
        field('Категория',cat,true),
        customCatField,
        field('Уточнение / специализация',subcategory)),
      el('div',{className:'usta-create-form-grid'},
        field('Цена, сомони',price),
        rentalPeriodField,
        field('Город или район',village)),
      el('div',{className:'usta-create-form-grid'},
        field('Телефон для связи',phone,true),
        field('Имя',name)),
      error,
      submit
    );
    app().replaceChildren(panel);
  }

  async function uploadListingPhoto(file) {
    if (!file || !/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime|x-m4v))$/.test(file.type)) throw new Error('Поддерживаются JPG, PNG, WebP, MP4, WebM и MOV.');
    const isVideo=file.type.startsWith('video/');
    if (file.size > (isVideo?50:8) * 1024 * 1024) throw new Error(isVideo?'Видео не должно превышать 50 МБ.':'Фото не должно превышать 8 МБ.');
    const auth = window.USTA_AUTH;
    if (!auth || !auth.client || !auth.session) throw new Error('Сначала подключите аккаунт и базу данных.');
    const ext = ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-m4v':'m4v'})[file.type];
    const path = auth.session.user.id + '/' + crypto.randomUUID() + '.' + ext;
    const { error } = await auth.client.storage.from('listing-photos').upload(path, file, { contentType:file.type, upsert:false });
    if (error) throw error;
    const { data } = auth.client.storage.from('listing-photos').getPublicUrl(path);
    if (!data || !data.publicUrl) throw new Error('Не удалось получить ссылку на фотографию.');
    return data.publicUrl;
  }

  function normalizeListingMediaPosition(position){
    const x=Number(position&&position.x),y=Number(position&&position.y);
    return {x:Number.isFinite(x)?Math.max(-45,Math.min(45,x)):0,y:Number.isFinite(y)?Math.max(-45,Math.min(45,y)):0};
  }

  function compactCount(value) {
    const n=Math.max(0,Number(value)||0);
    if(n>=1e9)return (n/1e9).toFixed(n>=1e10?0:1).replace(/\.0$/,'')+' млрд.';
    if(n>=1e6)return (n/1e6).toFixed(n>=1e7?0:1).replace(/\.0$/,'')+' млн.';
    if(n>=1e3)return (n/1e3).toFixed(n>=1e4?0:1).replace(/\.0$/,'')+' тыс.';
    return String(Math.floor(n));
  }

  function openListingMediaViewer(urls,startIndex,title,positions=[]){
    const list=Array.isArray(urls)?urls.filter(Boolean):[];
    if(!list.length)return;
    let index=((Number(startIndex)||0)%list.length+list.length)%list.length;
    const overlay=el('div',{className:'usta-media-lightbox',role:'dialog','aria-modal':'true','aria-label':'Просмотр фотографий'});
    const stage=el('div',{className:'usta-media-lightbox-stage'});
    const canvas=el('div',{className:'usta-media-crop-frame usta-media-lightbox-canvas'});
    stage.append(canvas);
    const counter=el('span',{className:'usta-media-lightbox-counter'});
    const dots=el('div',{className:'usta-media-lightbox-dots'});
    const dotNodes=list.map((_,i)=>el('button',{type:'button',className:'usta-media-lightbox-dot'+(i===index?' active':''),'aria-label':'Фото '+(i+1),onclick:()=>show(i)}));
    const closeViewer=()=>{overlay.remove();document.removeEventListener('keydown',keyHandler);};
    const close=el('button',{type:'button',className:'usta-media-lightbox-close',textContent:'×','aria-label':'Закрыть',onclick:closeViewer});
    const previous=el('button',{type:'button',className:'usta-media-lightbox-prev',textContent:'‹','aria-label':'Предыдущее',onclick:()=>show(index-1)});
    const nextButton=el('button',{type:'button',className:'usta-media-lightbox-next',textContent:'›','aria-label':'Следующее',onclick:()=>show(index+1)});
    let media=null;
    function show(next){
      index=(next+list.length)%list.length;
      const url=list[index];
      const nextMedia=isVideoMedia(url)?el('video',{src:url,controls:true,playsInline:true,autoplay:true}):el('img',{src:url,alt:title||'Фото объявления',draggable:false});
      const pos=normalizeListingMediaPosition(positions[index]);
      nextMedia.style.setProperty('--usta-media-x',pos.x+'%');nextMedia.style.setProperty('--usta-media-y',pos.y+'%');
      if(media)media.replaceWith(nextMedia);else canvas.append(nextMedia);
      media=nextMedia;counter.textContent=(index+1)+' / '+list.length;
      dotNodes.forEach((dot,i)=>dot.classList.toggle('active',i===index));
      previous.hidden=list.length<2;nextButton.hidden=list.length<2;
    }
    let startX=0;
    stage.addEventListener('touchstart',event=>{startX=event.changedTouches[0].clientX;},{passive:true});
    stage.addEventListener('touchend',event=>{const delta=event.changedTouches[0].clientX-startX;if(Math.abs(delta)>40)show(index+(delta<0?1:-1));},{passive:true});
    overlay.addEventListener('click',event=>{if(event.target===overlay)closeViewer();});
    overlay.append(close,stage,previous,nextButton,counter,dots);
    dots.append(...dotNodes);document.body.append(overlay);show(index);
    const keyHandler=event=>{if(!document.body.contains(overlay)){document.removeEventListener('keydown',keyHandler);return;} if(event.key==='Escape'){closeViewer();}else if(event.key==='ArrowRight')show(index+1);else if(event.key==='ArrowLeft')show(index-1);};
    document.addEventListener('keydown',keyHandler);
  }

  async function openListing(item) {
    clearPrivateChatMediaUrls();
    currentListing = item;
    await trackListingView(item);
    route = 'listing';
    trackPageView();
    persistNavigationState();
    const detail = el('section', { className: 'usta-detail' });
    const photo = el('div', { className: 'usta-detail-photo usta-photo-gallery' });
    let detailGalleryDots=null;
    const detailPhotos = item.photos && item.photos.length ? item.photos : (item.photo ? [item.photo] : []);
    if (detailPhotos.length) {
      photo.classList.add('has-gallery');
      const track=el('div',{className:'usta-card-gallery-track usta-detail-gallery-track','aria-label':'Фото и видео публикации'});
      const dots=el('div',{className:'usta-detail-gallery-dots usta-detail-gallery-dots-inline','aria-label':'Положение в галерее'});
      const dotNodes=detailPhotos.map((_,index)=>el('button',{type:'button',className:'usta-detail-gallery-dot'+(index===0?' active':''),'aria-label':'Показать слайд '+(index+1),onclick:()=>track.scrollTo({left:index*Math.max(1,track.clientWidth),behavior:'smooth'})}));
      detailPhotos.forEach((url,index)=>{
        const frame=el('div',{className:'usta-card-gallery-frame usta-detail-gallery-frame'+(isVideoMedia(url)?' is-video':'')});
        const pos=normalizeListingMediaPosition(item.photoPositions&&item.photoPositions[index]);
        frame.style.setProperty('--usta-media-x',pos.x+'%');frame.style.setProperty('--usta-media-y',pos.y+'%');
        const media=isVideoMedia(url)
          ?el('video',{src:url,controls:true,muted:true,playsInline:true,preload:'metadata'})
          :el('img',{src:url,alt:item.title+' — фото '+(index+1),draggable:false,loading:index===0?'eager':'lazy',decoding:'async',onclick:()=>openListingMediaViewer(detailPhotos,index,item.title,item.photoPositions)});
        if(isVideoMedia(url))observeInstagramVideo(media);
        if(!isVideoMedia(url)){
          media.addEventListener('error',()=>{frame.classList.add('is-media-error');frame.setAttribute('aria-label','Фото не удалось загрузить');},{once:true});
          media.addEventListener('load',()=>{frame.classList.remove('is-media-error');},{once:true});
        }
        media.style.objectFit='contain';
        frame.append(media);track.append(frame);
      });
      if(detailPhotos.length>1){
        dots.append(...dotNodes);
        attachHorizontalMediaSwipe(track,index=>dotNodes.forEach((dot,i)=>dot.classList.toggle('active',i===index)));
      }else dots.hidden=true;
      if(detailPhotos.length>1)detailGalleryDots=dots;
      photo.append(track);
      photo.append(el('div',{className:'usta-detail-view-count',textContent:'◉ '+compactCount(Number(item.view_count||0))}));
    } else photo.append(textNode(categoryLabel(item.cat)));
    const info = el('div', { className: 'usta-panel' });
    const metadata=el('div',{className:'usta-listing-metadata'},
      el('span',{textContent:'Опубликовано: '+formatListingDate(item.created_at)}),
      el('span',{textContent:'Обновлено: '+formatListingDate(item.updated_at)}),
      el('span',{textContent:'Просмотры: '+Number(item.view_count||0)}));
    const listingTools=el('div',{className:'usta-listing-tools'});
    if(item.public_id) {
      listingTools.append(el('button',{type:'button',className:'usta-listing-id',textContent:'ID · '+item.public_id,title:'Нажмите, чтобы скопировать ID',onclick:()=>copyText(String(item.public_id),'ID объявления скопирован.')}));
    }
    listingTools.append(el('button',{type:'button',className:'usta-secondary-button usta-listing-share-button',textContent:'Поделиться',onclick:()=>shareListing(item)}));
    if(!window.USTA_AUTH?.session || window.USTA_AUTH.session.user.id!==item.user_id) {
      listingTools.append(el('button',{type:'button',className:'usta-report-button',textContent:'Пожаловаться',onclick:()=>reportListing(item)}));
    }
    info.append(
      listingTools,
      el('h1', { textContent: item.title }),
      el('div', { className: 'usta-price', textContent: item.price ? `${item.price} TJS` : 'Договорная цена' }),
      ...((!window.USTA_AUTH?.session || window.USTA_AUTH.session.user.id!==item.user_id)?[el('button',{type:'button',className:'usta-contact-button usta-detail-message-standalone',textContent:'Написать',onclick:()=>window.USTA_AUTH?.session?startConversation(item):(window.USTA_AUTH&&window.USTA_AUTH.showAuthModal())})]:[]),
      el('p', { textContent: item.desc || 'Описание не указано.' }),
      el('p', { className: 'usta-muted', textContent: [item.village, item.name].filter(Boolean).join(' · ') || 'Контактные данные не указаны' })
    );
    const likeRow=el('div',{className:'usta-detail-like-row'});
    const likeButton=el('button',{type:'button',className:'usta-detail-like'+(favoriteIds.has(item.id)?' is-liked':''),'aria-label':'Поставить лайк',innerHTML:'♡',onclick:()=>toggleFavorite(item,likeButton,likeCount)});
    const likeCount=el('strong',{textContent:'…','aria-label':'Количество лайков'});
    if(window.USTA_AUTH?.client) {
      const countResult=await window.USTA_AUTH.client.rpc('get_listing_like_count',{p_listing_id:item.id});
      const count=Number(countResult.error?0:(countResult.data||0));likeCount.dataset.count=String(count);likeCount.textContent=compactCount(count);
    } else {likeCount.dataset.count='0';likeCount.textContent='0';}
    likeRow.append(likeButton,likeCount,...(detailGalleryDots?[detailGalleryDots]:[]));
    info.append(likeRow,metadata);
    if (item.status === 'pending_payment' && window.USTA_AUTH && window.USTA_AUTH.profile && item.user_id === window.USTA_AUTH.profile.id) {
      info.append(el('p',{className:'usta-muted',textContent:'Для публикации на 7 дней требуется оплата 10 сомони. Подписка USTA на 3 месяца также откроет публикацию.'}));
      info.append(el('button',{type:'button',className:'usta-primary-button',textContent:'Оплатить 10 сомони и опубликовать',onclick:()=>openPayment('listing',item)}));
    }
    const signedInUserId = window.USTA_AUTH && window.USTA_AUTH.session && window.USTA_AUTH.session.user.id;
    const contactActions = el('div', { className: 'usta-detail-actions usta-contact-actions' });
    if (item.phone) {
      const digits = item.phone.replace(/\D/g,'');
      const call = el('a', { href: `tel:+${digits}`, className:'usta-contact-button usta-call-button' },
        el('span',{className:'usta-contact-icon'},contactIcon('call')),
        el('span',{textContent:'Позвонить'}));
      const whatsapp = el('a', { href: `https://wa.me/${digits}`, target: '_blank', rel: 'noopener', className:'usta-contact-button usta-whatsapp-button' },
        el('span',{className:'usta-contact-icon usta-whatsapp-icon'},contactIcon('whatsapp')),
        el('span',{textContent:'Написать в WhatsApp'}));
      contactActions.append(call,whatsapp);
    }
    const isOwnListing=!!(signedInUserId&&item.user_id===signedInUserId);
    const ustaMessage=el('button',{type:'button',className:'usta-contact-button usta-detail-usta-message'+(isOwnListing?' is-own-listing':''),disabled:isOwnListing,textContent:isOwnListing?'Это ваше объявление':'Написать в Usta',onclick:()=>{if(isOwnListing){toast('Это ваше объявление.');return;}if(!window.USTA_AUTH?.session){window.USTA_AUTH?.showAuthModal();return;}startConversation(item);}});
    ustaMessage.prepend(el('span',{className:'usta-contact-icon'},contactIcon('message')));
    contactActions.append(ustaMessage);
    info.append(contactActions);
    if (signedInUserId && item.user_id === signedInUserId) {
      if (item.status !== 'pending_payment') {
        info.append(el('div',{className:'usta-detail-actions usta-owner-renew-actions'},
          el('button',{type:'button',className:'usta-primary-button',textContent:'Продлить / открыть публикацию',onclick:()=>openPayment('listing',item)})));
      }
      const ownerActions = el('div', { className: 'usta-detail-actions usta-owner-management-actions' });
      const ownerAction=(symbol,label,handler,extra='')=>el('button',{type:'button',className:'usta-owner-action '+extra,onclick:handler},el('span',{className:'usta-owner-action-icon','aria-hidden':'true',textContent:symbol}),el('span',{textContent:label}));
      ownerActions.append(
        ownerAction('✎','Цена',()=>editListingPrice(item),'is-edit'),
        ownerAction(item.is_paused?'▶':'Ⅱ',item.is_paused?'Продолжить':'Пауза',async event=>{
          const button=event.currentTarget;button.disabled=true;
          try{if(item.is_paused)await window.USTA_AUTH.resumeListing(item.id);else await window.USTA_AUTH.pauseListing(item.id);await loadListings();const refreshed=listings.find(row=>row.id===item.id)||item;await openListing(refreshed);}
          catch(error){toast(error.message||'Не удалось изменить статус объявления.');button.disabled=false;}
        },'is-pause'),
        ownerAction('×','Удалить',async()=>{
          if(!confirm('Удалить объявление?')) return;
          try { await window.USTA_AUTH.deleteListing(item.id); await loadListings(); route='mine'; render(); }
          catch(error) { toast(error.message || 'Не удалось удалить объявление.'); }
        },'is-delete')
      );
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
      info.append(el('div',{className:'usta-detail-actions'},blockButton));
    } else if (!signedInUserId) {

    }
    const commentsPanel=el('section',{className:'usta-listing-comments'});
    const commentsTitle=el('h2',{textContent:'Комментарии'});
    const commentsList=el('div',{className:'usta-listing-comment-list'});
    const commentInput=el('input',{type:'text',maxLength:2000,placeholder:'Напишите комментарий…',className:'usta-listing-comment-input'});
    const commentSend=el('button',{type:'button',className:'usta-primary-button',textContent:'Отправить'});
    const loadListingComments=async()=>{
      const auth=window.USTA_AUTH;if(!auth||!auth.client)return;
      const result=await auth.client.from('listing_comments').select('id,user_id,body,created_at').eq('listing_id',item.id).order('created_at',{ascending:true}).limit(100);
      commentsList.replaceChildren();
      if(result.error){commentsList.append(el('p',{className:'usta-muted',textContent:'Комментарии пока недоступны.'}));return;}
      const rows=result.data||[],ids=[...new Set(rows.map(row=>row.user_id))];
      const people=ids.length?await auth.client.from('public_profiles').select('id,username,full_name').in('id',ids):{data:[]};
      const names=new Map((people.data||[]).map(p=>[p.id,p.username?'@'+p.username:(p.full_name||'Пользователь')]));
      rows.forEach(row=>commentsList.append(el('article',{className:'usta-listing-comment'},el('strong',{textContent:names.get(row.user_id)||'Пользователь'}),el('p',{textContent:row.body}),el('time',{textContent:storyAge(row.created_at)}))));
      if(!rows.length)commentsList.append(el('p',{className:'usta-muted',textContent:'Пока нет комментариев.'}));
    };
    commentSend.onclick=async()=>{
      const auth=window.USTA_AUTH;if(!auth||!auth.session){auth&&auth.showAuthModal();return;}
      const body=commentInput.value.trim();if(!body)return;
      commentSend.disabled=true;
      const result=await auth.client.from('listing_comments').insert({listing_id:item.id,user_id:auth.session.user.id,body});
      commentSend.disabled=false;
      if(result.error){toast(result.error.message||'Не удалось отправить комментарий.');return;}
      commentInput.value='';await loadListingComments();
    };
    commentsPanel.append(commentsTitle,commentsList,el('div',{className:'usta-listing-comment-form'},commentInput,commentSend));
    if(window.USTA_AUTH?.client)await loadListingComments();
    info.append(commentsPanel);
    detail.append(photo, info);
    app().replaceChildren(detail);
  }

  async function editListingPrice(item){
    const auth=window.USTA_AUTH;if(!auth||!auth.session||auth.session.user.id!==item.user_id)return;
    const overlay=el('div',{className:'usta-modal-backdrop'}),card=el('form',{className:'usta-auth-card g usta-price-edit-modal'});
    const price=el('input',{type:'number',min:'0',step:'0.01',inputMode:'decimal',value:item.price||'',placeholder:'Цена в сомони',required:true});
    const error=el('p',{className:'usta-error','aria-live':'polite'});
    const save=el('button',{type:'submit',className:'usta-primary-button',textContent:'Сохранить цену'});
    card.append(el('h2',{textContent:'Изменить цену'}),price,error,save,el('button',{type:'button',className:'usta-link',textContent:'Отмена',onclick:()=>overlay.remove()}));
    card.onsubmit=async event=>{event.preventDefault();const value=Number(price.value);if(!Number.isFinite(value)||value<0){error.textContent='Введите корректную цену.';return;}save.disabled=true;const result=await auth.client.from('listings').update({price:value,updated_at:new Date().toISOString()}).eq('id',item.id).eq('user_id',auth.session.user.id);save.disabled=false;if(result.error){error.textContent=result.error.message||'Не удалось изменить цену.';return;}overlay.remove();await loadListings();const refreshed=listings.find(row=>row.id===item.id)||{...item,price:String(value)};toast('Цена обновлена.');await openListing(refreshed);};
    overlay.append(card);overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});document.body.append(overlay);price.focus();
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
          ? 'Оплата продвижения'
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
    app().replaceChildren(renderLoadingSkeleton('feed',4));
    const supabase = window.USTA_AUTH && window.USTA_AUTH.client;
    if (!supabase) {
      app().replaceChildren(emptyState('Топ недоступен', 'Настройте подключение базы данных.'));
      return;
    }
    if (!auctionChannel) {
      auctionChannel = supabase.channel('usta-public-top-live')
        .on('postgres_changes',{event:'*',schema:'public',table:'auction_public_bids'},async()=>{
          await refreshTopRanks();
          if (route === 'top') renderTop();
          else if (route === 'home') renderHome();
    else if (route === 'search') renderSearch();
        }).subscribe();
    }
    const { data: activeEvents, error: eventError } = await supabase
      .from('auction_events').select('id,title,starts_at,ends_at,status,settled_at')
      .eq('status','active').order('ends_at',{ascending:true}).limit(1);
    if (eventError) {
      app().replaceChildren(emptyState('Не удалось загрузить топ', 'Проверьте подключение и попробуйте ещё раз.'));
      return;
    }
    let event=activeEvents&&activeEvents[0];
    if (!event) {
      const { data: settledEvents, error: settledError } = await supabase.from('auction_events')
        .select('id,title,starts_at,ends_at,status,settled_at')
        .eq('status','settled').order('settled_at',{ascending:false}).limit(1);
      if (settledError) {
        app().replaceChildren(emptyState('Не удалось загрузить рейтинг','Обновите страницу и попробуйте ещё раз.'));
        return;
      }
      event=settledEvents&&settledEvents[0];
    }
    if (!event) {
      topRanks = new Map();
      app().replaceChildren(
        el('div',{className:'usta-section-head'},el('h1',{textContent:'Выйти в топ'}),el('p',{textContent:'Продвижение объявлений по сумме оплаченной ставки.'})),
        emptyState('Сейчас нет активного продвижения','Новый период продвижения появится здесь после запуска администратором.')
      );
      return;
    }
    const acceptingBids=event.status==='active'&&Date.now()>=new Date(event.starts_at).getTime()&&(event.ends_at==='infinity'||Date.now()<=new Date(event.ends_at).getTime());
    const { data: bids, error: bidsError } = await supabase.from('auction_public_bids')
      .select('event_id,listing_id,amount_minor,status,created_at,listing:listings(id,title,description,price,village,section,cat,photo_url,photo_urls)')
      .eq('event_id',event.id).in('status',['paid','won'])
      .order('amount_minor',{ascending:false}).order('created_at',{ascending:true});
    if (bidsError) {
      app().replaceChildren(emptyState('Не удалось загрузить рейтинг','Обновите страницу. Если ошибка повторится, сообщите администратору USTA.'));
      return;
    }
    const rows=(bids||[]).filter(bid=>bid.listing).map((bid,index)=>({...bid,rank:index+1}));
    topRanks=new Map(rows.map(row=>[row.listing_id,row.rank]));
    const board=el('section',{className:'usta-auction-board'});
    if(rows.length){
      rows.forEach(row=>{
        const listing=row.listing||{};
        const photos=Array.isArray(listing.photo_urls)&&listing.photo_urls.length?listing.photo_urls:(listing.photo_url?[listing.photo_url]:[]);
        const image=el('div',{className:'usta-auction-image'});
        if(photos[0]) image.append(el('img',{src:photos[0],alt:listing.title||'Фото объявления',loading:'lazy'}));
        else image.append(el('span',{textContent:'Фото не добавлено'}));
        const info=el('div',{className:'usta-auction-info'},
          el('div',{className:'usta-auction-position',textContent:row.rank===1?'★ ТОП-1':'ТОП · №'+row.rank}),
          el('h3',{textContent:listing.title||'Объявление'}),
          el('p',{className:'usta-auction-description',textContent:listing.description||'Описание не указано.'}),
          el('div',{className:'usta-auction-meta'},
            el('span',{textContent:listing.price!==null&&listing.price!==undefined?'Цена: '+listing.price+' TJS':'Цена договорная'}),
            el('span',{textContent:listing.village||categoryLabel(listing.cat)})),
          el('div',{className:'usta-auction-bid-line'},
            el('strong',{textContent:(Number(row.amount_minor)/100).toLocaleString('ru-RU')+' сомони'}),
            el('span',{textContent:'Ставка'}))
        );
        board.append(el('article',{className:'usta-auction-row'},image,info));
      });
    } else board.append(emptyState('Пока никто не вышел в топ','Выберите своё объявление, укажите сумму и оплатите продвижение.'));

    const bidPanel=el('section',{className:'usta-panel usta-auction-bid-panel'},
      el('h3',{textContent:'Продвинуть объявление'}),
      el('p',{className:'usta-muted',textContent:'Чем выше оплаченная сумма, тем выше место. Позиция рассчитывается автоматически; количество мест не ограничено.'}));
    if(!acceptingBids){
      bidPanel.append(el('p',{className:'usta-muted',textContent:'Приём ставок завершён. Текущий рейтинг сохранён.'}));
    } else if(!window.USTA_AUTH.session){
      bidPanel.append(el('button',{type:'button',className:'usta-primary-button',textContent:'Войти и продвинуть объявление',onclick:()=>window.USTA_AUTH&&window.USTA_AUTH.showAuthModal()}));
    } else {
      const ownListings=listings.filter(item=>item.user_id===window.USTA_AUTH.session.user.id&&item.status==='active'&&!item.is_paused&&(!item.expires_at||new Date(item.expires_at).getTime()>Date.now()));
      if(!ownListings.length){
        bidPanel.append(el('p',{className:'usta-muted',textContent:'Сначала опубликуйте объявление и дождитесь его активации.'}));
      } else {
        const listingSelect=el('select');
        ownListings.forEach(item=>{
          const rank=topRanks.get(item.id);
          listingSelect.append(el('option',{value:item.id,textContent:item.title+(rank?' · сейчас №'+rank:'')}));
        });
        const amount=el('input',{type:'number',min:'1',step:'1',inputMode:'decimal',placeholder:'Сумма в сомони, от 1'});
        const currentBid=el('p',{className:'usta-muted',textContent:''});
        const updateCurrent=()=>{
          const current=rows.find(row=>row.listing_id===listingSelect.value);
          currentBid.textContent=current?'Сейчас в топе: №'+current.rank+' · ставка '+(Number(current.amount_minor)/100).toLocaleString('ru-RU')+' сомони':'Это объявление ещё не участвует в топе.';
        };
        listingSelect.addEventListener('change',updateCurrent);
        updateCurrent();
        const submit=el('button',{type:'button',className:'usta-primary-button',textContent:'Поднять в топ'});
        submit.onclick=()=>{
          const minor=Math.round(Number(amount.value)*100);
          const listing=ownListings.find(item=>item.id===listingSelect.value);
          if(!listing||!Number.isFinite(minor)||minor<100){toast('Укажите сумму от 1 сомони.');return;}
          openPayment('auction',listing,{eventId:event.id,position:1,amountMinor:minor});
        };
        bidPanel.append(
          el('div',{className:'usta-auction-bid-fields'},
            el('div',{className:'usta-field'},el('label',{textContent:'Моё объявление'}),listingSelect),
            el('div',{className:'usta-field'},el('label',{textContent:'Сумма ставки, сомони'}),amount)),
          currentBid,submit
        );
      }
    }
    app().replaceChildren(
      el('div',{className:'usta-section-head'},el('h1',{textContent:'Выйти в топ'}),
        el('p',{textContent:(acceptingBids?'Рейтинг обновляется автоматически после подтверждения оплаты. ':'Завершённый рейтинг. ')+ 'Объявлений в рейтинге: '+rows.length})),
      board,bidPanel
    );
  }

  async function renderMine() {
    const auth=window.USTA_AUTH;
    if(!auth||!auth.session){
      app().replaceChildren(el('section',{className:'usta-panel usta-feature-page'},
        el('h1',{textContent:'Мои объявления'}),
        el('p',{className:'usta-muted',textContent:'Войдите, чтобы управлять своими публикациями.'}),
        el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>auth&&auth.showAuthModal()})));
      return;
    }
    const mine=listings.filter(x=>auth.profile&&x.user_id===auth.profile.id);
    const wrap=el('section',{className:'usta-mine-list'});
    const inquiryCounts={};
    if(auth.client&&mine.length){
      const ids=mine.map(item=>item.id);
      const {data}=await auth.client.from('conversations').select('listing_id').in('listing_id',ids);
      (data||[]).forEach(row=>{inquiryCounts[row.listing_id]=(inquiryCounts[row.listing_id]||0)+1;});
    }
    mine.forEach(item=>{
      const card=el('article',{className:'usta-panel usta-mine-listing'});
      const details=el('div',{className:'usta-mine-details'});
      const permanent=item.opening_type==='admin'||(item.opening_type==='subscription'&&!item.expires_at);
      const remaining=item.is_paused&&item.opening_type!=='subscription'?Number(item.paused_remaining_seconds||0):Math.max(0,Math.floor((new Date(item.expires_at||0).getTime()-Date.now())/1000));
      const days=Math.ceil(remaining/86400);
      const weeks=Math.floor(days/7),extraDays=days%7;
      const durationLabel=days<=0?'Срок закончился':(weeks?weeks+' нед. '+(extraDays?extraDays+' дн.':''):(days+' '+(days===1?'день':days<5?'дня':'дней')));
      const currentStatus=listingStatus(item);
      const statusLabel=currentStatus==='Активно'?(permanent?'Активно · без срока действия':'Активно · осталось '+durationLabel):currentStatus+(item.is_paused&&!permanent?' · '+durationLabel:'');
      details.append(el('p',{className:'usta-muted usta-listing-duration',textContent:statusLabel}));
      details.append(el('div',{className:'usta-seller-stats'},
        el('span',{textContent:'Просмотры · '+Number(item.view_count||0)}),
        el('span',{textContent:'Обращения · '+(inquiryCounts[item.id]||0)})));
      details.append(el('div',{className:'usta-listing-dates'},
        el('span',{textContent:'Создано · '+formatListingDate(item.created_at)}),
        el('span',{textContent:'Обновлено · '+formatListingDate(item.updated_at)})));
      if(!permanent&&item.status==='active'){
        const totalSeconds=Math.max(1,Math.floor((new Date(item.expires_at||Date.now()).getTime()-new Date(item.created_at||Date.now()).getTime())/1000));
        const progress=Math.max(0,Math.min(100,remaining/totalSeconds*100));
        details.append(el('div',{className:'usta-listing-time-track','aria-label':'Осталось '+durationLabel},el('span',{style:'width:'+progress+'%'})));
      }
      if(item.status==='pending_payment') details.append(el('button',{type:'button',className:'usta-primary-button usta-listing-pay-button',textContent:'Оплатить · 10 сомони',onclick:()=>openPayment('listing',item)}));
      const canResume=!!item.is_paused;
      const canPause=item.status==='active'&&!item.is_paused&&(!item.expires_at||new Date(item.expires_at).getTime()>Date.now());
      const toggle=el('button',{
        type:'button',className:'usta-listing-status-toggle '+(canResume?'is-resume':'is-pause'),
        textContent:canResume?'▶ Возобновить':'Ⅱ Пауза',
        title:canResume?'Продолжить публикацию':'Приостановить публикацию',
        'aria-label':canResume?'Продолжить публикацию':'Приостановить публикацию',
        disabled:canResume?(item.opening_type==='subscription'&&item.expires_at&&new Date(item.expires_at).getTime()<=Date.now()):!canPause,
        onclick:async()=>{
          toggle.disabled=true;
          try{
            if(item.is_paused) await auth.resumeListing(item.id); else await auth.pauseListing(item.id);
            const wasPaused=item.is_paused;await loadListings();await render();
            toast(wasPaused?'Публикация возобновлена':'Публикация приостановлена');
          }catch(e){toast(e.message||'Не удалось изменить статус');toggle.disabled=false;}
        }
      });
      details.append(toggle);
      card.append(listingCard(item),details);
      wrap.append(card);
    });
    app().replaceChildren(...(mine.length?[el('div',{className:'usta-section-head'},el('h1',{textContent:'Мои объявления'})),wrap]:[
      el('div',{className:'usta-section-head'},el('h1',{textContent:'Мои объявления'})),
      emptyState('Пока нет объявлений','Нажмите «Добавить», чтобы создать первую публикацию.')
    ]));
  }

  function profileModal(title) {
    const overlay=el('div',{className:'usta-modal-backdrop usta-profile-modal-backdrop'});
    const card=el('section',{className:'usta-profile-modal'});
    card.append(el('button',{type:'button',className:'usta-offer-close',textContent:'×','aria-label':'Закрыть',onclick:()=>overlay.remove()}),el('h2',{textContent:title}));
    overlay.append(card);overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove();});document.body.append(overlay);
    return {overlay,card};
  }

  function showProfileMediaMenu() {
    const auth=window.USTA_AUTH;if(!auth||!auth.session)return;
    const {card,overlay}=profileModal('Профиль');
    card.append(el('button',{type:'button',className:'usta-profile-menu-action',textContent:'Добавить фото профиля',onclick:()=>{overlay.remove();uploadProfileAvatar();}}),el('button',{type:'button',className:'usta-profile-menu-action',textContent:'Добавить историю',onclick:()=>{overlay.remove();addUserStory();}}));
  }

  function uploadProfileAvatar() {
    const auth=window.USTA_AUTH;if(!auth||!auth.session){auth&&auth.showAuthModal();return;}
    const picker=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',hidden:true});
    picker.onchange=async()=>{
      const file=picker.files&&picker.files[0];picker.remove();if(!file)return;
      if(file.size>5*1024*1024){toast('Фото профиля должно быть не больше 5 МБ.');return;}
      const userId=auth.session.user.id,ext=(file.type.split('/')[1]||'jpg').replace('jpeg','jpg'),path=userId+'/'+crypto.randomUUID()+'.'+ext;
      const uploaded=await auth.client.storage.from('usta-avatars').upload(path,file,{contentType:file.type,upsert:false});
      if(uploaded.error){toast(uploaded.error.message||'Не удалось загрузить фото профиля.');return;}
      const url=auth.client.storage.from('usta-avatars').getPublicUrl(path).data.publicUrl;
      const saved=await auth.client.from('profiles').update({avatar_url:url}).eq('id',userId);
      if(saved.error){toast(saved.error.message||'Не удалось сохранить фото профиля.');return;}
      await auth.refreshProfile();toast('Фото профиля обновлено.');await renderProfile();
    };document.body.append(picker);picker.click();
  }

  async function addUserStory() {
    const auth=window.USTA_AUTH;if(!auth||!auth.session){auth&&auth.showAuthModal();return;}
    const profile=auth.profile||{},expires=profile.subscription_expires_at;
    const active=profile.role==='admin'||!!(expires&&(expires==='infinity'||new Date(expires).getTime()>Date.now()));
    if(!active){openPayment('subscription');return;}
    const overlay=el('div',{className:'usta-camera-overlay'});
    const video=el('video',{autoplay:true,playsInline:true,muted:true});
    const preview=el('div',{className:'usta-camera-preview'},video);
    const caption=el('input',{type:'text',maxLength:180,placeholder:'Добавьте подпись…',className:'usta-camera-caption'});
    const controls=el('div',{className:'usta-camera-controls'});
    const gallery=el('button',{type:'button',className:'usta-camera-side-action',textContent:'▧\nГалерея'});
    const capture=el('button',{type:'button',className:'usta-camera-shutter','aria-label':'Снять фото'});
    const flip=el('button',{type:'button',className:'usta-camera-side-action',textContent:'↻\nКамера'});
    const close=el('button',{type:'button',className:'usta-camera-close',textContent:'×','aria-label':'Закрыть'});
    const status=el('p',{className:'usta-camera-status',textContent:'Подготовка камеры…'});
    const picker=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/x-m4v',hidden:true});
    const musicPicker=el('input',{type:'file',accept:'audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/x-m4a',hidden:true});
    const musicChoose=el('button',{type:'button',className:'usta-story-music-choose',textContent:'♫ Добавить музыку'});
    const musicToggle=el('button',{type:'button',className:'usta-story-music-toggle',textContent:'Музыка выключена',disabled:true});
    const musicPreview=el('audio',{className:'usta-story-music-preview',controls:true,hidden:true});
    const musicControls=el('div',{className:'usta-story-music-controls'},musicChoose,musicToggle,musicPreview);
    let stream=null,facing='environment',selectedFile=null,selectedMusicFile=null,musicEnabled=false,mediaPreviewUrl='',musicPreviewUrl='';
    const stop=()=>{if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;};
    const cleanup=()=>{stop();if(mediaPreviewUrl)URL.revokeObjectURL(mediaPreviewUrl);if(musicPreviewUrl)URL.revokeObjectURL(musicPreviewUrl);overlay.remove();picker.remove();musicPicker.remove();};
    const publish=async file=>{
      const allowed=/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime|x-m4v))$/.test(file.type);
      if(!allowed){status.textContent='Выберите фото или видео поддерживаемого формата.';return;}
      if(file.size>(file.type.startsWith('video/')?50:8)*1024*1024){status.textContent=file.type.startsWith('video/')?'Видео до 50 МБ.':'Фото до 8 МБ.';return;}
      if(musicEnabled&&selectedMusicFile&&selectedMusicFile.size>15*1024*1024){status.textContent='Музыкальный файл должен быть не больше 15 МБ.';return;}
      stop();status.textContent='Публикуем историю…';capture.disabled=true;gallery.disabled=true;flip.disabled=true;musicChoose.disabled=true;musicToggle.disabled=true;
      const userId=auth.session.user.id,ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-m4v':'m4v'}[file.type]||'jpg'),path=userId+'/'+crypto.randomUUID()+'.'+ext;
      let musicPath='';
      try{
        const uploaded=await auth.client.storage.from('usta-stories').upload(path,file,{contentType:file.type,upsert:false});
        if(uploaded.error)throw uploaded.error;
        const url=auth.client.storage.from('usta-stories').getPublicUrl(path).data.publicUrl;
        let musicUrl=null;
        if(musicEnabled&&selectedMusicFile){
          const musicExt=({'audio/mpeg':'mp3','audio/mp4':'m4a','audio/aac':'aac','audio/wav':'wav','audio/ogg':'ogg','audio/x-m4a':'m4a'}[selectedMusicFile.type]||'mp3');
          musicPath=userId+'/'+crypto.randomUUID()+'.'+musicExt;
          const musicUpload=await auth.client.storage.from('usta-stories').upload(musicPath,selectedMusicFile,{contentType:selectedMusicFile.type,upsert:false});
          if(musicUpload.error)throw musicUpload.error;
          musicUrl=auth.client.storage.from('usta-stories').getPublicUrl(musicPath).data.publicUrl;
        }
        const saved=await auth.client.from('user_stories').insert({user_id:userId,media_url:url,caption:caption.value.trim(),music_url:musicUrl});
        if(saved.error)throw saved.error;
        cleanup();toast('История опубликована на 24 часа.');if(route==='profile')await renderProfile();else await render();
      }catch(error){
        await auth.client.storage.from('usta-stories').remove([path,...(musicPath?[musicPath]:[])]);
        status.textContent=error.message||'Не удалось опубликовать историю.';
        capture.disabled=false;gallery.disabled=false;flip.disabled=false;musicChoose.disabled=false;musicToggle.disabled=!selectedMusicFile;
      }
    };
    const start=async()=>{
      stop();
      if(!navigator.mediaDevices?.getUserMedia){status.textContent='Камера недоступна. Выберите файл из галереи.';return;}
      try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1080},height:{ideal:1920}}});video.srcObject=stream;status.textContent='';}
      catch(error){
        const blocked=error&&['NotAllowedError','PermissionDeniedError','SecurityError'].includes(error.name);
        status.textContent=blocked
          ?'Браузер не открыл запрос камеры. Закройте другие всплывающие окна, затем в настройках сайта разрешите доступ к камере и нажмите «Повторить». Можно также выбрать фото или видео из галереи.'
          :'Камера временно недоступна. Проверьте разрешение и выберите файл из галереи.';
      }
    };
    gallery.onclick=()=>picker.click();
    picker.onchange=()=>{const file=picker.files&&picker.files[0];if(!file)return;selectedFile=file;if(mediaPreviewUrl)URL.revokeObjectURL(mediaPreviewUrl);mediaPreviewUrl=URL.createObjectURL(file);preview.replaceChildren(isVideoMedia(file.name)?el('video',{src:mediaPreviewUrl,controls:true,playsInline:true}):el('img',{src:mediaPreviewUrl,alt:'Предпросмотр'}));capture.textContent='Опубликовать';capture.onclick=()=>publish(selectedFile);status.textContent='Предпросмотр из галереи';};
    musicChoose.onclick=()=>musicPicker.click();
    musicPicker.onchange=()=>{
      const file=musicPicker.files&&musicPicker.files[0];if(!file)return;
      if(!/^audio\/(mpeg|mp4|aac|wav|ogg|x-m4a)$/.test(file.type)){status.textContent='Выберите MP3, M4A, AAC, WAV или OGG.';return;}
      if(file.size>15*1024*1024){status.textContent='Музыкальный файл должен быть не больше 15 МБ.';return;}
      selectedMusicFile=file;musicEnabled=true;
      if(musicPreviewUrl)URL.revokeObjectURL(musicPreviewUrl);
      musicPreviewUrl=URL.createObjectURL(file);musicPreview.src=musicPreviewUrl;musicPreview.hidden=false;musicPreview.load();
      musicToggle.disabled=false;musicToggle.textContent='Музыка включена';musicToggle.classList.add('is-on');
      status.textContent='Музыка добавлена: '+file.name;
    };
    musicToggle.onclick=()=>{if(!selectedMusicFile)return;musicEnabled=!musicEnabled;musicToggle.textContent=musicEnabled?'Музыка включена':'Музыка выключена';musicToggle.classList.toggle('is-on',musicEnabled);if(musicEnabled)musicPreview.play().catch(()=>{});else musicPreview.pause();};
    capture.onclick=()=>{
      if(selectedFile){publish(selectedFile);return;}
      if(!stream||!video.videoWidth){status.textContent='Камера ещё не готова.';return;}
      const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.getContext('2d').drawImage(video,0,0);
      canvas.toBlob(file=>{if(file){selectedFile=new File([file],'usta-story.jpg',{type:'image/jpeg'});if(mediaPreviewUrl)URL.revokeObjectURL(mediaPreviewUrl);mediaPreviewUrl=URL.createObjectURL(selectedFile);preview.replaceChildren(el('img',{src:mediaPreviewUrl,alt:'Снимок'}));capture.textContent='Опубликовать';capture.onclick=()=>publish(selectedFile);status.textContent='Фото готово к публикации.';}},'image/jpeg',.9);
    };
    flip.onclick=async()=>{facing=facing==='environment'?'user':'environment';await start();};
    close.onclick=cleanup;
    controls.append(gallery,capture,flip);
    overlay.append(close,preview,status,caption,musicControls,controls);
    document.body.append(overlay,picker,musicPicker);
    await start();
  }
  function showProfileEdit(profile) {
    const auth=window.USTA_AUTH;if(!auth||!auth.session)return;
    const {card,overlay}=profileModal('Редактировать профиль');
    const name=el('input',{type:'text',maxLength:60,value:profile.full_name||'',placeholder:'Имя'});
    const username=el('input',{type:'text',maxLength:24,value:profile.username||'',placeholder:'username'});
    const hint=el('small',{className:'usta-muted',textContent:'@username: 3–24 символа, латинские буквы, цифры, точка или подчёркивание.'});
    const error=el('p',{className:'usta-error','aria-live':'polite'});
    const save=el('button',{type:'button',className:'usta-primary-button',textContent:'Сохранить'});
    save.onclick=async()=>{
      const cleanName=name.value.trim(),handle=username.value.trim().replace(/^@/,'').toLowerCase();
      if(cleanName.length<2){error.textContent='Имя должно содержать минимум 2 символа.';return;}
      if(!/^[a-z0-9_.]{3,24}$/.test(handle)){error.textContent='Username: 3–24 символа, только a–z, 0–9, точка и подчёркивание.';return;}
      save.disabled=true;error.textContent='';
      const result=await auth.client.from('profiles').update({full_name:cleanName,username:handle}).eq('id',auth.session.user.id);save.disabled=false;
      if(result.error){error.textContent=result.error.code==='23505'?'Этот username уже занят. Выберите другой.':(result.error.message||'Не удалось сохранить профиль.');return;}
      await auth.refreshProfile();overlay.remove();toast('Профиль обновлён.');await renderProfile();
    };
    card.append(el('label',{textContent:'Имя'}),name,el('label',{textContent:'Username'}),username,hint,error,save);
  }
  async function renderProfile(profileId = null) {
    const auth=window.USTA_AUTH;
    const signedIn=!!(auth&&auth.session);
    let profile=auth&&auth.profile?auth.profile:{};
    const panel=el('section',{className:'usta-profile-page'});
    if(!signedIn){
      panel.append(el('h1',{textContent:'Профиль'}),
        el('p',{className:'usta-muted',textContent:'Войдите, чтобы публиковать объявления и подписываться на авторов.'}),
        el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>auth&&auth.showAuthModal()}));
      app().replaceChildren(panel);return;
    }
    const userId=auth.session.user.id;
    const targetId=profileId||userId;
    const ownProfile=targetId===userId;
    if(!ownProfile){const publicResult=await auth.client.from('public_profiles').select('id,username,full_name,avatar_url,created_at').eq('id',targetId).maybeSingle();if(publicResult.error||!publicResult.data){app().replaceChildren(emptyState('Профиль не найден','Пользователь недоступен.'));return;}profile=publicResult.data;}
    const name=profile.full_name||profile.name||(profile.email?profile.email.split('@')[0]:'Пользователь USTA');
    const username=profile.username||('user_'+userId.slice(0,8));
    const mine=listings.filter(item=>item.user_id===targetId&&(ownProfile||item.status==='active'));
    const [followers,following,storiesResult]=await Promise.all([
      auth.client.from('user_follows').select('follower_id',{count:'exact',head:true}).eq('followed_id',targetId),
      auth.client.from('user_follows').select('followed_id',{count:'exact',head:true}).eq('follower_id',targetId),
      auth.client.from('user_stories').select('id,user_id,media_url,caption,music_url,created_at,expires_at').eq('user_id',targetId).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(40)
    ]);
    const followingState=!ownProfile?await auth.client.from('user_follows').select('follower_id').eq('follower_id',userId).eq('followed_id',targetId).maybeSingle():{data:null};
    let isFollowing=!!followingState.data;
    const avatar=el('button',{type:'button',className:'usta-profile-avatar','aria-label':'Фото профиля',onclick:()=>{if(ownProfile)showProfileMediaMenu();}});
    if(profile.avatar_url)avatar.append(el('img',{src:profile.avatar_url,alt:'Фото профиля',loading:'lazy'}));
    else avatar.append(el('span',{textContent:String(name).trim().charAt(0).toUpperCase()||'U'}));
    const stats=el('div',{className:'usta-profile-stats'},
      el('div',{},el('strong',{textContent:String(mine.length)}),el('span',{textContent:'публикации'})),
      el('div',{className:'usta-profile-stat-followers'},el('strong',{textContent:String(followers.count||0)}),el('span',{textContent:'подписчики'})),
      el('div',{},el('strong',{textContent:String(following.count||0)}),el('span',{textContent:'подписки'}))
    );
    const identity=el('div',{className:'usta-profile-identity'},
      el('strong',{textContent:name}),el('span',{className:'usta-profile-handle',textContent:'@'+username}),
      el('p',{className:'usta-profile-bio',textContent:profile.bio||''}));
    const topMain=el('div',{className:'usta-profile-top-main'},stats,el('div',{className:'usta-profile-name'},identity));
    if(!ownProfile){const actions=el('div',{className:'usta-profile-actions'});const follow=el('button',{type:'button',className:'usta-primary-button usta-follow-button',textContent:isFollowing?'Вы подписаны':'Подписаться',onclick:async()=>{follow.disabled=true;const result=isFollowing?await auth.client.from('user_follows').delete().eq('follower_id',userId).eq('followed_id',targetId):await auth.client.from('user_follows').insert({follower_id:userId,followed_id:targetId});if(result.error){toast(result.error.message||'Не удалось изменить подписку.');follow.disabled=false;return;}isFollowing=!isFollowing;follow.textContent=isFollowing?'Вы подписаны':'Подписаться';follow.classList.toggle('is-following',isFollowing);follow.disabled=false;const value=stats.querySelector('.usta-profile-stat-followers strong');if(value)value.textContent=String(Math.max(0,Number(value.textContent||0)+(isFollowing?1:-1)));}});const message=el('button',{type:'button',className:'usta-secondary-button usta-profile-message-button',textContent:'Сообщение',onclick:()=>startDirectConversation(targetId)});actions.append(follow,message);topMain.append(actions);}
    if(ownProfile)identity.append(el('button',{type:'button',className:'usta-profile-edit-button',textContent:'Редактировать профиль',onclick:()=>showProfileEdit(profile)}));
    panel.append(el('div',{className:'usta-profile-top'},avatar,topMain));
    const storyBar=el('section',{className:'usta-stories-strip'});
    const stories=storiesResult.data||[];
    if(ownProfile){
      const addStory=el('button',{type:'button',className:'usta-story-item usta-story-add',title:'Добавить историю',onclick:addUserStory});
      const addRing=el('span',{className:'usta-story-ring'},el('span',{className:'usta-story-add-mark',textContent:'+'}));
      addStory.append(addRing,el('small',{textContent:'Ваша история'}));
      storyBar.append(addStory);
    }
    const authorIds=[...new Set(stories.map(item=>item.user_id))];
    const storyProfiles=authorIds.length?await auth.client.from('public_profiles').select('id,username,full_name,avatar_url').in('id',authorIds):{data:[]};
    const storyAuthors=new Map((storyProfiles.data||[]).map(item=>[item.id,item]));
    stories.forEach(story=>{
      const author=storyAuthors.get(story.user_id)||{};
      const viewed=storyWasViewed(story.id);
      const button=el('button',{type:'button',className:'usta-story-item'+(viewed?' is-viewed':''),title:author.username?'@'+author.username:'История',onclick:()=>{
        markStoryViewed(story.id);button.classList.add('is-viewed');image.classList.add('is-viewed');
        const dayKey=value=>{const d=new Date(value);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();};
        const sameDay=stories.filter(item=>item.user_id===story.user_id&&dayKey(item.created_at)===dayKey(story.created_at)).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
        openStoryViewer(story,author,null,sameDay,Math.max(0,sameDay.findIndex(item=>item.id===story.id)));
      }});
      const image=el('span',{className:'usta-story-ring'+(viewed?' is-viewed':'')});
      if(author.avatar_url)image.append(el('img',{src:author.avatar_url,alt:'',loading:'lazy'}));
      else image.textContent=(author.full_name||author.username||'U').slice(0,1).toUpperCase();
      button.append(image,el('small',{textContent:author.username?'@'+author.username:'Пользователь'}),el('time',{className:'usta-story-age',textContent:storyAge(story.created_at)}));storyBar.append(button);
    });
    if(stories.length||ownProfile)panel.append(storyBar);
    const tabs=el('div',{className:'usta-profile-tabs'},el('span',{textContent:'▦ Публикации'}));
    panel.append(tabs);
    const grid=el('div',{className:'usta-profile-post-grid'});
    mine.forEach(item=>{
      const image=(Array.isArray(item.photos)&&item.photos[0])||(Array.isArray(item.photo_urls)&&item.photo_urls[0])||item.photo||item.photo_url||'';
      const post=el('button',{type:'button',className:'usta-profile-post',title:item.title||'Объявление',onclick:()=>openListing(item)});
      const position=normalizeListingMediaPosition(item.photoPositions&&item.photoPositions[0]);
      post.style.setProperty('--usta-media-x',position.x+'%');post.style.setProperty('--usta-media-y',position.y+'%');
      if(image){const media=isVideoMedia(image)?el('video',{src:image,muted:true,playsInline:true,preload:'metadata'}):el('img',{src:image,alt:item.title||'Фото объявления',loading:'lazy'});media.draggable=false;post.append(media);}
      else post.append(el('span',{className:'usta-profile-post-empty',textContent:'USTA'}));
      const postLikes=el('span',{className:'usta-profile-post-meta is-likes',textContent:'♡ …'});

      if(auth.client)auth.client.rpc('get_listing_like_count',{p_listing_id:item.id}).then(result=>{postLikes.textContent='♡ '+(result.error?0:(result.data||0));}).catch(()=>{postLikes.textContent='♡ 0';});
      post.append(el('span',{className:'usta-profile-post-stats'},postLikes));
      if(item.expires_at&&item.opening_type!=='admin'){const daysLeft=Math.max(0,Math.ceil((new Date(item.expires_at).getTime()-Date.now())/86400000));post.append(el('span',{className:'usta-profile-post-expiry',textContent:daysLeft>0?'Осталось '+daysLeft+' дн.':'Истекло'}));}
      grid.append(post);
    });
    if(!mine.length)grid.append(emptyState('Пока нет публикаций','Ваши объявления появятся здесь в виде постов.'));
    panel.append(grid);
    app().replaceChildren(panel);
  }

  async function installUstaApp(){
    if(deferredInstallPrompt){
      const promptEvent=deferredInstallPrompt;deferredInstallPrompt=null;
      try{await promptEvent.prompt();const choice=await promptEvent.userChoice;toast(choice&&choice.outcome==='accepted'?'USTA устанавливается.':'Установка отменена.');}
      catch(_){toast('Не удалось открыть установку. Откройте меню браузера и выберите «Установить приложение».');}
      return;
    }
    if(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches){toast('USTA уже установлено на этом устройстве.');return;}
    toast('Откройте меню браузера ⋮ и выберите «Установить приложение» или «Добавить на главный экран».');
  }
  function setUpdateButtonAvailability(button,available,message){
    if(!button)return;
    button.disabled=!available;button.classList.toggle('has-update',!!available);button.classList.remove('is-updating','is-checking');
    button.title=message||(available?'Доступно новое обновление':'Установлена последняя версия');
    button.setAttribute('aria-label',button.title);
  }
  async function checkUstaAppUpdate(button){
    if(!button)return;
    button.disabled=true;button.classList.remove('has-update');button.classList.add('is-checking');button.title='Проверяем наличие обновления…';
    if(!('serviceWorker' in navigator)){setUpdateButtonAvailability(button,false,'Проверка обновлений недоступна');return;}
    try{
      const registration=await navigator.serviceWorker.getRegistration();
      if(!registration){setUpdateButtonAvailability(button,false,'Обновлений нет');return;}
      const refresh=()=>{if(button.isConnected)setUpdateButtonAvailability(button,!!registration.waiting,registration.waiting?'Доступно новое обновление':'Установлена последняя версия');};
      const watch=worker=>{if(worker)worker.addEventListener('statechange',refresh);};
      registration.addEventListener('updatefound',()=>watch(registration.installing));
      watch(registration.installing);refresh();await registration.update();
      if(registration.installing)watch(registration.installing);refresh();
    }catch(_){setUpdateButtonAvailability(button,false,'Не удалось проверить обновления');}
  }
  async function updateUstaApp(){
    const button=document.querySelector('.usta-drawer-update');
    if(button){button.disabled=true;button.classList.add('is-updating');}
    const finish=()=>{if(button)button.classList.remove('is-updating');};
    const reloadFresh=()=>{const target=new URL(location.href);target.searchParams.set('usta-refresh',String(Date.now()));target.searchParams.set('v','62');location.replace(target.href);};
    try{
      if(!('serviceWorker' in navigator)){finish();setUpdateButtonAvailability(button,false,'Обновления недоступны');toast('Проверка обновлений недоступна.');return;}
      const registration=await navigator.serviceWorker.getRegistration();
      if(!registration){finish();setUpdateButtonAvailability(button,false,'Обновлений нет');toast('Сейчас нет новых обновлений.');return;}
      await registration.update();
      if(registration.installing)await new Promise(resolve=>{const worker=registration.installing,timeout=setTimeout(resolve,20000);worker.addEventListener('statechange',()=>{if(['installed','activated','redundant'].includes(worker.state)){clearTimeout(timeout);resolve();}});});
      if(!registration.waiting){finish();setUpdateButtonAvailability(button,false,'Установлена последняя версия');toast('Новых обновлений нет. У вас последняя версия USTA.');return;}
      let controllerChanged=false,resolveController;
      const controllerPromise=new Promise(resolve=>{resolveController=resolve;});
      const onControllerChange=()=>{controllerChanged=true;resolveController();};
      navigator.serviceWorker.addEventListener('controllerchange',onControllerChange,{once:true});
      registration.waiting.postMessage({type:'SKIP_WAITING'});
      await Promise.race([controllerPromise,new Promise(resolve=>setTimeout(resolve,12000))]);
      navigator.serviceWorker.removeEventListener('controllerchange',onControllerChange);
      if(!controllerChanged){finish();setUpdateButtonAvailability(button,false,'Не удалось применить обновление');toast('Не удалось применить обновление. Попробуйте ещё раз.');return;}
      toast('Новое обновление установлено. Перезапускаем USTA…');finish();reloadFresh();
    }catch(_){finish();setUpdateButtonAvailability(button,false,'Не удалось проверить обновления');toast('Не удалось проверить обновления.');}
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });

  function updateBottomNav() {
    const activeRoute = route === 'listing' ? 'home' : route==='community'?'messages':route;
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

  function persistNavigationState() {
    const allowed=['home','messages','community','profile','form','mine','favorites','top','listing','admin','notifications'];
    if(!allowed.includes(route)) return;
    try {
      localStorage.setItem('usta_last_route',route);
      if(route==='messages' && currentConversationId) localStorage.setItem('usta_last_conversation',currentConversationId);
      else if(route!=='messages') localStorage.removeItem('usta_last_conversation');
      if(route==='community'&&currentCommunityId)localStorage.setItem('usta_last_community',currentCommunityId);
      else if(route!=='community')localStorage.removeItem('usta_last_community');
    } catch (_) {}
    try {
      const url=new URL(location.href);
      if(route!=='listing') url.searchParams.delete('listing');
      url.hash=route==='profile'&&currentProfileId?'profile/'+encodeURIComponent(currentProfileId):route==='messages' && currentConversationId
        ? 'messages/'+encodeURIComponent(currentConversationId)
        : route==='community'&&currentCommunityId
          ? 'community/'+encodeURIComponent(currentCommunityId)
          : route;
      history.replaceState({...history.state,ustaRoute:route,ustaConversationId:currentConversationId||null,ustaCommunityId:currentCommunityId||null},'',url);
    } catch (_) {}
  }

  function restoreNavigationState() {
    const allowed=['home','messages','community','profile','form','mine','favorites','top','listing','admin','notifications'];
    let hash='';
    try { hash=decodeURIComponent(location.hash.replace(/^#/,'')); } catch (_) {}
    if(hash.startsWith('profile/')) { route='profile';currentProfileId=hash.slice('profile/'.length)||null;currentConversationId=null;currentCommunityId=null;return; }
    if(hash.startsWith('messages/')) {
      route='messages';
      currentConversationId=hash.slice('messages/'.length)||null;
      currentCommunityId=null;
      return;
    }
    if(hash.startsWith('community/')) {
      route='community';
      currentCommunityId=hash.slice('community/'.length)||null;
      currentConversationId=null;
      return;
    }
    if(allowed.includes(hash)) {
      route=hash;
      currentConversationId=null;currentProfileId=null;
      return;
    }
    try {
      const saved=localStorage.getItem('usta_last_route');
      if(allowed.includes(saved)) route=saved;
      currentConversationId=route==='messages'?localStorage.getItem('usta_last_conversation'):null;
      currentCommunityId=route==='community'?localStorage.getItem('usta_last_community'):null;
    } catch (_) { route='home'; currentConversationId=null;currentCommunityId=null; }
  }

  async function trackPageView() {
    const auth=window.USTA_AUTH;
    const consent=auth&&auth.getCookieConsent?auth.getCookieConsent():null;
    if(!consent||!consent.analytics)return;
    const key='usta_page_seen_'+route;let shouldTrack=true;
    try{const last=Number(sessionStorage.getItem(key)||0);if(Date.now()-last<60000)shouldTrack=false;else sessionStorage.setItem(key,String(Date.now()));}catch(_){}
    if(shouldTrack&&consent&&consent.analytics&&typeof window.ym==='function')window.ym(116865506,'hit',location.href);
    const client=auth&&auth.client;if(!client||!shouldTrack)return;
    let visitor='';try{visitor=localStorage.getItem('usta_visitor_key')||'';if(!visitor){visitor=crypto.randomUUID();localStorage.setItem('usta_visitor_key',visitor);}}catch(_){visitor=crypto.randomUUID();}
    client.from('page_view_events').insert({visitor_key:visitor,user_id:auth.session?auth.session.user.id:null,route}).then(()=>{});
  }

  async function refreshNotificationBadge(){
    const auth=window.USTA_AUTH,button=document.querySelector('[data-notifications]');
    if(!button)return;
    button.hidden=false;
    if(!auth||!auth.session||!auth.client)return;
    const result=await auth.client.from('user_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',auth.session.user.id).eq('is_read',false);
    const count=result.error?0:Number(result.count||0);
    let badge=button.querySelector('.usta-notification-badge');
    if(count&&!badge){badge=el('span',{className:'usta-notification-badge'});button.append(badge);}
    if(badge){badge.textContent=count>99?'99+':String(count);badge.hidden=!count;}
    button.setAttribute('aria-label',count?'Уведомления, '+count+' новых':'Уведомления');
  }
  function openNotifications(){
    const auth=window.USTA_AUTH;
    if(!auth||!auth.session){auth&&auth.showAuthModal();return;}
    route='notifications';currentConversationId=null;currentCommunityId=null;render();
  }
  async function renderNotificationsPage(){
    document.body.classList.remove('usta-chat-mode');trackPageView();
    const auth=window.USTA_AUTH,db=auth&&auth.client,userId=auth&&auth.session&&auth.session.user.id;
    if(!userId){app().replaceChildren(el('section',{className:'usta-panel usta-feature-page'},el('h1',{textContent:'Уведомления'}),el('button',{type:'button',className:'usta-primary-button',textContent:'Войти',onclick:()=>auth&&auth.showAuthModal()})));return;}
    const page=el('section',{className:'usta-notifications-page'});
    const heading=el('header',{className:'usta-notifications-page-heading'},el('button',{type:'button',className:'usta-community-back',textContent:'‹','aria-label':'Назад',onclick:()=>{route='home';render();}}),el('h1',{textContent:'Уведомления'}));
    const list=el('div',{className:'usta-notifications-list'},el('p',{className:'usta-muted',textContent:'Загрузка…'}));
    page.append(heading,list);app().replaceChildren(page);
    const result=await db.from('user_notifications').select('*').eq('recipient_id',userId).order('created_at',{ascending:false}).limit(100);
    list.replaceChildren();
    if(result.error){list.append(el('p',{className:'usta-error',textContent:'Не удалось загрузить уведомления.'}));return;}
    const rows=result.data||[];
    const markAll=el('button',{type:'button',className:'usta-notifications-mark-all',textContent:'Отметить все как прочитанные',onclick:async()=>{
      const marked=await db.from('user_notifications').update({is_read:true}).eq('recipient_id',userId).eq('is_read',false);
      if(marked.error){toast('Не удалось обновить уведомления.');return;}
      rows.forEach(row=>{row.is_read=true;});
      await refreshNotificationBadge();renderNotificationsPage();
    }});
    if(rows.some(row=>!row.is_read))page.insertBefore(markAll,list);
    const ids=[...new Set(rows.filter(row=>row.type!=='system').map(row=>row.actor_id).filter(Boolean))];
    const profiles=ids.length?await db.from('public_profiles').select('id,username,full_name,avatar_url').in('id',ids):{data:[]};
    const people=new Map((profiles.data||[]).map(person=>[person.id,person]));
    if(!rows.length)list.append(el('div',{className:'usta-notifications-empty'},el('span',{className:'usta-notification-brand-mark',textContent:'U'}),el('strong',{textContent:'Пока нет уведомлений'})));
    rows.forEach(row=>{
      const system=row.type==='system';
      const actor=people.get(row.actor_id)||{},name=system?'USTA':(actor.username?'@'+actor.username:(actor.full_name||'Пользователь'));
      const message=system?(row.body||row.message||'Системное уведомление'):row.type==='story_like'?'поставил(а) лайк вашей истории':row.type==='story_comment'?'прокомментировал(а) вашу историю':'подписался(ась) на вас';
      const title=system?(row.title||'Уведомление USTA'):name;
      const item=el('button',{type:'button',className:'usta-notification-item'+(row.is_read?'':' is-unread')+(system?' is-system':''),onclick:async()=>{
        if(!row.is_read){await db.from('user_notifications').update({is_read:true}).eq('id',row.id).eq('recipient_id',userId);await refreshNotificationBadge();row.is_read=true;item.classList.remove('is-unread');}
        if(system){if(row.target_url)location.assign(row.target_url);return;}
        if(row.type==='follow'){openUserProfile(row.actor_id);return;}
        const storyResult=await db.from('user_stories').select('*').eq('id',row.entity_id).maybeSingle();
        if(storyResult.data){const storyOwner=storyResult.data.user_id===actor.id?actor:(await db.from('public_profiles').select('id,username,full_name,avatar_url').eq('id',storyResult.data.user_id).maybeSingle()).data||{};openStoryViewer(storyResult.data,storyOwner,null);}
      }},system?el('span',{className:'usta-notification-brand-mark',textContent:'U'}):(actor.avatar_url?el('img',{src:actor.avatar_url,alt:'',loading:'lazy'}):el('span',{className:'usta-notification-avatar',textContent:name.slice(0,1).toUpperCase()})),
      el('span',{className:'usta-notification-copy'},el('strong',{textContent:title}),document.createTextNode(system?'':(' '+message)),system?el('span',{className:'usta-notification-body',textContent:message}):null,el('time',{textContent:storyAge(row.created_at)})));
      list.append(item);
    });
  }
  function startNotificationUpdates(){
    const auth=window.USTA_AUTH,db=auth&&auth.client,userId=auth&&auth.session&&auth.session.user.id;
    if(!userId||!db)return;
    refreshNotificationBadge();
    if(notificationChannel)return;
    notificationChannel=db.channel('usta-notifications-'+userId).on('postgres_changes',{event:'INSERT',schema:'public',table:'user_notifications',filter:'recipient_id=eq.'+userId},payload=>{
      refreshNotificationBadge();
      const row=payload.new||{};
      const label=row.type==='story_like'?'Кто-то поставил лайк вашей истории':row.type==='story_comment'?'Новый комментарий к вашей истории':'Новый подписчик';
      toast(label);
    }).subscribe();
  }

  async function renderAdminDashboard() {
    const auth=window.USTA_AUTH;
    if(!auth||!auth.session||!auth.profile||auth.profile.role!=='admin'){
      app().replaceChildren(emptyState('Доступ запрещён','Админ-панель доступна только администратору.'));
      return;
    }
    const page=el('section',{className:'usta-admin-dashboard'});
    const iconPaths={
      overview:'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z',
      traffic:'M3 3v18h18M7 14l4-4 4 3 6-7',
      content:'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
      activity:'M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
      refresh:'M20 7v5h-5M4 17v-5h5M5.6 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.4-3'
    };
    const makeIcon=(name)=>{
      const wrap=el('span',{className:'usta-admin-icon','aria-hidden':'true'});
      wrap.innerHTML='<svg viewBox="0 0 24 24"><path d="'+iconPaths[name]+'"/></svg>';
      return wrap;
    };
    const heading=el('header',{className:'usta-admin-topbar'},
      el('div',{className:'usta-admin-brand'},el('span',{className:'usta-admin-brand-mark',textContent:'U'}),el('div',{},el('strong',{textContent:'USTA Admin'}),el('small',{textContent:'Панель управления'}))),
      el('div',{className:'usta-admin-top-actions'},el('span',{className:'usta-admin-secure'},'Защищённый доступ'),el('button',{type:'button',className:'usta-admin-refresh','aria-label':'Обновить данные',title:'Обновить данные',onclick:()=>renderAdminDashboard()},makeIcon('refresh'))));
    const sidebar=el('aside',{className:'usta-admin-sidebar','aria-label':'Разделы дашборда'});
    const main=el('div',{className:'usta-admin-main'});
    const sections=[
      ['overview','Обзор','Общая картина платформы'],
      ['traffic','Посещаемость','Просмотры и популярные разделы'],
      ['content','Контент','Объявления и сообщества'],
      ['activity','Активность','Последние действия']
    ];
    const panels={};
    sections.forEach(([key,label,desc],index)=>{
      const button=el('button',{type:'button',className:'usta-admin-nav'+(index===0?' is-active':''),'aria-current':index===0?'page':null,onclick:()=>{
        sidebar.querySelectorAll('.usta-admin-nav').forEach(x=>{x.classList.remove('is-active');x.removeAttribute('aria-current');});
        button.classList.add('is-active');button.setAttribute('aria-current','page');
        Object.entries(panels).forEach(([name,node])=>node.hidden=name!==key);
        const title=main.querySelector('.usta-admin-page-title');if(title)title.textContent=label;
        const subtitle=main.querySelector('.usta-admin-page-subtitle');if(subtitle)subtitle.textContent=desc;
      }},makeIcon(key),el('span',{textContent:label}));
      sidebar.append(button);
    });
    const titlebar=el('div',{className:'usta-admin-page-heading'},el('div',{},el('h1',{className:'usta-admin-page-title',textContent:'Обзор'}),el('p',{className:'usta-admin-page-subtitle',textContent:'Общая картина платформы'})),el('span',{className:'usta-admin-live'},el('i',{}),'Данные платформы'));
    main.append(titlebar);
    sections.forEach(([key])=>{const panel=el('section',{className:'usta-admin-panel',hidden:key!=='overview'});panels[key]=panel;main.append(panel);});
    page.append(heading,el('div',{className:'usta-admin-layout'},sidebar,main));
    app().replaceChildren(page);
    const loading=el('div',{className:'usta-admin-loading'},el('span',{className:'usta-admin-loader'}),el('span',{textContent:'Загружаем статистику…'}));
    panels.overview.append(loading);
    let result;
    try{
      result=await Promise.race([
        auth.client.rpc('get_usta_admin_dashboard'),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Сервер не ответил за 12 секунд. Проверьте соединение и повторите попытку.')),12000))
      ]);
    }catch(error){
      if(route!=='admin')return;
      loading.replaceChildren(el('strong',{textContent:'Не удалось получить данные'}),el('span',{textContent:error.message||'Проверьте подключение.'}),el('button',{type:'button',className:'usta-admin-retry',textContent:'Повторить',onclick:()=>renderAdminDashboard()}));
      return;
    }
    if(route!=='admin'||!page.isConnected)return;
    const {data,error}=result||{};
    if(error||!data){
      loading.replaceChildren(el('strong',{textContent:'Не удалось загрузить аналитику'}),el('span',{textContent:error&&error.message?error.message:'Сервер не вернул данные.'}),el('button',{type:'button',className:'usta-admin-retry',textContent:'Повторить',onclick:()=>renderAdminDashboard()}));
      return;
    }
    const labels=[
      ['visits_total','Все просмотры','eye'],['visits_24h','Просмотры за 24 ч','clock'],['visitors_24h','Посетители за 24 ч','users'],
      ['visits_7d','Просмотры за 7 дней','chart'],['visitors_7d','Посетители за 7 дней','users'],['users_total','Пользователи','users'],
      ['users_24h','Новые за 24 ч','userplus'],['users_7d','Новые за 7 дней','userplus'],['listings_total','Все объявления','list'],
      ['listings_active','Активные объявления','check'],['listings_pending','Ожидают оплаты','hourglass'],['listing_views_total','Просмотры объявлений','eye'],
      ['messages_total','Сообщения','message'],['communities_total','Сообщества','community'],['community_members_total','Участники сообществ','users'],
      ['community_posts_total','Публикации сообществ','file'],['stories_active','Активные истории','story'],['subscriptions_active','Активные подписки','star']
    ];
    const metricGrid=el('div',{className:'usta-admin-metrics'});
    labels.forEach(([key,label],i)=>metricGrid.append(el('article',{className:'usta-admin-metric'},el('span',{className:'usta-admin-metric-index',textContent:String(i+1).padStart(2,'0')}),el('small',{textContent:label}),el('strong',{textContent:Number(data[key]||0).toLocaleString('ru-RU')}))));
    panels.overview.append(metricGrid,el('p',{className:'usta-admin-updated',textContent:'Последнее обновление: '+new Date(data.generated_at||Date.now()).toLocaleString('ru-RU')}));
    const days=data.visits_by_day||[];
    const maxViews=Math.max(1,...days.map(day=>Number(day.views||0)));
    const chart=el('div',{className:'usta-admin-chart'});
    days.forEach(day=>chart.append(el('div',{className:'usta-admin-day'},el('strong',{textContent:String(day.views||0)}),el('span',{className:'usta-admin-bar',style:'height:'+Math.max(4,Math.round(Number(day.views||0)/maxViews*112))+'px'}),el('small',{textContent:new Date(day.date).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'})}))));
    panels.traffic.append(el('div',{className:'usta-admin-section'},el('h2',{textContent:'Посещения за 7 дней'}),chart));
    const routes=el('div',{className:'usta-admin-routes'});
    (data.top_routes||[]).forEach(item=>routes.append(el('div',{className:'usta-admin-route'},el('span',{textContent:item.route}),el('strong',{textContent:Number(item.views||0).toLocaleString('ru-RU')}))));
    panels.traffic.append(el('div',{className:'usta-admin-section'},el('h2',{textContent:'Популярные разделы'}),routes));
    const contentGrid=el('div',{className:'usta-admin-metrics'});
    [['listings_total','Все объявления'],['listings_active','Активные объявления'],['listings_pending','Ожидают оплаты'],['communities_total','Сообщества'],['community_posts_total','Публикации'],['stories_active','Активные истории'],['subscriptions_active','Подписки']].forEach(([key,label])=>contentGrid.append(el('article',{className:'usta-admin-metric'},el('small',{textContent:label}),el('strong',{textContent:Number(data[key]||0).toLocaleString('ru-RU')}))));
    panels.content.append(contentGrid);
    const activity=el('div',{className:'usta-admin-activity'});
    (data.recent_activity||[]).forEach(item=>activity.append(el('div',{className:'usta-admin-activity-row'},el('span',{textContent:item.route}),el('time',{textContent:new Date(item.created_at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}))));
    if(!activity.children.length)activity.append(el('p',{className:'usta-admin-empty',textContent:'Пока нет записей активности.'}));
    panels.activity.append(activity);
  }

  async function render() {
    document.body.classList.toggle('usta-chat-mode',route==='community'||(route==='messages'&&!!currentConversationId));
    if(route!=='messages'&&route!=='community')clearPrivateChatMediaUrls();
    startNotificationUpdates();
    if (route !== 'messages' && messageChannel && window.USTA_AUTH && window.USTA_AUTH.client) {
      window.USTA_AUTH.client.removeChannel(messageChannel);
      messageChannel = null;
    }
    if(route!=='community'&&communityFeedChannel&&window.USTA_AUTH&&window.USTA_AUTH.client){
      window.USTA_AUTH.client.removeChannel(communityFeedChannel);communityFeedChannel=null;
    }
    const routeAtRender=route;
    if(route!=='admin'&&!listingsLoadedAt){
      // Start data loading in the background. Never await Supabase before drawing
      // the page: the header, navigation, drawer and current route must be usable
      // immediately, even on a slow or offline connection.
      const initialLoad=loadListings();
      initialLoad.then(()=>{
        if(route!==routeAtRender)return;
        render();
      }).catch(()=>{});
    }
    else if(route!=='admin'&&Date.now()-listingsLoadedAt>=15000){
      loadListings().then(()=>{
        if(route!==routeAtRender)return;
        if(route==='home')renderHome();else if(route==='search')renderSearch();else if(route==='mine')renderMine();else if(route==='favorites')renderFavorites();
      }).catch(()=>{});
    }
    if(!sharedListingHandled){
      sharedListingHandled=true;
      const sharedId=new URLSearchParams(location.search).get('listing');
      if(sharedId){
        const sharedItem=listings.find(item=>String(item.public_id)===sharedId);
        if(sharedItem){await openListing(sharedItem);updateBottomNav();return;}
        toast('Объявление с таким ID не найдено.');
      }
    }
    if (route === 'materials') { selectedSection='catalog'; category='all'; route='home'; renderHome(); }
    else if (route === 'services') { selectedSection='services'; category='all'; route='home'; renderHome(); }
    else if (route === 'goods') { selectedSection='catalog'; category='all'; route='home'; renderHome(); }
    else if (route === 'home') renderHome();
    else if (route === 'search') renderSearch();
    else if (route === 'mine') await renderMine();
    else if (route === 'favorites') renderFavorites();
    else if (route === 'messages') await renderMessages(currentConversationId);
    else if (route === 'notifications') await renderNotificationsPage();
    else if (route === 'community') await renderCommunity(currentCommunityId);
    else if (route === 'profile') await renderProfile(currentProfileId);
    else if (route === 'form') listingForm();
    else if (route === 'top') await renderTop();
    else if (route === 'admin') await renderAdminDashboard();
    else if (route === 'listing' && currentListing) openListing(currentListing);
    persistNavigationState();
    updateBottomNav();
  }

  function openDrawer() {
    const drawer=document.getElementById('ustaDrawer');
    const shade=document.getElementById('ustaShade');
    const content=document.getElementById('ustaDrawerContent');
    content.replaceChildren();
    const auth=window.USTA_AUTH;
    if(auth&&auth.session){
      content.append(el('div',{className:'usta-drawer-profile'},
        el('strong',{textContent:(auth.profile&&(auth.profile.full_name||auth.profile.email))||'Аккаунт USTA'})));
    }
    const menu=el('div',{className:'usta-drawer-menu'});
    const items=[
      ['home','Главная','home'],['plus','Подать объявление','form'],['list','Мои объявления','mine'],
      ['message','Сообщения','messages'],['user','Профиль','profile'],['camera','Добавить историю','add-story'],['heart','Избранное','favorites'],
      ['search','Поиск','search'],['star','Нужен мастер','services'],['star','Выйти в топ','top'],...(auth&&auth.profile&&auth.profile.role==='admin'?[['shield','Дашборд','admin']]:[])
    ];
    const drawerIcons={
      home:'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5M9 21v-6h6v6',
      plus:'M12 5v14M5 12h14',
      list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
      message:'M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5z',
      camera:'M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z',
      user:'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
      heart:'M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8z',
      search:'M10.8 10.8m-6.8 0a6.8 6.8 0 1 0 13.6 0a6.8 6.8 0 1 0-13.6 0M16 16l5 5',
      star:'m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.7l6.2-.9z',
      shield:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4'
    };
    items.forEach(([icon,label,key])=>{
      const svg=el('span',{className:'usta-drawer-item-icon'});
      svg.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+drawerIcons[icon]+'"/></svg>';
      menu.append(el('button',{type:'button',className:'usta-drawer-item'+((key===route||(key==='services'&&route==='home')||(key==='home'&&route==='home'))?' is-active':''),onclick:()=>{
        closeDrawer();
        if(key==='add-story'){addUserStory();return;}
        if(key==='favorites'){route='favorites';render();}
        else {if(key==='services'){selectedSection='services';route='home';}else {route=key;if(key==='profile')currentProfileId=null;}render();}
      }},svg,el('span',{textContent:label})));
    });
    const settings=el('div',{className:'usta-drawer-settings'});
    const appearance=el('div',{className:'usta-drawer-appearance','aria-label':'Тема оформления'});
    const orbit=el('div',{className:'usta-theme-orbit','aria-label':'Переключение темы'});
    const sun=el('button',{type:'button',className:'usta-theme-orb','data-theme-choice':'light','aria-label':'Светлая тема',title:'Светлая тема',onclick:()=>setTheme(false)});
    sun.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="ustaSunGlow"><stop offset=".5" stop-color="#FFE873"/><stop offset=".72" stop-color="#FFBF2E" stop-opacity=".6"/><stop offset="1" stop-color="#FF9500" stop-opacity="0"/></radialGradient><radialGradient id="ustaSunBody"><stop offset="0" stop-color="#FFFFF4"/><stop offset=".55" stop-color="#FFE75A"/><stop offset=".85" stop-color="#FFB51F"/><stop offset="1" stop-color="#FF8C00"/></radialGradient></defs><circle class="usta-orb-halo" cx="50" cy="50" r="50" fill="url(#ustaSunGlow)"/><circle cx="50" cy="50" r="28" fill="url(#ustaSunBody)"/></svg>';
    const moon=el('button',{type:'button',className:'usta-theme-orb','data-theme-choice':'dark','aria-label':'Тёмная тема',title:'Тёмная тема',onclick:()=>setTheme(true)});
    moon.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="ustaMoonGlow"><stop offset=".52" stop-color="#FFF3BA" stop-opacity=".9"/><stop offset=".72" stop-color="#FFE79A" stop-opacity=".38"/><stop offset="1" stop-color="#FFDD70" stop-opacity="0"/></radialGradient><radialGradient id="ustaMoonBody" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#FFFDF0"/><stop offset=".6" stop-color="#F6EBBE"/><stop offset="1" stop-color="#CDBD80"/></radialGradient></defs><circle class="usta-orb-halo" cx="50" cy="50" r="50" fill="url(#ustaMoonGlow)"/><circle cx="50" cy="50" r="28" fill="url(#ustaMoonBody)"/><g fill="#9C9060"><ellipse cx="42" cy="40" rx="9" ry="7" opacity=".35"/><ellipse cx="58" cy="47" rx="7" ry="10" opacity=".28"/><circle cx="43" cy="63" r="5" opacity=".5"/><circle cx="63" cy="63" r="3.5" opacity=".45"/><circle cx="58" cy="31" r="3" opacity=".45"/><circle cx="31" cy="52" r="2.5" opacity=".5"/><circle cx="53" cy="72" r="2" opacity=".5"/><circle cx="70" cy="50" r="2" opacity=".4"/></g></svg>';
    orbit.append(sun,moon);
    appearance.append(orbit);
    settings.append(appearance,
      el('button',{type:'button',className:'usta-drawer-item',onclick:()=>{closeDrawer();auth&&auth.showPrivacyPolicy();}},el('span',{className:'usta-drawer-item-icon',textContent:'⌑'}),el('span',{textContent:'Политика конфиденциальности'})),
      el('button',{type:'button',className:'usta-drawer-item',onclick:()=>{closeDrawer();auth&&auth.showCookieSettings();}},el('span',{className:'usta-drawer-item-icon',textContent:'⚙'}),el('span',{textContent:'Настройки cookies'}))
    );
    content.append(menu,settings);
    setTheme(document.documentElement.classList.contains('usta-dark'));
    if(auth&&auth.session){
      const refreshMark=el('span',{className:'usta-app-action-mark usta-app-refresh-mark','aria-hidden':'true'});
      refreshMark.innerHTML='<svg viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5M5.6 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.4-3"/></svg>';
      const footer=el('div',{className:'usta-drawer-footer'},
        el('button',{type:'button',className:'usta-drawer-item usta-drawer-install',onclick:installUstaApp},
          el('span',{className:'usta-app-action-mark',textContent:'U'}),el('span',{textContent:'Скачать приложение'})),
        el('button',{type:'button',className:'usta-drawer-item usta-drawer-update',onclick:updateUstaApp},
          refreshMark,el('span',{textContent:'Обновить приложение'})),
        el('button',{type:'button',className:'usta-drawer-item usta-drawer-delete',onclick:()=>auth.deleteAccount()},el('span',{className:'usta-drawer-item-icon',textContent:'⌫'}),el('span',{textContent:'Удалить аккаунт'})),
        el('button',{type:'button',className:'usta-drawer-item usta-drawer-logout',onclick:async()=>{if(!window.confirm('Выйти из аккаунта?'))return;await auth.signOut();closeDrawer();location.reload();}},el('span',{className:'usta-drawer-item-icon',textContent:'↪'}),el('span',{textContent:'Выйти из аккаунта'}))
      );
      content.append(footer);
      checkUstaAppUpdate(footer.querySelector('.usta-drawer-update'));
    }else{
      content.append(el('button',{type:'button',className:'usta-primary-button usta-drawer-login',textContent:'Войти или зарегистрироваться',onclick:()=>{closeDrawer();auth&&auth.showAuthModal();}}));
    }
    drawer.classList.add('open');drawer.setAttribute('aria-hidden','false');shade.classList.add('open');
  }

  function closeDrawer() {
    document.getElementById('ustaDrawer').classList.remove('open');
    document.getElementById('ustaDrawer').setAttribute('aria-hidden','true');
    document.getElementById('ustaShade').classList.remove('open');
  }

  let drawerTouchStart=null;
  const drawerNode=document.getElementById('ustaDrawer');
  const appNode=app();
  if(appNode){
    appNode.addEventListener('touchstart',event=>{const t=event.touches&&event.touches[0];if(t)drawerTouchStart={x:t.clientX,y:t.clientY};},{passive:true});
    appNode.addEventListener('touchend',event=>{const t=event.changedTouches&&event.changedTouches[0];if(!t||!drawerTouchStart)return;const dx=t.clientX-drawerTouchStart.x,dy=t.clientY-drawerTouchStart.y;const fromEdge=drawerTouchStart.x<=28;drawerTouchStart=null;if(fromEdge&&dx>70&&Math.abs(dx)>Math.abs(dy)*1.25)openDrawer();},{passive:true});
  }
  if(drawerNode){
    drawerNode.addEventListener('touchstart',event=>{const t=event.touches&&event.touches[0];if(t)drawerTouchStart={x:t.clientX,y:t.clientY};},{passive:true});
    drawerNode.addEventListener('touchend',event=>{const t=event.changedTouches&&event.changedTouches[0];if(!t||!drawerTouchStart)return;const dx=t.clientX-drawerTouchStart.x,dy=t.clientY-drawerTouchStart.y;drawerTouchStart=null;if(dx< -65&&Math.abs(dx)>Math.abs(dy)*1.25)closeDrawer();},{passive:true});
  }

  document.addEventListener('click', event => {
    if(event.target.closest('[data-notifications]')){openNotifications();return;}
    if(event.target.closest('[data-bottom-create]')){showCreateMenu();return;}
    const bottomRouteButton = event.target.closest('[data-bottom-route]');
    if (bottomRouteButton) {
      route = bottomRouteButton.dataset.bottomRoute;
      if(route==='profile')currentProfileId=null;
      if (route === 'home') { selectedSection = 'all'; category = 'all'; search = ''; }
      render();
      return;
    }
    const headerRoute = event.target.closest('[data-header-route]');
    if (headerRoute) {
      route = headerRoute.dataset.headerRoute;
      if(route==='profile')currentProfileId=null;
      render();
      return;
    }
    if (event.target.closest('[data-bottom-profile]')) {
      currentProfileId = null;
      route = 'profile';
      render();
      return;
    }
    if (event.target.closest('[data-toggle-theme]')) {setTheme(!document.documentElement.classList.contains('usta-dark'));return;}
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
    restoreNavigationState();
    render();
  });

  window.USTA_MARKET = { openPayment, render, toast };
  document.addEventListener('DOMContentLoaded', () => {
    restoreNavigationState();
    try {
      setTheme(localStorage.getItem('usta-theme') === 'dark');
      currentLanguage='ru';document.documentElement.lang='ru';try{localStorage.removeItem('usta-language');}catch(_){}
    } catch (_) {}
    app().replaceChildren(renderLoadingSkeleton('feed',4));
    render();
  });
})();
