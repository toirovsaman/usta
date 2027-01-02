(function(){
  'use strict';
  var started=false;
  function consentAllowsAnalytics(){
    try{
      var value=JSON.parse(localStorage.getItem('usta_cookie_consent')||'null');
      return !!(value&&value.analytics===true);
    }catch(_){return false;}
  }
  function start(){
    var config=window.USTA_SEO_CONFIG||{};
    var id=String(config.yandexMetrikaId||'').trim();
    if(started||!/^\\d+$/.test(id)||!consentAllowsAnalytics())return;
    started=true;
    (function(m,e,t,r,i,k,a){
      m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments);};
      m[i].l=1*new Date();
      for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r)return;}
      k=e.createElement(t);a=e.getElementsByTagName(t)[0];k.async=1;k.src=r;a.parentNode.insertBefore(k,a);
    })(window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');
    window.ym(Number(id),'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:false});
    window.addEventListener('usta:seo-updated',function(event){
      if(event.detail&&event.detail.url)window.ym(Number(id),'hit',event.detail.url,{title:event.detail.title||document.title});
    });
  }
  window.addEventListener('usta:consent-updated',start);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();