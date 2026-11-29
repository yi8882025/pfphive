'use client';
import { useEffect,useState } from 'react';
import { PaymentModal } from '@/shared/blocks/payment/payment-modal';
import { useAppContext } from '@/shared/contexts/app';
import { Button } from '@/shared/components/ui/button';
export function ProviderFixture({scenario}:{scenario:string}) {
 const {fetchConfigs,setIsShowPaymentModal}=useAppContext();
 const [selected,setSelected]=useState('none');
 useEffect(()=>{
  const original=window.fetch;
  window.fetch=async(input,init)=>{
   if(String(input)==='/api/config/get-configs')return Response.json({code:0,data:{default_payment_provider:'waffo',select_payment_enabled:'false',paypal_enabled:scenario==='waffo'?'false':'true',paypal_checkout_ready:scenario==='waffo'?'false':'true',waffo_enabled:scenario==='paypal'?'false':'true',waffo_checkout_ready:scenario==='paypal'?'false':'true',waffo_subscription_ready:scenario==='paypal'?'false':'true'}});
   return original(input,init);
  };
  void fetchConfigs();
  return()=>{window.fetch=original;setIsShowPaymentModal(false);};
 },[fetchConfigs,setIsShowPaymentModal,scenario]);
 return <><style>{'[data-vaul-drawer]{animation:none!important;transition:none!important;transform:translate3d(0,0,0)!important}'}</style><div className="shell space-y-4 py-10"><strong>LOCAL UI FIXTURE — payment choices only; no real checkout</strong><p id="scenario">Scenario: {scenario}</p><p id="selection">Selected: {selected}</p><Button onClick={async()=>{await fetchConfigs();setIsShowPaymentModal(true);}}>Open payment choices</Button></div><PaymentModal isLoading={false} pricingItem={{interval:scenario==='monthly'?'month':'one-time',payment_providers:scenario==='monthly'?['waffo']:undefined,product_id:'fixture',currency:'USD',amount:499}} onCheckout={(_,provider)=>{setSelected(provider||'none');setIsShowPaymentModal(false);}}/></>;
}
