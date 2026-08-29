/* ToolsSonic _json-safe.js — S120 Wave 3 shared correctness core.
   Token-level JSON engine used by json-formatter / json-beautifier / json-minifier
   (and any future JSON tool). Why it exists: JSON.parse -> JSON.stringify silently
   corrupts data — integers beyond 2^53 lose precision, 1e400 becomes null,
   duplicate keys are dropped, and \u escapes are rewritten. This engine re-emits
   the original lexemes, so numbers and escapes survive byte-for-byte and
   duplicate keys are preserved (with a count so the UI can warn).
   Pure, synchronous, no dependencies. */
(function(TS){'use strict';
  var MAX_DEPTH=2000;
  function stripBom(s){return s.charCodeAt(0)===0xFEFF?s.slice(1):s;}
  function isDigit(c){return c>='0'&&c<='9';}

  // ── tokenizing parser: AST keeps raw scalar lexemes; objects keep duplicate keys ──
  function parse(src){
    var i=0,n=src.length,meta={dupKeys:0,bigNumbers:0,depth:0};
    function ws(){while(i<n){var c=src[i];if(c===' '||c==='\t'||c==='\n'||c==='\r')i++;else break;}}
    function fail(off){var e=new Error('json-syntax');e.jsonOffset=off;throw e;}
    function str(){var s0=i;i++;for(;;){if(i>=n)fail(i);var c=src[i];
      if(c==='"'){i++;return src.slice(s0,i);}
      if(c==='\\'){var e=src[i+1];if(e===undefined)fail(i);
        if('"\\/bfnrt'.indexOf(e)>=0){i+=2;continue;}
        if(e==='u'){var h=src.slice(i+2,i+6);if(!/^[0-9a-fA-F]{4}$/.test(h))fail(i);i+=6;continue;}
        fail(i);}
      if(c.charCodeAt(0)<0x20)fail(i);
      i++;}}
    function num(){var s0=i;if(src[i]==='-')i++;
      if(src[i]==='0')i++;else if(isDigit(src[i])){while(isDigit(src[i]))i++;}else fail(i);
      if(src[i]==='.'){i++;if(!isDigit(src[i]))fail(i);while(isDigit(src[i]))i++;}
      if(src[i]==='e'||src[i]==='E'){i++;if(src[i]==='+'||src[i]==='-')i++;if(!isDigit(src[i]))fail(i);while(isDigit(src[i]))i++;}
      var raw=src.slice(s0,i);
      // big-number detection: value cannot survive a JS Number round-trip
      var v=Number(raw);
      if(!isFinite(v)||(String(v)!==raw&&(Math.abs(v)>9007199254740991||raw.replace(/[^0-9]/g,'').length>15)))meta.bigNumbers++;
      return raw;}
    function lit(word){if(src.substr(i,word.length)===word){i+=word.length;return word;}fail(i);}
    function value(d){if(d>MAX_DEPTH){var e=new Error('json-too-deep');e.tooDeep=true;throw e;}
      ws();var c=src[i];if(c===undefined)fail(i);
      if(c==='{')return obj(d);if(c==='[')return arr(d);
      if(c==='"')return {k:0,raw:str()};
      if(c==='-'||isDigit(c))return {k:0,raw:num()};
      if(c==='t')return {k:0,raw:lit('true')};
      if(c==='f')return {k:0,raw:lit('false')};
      if(c==='n')return {k:0,raw:lit('null')};
      fail(i);}
    function arr(d){i++;var items=[];ws();if(src[i]===']'){i++;return {k:1,items:items};}
      for(;;){items.push(value(d+1));ws();var c=src[i];
        if(c===','){i++;continue;}if(c===']'){i++;return {k:1,items:items};}fail(i);}}
    function obj(d){i++;var members=[],seen={};ws();if(src[i]==='}'){i++;return {k:2,members:members};}
      for(;;){ws();if(src[i]!=='"')fail(i);var kr=str();var key;
        try{key=JSON.parse(kr);}catch(e){key=kr;}
        if(Object.prototype.hasOwnProperty.call(seen,key))meta.dupKeys++;seen[key]=1;
        ws();if(src[i]!==':')fail(i);i++;
        members.push({keyRaw:kr,key:key,val:value(d+1)});ws();var c=src[i];
        if(c===','){i++;continue;}if(c==='}'){i++;return {k:2,members:members};}fail(i);}}
    var ast=value(0);ws();if(i<n)fail(i);
    return {ast:ast,meta:meta};
  }

  // ── serializer: indent number|'tab'|0(compact); sort keep|asc|desc; ascii escape ──
  function serialize(ast,opts){
    var compact=opts.indent===0||opts.indent==='0';
    var unit=compact?'':(opts.indent==='tab'?'\t':new Array((Number(opts.indent)||2)+1).join(' '));
    var nl=compact?'':'\n', colon=compact?':':': ';
    var sort=opts.sort||'keep';
    var ascii=!!opts.ascii;
    function escStr(raw){if(!ascii)return raw;
      return raw.replace(/[\u007f-\uffff]/g,function(c){return '\\u'+('0000'+c.charCodeAt(0).toString(16)).slice(-4);});}
    var out=[];
    function pad(d){if(compact)return '';var s='';for(var x=0;x<d;x++)s+=unit;return s;}
    function write(node,d){if(d>MAX_DEPTH){var e=new Error('json-too-deep');e.tooDeep=true;throw e;}
      if(node.k===0){out.push(node.raw.charAt(0)==='"'?escStr(node.raw):node.raw);return;}
      if(node.k===1){if(!node.items.length){out.push('[]');return;}
        out.push('[',nl);
        for(var i2=0;i2<node.items.length;i2++){out.push(pad(d+1));write(node.items[i2],d+1);if(i2<node.items.length-1)out.push(',');out.push(nl);}
        out.push(pad(d),']');return;}
      var ms=node.members;
      if(sort!=='keep'){ms=ms.slice().sort(function(a,b){var r=a.key<b.key?-1:a.key>b.key?1:0;return sort==='desc'?-r:r;});}
      if(!ms.length){out.push('{}');return;}
      out.push('{',nl);
      for(var j=0;j<ms.length;j++){out.push(pad(d+1),escStr(ms[j].keyRaw),colon);write(ms[j].val,d+1);if(j<ms.length-1)out.push(',');out.push(nl);}
      out.push(pad(d),'}');}
    write(ast,0);
    return out.join('');
  }

  /** Format JSON text losslessly. Returns {text, dupKeys, bigNumbers}.
      Throws {jsonOffset} on syntax error, {tooDeep} on pathological nesting. */
  function formatTokens(input,opts){
    opts=opts||{};
    var src=stripBom(String(input));
    var p=parse(src);
    var text=serialize(p.ast,opts);
    return {text:text,dupKeys:p.meta.dupKeys,bigNumbers:p.meta.bigNumbers};
  }

  /** Browser-independent first-error position: {offset,line,column} or null if valid. */
  function locateError(input){
    var src=stripBom(String(input));
    try{parse(src);return null;}
    catch(e){var off=typeof e.jsonOffset==='number'?e.jsonOffset:0;
      if(off>src.length)off=src.length;
      var before=src.slice(0,off),line=1,col=1;
      for(var i=0;i<before.length;i++){if(before[i]==='\n'){line++;col=1;}else col++;}
      return {offset:off,line:line,column:col};}
  }

  TS.jsonSafe={stripBom:stripBom,formatTokens:formatTokens,locateError:locateError,MAX_DEPTH:MAX_DEPTH};
})(typeof window!=='undefined'?(window.TS=window.TS||{}):(module.exports=module.exports||{}));
