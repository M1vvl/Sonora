import {motionValue} from 'framer-motion';
import {buildTimedWords, estimateLrcLineEndTime} from './upstream/utils/lyrics/estimatedLineTiming';

import {attachInterludes} from './upstream/utils/lyrics/interludes';

export function makeLines(rows) {
  const cues = rows.map(row => {
    const words = [];
    let cursor = 0;
    let onset = Infinity;
    let wordEnd = 0;
    const timedWords = row.words || [];
    for (const [index,word] of timedWords.entries()) {
      if (word.c0 < cursor || word.c1 <= word.c0 || !Number.isFinite(word.time) || !Number.isFinite(word.duration) || word.duration < 0) continue;
      if (word.c0 > cursor) words.push({text:row.text.slice(cursor,word.c0), untimed:true});
      const start = word.time;
      const next = timedWords[index+1]?.time;
      const end = start + (word.duration || Math.max(0,Math.min(1/60,(next ?? Infinity)-start)));
      words.push({text:row.text.slice(word.c0,word.c1), startTime:start, endTime:end});
      onset = Math.min(onset,start);
      wordEnd = Math.max(wordEnd,end);
      cursor = word.c1;
    }
    if (words.length && cursor < row.text.length) words.push({text:row.text.slice(cursor), untimed:true});
    return {row, words, wordEnd, startTime:Number.isFinite(onset) ? onset : row.time};
  }).sort((a,b)=>a.startTime-b.startTime);
  const lines = cues.map(({row,words,wordEnd,startTime},i)=>{
    const nextStart = cues[i+1]?.startTime;
    const timing = words.length ? 'source' : 'estimated';
    const suppliedEnd = row.duration > 0 ? row.time + row.duration : 0;
    const endTime = timing === 'source'
      ? Math.min(nextStart ?? Infinity, Math.max(suppliedEnd,wordEnd))
      : suppliedEnd > startTime
        ? Math.min(nextStart ?? Infinity,suppliedEnd)
        : estimateLrcLineEndTime(row.text,startTime,nextStart);
    const timed = words.length ? words : buildTimedWords(row.text,startTime,endTime);
    return {startTime,endTime,fullText:row.text,translation:row.translation,words:timed,timing};
  });
  return attachInterludes(lines).map(line=>{
    const times=line.words.flatMap(word=>word.untimed ? [] : [word.startTime,word.endTime]);
    return {...line,boundaries:[...new Set(times)].sort((a,b)=>a-b)};
  });
}

export function boundaryAt(items, seconds, timeOf = value=>value) {
  let lo = 0, hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (timeOf(items[mid]) <= seconds) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

export function signals(){
  const audioPower=motionValue(0);
  const audioBands=Object.fromEntries(['bass','lowMid','mid','vocal','treble'].map(key=>[key,motionValue(0)]));
  function update(dataArray){
    if(!dataArray)return;
            const getEnergy = (minHz: number, maxHz: number): number => {
                const start = Math.floor(minHz / 21.5);
                const end = Math.floor(maxHz / 21.5);
                let sum = 0;
                for (let index = start; index <= end; index += 1) {
                    sum += dataArray[index];
                }
                const count = end - start + 1;
                return count > 0 ? sum / count : 0;
            };

            const bass = getEnergy(20, 150);
            const lowMid = getEnergy(150, 400);
            const mid = getEnergy(400, 1200);
            const vocal = getEnergy(1000, 3500);
            const treble = getEnergy(3500, 12000);

            const process = (value: number, boost = 2) => {
                const normalized = value / 255;
                return Math.pow(normalized, boost) * 255;
            };

            audioPower.set(process((bass + lowMid) / 2, 3));
            audioBands.bass.set(process(bass, 1.8));
            audioBands.lowMid.set(process(lowMid, 2));
            audioBands.mid.set(process(mid, 2));
            audioBands.vocal.set(process(vocal, 1.5));
            audioBands.treble.set(process(treble, 2));
  }
  return {audioPower,audioBands,update};
}
