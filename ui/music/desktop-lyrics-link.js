window.SonaraDesktopLyrics={
  connect({view,player,lyrics,imageURL,onChange,onNotice}){
    const bridge=view.pulse,audio=player.getAudio();
    let active=false,timer=null,analysis=null,unsubscribe=null,busy=false;
    const prefs=view.SonaraDesktopLyricsSettings.create(view,value=>{
      if(active)bridge.updateDesktopLyrics({settings:value});
    },onNotice);
    const events=['playing','pause','seeked','waiting','ended','loadedmetadata','ratechange','emptied'];
    function frame(){
      const playing=!audio.paused&&!audio.ended&&!audio.seeking&&audio.readyState>=3;
      const packet={time:audio.currentTime||0,duration:player.getState().duration,rate:playing?audio.playbackRate:0};
      if(playing){analysis?.ensure();packet.bins=analysis?.sample().bins;}
      bridge.updateDesktopLyrics(packet);
      view.clearTimeout(timer);
      if(playing)timer=view.setTimeout(frame,100);
    }
    function track(){
      const song=player.getSong();
      bridge.updateDesktopLyrics({song:song?{id:song.id,title:song.title,artist:song.artist,coverURL:imageURL(song.coverURL||'')}:null,lines:lyrics.getLines()});
      frame();
    }
    function enable(value){
      if(active===value)return;
      active=value;onChange(active);
      if(active){
        analysis=view.PulseMusicAudioAnalysis?.acquire(audio);
        unsubscribe=lyrics.subscribe(event=>{if(event.type==='lines')track();});
        for(const event of events)audio.addEventListener(event,frame);
        bridge.updateDesktopLyrics({settings:prefs.get()});
        track();
      }else{
        for(const event of events)audio.removeEventListener(event,frame);
        unsubscribe?.();analysis?.release();analysis=null;view.clearTimeout(timer);
      }
    }
    const off=bridge?.onDesktopLyrics?.(enable);
    return {settings:anchor=>prefs.open(anchor),async toggle(){
      if(busy)return;
      busy=true;
      try{await bridge.toggleDesktopLyrics();}catch{onNotice('桌面歌词窗口打开失败');}finally{busy=false;}
    },dispose(){if(active)bridge.toggleDesktopLyrics().catch(()=>{});enable(false);prefs.dispose();off?.();}};
  }
};
