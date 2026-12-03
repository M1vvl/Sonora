const { contextBridge, ipcRenderer } = require('electron');
const invoke = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);
const subscribe = (channel) => (listener) => {
  if (typeof listener !== 'function') return () => {};
  const handler = (_event, value) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};
contextBridge.exposeInMainWorld('pulse', Object.freeze({
  getSettings: invoke('pulse:settings'),
  accountLocation: invoke('pulse:account-location'),
  appUpdate: invoke('pulse:app-update'),
  saveSettings: invoke('pulse:save-settings'),
  moveDashboard: invoke('pulse:move-dashboard'),
  openDashboard: invoke('pulse:dashboard'),
  windowAction: invoke('pulse:window-action'),
  openExternal: invoke('pulse:external'),
  animeRequest: invoke('pulse:anime'),
  moviesRequest: invoke('pulse:movies'),
  toggleDesktopLyrics: invoke('pulse:desktop-lyrics-toggle'),
  onDesktopLyrics: subscribe('pulse:desktop-lyrics-state'),
  updateDesktopLyrics: value=>ipcRenderer.send('pulse:desktop-lyrics-update',value),
  musicRequest: invoke('pulse:music'),
  flushMusicPlayback: value => ipcRenderer.sendSync('pulse:flush-music-playback',value),
  onMusicStatus: subscribe('pulse:music-update'),
  onDashboardVisibility: subscribe('pulse:dashboard-visibility'),
  onDashboardFullscreen: subscribe('pulse:dashboard-fullscreen'),
  dashboardReady: invoke('pulse:dashboard-ready'),
  onDashboardShape: subscribe('pulse:dashboard-shape'),
  onMoviesHistory: subscribe('pulse:movies-history-update'),
  onAnimeHistory: subscribe('pulse:anime-history-update'),
  onSettings: subscribe('pulse:settings-update')
}));
