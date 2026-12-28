import assert from 'node:assert/strict'
import {load} from '@bloodstride-labs/csvstride'
const api=await load()
assert.deepEqual(api.records('x,y\n1,2'),[{x:'1',y:'2'}])
import {run} from '@bloodstride-labs/csvstride/workflow'
assert.equal(typeof run,'function')
