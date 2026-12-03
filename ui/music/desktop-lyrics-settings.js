window.SonaraDesktopLyricsSettings={
  create(view,preview,onNotice){
    const key='sonara.desktopLyrics.settings.v1';
    const defaults={renderer:'folia',scale:100,opacity:100,placement:'middle',showInfo:true,showTranslation:true,customColors:false,textColor:'#e1edf5',highlightColor:'#ffc5ea',translationColor:'#d4dce3'};
    const colorFields=['textColor','highlightColor','translationColor'];
    let value={...defaults},dialog=null,anchor=null;
    try{
      const saved=JSON.parse(view.localStorage.getItem(key))||{};
      for(const [field,min,max] of [['scale',60,150],['opacity',30,100]]){
        if(Number.isFinite(saved[field]))value[field]=Math.min(max,Math.max(min,saved[field]));
      }
      if(['folia','cadenza','partita','claddagh','monet','fume'].includes(saved.renderer))value.renderer=saved.renderer;
      if(['upper','middle','lower'].includes(saved.placement))value.placement=saved.placement;
      for(const field of ['showInfo','showTranslation','customColors'])if(typeof saved[field]==='boolean')value[field]=saved[field];
      for(const field of colorFields)if(/^#[0-9a-f]{6}$/i.test(saved[field]))value[field]=saved[field];
    }catch{}
    function sync(){
      const form=dialog.querySelector('form');
      form.elements.renderer.value=value.renderer;
      for(const field of colorFields)form.elements[field].value=value[field];
      form.querySelector('.lyrics-colors').hidden=!value.customColors;
      for(const field of ['scale','opacity']){
        dialog.querySelector("form").elements[field].value=value[field];
        dialog.querySelector('[data-output="'+field+'"]').textContent=value[field]+'%';
      }
      dialog.querySelector("form").elements.placement.value=value.placement;
      for(const field of ['showInfo','showTranslation','customColors'])dialog.querySelector('form').elements[field].checked=value[field];
    }
    function position(){
      const rect=anchor.getBoundingClientRect(),box=dialog.getBoundingClientRect();
      dialog.style.left=Math.max(8,Math.min(view.innerWidth-box.width-8,rect.right-box.width))+'px';
      dialog.style.top=Math.max(8,rect.top>=box.height+12?rect.top-box.height-8:Math.min(view.innerHeight-box.height-8,rect.bottom+8))+'px';
    }
    function save(){
      try{view.localStorage.setItem(key,JSON.stringify(value));}
      catch{onNotice?.('桌面歌词设置已应用，本次未能保存');}
    }
    function open(button){
      if(dialog?.open)return;
      anchor=button;
      dialog=view.document.createElement('dialog');
      dialog.setAttribute('closedby','any');
      dialog.className='desktop-lyrics-settings';
      dialog.setAttribute('aria-label','桌面歌词设置');
      dialog.innerHTML=`<form method="dialog">
        <header><strong>桌面歌词设置</strong><button aria-label="关闭设置" value="close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
        <label>歌词样式<select name="renderer"><option value="folia">流光</option><option value="monet">莫奈</option><option value="cadenza">心象</option><option value="partita">云阶</option><option value="claddagh">回环</option><option value="fume">浮名</option></select></label>
        <label>字号<output data-output="scale"></output><input name="scale" type="range" min="60" max="150" step="5"></label>
        <label>透明度<output data-output="opacity"></output><input name="opacity" type="range" min="30" max="100" step="5"></label>
        <fieldset><legend>歌词位置</legend><div class="lyrics-positions">
          <label><input type="radio" name="placement" value="upper">上方</label>
          <label><input type="radio" name="placement" value="middle">居中</label>
          <label><input type="radio" name="placement" value="lower">下方</label>
        </div></fieldset>
        <label>歌曲信息<input name="showInfo" type="checkbox" role="switch"></label>
        <label>显示翻译<input name="showTranslation" type="checkbox" role="switch"></label>
        <label>自定义配色<input name="customColors" type="checkbox" role="switch"></label>
        <div class="lyrics-colors">
          <label>原词<input name="textColor" type="color"></label>
          <label>高亮<input name="highlightColor" type="color"></label>
          <label>译文<input name="translationColor" type="color"></label>
        </div>
        <footer><button type="button" data-reset>恢复默认</button></footer>
      </form>`;
      const form=dialog.querySelector('form');
      const update=()=>{
        value={...value,renderer:form.elements.renderer.value,customColors:form.elements.customColors.checked,scale:Number(form.elements.scale.value),opacity:Number(form.elements.opacity.value),placement:form.elements.placement.value,showInfo:form.elements.showInfo.checked,showTranslation:form.elements.showTranslation.checked};
        for(const field of colorFields)value[field]=form.elements[field].value;
        sync();position();preview({...value});
      };
      form.addEventListener('input',update);
      form.addEventListener('change',save);
      form.querySelector('[data-reset]').onclick=()=>{value={...defaults};sync();position();preview({...value});save();};
      dialog.addEventListener('close',()=>{view.removeEventListener('resize',position);dialog.remove();dialog=null;if(anchor?.isConnected)anchor.focus();});
      view.document.body.append(dialog);sync();dialog.showModal();position();view.addEventListener('resize',position);
    }
    return {open,get:()=>({...value}),dispose(){dialog?.close();}};
  }
};

