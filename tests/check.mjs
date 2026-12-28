import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createCsvstride} from '../web/csvstride.mjs'
const lib=await createCsvstride(await readFile(new URL('../web/csvstride.wasm',import.meta.url)))
assert.deepEqual(lib.parse('\uFEFFa,b\r\n"x,y","a""b"\r\n1,"two\nthree"'),[['a','b'],['x,y','a"b'],['1','two\nthree']])
assert.deepEqual(lib.parse('α\t😀\t',{delimiter:'\t'}),[['α','😀','']])
assert.deepEqual(lib.records('id|name\n0001|Tea',{delimiter:'|'}),[{id:'0001',name:'Tea'}])
const keys=['__proto__','constructor','toString']
const [record]=lib.records(keys.join(',')+'\nfirst,second,third')
assert.equal(Object.getPrototypeOf(record),Object.prototype)
const restored=JSON.parse(JSON.stringify(record))
for(const [i,key] of keys.entries()){
  assert.ok(Object.hasOwn(record,key))
  assert.equal(record[key],['first','second','third'][i])
  assert.equal(restored[key],record[key])
  assert.throws(()=>lib.records(key+','+key+'\na,b'))
}
assert.throws(()=>lib.records('id,id\n1,2'))
assert.throws(()=>lib.parse('a,b\nx'))
assert.throws(()=>lib.parse('"a"b'))
assert.deepEqual(lib.parse(''),[])
assert.deepEqual(lib.parse('\n'),[['']])
for(let i=0;i<200;i++){
  const row=['café',String(i),'"quoted"','a,b','a\r\nb','',String(i*i)].slice(0,1+i%7)
  const fixture=row.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')
  assert.deepEqual(lib.parse(fixture),[row])
}

console.log('Csvstride checks passed')

for(const delimiter of [',',';','|','\t']){
  const table=[['','a"b','a,b','é'],['a\r\nb','\t','1|2','']]
  assert.deepEqual(lib.parse(lib.write(table,{delimiter}),{delimiter}),table)
  assert.deepEqual(lib.parse(lib.write([['']])),[['']])
}
assert.equal(lib.write([]),'')
for(const rows of [[['a'],[]],[['\0']],[[null]],[['\ud800']]])assert.throws(()=>lib.write(rows))

{
  const collect=async (bytes,opts)=>{const out=[];for await(const r of lib.stream(bytes,opts))out.push(r);return out}
  const text='\uFEFFa,b\r\n"α\n😀","x""y"\r\n"",'
  const raw=new TextEncoder().encode(text)
  for(let i=0;i<=raw.length;i++)assert.deepEqual(await collect([raw.slice(0,i),raw.slice(i)]),lib.parse(text))
  for(const bad of ['a,b\nx','"x','a\u0001'])await assert.rejects(collect([new TextEncoder().encode(bad)]))
  await assert.rejects(collect([Uint8Array.of(195)]))
  await assert.rejects(collect([raw],{maxRecordBytes:3}))
}

{
  for(const delimiter of [',',';','|','\t']){
    const content=['id','name'].join(delimiter)+'\r\n1'+delimiter+'"a,b;|\t"'
    assert.equal(lib.inspect(content).delimiter,delimiter)
    assert.deepEqual(lib.autoRecords(content),[{id:'1',name:'a,b;|\t'}])
  }
  assert.equal(lib.inspect('a;b,c\n1;2,3').status,'ambiguous')
  assert.equal(lib.inspect('a,a\n1,2').status,'invalid-header')
  assert.equal(lib.inspect('a,b\n1').candidates[0].mismatches[0].record,2)
  assert.throws(()=>lib.autoRecords('a\n1'),/unknown/)
}

{
  const rows=[['id','label'],['001','x"y'],['002','α,\r\n😀'],['003','']]
  const collect=async (source,options)=>{
    const data=[]
    for await(const part of lib.writeStream(source,options))data.push(part)
    return Buffer.concat(data).toString('utf8')
  }
  for(const delimiter of [',',';','|','\t'])for(const targetBytes of [1,14,65536])
    assert.equal(await collect(rows,{targetBytes,delimiter}),lib.write(rows,{delimiter}))
  async function* reused(){
    const row=['a']
    yield row
    row[0]='b';yield row
  }
  assert.equal(await collect(reused()),lib.write([['a'],['b']]))
  await assert.rejects(collect([['a'],['b','c']]),/record 2/)
  const ctrl=new AbortController()
  ctrl.abort()
  await assert.rejects(collect(rows,{signal:ctrl.signal}),{name:'AbortError'})
}
