const electron = require('electron');
const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, nativeTheme, screen, dialog, shell, session, protocol } = electron;
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { attachSurfaceRecovery } = require('./surface-recovery.cjs');
const { createSettings } = require('./settings.cjs');
const { createMonitor } = require('./monitor.cjs');
const { loadProjects } = require('./projects.cjs');
const ROOT = path.join(__dirname, '..');
const smoke = process.argv.includes('--smoke-test');
protocol.registerSchemesAsPrivileged(['pulse-anime-image','pulse-movie-image','pulse-music-image','pulse-music-audio','pulse-visual-media'].map(scheme=>({scheme,privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:scheme.startsWith('pulse-music-')||scheme==='pulse-visual-media',stream:scheme==='pulse-music-audio'||scheme==='pulse-visual-media'}})));
// Keep the established encrypted sessions and preferences across the rename.
const profileDirectory=smoke?fs.mkdtempSync(path.join(os.tmpdir(),'sonara-smoke-')):path.join(app.getPath('appData'),'Agent Pulse');
fs.mkdirSync(profileDirectory,{recursive:true});
app.setPath('userData',profileDirectory);
const accountLocation = require('./music/account-location.cjs').createAccountLocation(profileDirectory);
const appUpdates = require('./app-updates.cjs').createAppUpdates({app,profileDirectory,fetchImpl:(...args)=>electron.net.fetch(...args)});
app.setName('Sonara');
app.setAppUserModelId('local.agentpulse.desktop');
let dashboard, tray, monitor, store;
let dashboardReadiness = null;
let dashboardDrag = null;
let quitting = false, trayCount = -1;
const dashboardURL = pathToFileURL(path.join(ROOT, 'ui/dashboard.html')).href;
const allowedExternal = new Set(['learn.chatgpt.com', 'developers.openai.com', 'platform.openai.com', 'docs.anthropic.com', 'platform.claude.com', 'github.com']);
let animeBridge,moviesBridge,musicBridge,playback;
let animeShutdownPending=false,animeShutdownComplete=false;
function logError(error) {
  const lastError = String(error?.message || error);
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'errors.log'), `${new Date().toISOString()} ${lastError}\n`); } catch {}
  console.error(lastError);
}
process.on('uncaughtException', logError);
process.on('unhandledRejection', logError);

function secureWindow(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => { if (url !== dashboardURL) event.preventDefault(); });
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());
  win.webContents.on('render-process-gone', (_event, details) => logError(`Renderer stopped: ${details.reason}`));
}
function webPreferences() {
  return { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, spellcheck: false, backgroundThrottling: !smoke, devTools: !app.isPackaged || smoke };
}
function createDashboard() {
  dashboard = new BrowserWindow({
    title: 'Sonara', width: 1260, height: 850, minWidth: 960, minHeight: 660,
    frame: false, transparent:true, hasShadow:false, backgroundColor: '#00000000', show: false, autoHideMenuBar: true,
    icon: path.join(ROOT, 'assets', 'icon.png'), webPreferences: webPreferences()
  });
  secureWindow(dashboard);
  require('./dashboard-fullscreen.cjs').attachDashboardFullscreen(dashboard);
  const ownedDashboard=dashboard;
  const sendShape=status=>{if(!ownedDashboard.isDestroyed()&&!ownedDashboard.webContents.isLoading())ownedDashboard.webContents.send('pulse:dashboard-shape',status);};
  const shape=require('./dashboard-shape.cjs').attachDashboardShape({window:ownedDashboard,screen,onGeometry:sendShape});
  const recovery=attachSurfaceRecovery({window:ownedDashboard,isEnabled:()=>!quitting&&dashboard===ownedDashboard,onError:logError});
  dashboardReadiness=require('./dashboard-readiness.cjs').attachDashboardReadiness({
    window:ownedDashboard,onError:logError,
    onLoading:()=>{
      if(dashboard!==ownedDashboard)return;
      ownedDashboard.hide();
    },
    onTimeout:()=>recovery.recover('dashboard-initialization-timeout'),
    onReady:()=>{
      if(dashboard!==ownedDashboard)return;
      shape.update(true);
      if (!smoke) revealDashboard();
      if (process.argv.includes('--runtime-check')) writeRuntimeProof(ownedDashboard).catch(logError);
    }
  });
  ownedDashboard.webContents.on('did-finish-load',()=>sendShape(shape.getStatus()));
  ownedDashboard.on('closed', () => { if(dashboard===ownedDashboard){dashboard=null;dashboardReadiness=null;dashboardDrag=null;} });
  require('./dashboard-lifecycle.cjs').attachDashboardLifecycle({
    window:dashboard,isQuitting:()=>quitting,hasPlayback:()=>musicBridge?.hasPlayback()===true,
    onBackground:()=>musicBridge?.background(),onClose:()=>musicBridge?.cancel(),
    onVideoClose:()=>playback?.close().catch(logError),
    onVisibility:visible=>{if(!ownedDashboard.isDestroyed())ownedDashboard.webContents.send('pulse:dashboard-visibility',{visible});}
  });
  dashboard.on('blur', () => { dashboardDrag = null; });
  dashboard.on('resize', () => { dashboardDrag = null; });
  // All readiness and recovery listeners must exist before navigation starts.
  ownedDashboard.loadFile(path.join(ROOT,'ui','dashboard.html')).catch(error=>{logError(error);recovery.recover('dashboard-load-file');});
  return dashboard;
}
function openDashboard() {
  if (!store) return;
  if (!dashboard || dashboard.isDestroyed()) createDashboard();
  if (dashboardReadiness?.isReady()) revealDashboard();
}
function revealDashboard() {
  if(!dashboard||dashboard.isDestroyed()||!dashboardReadiness?.isReady())return;
  if (dashboard.isMinimized()) dashboard.restore();
  dashboard.show(); dashboardReadiness.repaint(); dashboard.focus();
}
async function writeRuntimeProof(window) {
  const dashboardMounted = await window.webContents.executeJavaScript(
    "Boolean(document.querySelector('.app-shell')?.getBoundingClientRect().width && document.getElementById('nav-settings'))"
  );
  const pixels = (await window.webContents.capturePage()).toBitmap();
  let paintedPixels = 0;
  for (let offset = 3; offset < pixels.length; offset += 4) if (pixels[offset] > 180) paintedPixels++;
  fs.writeFileSync(path.join(process.resourcesPath, 'runtime-proof.json'), JSON.stringify({
    version: app.getVersion(), pid: process.pid, dashboardVisible: window.isVisible(), dashboardMounted,
    paintedPixels, bounds: window.getBounds(), checkedAt: new Date().toISOString()
  }));
}
function updateTray(usage) {
  if (!tray || !store) return;
  const data = usage || monitor?.getSnapshot();
  const count = data?.sessions?.filter((s) => s.status === 'working').length || 0;
  if (count === trayCount) return;
  trayCount = count;
  tray.setToolTip(`Sonara · ${count} 个工作会话 · 本地监控`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '打开软件界面', click: openDashboard },
    { type: 'separator' },
    { label: '退出 Sonara', click: () => { quitting = true; app.quit(); } }
  ]));
}
function trusted(event) {
  const url = event.senderFrame?.url;
  if (url !== dashboardURL) throw new Error('Untrusted caller');
}
function register(channel, callback) {
  ipcMain.handle(channel, (event, ...args) => { trusted(event); return callback(event, ...args); });
}
function startMonitor() {
  monitor?.stop();
  const localProjects = loadProjects();
  monitor = createMonitor({ pollIntervalMs: store.get().pollIntervalMs, projects: localProjects.projects,
    projectAssignments: localProjects.assignments, onUpdate: updateTray });
  monitor.start().catch(logError);
}
function registerIPC() {
  register('pulse:dashboard-ready',event=>{
    if(event.sender!==dashboard?.webContents||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==dashboardURL)throw new Error('Dashboard readiness requires its local main frame');
    return dashboardReadiness?.markRendererReady()===true;
  });
  register('pulse:settings', () => store.get());
  register('pulse:app-update', (event, action) => {
    if (event.sender !== dashboard?.webContents) throw new Error('Untrusted updater caller');
    return action === 'install' ? appUpdates.install() : appUpdates.check();
  });
  register('pulse:account-location', async (event, action) => {
    if (event.sender !== dashboard?.webContents) throw new Error('Untrusted account storage caller');
    if (action !== 'choose') return accountLocation.status();
    const result = await dialog.showOpenDialog(dashboard, {title: '选择私人账号保存文件夹', properties: ['openDirectory', 'createDirectory']});
    if (result.canceled || !result.filePaths[0]) return accountLocation.status();
    return accountLocation.select(result.filePaths[0], process.env.PORTABLE_EXECUTABLE_DIR || ROOT);
  });
  register('pulse:save-settings', (_event, input) => {
    const previous = store.get();
    const next = store.save(input);
    if (previous.launchAtLogin !== next.launchAtLogin && app.isPackaged && !smoke) app.setLoginItemSettings({ name:'Agent Pulse', openAtLogin: next.launchAtLogin, path: process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe') });
    if (previous.pollIntervalMs !== next.pollIntervalMs) startMonitor();
      if (dashboard && !dashboard.isDestroyed()) dashboard.webContents.send('pulse:settings-update', next);
    return next;
  });
  register('pulse:move-dashboard', (event, gesture) => {
    if (!dashboard || dashboard.isDestroyed() || event.sender !== dashboard.webContents) return { accepted: false };
    if (gesture?.phase === 'end') { dashboardDrag = null; return { accepted: true }; }
    if (gesture?.phase === 'begin') {
      dashboardDrag = dashboard.isMaximized() ? null : dashboard.getBounds();
      return { accepted: Boolean(dashboardDrag) };
    }
    if (gesture?.phase !== 'move' || !dashboardDrag || !Number.isFinite(gesture.deltaX) || !Number.isFinite(gesture.deltaY)) return { accepted: false };
    const bounds = dashboardDrag;
    const x = bounds.x + Math.round(Math.max(-10000, Math.min(10000, gesture.deltaX)));
    const y = bounds.y + Math.round(Math.max(-10000, Math.min(10000, gesture.deltaY)));
    // Keep enough of the window on the nearest work area to grab it again.
    const area = screen.getDisplayNearestPoint({x: x + Math.round(bounds.width / 2), y: y + 32}).workArea;
    dashboard.setPosition(Math.max(area.x - bounds.width + 96, Math.min(x, area.x + area.width - 96)), Math.max(area.y, Math.min(y, area.y + area.height - 48)));
    return { accepted: true };
  });
  register('pulse:dashboard', openDashboard);
  register('pulse:window-action', (event, action) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (action === 'minimize') win?.minimize();
    else if (action === 'hide' || action === 'close') win?.close();
    else if (action === 'fullscreen' && win === dashboard) { const target=!win.isFullScreen();win.setFullScreen(target);return {fullscreen:target}; }
    else if (action === 'exit-fullscreen' && win === dashboard) { win.setFullScreen(false);return {fullscreen:false}; }
    else if (action === 'is-fullscreen' && win === dashboard) return {fullscreen:win.isFullScreen()};
    else if (action === 'maximize' && win === dashboard) { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
  });
  register('pulse:external', async (_event, value) => {
    if (typeof value !== 'string') return false;
    let url; try { url = new URL(value); } catch { return false; }
    if (url.protocol !== 'https:' || !allowedExternal.has(url.hostname) || url.username || url.password) return false;
    await shell.openExternal(url.href); return true;
  });

}


if (!smoke && !app.requestSingleInstanceLock()) app.quit();
else if (process.argv.includes('--quit-for-update')) app.quit();
else {
  app.on('second-instance', (_event, argv) => { if (argv.includes('--quit-for-update')) app.quit(); else openDashboard(); });
  app.whenReady().then(async () => {
    await accountLocation.initialize();
    nativeTheme.themeSource = 'dark';
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    store = createSettings(path.join(app.getPath('userData'), 'settings.json'));
    // A short-lived Wallpaper Engine lease can expose only our verified preview
    // HWND to the dashboard's main frame. All unrelated permissions stay denied.
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(()=>false);
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file:|devtools:|data:|blob:|pulse-anime-image:|pulse-movie-image:|pulse-music-image:|pulse-music-audio:|pulse-visual-media:)/.test(details.url) }));
    require('./desktop-lyrics.cjs').install({electron,getDashboard:()=>dashboard,dashboardURL});
    Menu.setApplicationMenu(null);
    const playerDir=app.isPackaged?path.join(process.resourcesPath,'native/player'):path.join(ROOT,'native/player/resources');
    playback=require('./playback-coordinator.cjs').createPlaybackCoordinator({electron,root:ROOT,dataDir:path.join(app.getPath('userData'),'anime'),getTheme:()=>store.get().interfaceTheme,getHostWindow:()=>dashboard,
      nativeOptions:{executablePath:app.isPackaged?path.join(playerDir,'AgentPulse.Player.exe'):path.join(ROOT,'native/player/bin/AgentPulse.Player.exe'),libraryPath:path.join(playerDir,'libmpv-2.dll'),shaderDirectory:path.join(playerDir,'shaders')}});
    animeBridge = require('./anime-bridge.cjs').installAnimeBridge({ electron, root: ROOT, dataDir: path.join(app.getPath('userData'), 'anime'),playback,
      isDashboard: event => event.sender === dashboard?.webContents && event.senderFrame?.url === dashboardURL,
      getTheme: () => store.get().interfaceTheme, getHostWindow:()=>dashboard, packaged: app.isPackaged, resourcesPath: process.resourcesPath });
    moviesBridge=require('./movies-bridge.cjs').installMoviesBridge({electron,root:ROOT,dataDir:path.join(app.getPath('userData'),'movies'),playback,getHostWindow:()=>dashboard,
      isDashboard:event=>event.sender===dashboard?.webContents&&event.senderFrame?.url===dashboardURL});
    musicBridge=require('./music-bridge.cjs').installMusicBridge({electron,dataDir:accountLocation.musicDirectory(),getOfficialSession:provider=>accountLocation.officialSession(session,provider),getHostWindow:()=>dashboard,
      isDashboard:event=>event.sender===dashboard?.webContents&&event.senderFrame?.url===dashboardURL});
    registerIPC();
    createDashboard();
    if (!smoke) {
      const image = nativeImage.createFromPath(path.join(ROOT, 'assets', 'icon.png')).resize({ width: 20, height: 20 });
      tray = new Tray(image); tray.on('click', openDashboard); tray.on('double-click', openDashboard); updateTray();
    }
    startMonitor();
    const updateId=process.argv.find(value=>/^--update-id=[a-f0-9]{32}$/.test(value))?.slice(12);
    if(updateId){fs.mkdirSync(path.join(profileDirectory,'updates'),{recursive:true});fs.writeFileSync(path.join(profileDirectory,'updates','receipt-'+updateId+'.json'),JSON.stringify({version:app.getVersion()}));}
    if (smoke) await require('./diagnostics/smoke.cjs').runSmoke({dashboard, quit: code => app.exit(code)});
  }).catch((error) => { logError(error); app.exit(1); });
}
app.on('activate', () => { if (store) openDashboard(); });
app.on('before-quit', event => {
  quitting = true; monitor?.stop();
  if(animeBridge&&!animeShutdownComplete){event.preventDefault();if(!animeShutdownPending){animeShutdownPending=true;(async()=>{if(dashboard&&!dashboard.isDestroyed())await Promise.race([dashboard.webContents.executeJavaScript("typeof musicUI!=='undefined'&&musicUI?.flushPlayback?.()").catch(()=>{}),new Promise(resolve=>setTimeout(resolve,800))]);await playback?.dispose();await Promise.all([animeBridge.dispose(),moviesBridge?.dispose(),musicBridge?.dispose()]);})().catch(logError).finally(()=>{animeShutdownComplete=true;app.quit();});}}
});
app.on('window-all-closed', () => { if (!tray) app.quit(); });
