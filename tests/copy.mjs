import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Exercise the demo with its bundled parser, without a browser or a system clipboard.
const input={value:'name,note\n"Lee, Jo","two\nlines"'}
const preview={replaceChildren(){this.textContent=''},focus(){this.focused=true}}
const copy={disabled:true},status={}
const elements={input,extra:{value:','},preview,copy,status,run:{},reset:{}}
let selected
globalThis.document={
 getElementById:id=>elements[id],
 getSelection:()=>({selectAllChildren:node=>{selected=node.textContent}})
}
globalThis.fetch=async url=>new Response(await readFile(url))
const writes=[]
const clipboard={writeText:async text=>writes.push(text)}
Object.defineProperty(globalThis,'navigator',{value:{clipboard},configurable:true})
await import('../web/demo.mjs')

const json=JSON.stringify([['name','note'],['Lee, Jo','two\nlines']],null,2)
assert.equal(copy.disabled,false)
await copy.onclick()
assert.deepEqual(writes,[json])
assert.equal(preview.textContent,json)

clipboard.writeText=async()=>{throw Error('denied')}
await copy.onclick()
assert.equal(preview.focused,true)
assert.equal(selected,json)
assert.match(status.textContent,/Ctrl/)

let finish
clipboard.writeText=()=>new Promise(resolve=>{finish=resolve})
const pending=copy.onclick()
input.value='a,b\nx'
await elements.run.onclick()
const error=status.textContent
finish()
await pending
assert.equal(status.textContent,error)
assert.equal(preview.textContent,'')
assert.equal(copy.disabled,true)
elements.reset.onclick()
assert.equal(copy.disabled,false)
assert.equal(preview.textContent,json)
console.log('Copy JSON, manual selection, stale completion and reset passed')
