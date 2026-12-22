import {build} from 'esbuild'
import fs from 'node:fs'
const js=(await build({entryPoints:['game.js'],bundle:true,minify:true,write:false})).outputFiles[0].text
fs.writeFileSync('斩域3D.html',fs.readFileSync('ui.html','utf8').replace('FONTDATA',fs.readFileSync('zy-title.woff2').toString('base64')).replace('GAMEJS',()=>js.replaceAll('</script','<\\/script')))
