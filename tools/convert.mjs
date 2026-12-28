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

// Columns map output names to {source, type, nullable}. Values are never inferred.
export function importRows(text,schema,{delimiter=','}={}){
  const [header,...rows]=api.parse(text,{delimiter})
  const convert=mapper(header,schema)
  const accepted=[],rejected=[]
  for(const [i,row] of rows.entries()){
    const entry=convert(row,i+2)
    if(entry.errors)rejected.push({...entry,raw:row})
    else accepted.push(entry)
  }
  return {accepted,rejected}
}

function mapper(header,schema){
  if(!schema||typeof schema!=='object'||Array.isArray(schema))throw TypeError('Expected a column map')
  const fields=Object.entries(schema)
  if(!fields.length||!header||header.includes('')||new Set(header).size!==header.length)
    throw Error('Use unique nonempty headers and a nonempty schema')
  const plan=fields.map(([name,spec])=>{
    const {source=name,type='string',nullable=false}=spec
    const index=header.indexOf(source)
    if(!name||index<0||!['string','integer','boolean'].includes(type)||typeof nullable!=='boolean')
      throw TypeError('Invalid mapping for '+name)
    return {name,source,index,type,nullable}
  })
  return (row,number)=>{
    const errors=[],cells=[]
    for(const {name,source,index,type,nullable} of plan){
      const raw=row[index]
      let value=raw
      if(raw===''){
        if(!nullable)errors.push({source,reason:'required'})
        value=null
      }else if(type==='integer'){
        if(!/^-?(0|[1-9][0-9]*)$/.test(raw)||!Number.isSafeInteger(+raw))errors.push({source,reason:type})
        else value=Number(raw)
      }else if(type==='boolean'){
        if(!['true','false'].includes(raw))errors.push({source,reason:type})
        else value=raw==='true'
      }
      cells.push([name,value])
    }
    return errors.length?{row:number,errors}:{row:number,data:Object.fromEntries(cells)}
  }
}

export async function* importStream(chunks,schema,{delimiter=',',batchSize=500,maxRejects=Infinity,
    maxRecordBytes=4194304,includeRaw=false}={}){
  if(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>10000||
     (maxRejects!==Infinity&&(!Number.isSafeInteger(maxRejects)||maxRejects<0))||
     typeof includeRaw!=='boolean')throw TypeError('Invalid batch or rejection budget')
  let convert,number=0,rejects=0,accepted=[],rejected=[]
  for await(const row of api.stream(chunks,{delimiter,maxRecordBytes})){
    number++
    if(!convert){convert=mapper(row,schema);continue}
    const entry=convert(row,number)
    if(entry.errors){
      if(++rejects>maxRejects)throw RangeError('Rejection budget exceeded at record '+number)
      rejected.push(includeRaw?{...entry,raw:row}:entry)
    }else accepted.push(entry)
    if(accepted.length+rejected.length===batchSize){
      yield {accepted,rejected,through:number,rejects}
      accepted=[];rejected=[]
    }
  }
  if(!convert)throw Error('Missing header')
  if(accepted.length||rejected.length)yield {accepted,rejected,through:number,rejects}
}
