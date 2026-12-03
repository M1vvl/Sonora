'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createClock} = require('../ui/music/folia-projection.js');
const analysis = require('../ui/music/audio-analysis.js');

function media() {
  return {getAttribute:()=>'/track',currentTime:0,duration:200,paused:false,ended:false,
    seeking:false,readyState:4,playbackRate:1};
}

test('lyrics track the render frame and subtract only the live output delay', () => {
  const audio = media(), direct = createClock(), routed = createClock(()=>.062);
  audio.currentTime = 2;
  assert(Math.abs(direct.read(audio,0,1000,1000)-2-1/120)<.0001);
  assert(Math.abs(routed.read(audio,0,1000,1000)-2+.062-1/120)<.0001);
  audio.playbackRate = 2;
  audio.currentTime = 2.2;
  assert(Math.abs(routed.read(audio,0,1016.667,1016.667)-2.2+2*(.062-1/120))<.0001);
});

test('buffering and pause hold, a backward seek snaps, and timestamp jitter cannot undo a word', () => {
  const audio = media();
  let delay = .04;
  const clock = createClock(()=>delay);
  audio.currentTime = 3;
  const start = clock.read(audio,0,1000,1000);
  audio.currentTime = 3.02;
  delay = .07;
  assert.equal(clock.read(audio,0,1016,1016),start);
  audio.currentTime = 3.12;
  assert.equal(clock.read(audio,0,1116,1116,{stalled:true}),start);
  audio.paused = true;
  assert.equal(clock.read(audio,0,1120,1120),start);
  audio.currentTime = .6;
  assert.equal(clock.read(audio,0,1130,1130,{snap:true}),.6);
  audio.getAttribute = ()=>null;
  assert.equal(clock.read(audio,15,1140,1140),15);
});

test('clock reads the existing AudioContext timestamp and never creates an analyser on its own', () => {
  const audio = media();
  let contexts = 0;
  class Context {
    constructor(){contexts++;this.state='running';this.destination={};this.currentTime=2;}
    createMediaElementSource(){return {connect(){}};}
    createAnalyser(){return {connect(){}};}
    resume(){return Promise.resolve();}
    getOutputTimestamp(){return {contextTime:1.934,performanceTime:1000};}
  }
  audio.addEventListener=()=>{};
  audio.ownerDocument={defaultView:{AudioContext:Context}};
  assert.equal(analysis.outputDelay(audio,1004),0);
  assert.equal(contexts,0);
  const graph=analysis.acquire(audio);
  assert(graph.ensure());
  assert(Math.abs(analysis.outputDelay(audio,1004)-.062)<1e-8);
  assert.equal(contexts,1);
  graph.release();
});
