# json-safe

Byte-faithful JSON formatting. `JSON.parse` → `JSON.stringify` silently corrupts real-world JSON:

| input | after `JSON.parse` round-trip |
|---|---|
| `{"id": 12345678901234567890}` | `{"id": 12345678901234567168}` — precision lost beyond 2^53 |
| `{"x": 1e400}` | `{"x": null}` |
| `{"a": 1, "a": 2}` | `{"a": 2}` — duplicate key dropped without warning |
| `{"s": "é"}` | escape rewritten |

`json-safe` is a token-level engine instead: it parses to an AST that keeps the **original scalar lexemes**, then re-emits them verbatim. Big integers, exotic numbers and escapes survive byte-for-byte; duplicate keys are preserved and counted so a UI can warn.

109 lines. Pure, synchronous, zero dependencies. Runs in any browser and Node.

## Usage

```js
// Node
const { jsonSafe } = require('./index.js');

// Browser: <script src="index.js"></script> → window.TS.jsonSafe

const out = jsonSafe.formatTokens('{"id":12345678901234567890}', { indent: 2 });
out.text          // '{\n  "id": 12345678901234567890\n}'  ← verbatim
out.dupKeys       // count of duplicate keys encountered (preserved, not dropped)
out.bigNumbers    // count of numbers that JSON.parse would have corrupted

// minify: indent 0
jsonSafe.formatTokens('{"x": 1e400}', { indent: 0 }).text  // '{"x":1e400}'

// precise error location for invalid input
jsonSafe.locateError('{"a":}')   // { offset: 5, line: 1, column: 6 }
```

API: `formatTokens(src, {indent})`, `locateError(src)`, `stripBom(src)`, `MAX_DEPTH`.

## Tests

```
npm test    # 21 assertions, exits non-zero on failure
```

## Where it runs in production

This is the exact module shipped by the JSON tools on [ToolsSonic](https://toolssonic.com) — free developer tools that run 100% in your browser (no uploads, no account, no tracking):

- [JSON Formatter](https://toolssonic.com/developer/json/json-formatter/)
- [JSON Viewer](https://toolssonic.com/developer/json/json-viewer/)
- [JSON Diff](https://toolssonic.com/developer/json/json-diff/)
- [Prompt JSON Formatter](https://toolssonic.com/ai/prompt/prompt-json-formatter/)

## License

MIT
