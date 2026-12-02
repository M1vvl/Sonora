import React from 'react';
import {createRoot} from 'react-dom/client';
import {motionValue, MotionConfig} from 'framer-motion';
import Classic from './upstream/components/visualizer/classic/Visualizer';
import {buildTimedWords, estimateLrcLineEndTime} from './upstream/utils/lyrics/estimatedLineTiming';
import {resolveThemeFontStack} from './upstream/utils/fontStacks';

export function makeLines(rows) {
  return rows.map((row, i) => {
    const startTime = row.time;
    const endTime = row.duration > 0 ? startTime + row.duration :
      estimateLrcLineEndTime(row.text,startTime,rows[i+1]?.time);
    const words = row.words?.length ? row.words.map(word => ({
      text: row.text.slice(word.c0,word.c1), startTime: word.time, endTime: word.time + word.duration
    })) : buildTimedWords(row.text,startTime,endTime);
    return {startTime,endTime,fullText:row.text,translation:row.translation,words};
  });
}

export function mount(element) {
  const react = createRoot(element);
  const clock = motionValue(0);
  let lines = [], rawRows, activeIndex = -2, prefs, theme, untimed = false, reduced = false;
  function lineAt(seconds) {
    let lo = 0, hi = lines.length;
    while(lo < hi) {
      const mid = (lo + hi) >>> 1;
      if(lines[mid].startTime <= seconds) lo = mid+1; else hi = mid;
    }
    const i = lo - 1;
    return i >= 0 && seconds < lines[i].endTime ? i : -1;
  }
  function paint() {
    if (!prefs || !rawRows) return;
    if(untimed) {
      react.render(<div tabIndex={0} className="folia-plain" aria-label="歌词">{rawRows.map((row,i)=><p key={i}>{row.text}</p>)}</div>);
      return;
    }
    const tuning = reduced ? {enableWordRotation:false,breathingFloatMultiplier:0} : undefined;
    react.render(<MotionConfig reducedMotion={reduced?'always':'user'}><div className="folia-shell" style={{fontFamily:resolveThemeFontStack(theme)}}>
      <Classic lines={lines} currentTime={clock} currentLineIndex={activeIndex}
        theme={theme} classicTuning={tuning} lyricsFontScale={prefs.fontSize/20}
        subtitleFontScale={prefs.translationSize/.65} subtitleOverlayOpacity={prefs.translationOpacity}
        subtitleOverlayBackground={false} subtitleUpcomingLyricsBlur={false}
        hideTranslationSubtitle={prefs.translationMode==='off'} />
    </div></MotionConfig>);
  }
  return {
    setLines(rows) {
      rawRows = rows;
      untimed = !!rows.length && rows.every(row=>row.time===86400);
      lines = untimed ? [] : makeLines(rows);
      activeIndex = lineAt(clock.get()); paint();
    },
    configure(settings, colors, quiet) {
      prefs = settings; reduced = quiet || !prefs.lyricMotion;
      theme = {primaryColor:colors.text,secondaryColor:colors.text,accentColor:colors.highlight,
        backgroundColor:colors.background,fontStyle:prefs.fontFamily==='serif'?'serif':prefs.fontFamily==='mono'?'mono':'sans',
        fontWeight:prefs.fontWeight,animationIntensity:reduced?'calm':'normal',wordColors:[]};
      paint();
    },
    time(seconds) {
      clock.set(seconds);
      const index = lineAt(seconds);
      if (index!==activeIndex) {activeIndex=index;paint();}
    },
    dispose() {react.unmount();clock.destroy();}
  };
}
