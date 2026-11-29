import { ReactNode } from 'react';
import Script from 'next/script';

import { PlausibleConversions } from '@/shared/blocks/common/plausible-conversions';

import { AnalyticsConfigs, AnalyticsProvider } from '.';

/**
 * Plausible analytics configs
 * @docs https://plausible.io/docs/integration-guides
 */
export interface PlausibleAnalyticsConfigs extends AnalyticsConfigs {
  domain: string; // data domain
  src: string; // script src
}

/**
 * Plausible provider
 * @website https://plausible.io/
 */
export class PlausibleAnalyticsProvider implements AnalyticsProvider {
  readonly name = 'plausible';

  configs: PlausibleAnalyticsConfigs;

  constructor(configs: PlausibleAnalyticsConfigs) {
    this.configs = configs;
  }

  getMetaTags(): ReactNode {
    if (this.configs.src !== '/stats/script.js') return null;
    return <>
      <script dangerouslySetInnerHTML={{ __html: `
        window.plausible = window.plausible || function(){(plausible.q=plausible.q||[]).push(arguments)};
        plausible.init=plausible.init||function(i){plausible.o=i||{}};
        plausible.init({
          endpoint:'/stats/event.json', formSubmissions:false, fileDownloads:false, outboundLinks:false,
          transformRequest: function(event) {
            var page=new URL(event.u || location.href);
            if (/(?:^|; )gmt_internal=1(?:;|$)/.test(document.cookie) ||
                /(?:^|\\/)(admin|auth-popup|auth-callback|phone-upload)(?:\\/|$)/.test(page.pathname) ||
                page.searchParams.get('analytics')==='off' ||
                page.searchParams.get('utm_medium')==='qa' ||
                page.searchParams.get('utm_source')==='plausible-check') return null;
            var clean=new URL(page.origin + page.pathname);
            for(var key of ['utm_source','utm_medium','utm_campaign']){
              var value=page.searchParams.get(key);
              if(value && /^[a-zA-Z0-9_. -]{1,100}$/.test(value)) clean.searchParams.set(key,value);
            }
            event.u=clean.href;
            if(event.r){ try {event.r=new URL(event.r).origin} catch {delete event.r} }
            if(event.n!=='Signup' && event.n!=='Purchase') delete event.p;
            return event;
          }
        });
      ` }} />
      <script async src="/stats/script.js" />
    </>;
  }

  getHeadScripts(): ReactNode {
    if (this.configs.src === '/stats/script.js') return <PlausibleConversions />;
    return (
      <>
        <PlausibleConversions />
        {/* Plausible Analytics */}
        <Script
          id={this.name}
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              window.plausible = window.plausible || function() { (window.plausible.q = window.plausible.q || []).push(arguments) }
            `,
          }}
        />
        <Script
          data-domain={this.configs.domain}
          src={this.configs.src}
          strategy="afterInteractive"
          defer
          async
        />
      </>
    );
  }
}
