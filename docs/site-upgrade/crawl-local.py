import urllib.request,json,re,html,xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
class Page(HTMLParser):
 def __init__(self):super().__init__();self.h1=0;self.canonical=None;self.robots=None;self.description=None;self.scripts=[];self.script=None;self.text=[];self.skip=False
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='h1':self.h1+=1
  if tag=='link' and a.get('rel')=='canonical':self.canonical=a.get('href')
  if tag=='meta' and a.get('name')=='robots':self.robots=a.get('content')
  if tag=='meta' and a.get('name')=='description':self.description=a.get('content')
  if tag in ['script','style']:self.skip=True
  if tag=='script' and a.get('type')=='application/ld+json':self.script=''
 def handle_data(self,d):
  if self.script is not None:self.script+=d
  elif not self.skip:self.text.append(d)
 def handle_endtag(self,tag):
  if tag=='script' and self.script is not None:
   self.scripts.append(json.loads(self.script));self.script=None
  if tag in ['script','style']:self.skip=False
base='http://localhost:3000'
xml=urllib.request.urlopen(base+'/sitemap.xml').read().decode();Path('docs/site-upgrade/sitemap.xml').write_text(xml)
urls=[x.text for x in ET.fromstring(xml).findall('{*}url/{*}loc')]
results=[]
for url in urls:
 path=urllib.parse.urlsplit(url).path
 try:
  response=urllib.request.urlopen(base+path,timeout=120);s=response.read().decode();p=Page();p.feed(s)
  normalize=lambda t:' '.join(t.split())
  text=normalize(' '.join(p.text));faq=[]
  for obj in p.scripts:
   for item in (obj if isinstance(obj,list) else [obj]):
    if item.get('@type')=='FAQPage':faq+=item.get('mainEntity',[])
  matches=all(normalize(q['name']) in text and normalize(q['acceptedAnswer']['text']) in text for q in faq)
  r={'path':path,'status':response.status,'h1':p.h1,'canonical':p.canonical,'canonicalCorrect':p.canonical==base+path,'robots':p.robots,'faqCount':len(faq),'faqMatches':matches,'descriptionLength':len(p.description or '')}
 except Exception as e:r={'path':path,'error':str(e)}
 results.append(r);Path('docs/site-upgrade/crawl.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(len(results),len(urls),r,flush=True)
