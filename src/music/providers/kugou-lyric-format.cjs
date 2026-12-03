'use strict';
// KRC container decoding adapted from Folia's folium-source-kit (AGPL-3.0).
const {inflateSync}=require('node:zlib');
const KEY=Buffer.from([64,71,97,119,94,50,116,71,81,54,49,45,206,210,110,105]);

function decodeKrc(value) {
  if(typeof value!=='string'||value.length>512*1024)return '';
  if(/^\uFEFF?\s*\[\d+,\d+\]/m.test(value)||/^\[\d+,\d+\]/m.test(value))return value;
  const bytes=Buffer.from(value,'base64');
  if(bytes.length<5||bytes.toString('ascii',0,4)!=='krc1')return '';
  const data=bytes.subarray(4);
  for(let index=0;index<data.length;index++)data[index]^=KEY[index%KEY.length];
  try{return inflateSync(data,{maxOutputLength:256000}).toString('utf8');}
  catch{return '';}
}
module.exports={decodeKrc};
