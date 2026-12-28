import {createReadStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {load} from '../node.mjs'
const api=await load()
const [path,delimiter=',']=process.argv.slice(2)
if(!path)throw Error('Usage: node tools/stream.mjs FILE [delimiter]')
async function* output(){
  let keys
  for await(const row of api.stream(createReadStream(path),{delimiter})){
    if(!keys){
      if(row.includes('')||new Set(row).size!==row.length)throw Error('Expected unique headers')
      keys=row
    }else yield JSON.stringify(Object.fromEntries(keys.map((key,i)=>[key,row[i]])))+'\n'
  }
}
await pipeline(output(),process.stdout)
