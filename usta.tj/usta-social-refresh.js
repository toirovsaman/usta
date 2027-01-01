(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const svg=(path)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
function setupDrawer(){
 const content=$('#ustaDrawerContent');if(!content||content.dataset.refreshReady)return;
 content.dataset.refreshReady='1';
 const appearance=document.createElement('div');appearance.className='usta-drawer-appearance';
 const sun=document.createElement('button');sun.type='button';sun.setAttribute('aria-label','Светлая тема');sun.innerHTML=svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>');
 const moon=document.createElement('button');moon.type='button';moon.setAttribute('aria-label','Тёмная тема');moon.innerHTML=svg('<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.7 8.7 0 1 0 20.5 14.2z"/>');
 sun.onclick=()=>{document.documentElement.classList.remove('usta-dark');try{localStorage.setItem('usta-theme','light')}catch(e){}};
 moon.onclick=()=>{document.documentElement.classList.add('usta-dark');try{localStorage.setItem('usta-theme','dark')}catch(e){}};
 appearance.append(sun,moon);
 const languages=document.createElement('div');languages.className='usta-drawer-languages';languages.setAttribute('aria-label','Язык интерфейса');
 [['ru','Русский'],['en','English'],['uz','O‘zbek'],['tg','Тоҷикӣ']].forEach(([code,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.lang=code;b.setAttribute('aria-pressed',(localStorage.getItem('usta-language')||'ru')===code?'true':'false');b.onclick=()=>{languages.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');try{localStorage.setItem('usta-language',code)}catch(e){};document.documentElement.lang=code;const toast=$('#toast');if(toast){toast.textContent=code==='ru'?'Выбран русский язык. Полный перевод интерфейса ещё не подключён.':'Язык выбран. Полный перевод интерфейса ещё не подключён.';toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),2600)}};languages.append(b)});
 const anchor=content.querySelector('.usta-drawer-menu');if(anchor){anchor.after(appearance,languages)}else content.prepend(appearance,languages);
}
function setupSearch(){
 const input=$('.usta-search-page-input');if(!input||input.dataset.historyReady)return;
 input.dataset.historyReady='1';
 let history=[];try{history=JSON.parse(localStorage.getItem('usta-search-history')||'[]')}catch(e){}
 const wrap=document.createElement('div');wrap.className='usta-search-history';
 const paint=()=>{wrap.replaceChildren();if(!history.length||input.value.trim())return;const head=document.createElement('div');head.className='usta-search-history-head';const title=document.createElement('span');title.textContent='Недавние запросы';const clear=document.createElement('button');clear.type='button';clear.className='usta-search-clear';clear.textContent='Очистить';clear.onclick=()=>{history=[];try{localStorage.removeItem('usta-search-history')}catch(e){}paint()};head.append(title,clear);wrap.append(head);history.forEach(q=>{const b=document.createElement('button');b.type='button';b.textContent=q;b.onclick=()=>{input.value=q;input.dispatchEvent(new Event('input',{bubbles:true}))};wrap.append(b)})};
 input.addEventListener('change',()=>{const q=input.value.trim();if(q){history=[q,...history.filter(x=>x!==q)].slice(0,8);try{localStorage.setItem('usta-search-history',JSON.stringify(history))}catch(e){}paint()}});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){const q=input.value.trim();if(q){history=[q,...history.filter(x=>x!==q)].slice(0,8);try{localStorage.setItem('usta-search-history',JSON.stringify(history))}catch(err){}paint()}}});
 input.after(wrap);paint();
}
async function setupStoryViewer(overlay){
 if(overlay.dataset.multiReady)return;overlay.dataset.multiReady='1';
 const userId=overlay.dataset.userId,created=overlay.dataset.createdAt;
 const auth=window.USTA_AUTH;if(!userId||!created||!auth||!auth.client)return;
 const start=new Date(created);const day=start.toISOString().slice(0,10);
 const from=day+'T00:00:00.000Z',to=new Date(Date.parse(from)+86400000).toISOString();
 const result=await auth.client.from('user_stories').select('id,user_id,media_url,caption,created_at').eq('user_id',userId).gte('created_at',from).lt('created_at',to).order('created_at',{ascending:true});
 const stories=result.data||[];if(stories.length<2||!overlay.isConnected)return;
 let current=Math.max(0,stories.findIndex(x=>x.id===overlay.dataset.storyId));
 const media=overlay.querySelector('video, img');const time=overlay.querySelector('.usta-story-viewer-head time');const progress=overlay.querySelector('.usta-story-progress');
 if(progress){progress.replaceChildren(...stories.map((x,i)=>{const p=document.createElement('i');if(i<=current)p.classList.add('active');return p}))}
 const show=async index=>{current=(index+stories.length)%stories.length;const item=stories[current];if(!media)return;if(media.tagName==='VIDEO'){media.pause();media.src=item.media_url;media.load();media.play().catch(()=>{})}else media.src=item.media_url;if(time)time.textContent=new Date(item.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});if(progress)Array.from(progress.children).forEach((p,i)=>p.classList.toggle('active',i<=current));overlay.dataset.storyId=item.id;try{if(auth.session&&auth.session.user.id!==userId)await auth.client.from('user_story_views').upsert({story_id:item.id,viewer_id:auth.session.user.id},{onConflict:'story_id,viewer_id',ignoreDuplicates:true})}catch(e){}};
 const prev=document.createElement('button');prev.type='button';prev.className='usta-story-nav prev';prev.textContent='‹';prev.setAttribute('aria-label','Предыдущая история');prev.onclick=e=>{e.stopPropagation();show(current-1)};
 const next=document.createElement('button');next.type='button';next.className='usta-story-nav next';next.textContent='›';next.setAttribute('aria-label','Следующая история');next.onclick=e=>{e.stopPropagation();show(current+1)};
 overlay.append(prev,next);
}
function boot(){
 const root=document.body;if(root&&window.MutationObserver){const obs=new MutationObserver(()=>{if(document.querySelector('#ustaDrawer.open'))setupDrawer();document.querySelectorAll('.usta-story-viewer').forEach(setupStoryViewer);setupSearch()});obs.observe(root,{childList:true,subtree:true});}
 document.addEventListener('click',()=>{if(document.querySelector('#ustaDrawer.open'))setupDrawer()});
 setupSearch();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();