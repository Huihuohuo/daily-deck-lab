import './validate-data.mjs';
import {mkdir,rm,cp,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),output=join(root,'_site');
await rm(output,{recursive:true,force:true});await mkdir(output);
for(const path of ['index.html','assets','data','config'])await cp(join(root,path),join(output,path),{recursive:true});
await writeFile(join(output,'.nojekyll'),'');
console.log('已生成校验通过的站点 _site/；文档、测试、开发依赖和旧 data.json 不进入发布包。');
