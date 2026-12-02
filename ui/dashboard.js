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
function renderEdgeSetting(){
 const mode=state.settings.islandEdge||'refract';
 $('setting-liquid-edge').value=mode;
 $('liquid-edge-status').textContent=mode==='off'?'液态玻璃已关闭':'Veyra Liquid Glass';
}
function renderSettings(){const s=state.settings;dashboardMaterial.update(s);if(document.documentElement.dataset.interfaceTheme!==window.PulseThemes.normalize(s.interfaceTheme))window.PulseThemes.apply(document.documentElement,s.interfaceTheme);themePicker.setValue(s.interfaceTheme);renderEdgeSetting();$('setting-activity-motion').value=s.activityMotion||'scroll';$('setting-music-cover').checked=s.musicCover!==false;$('setting-cover-motion').value=s.musicCoverMotion||'rotate';$('setting-music').checked=s.musicReactive!==false;$('setting-audio-source').value=s.audioSourceMode==='music'?'music':'auto';$('setting-island').checked=s.islandEnabled!==false;$('setting-topmost').checked=s.alwaysOnTop!==false;$('setting-island-autohide').checked=s.islandAutoHide===true;$('setting-autostart').checked=Boolean(s.launchAtLogin);$('setting-interval').value=[...$('setting-interval').options].some(option=>Number(option.value)===Number(s.pollIntervalMs))?s.pollIntervalMs:1500;$('setting-material').value=s.islandMaterial==='css'?'css':'acrylic';$('material-status').textContent=s.islandMaterial==='acrylic'?'清透兼容模式':'清透模式 · 壁纸与下层窗口透过可见';}
async function saveSettings(patch){try{const result=await call('saveSettings',patch);if(result?.error)throw new Error(result.error);state.settings={...state.settings,...patch,...(result?.settings||result||{})};renderSettings();}catch(error){renderSettings();toast(error?.message||'设置保存失败');}}
document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => setView(button.dataset.view));
});
$('close-button').addEventListener('click', () => action('windowAction', ['hide']));
$('setting-island').addEventListener('change',event=>saveSettings({islandEnabled:event.target.checked}));
$('setting-topmost').addEventListener('change',event=>saveSettings({alwaysOnTop:event.target.checked}));
$('setting-island-autohide').addEventListener('change',event=>saveSettings({islandAutoHide:event.target.checked}));
$('setting-autostart').addEventListener('change',event=>saveSettings({launchAtLogin:event.target.checked}));
$('setting-interval').addEventListener('change',event=>saveSettings({pollIntervalMs:Number(event.target.value)}));
$('setting-material').addEventListener('change',event=>saveSettings({islandMaterial:event.target.value}));
$('setting-music').addEventListener('change',event=>saveSettings({musicReactive:event.target.checked}));
$('setting-audio-source').addEventListener('change',event=>saveSettings({audioSourceMode:event.target.value}));
$('setting-music-cover').addEventListener('change',event=>saveSettings({musicCover:event.target.checked}));
$('setting-cover-motion').addEventListener('change',event=>saveSettings({musicCoverMotion:event.target.value}));
$('setting-activity-motion').addEventListener('change',event=>saveSettings({activityMotion:event.target.value}));
$('setting-liquid-edge').addEventListener('change',event=>saveSettings({islandEdge:event.target.value}));
const dashboardMaterial=window.PulseDashboardMaterial.create({document,saveSettings});window.pulse?.onDashboardShape?.(value=>dashboardMaterial.setShape(value));window.pulse?.onDashboardMaterial?.(value=>dashboardMaterial.setDiagnostics(value));const themePicker=window.PulseThemes.mount($('theme-options'),{value:state.settings.interfaceTheme,onChange:id=>saveSettings({interfaceTheme:id})});hydrateIcons();renderSettings();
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
  dashboardMaterial.dispose();
  animeUI?.dispose();
  moviesUI?.dispose();
  musicUI?.dispose();
}, {once: true});

window.pulse?.onDashboardVisibility?.(({visible})=>{document.documentElement.classList.toggle('dashboard-background',!visible);if(!visible){musicUI?.background();}else if(state.view==='music'&&musicUI){try{activateView(musicUI,'music');}catch(error){displayView('settings');toast(error?.message||'音乐面板恢复失败');}}});
