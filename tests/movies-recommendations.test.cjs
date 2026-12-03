'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createRecommendations,parseDoubanChart}=require('../src/movies/recommendations.cjs');
const film=(id,score)=>({id:String(id),title:'电影'+id,score});

test('the ranked deck sorts the entire source before pagination, filters scores and deduplicates',async()=>{
  const deck=createRecommendations({batchSize:2,loadRanking:async()=>[
    film(1,7.5),film(2,9.1),film(3,7.4),film(4,9.8),film(2,9),film(5,8)
  ]});
  const first=await deck.request(),second=await deck.request({offset:first.nextOffset});
  assert.deepEqual(first.items.map(row=>row.score),[9.8,9.1]);
  assert.deepEqual(second.items.map(row=>row.score),[8,7.5]);
  assert.equal(second.hasMore,false);
  assert.deepEqual((await deck.request()).items,first.items);
  deck.dispose();
});
test('canceled ranking cannot overwrite the next visit',async()=>{
  let finish,calls=0;
  const deck=createRecommendations({loadRanking:()=>++calls===1?new Promise(resolve=>finish=resolve):[film(2,8)]});
  const pending=deck.request();
  await Promise.resolve();
  deck.cancel();
  finish([film(1,9)]);
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal((await deck.request()).items[0].id,'2');
  deck.dispose();
});
test('Douban chart parser requires movie subject links and excludes low scores',()=>{
  const row=(url,title,score)=>`<li><div class="item"><div class="hd"><a href="${url}"><span class="title">${title}</span></a></div><span class="rating_num">${score}</span></div></li>`;
  const html='<ol class="grid_view">'+row('https://movie.douban.com/subject/123/','正片',9.4)+row('https://movie.douban.com/subject/124/','低分',7.4)+row('https://example.com/subject/125/','其他地址',9.8)+'</ol>';
  assert.deepEqual(parseDoubanChart(html).map(item=>[item.id,item.score]),[['douban:123',9.4]]);
});
