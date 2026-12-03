'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {parseLyrics}=require('../src/music/lyrics.cjs');
test('enhanced LRC keeps the source clock, repeated-line offsets, translation and UTF-16 spans',()=>{
  const result=parseLyrics({lrc:{lyric:'[00:10][00:20]<00:10.2>🎵你<00:11.05>好<00:12>'},tlyric:{lyric:'[00:10]Hello'}});
  assert.equal(result.timingSource,'enhanced-lrc-word');
  assert.equal(result.lines[0].translation,'Hello');
  assert.equal(result.lines[0].text,'🎵你好');
  assert.deepEqual(result.lines[0].words.map(w=>[w.c0,w.c1,w.time]),[[0,3,10.2],[3,4,11.05]]);
  assert.equal(result.lines[1].words[0].time,20.2);
});
test('KRC relative and QQ QRC absolute intervals preserve unsung gaps and literal text',()=>{
 const krc=parseLyrics({krc:{lyric:'[1250,4900]<31,56,0>你<3500,212,0>好'}});
 const qrc=parseLyrics({qrc:{lyric:'[1250,4900]你(1281,56)好(4750,212)！'}});
 assert.equal(krc.timingSource,'krc-word');
 assert.equal(qrc.timingSource,'qrc-word');
 assert.equal(qrc.lines[0].text,'你好！');
 for(const result of [krc,qrc]){
   assert.deepEqual(result.lines[0].words.map(w=>[w.text,w.time,w.duration]),[['你',1.281,.056],['好',4.75,.212]]);
 }
 const yrc=parseLyrics({yrc:{lyric:'[1250,4900](31,56,0)你(3500,212,0)好'}});
 assert.deepEqual(yrc.lines[0].words,krc.lines[0].words);
});
test('a line-only native track does not override enhanced LRC timings',()=>{
 const result=parseLyrics({yrc:{lyric:'[10000,4000]Hello!'},lrc:{lyric:'[00:10]Hello<00:11>!'}});
 assert.equal(result.timingSource,'enhanced-lrc-word');
 assert.equal(result.lines[0].words[0].time,11);
});
