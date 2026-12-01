import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),issues=[];
function visit(value){
 if(!value||typeof value!=='object')return;
 if(typeof value.level==='string'&&(typeof value.name==='string'||typeof value.title==='string'))
  issues.push({name:value.name||value.title,level:value.level});
 for(const child of Object.values(value))if(child&&typeof child==='object')visit(child);
}
visit(data);console.log(JSON.stringify({localSecurityAdvisors:issues}));
if(issues.some(x=>x.level.toUpperCase()==='ERROR'))throw Error('Security advisor errors');
