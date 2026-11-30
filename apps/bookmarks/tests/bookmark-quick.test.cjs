const {test}=require('node:test'),assert=require('node:assert/strict');
const {orderedFavorites,moveQuick,moveQuickTo}=require('../Javascript/bookmark-quick.js');
const {createDataFile,readDataFile}=require('../Javascript/bookmark-file.js');
const {createManualBookmark}=require('../Javascript/bookmark-core.js');
test('favorite order moves, skips removed favorites, and survives Drive JSON round-trip',()=>{
 const entries=['a','b','c'].map((id,index)=>createManualBookmark({title:id,url:'https://example.com/'+id},'manual-'+id,index)),favorites=entries.map(e=>e.id);
 const changes=moveQuick(entries,favorites,{added:entries,deletedIds:[]},'manual-c',-1),restored=readDataFile(JSON.stringify(createDataFile([],changes,favorites,'1970-01-01T00:00:00Z')));
 assert.deepEqual(orderedFavorites(entries,favorites,restored.changes.quickOrder).map(e=>e.id),['manual-a','manual-c','manual-b']);
 assert.deepEqual(orderedFavorites(entries,['manual-b','manual-c'],restored.changes.quickOrder).map(e=>e.id),['manual-c','manual-b']);
});
test('dragging moves an item to a target position without changing the other purpose',()=>{
 const entries=['a','b','c','d','e'].map(id=>createManualBookmark({title:id,url:'https://example.com/'+id},'manual-'+id,1)),ids=entries.map(e=>e.id),changes={added:entries,deletedIds:[],quickOrder:ids};
 const moved=moveQuickTo(entries,ids,changes,'manual-e','manual-a',['manual-a','manual-c','manual-e']);
 assert.deepEqual(moved.quickOrder,['manual-e','manual-b','manual-a','manual-d','manual-c']);
 assert.deepEqual(moveQuickTo(entries,ids,moved,'manual-e','manual-e',['manual-a','manual-c','manual-e']),moved);
 assert.throws(()=>moveQuickTo(entries,ids,changes,'manual-a','manual-b',['manual-a','manual-c','manual-e']));
});
test('moving within one purpose skips other entries and preserves their relative order',()=>{
 const entries=['a','b','c','d'].map(id=>createManualBookmark({title:id,url:'https://example.com/'+id},'manual-'+id,1)),favorites=entries.map(e=>e.id);
 const changes=moveQuick(entries,favorites,{added:entries,deletedIds:[],quickOrder:favorites},'manual-c',-1,['manual-a','manual-c']);
 assert.deepEqual(changes.quickOrder,['manual-c','manual-b','manual-a','manual-d']);
 assert.deepEqual(moveQuick(entries,favorites,changes,'manual-c',-1,['manual-a','manual-c']),changes);
});
