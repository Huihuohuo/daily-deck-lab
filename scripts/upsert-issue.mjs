import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {prepareUpdate} from './update-core.mjs';
import {validateIndex} from '../assets/data.mjs';
const args=process.argv.slice(2), write=args.includes('--write');
const replaceTest=args.includes('--replace-test');
const inputs=args.filter(arg=>!['--write','--replace-test'].includes(arg));
if(inputs.length!==1){console.error('用法：node scripts/upsert-issue.mjs incoming.json [--write] [--replace-test]（默认仅校验，不写文件）');process.exit(1);}
const root=fileURLToPath(new URL('../',import.meta.url));
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const index=validateIndex(await read(join(root,'data/index.json')));
const issues=await Promise.all(index.issues.map(entry=>read(join(root,'data',entry.date+'.json'))));
const incoming=await read(resolve(inputs[0]));
const plan=prepareUpdate(index,issues,incoming,{replaceTest});
if(write&&plan.files.length){
  const staged=[],completed=[];
  try{
    // Validate every proposed file and the complete collection before the first write.
    for(const file of plan.files){
      const path=join(root,file.path),temp=path+'.pending';
      let previous=null;try{previous=await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
      await writeFile(temp,file.content,{flag:'wx'});staged.push({path,temp,previous});
    }
    for(const file of staged){await rename(file.temp,file.path);completed.push(file);}
  }catch(error){
    for(const file of completed.reverse()){
      if(file.previous===null)await unlink(file.path);else await writeFile(file.path,file.previous);
    }
    throw error;
  }finally{
    for(const file of staged)await unlink(file.temp).catch(error=>{if(error.code!=='ENOENT')throw error;});
  }
}
console.log(JSON.stringify({mode:write?'written':'check-only',date:incoming.date,files:plan.files.map(file=>file.path),note:'日报与索引必须在同一个 Git 提交中发布。'},null,2));
