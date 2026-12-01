import fs from 'node:fs';
const raw=fs.readFileSync(process.argv[2],'utf8').trim();
// CLI 2.81.3 emits empty stdout and this stderr message on a clean result.
// The caller must already have checked the command's exit status.
const diagnostic=process.argv[3]?fs.readFileSync(process.argv[3],'utf8'):'';
if(!raw&&!/^No issues found\r?$/m.test(diagnostic))throw Error('Missing advisor result');
const data=raw?JSON.parse(raw):[],issues=[];
function visit(value){
 if(!value||typeof value!=='object')return;
 if(typeof value.level==='string'&&(typeof value.name==='string'||typeof value.title==='string'))
  issues.push({name:value.name||value.title,level:value.level});
 for(const child of Object.values(value))if(child&&typeof child==='object')visit(child);
}
visit(data);console.log(JSON.stringify({localSecurityAdvisors:issues}));
if(issues.some(x=>x.level.toUpperCase()==='ERROR'))throw Error('Security advisor errors');
