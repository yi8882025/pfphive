import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {eq} from 'drizzle-orm';
import {db} from '@/core/db';
import {user} from '@/config/db/schema';
import {getRemainingCredits} from '@/shared/models/credit';
import {createAITask,updateAITaskById} from '@/shared/models/ai_task';
async function main(){
 const local=JSON.parse(readFileSync('work/preview-account.json','utf8'));
 assert(process.env.DATABASE_URL?.startsWith('file:'),'Local database only');
 const [account]=await db().select().from(user).where(eq(user.email,local.email));assert(account);
 const before=await getRemainingCredits(account.id);
 const task=await createAITask({id:randomUUID(),userId:account.id,mediaType:'image',provider:'apimart',model:'gpt-image-2.5-ext',prompt:'Internal refund verification; no provider call',options:JSON.stringify({style:'chibi',ratio:'1:1'}),status:'pending',costCredits:1,scene:'anime-avatar'});
 assert.equal(await getRemainingCredits(account.id),before-1);
 await Promise.all([1,2,3].map(()=>updateAITaskById(task.id,{status:'failed',taskInfo:JSON.stringify({errorMessage:'Local verification failure'})})));
 assert.equal(await getRemainingCredits(account.id),before);console.log('PASS concurrent failure returns credits exactly once');
 const terminal=await updateAITaskById(task.id,{status:'success'});assert.equal(terminal?.status,'failed');console.log('PASS failed task cannot be resurrected');
}
main().catch(e=>{console.error(e);process.exitCode=1});
