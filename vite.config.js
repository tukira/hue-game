import {readFile} from 'node:fs/promises'
import {basename} from 'node:path'
import {gzipSync} from 'node:zlib'
import {defineConfig} from 'vite'

export default defineConfig({
 plugins:[{
   name:'pack-landmarks',
   apply:'build',
   enforce:'pre',
   async load(id){
     const [file,query]=id.split('?')
     if(!file.endsWith('.glb')||!new URLSearchParams(query).has('packed'))return
     // A neutral suffix keeps static hosts from treating gzip as HTTP encoding.
     const ref=this.emitFile({
       type:'asset',name:basename(file)+'.bin',
       source:gzipSync(await readFile(file),{level:9})
     })
     return `export default import.meta.ROLLUP_FILE_URL_${ref}`
   }
 }]
})
