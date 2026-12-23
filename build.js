const fs=require('node:fs')
const path=require('node:path')
const {Script}=require('node:vm')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r\n','\n')
const js=['pivot','demo','forest','pack','gif','ui','files'].map(key=>read('src/'+key+'.js')).join('\n')
new Script(js)
const parts={js,css:read('src/style.css'),logo:Buffer.from(read('src/logo.svg')).toString('base64'),license:read('LICENSE')}
if (/<\/script/i.test(js) || /<\/style/i.test(parts.css)) throw Error('Unsafe closing tag')
const html=read('src/index.html').replace(/@@(\w+)@@/g,(_,k)=>{
  if (!parts[k]) throw Error('Missing '+k)
  return parts[k]
})
if (process.argv[2]==='--check') {
  if (read('index.html')!==html) throw Error('Outdated index.html. Run node build.js')
  console.log('index.html matches the sources.')
} else fs.writeFileSync(path.resolve(process.argv[2]||path.join(__dirname,'index.html')),html)
