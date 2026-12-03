/* Sonara owns playback and visibility. Only the visible lyrics page loads Folia. */
(function(host, factory) {
  const common = typeof module === 'object' && module.exports;
  const adapter = factory(common ? require('./lyric-motion.js') : host.PulseLyricMotion,
    common ? require('./audio-analysis.js') : host.PulseMusicAudioAnalysis);
  if (typeof module === 'object' && module.exports) module.exports = adapter;
  else host.PulseImmersiveProjection = adapter;
})(typeof window === 'object' ? window : globalThis, function(motion, analysis) {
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
  function createClock(outputDelay = analysis?.outputDelay) {
    let time = NaN, previousRaw = NaN, previousFrame = NaN, frameLength = 1000 / 60;
    return {
      reset() { time = previousRaw = previousFrame = NaN; },
      read(audio, fallback, now, frameStamp, {snap = false, stalled = false} = {}) {
        if (!audio?.getAttribute('src')) return fallback;
        const raw = Math.max(0, audio.currentTime || 0);
        if (snap || audio.seeking || raw < previousRaw - .1) {
          previousRaw = time = raw;
          return time;
        }
        previousRaw = raw;
        if (audio.ended) return (time = raw);
        if (stalled || audio.paused || audio.readyState < 3) return Number.isFinite(time) ? time : (time = raw);
        if (Number.isFinite(frameStamp)) {
          const elapsed = frameStamp - previousFrame;
          if (elapsed >= 4 && elapsed <= 34) frameLength += (elapsed - frameLength) * .2;
          previousFrame = frameStamp;
        }
        // The sample will be presented at the next paint. A shared Web Audio
        // graph can also have audio already queued for the physical device.
        const lead = frameLength / 2000;
        const projected = raw + (lead - (outputDelay?.(audio, now) || 0)) * audio.playbackRate;
        const duration = Number.isFinite(audio.duration) ? audio.duration : Infinity;
        time = Math.max(Number.isFinite(time) ? time : 0, Math.min(duration, projected));
        return time;
      }
    };
  }
  function create(options) {
    const {root,getSettings,onNotice} = options, doc = root.ownerDocument, view = doc.defaultView;
    const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    let open=false, obscured=false, dead=false, engine=null, classic=null, frame=null, generation=0;
    let audio=null, rows=[], position=0, style='', failed=false, stalled=false;
    const clock = createClock();
    let meter=null;
    function stop() { if(frame!==null)view.cancelAnimationFrame(frame);frame=null; }
    function hasMedia() { return Boolean(audio?.getAttribute('src')); }
    function sync(frameStamp, snap = false) {
      if (!engine) return;
      engine.setPaused?.(!audio || audio.paused || stalled || audio.ended);
      if(style!=='folia' && audio && !audio.paused && audio.ownerDocument){
        if(!meter){meter=analysis.acquire(audio);meter.ensure();meter.resume();}
        engine.audio(meter.sample(view.performance.now()).bins);
      }
      engine.time(clock.read(audio, position, view.performance.now(), frameStamp, {snap, stalled}), snap);
    }
    function schedule() {
      if (engine && rows.length && frame === null && hasMedia() && !stalled && !audio.paused && !audio.ended) {
        frame=view.requestAnimationFrame(animate);
      }
    }
    function animate(frameStamp) {
      frame=null;
      sync(frameStamp);
      schedule();
    }
    function onMedia(event) {
      const name = event.type;
      const snap = ['seeking','seeked','emptied','loadedmetadata'].includes(name);
      if (name === 'waiting' || name === 'emptied') stalled = true;
      else if (snap || name === 'playing' || name === 'canplay') stalled = false;
      if (snap) clock.reset();
      if (stalled || audio.paused || audio.ended) stop();
      if (snap || frame === null) sync(undefined,snap);
      schedule();
    }
    function release() {
      meter?.release();meter=null;generation++;stop();clock.reset();engine?.dispose();engine=null;classic?.dispose();classic=null;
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
      }, reduced?.matches===true, options.getSong?.() || {});
    }
    function update() {
      const s=getSettings();
      const desired=dead||!open||obscured||doc.hidden||s.lyricMode==='off'?'':failed?'fallback':s.lyricRenderer||'folia';
      if(desired===style){if(classic)classic.updateSettings();else configure();return;}
      release();
      style=desired;
      if(style==='fallback') {
        classic=motion.create(options);classic.attachAudio(audio);classic.setLines(rows);classic.time(position);classic.activate();return;
      }
      if(!style)return;
      const ticket=generation;
      root.classList.add('folia-viewport');
      load(doc).then(module=>{
        if(ticket!==generation || dead)return;
        engine=module.mount(root,options.onSeek);configure();sync();engine.setLines(rows);schedule();
      }).catch(err=>{
        if(ticket!==generation||dead)return;
        failed=true;onNotice?.(err.message);update();
      });
    }
    const events=['playing','pause','ended','timeupdate','seeking','seeked','loadedmetadata','waiting','canplay','emptied','ratechange'];
    function attachAudio(next) {
      if (audio === next) return;
      meter?.release();meter=null;
      stop();clock.reset();stalled=false;
      for(const name of events)audio?.removeEventListener(name,onMedia);
      audio=next;
      for(const name of events)audio?.addEventListener(name,onMedia);
      classic?.attachAudio(audio);sync(undefined,true);schedule();
    }
    doc.addEventListener('visibilitychange',update);
    reduced?.addEventListener('change',update);
    return {
      setLines(value){
        rows=value;classic?.setLines(rows);engine?.setLines(rows);
        if (!rows.length) stop();
        schedule();
      },
      time(value){
        position=value;classic?.time(value);
        if (!hasMedia()) sync();
      },
      activate(){open=true;update();},deactivate(){open=false;failed=false;update();},
      setObscured(value){obscured=value;update();},updateSettings:update,attachAudio,
      getState(){return classic?.getState() || {renderer:style,ready:!!engine,position,active:open,pendingFrame:frame!==null};},
      dispose(){dead=true;release();attachAudio(null);doc.removeEventListener('visibilitychange',update);reduced?.removeEventListener('change',update);}
    };
  }
  return {create,createClock,load};
});