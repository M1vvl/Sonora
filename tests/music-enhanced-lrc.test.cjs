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