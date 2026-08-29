// Permanent regression tests for shared/_json-safe.js (S120 Wave 3).
// Run: node qa/test-json-safe.js  — exits non-zero on any failure.
'use strict';
var TS=require('./index.js');var t=TS.jsonSafe;var fails=0;
function ok(c,m){if(!c){fails++;console.log('FAIL',m);}else console.log('ok  ',m);}
ok(t.formatTokens('{"id":12345678901234567890}',{indent:2}).text.indexOf('12345678901234567890')>=0,'bigint verbatim');
ok(t.formatTokens('{"x":1e400}',{indent:0}).text==='{"x":1e400}','1e400 verbatim (not null)');
ok(t.formatTokens('{"x":0.30000000000000004}',{indent:0}).text==='{"x":0.30000000000000004}','precision decimal verbatim');
ok(t.formatTokens('{"a":1,"a":2,"a":3}',{indent:0}).text==='{"a":1,"a":2,"a":3}','duplicate keys preserved');
ok(t.formatTokens('{"a":1,"a":2}',{indent:0}).dupKeys===1,'dupKeys counted');
ok(t.formatTokens('{"id":12345678901234567890}',{indent:0}).bigNumbers===1,'bigNumbers counted');
ok(t.formatTokens('{"x":1.0,"y":100,"z":0.5}',{indent:0}).bigNumbers===0,'normal numbers not flagged');
ok(t.formatTokens('{"e":"\\u00e9"}',{indent:0}).text==='{"e":"\\u00e9"}','unicode escape verbatim');
ok(t.formatTokens('{"e":"café"}',{indent:0,ascii:true}).text==='{"e":"caf\\u00e9"}','ascii escaping option');
ok(t.formatTokens('{"b":1,"a":2}',{indent:0,sort:'asc'}).text==='{"a":2,"b":1}','sort asc');
ok(t.formatTokens('{"a":1,"b":2}',{indent:0,sort:'desc'}).text==='{"b":2,"a":1}','sort desc');
ok(t.formatTokens('{"a":1}',{indent:'tab'}).text==='{\n\t"a": 1\n}','tab indent');
ok(t.formatTokens('{"a":1}',{indent:4}).text==='{\n    "a": 1\n}','4-space indent');
ok(t.formatTokens('{"a":[],"b":{}}',{indent:2}).text==='{\n  "a": [],\n  "b": {}\n}','empty containers inline');
ok(t.formatTokens('﻿{"a":1}',{indent:0}).text==='{"a":1}','BOM stripped');
// idempotence + round-trip equality (dup-free docs)
var pretty=t.formatTokens('{"u":{"n":"ada","r":[1,2,3]},"ok":true}',{indent:2}).text;
ok(t.formatTokens(pretty,{indent:2}).text===pretty,'idempotent');
ok(JSON.stringify(JSON.parse(pretty))===JSON.stringify(JSON.parse('{"u":{"n":"ada","r":[1,2,3]},"ok":true}')),'round-trip value equality');
// depth safety
var deep='';for(var i=0;i<5000;i++)deep+='[';deep+='1';for(i=0;i<5000;i++)deep+=']';
try{t.formatTokens(deep,{indent:0});console.log('ok   deep handled');}catch(e){ok(!!e.tooDeep,'deep -> clean tooDeep');}
// error positions (engine-independent)
ok(JSON.stringify(t.locateError('{\n  "a": 1,\n}'))==='{"offset":12,"line":3,"column":1}','trailing comma pos');
ok(t.locateError('{"a":')!==null,'eof detected');
ok(t.locateError('{"a":1}')===null,'valid -> null');
console.log(fails===0?'ALL '+21+' CORE TESTS PASS':'FAILURES: '+fails);process.exit(fails?1:0);
