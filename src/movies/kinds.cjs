const regions={
  '国剧':{type:/^(国产剧|国产电视剧|内地剧|大陆剧)$/,area:/^(中国大陆|中国内地|大陆|内地|中国)$/,tag:'国产剧'},
  '美剧':{type:/^(美剧|美国剧)$/,area:/^(美国|美國|USA|US|United States)$/i,tag:'美剧'},
  '英剧':{type:/^(英剧|英国剧)$/,area:/^(英国|英國|UK|United Kingdom)$/i,tag:'英剧'},
  '韩剧':{type:/^(韩剧|韩国剧)$/,area:/^(韩国|韓國|South Korea)$/i,tag:'韩剧'},
  '日剧':{type:/^(日剧|日本剧)$/,area:/^(日本|Japan)$/i,tag:'日剧'},
  '港剧':{type:/^(港剧|香港剧)$/,area:/^(中国香港|香港)$/,tag:'港剧'},
  '台剧':{type:/^(台剧|台湾剧|臺灣劇)$/,area:/^(中国台湾|台湾|台灣|臺灣)$/,tag:'台剧'}
};
function tvRegionTypes(classes,region,all){
  const rule=regions[region];
  if(!rule)return all;
  const candidates=classes.filter(row=>rule.type.test(row.type_name)||/^(电视剧|连续剧|剧集|欧美剧|日韩剧|港台剧|海外剧|其他剧)$/.test(row.type_name));
  return [...new Set([...candidates.filter(row=>rule.type.test(row.type_name)).map(row=>String(row.type_id)),...candidates.filter(row=>all.includes(String(row.type_id))||!classes.some(child=>String(child.type_pid)===String(row.type_id))).map(row=>String(row.type_id))])];
}
function matchesRegion(item,region){
  const rule=regions[region];if(!rule)return true;
  const countries=(item.area||'').split(/\s*[,，、/;；|]\s*|\s+(?=[\u3400-\u9fff])/).map(s=>s.trim()).filter(Boolean);
  return countries.length?countries.some(country=>rule.area.test(country)):rule.type.test(item.tags?.[0]||'');
}
function isFilm(item){
  const kind=String(item.tags?.[0]||'');
  if(item.lines?.some(line=>line.episodes?.filter(ep=>/第?\d+集|^E(?:P)?\d+/i.test(ep.title)).length>1))return false;
  if(/第\s*(?:b['"’]?)?(?:[一二三四五六七八九十百\d]+|(?:\\x[\da-f]{2})+)['"’]?\s*[季集]|\bseason\s*\d+|\bS\d{1,2}E\d+/i.test(item.title)||/(?:更新至|全)\d+集/.test(item.remarks||''))return false;
  return /电影|片$|^(动作|喜剧|科幻|悬疑|爱情|恐怖|动画|纪录)$/.test(kind)&&!/连续剧|电视剧|剧集|解说|预告/.test(kind);
}
module.exports={regions,tvRegionTypes,matchesRegion,isFilm};
