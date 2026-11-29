// Isolated authorization/storage fixtures. Never reads customer files.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const esbuild = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] }));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-images-'));
  const outfile = path.join(dir, 'route.cjs');
  await esbuild.build({
    entryPoints: ['src/app/api/admin/task-image/route.ts'], outfile, bundle: true, platform: 'node', format: 'cjs',
    plugins: [{ name: 'fixtures', setup(build) {
      build.onResolve({ filter: /^@\// }, args => ({ path: args.path, namespace: 'fixture' }));
      build.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ contents:
        args.path === '@/core/rbac' ? `exports.PERMISSIONS={AITASKS_READ:'read'};` :
        args.path.endsWith('/ai_task') ? `exports.findAITaskById=async()=>global.fixture.task;` :
        args.path.endsWith('/user') ? `exports.getSignUser=async()=>global.fixture.user;` :
        args.path.endsWith('/rbac') ? `exports.hasPermission=async()=>global.fixture.permission; exports.hasRole=async()=>global.fixture.role;` :
        `exports.inputKeyPrefix=id=>'apparel/'+id+'/input/'; exports.outputKeyFor=(u,id,e)=>'apparel/'+u+'/output/'+id+'.'+e; exports.parseTaskOptions=s=>JSON.parse(s); exports.signPrivateUrl=async()=>{global.fixture.signed++;return 'https://storage.example.test/private'};`
      }));
    }}],
  });
  const {GET} = require(outfile);
  const task = {id:'task',userId:'owner',scene:'apparel-ghost',status:'success',options:JSON.stringify({inputKey:'apparel/owner/input/abc-123.jpg',outputKey:'apparel/owner/output/task.png',references:[{key:'apparel/owner/input/def-456.jpg'}]})};
  const reset = () => global.fixture={user:{id:'admin'},permission:true,role:true,task:{...task},signed:0};
  const request = (image='input') => GET(new Request('https://app.example.test/api/admin/task-image?id=task&image='+image));
  const originalFetch=global.fetch;
  global.fetch=async()=>new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/jpeg'}});
  try {
    reset(); global.fixture.user=null; assert.equal((await request()).status,401);
    reset(); global.fixture.permission=false; assert.equal((await request()).status,403);
    reset(); global.fixture.role=false; assert.equal((await request()).status,403);
    reset(); global.fixture.task.deletedAt=new Date(); assert.equal((await request()).status,404); assert.equal(global.fixture.signed,0);
    reset(); global.fixture.task.options=JSON.stringify({inputKey:'apparel/other/input/abc.jpg'}); assert.equal((await request()).status,404);
    reset(); assert.equal((await request('reference-99')).status,404);
    reset(); global.fixture.task.status='failed'; assert.equal((await request('output')).status,404);
    for (const image of ['input','output','reference-0']) {
      reset(); const res=await request(image); assert.equal(res.status,200); assert.equal(res.headers.get('cache-control'),'private, no-store'); assert.equal((await res.arrayBuffer()).byteLength,3);
    }
    reset(); global.fetch=async()=>new Response(null,{status:404}); assert.equal((await request()).status,404);
    reset(); global.fetch=async()=>new Response('<script>',{headers:{'content-type':'text/html'}}); assert.equal((await request()).status,404);
    console.log('PASS: 12 checks for auth, roles, deletion, ownership, variants, private streaming and missing/unsafe files.');
  } finally { global.fetch=originalFetch; fs.rmSync(dir,{recursive:true,force:true}); }
})().catch(error=>{console.error(error);process.exit(1)});
