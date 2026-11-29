import {readFile,writeFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const base='http://localhost:3108';
let cookie='';
async function request(path,body,options={}){
 const res=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(body instanceof FormData?{}:body===undefined?{}:{'Content-Type':'application/json'}),Origin:base,...(options.anonymous?{}:{Cookie:cookie})},body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body),redirect:options.redirect||'follow'});
 const cookies=res.headers.getSetCookie();if(!options.anonymous&&cookies.length)cookie=cookies.map(c=>c.split(';')[0]).join('; ');
 const text=await res.text();let data;try{data=JSON.parse(text)}catch{data=text};return {status:res.status,data};
}
const password=randomUUID()+'aA!';const email=`preview-${Date.now()}@example.test`;
const signup=await request('/api/auth/sign-up/email',{name:'Anime Preview',email,password,callbackURL:'/anime-avatar-generator'});assert.equal(signup.status,200,JSON.stringify(signup.data));
await request('/api/auth/send-verification-email',{email,callbackURL:'/anime-avatar-generator'});
const messages=await Promise.all((await readdir('work/mail')).map(async n=>JSON.parse(await readFile('work/mail/'+n,'utf8'))));
const mail=messages.filter(m=>m.to===email).at(-1);assert(mail,'Verification email captured locally');
const verify=await request(new URL(mail.url).pathname+new URL(mail.url).search,undefined,{redirect:'manual'});assert([200,302,303].includes(verify.status));
const login=await request('/api/auth/sign-in/email',{email,password});assert.equal(login.status,200,JSON.stringify(login.data));
await writeFile('work/preview-account.json',JSON.stringify({email,password,cookie}),{mode:0o600});
console.log('PASS signup → real verification token → sign in');
const info=await request('/api/user/get-user-info',{});assert.equal(info.data.code,0,JSON.stringify(info.data));assert.equal(info.data.data.credits.remainingCredits,5);console.log('PASS independent balance / verified trial grant');
const forbidden=await request('/api/anime/list',undefined,{anonymous:true});assert.equal(forbidden.status,401);console.log('PASS unauthenticated access rejected');
const file=new File([await readFile('public/assets/hero.webp')],'portrait.webp',{type:'image/webp'});const form=new FormData();form.set('file',file);
const upload=await request('/api/anime/upload',form);assert.equal(upload.data.code,0,JSON.stringify(upload.data));console.log('PASS private upload');
const payload={inputKey:upload.data.data.key,requestId:randomUUID(),style:'pastel',ratio:'4:5'};
const bad=await request('/api/anime/generate',{...payload,style:'invalid'});assert.notEqual(bad.data.code,0);console.log('PASS invalid style rejected');
const purchase=await request('/api/payment/checkout',{product_id:'creator'});assert.equal(purchase.data.message,'purchases_not_open');console.log('PASS purchases disabled on server');
await writeFile('work/smoke-task.json',JSON.stringify(payload));
if(process.argv.includes('--live')){
 const generated=await request('/api/anime/generate',payload);assert.equal(generated.data.code,0,JSON.stringify(generated.data));
 const duplicate=await request('/api/anime/generate',payload);assert.equal(duplicate.data.data.id,payload.requestId);
 const balance=await request('/api/user/get-user-info',{});assert.equal(balance.data.data.credits.remainingCredits,4);console.log('PASS live APIMart submission and duplicate request charged once; task '+payload.requestId);
}
