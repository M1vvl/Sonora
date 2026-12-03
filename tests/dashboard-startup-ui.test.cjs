'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'ui/dashboard.html'),'utf8');
const source=fs.readFileSync(path.join(root,'ui/dashboard.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const never=()=>new Promise(()=>{});

async function fixture(t,{settingsError,settingsPending=false,createError,activateError,synchronousActivationError,activationPending=false}={}) {
  const dom=new JSDOM(html,{url:'https://agent-pulse.local/dashboard.html',runScripts:'outside-only'}),window=dom.window;
  t.after(()=>window.close());
  const calls={ready:0,activated:0,created:0,background:0,disposed:0},listeners={};
  let finishSettings;
  const controller={activate(){calls.activated++;if(synchronousActivationError)throw new Error(synchronousActivationError);if(activateError)return Promise.reject(new Error(activateError));return activationPending?never():Promise.resolve();},deactivate(){},background(){calls.background++;},dispose(){calls.disposed++;}};
  window.pulse={
    getSettings:async()=>{if(settingsError)throw new Error(settingsError);const value={interfaceTheme:'klein-blue',launchAtLogin:true};return settingsPending?new Promise(resolve=>{finishSettings=()=>resolve(value);}):value;},
    dashboardReady:async()=>{calls.ready++;},animeRequest:async()=>{},moviesRequest:async()=>{},musicRequest:async()=>{},
    onSettings:listener=>{listeners.settings=listener;},onDashboardVisibility:listener=>{listeners.visibility=listener;},
    onDashboardShape:listener=>{listeners.shape=listener;},onAnimeHistory(){},onMoviesHistory(){},onMusicStatus(){}
  };
  window.PulseThemes={normalize:value=>value||'original',apply:(element,value)=>{element.dataset.interfaceTheme=value;},mount:()=>({setValue(){}})};
  const create=()=>{calls.created++;if(createError)throw new Error(createError);return controller;};
  window.PulseMusicUI=window.PulseAnimeUI={create};
  window.eval(source+'\nwindow.dashboardTest={getState:()=>state,setView};');
  await settle();await settle();
  return {window,document:window.document,calls,listeners,finishSettings:()=>finishSettings?.()};
}

function visibleView(document) {
  return ['settings-view','anime-view','movies-view','music-view'].filter(id=>!document.getElementById(id).hidden);
}

test('saved-view construction failure opens settings before the ready handshake',async t=>{
  const f=await fixture(t,{createError:'music failed to mount'});
  assert.deepEqual(visibleView(f.document),['settings-view']);assert.equal(f.document.getElementById('nav-settings').classList.contains('active'),true);
  assert.equal(f.calls.ready,1);assert.match(f.document.getElementById('toast').textContent,/music failed/);
});

test('settings failure still opens music',async t=>{
  const f=await fixture(t,{settingsError:'settings unavailable'});
  assert.equal(f.calls.ready,1);
  assert.deepEqual(visibleView(f.document),['music-view']);
});

test('new windows open music with the four remaining tabs',async t=>{
  const f=await fixture(t);
  assert.deepEqual(visibleView(f.document),['music-view']);
  assert.deepEqual([...f.document.querySelectorAll('[data-view]')].map(button=>button.dataset.view), ['anime','movies','music','settings']);
  assert.equal(f.document.getElementById('nav-music').classList.contains('active'),true);
  assert.equal(f.calls.ready,1);
  f.listeners.shape({radiusDIP:0});
  assert.equal(f.document.documentElement.dataset.dashboardSquare,'true');
  f.listeners.shape({radiusDIP:24});
  assert.equal(f.document.documentElement.dataset.dashboardSquare,'false');
});

test('hiding and showing the live music page retains its controller and does not rerun startup',async t=>{
  const f=await fixture(t,{});
  f.listeners.visibility({visible:false});assert.equal(f.calls.background,1);assert.equal(f.calls.disposed,0);
  f.listeners.visibility({visible:true});assert.equal(f.calls.activated,2);assert.equal(f.calls.created,1);assert.equal(f.calls.ready,1);
  f.document.getElementById('nav-settings').click();f.listeners.visibility({visible:false});f.listeners.visibility({visible:true});
  assert.deepEqual(visibleView(f.document),['settings-view']);assert.equal(f.calls.created,1);assert.equal(f.calls.disposed,0);
});

test('a pending catalog activation cannot hold the native reveal gate',async t=>{
  const f=await fixture(t,{activationPending:true});
  assert.equal(f.calls.activated,1);assert.equal(f.calls.ready,1);assert.deepEqual(visibleView(f.document),['music-view']);
});

test('activation rejections are handled without stopping subsequent navigation',async t=>{
  const f=await fixture(t,{activateError:'catalog offline'});
  assert.equal(f.calls.ready,1);assert.match(f.document.getElementById('toast').textContent,/catalog offline/);
  f.document.getElementById('nav-settings').click();assert.deepEqual(visibleView(f.document),['settings-view']);
});

test('a later view construction failure retains visible controls and opens settings',async t=>{
  const f=await fixture(t,{createError:'panel constructor failed'});
  f.document.getElementById('nav-music').click();assert.deepEqual(visibleView(f.document),['settings-view']);assert.equal(f.window.dashboardTest.getState().view,'settings');
  assert.equal(f.calls.ready,1);assert.match(f.document.getElementById('toast').textContent,/panel constructor failed/);
});

test('a synchronous activation failure cannot leave only the newly selected empty container',async t=>{
  const f=await fixture(t,{synchronousActivationError:'activation failed'});
  assert.deepEqual(visibleView(f.document),['settings-view']);assert.equal(f.calls.ready,1);assert.match(f.document.getElementById('toast').textContent,/activation failed/);
});

test('closing during pending initialization suppresses stale settings and ready IPC',async t=>{
  const f=await fixture(t,{settingsPending:true});
  assert.equal(f.calls.ready,0);const theme=f.document.documentElement.dataset.interfaceTheme;
  f.window.dispatchEvent(new f.window.Event('pagehide'));
  f.finishSettings();
  await settle();assert.equal(f.calls.ready,0);assert.equal(f.document.documentElement.dataset.interfaceTheme,theme);
});

test('settings save and failure feedback work after removing the page status and source panels',async t=>{
 const f=await fixture(t),patches=[];
 f.window.pulse.saveSettings=async patch=>{patches.push(patch);return {settings:patch};};
 f.document.getElementById('nav-settings').click();
 const toggle=f.document.getElementById('setting-autostart');toggle.checked=false;toggle.dispatchEvent(new f.window.Event('change'));
 await settle();assert.deepEqual(JSON.parse(JSON.stringify(patches)),[{launchAtLogin:false}]);
 assert.equal(f.window.dashboardTest.getState().settings.launchAtLogin,false);assert.equal(toggle.checked,false);
 f.window.pulse.saveSettings=async()=>{throw new Error('write unavailable');};
 toggle.checked=true;toggle.dispatchEvent(new f.window.Event('change'));await settle();
 assert.match(f.document.getElementById('toast').textContent,/write unavailable/);
 assert.equal(toggle.checked,false,'A failed write restores the last saved value without depending on a removed label.');
});
