import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { ProviderFixture } from './fixture';
export default async function Page({searchParams}:{searchParams:Promise<{scenario?:string}>}) {const {scenario}=await searchParams;return <ClientMessages namespaces={['common.payment']}><ProviderFixture scenario={scenario||'both'} /></ClientMessages>;}
