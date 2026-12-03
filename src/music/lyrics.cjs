'use strict';
// Bounded LRC / native YRC projection. Native word timestamps are never
// inferred from ordinary LRC text. YRC timing normalization is adapted from
// MineRadio 06-lyrics/00-lyrics-fetch-parse.js (GPL-3.0, see notices).
function isLyricText(value){
  const text=String(value||'').trim();
  if(!text||/^(?:纯音乐[，,、\s]*(?:请欣赏)?|instrumental|no lyrics)$/i.test(text))return false;
  if(/^\{/.test(text)){
    try{const data=JSON.parse(text);if(data&&typeof data==='object'&&(Array.isArray(data.c)||Object.hasOwn(data,'t')||Object.hasOwn(data,'tx')))return false;}catch{}
    // Some older clients have already stripped JSON arrays as if they were
    // LRC tags. Do not render those damaged metadata fragments as a verse.
    if(/^\{\s*["']?(?:c|t|tx)["']?\s*(?::[\s\S]*)?\}$/i.test(text))return false;
  }
  return true;
}
function lyricText(row){
  const timed=row.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g,'').trim();
  if(!isLyricText(timed))return '';
  const text=timed.replace(/\[[^\]]*\]/g,'').trim().slice(0,500);
  return isLyricText(text)?text:'';
}
// Enhanced LRC supplies absolute timestamps before the fragments they introduce.
function enhancedLine(value, lineTime) {
  const pattern = /<(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?>/g;
  const markers = Array.from(value.matchAll(pattern));
  if (!markers.length) return null;
  let text = value.slice(0, markers[0].index);
  let previous = -1;
  const fragments = [];
  for (const [index, marker] of markers.entries()) {
    const time = Number(marker[1])*60 + Number(marker[2]) + Number('0.'+(marker[3]||'0'));
    if (time < previous) return {text:value.replace(pattern,'')};
    previous = time;
    const from = text.length;
    text += value.slice(marker.index + marker[0].length, markers[index+1]?.index);
    fragments.push({time, c0:from, c1:text.length});
  }
  const leading = text.length - text.trimStart().length;
  text = text.trim().slice(0,500);
  return {text, timed:fragments.map(word=>({...word, offset:word.time-lineTime,
    c0:Math.max(0,word.c0-leading), c1:Math.min(text.length,word.c1-leading)}))};
}

function parseNative(value,format) {
  const lines=[];
  let wordBudget=12000;
  for(const row of String(value||'').slice(0,256000).replace(/^\uFEFF/,'').split(/\r?\n/).slice(0,1600)){
    const match=/^\s*\[(\d+),(\d+)\](.*)$/.exec(row);
    if(!match)continue;
    const start=Number(match[1]),duration=Number(match[2]);
    if(start>86400000||duration>86400000)continue;
    const content=match[3], suffix=format==='qrc';
    const pattern=format==='krc'?/<(\d+),(\d+),\d+>/g:suffix?/\((\d+),(\d+)\)/g:/\((\d+),(\d+),\d+\)/g;
    const tokens=[...content.matchAll(pattern)].slice(0,200);
    // A relative variant of YRC exists. Pick one clock for the entire
    // line, including words whose offsets exceed its absolute start.
    const first=Number(tokens[0]?.[1]);
    const relative=format==='krc'||format==='yrc'&&first<start-100&&
      tokens.every(token=>Number(token[1])+Number(token[2])<=duration+1000);
    let text=suffix?'':content.slice(0,tokens[0]?.index);
    let cursor=0;
    let previous=-1;
    const words=[];
    for (const [index,token] of tokens.entries()) {
      if(wordBudget<=0||text.length>=500)break;
      const after=token.index+token[0].length;
      const part=(suffix?content.slice(cursor,token.index):content.slice(after,tokens[index+1]?.index))
        .replace(/[\x00-\x1f\x7f]/g,' ').slice(0,500-text.length);
      cursor=after;
      if(!part)continue;
      const time=Number(token[1])+(relative?start:0), length=Number(token[2]);
      const c0=text.length;
      text+=part;
      if(time<previous||time>86400000||length>86400000)continue;
      words.push({time:time/1000,duration:length/1000,c0,c1:text.length});
      previous=time;wordBudget--;
    }
    if(suffix)text+=content.slice(cursor, cursor+Math.max(0,500-text.length));
    const leading=text.length-text.trimStart().length;
    text=text.trim().slice(0,500);
    if(!isLyricText(text))continue;
    const bounded=words.map(word=>{
      const c0=Math.max(0,word.c0-leading), c1=Math.min(text.length,word.c1-leading);
      return {...word,c0,c1,text:text.slice(c0,c1)};
    }).filter(word=>word.c1>word.c0);
    lines.push({time:start/1000,duration:duration/1000,text,...(bounded.length?{words:bounded}:{})});
    if(lines.length>=1200)break;
  }
  return lines.sort((a,b)=>a.time-b.time);
}

function parseLyrics(body={}){
  const raw=String(body.lrc?.lyric||'').slice(0,100000),translation=String(body.tlyric?.lyric||'').slice(0,100000);
  function parse(value){
    const lines=[];let offset=0;
    const match=/\[offset:([+-]?\d+)\]/i.exec(value);if(match)offset=Math.max(-30000,Math.min(30000,Number(match[1])))/1000;
    for(const row of value.split(/\r?\n/).slice(0,1600)){
      const stamps=[...row.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
      const content=lyricText(row);if(!content)continue;
      const first=stamps[0];
      const start=first?Number(first[1])*60+Number(first[2])+Number('0.'+(first[3]||'0')):0;
      const enhanced=content.includes('<')?enhancedLine(content,start):null;
      const text=enhanced?enhanced.text:content;if(!isLyricText(text))continue;
      for(const stamp of stamps){const time=Number(stamp[1])*60+Number(stamp[2])+Number('0.'+(stamp[3]||'0'))+offset;if(time>=0&&time<=86400)lines.push({time,text,...(enhanced?.timed?{markers:enhanced.timed}:{})});}
      if(lines.length>=1200)break;
    }
    lines.sort((a,b)=>a.time-b.time);
    for(const [i,line] of lines.entries()) {
      if(!line.markers)continue;
      const end=lines[i+1]?.time ?? line.time+5;
      const markers=line.markers;delete line.markers;
      const words=markers.slice(0,200).map((m,j)=>{
        const time=Math.max(0,line.time+m.offset);
        const finish=markers[j+1]?line.time+markers[j+1].offset:end;
        return {time,duration:Math.max(0,finish-time),c0:m.c0,c1:m.c1,text:line.text.slice(m.c0,m.c1)};
      }).filter(w=>w.text&&w.time<=86400);
      if(words.length)line.words=words;
    }
    return lines.slice(0,1200);
  }
  const fallback=parse(raw);
  const tracks = [
    ['yrc',body.yrc?.lyric], ['qrc',body.qrc?.lyric], ['krc',body.krc?.lyric],
    ['yrc',body.klyric?.lyric],
  ].filter(([,text])=>text);
  let lines=fallback;
  let timingSource=fallback.some(line=>line.words?.length)?'enhanced-lrc-word':fallback.length?'lrc-line':'unsynced';
  for (const [format,text] of tracks) {
    const native=parseNative(text,format);
    if (native.some(line=>line.words?.length)) {
      lines=native;
      timingSource=format+'-word';
      break;
    }
    if (!lines.length && native.length) {
      lines=native;
      timingSource=format+'-line';
    }
  }
  const translatedLines=parse(translation||String(body.ytlrc?.lyric||'').slice(0,100000));
  for(const line of lines){const translated=translatedLines.find(value=>Math.abs(value.time-line.time)<.06);if(translated&&translated.text!==line.text)line.translation=translated.text;}
  const instrumental=body.nolyric===true||body.pureMusic===true;
  return {lines:instrumental?[]:lines,timingSource:instrumental?'unsynced':timingSource,instrumental,unsynced:instrumental||lines.length?'':raw.split(/\r?\n/).map(lyricText).filter(Boolean).join('\n').slice(0,12000)};
}
module.exports={parseLyrics,isLyricText};
