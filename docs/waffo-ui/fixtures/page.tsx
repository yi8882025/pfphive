import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { ResultFixture } from './fixture';
export default async function Page({searchParams}:{searchParams:Promise<{scenario?:string}>}) {const {scenario}=await searchParams;return <ClientMessages namespaces={['common.payment_result']}><ResultFixture initialScenario={scenario||'pending'} /></ClientMessages>;}
