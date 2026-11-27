const {test}=require('node:test'),assert=require('node:assert/strict');
const core=require('../Javascript/bookmark-core.js');
const {createDataFile,readDataFile}=require('../Javascript/bookmark-file.js');
const base=[{id:'a',sourceId:1,title:'myQNAPcloud',url:'https://example.com',folder:'書籤列 / 中榮',domain:'example.com',category:'work',status:'reachable',code:200,reason:'成功',finalUrl:'https://example.com'}];
test('manual purpose overrides the original folder, survives a backup and can return to automatic',()=>{
 let changes=core.updateBookmarkPurpose({added:[],deletedIds:[]},base[0],'personal');
 const loaded=readDataFile(JSON.stringify(createDataFile(base,changes,['a'],'2026-10-23T00:00:00Z')));
 let row=core.mergeLibrary(loaded.baseEntries,loaded.changes)[0];
 assert.equal(core.getBookmarkPurpose(row),'personal');assert.equal(row.category,'work');
 assert.equal(core.selectBookmarks([row],{purpose:'personal'}).length,1);
 changes=core.updateBookmarkPurpose(loaded.changes,row,'auto');row=core.mergeLibrary(base,changes)[0];
 assert.equal(core.getBookmarkPurpose(row),'work');
 assert.throws(()=>core.updateBookmarkPurpose(changes,row,'invalid'));
});
test('invalid or unknown purpose overrides are rejected on import',()=>{
 const data=createDataFile(base,{added:[],deletedIds:[]},[],'2026-10-23T00:00:00Z');
 for(const overrides of [{a:'invalid'},{missing:'personal'}])assert.throws(()=>readDataFile(JSON.stringify({...data,changes:{...data.changes,purposeOverrides:overrides}})));
});
