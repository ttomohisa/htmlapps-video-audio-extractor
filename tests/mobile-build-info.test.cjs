const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../src/index.template.html'),'utf8');
test('App information is unique and final inside the Help scroll body',()=>{
 assert.doesNotMatch(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1],/id="buildVersion"/);
 const help=html.match(/<dialog[^>]*id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)[1];const start=help.search(/<div class="dialog-body"[^>]*>/);let depth=0,end=-1;
 for(const m of help.slice(start).matchAll(/<div\b[^>]*>|<\/div>/g)){depth+=m[0].startsWith('</')?-1:1;if(depth===0){end=start+m.index;break;}}
 assert.ok(end>start);const body=help.slice(start,end);const about=body.match(/<details data-bk-about class="build-details">([\s\S]+)<\/details>\s*$/)?.[1];
 assert.ok(about);
 assert.match(about,/data-i18n="buildInfo"/);
 assert.equal((about.match(/<details(?: data-bk-license)? class="license-details">/g)||[]).length,2);
 for(const id of ["buildVersion", "builtAt", "coreVersion", "lameVersion", "appLicenseText"])assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1);
});
test('only the informational footer hides at the existing workflow breakpoint',()=>{
 const css=html.match(/<style>([\s\S]*?)<\/style>/)[1];const start=css.search(/@media\s*\(max-width:\s*560px\)\s*\{/);assert.ok(start>=0);
 const open=css.indexOf('{',start);let depth=1,end=open+1;for(;end<css.length&&depth;end++){if(css[end]==='{')depth++;if(css[end]==='}')depth--;}
 assert.match(css.slice(open+1,end-1),/(?:^|})\s*footer\s*\{\s*display:\s*none\s*;?\s*\}/);
});
