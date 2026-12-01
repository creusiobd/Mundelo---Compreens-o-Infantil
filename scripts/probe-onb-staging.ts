import assert from 'node:assert/strict';
const [origin,sha]=process.argv.slice(2);
assert.match(origin??'',/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.onrender\.com$/,'Exact Render HTTPS origin required');
assert.match(sha??'',/^[0-9a-f]{40}$/,'Exact approved SHA required');
const api='https://qopxjinlcravchuignuk.supabase.co';
async function get(path:string){
 const r=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(20000)});
 assert.equal(r.status,200,'Public staging asset unavailable');
 return r;
}
const release=await(await get('/onb-release.json')).json();
assert.equal(release.scope,'ONB-005-SYNTHETIC-STAGING');assert.equal(release.syntheticOnly,true);
assert.equal(release.appOrigin,origin);assert.equal(release.apiOrigin,api);
assert.equal(release.callbackUrl,origin+'/adult/callback.html');assert.equal(release.sha,sha);
for(const name of ['/adult/index.html','/adult/callback.html']){
 const r=await get(name),html=await r.text();
 assert.equal(r.headers.get('referrer-policy'),'no-referrer');
 assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 assert.ok(html.includes('connect-src '+api+';')&&/src="\/assets\//.test(html));
 assert.ok(!html.includes('/src/adult-entry.tsx'));
}
console.log(JSON.stringify({scope:release.scope,origin,sha,tlsAndPublicRelease:'PASS',authEmailAndHumanTests:'NOT_EXECUTED'}));
