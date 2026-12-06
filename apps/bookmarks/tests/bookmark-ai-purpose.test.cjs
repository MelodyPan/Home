const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../Javascript/bookmark-core.js');
const file=require('../Javascript/bookmark-file.js');
test('AI 用途能儲存、還原、篩選與匯出',()=>{
 const e={id:'one',sourceId:1,title:'Example',url:'https://example.com/',folder:'',domain:'example.com',category:'other',status:'unknown',code:0,reason:'',finalUrl:'https://example.com/'};
 const changes=core.updateBookmarkPurpose({added:[],deletedIds:[]},e,'ai');
 const data=file.createDataFile([e],changes,['one'],'2026-01-01T00:00:00Z');
 const restored=file.readDataFile(JSON.stringify(data));
 const entries=core.mergeLibrary(restored.baseEntries,restored.changes);
 assert.equal(core.getBookmarkPurpose(entries[0]),'ai');
 assert.equal(core.selectBookmarks(entries,{purpose:'ai'}).length,1);
 assert.equal(core.countPurposes(entries).ai,1);
 assert.match(core.createChromeBookmarkHtml(entries),/Example/);
 assert.equal(core.getBookmarkPurpose(core.mergeLibrary([e],core.updateBookmarkPurpose(restored.changes,e,'auto'))[0]),'personal');
});
