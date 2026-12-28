import {readFile} from 'node:fs/promises'
import {createCsvstride} from './web/csvstride.mjs'
export {createCsvstride}
export async function load(){
  return createCsvstride(await readFile(new URL('./web/csvstride.wasm',import.meta.url)))
}
