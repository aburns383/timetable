/* Poly Haven's furniture (CC0), out of the npm package that carries it, as plain .glb files for tools/liminal/world.py.
   RUN  npm i fitout-assets @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
        node unpack.mjs <folder to put them in>          (somewhere outside the repository) */
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dequantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
const out = process.argv[2], dir = process.cwd() + '/node_modules/fitout-assets/models/'; mkdirSync(out, { recursive:true }); await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder':MeshoptDecoder });
for (const f of readdirSync(dir)){
  if (!f.endsWith('-lite.js') || /^(wall|floor|fabric|timber|metal)/.test(f)) continue;
  const b = Buffer.from((await import(dir + f)).default, 'base64'); if (b.slice(0, 4).toString() !== 'glTF') continue;
  const d = await io.readBinary(new Uint8Array(b)); for (const e of d.getRoot().listExtensionsUsed()) if (/meshopt/i.test(e.extensionName)) e.dispose();
  await d.transform(dequantize(), textureCompress({ encoder:sharp, targetFormat:'png' })); writeFileSync(out + '/' + f.replace('-lite.js', '.glb'), await io.writeBinary(d));
}
