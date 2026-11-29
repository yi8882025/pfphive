// Browser UI acceptance with controlled auth/payment/image transport. No real charge.
const { chromium, webkit, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = process.env.UI_BASE_URL || 'http://localhost:3224';
const out = path.resolve(process.env.UI_OUTPUT_DIR || 'docs/qa/single-image-purchase/browser');
fs.mkdirSync(out,{recursive:true});
const report=[];
(async()=>{
 for(const [name,engine,device] of [['desktop',chromium,{viewport:{width:1440,height:1000}}],['android',chromium,devices['Pixel 7']],['ios',webkit,devices['iPhone 13']]]) {
  const browser=await engine.launch({headless:true});
  try {
   for(const mode of ['trial','pack-paid','single-paid']) {
    const paid = mode !== 'trial';
    const context=await browser.newContext(device); const page=await context.newPage();
    const errors=[],events=[],checkouts=[];
    const credits={remainingCredits:2,standardAvailable:true,standardUnlocked:true,canDownload:mode==='pack-paid'};
    const profile={id:'controlled-preview-owner',name:'Acceptance',email:'preview@example.invalid',emailVerified:true,credits};
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/api/**',async route=>{
     const req=route.request(),url=new URL(req.url());const json=data=>route.fulfill({json:data});
     if(url.pathname.includes('/auth/get-session')) return json({user:profile,session:{id:'controlled',userId:profile.id,token:'local-ui-only',expiresAt:new Date(Date.now()+3600000).toISOString()}});
     if(url.pathname==='/api/config/get-configs') return json({code:0,data:{google_auth_enabled:'true',stripe_enabled:'true',stripe_checkout_ready:'true',paypal_enabled:'true',paypal_checkout_ready:'true',waffo_enabled:'true',waffo_checkout_ready:'true',default_payment_provider:'waffo'}});
     if(url.pathname==='/api/trial-credits') return json({credits:2});
     if(url.pathname==='/api/user/get-user-info') return json({code:0,data:profile});
     if(url.pathname==='/api/user/get-user-credits') return json({code:0,data:credits});
     if(url.pathname==='/api/events'){events.push(req.postDataJSON());return route.fulfill({status:204});}
     if(url.pathname==='/api/apparel/upload') return json({code:0,data:{key:'controlled-upload.jpg'}});
     if(url.pathname==='/api/apparel/generate'){credits.remainingCredits=0;return json({code:0,data:{id:'controlled-result',status:'pending'}});}
     if(url.pathname==='/api/apparel/query') return json({code:0,data:{id:'controlled-result',status:'success',url:'/api/apparel/preview?id=controlled-result',width:1000,height:1000,canDownload:paid}});
     if(url.pathname==='/api/apparel/preview') return route.fulfill({contentType:'image/jpeg',body:fs.readFileSync(paid?'public/examples/m1-standard.jpg':'docs/qa/trial-preview/watermark-garment-sample.jpg')});
     if(url.pathname==='/api/payment/checkout'){checkouts.push(req.postDataJSON());return json({code:0,data:{checkoutUrl:'https://controlled-checkout.example.invalid/session'}});}
     return json({code:0,data:null});
    });
    await page.route('https://controlled-checkout.example.invalid/**',r=>r.fulfill({contentType:'text/html',body:'<title>Controlled checkout</title>'}));
    await page.goto(base+'/ghost-mannequin',{waitUntil:'networkidle'});
    await page.locator('input[type=file]').first().setInputFiles('public/examples/m1-standard.jpg');
    const label=JSON.parse(fs.readFileSync('src/config/locale/messages/en/pages/ghost-mannequin.json')).generate_label;
    await page.getByRole('button',{name:label,exact:true}).click();
    const action=page.locator(paid?'a[href="/api/apparel/download?id=controlled-result"]':'a[href*="checkout=single-image"]').first();
    await action.waitFor();await action.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
    assert.equal(await page.locator('a[href^="/api/apparel/download"]').count(),paid?1:0);
    assert.equal(await page.getByText('Watermarked preview only.',{exact:false}).count(),paid?0:1);
    assert(await page.locator('img[src="/api/apparel/preview?id=controlled-result"]').count()>0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2),false);
    await page.screenshot({path:path.join(out,`${name}-${mode}.png`)});
    if(!paid){
     const targetHref=await action.getAttribute('href');
     assert.equal(new URL(targetHref,base).searchParams.get('image'),'controlled-result');
     await Promise.all([page.waitForURL('https://controlled-checkout.example.invalid/**'),action.click()]);
     assert.equal(checkouts[0].product_id,'single-image');
     assert.equal(checkouts[0].image_task_id,'controlled-result');
     assert.equal(checkouts[0].payment_provider,'paypal');
     for(const provider of ['Stripe','PayPal','Waffo']) {
       await page.goto(base+'/pricing',{waitUntil:'networkidle'});
       assert((await page.locator('main').innerText()).includes('$0.50'));
       await page.getByRole('button',{name:'Buy 10 images',exact:true}).click();
       const packDialog=page.getByRole('dialog');await packDialog.waitFor();
       assert((await packDialog.innerText()).includes('$2.99'));
       for(const option of ['Stripe','PayPal','Waffo']) assert.equal(await packDialog.getByRole('button',{name:new RegExp(option,'i')}).count(),1);
       await packDialog.getByRole('button',{name:new RegExp(provider,'i')}).click();
       await page.waitForURL('https://controlled-checkout.example.invalid/**');assert.equal(checkouts.at(-1).product_id,'credits-20');
     }

    }
    assert.deepEqual(errors,[]);report.push({name,mode,paid,preview:true,downloadPermission:true,singleAndPackPurchase:!paid,errors});await context.close();
   }
  } finally{await browser.close();}
 }
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({transport:'controlled; no real login/payment/storage',report},null,2)+'\n');console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
