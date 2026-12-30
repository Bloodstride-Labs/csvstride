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

import {importStream as batches} from '../tools/convert.mjs'
{
  const spec={id:{type:'string'},n:{type:'integer'}}
  const src='id,n\r\n"one\ntwo",2\r\nzero,no\r\nα,0'
  const chunks=Array.from(new TextEncoder().encode(src),b=>Uint8Array.of(b))
  const output=[]
  for await(const batch of batches(chunks,spec,{batchSize:2}))output.push(batch)
  assert.deepEqual(output.map(x=>x.through),[3,4])
  assert.equal(output[0].rejected[0].row,3)
  assert.equal(output[0].rejected[0].raw,undefined)
  assert.equal(output[1].accepted[0].data.n,0)
  await assert.rejects(async()=>{for await(const b of batches(chunks,spec,{maxRejects:0}))void b},/budget/)
}

import {profileStream} from '../tools/convert.mjs'
{
  const source=new TextEncoder().encode('id,n,flag,empty\n001,0,true,\n002,-2,false,\n003,,true,')
  const {rows,columns}=await profileStream([source],{distinctLimit:2})
  assert.equal(rows,3)
  assert.deepEqual(columns.map(c=>c.kind),['string','integer','boolean','empty'])
  assert.deepEqual(columns.map(c=>c.distinct),[null,2,2,0])
  assert.equal(columns[0].distinctAtLeast,3)
  assert.equal(columns[1].minimum,-2)
  assert.equal(columns[1].maximum,0)
  assert.equal(columns[1].missing,1)
  await assert.rejects(profileStream([]))
}
{
  // Issue #35: cardinality limits on a streaming profile.
  // Four records: three distinct nonempty ids (A, B, C) and one missing id.
  const source=new TextEncoder().encode('id\nA\nB\nC\n\n')
  const limited=await profileStream([source],{distinctLimit:2})
  assert.equal(limited.rows,4)
  assert.equal(limited.columns[0].missing,1)
  assert.equal(limited.columns[0].distinct,null)
  assert.equal(limited.columns[0].distinctAtLeast,3)
  const exact=await profileStream([source],{distinctLimit:3})
  assert.equal(exact.columns[0].distinct,3)
  assert.equal(exact.columns[0].distinctAtLeast,3)

  // Crossing the limit for one column must not stop profiling its
  // neighbours. Duplicates and empty values do not consume a slot.
  const bytes=new TextEncoder().encode('id,zone\r\nA,北\r\nB,南\r\nA,北\r\n,南\r\n')
  async function* chunks(overflow){
    for(const byte of bytes)yield Uint8Array.of(byte)
    if(overflow)yield new TextEncoder().encode('C,北\r\nD,南\r\n')
  }
  const boundary=await profileStream(chunks(false),{distinctLimit:2})
  assert.deepEqual(boundary.columns.map(c=>[c.distinct,c.distinctAtLeast,c.missing]),
    [[2,2,1],[2,2,0]])
  const exceeded=await profileStream(chunks(true),{distinctLimit:2})
  assert.equal(exceeded.rows,6)
  assert.deepEqual(exceeded.columns.map(c=>[c.distinct,c.distinctAtLeast,c.missing]),
    [[null,3,1],[2,2,0]])
}

// Keep the README example executable from a fresh checkout.
await import('../examples/first-run.mjs')

{
  const schema={cents:{source:'price',type:'decimal',scale:2,nullable:true}}
  const text='price,ref\n-0.1,x\n12.30,y\n,z\n1.001,x\n90071992547409.91,a\n90071992547409.92,b'
  const {accepted,rejected}=importRows(text,schema)
  assert.deepEqual(accepted.map(x=>x.data.cents),[-10,1230,null,Number.MAX_SAFE_INTEGER])
  assert.deepEqual(rejected.map(x=>x.row),[5,7])
  const bytes=new TextEncoder().encode(text),rows=[]
  for await(const batch of batches([bytes.slice(0,12),bytes.slice(12)],schema,{batchSize:2}))
    rows.push(...batch.accepted)
  assert.deepEqual(rows,accepted)
  assert.throws(()=>importRows(text,{price:{type:'decimal'}}))
  for(const bad of ['.5','1.','01','+1','1e3','-',' 2','0.123','１']){
    assert.equal(importRows('price\n'+bad,schema).rejected.length,1)
  }
}
