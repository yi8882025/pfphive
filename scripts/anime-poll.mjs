import {readFile,writeFile} from 'node:fs/promises';
const account=JSON.parse(await readFile('work/preview-account.json'));const payload=JSON.parse(await readFile('work/smoke-task.json'));
for(let i=0;i<10;i++){
 const r=await fetch('http://localhost:3108/api/anime/query',{method:'POST',headers:{'Content-Type':'application/json',Cookie:account.cookie,Origin:'http://localhost:3108'},body:JSON.stringify({id:payload.requestId})});const body=await r.json();
 if(body.code!==0){console.log(body);break;}
 console.log('Generation status:',body.data.status);await writeFile('work/live-result.json',JSON.stringify(body.data));
 if(['success','failed'].includes(body.data.status))break;
 await new Promise(r=>setTimeout(r,4000));
}
