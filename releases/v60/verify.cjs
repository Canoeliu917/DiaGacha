// Optional package integrity check. Uses only Node built-ins.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=__dirname;
const read=p=>fs.readFileSync(path.join(root,p));
const manifest=JSON.parse(read('manifest.json'));
for(const entry of manifest.files){
  const bytes=read(entry.path);
  if(bytes.length!==entry.bytes||crypto.createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('File mismatch: '+entry.path);
}
const catalog=JSON.parse(read('poses/catalog-21.json'));
const scope={};vm.runInNewContext(read('source/art-figures-v39.js').toString(),scope,{timeout:1000});
if(catalog.types.length!==21||catalog.poses.length!==16)throw Error('Catalog count mismatch');
for(const item of catalog.types){if(JSON.stringify(item.existingDefinition)!==JSON.stringify(scope.FIGURE_FEATURES_V39[item.key]))throw Error('Shape definition mismatch: '+item.key);}
if(JSON.stringify(catalog.poses.map(p=>p.key))!==JSON.stringify(scope.FIGURE_POSES_V39))throw Error('Pose keys mismatch');
for(const ref of catalog.references)if(!fs.existsSync(path.join(root,ref.file)))throw Error('Missing reference '+ref.file);
for(const entry of manifest.files.filter(f=>/\.(md|html)$/.test(f.path)&&f.path!=='game-v57.html')){
  const text=read(entry.path).toString();
  const targets=[...text.matchAll(/\]\(([^)]+)\)/g),...text.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
  for(const target of targets){
    if(/^(?:https?:|data:|#|mailto:)/i.test(target))continue;
    const file=decodeURIComponent(target.split('#')[0]);
    if(file&&!fs.existsSync(path.resolve(root,path.dirname(entry.path),file)))throw Error('Broken link '+entry.path+' -> '+target);
  }
}
console.log(JSON.stringify({version:'v60',files:manifest.files.length,sha256:'all match',figureTypes:21,poses:16,links:'pass',approvedImage:manifest.approvedImage.sha256}));
