'use strict';

const icons = {
  settings: '<path d="m9 3-.5 3-2 1.2-2.8-1.1-2 3.4L4 11.4v2.3l-2.3 1.9 2 3.4 2.8-1.1 2 1.2L9 22h4l.5-2.9 2-1.2 2.8 1.1 2-3.4-2.3-1.9v-2.3l2.3-1.9-2-3.4-2.8 1.1-2-1.2L13 3Z"/><circle cx="11" cy="12.5" r="3"/>',
  activity: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.settings}</svg>`;
const $ = id => document.getElementById(id);
const state = {settings: {}, view: 'music', toastTimer: null};
function hydrateIcons(){document.querySelectorAll('[data-icon]').forEach(el=>{if(!el.firstElementChild)el.innerHTML=icon(el.dataset.icon);});}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3000);}
async function call(method,...args){if(typeof window.pulse?.[method]!=='function')throw new Error('本地连接尚未就绪');return window.pulse[method](...args);}
async function action(method,args=[],message){try{const result=await call(method,...args);if(result?.error)throw new Error(result.error);if(message)toast(message);return result;}catch(error){toast(error?.message||'操作未完成，请重试');return null;}}
let animeUI=null,moviesUI=null,musicUI=null;
let dashboardDisposed = false;
function displayView(view){
  state.view=view;
  document.querySelectorAll('[data-view]').forEach(button=>button.classList.toggle('active',button.dataset.view===state.view));
  for(const [id,name]of [['settings-view','settings'],['anime-view','anime'],['movies-view','movies'],['music-view','music']])$(id).hidden=state.view!==name;
}
function activateView(controller,view){
  Promise.resolve(controller.activate()).catch(error=>{
    if(!dashboardDisposed&&state.view===view)toast(error?.message||'面板内容暂时无法加载，请重试');
  });
}
function setView(view){
  const next=['settings','anime','movies','music'].includes(view)?view:'music';
  try{
    if(next!=='anime')window.pulse?.animeRequest?.('closePlayer',{}).catch(()=>{});
    if(next!=='movies')window.pulse?.moviesRequest?.('closePlayer',{}).catch(()=>{});
    if(next==='anime'){
      animeUI ||= window.PulseAnimeUI.create({root:$('anime-view'),api:(name,payload)=>call('animeRequest',name,payload),subscribeHistory:listener=>window.pulse.onAnimeHistory(listener)});
      activateView(animeUI,next);
    }else animeUI?.deactivate();
    if(next==='movies'){
      moviesUI ||= window.PulseAnimeUI.create({kind:'movies',root:$('movies-view'),api:(name,payload)=>call('moviesRequest',name,payload),subscribeHistory:listener=>window.pulse.onMoviesHistory(listener),imageURL:value=>/^https?:/i.test(value)?`pulse-movie-image://image?url=${encodeURIComponent(value)}`:value});
      activateView(moviesUI,next);
    }else moviesUI?.deactivate();
    if(next==='music'){
      musicUI ||= window.PulseMusicUI.create({root:$('music-view'),api:(name,payload)=>call('musicRequest',name,payload),subscribe:listener=>window.pulse.onMusicStatus(listener),imageURL:value=>/^https:/i.test(value)?`pulse-music-image://image?url=${encodeURIComponent(value)}`:value});
      activateView(musicUI,next);
    }else musicUI?.deactivate();
    displayView(next);
  }catch(error){
    displayView('settings');
    toast(error?.message||'面板加载失败，已打开设置');
  }
}
function renderSettings() {
  const settings = state.settings;
  if (document.documentElement.dataset.interfaceTheme !== window.PulseThemes.normalize(settings.interfaceTheme)) {
    window.PulseThemes.apply(document.documentElement, settings.interfaceTheme);
  }
  themePicker.setValue(settings.interfaceTheme);
  $('setting-autostart').checked = Boolean(settings.launchAtLogin);
  const interval = $('setting-interval');
  interval.value = [...interval.options].some(option=>Number(option.value)===settings.pollIntervalMs) ? settings.pollIntervalMs : 1500;
}
async function saveSettings(patch){try{const result=await call('saveSettings',patch);if(result?.error)throw new Error(result.error);state.settings={...state.settings,...patch,...(result?.settings||result||{})};renderSettings();}catch(error){renderSettings();toast(error?.message||'设置保存失败');}}
document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => setView(button.dataset.view));
});
$('close-button').addEventListener('click', () => action('windowAction', ['hide']));
$('setting-autostart').addEventListener('change',event=>saveSettings({launchAtLogin:event.target.checked}));
$('setting-interval').addEventListener('change',event=>saveSettings({pollIntervalMs:Number(event.target.value)}));
const unsubscribeShape=window.pulse?.onDashboardShape?.(value=>{
  document.documentElement.dataset.dashboardSquare=String(value?.radiusDIP===0);
});
const themePicker=window.PulseThemes.mount($('theme-options'),{value:state.settings.interfaceTheme,onChange:id=>saveSettings({interfaceTheme:id})});hydrateIcons();renderSettings();
function applySettings(settings) {
  if (dashboardDisposed || !settings) return;
  state.settings = {...state.settings, ...settings};
  renderSettings();
}

window.pulse?.onSettings?.(applySettings);
(async () => {
  try {
    applySettings(await call('getSettings'));
  } catch (error) {
    if (!dashboardDisposed) toast(error?.message || '设置读取失败，请重试');
  }
  if (dashboardDisposed) return;
  setView('music');
  await action('dashboardReady');
})();

window.addEventListener('pagehide', () => {
  dashboardDisposed = true;
  clearTimeout(state.toastTimer);
  unsubscribeShape?.();
  animeUI?.dispose();
  moviesUI?.dispose();
  musicUI?.dispose();
}, {once: true});

window.pulse?.onDashboardVisibility?.(({visible})=>{document.documentElement.classList.toggle('dashboard-background',!visible);if(!visible){musicUI?.background();}else if(state.view==='music'&&musicUI){try{activateView(musicUI,'music');}catch(error){displayView('settings');toast(error?.message||'音乐面板恢复失败');}}});
