(function(host, factory) {
  const value = factory();
  if (typeof module === 'object' && module.exports) module.exports = value;
  else host.PulseRecordBrowser = value;
})(typeof window === 'object' ? window : globalThis, function() {
  'use strict';
  function create({host, playlist, imageURL, onBack, onMore, onPlay, onLyrics}) {
    const doc = host.ownerDocument, view = doc.defaultView;
    const dialog = doc.createElement('dialog');
    dialog.className = 'record-browser';
    dialog.setAttribute('aria-label', playlist.title || '歌单选曲');
    dialog.innerHTML = '<header><button type="button" data-record-back aria-label="返回">‹</button><strong></strong></header><div class="record-scroll" tabindex="0" aria-label="横向浏览歌曲"><div class="record-track"></div></div><footer><button type="button" data-step="-1" aria-label="上一张">‹</button><span></span><button type="button" data-step="1" aria-label="下一张">›</button></footer><div class="record-focus" hidden><div class="record-sleeve"></div><div class="record-disc"><div><strong></strong><small></small></div></div><i class="record-arm" aria-hidden="true"></i><button type="button" data-record-play>▶ 播放</button></div><p role="status"></p>';
    host.append(dialog);
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open','');
    const $ = q => dialog.querySelector(q);
    const scroll = $('.record-scroll'), track = $('.record-track'), detail = $('.record-focus');
    const status = $('[role=status]'), play = $('[data-record-play]');
    const cards = new Map();
    const quiet = () => view.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    function animate(node, frames, duration) {
      if (!node.animate) return Promise.resolve();
      if (quiet()) {
        frames=frames.map(({opacity=1,offset})=>({opacity,...(offset===undefined?{}:{offset})}));
        duration=Math.min(130,duration);
      }
      return node.animate(frames,{duration,easing:'cubic-bezier(.22,.75,.2,1)'}).finished.catch(()=>{});
    }
    let songs=[], more=false, index=0, chosen=null, busy=false, dead=false, leaving=false, drag=null, suppress=false;
    $('header strong').textContent=playlist.title;
    function art(container,song) {
      container.replaceChildren();
      const source=imageURL(song.coverURL || playlist.coverURL || '');
      if (source) {
        const img=doc.createElement('img'); img.alt=''; img.draggable=false; img.src=source;
        container.append(img);
      } else container.textContent=(song.title || '♪').slice(0,2);
    }
    function stride(){return Math.max(74,Math.min(154,(scroll.clientWidth||900)*.119));}
    function refresh() {
      if(dead || chosen)return;
      const spacing=stride(), width=scroll.clientWidth||900, inset=Math.min(32,width*.025);
      const first=Math.max(0,Math.floor((scroll.scrollLeft-inset)/spacing)-2);
      const end=Math.min(songs.length,first+Math.ceil(width/spacing)+6);
      track.style.width=Math.max(width,2*inset+songs.length*spacing)+'px';
      track.style.setProperty('--slot',spacing+'px');
      for(const [i,node] of cards) if(i<first||i>=end){node.remove();cards.delete(i);}
      for(let i=first;i<end;i++){
        let node=cards.get(i);
        if(!node){
          node=doc.createElement('button');node.type='button';node.className='record-slot';node.dataset.recordIndex=i;
          node.setAttribute('aria-label',songs[i].title+' · '+(songs[i].artist||''));
          node.innerHTML='<span class="record-case"><span class="record-art"></span><span class="record-spine"></span></span>';
          art(node.querySelector('.record-art'),songs[i]);node.querySelector('.record-spine').textContent=songs[i].title+'  '+(songs[i].artist||'');
          const successor=Array.from(track.children).find(card=>Number(card.dataset.recordIndex)>i);
          track.insertBefore(node,successor||null);cards.set(i,node);
        }
        node.style.left=(inset+i*spacing)+'px';
        node.style.width=spacing+'px';
        node.tabIndex=i===index?0:-1;
      }
      $('footer span').textContent=songs[index]?[songs[index].title,songs[index].artist].filter(Boolean).join(' · '):'';
      $('[data-step="-1"]').disabled=index===0;
      $('[data-step="1"]').disabled=index>=songs.length-1&&!more;
      if(more&&end>=songs.length)onMore();
    }
    function step(n){
      const next=Math.min(songs.length-1,Math.max(0,index+n));
      if(next===index&&n>0&&more)onMore();
      index=next;refresh();
      const left=Math.min(32,scroll.clientWidth*.025)+next*stride(),right=left+stride();
      if(left<scroll.scrollLeft||right>scroll.scrollLeft+scroll.clientWidth)
        scroll.scrollTo?.({left:left<scroll.scrollLeft?left:right-scroll.clientWidth,behavior:quiet()?'instant':'smooth'});

    }
    function select(i){
      if(chosen||!songs[i])return;
      const from=cards.get(i).querySelector('.record-case').getBoundingClientRect();
      index=i;chosen=songs[i];dialog.dataset.focused='true';detail.hidden=false;
      art($('.record-sleeve'),chosen);
      $('.record-disc strong').textContent=chosen.title;$('.record-disc small').textContent=chosen.artist||'';
      const sleeve=$('.record-sleeve'), to=sleeve.getBoundingClientRect();
      const origin='translate('+((from.left+from.width/2)-(to.left+to.width/2))+'px,'+((from.top+from.height/2)-(to.top+to.height/2))+'px) scale('+from.width/Math.max(1,to.width)+','+from.height/Math.max(1,to.height)+')';
      const centerX=dialog.clientWidth/2-to.left-to.width/2;
      animate(sleeve,[{transform:origin},{transform:'translateX('+centerX+'px)',offset:.55},{transform:'none'}],690);
      animate($('.record-disc'),[{transform:'translateX(-62%) rotate(-48deg)',opacity:0,offset:0},{opacity:0,offset:.33},{transform:'none',opacity:1}],780);
      scroll.inert=true;$('footer').inert=true;play.focus({preventScroll:true});
    }
    function back(){
      if(leaving||dialog.dataset.playing)return;
      if(!chosen){onBack();return;}
      chosen=null;busy=false;detail.hidden=true;delete dialog.dataset.focused;status.textContent='';
      play.disabled=false;scroll.inert=false;$('footer').inert=false;refresh();cards.get(index)?.focus({preventScroll:true});
      animate(scroll,[{opacity:0},{opacity:1}],240);
    }
    async function start(){
      if(!chosen||busy)return;
      const song=chosen;busy=true;play.disabled=true;status.textContent='正在播放…';
      try {
        const result=await onPlay(song,()=>!dead&&chosen===song);
        if(dead||chosen!==song)return;
        if(!result?.ok)throw new Error(result?.error||'播放未开始，请重试');
        status.textContent='';dialog.dataset.playing='true';
        const arm=$('.record-arm');
        const settle=quiet()?380:900;
        if(arm.animate)await arm.animate([
          {transform:'rotate(-32deg)',offset:0},
          {transform:'rotate(1deg)',offset:.65},
          {transform:'rotate(0deg)',offset:.82},
          {transform:'rotate(0deg)',offset:1}
        ],{duration:settle,easing:'ease-in-out'}).finished.catch(()=>{});
        if(dead||chosen!==song)return;
        leaving=true;
        // Keep the fading record above both pages while the library is portaled into the lyrics view.
        doc.body.moveBefore?.(dialog,null);
        onLyrics();
        await animate(dialog,[{opacity:1},{opacity:0}],420);
        remove();
      }catch(err){if(!dead&&chosen===song)status.textContent=err.message;}
      finally{busy=false;play.disabled=false;}
    }
    dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
    dialog.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back();}
      else if(!chosen&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
    });
    dialog.addEventListener('click',e=>{
      const button=e.target.closest('button');if(!button)return;
      if(button.hasAttribute('data-record-index')&&suppress&&e.detail>0){suppress=false;return;}
      if(button.hasAttribute('data-record-back'))back();
      else if(button.dataset.step)step(Number(button.dataset.step));
      else if(button.hasAttribute('data-record-play'))start();
      else if(button.hasAttribute('data-record-index'))select(Number(button.dataset.recordIndex));
    });
    scroll.addEventListener('scroll',()=>{
      if(chosen||dead)return;
      const left=scroll.scrollLeft, width=scroll.clientWidth, spacing=stride(), inset=Math.min(32,width*.025);
      if(left<=1)index=0;
      else if(left+width>=scroll.scrollWidth-1)index=songs.length-1;
      else if(inset+index*spacing<left-1 || inset+(index+1)*spacing>left+width+1)
        index=Math.min(songs.length-1,Math.max(0,Math.round((left+width/2-inset)/spacing-.5)));
      refresh();
    },{passive:true});
    scroll.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();scroll.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1);}}, {passive:false});
    scroll.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      suppress=false;drag={id:e.pointerId,x:e.clientX,left:scroll.scrollLeft};
    });
    scroll.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x;
      if(!suppress&&Math.abs(dx)<7)return;
      suppress=true;
      if(e.pointerType!=='touch'){
        scroll.setPointerCapture?.(e.pointerId);
        scroll.scrollLeft=drag.left-dx;
      }
    });
    function end(e){if(drag?.id===e.pointerId)drag=null;}
    view.addEventListener('pointerup',end);view.addEventListener('pointercancel',end);
    view.addEventListener('resize',refresh);
    function remove(){dead=true;view.removeEventListener('pointerup',end);view.removeEventListener('pointercancel',end);view.removeEventListener('resize',refresh);dialog.remove();cards.clear();}
    animate(dialog,[{opacity:0,transform:'translateX(22px)'},{opacity:1,transform:'none'}],320);
    return {update(items,hasMore,loading){songs=items;more=hasMore;if(!chosen)status.textContent=items.length?'':loading?'正在读取歌单…':'这个歌单暂无歌曲';refresh();},dispose(){if(!leaving)remove();}};
  }
  return {create};
});

