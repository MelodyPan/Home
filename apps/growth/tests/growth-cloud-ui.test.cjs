const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const savedToken=require('node:crypto').randomUUID(),renewedToken=require('node:crypto').randomUUID();
function setup(signedIn=false){
 const elements=new Map();class Element{constructor(){this.textContent='';this.value='';this.options=[];this.listeners={};this.open=false;}addEventListener(name,fn){this.listeners[name]=fn;}replaceChildren(){this.options=[];}append(el){this.options.push(el);}showModal(){this.open=true;}close(){this.open=false;}setAttribute(){} }
 const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 let token,read=0,clear=0,session,now=1000,edits=false,accountId='a',expiresIn=3600;const events={},callbacks=[],store={account:async()=>({id:accountId,email:accountId+'@example.test'}),reset(){},readPhoto:async()=>new Blob(['photo']),uploadPhoto:async()=>({id:'photo.jpg',fileId:'drive-id'})};
 const context={console,Blob,crypto:require('node:crypto').webcrypto,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},Date:class extends Date{static now(){return now;}},setInterval:fn=>callbacks.push(fn),setTimeout,clearTimeout,navigator:{onLine:true},confirm:()=>true,Option:Element,document:{getElementById:get,createElement:()=>new Element(),addEventListener(name,fn){events[name]=fn;},querySelectorAll:()=>[],hidden:false},window:{addEventListener(){},sessionStorage:{}},BookmarksConfig:{googleClientId:'test'},BookmarkLogin:{createLoginCache:()=>({read:()=>signedIn?{token:savedToken,expires:1000000,active:1000}:null,clear(){},save(){}})},GrowthData:{validate:value=>structuredClone(value),empty:()=>({schemaVersion:1,children:[],records:[]})},GrowthDrive:{createDriveStore:options=>{token=options.token;return store;}},BookmarkCloud:{createCloudSession:options=>{session={state:{phase:'ready',account:{id:'a'},document:{schemaVersion:1,children:[],records:[]},revision:['old'],libraries:[],heads:[],online:true,pending:0},setOnline(){},connect:async({resume=false}={})=>{if(!resume)options.clearAuthorization();session.state.phase='connecting';options.onChange(session.state);try{await options.authorize({resume});session.state.account=await store.account();session.state.phase='ready';}catch(error){options.clearAuthorization();session.state.phase='error';session.state.error=error;}options.onChange(session.state);},save:async document=>{session.state.document=document;session.state.phase='error';session.state.error=new Error('failed save');session.state.draft=document;options.onChange(session.state);},disconnect:async()=>{options.clearAuthorization();session.state.account=null;session.state.phase='disconnected';session.state.document=null;options.onChange(session.state);},get hasUnsaved(){return !!this.state.draft;}};session.update=()=>options.onChange(session.state);return session;}}};
 context.google={accounts:{oauth2:{initTokenClient:options=>({requestAccessToken(){options.callback({access_token:renewedToken,expires_in:expiresIn});}}),hasGrantedAllScopes:()=>true}}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('Javascript/growth-cloud-ui.js','utf8'),context);const mounted=context.GrowthCloudUI.mount({onDocument:()=>read++,onState(){},onClear:()=>clear++,onPhotos(){},hasEdits:()=>edits,getDraft:()=>null});return {mounted,session,get,token,store,setConfirm:value=>context.confirm=()=>value,setNow:value=>now=value,setEdits:value=>edits=value,setAccount:value=>accountId=value,setExpiresIn:value=>expiresIn=value,read:()=>read,clear:()=>clear,callbacks,events};
}
test('failed cloud saves reject instead of letting album forms close as if saved',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));assert.equal(view.mounted.editable,true);
 await assert.rejects(view.mounted.save({schemaVersion:1,children:[],records:[]}),/failed save/);assert.equal(view.session.state.draft.schemaVersion,1);
});

test('album bridge treats open edit dialogs as edits, preventing silent refresh of their baseline',()=>{
 const code=fs.readFileSync('Javascript/growth.js','utf8');
 const expression=code.match(/hasEdits:\(\)=>([^,]+),getDraft/)[1];
 const context={state:{dirty:false,busy:false},$:id=>({open:id==='record-dialog'})};
 vm.createContext(context);assert.equal(vm.runInContext('('+expression+')',context),true);
});
test('unconnected albums never fetch private photos or enable edits',()=>{
 const view=setup();assert.equal(view.mounted.editable,false);assert.equal(view.token(),'');assert.equal(view.mounted.photoUrl('any'), '');assert.equal(view.read(),0);
});

test('activity works with the shared login cache that no longer exposes touch',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));assert.doesNotThrow(()=>view.events.pointerdown());
});

test('十多分鐘沒有觸控仍保留有效授權，不自行登出',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));const cleared=view.clear();
 view.setNow(602000);await view.callbacks[0]();
 assert.equal(view.token(),savedToken);assert.equal(view.mounted.editable,true);assert.equal(view.clear(),cleared);
});

test('上傳跨過原本十分鐘閒置界線，不清除照片草稿且可完成',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));view.setEdits(true);
 let finish;view.store.uploadPhoto=()=>new Promise(resolve=>finish=resolve);const cleared=view.clear(),upload=view.mounted.uploadPhoto(new Blob(['photo']),'photo.jpg');
 view.setNow(602000);await view.callbacks[0]();finish({id:'photo.jpg',fileId:'drive-id'});
 assert.equal((await upload).id,'photo.jpg');assert.equal(view.clear(),cleared);
});

test('Google 授權真正到期只停用雲端操作，不清空編輯表單或草稿',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));view.setEdits(true);const cleared=view.clear();
 view.setNow(1000001);await view.callbacks[0]();
 assert.equal(view.token(),'');assert.equal(view.mounted.editable,false);assert.equal(view.clear(),cleared);assert.match(view.get('growth-cloud-message').textContent,/保留/);
});

test('授權到期後可帶著未存表單重新連接原帳號，恢復儲存',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));view.setEdits(true);const cleared=view.clear();view.setNow(1000001);await view.callbacks[0]();
 view.get('growth-cloud-connect').listeners.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(view.token(),renewedToken);assert.equal(view.mounted.editable,true);assert.equal(view.clear(),cleared);
});

test('表單重連選到不同 Google 帳號時停止，不清掉原草稿',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));view.setEdits(true);const cleared=view.clear();view.setNow(1000001);await view.callbacks[0]();view.setAccount('other');
 view.get('growth-cloud-connect').listeners.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(view.mounted.editable,false);assert.equal(view.session.state.account.id,'a');assert.equal(view.clear(),cleared);assert.match(view.get('growth-cloud-message').textContent,/原.*帳號/);
});

test('採用 Google 實際 token 秒數，不額外提早三十秒失效',async()=>{
 const view=setup();view.setExpiresIn(20);view.get('growth-cloud-connect').listeners.click();await new Promise(resolve=>setImmediate(resolve));
 view.setNow(20000);await view.callbacks[0]();assert.equal(view.token(),renewedToken);
 view.setNow(21000);await view.callbacks[0]();assert.equal(view.token(),'');
});

test('上傳途中真正到期仍保留草稿與照片識別碼，原帳號重連可重試',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));view.setEdits(true);const cleared=view.clear(),ids=[];
 let finish;view.store.uploadPhoto=async(blob,id)=>{ids.push(id);if(ids.length===1)await new Promise(resolve=>finish=resolve);return {id,fileId:'drive-id'};};
 const blob=new Blob(['photo'],{type:'image/jpeg'}),upload=view.mounted.uploadPhoto(blob),failed=assert.rejects(upload,/授權已到期/);
 view.setNow(1000001);await view.callbacks[0]();assert.equal(view.get('growth-cloud-connect').disabled,true);finish();await failed;
 assert.equal(view.clear(),cleared);assert.equal(view.get('growth-cloud-connect').disabled,false);
 view.get('growth-cloud-connect').listeners.click();await new Promise(resolve=>setImmediate(resolve));await view.mounted.uploadPhoto(blob);
 assert.equal(ids[1],ids[0]);assert.equal(view.clear(),cleared);
});

test('album manager remains reachable during connection, loading and pending saves',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));
 for(const phase of ['connecting','loading','saving']){
  view.session.state.phase=phase;view.session.state.pending=phase==='saving'?1:0;view.session.update();
  assert.equal(view.get('growth-login').disabled,false,'manager must remain available during '+phase);
  assert.equal(view.get('growth-login').textContent,'登出');
  view.get('growth-login').listeners.click();assert.equal(view.get('growth-drive-dialog').open,true);
  assert.equal(view.get('growth-cloud-connect').disabled,true,'opening status must not enable overlapping authorization');
  view.get('growth-drive-dialog').close();
 }
 view.session.state.phase='error';view.session.state.pending=0;view.session.state.error=new Error('連線失敗');view.session.update();
 assert.equal(view.get('growth-cloud-message').textContent,'連線失敗');assert.equal(view.get('growth-cloud-connect').disabled,false);
});


test('頁首按鈕依實際授權顯示登入或登出，點擊已登入按鈕會清除登入',async()=>{
 const view=setup();assert.equal(view.get('growth-login').textContent,'登入');
 view.get('growth-login').listeners.click();assert.equal(view.get('growth-drive-dialog').open,true);
 view.get('growth-cloud-connect').listeners.click();await new Promise(resolve=>setImmediate(resolve));
 view.get('growth-drive-dialog').close();assert.equal(view.get('growth-login').textContent,'登出');
 view.get('growth-login').listeners.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(view.token(),'');assert.equal(view.get('growth-login').textContent,'登入');assert.equal(view.session.state.phase,'disconnected');
});

test('頁首登出沿用草稿確認，取消時保留登入與表單',async()=>{
 const view=setup(true);await new Promise(resolve=>setImmediate(resolve));view.setEdits(true);view.setConfirm(false);
 view.get('growth-login').listeners.click();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(view.token(),savedToken);assert.equal(view.get('growth-login').textContent,'登出');
 view.setNow(1000001);await view.callbacks[0]();assert.equal(view.get('growth-login').textContent,'登入');
});


function photoViewSetup(observe=true){
 let notify;const watched=new Set(),requested=[],ready=new Map(),context={};
 if(observe)context.IntersectionObserver=class{constructor(callback){notify=callback;}observe(image){watched.add(image);}unobserve(image){watched.delete(image);}disconnect(){watched.clear();}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('Javascript/growth-cloud-ui.js','utf8'),context);
 const view=context.GrowthCloudUI.createPhotoView({photoUrl:id=>{requested.push(id);return ready.get(id)||'';}});
 const image=()=>({isConnected:true,src:'',removeAttribute(){this.src='';}});
 return {view,image,requested,ready,watched,show:image=>notify([{target:image,isIntersecting:true}])};
}
test('畫面外的照片不發出下載，進入畫面才讀取並直接更新圖片',()=>{
 const {view,image,requested,ready,show}=photoViewSetup(),first=image(),far=image();view.bind(first,'first');view.bind(far,'far');assert.deepEqual(requested,[]);
 show(first);assert.deepEqual(requested,['first']);assert.equal(first.src,'');
 ready.set('first','blob:first');view.refresh();assert.equal(first.src,'blob:first');assert(!requested.includes('far'));
 far.isConnected=false;show(far);assert(!requested.includes('far'));
 view.clear();ready.set('first','blob:new');view.refresh();assert.equal(first.src,'');
});
test('不支援可見範圍觀察時仍可載入圖片，替換圖片不套用舊照片',()=>{
 const {view,image,requested,ready}=photoViewSetup(false),img=image();view.bind(img,'old');view.bind(img,'new');ready.set('old','blob:old');ready.set('new','blob:new');view.refresh();assert.equal(img.src,'blob:new');assert.deepEqual(requested,['old','new','new']);
});
