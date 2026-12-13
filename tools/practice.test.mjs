// Run with Playwright and a disposable local Wrangler database on port 8796.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'msedge'});
try {
const ctx=await browser.newContext({baseURL:'http://127.0.0.1:8796'});
const api=ctx.request, path='/api/practice-413/questions', state='/api/practice-state';
const register=async()=>{
 const data={name:'Tester',email:crypto.randomUUID()+'@example.org',password:crypto.randomUUID()};
 assert.equal((await api.post('/api/register',{data})).status(),201);
 return data;
};
const page=await ctx.newPage();
page.on('pageerror',e=>console.error(e.message));
const load=async()=>{
 const sync=page.waitForResponse(r=>r.url().endsWith(state),{timeout:7000});
 if(page.url().endsWith('#study')) await page.reload(); else await page.goto(path+'#study');
 assert.equal((await sync).status(),200);
 await page.waitForFunction(()=>syncReady,null,{timeout:5000});
 return page.evaluate(()=>account);
};
assert.equal((await api.get(path,{maxRedirects:0})).status(),302);
assert.equal((await api.get(state)).status(),401);
const a=await register();
await page.goto('/');
await page.evaluate(()=>localStorage.setItem("pl300-stars","[42]"));
const id=await load();
assert.deepEqual(await page.evaluate(()=>state.stars),[]);
await page.evaluate(()=>{record({n:2},true,['B']);save();});
const write=page.waitForResponse(r=>r.url().endsWith(state)&&r.request().method()==='POST',{timeout:6000});
await page.locator('.star:visible').first().click({timeout:3000});
assert.equal((await write).status(),200);
const stars=await page.evaluate(()=>state.stars);
assert.equal(stars.length,1);
await api.post('/api/logout',{data:{}});
await register();
const headers={'X-Practice-User':id,'If-Match':'0'};
assert.equal((await api.get(state,{headers})).status(),412);
assert.equal((await api.post(state,{headers,data:{data:{}}})).status(),412);
assert.equal((await api.get('/api/admin/overview')).status(),403);
const other=await load();
assert.notEqual(other,id);
assert.deepEqual(await page.evaluate(()=>state.q),{});
assert.deepEqual(await page.evaluate(()=>state.stars),[]);
assert.equal((await api.post(state,{headers:{...headers,'X-Practice-User':other},data:{data:{v:1,stars:[99]}}})).status(),200);
await api.post('/api/logout',{data:{}});
assert.equal((await api.post('/api/login',{data:a})).status(),200);
await page.evaluate(()=>localStorage.clear());
assert.equal(await load(),id);
assert.deepEqual(await page.evaluate(()=>state.stars),stars);
assert.deepEqual(await page.evaluate(()=>state.q[2].pick),['B']);
console.log('PASS guest, study UI, saved stars, stale reads/writes, admin denial, shared browser and server restore');
} finally { await browser.close(); }
