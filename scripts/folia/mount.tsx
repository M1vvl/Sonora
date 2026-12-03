import React from 'react';
import i18next from 'i18next';
import {initReactI18next} from 'react-i18next';
i18next.use(initReactI18next).init({lng:'zh',returnEmptyString:true,resources:{zh:{translation:{
  ui:{waitingForMusic:'',reset:'重置'},
  options:{monetPortraitPositionHint:'调整封面位置',monetPortraitPositionEditing:'正在调整封面位置'}
}}},interpolation:{escapeValue:false}});
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {motionValue, MotionConfig} from 'framer-motion';
import {renderers} from './renderers';
import {resolveThemeFontStack} from './upstream/utils/fontStacks';
import {makeLines,boundaryAt,signals} from './playback';
export {makeLines};

import Latent from './upstream/components/visualizer/backgrounds/latent/LatentBackground';
import {DEFAULT_CADENZA_TUNING,DEFAULT_MONET_TUNING} from './upstream/types';
import {generateBuiltinDualTheme} from './upstream/utils/builtinTheme/generateBuiltinDualTheme';
import {extractColors} from './upstream/utils/colorExtractor';

// The background and lyric roots use the same Folia palette for the current cover.
let paletteUrl, palettePromise;
function themeForCover(url){
  if(url!==paletteUrl || !palettePromise){
    paletteUrl=url;
    palettePromise=(url?extractColors(url,5):Promise.resolve([]))
      .then(coverColors=>generateBuiltinDualTheme({coverColors}).dark);
  }
  return palettePromise;
}
function CoverTheme({url,overrides,children}){
  const [coverTheme,setTheme]=React.useState(null);
  React.useEffect(()=>{
    let active=true;
    themeForCover(url).then(theme=>{if(active)setTheme(theme);});
    return ()=>{active=false;};
  },[url]);
  return coverTheme ? children({...coverTheme,...overrides}) : null;
}
export function mountBackground(element){
  const root=createRoot(element), meters=signals();
  let lastCover,lastPaused,lastStatic;
  return {frame(cover,paused,quiet,signal){
    meters.update(signal.bins);
    if(cover===lastCover&&paused===lastPaused&&quiet===lastStatic)return;
    lastCover=cover;lastPaused=paused;lastStatic=quiet;
    root.render(<CoverTheme url={cover}>{theme=><Latent {...meters} coverUrl={cover} theme={theme} paused={paused} staticMode={quiet}/>}</CoverTheme>);
  },dispose(){root.unmount();}};
}
export function mount(element,onSeek) {
  const react = createRoot(element);
  const clock = motionValue(0), meters=signals();
  let track={},paused=true;
  let lines = [], rawRows, activeIndex = -2, recentIndex = -2, wordBoundary = -2, scene = 0;
  let prefs, theme, lastTime = 0, untimed = false, reduced = false;
  function changePosition(seconds, snap = false) {
    const prior = lastTime;
    lastTime = seconds;
    const index = boundaryAt(lines, seconds, line=>line.startTime);
    const active = index >= 0 && seconds < lines[index].endTime ? index : -1;
    const boundary = active >= 0 ? boundaryAt(lines[active].boundaries,seconds) : -1;
    const nextLine = active !== activeIndex || index !== recentIndex;
    if (!nextLine && wordBoundary === boundary) { clock.set(seconds); return; }
    if (nextLine && (snap || seconds < prior || seconds - prior > .45)) scene++;
    activeIndex = active;
    recentIndex = index;
    wordBoundary = boundary;
    // Flush only semantic changes. Word visibility reaches this paint even
    // when React's normal scheduler is busy with another part of the page.
    flushSync(()=>{
      clock.set(seconds);
      if (nextLine) paint();
    });
  }
  function paint() {
    if (!prefs || !rawRows) return;
    if(untimed) {
      react.render(<div tabIndex={0} className="folia-plain" aria-label="歌词">{rawRows.map((row,i)=><p key={i}>{row.text}</p>)}</div>);
      return;
    }
    const tuning = reduced ? {enableWordRotation:false,breathingFloatMultiplier:0} : undefined;
    react.render(<MotionConfig reducedMotion={reduced?'always':'user'}><div className="folia-shell" style={{fontFamily:resolveThemeFontStack(theme)}}>
      <CoverTheme url={track.coverURL} overrides={theme}>{theme=>React.createElement(renderers[prefs.lyricRenderer]||renderers.folia,{
        onLyricLineSeek:onSeek,paused,staticMode:reduced,key:scene,lines,currentTime:clock,currentLineIndex:activeIndex,theme,subtitleTheme:theme,...meters,
        coverUrl:track.coverURL,songTitle:track.title,songArtist:track.artist,songAlbum:track.album,seed:String(track.id||''),
        cadenzaTuning:{...DEFAULT_CADENZA_TUNING,fontScale:DEFAULT_CADENZA_TUNING.fontScale*prefs.fontSize/20},
        classicTuning:tuning,monetTuning:{...DEFAULT_MONET_TUNING,showAudioVisualization:false,fontScale:DEFAULT_MONET_TUNING.fontScale*prefs.fontSize/20},
        lyricsFontScale:prefs.fontSize/20,subtitleFontScale:prefs.translationSize/.65,
        subtitleOverlayOpacity:prefs.translationOpacity,showSubtitleTranslation:prefs.translationMode!=='off',
        hideTranslationSubtitle:prefs.translationMode==='off'
      })}</CoverTheme>
    </div></MotionConfig>);
  }
  return {
    setLines(rows) {
      rawRows = rows;
      untimed = !!rows.length && rows.every(row=>row.time===86400);
      lines = untimed ? [] : makeLines(rows);
      activeIndex = recentIndex = -2;
      changePosition(lastTime,true);
    },
    configure(settings, colors, quiet, song={}) {
      track=song;
      prefs = settings; reduced = quiet;
      theme = {...(prefs.lyricColorMode==='custom'?{primaryColor:colors.text,secondaryColor:colors.text}:{}),
        ...(prefs.lyricHighlightMode==='custom'?{accentColor:colors.highlight}:{}),fontStyle:prefs.fontFamily==='serif'?'serif':prefs.fontFamily==='mono'?'mono':'sans',
        fontFamilyStack:prefs.fontFamily==='rounded'?['Arial Rounded MT Bold','YouYuan','ui-rounded']:undefined,fontWeight:prefs.fontWeight,animationIntensity:reduced?'calm':'normal',wordColors:[]};
      paint();
    },
    setPaused(value){if(paused!==value){paused=value;paint();}},
    audio:meters.update,
    time: changePosition,
    dispose() {react.unmount();clock.destroy();}
  };
}
