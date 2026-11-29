"""Read-only public production acceptance; never creates accounts/orders/payments."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.title = self.h1 = self.description = ''
        self.tag = None
        self.links = []
        self.anchor = None
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ('title', 'h1'): self.tag = tag
        if tag == 'meta' and attrs.get('name') == 'description':
            self.description = attrs.get('content', '')
        if tag == 'a': self.anchor = [attrs.get('href', ''), '']
    def handle_endtag(self, tag):
        if tag == self.tag: self.tag = None
        if tag == 'a' and self.anchor:
            self.links.append(self.anchor)
            self.anchor = None
    def handle_data(self, data):
        if self.tag: setattr(self, self.tag, getattr(self, self.tag) + data)
        if self.anchor: self.anchor[1] += data

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='https://www.ghostmannequintool.com')
    ap.add_argument('--baseline', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    baseline = json.loads(Path(args.baseline).read_text())
    sources = ['/ghost-mannequin', '/flat-lay', '/clothing-photo-editor',
               '/guides/clothing-product-photo-requirements',
               '/guides/clothing-product-photography-cost']
    pricing = ['/pricing'] + [f'/{lang}/pricing' for lang in ('zh','es','pt','ja','vi')]
    routes = set(baseline) | set(sources) | set(pricing) | {'/llms.txt','/api/trial-credits'}
    def fetch(route):
        with urlopen(Request(args.base.rstrip('/') + route,
                headers={'User-Agent': 'GhostMannequin-ReleaseVerification/1.0'}), timeout=45) as response:
            assert response.status == 200, (route, response.status)
            return route, response.read().decode('utf-8')
    with ThreadPoolExecutor(max_workers=4) as pool:
        pages = dict(pool.map(fetch, routes))
    frozen = {}
    norm = lambda text: re.sub(r'\s+', ' ', text).strip()
    for route, expected in baseline.items():
        p = Page(pages[route])
        actual = {k: norm(getattr(p,k)) for k in ('title','h1','description')}
        for k,v in actual.items(): assert v == norm(expected[k]), (route,k,v,expected[k])
        frozen[route] = actual
    for route in pricing:
        for amount in ('$0.50','$2.99','$6.99','$14.99'): assert amount in pages[route], (route,amount)
        assert 'data-unit-price=' in pages[route], route
        assert 'not a larger download' not in pages[route]
        assert 'Monthly plans</button>' not in pages[route]
    for route in ('/','/ghost-mannequin','/flat-lay','/clothing-photo-editor'):
        assert 'data-seller-benefits' in pages[route], route
        assert 'data-detail-evidence' in pages[route], route
        assert 'data-example-actions' in pages[route], route
    links = []
    for route in sources:
        anchors = [text for href,text in Page(pages[route]).links if href == '/remove-hanger-from-photo']
        assert anchors, route
        links.append({'source':route,'target':'/remove-hanger-from-photo','anchors':anchors})
    assert json.loads(pages['/api/trial-credits'])['credits'] == 2
    assert '/guides/how-to-take-pictures-of-clothes-to-sell' in pages['/llms.txt']
    req = Request(args.base.rstrip('/')+'/api/config/get-configs', data=b'{}',
                  headers={'Content-Type':'application/json','Origin':args.base}, method='POST')
    with urlopen(req, timeout=45) as res: data=json.load(res)['data']
    ready={k:data.get(k) for k in ('stripe_checkout_ready','paypal_checkout_ready','waffo_checkout_ready','default_payment_provider')}
    assert all(ready[k]=='true' for k in ('stripe_checkout_ready','paypal_checkout_ready','waffo_checkout_ready')), ready
    report={'verifiedAt':datetime.now(timezone.utc).isoformat(),'base':args.base,'routesHTTP200':sorted(routes),
            'frozenMetadata':frozen,'contextualLinks':links,'pricingLocales':pricing,'trialCredits':2,
            'paymentReadiness':ready,'llmsEntryPresent':True,'realPaymentsPerformed':False}
    Path(args.out).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'verifiedRoutes':len(routes),'frozenPages':len(frozen),'trialCredits':2,'paymentReadiness':ready},indent=2))

if __name__ == '__main__': main()
