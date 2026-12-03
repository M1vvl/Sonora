const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktopLyrics',{listen(callback){
  if(typeof callback==='function')ipcRenderer.on('lyrics:frame',(_event,value)=>callback(value));
}});
