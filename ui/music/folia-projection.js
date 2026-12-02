/* Sonara owns playback and visibility. Only the visible lyrics page loads Folia. */
(function(host, factory) {
  const adapter = factory(typeof module === 'object' && module.exports ? require('./lyric-motion.js') : host.PulseLyricMotion);
  if (typeof module === 'object' && module.exports) module.exports = adapter;
  else host.PulseImmersiveProjection = adapter;
})(typeof window === 'object' ? window : globalThis, function(motion) {
  'use strict';
  const bundles = new WeakMap();
  function load(document) {
    if (document.defaultView.FoliaLuminous) return Promise.resolve(document.defaultView.FoliaLuminous);
    if (!bundles.has(document)) {
      const script = document.createElement('script');
      script.src = new URL('music/folia/luminous.js', document.baseURI).href;
      bundles.set(document, new Promise((resolve, reject) => {
        script.onload = () => {script.remove();resolve(document.defaultView.FoliaLuminous);};
        script.onerror = () => {script.remove();bundles.delete(document);reject(new Error('流光歌词组件加载失败'));};
        document.head.append(script);
      }));
    }
    return bundles.get(document);
  }
  function create(options) {
    const {root,getSettings,onNotice} = options, doc = root.ownerDocument, view = doc.defaultView;
    const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    let open=false, obscured=false, dead=false, engine=null, classic=null, frame=null, generation=0;
    let audio=null, rows=[], position=0, style='', failed=false;
    function stop() { if(frame!==null)view.cancelAnimationFrame(frame);frame=null; }
    function clock() {return audio?.getAttribute('src') ? Math.max(0,audio.currentTime || 0) : position;}
    function animate() {frame=null;engine?.time(clock());if(engine && audio?.getAttribute('src') && !audio.paused && !audio.ended)frame=view.requestAnimationFrame(animate);}
    function syncTime() {stop();if(engine)animate();}
    function release() {
      generation++;stop();engine?.dispose();engine=null;classic?.dispose();classic=null;
      style='';root.classList.remove('folia-viewport');
    }
    function configure() {
      if(!engine)return;
      const s=getSettings(), css=view.getComputedStyle(root);
      const variable=(name,fallback)=>css.getPropertyValue(name).trim() || fallback;
      engine.configure(s,{
        text:s.lyricColorMode==='custom'?s.lyricColor:variable('--visual-text','#ffffff'),
        highlight:s.lyricHighlightMode==='custom'?s.lyricHighlightColor:variable('--accent','#ffe987'),
        background:variable('--bg','#151922')
      }, reduced?.matches===true);
    }
    function update() {
      const s=getSettings();
      const desired=dead||!open||obscured||doc.hidden||s.lyricMode==='off'?'':s.lyricRenderer==='original'||failed?'original':'folia';
      if(desired===style){if(classic)classic.updateSettings();else configure();return;}
      release();
      style=desired;
      if(style==='original') {
        classic=motion.create(options);classic.attachAudio(audio);classic.setLines(rows);classic.time(position);classic.activate();return;
      }
      if(style!=='folia')return;
      const ticket=generation;
      root.classList.add('folia-viewport');
      load(doc).then(module=>{
        if(ticket!==generation || dead)return;
        engine=module.mount(root);configure();engine.time(clock());engine.setLines(rows);syncTime();
      }).catch(err=>{
        if(ticket!==generation||dead)return;
        failed=true;onNotice?.(err.message);update();
      });
    }
    const events=['playing','pause','ended','timeupdate','seeking','seeked','loadedmetadata'];
    function attachAudio(next) {
      for(const name of events)audio?.removeEventListener(name,syncTime);
      audio=next;
      for(const name of events)audio?.addEventListener(name,syncTime);
      classic?.attachAudio(audio);syncTime();
    }
    doc.addEventListener('visibilitychange',update);
    reduced?.addEventListener('change',update);
    return {
      setLines(value){rows=value;classic?.setLines(rows);engine?.setLines(rows);},
      time(value){position=value;classic?.time(value);engine?.time(clock());},
      activate(){open=true;update();},deactivate(){open=false;failed=false;update();},
      setObscured(value){obscured=value;update();},updateSettings:update,attachAudio,
      getState(){return classic?.getState() || {renderer:style,ready:!!engine,position,active:open,pendingFrame:frame!==null};},
      dispose(){dead=true;release();attachAudio(null);doc.removeEventListener('visibilitychange',update);reduced?.removeEventListener('change',update);}
    };
  }
  return {create};
});