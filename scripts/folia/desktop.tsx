import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {motionValue} from 'framer-motion';
import i18next from 'i18next';
import {initReactI18next} from 'react-i18next';
import {renderers} from './renderers';
import {DEFAULT_CADENZA_TUNING,DEFAULT_MONET_TUNING,DEFAULT_CLADDAGH_TUNING} from './upstream/types';
import {generateBuiltinDualTheme} from './upstream/utils/builtinTheme/generateBuiltinDualTheme';
import {extractColors} from './upstream/utils/colorExtractor';
import {makeLines,boundaryAt,signals} from './playback';

i18next.use(initReactI18next).init({lng:'zh',returnEmptyString:true,resources:{zh:{translation:{ui:{waitingForMusic:''}}}}});
const root=createRoot(document.querySelector('main')),clock=motionValue(0),meter=signals();
const info=document.querySelector('aside'),cover=info.querySelector('img'),bar=info.querySelector('progress');
const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
let rows=[],song=null,theme=generateBuiltinDualTheme({}).dark,themeKey='',line=-2,recent=-2;
let renderer='folia',customPalette=null;
let fontScale=1,showTranslation=true;
let time=0,stamp=0,rate=0,duration=0,frame=0,lastSecond=-1,untimed=false;
function paint(){
  if(!song||!rows.length||untimed){root.render(untimed&&song?<div className="folia-plain">{rows.map((row,i)=><p key={i}>{row.fullText}</p>)}</div>:null);return;}
  const colors=customPalette?{...theme,...customPalette}:theme;
  const Visualizer=renderers[renderer]||renderers.folia;
  root.render(<Visualizer key={themeKey+colors.accentColor} lines={rows} currentLineIndex={line} currentTime={clock}
    paused={!rate} lyricsFontScale={fontScale} subtitleFontScale={1}
    cadenzaTuning={{...DEFAULT_CADENZA_TUNING,fontScale:DEFAULT_CADENZA_TUNING.fontScale*fontScale}}
    monetTuning={{...DEFAULT_MONET_TUNING,showAudioVisualization:false,fontScale:DEFAULT_MONET_TUNING.fontScale*fontScale}}
    claddaghTuning={{...DEFAULT_CLADDAGH_TUNING,showTranslation:showTranslation&&DEFAULT_CLADDAGH_TUNING.showTranslation}} theme={colors} subtitleTheme={colors} audioPower={meter.audioPower} audioBands={meter.audioBands}
    coverUrl={song.coverURL} songTitle={song.title} songArtist={song.artist} seed={String(song.id)}
    hideTranslationSubtitle={!showTranslation} isPlayerChromeHidden/>);
}
function tick(){
  frame=0;
  const seconds=Math.max(0,Math.min(duration||Infinity,time+rate*(performance.now()-stamp)/1000));
  const index=boundaryAt(rows,seconds,row=>row.startTime);
  const active=index>=0&&seconds<rows[index].endTime?index:-1;
  clock.set(seconds);
  if(active!==line||index!==recent){line=active;recent=index;flushSync(paint);}
  bar.value=duration?seconds/duration:0;
  if(Math.floor(seconds)!==lastSecond){lastSecond=Math.floor(seconds);info.querySelector('time').textContent=format(seconds)+' / '+format(duration);}
  if(rate&&song)frame=requestAnimationFrame(tick);
}
window.desktopLyrics.listen(packet=>{
  if(packet.settings){
    const {scale,opacity,placement,showInfo}=packet.settings;
    customPalette=packet.settings.customColors?{
      primaryColor:packet.settings.textColor,accentColor:packet.settings.highlightColor,
      secondaryColor:packet.settings.translationColor,wordColors:[]
    }:null;
    document.querySelector('main').style.color=customPalette?.primaryColor||'';
    renderer=packet.settings.renderer||'folia';
    fontScale=scale/100;
    showTranslation=packet.settings.showTranslation!==false;
    document.body.style.opacity=String(opacity/100);
    document.body.dataset.placement=placement;
    document.body.classList.toggle('hide-song-info',!showInfo);
    document.querySelector('main').style.setProperty('--plain-scale',String(fontScale));
    paint();return;
  }
  if('song' in packet){
    song=packet.song;
    rows=makeLines(packet.lines||[]);untimed=!!packet.lines?.length&&packet.lines.every(row=>row.time===86400);
    info.hidden=!song;info.querySelector('strong').textContent=song?.title||'';info.querySelector('small').textContent=song?.artist||'';
    const url=song?.coverURL||'';
    if(url){if(cover.getAttribute('src')!==url)cover.src=url;}else cover.removeAttribute('src');
    cover.hidden=!url;cover.onerror=()=>{cover.hidden=true;};
    const key=JSON.stringify([song?.id,url]);
    if(key!==themeKey){
      themeKey=key;
      (url?extractColors(url,5):Promise.resolve([])).catch(()=>[]).then(colors=>{
        if(themeKey===key){theme=generateBuiltinDualTheme({coverColors:colors}).dark;paint();}
      });
    }
    line=recent=-2;
  }else{
    const wasPlaying=!!rate;time=packet.time;stamp=performance.now();rate=packet.rate;
    if(wasPlaying!==!!rate)paint();
    if(duration!==packet.duration)lastSecond=-1;
    duration=packet.duration||0;
    if(packet.bins)meter.update(packet.bins);
  }
  cancelAnimationFrame(frame);tick();
});
