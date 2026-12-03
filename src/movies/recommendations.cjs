'use strict';
const {JSDOM}=require('jsdom');
const {httpURL}=require('./cms.cjs');

function parseDoubanChart(html){
  const {window}=new JSDOM(html);
  try{
    const rows=window.document.querySelectorAll('ol.grid_view li .item');
    if(!rows.length)throw new Error('豆瓣电影榜暂未返回可用条目');
    return Array.from(rows,row=>{
      const link=row.querySelector('.hd a[href]');
      const id=/^https:\/\/movie\.douban\.com\/subject\/(\d+)\/?$/.exec(link?.getAttribute('href')||'')?.[1];
      const title=link?.querySelector('.title')?.textContent.trim();
      const score=Number(row.querySelector('.rating_num')?.textContent);
      if(!id||!title||!Number.isFinite(score)||score<7.5||score>10)return null;
      let cover='';
      try{cover=httpURL(row.querySelector('.pic img')?.getAttribute('src'));}catch{}
      const year=/\b(?:18|19|20)\d{2}\b/.exec(row.querySelector('.bd p')?.textContent||'')?.[0]||'';
      return {id:'douban:'+id,title,score,cover,year,tags:['电影'],summary:'',alternatives:[],filmOnly:true};
    }).filter(Boolean);
  }finally{window.close();}
}

// Sort one complete snapshot so a later page cannot insert a higher score
// before cards the user is already browsing.
function createRecommendations({loadRanking,remember=value=>value,batchSize=12}={}){
  let items=null,pending=null,disposed=false,revision=0;
  function check(ticket){
    if(disposed||ticket!==revision)throw Object.assign(new Error('影视推荐已取消'),{name:'AbortError'});
  }
  async function request(payload={}){
    check(revision);
    const ticket=revision;
    if(!items){
      if(!pending){
        const task=Promise.resolve().then(()=>{check(ticket);return loadRanking();}).then(rows=>{
          check(ticket);
          const seen=new Set();
          items=rows.filter(row=>row.id&&row.score>=7.5&&row.score<=10)
            .sort((a,b)=>b.score-a.score)
            .filter(row=>!seen.has(row.id)&&seen.add(row.id));
        }).finally(()=>{if(pending===task)pending=null;});
        pending=task;
      }
      await pending;
      check(ticket);
    }
    const offset=Math.min(items.length,Math.max(0,Math.floor(Number(payload.offset)||0)));
    const page=items.slice(offset,offset+batchSize);
    const nextOffset=offset+page.length;
    remember(page);
    const hasMore=nextOffset<items.length;
    return {items:structuredClone(page),nextOffset,hasMore,exhausted:!hasMore,limit:batchSize};
  }
  return {
    request,cancel(){revision++;pending=null;},
    dispose(){disposed=true;revision++;items=null;pending=null;},
    getStatus:()=>({items:items?.length||0,ended:items!==null,pending:!!pending})
  };
}
module.exports={createRecommendations,parseDoubanChart};
