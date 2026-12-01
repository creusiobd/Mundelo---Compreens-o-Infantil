import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const mode=process.argv[2];
assert.ok(['default','local'].includes(mode),'Specify default or local');
const dir=mode==='local'?'dist-onb-local':'dist';
function files(p){return fs.readdirSync(p,{withFileTypes:true}).flatMap(x=>x.isDirectory()?files(path.join(p,x.name)):[path.join(p,x.name)]);}
const artifacts=files(dir).filter(p=>/\.(html|js|css)$/.test(p));
assert.ok(artifacts.length>0);
for(const file of artifacts){
 const text=fs.readFileSync(file,'utf8');
 assert.ok(!text.includes('/@vite/client')&&!text.includes('/tests/onb-react-lab/')&&!text.includes('/src/adult-entry.tsx'),'Source/dev entry in build');
 for(const secret of [process.env.SERVICE_ROLE_KEY,process.env.SECRET_KEY,process.env.ONB_PRIVATE_SENTINEL].filter(Boolean))
  assert.ok(!text.includes(secret),'Private material in build');
 for(const token of text.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)||[]){
  let claims;try{claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());}catch{continue;}
  assert.notEqual(claims.role,'service_role','Privileged JWT in build');
 }
}
if(mode==='default')assert.equal(fs.existsSync(path.join(dir,'adult')),false,'Ordinary build must exclude adult Auth entry');
else{
 for(const entry of ['adult/index.html','adult/callback.html']){
  const html=fs.readFileSync(path.join(dir,entry),'utf8');
  assert.ok(html.includes('no-referrer')&&html.includes('Content-Security-Policy'));
  assert.ok(/src="\/assets\//.test(html),'Compiled asset required');
 }
 assert.equal(fs.existsSync(path.join(dir,'tests')),false);
}
console.log('PASS: '+mode+' build boundary, compiled entries and private-material scan');
