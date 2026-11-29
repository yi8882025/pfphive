'use client';
import { useEffect, useState } from 'react';
import { PaymentResult } from '@/shared/blocks/payment/payment-result';
import { Button } from '@/shared/components/ui/button';
export function ResultFixture({ initialScenario }: { initialScenario: string }) {
 const [scenario,setScenario] = useState(initialScenario);
 const [ready,setReady] = useState(false);
 const [calls,setCalls] = useState(0);
 useEffect(()=>{
   setReady(false); setCalls(0);
   const original=window.fetch;let active=true;
   window.fetch=async(input,init)=>{
     if(String(input).startsWith('/api/payment/status?')) {
       if(active)setCalls(n=>n+1);
       if(scenario==='error')return new Response('{}',{status:503});
       if(scenario==='auth')return new Response('{}',{status:401});
       return Response.json({status:scenario,credits:60,currency:'USD',amount:999});
     }
     return original(input,init);
   };
   setReady(true);
   return()=>{active=false;window.fetch=original;};
 },[scenario]);
 return <><div className="shell space-y-4 pt-6"><strong>LOCAL UI FIXTURE — simulated statuses, no payment or user account</strong><p id="fixture-count">Requests: {calls}</p><div className="flex flex-wrap gap-2">{['pending','paid','failed','refunded','manual_review','error','auth'].map(s=><Button key={s} onClick={()=>{setReady(false);setScenario(s);}}>{s}</Button>)}</div></div>{ready&&<PaymentResult key={scenario} orderNo={'fixture-'+scenario}/>}</>;
}
