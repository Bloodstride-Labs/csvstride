import {readFile,stat} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createCsvstride} from '../web/csvstride.mjs'
const api=await createCsvstride(await readFile(new URL('../web/csvstride.wasm',import.meta.url)))

export function run(text,source='comma',destination='json'){
  const choices=new Map([['comma',','],['tab','\t'],['pipe','|'],['semicolon',';']])
  if(!choices.has(source))throw RangeError('Unknown source delimiter')
  const opts={delimiter:choices.get(source)}
  if(destination==='json')return api.records(text,opts)
  if(!choices.has(destination))throw RangeError('Unknown output format')
  return api.write(api.parse(text,opts),{delimiter:choices.get(destination)})
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const [source,...options]=process.argv.slice(2)
    if(!source)throw Error('Usage: node tools/convert.mjs INPUT comma json')
    const info=await stat(source)
    if(!info.isFile()||info.size>8*1024*1024)throw Error('Expected a regular file within the size limit')
    const raw=await readFile(source)
    if(raw.length>8*1024*1024)throw Error('File grew beyond the size limit')
    const input=new TextDecoder("utf-8",{fatal:true}).decode(raw)
    const result=run(input,...options)
    process.stdout.write(typeof result==='string'?result:JSON.stringify(result)+'\n')
  }catch(error){
    console.error(error.message)
    process.exitCode=1
  }
}
