import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const locales=['en','zh','es','pt','vi','ja'];const keys=Object.keys(JSON.parse(await readFile('src/config/locale/messages/en/anime.json'))).sort();
const rows=[];
for(const locale of locales){
 const copy=JSON.parse(await readFile(`src/config/locale/messages/${locale}/anime.json`));assert.deepEqual(Object.keys(copy).sort(),keys);const prefix=locale==='en'?'':'/'+locale;
 for(const path of ['/','/anime-avatar-generator?style=manga','/styles','/photo-to-anime','/pricing','/my-creations','/create/result','/sign-in']){
  const res=await fetch('http://localhost:3108'+prefix+(path==='/'?'':path));const html=await res.text();assert.equal(res.status,200,locale+path);assert(!html.includes('MISSING_MESSAGE'),locale+path+' missing messages');rows.push({locale,path,status:res.status});
 }
 console.log('PASS',locale,': 8 pages,',keys.length,'translation keys');
}
await writeFile('work/locale-check.json',JSON.stringify(rows,null,2));
