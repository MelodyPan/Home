const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
test('AI 常用收藏依 AI 工具分類篩選，保留工作及生活用途', () => {
 const root = path.join(__dirname, '..');
 const source = fs.readFileSync(path.join(root,'Javascript/home.js'),'utf8');
 const match = source.match(/function matchesQuickPurpose\(entry,purpose\)\{[^}]+\}/);
 assert.ok(match);
 const matches = vm.runInNewContext('(' + match[0] + ')', {getBookmarkPurpose:e=>e.purpose});
 assert.equal(matches({category:'ai',purpose:'work'},'ai'),true);
 assert.equal(matches({category:'ai',purpose:'work'},'work'),false);
 assert.equal(matches({category:'ai',purpose:'work',purposeOverride:'work'},'ai'),true);
 assert.equal(matches({category:'ai',purpose:'work',purposeOverride:'work'},'work'),false);
 assert.equal(matches({category:'work',purpose:'work'},'ai'),false);
 assert.equal(matches({category:'life',purpose:'personal'},'personal'),true);
 for (const name of ['src/home.html','bookmarks.html']) assert.match(fs.readFileSync(path.join(root,name),'utf8'),/data-quick-purpose="ai"[\s\S]*?data-quick-purpose="work"[\s\S]*?data-quick-purpose="personal"/);
});
