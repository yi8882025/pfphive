import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const base='http://localhost:3108';const main=JSON.parse(await readFile('work/preview-account.json'));const task=JSON.parse(await readFile('work/live-result.json'));
async function req(path,{body,cookie=main.cookie,method}={}){const r=await fetch(base+path,{method:method||(body===undefined?'GET':'POST'),headers:{Origin:base,Cookie:cookie,...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual'});return r}
assert.equal(task.status,'success');
const image=await req('/api/anime/file?id='+task.id+'&download=1');assert.equal(image.status,200);assert.match(image.headers.get('content-disposition'),/attachment/);const buffer=Buffer.from(await image.arrayBuffer());assert.equal(buffer.subarray(1,4).toString(),'PNG');await writeFile('work/generated-avatar.png',buffer);console.log('PASS actual generated image download');
for(const favorite of [true,false]){const r=await req('/api/anime/favorite',{body:{id:task.id,favorite}});assert.equal((await r.json()).code,0);const list=await (await req('/api/anime/list')).json();assert.equal(list.data.find(i=>i.id===task.id).favorite,favorite)}console.log('PASS favorite persisted in database');
const email='isolation-'+Date.now()+'@example.test',password=randomUUID()+'X!';
let r=await req('/api/auth/sign-up/email',{cookie:'',body:{name:'Isolation test',email,password,callbackURL:'/'}});assert.equal(r.status,200,await r.text());
const msgs=await Promise.all((await readdir('work/mail')).map(async f=>JSON.parse(await readFile('work/mail/'+f,'utf8'))));const mail=msgs.filter(m=>m.to===email).at(-1);assert(mail);r=await fetch(mail.url,{redirect:'manual'});assert.equal(r.status,302);
r=await req('/api/auth/sign-in/email',{cookie:'',body:{email,password}});assert.equal(r.status,200);const otherCookie=r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
for(const action of ['query','favorite','delete']){const res=await req('/api/anime/'+action,{cookie:otherCookie,body:{id:task.id,favorite:true}});assert.notEqual((await res.json()).code,0)}
assert.notEqual((await req('/api/anime/file?id='+task.id,{cookie:otherCookie})).status,200);console.log('PASS other account cannot read, download, favorite or delete your creation');
const list=await (await req('/api/anime/list')).json();const failed=list.data.find(i=>i.status==='failed');assert(failed);let deleted=await (await req('/api/anime/delete',{body:{id:failed.id}})).json();assert.equal(deleted.code,0);deleted=await (await req('/api/anime/list')).json();assert(!deleted.data.some(i=>i.id===failed.id));console.log('PASS deletion persists');
const negative=await (await req('/api/anime/generate',{body:{inputKey:'anime/another-user/input/'+randomUUID()+'.jpg',requestId:randomUUID(),style:'chibi',ratio:'1:1'}})).json();assert.notEqual(negative.code,0);console.log('PASS foreign upload key rejected');
