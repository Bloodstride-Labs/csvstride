# Csvstride

Parse quoted CSV, TSV and pipe-delimited tables without losing embedded newlines or leading zeros. The Blood implementation runs natively and through WebAssembly.

[Live example](https://bloodstride-labs.vercel.app/csvstride) · [C header](csvstride.h) · [Kernel](native/lib.blood) · [Contribute](CONTRIBUTING.md)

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
