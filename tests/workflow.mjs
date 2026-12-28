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

const {importRows}=await import('../tools/convert.mjs')
const mapped=importRows('id,qty,ok\r\n001,2,true\r\n002,,false\r\n003,03,no\r\n004,0,true',
  {sku:{source:'id'},qty:{type:'integer',nullable:true},ok:{type:'boolean'}})
assert.deepEqual(mapped.accepted.map(x=>x.row),[2,3,5])
assert.deepEqual(mapped.accepted[0].data,{sku:'001',qty:2,ok:true})
assert.equal(mapped.accepted[1].data.qty,null)
assert.equal(mapped.rejected[0].errors.length,2)
assert.equal(mapped.accepted[2].data.qty,0)
assert.throws(()=>importRows('a,a\n1,2',{a:{}}))
