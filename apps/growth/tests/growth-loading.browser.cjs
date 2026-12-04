// Verify login and scrolling against a photo-heavy private album with delayed photo bytes.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createGrowthServer}=require('../scripts/server.cjs');
const {createDriveStore}=require('../Javascript/growth-drive.js');
const {fakeDrive}=require('./fixtures/growth-drive-api.cjs');
const generatedToken=require('node:crypto').randomUUID();
(async()=>{
 const api=fakeDrive({browserMetadata:true,token:generatedToken}),writer=createDriveStore({request:api.request,token:()=> generatedToken});
 const photo=new Blob([await fs.readFile(path.resolve(__dirname,'../../../images/logo.png'))],{type:'image/png'});
 const child={id:'child',name:'測試孩子',birthday:'2020-01-01'},document={schemaVersion:1,children:[child],records:[],photoFiles:{}};
 for(let i=0;i<40;i++){
  const id=require('node:crypto').randomUUID()+'.png',uploaded=await writer.uploadPhoto(photo,id,child);
  document.photoFiles[id]=uploaded.fileId;document.records.push({id:'story-'+String(i).padStart(2,'0'),childId:child.id,date:'2026-10-30',title:'故事 '+String(i).padStart(2,'0'),story:'先顯示故事，再載入照片',milestone:'',photos:[id]});
 }
 await writer.create(document);
 const photoFiles=new Set(Object.values(document.photoFiles)),lastFile=document.photoFiles[document.records.at(-1).photos[0]];
 const server=createGrowthServer(path.resolve(__dirname,'..'));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser,releasePhoto;const delayed=new Promise(resolve=>releasePhoto=resolve),reads=new Set(),calls=[],errors=[];
 try{
  browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient(options){return {requestAccessToken(){options.callback({access_token:${JSON.stringify(generatedToken)},expires_in:3600});}}},hasGrantedAllScopes(){return true;}}}};`}));
  await context.route('**/Javascript/site-config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.BookmarksConfig={mode:"drive",googleClientId:"test"};'}));
  await context.route('https://www.googleapis.com/**',async route=>{
   const request=route.request(),url=new URL(request.url()),id=url.pathname.split('/').at(-1);calls.push({url,method:request.method()});
   if(photoFiles.has(id)&&url.searchParams.get('alt')==='media'){reads.add(id);await delayed;}
   const response=await api.request(url.href,{method:request.method(),headers:{Authorization:request.headers().authorization}});
   await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/growth.html');
  await page.locator('#growth-login').click();await page.locator('#growth-cloud-connect').click();
  await page.waitForFunction(()=>!document.querySelector('#add-record').disabled);
  assert.equal(await page.locator('#story-title').textContent(),'故事 00');
  assert(calls.every(call=>call.method==='GET'),'login must not organize Drive');
  assert(calls.filter(call=>call.url.searchParams.has('q')).every(call=>!call.url.searchParams.get('q').includes('-photo')));
  await page.locator('#growth-cloud-close').click();await page.locator('#album-photo').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#growth-login').textContent==='登出');
  await new Promise(resolve=>setTimeout(resolve,250));assert(reads.size>0);assert(reads.size<40);assert(!reads.has(lastFile));
  assert.equal(await page.locator('#story-title').textContent(),'故事 00');assert.equal(await page.locator('#add-record').isEnabled(),true);
  releasePhoto();await page.waitForFunction(()=>document.querySelector('#album-photo').naturalWidth>0);
  await page.locator('#timeline-tab').click();await page.locator('.timeline-item').first().scrollIntoViewIfNeeded();
  await new Promise(resolve=>setTimeout(resolve,250));assert(!reads.has(lastFile),'far timeline photos must remain deferred');
  await page.locator('.timeline-item').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#timeline-list').lastElementChild.querySelector('img').naturalWidth>0);
  assert(reads.has(lastFile));assert(reads.size<40);assert.deepEqual(errors,[]);
  console.log('Photo-heavy login: stories available while photo bytes wait; no Drive writes or photo inventory; offscreen timeline photos wait for scrolling.');
 }finally{releasePhoto();await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
