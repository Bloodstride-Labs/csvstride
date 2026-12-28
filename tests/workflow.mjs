import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {run} from '../tools/convert.mjs'
const raw=await readFile(new URL('../examples/input.csv',import.meta.url))
const input=new TextDecoder("utf-8",{fatal:true}).decode(raw)

assert.equal(run(input)[0].id,'001')
for(const delim of ['comma','tab','pipe','semicolon']){
  assert.deepEqual(run(run(input,'comma',delim),delim),run(input))
}
assert.throws(()=>run('a,a\n1,2'))
assert.throws(()=>run(input,'unknown'))

console.log('csvstride workflow checks passed')
