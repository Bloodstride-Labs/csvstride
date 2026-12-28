import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execute} from '../web/workbench/operation.mjs'
import {config} from '../web/workbench/config.mjs'
const sample=Object.fromEntries(config.fields.map(f=>[f.id,f.value]))
const check=(values={})=>execute({...sample,sample:true,...values},url=>readFile(url))
const result=await check()
assert.ok(result.report!==undefined||result.file)

assert.deepEqual(result.report,[{units:'7',id:'002'},{units:'8',id:'003'}])
assert.equal((await check({filter:'',cols:''})).rows[0].city,'Paris, FR')
assert.equal((await check({out:'\t'})).file.ext,'tsv')
await assert.rejects(check({cols:'invalid'}))

console.log('Csvstride workbench checks passed')
