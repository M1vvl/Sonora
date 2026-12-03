const path = require('node:path');
function install({electron,getDashboard,dashboardURL}) {
  const {BrowserWindow,ipcMain,screen} = electron;
  let overlay=null;
  const trusted=e=>e.sender===getDashboard()?.webContents && e.senderFrame?.url===dashboardURL;
  function close(){overlay?.destroy();}
  ipcMain.handle('pulse:desktop-lyrics-toggle',async event=>{
    if(!trusted(event))return false;
    if(overlay){close();return false;}
    const owner=getDashboard(), sender=owner.webContents;
    const bounds=screen.getDisplayMatching(owner.getBounds()).workArea;
    const win=new BrowserWindow({...bounds,title:'Sonara 桌面歌词',frame:false,transparent:true,
      backgroundColor:'#00000000',focusable:false,skipTaskbar:true,hasShadow:false,show:false,
      alwaysOnTop:true,resizable:false,webPreferences:{sandbox:true,contextIsolation:true,
        backgroundThrottling:false,preload:path.join(__dirname,'desktop-lyrics-preload.cjs')}});
    overlay=win;
    win.setIgnoreMouseEvents(true);
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-navigate',e=>e.preventDefault());
    sender.once('did-start-loading',close);
    sender.once('destroyed',close);
    sender.once('render-process-gone',close);
    win.webContents.once('render-process-gone',close);
    win.once('closed',()=>{
      overlay=null;
      sender.removeListener('did-start-loading',close);
      sender.removeListener('destroyed',close);
      sender.removeListener('render-process-gone',close);
      if(!sender.isDestroyed())sender.send('pulse:desktop-lyrics-state',false);
    });
    try{
      await win.loadFile(path.join(__dirname,'../ui/desktop-lyrics.html'));
      if(win.isDestroyed())return false;
      win.showInactive();sender.send('pulse:desktop-lyrics-state',true);
      return true;
    }catch(error){if(!win.isDestroyed())win.destroy();throw error;}
  });
  ipcMain.on('pulse:desktop-lyrics-update',(event,data)=>{
    if(overlay && trusted(event))overlay.webContents.send('lyrics:frame',data);
  });
}
module.exports={install};
