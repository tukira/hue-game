import {NodeIO} from '@gltf-transform/core'
import {EXTMeshoptCompression} from '@gltf-transform/extensions'
import {MeshoptEncoder} from 'meshoptimizer'

async function pack(file){
 const raw=await readFile(file)
 const original=gzipSync(raw,{level:9})
 await MeshoptEncoder.ready
 const io=new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({'meshopt.encoder':MeshoptEncoder})
 const doc=await io.readBinary(raw)
 // Gate parts recompute normals after bending the model to fit the street.
 if(basename(file)==='ngomon.glb'){
   for(const mesh of doc.getRoot().listMeshes())for(const primitive of mesh.listPrimitives()){
     const normals=primitive.getAttribute('NORMAL')
     if(normals)normals.dispose()
   }
 }
 // Keep original positions. Encode static normals with the octahedral filter.
 const method=['caunguyenhoang.glb','quochoc.glb','haibatrung.glb','biaquochoc.glb','phuvanlau.glb','nghenhluongdinh.glb','chotayloc.glb','thuongbac.glb','gahue.glb','cuu-vi-than-cong.glb'].includes(basename(file))?'FILTER':'QUANTIZE'
 doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod[method]})
 const packed=gzipSync(await io.writeBinary(doc),{level:9})
 return original.length<packed.length?original:packed
}
import {readFile} from 'node:fs/promises'
import {basename} from 'node:path'
import {gzipSync} from 'node:zlib'
import {defineConfig} from 'vite'

export default defineConfig({
 plugins:[{
   name:'pack-landmarks',
   apply:'build',
   enforce:'pre',
   transform(code,id){
     if(id.includes('@fontsource-variable/')&&id.endsWith('/index.css')){
       return code.split(/(?=\/\*)/).filter(rule=>!/-(cyrillic|greek|latin-ext)/.test(rule)).join('')
     }
   },
   async load(id){
     const [file,query]=id.split('?')
     if(!file.endsWith('.glb')||!new URLSearchParams(query).has('packed'))return
     // A neutral suffix keeps static hosts from treating gzip as HTTP encoding.
     const ref=this.emitFile({
       type:'asset',name:basename(file)+'.bin',
       source:await pack(file)
     })
     return `export default import.meta.ROLLUP_FILE_URL_${ref}`
   }
 }]
})
