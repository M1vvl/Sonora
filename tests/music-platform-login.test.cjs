'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createPlatformLogin,trustedURL,loginScript,activateLogin,QQ_METHODS}=require('../src/music/platform-login.cjs');
const {JSDOM}=require('jsdom');

test('QQ method selection reaches only bounded trusted official frames',async()=>{
  const executed=[];
  const frame=(url,result)=>({url,isDestroyed:()=>false,executeJavaScript:async code=>{executed.push({url,code});return result;}});
  const root=frame('https://y.qq.com/',{methodApplied:false});
  const child=frame('https://xui.ptlogin2.qq.com/cgi-bin/xlogin',{methodApplied:true});
  const untrusted=frame('https://qq.com.evil.test/',{methodApplied:true});root.framesInSubtree=[root,child,untrusted];
  const value=await activateLogin({mainFrame:root},'qq','wechat');assert.equal(value.methodApplied,true);assert.equal(executed.length,2);assert(executed.every(row=>!row.code.includes('document.cookie')));
});

function fixture(options={}){
  const fetchProfile=options.fetchProfile;
  const partitions=new Map(),views=[],updates=[];
  const owner=new EventEmitter();owner.isDestroyed=()=>false;owner.getContentSize=()=>[1200,800];owner.children=[];
  owner.contentView={addChildView:view=>owner.children.push(view),removeChildView:view=>{owner.children=owner.children.filter(value=>value!==view);}};
  const session={fromPartition(partition,options){
    if(!partitions.has(partition)){
      const cookies=new EventEmitter(),value={partition,options,cookies,values:[],cleared:0,flushed:0,closed:0};
      if(fetchProfile)value.fetch=fetchProfile;
      cookies.get=async()=>value.values;
      value.setPermissionRequestHandler=handler=>value.permission=handler;
      value.setPermissionCheckHandler=handler=>value.checkPermission=handler;
      value.flushStorageData=()=>{value.flushed++;};value.clearStorageData=async()=>{value.cleared++;value.values=[];};value.clearCache=async()=>{};value.closeAllConnections=async()=>{value.closed++;};
      partitions.set(partition,value);
    }
    return partitions.get(partition);
  }};
  class View{
    constructor(preferences){this.options=preferences;this.webContents=new EventEmitter();this.destroyed=false;this.scripts=[];views.push(this);const web=this.webContents;web.setWindowOpenHandler=handler=>this.popup=handler;web.getURL=()=>this.url;web.executeJavaScript=async script=>{this.scripts.push(script);return options.executeJavaScript?options.executeJavaScript(this,script):{methodApplied:true};};web.isDestroyed=()=>this.destroyed;web.focus=()=>{this.focused=true;};web.loadURL=async url=>{this.url=url;await options.loadURL?.(this,url);web.emit('did-finish-load');};web.close=()=>{if(this.destroyed)return;this.destroyed=true;web.emit('destroyed');};}
    setBounds(bounds){this.bounds=bounds;}
    setBackgroundColor(){}
  }
  const api=createPlatformLogin({electron:{WebContentsView:View,session,BrowserWindow:class{constructor(){throw new Error('External window forbidden');}}},getHostWindow:()=>owner,onStatus:value=>updates.push(value)});
  const open=payload=>api.open({bounds:{x:80,y:100,width:900,height:600},...payload});
  return {api,open,partitions,views,owner,updates};
}

test('all official platform views are embedded in the original host with independent secure persistent sessions',async()=>{
  const f=fixture();try{
    for(const provider of ['qq','kugou','qishui']){
      const result=await f.open({provider,method:'wechat'});
      assert.equal(result.apiConnected,false);assert.equal(result.embedded,true);assert.equal(f.owner.children.length,1);
      const view=f.views.at(-1);assert.equal(view.options.webPreferences.nodeIntegration,false);assert.equal(view.options.webPreferences.contextIsolation,true);assert.equal(view.options.webPreferences.sandbox,true);assert.equal(view.options.webPreferences.preload,undefined);
      assert.equal(view.options.webPreferences.session.partition,'persist:agent-pulse-'+provider+'-official');
    }
    const before=f.views.length;await f.open({provider:'qishui'});assert.equal(f.views.length,before);assert(f.views.at(-1).focused);
    assert.equal(f.partitions.size,3);assert.deepEqual(QQ_METHODS,['qq','wechat','qqmusic']);
  }finally{await f.api.dispose();assert(f.views.every(view=>view.destroyed));assert.equal(f.owner.children.length,0);assert.equal(f.owner.listenerCount('resize'),0);}
});
test('owned cookies are not exposed and logout affects only the selected Agent Pulse partition',async()=>{
  const f=fixture();try{
    await f.open({provider:'qq'});await f.open({provider:'kugou'});
    const qq=f.partitions.get('persist:agent-pulse-qq-official'),kugou=f.partitions.get('persist:agent-pulse-kugou-official');
    qq.values=[{name:'uin',value:'o12345678',domain:'.qq.com'},{name:'qqmusic_key',value:'synthetic-private-ticket',domain:'.qq.com'}];kugou.values=[{name:'session',value:'synthetic-kugou-cookie',domain:'.kugou.com'}];
    const value=await f.api.status({provider:'qq'});assert.equal(value.sessionSaved,true);assert.equal(value.playbackTicketAvailable,true);assert.equal(value.apiConnected,false);assert(!JSON.stringify(value).includes('synthetic'));assert(!JSON.stringify(value).includes('12345678'));
    await f.api.logout({provider:'qq'});assert.equal(qq.cleared,1);assert.equal(kugou.cleared,0);assert.equal((await f.api.status({provider:'qq'})).sessionSaved,false);
  }finally{await f.api.dispose();assert([...f.partitions.values()].every(value=>value.cookies.listenerCount('changed')===0));}
});
test('trusted OAuth children remain embedded and closing restores the parent with bounded coordinates',async()=>{
  const f=fixture();try{
    await assert.rejects(f.open({provider:'untrusted'}));assert.equal(f.partitions.size,0);
    await assert.rejects(f.api.open({provider:'qq',bounds:{x:0,y:0,width:Infinity,height:400}}));
    await f.open({provider:'qq'});const view=f.views[0];
    const handler=view.popup({url:'https://graph.qq.com/oauth2.0/authorize'});assert.equal(handler.action,'allow');
    const child=handler.createWindow({webPreferences:{nodeIntegration:true,preload:'bad.js'}});assert.equal(f.owner.children.length,2);assert.equal(f.views[1].options.webPreferences.nodeIntegration,false);assert.equal(f.views[1].options.webPreferences.preload,undefined);
    child.close();assert.equal(f.owner.children.length,1);
    f.api.setBounds({provider:'qq',bounds:{x:-10,y:20,width:5000,height:5000}});assert.deepEqual(view.bounds,{x:0,y:20,width:1200,height:780});
    assert.equal(view.popup({url:'https://attacker.invalid/'}).action,'deny');
    let prevented=false;view.webContents.emit('will-navigate',{preventDefault(){prevented=true;}},'file:///private');assert(prevented);
    view.webContents.emit('before-input-event',{preventDefault(){}},{type:'keyDown',key:'Escape'});assert(view.destroyed);assert.equal(f.owner.children.length,0);
    assert(trustedURL('kugou','https://accounts.kugou.com/login'));
    await assert.rejects(f.open({provider:'removed-platform'}),/不支持/);
    for(const value of ['http://y.qq.com/','https://qq.com.evil.invalid/','https://user:pass@y.qq.com/','https://y.qq.com:3333/'])assert(!trustedURL('qq',value),value);
  }finally{await f.api.dispose();}
});
test('QQ official leaf tab controls receive clicks and missing cross-origin controls do not report a successful switch',()=>{
  const dom=new JSDOM('<button>登录</button><div><span>微信登录</span></div>',{runScripts:'outside-only'}),window=dom.window;
  try{
    for(const node of window.document.querySelectorAll('*'))node.getBoundingClientRect=()=>({width:100,height:30});
    let selected=0;window.document.querySelector('span').addEventListener('click',()=>selected++);
    const present=window.eval(loginScript('qq','wechat'));assert.equal(present.methodApplied,true);assert.equal(selected,1);
    const missing=window.eval(loginScript('qq','qqmusic'));assert.equal(missing.methodApplied,false);assert.equal(selected,1);
    assert.doesNotMatch(loginScript('kugou','qq'),/cookie|localStorage|sessionStorage|token/i);
  }finally{window.close();}
});

test('no login-control script runs on third-party identity pages',async()=>{
  let calls=0;
  const frame={url:'https://accounts.google.com/signin',isDestroyed:()=>false,executeJavaScript:async()=>{calls++;return{};}};frame.framesInSubtree=[frame];
  const value=await activateLogin({mainFrame:frame},'kugou','qq');
  assert.equal(calls,0);assert.equal(value.loginOpened,false);
});

