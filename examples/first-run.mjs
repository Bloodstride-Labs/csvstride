import assert from 'node:assert/strict'
import { load } from '../node.mjs'

const api = await load()
const manifest = 'id,city\r\n0007,"Paris, TX"\r\n0012,Oslo'
const rows = api.records(manifest)
assert.equal(rows.length, 2)
assert.deepEqual(rows[0], {id: '0007', city: 'Paris, TX'})
assert.throws(() => api.records('id,id\n1,2'))
console.log(rows[0].id + ' to ' + rows[0].city)
