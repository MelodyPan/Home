const {test}=require('node:test'),assert=require('node:assert/strict');
const {visibleBookmarks,readWorkMode,writeWorkMode}=require('../Javascript/bookmark-core.js');
test('work mode is local to storage, defaults off and excludes personal entries without mutating data',()=>{
 const makeStorage=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)}};
 const workBrowser=makeStorage(),personalBrowser=makeStorage(),rows=[{id:'a',category:'work'},{id:'b',category:'life'},{id:'c',category:'work',purposeOverride:'personal'}];
 assert.equal(readWorkMode(workBrowser),false);assert.equal(writeWorkMode(workBrowser,true),true);
 assert.equal(readWorkMode(workBrowser),true);assert.equal(readWorkMode(personalBrowser),false);
 assert.deepEqual(visibleBookmarks(rows,true).map(e=>e.id),['a']);assert.equal(visibleBookmarks(rows,false).length,3);assert.equal(rows.length,3);
 assert.equal(writeWorkMode(workBrowser,false),true);assert.equal(readWorkMode(workBrowser),false);
});
test('unavailable browser storage never claims a saved mode',()=>{
 const storage={getItem(){throw Error()},setItem(){throw Error()}};
 assert.equal(readWorkMode(storage),false);assert.equal(writeWorkMode(storage,true),false);
});
test('work mode retains AI-purpose bookmarks from the current Drive format',()=>{
 const rows=[{id:'ai',category:'life',purposeOverride:'ai'},{id:'personal',category:'life'}];
 assert.deepEqual(visibleBookmarks(rows,true).map(e=>e.id),['ai']);
});
