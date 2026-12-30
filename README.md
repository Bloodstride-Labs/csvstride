# Csvstride

Parse quoted CSV, TSV and pipe-delimited tables without losing embedded newlines or leading zeros. The Blood implementation runs natively and through WebAssembly.

[Live example](https://bloodstride-labs.vercel.app/csvstride) · [C header](csvstride.h) · [Kernel](native/lib.blood) · [Contribute](CONTRIBUTING.md)

**Try it offline** · [Read a quoted shipping manifest](examples/first-run.mjs) · [Find an open starter task](https://github.com/Bloodstride-Labs/csvstride/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+-linked%3Apr+label%3A%22good+first+issue%22)

Keep leading zeros in shipment IDs and embedded commas in city names. From this checkout with Node.js 22+, run `node examples/first-run.mjs`. Expect `0007 to Paris, TX`.

**[Open the workbench · Clean a table export](https://csvstride.vercel.app/workbench/)**

Choose and reorder fields, filter on a literal value, then export a new delimited table or a JSON records file. Enter unique headers. Leave the column list blank to keep all fields. Delimited exports are quoted, but spreadsheet formulas remain literal input. Use trusted data. Limit 1 MiB.

For a local preview, run `python -m http.server 8000 --bind 127.0.0.1 --directory web` from this checkout and open [the local workbench](http://127.0.0.1:8000/workbench/). Run `node tests/workbench.mjs` to exercise the sample and error cases.

## Convert delimited files to records and back

Read a CSV export into a JSON array of records or re-encode it with a different delimiter. The new Blood writer quotes every cell, doubles embedded quotes and preserves embedded line breaks.

~~~sh
node tools/convert.mjs examples/input.csv comma json
~~~

Run from the repository root with Node.js 22 or newer. The result goes to standard output. Redirect it to a new file to use it in another tool. The command accepts regular files up to 8 MiB. Use comma, tab, pipe or semicolon for the source and destination, or json for record output. Only record mode requires unique, nonempty headers. The parser and encoder limit inputs to 4 MiB and 500,000 fields. In JavaScript use lib.write(rows, {delimiter}) with rectangular string rows. The native csv_write takes UTF-8 cells terminated by NUL, a column count and delimiter byte. Pass zero output capacity to query size. Short buffers return −2 without writes, invalid input returns −1. Quoting does not neutralize spreadsheet formulas.

Import the named function `run` from `./tools/convert.mjs` for programmatic use. See [the workflow tests](tests/workflow.mjs) for input and output examples.

## Quickstart

Use Node 22 or newer. The WebAssembly module is included.

```sh
git clone https://github.com/Bloodstride-Labs/csvstride.git
cd csvstride
node tests/check.mjs
```

Save as example.mjs in the repo root and run `node example.mjs`.

```js
import {readFile} from 'node:fs/promises'
import {createCsvstride} from './web/csvstride.mjs'
const lib = await createCsvstride(await readFile('./web/csvstride.wasm'))
const rows = lib.parse('name,city\nAna,"Paris, FR"')
console.log(rows) // [['name', 'city'], ['Ana', 'Paris, FR']]
console.log(lib.records('id|name\n001|Tea', {delimiter:'|'}))
```

## Input and error handling

Use parse(text, {delimiter, strict}) for arrays or records(text, {delimiter}) for keyed rows. Quoted fields support double quotes escaped by doubling and embedded line breaks. Strict mode rejects uneven rows by default. Records require unique nonempty headers. Empty input yields no rows. There is no numeric inference. Limits are 4 MiB and 500,000 cells.

The JavaScript binding throws on bad inputs. The native API returns a negative status for malformed input or insufficient output space. Discard partial output on failure. For csv_rows use the delimiter byte, strict flag and a UTF-8 output buffer. The result is a JSON array of string rows. A zero capacity asks for the required length.

## Browser

Run `python -m http.server 8000 --bind 127.0.0.1 --directory web` and open <http://127.0.0.1:8000/>. In a browser import the adapter and call `await createCsvstride()` without a file argument. The demo processes data locally.

[Native build and test commands](CONTRIBUTING.md#verify-a-checkout) · [MIT license](LICENSE)

## Install a local release candidate

Use Node.js 22+ and npm. From this checkout run `npm pack --ignore-scripts`. In a separate project install the resulting file with `npm install --offline --ignore-scripts /path/to/package.tgz`, replacing the path with the printed tarball name. The package is marked private to prevent accidental publication. No registry release is implied.

~~~js
import {load} from '@bloodstride-labs/csvstride'
const api = await load()
console.log(Object.keys(api))
~~~

The workflow subpath exports run for the file workflow. Use `python tests/package_check.py` for a clean offline installation and consumer check.

## Validate and quarantine imported records

Use importRows from the workflow module. For example, `importRows(text, {sku:{source:'id'}, qty:{type:'integer',nullable:true}, active:{type:'boolean'}})` returns accepted and rejected arrays. Each entry carries the one-based CSV record number including the header. Rejects include raw cells and all validation errors. Empty required values, noncanonical integers and booleans other than lowercase true or false fail. Unspecified types stay strings, preserving leading zeros. Structural parse failures stop the entire import.

## Convert files larger than memory

Run `node tools/stream.mjs input.csv > rows.ndjson` from a checkout. The command honors stdout backpressure and requires unique nonempty headers. An invalid later row can leave earlier records on stdout. Use a temporary destination before publishing.

In JavaScript use `for await (const row of api.stream(byteChunks, {delimiter:','}))`. This yields string arrays including the header. The Blood scanner carries quote and line state between reads. The adapter decodes split UTF-8, validates widths and limits individual records to 4 MiB and 500,000 fields. Set maxRecordBytes for a stricter bound. The reader retains the caller's current chunk plus a row and a 64 KiB scan buffer.

On Windows with Node v26.2.0, scanning 32,886 records (6,484,822 bytes, 18 copies of the weekly event rows) with 64 KiB reads reported 56,980 KiB process peak RSS. This includes the runtime and is one observation, not a memory guarantee.

## Validate large files as batches

Use `for await (const batch of importStream(chunks, {id:{}, amount:{type:'integer'}}, {batchSize:500,maxRejects:10}))` from the workflow entry point. Supply byte chunks. Each batch separates accepted data from field errors, with a cumulative reject count and the last logical record number including the header. Rejects omit source cells unless includeRaw is enabled. Missing columns, malformed CSV and excess rejects stop the stream. Prior batches may already have been consumed. Stage writes until the import succeeds when partial commits are unacceptable.

## Inspect an unfamiliar delimited file

Call `api.inspect(text)` to compare comma, tab, pipe and semicolon input using the Blood CSV parser. Each candidate reports mismatched record widths and duplicate or empty header positions. `api.autoRecords(text)` requires exactly one consistent multi-column candidate with a valid header and at least one data row. Ambiguous, header-only and single-column data require an explicit delimiter. Use complete records up to 4 MiB. This convenience method trades extra parsing passes for diagnostics.

## Stream a delimited export

Pass an iterable of equal-width string arrays to `api.writeStream(rows,{delimiter:';',targetBytes:65536,maxRows:1024})`. Consume the UTF-8 chunks with a stream pipeline. Rows are snapshotted before advancing the producer. Blood handles quoting and CRLF separators across batches. A single record can exceed the target but must fit the 4 MiB writer limit. Pass an AbortSignal as signal to stop between records. Stage the destination if earlier chunks must be discarded after a later error.

## Profile an incoming feed before choosing types

Import profileStream from the workflow entry point and await `profileStream(chunks,{distinctLimit:256})`. The result reports logical rows, missing cells, conservative kinds, exact integer extrema and distinct counts per field. Empty strings are missing. Leading zeros, decimals and unsafe integers keep a string classification. Exact sets stop at the per-column limit or an estimated shared 8 MiB sample budget. When distinct is null, use distinctAtLeast. Samples are never included in the output. The parser accepts at most 1,024 columns for profiling.

The distinct set is bounded per column. With this four-record feed (one missing id, three distinct nonempty ids):

```
id
A
B
C

```

`distinctLimit 2` reports `distinct` null and `distinctAtLeast` 3 because the set filled at two ids before the third arrived, while `distinctLimit 3` reports `distinct` 3 and `distinctAtLeast` 3. Run it without a compiler using the prebuilt WebAssembly module:

~~~sh
node --input-type=module -e "
import {profileStream} from './tools/convert.mjs'
const enc=new TextEncoder()
const chunks=[enc.encode('id\nA\nB\nC\n\n')]
;(async()=>{
  for(const limit of [2,3]){
    const {columns}=await profileStream(chunks,{distinctLimit:limit})
    console.log('distinctLimit',limit,'distinct',columns[0].distinct,'distinctAtLeast',columns[0].distinctAtLeast,'missing',columns[0].missing)
  }
})()
"
~~~

When `distinct` is null, use `distinctAtLeast` as the conservative lower bound before choosing a key type.

## Import decimal values without floating-point rounding

Pass <code>{cents:{source:'price',type:'decimal',scale:2,nullable:true}}</code> to importRows or importStream. A value of -0.1 yields -10 and 12.30 yields 1230. Empty nullable fields produce null. The same conversion is available as <code>api.scaled('12.30',2)</code>.

Choose a scale from 0 through 12. The Blood parser requires integer digits, an optional leading minus and at most that many fractional digits. Leading zeros on multi-digit integers, exponents, whitespace and excess precision are rejected. It never rounds. The scaled result must be a safe JavaScript integer. In C, csv_scaled takes up to 32 ASCII bytes and writes one disjoint int64 slot on success (1). Invalid input (−1) or overflow (−2) leaves it unchanged.
