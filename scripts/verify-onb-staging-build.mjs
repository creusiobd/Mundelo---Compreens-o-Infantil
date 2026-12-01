import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
const dir='dist-onb-staging';
const release=JSON.parse(fs.readFileSync(path.join(dir,'onb-release.json'),'utf8'));
assert.equal(release.scope,'ONB-005-SYNTHETIC-STAGING');assert.equal(release.syntheticOnly,true);
assert.equal(release.apiOrigin,'https://qopxjinlcravchuignuk.supabase.co');
assert.equal(release.callbackUrl,release.appOrigin+'/adult/callback.html');
assert.match(release.sha,/^[0-9a-f]{40}$/);
if(process.env.ONB_BUILD_SHA)assert.equal(release.sha,process.env.ONB_BUILD_SHA);
assert.equal(Object.hasOwn(release,'publicKey'),false);
assert.equal(fs.existsSync(path.join(dir,'index.html')),false,'Staging must not bundle child demo entry');
assert.equal(fs.existsSync(path.join(dir,'tests')),false);
for(const file of ['adult/index.html','adult/callback.html']){
 const html=fs.readFileSync(path.join(dir,file),'utf8');
 assert.ok(html.includes('connect-src '+release.apiOrigin+';'));
 assert.ok(!html.includes('connect-src http://127.'));
 assert.ok(/src="\/assets\//.test(html)&&html.includes('no-referrer'));
}
function files(p){return fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(p,e.name)):[path.join(p,e.name)]);}
for(const file of files(dir).filter(p=>/\.(js|html|json)$/.test(p))){
 const content=fs.readFileSync(file,'utf8');
 for(const secret of [process.env.SERVICE_ROLE_KEY,process.env.SMTP_PASS,process.env.MAILTRAP_API_TOKEN].filter(Boolean))
  assert.ok(!content.includes(secret),'Private value present in staging artifact');
 for(const token of content.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)||[]){
  let data;try{data=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());}catch{continue;}
  assert.notEqual(data.role,'service_role');
 }
}
console.log('PASS: staging artifact, exact release SHA, HTTPS CSP and no child demo/private credentials');
