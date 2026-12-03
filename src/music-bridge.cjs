'use strict';

// Login runs in an isolated, non-persistent network session. The service alone
// owns encrypted credentials; renderer IPC exposes public account data only.
function installMusicBridge({electron,dataDir,isDashboard,getHostWindow,getOfficialSession,factories={}}){
  const {ipcMain,protocol,session,safeStorage}=electron;
  const officialSession = provider => getOfficialSession ? getOfficialSession(provider) : session.fromPartition('persist:agent-pulse-'+provider+'-official',{cache:false});
  let service=null,apiSession=null,audio=null,visuals=null,platforms=null,workspace=null,disposed=false,playGeneration=0;
  let playback=null;const playbackStore=()=>playback||=require('./music/playback-state.cjs').createPlaybackState(dataDir);
  const images=require('./music-images.cjs').createMusicImages({fetchImpl:(url,init)=>network().fetch(url,init)});
  const pendingDecoders=new Set();let streamProvider=null,playProvider=null,pendingPlays=0;
  function cancelDecoders(){for(const decoder of pendingDecoders)decoder.dispose();pendingDecoders.clear();}
  async function fetchAuthorizedAudio(value,init={}){
    const allowed=require('./music/media-policy.cjs').audioURL;
    let url=allowed(value);
    for(let redirects=0;redirects<=3&&url;redirects++){
      const response=await network().fetch(url.href,{...init,redirect:'manual',credentials:'omit',cache:'no-store'});
      if(![301,302,303,307,308].includes(response.status))return response;
      await response.body?.cancel();
      url=allowed(new URL(response.headers.get('location')||'',url).href);
    }
    throw new Error('音乐平台返回了不受信任的音频跳转');
  }
  function network(){
    if(disposed)throw new Error('音乐模块已关闭');
    if(!apiSession){
      apiSession=session.fromPartition('pulse-music-auth',{cache:false});
      apiSession.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
      apiSession.setPermissionCheckHandler(()=>false);
    }
    return apiSession;
  }
  function ensure(){
    if(!service)service=(factories.createService||require('./music/index.cjs').createMusicService)({
      dataDir,fetchImpl:(url,init)=>network().fetch(url,{...init,credentials:'omit'}),
      encryptString:value=>safeStorage.encryptString(value),decryptString:value=>safeStorage.decryptString(value),
      isEncryptionAvailable:()=>safeStorage.isEncryptionAvailable(),
      toDataURL:(...args)=>require('qrcode').toDataURL(...args),
      onStatus:value=>{const web=getHostWindow?.()?.webContents;if(!disposed&&web&&!web.isDestroyed())web.send('pulse:music-update',value);}
    });
    return service;
  }
  function visual(){return visuals||=(factories.createVisualBackend||require('./music-visual/index.cjs').createVisualBackend)({electron,dataDir,getHostWindow});}
  function platformLogin(){return platforms||=(factories.createPlatformLogin||require('./music/platform-login.cjs').createPlatformLogin)({electron,dataDir,getOfficialSession:officialSession,getHostWindow,onStatus:value=>{const web=getHostWindow?.()?.webContents;if(!disposed&&web&&!web.isDestroyed())web.send('pulse:music-update',{platformSession:value});}});}
  async function platformStatus(payload){return platformLogin().status(payload);}
  function platformRequest(payload){return platformLogin().request(payload);}
  function providerWorkspace(){return workspace||=require('./music/provider-workspace.cjs').createProviderWorkspace({
    requestNetease:(action,payload)=>ensure().request(action,payload),requestPlatform:payload=>platformRequest(payload),
    onChange:value=>{const web=getHostWindow?.()?.webContents;if(!disposed&&web&&!web.isDestroyed())web.send('pulse:music-update',{workspaceProvider:value});}
  });}
  async function providerRequest(payload,ticket){
    const result=await platformRequest({...payload,...(payload.action==='play'?{isCurrent:()=>!disposed&&ticket===playGeneration}:{})});
    if(payload.action!=='play')return result;
    if(disposed||ticket!==playGeneration)return {canceled:true};
    if(result.trial===true&&payload.provider!=='qishui')throw new Error('此歌曲当前仅有试听授权，请选择可完整播放的歌曲');
    const song=require('./music/provider-song.cjs').providerSong(result.song);
    if(!song||song.source!==payload.provider)throw new Error('音乐平台返回的歌曲信息无效');
    const trial=result.trial===true;
    if(trial){
      const duration=Number(result.duration);
      if(!Number.isFinite(duration)||duration<=0||duration>600)throw new Error('试听音源未提供有效时长');
      song.duration=duration;
    }
    let decoder=null;
    if(result.encrypted===true){
      if(payload.provider!=='qishui'||pendingDecoders.size>=2)throw new Error('授权音源解析繁忙，请稍后重试');
      decoder=(factories.createQishuiStream||require('./music/qishui-stream.cjs').createQishuiStream)({url:result.url,authorization:result.authorization,fetchImpl:fetchAuthorizedAudio});
      pendingDecoders.add(decoder);
      try{await decoder.ready();}catch(error){decoder.dispose();throw error;}finally{pendingDecoders.delete(decoder);}
      if(disposed||ticket!==playGeneration){decoder.dispose();return {canceled:true};}
    }
    audio||=require('./music-stream.cjs').createMusicStream({fetchImpl:(url,init)=>network().fetch(url,init)});
    let audioURL;
    try{audioURL=audio.prepare(result.url||result.audioURL,{decoder});streamProvider=song.source;}catch(error){decoder?.dispose();throw error;}
    ensure().registerExternalPlayback?.(song);
    return {song,audioURL,source:song.source,playable:true,trial,quality:result.quality||null,qualityLabel:(String(result.qualityLabel||'')+(trial?' · 试听':'')).slice(0,80),
      qualityOptions:Array.isArray(result.qualityOptions)?result.qualityOptions.slice(0,12).map(item=>({id:String(item.id||'').slice(0,40),label:String(item.label||'').slice(0,80),short:String(item.short||item.shortLabel||'').slice(0,16),description:String(item.description||'').slice(0,160)})):[],
      bitrate:Math.max(0,Number(result.bitrate)||0),requestedQuality:result.requestedQuality||null,degraded:result.degraded===true};
  }
  async function sourceOptions(){
    const sources=await Promise.all(['qq','kugou','qishui'].map(async provider=>{
      try{
        let status=await platformLogin().status({provider});
        if(!status.apiConnected&&status.sessionSaved){await platformLogin().request({provider,action:'profile'});status=await platformLogin().status({provider});}
        return {id:provider,available:status.apiConnected===true,reason:status.apiConnected?'':'请先在账号面板连接并验证'};
      }catch{return {id:provider,available:false,reason:'账号尚未验证或平台暂不可用'};}
    }));
    return {sources:[{id:'netease',available:true},...sources]};
  }
  async function switchSource(payload,ticket){
    const provider=payload.provider;
    if(!['netease','qq','kugou','qishui'].includes(provider))throw new Error('该平台的播放接口尚未接通');
    const target=require('./music/catalog.cjs').song(payload.song);
    if(!target)throw new Error('当前歌曲信息无效');
    const query=[target.title,target.artist].join(' ');
    const results=provider==='netease'?await ensure().request('search',{query}):await platformRequest({provider,action:'search',query});
    if(disposed||ticket!==playGeneration)return {canceled:true};
    const matched=require('./music/song-match.cjs').matchSong(target,results.songs);
    if(!matched)throw new Error('此来源没有匹配到同名、同歌手与时长的歌曲');
    if(provider!=='netease')return providerRequest({provider,action:'play',id:matched.id,song:matched,position:payload.position,autoplay:payload.autoplay},ticket);
    const result=await ensure().request('play',{id:matched.id,source:'netease'});
    if(disposed||ticket!==playGeneration)return {canceled:true};
    audio||=require('./music-stream.cjs').createMusicStream({fetchImpl:(url,init)=>network().fetch(url,init)});
    streamProvider='netease';return {...result,audioURL:audio.prepare(result.audioURL)};
  }
  ipcMain.handle('pulse:music',async(event,action,payload={})=>{
    if(!isDashboard(event))throw new Error('Untrusted music caller');
    if(!['providerState','selectProvider','sourceOptions','switchSource','platformLogin','platformStatus','platformLogout','platformBounds','platformClose','platformRequest','playbackState','bootstrap','beginQR','checkQR','cancelQR','logout','home','discovery', 'deck','search','playlist','userPlaylists','playlistAdd','visualSettings','memoryStatus','memoryPreferences','memoryTrim','play','like','comments','lyrics','playbackOptions','listening','historyProgress','preferences','deactivate','stopAudio'].includes(action))return {error:'无效的音乐操作'};
    if(disposed)return {error:'音乐模块已关闭'};
    // Do not load the service merely because a page is being released.
    if(action==='playbackState')return {state:payload.state!==undefined?playbackStore().save(payload.state):playbackStore().get()};
    if(['cancelQR','deactivate'].includes(action)&&!service)return {canceled:true};
    if(action==='stopAudio'){playGeneration++;cancelDecoders();audio?.stop();streamProvider=playProvider=null;return {stopped:true};}
    if(action==='logout'&&playProvider==='netease')playGeneration++;
    const isPlay=action==='play'||action==='switchSource'||action==='platformRequest'&&payload.action==='play';
    if(isPlay){cancelDecoders();pendingPlays++;}
    if(isPlay)playProvider=action==='switchSource'||action==='platformRequest'?payload.provider:require('./music/provider-song.cjs').providerKey(payload.id)?.provider||payload.source||'netease';
    const ticket=isPlay?++playGeneration:playGeneration;
    try{
      if(['like','playlistAdd'].includes(action)){const owner=require('./music/provider-song.cjs').providerKey(payload.id)?.provider||'netease';if(payload.source&&payload.source!==owner)throw new Error('歌曲与收藏平台不匹配');}
      if(action==='providerState')return await providerWorkspace().state();
      if(action==='selectProvider')return await providerWorkspace().select(payload);
      if(action==='userPlaylists'&&payload.source){if(payload.source==='netease')return await ensure().request(action,payload);if(['qq','kugou','qishui'].includes(payload.source))return await providerRequest({provider:payload.source,action:'playlists',offset:payload.offset,songId:payload.songId},ticket);throw new Error('无效的歌单来源');}
      if(['home','deck','search','discovery','userPlaylists'].includes(action))return await providerWorkspace().request(action,payload);
      if(action==='sourceOptions')return await sourceOptions();
      if(action==='switchSource')return await switchSource(payload,ticket);
      if(action==='platformLogin')return await platformLogin().open(payload);
      if(action==='platformStatus')return await platformStatus(payload);
      if(action==='platformLogout'){if(playProvider===payload.provider){playGeneration++;if(payload.provider==='qishui')cancelDecoders();}if(streamProvider===payload.provider){audio?.stop();streamProvider=null;}const result=await platformLogin().logout(payload);workspace?.invalidate(payload.provider);return result;}
      if(action==='platformBounds')return platformLogin().setBounds(payload);
      if(action==='platformClose')return platformLogin().close(payload);
      if(action==='platformRequest'){if(['like','playlistAdd'].includes(payload.action)&&require('./music/provider-song.cjs').providerKey(payload.id)?.provider!==payload.provider)throw new Error('歌曲与收藏平台不匹配');return await providerRequest(payload,ticket);}
      const playlist=action==='playlist'&&/^(qq|kugou|qishui):([A-Za-z0-9_-]{1,96})$/.exec(String(payload.id||''));
      const foreign=playlist?{provider:playlist[1]}:require('./music/provider-song.cjs').providerKey(payload.id);
      if(foreign&&['play','lyrics','playlist','comments','like','playlistAdd','playbackOptions'].includes(action)){
        if(action==='playlistAdd')throw new Error(({qq:'QQ 音乐',kugou:'酷狗音乐',qishui:'汽水音乐'})[foreign.provider]+'的自选歌单写入尚未接通，本次没有修改歌单');
        if(!['play','lyrics','playlist','playbackOptions','like','playlistAdd'].includes(action))throw new Error('此音乐平台暂未提供该操作');
        if(payload.source&&payload.source!==foreign.provider)throw new Error('歌曲与音乐平台不匹配');
        return await providerRequest({...payload,provider:foreign.provider,action},ticket);
      }
      if(['memoryStatus','memoryPreferences','memoryTrim'].includes(action))return await visual().request(action,payload);
      const result=await ensure().request(action,payload);
      if(action==='play'&&result.audioURL){
        if(disposed||ticket!==playGeneration)return {canceled:true};
        audio||=require('./music-stream.cjs').createMusicStream({fetchImpl:(url,init)=>network().fetch(url,init)});
        streamProvider='netease';return {...result,audioURL:audio.prepare(result.audioURL)};
      }
      if(action==='logout'){workspace?.invalidate('netease');if(streamProvider==='netease'){audio?.stop();streamProvider=null;}}
      return result;
    }catch(error){return {error:String(error?.message||'音乐账号请求失败').slice(0,240)};}finally{if(isPlay)pendingPlays--;}
  });
  const flushPlayback=(event,value)=>{if(!isDashboard(event)||disposed){event.returnValue={error:'Untrusted playback state'};return;}try{playbackStore().save(value);event.returnValue={saved:true};}catch{event.returnValue={error:'无法保存播放进度'};}};ipcMain.on?.('pulse:flush-music-playback',flushPlayback);
  protocol.handle('pulse-music-image',request=>images.handle(request));
  protocol.handle('pulse-music-audio',request=>audio?audio.handle(request):new Response(null,{status:404}));
  protocol.handle('pulse-visual-media',request=>visual().handle(request));
  return {
    hasPlayback:()=>!disposed&&(pendingPlays>0||audio?.getStatus().prepared===true),
    background(){platforms?.close?.();Promise.resolve().then(()=>service?.request('cancelQR',{})).catch(()=>{});},
    cancel(){cancelDecoders();streamProvider=null;platforms?.close?.();playGeneration++;audio?.stop();Promise.resolve().then(()=>service?.request('cancelQR',{})).catch(()=>{});Promise.resolve().then(()=>service?.request('deactivate',{})).catch(()=>{});},
    getStatus:()=>({loaded:!!service,state:service?.getState(),...images.getStatus(),audio:audio?.getStatus()}),
    async dispose(){if(disposed)return;disposed=true;cancelDecoders();streamProvider=null;playGeneration++;audio?.dispose();await workspace?.dispose();images.dispose();ipcMain.removeHandler('pulse:music');ipcMain.removeListener?.('pulse:flush-music-playback',flushPlayback);protocol.unhandle('pulse-music-image');protocol.unhandle('pulse-music-audio');protocol.unhandle('pulse-visual-media');await platforms?.dispose();await visuals?.dispose();await service?.dispose();await apiSession?.closeAllConnections();}
  };
}
module.exports={installMusicBridge};
