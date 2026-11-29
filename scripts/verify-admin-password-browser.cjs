// Local synthetic credentials only; production mode only inspects public forms.
const { chromium, webkit, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = process.env.ADMIN_LOGIN_BASE || 'http://localhost:3226';
const out = path.resolve(process.env.ADMIN_LOGIN_OUT || 'docs/qa/admin-password/browser');
const local = new URL(base).hostname === 'localhost';
const fixture = local ? JSON.parse(fs.readFileSync(process.env.ADMIN_LOGIN_FIXTURE || '/private/tmp/gmt-admin-login-fixture.json', 'utf8')) : null;
if (fixture) assert.match(fixture.databaseUrl, /^file:\/private\/tmp\//);
fs.mkdirSync(out, { recursive: true });
const report = [];
const ipOctet = require('node:crypto').randomInt(1,200);
async function readSession(page) {
  return page.evaluate(async()=>{let r=await fetch('/api/auth/get-session');if(r.status===429){await new Promise(resolve=>setTimeout(resolve,1100));r=await fetch('/api/auth/get-session');}if(!r.ok)throw new Error('Session read failed: '+r.status);return r.json();});
}
(async () => {
  for (const [index, [name, engine, options]] of [
    ['desktop', chromium, {viewport:{width:1440,height:1000}}],
    ['android', chromium, devices['Pixel 7']],
    ['ios', webkit, devices['iPhone 13']],
  ].entries()) {
    const browser = await engine.launch({headless:true});
    try {
      const context = await browser.newContext({...options, extraHTTPHeaders:{'x-forwarded-for':`198.18.${ipOctet}.${index+1}`}});
      const page = await context.newPage();
      const errors=[];page.on('pageerror',error=>errors.push(error.message));
      for (const locale of ['en','zh','es','pt','ja','vi']) {
        const prefix = locale==='en'?'':`/${locale}`;
        await page.goto(`${base}${prefix}/sign-in?callbackUrl=%2Fadmin`,{waitUntil:'networkidle'});
        await page.locator('input[type=password]').waitFor();
        assert.equal(await page.locator('input[type=email]').count(),1);
        assert.equal(await page.getByRole('button',{name:/Google/}).count(),0);
        assert.equal(await page.locator('input[type=password]').getAttribute('autocomplete'),'current-password');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
        assert.equal(await page.locator('h1').count(),1);
        report.push({device:name,locale,adminForm:true,noOverflow:true});
        if(locale==='zh')await page.screenshot({path:path.join(out,`${name}-admin-form.png`),fullPage:true});
      }
      await page.goto(`${base}/sign-in`,{waitUntil:'networkidle'});
      await page.getByRole('button',{name:/Google/}).waitFor();
      assert.equal(await page.locator('input[type=email],input[type=password]').count(),0);
      report.push({device:name,publicGoogleOnly:true});
      if(fixture){
        await page.goto(`${base}/zh/sign-in?callbackUrl=%2Fadmin&email=${encodeURIComponent(fixture.admin.email)}`,{waitUntil:'networkidle'});
        assert.equal(await page.locator('input[type=email]').inputValue(),fixture.admin.email);
        await page.locator('input[type=password]').fill('wrong-password');
        await page.locator('button[type=submit]').click();
        await page.locator('#sign-in-error').waitFor();
        assert.equal(await page.locator('button[type=submit]').isEnabled(),true);
        await page.locator('input[type=email]').fill(fixture.ordinary.email);
        await page.locator('input[type=password]').fill(fixture.password);
        await page.locator('button[type=submit]').click();
        await page.locator('#sign-in-error').waitFor();
        assert.equal(!!(await readSession(page))?.user,false);
        await page.locator('input[type=email]').fill(fixture.admin.email);
        await page.locator('input[type=password]').fill(fixture.password);
        await page.locator('button[type=submit]').click();
        await page.waitForURL(/\/zh\/admin(?:\?|$)/,{timeout:60000});
        await page.getByRole('heading',{name:'数据看板'}).waitFor({timeout:60000});
        assert.equal((await readSession(page))?.user?.id,fixture.admin.id);
        await page.screenshot({path:path.join(out,`${name}-admin-success.png`),fullPage:false});
        report.push({device:name,wrongPasswordRejected:true,ordinaryUserRejected:true,realLocalPasswordToAdmin:true,standardSession:true});
      }
      assert.deepEqual(errors,[]);
      await context.close();
      fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({base,mode:fixture?'isolated local real password + DB':'production public forms only; no credential submission',results:report},null,2)+'\n');
      console.log(JSON.stringify({device:name,passed:true}));
    }finally{await browser.close();}
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
