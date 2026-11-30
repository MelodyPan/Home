const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('bookmark purpose components use the same versioned script URLs',()=>{
 const html=fs.readFileSync('src/home.html','utf8');
 const versions=['bookmark-core.js','bookmark-file.js','home.js'].map(name=>html.match(new RegExp('src="Javascript/'+name.replace('.','\\.')+'\\?v=([^"&]+)"'))?.[1]);
 assert.ok(versions.every(Boolean));assert.equal(new Set(versions).size,1);
});
