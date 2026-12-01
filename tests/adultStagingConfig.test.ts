import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stagingSettings,stagingAllowed,stagingPassword,stagingCallbackCode,STAGING_PROJECT,STAGING_SCOPE} from '../src/domain/adultStagingConfig';
const raw={scope:STAGING_SCOPE,syntheticOnly:true,projectRef:STAGING_PROJECT,appOrigin:'https://mundelo-fixture.onrender.com'};
const settings=()=>stagingSettings(raw,'sb_publishable_fixture');
test('HTTPS staging binds exact origin, fixed project and explicit synthetic scope',()=>{
 const s=settings();assert.equal(s.apiOrigin,'https://'+STAGING_PROJECT+'.supabase.co');
 assert.equal(stagingAllowed(s,'onb-staging',true,raw.appOrigin),true);
 for(const [mode,prod,origin] of [['production',true,raw.appOrigin],['onb-local',true,raw.appOrigin],['onb-staging',false,raw.appOrigin],['onb-staging',true,'https://other.onrender.com'],['onb-staging',true,'http://127.0.0.1:3000']] as const)assert.equal(stagingAllowed(s,mode,prod,origin),false);
 assert.ok(Object.isFrozen(s));
});
test('missing/malformed origin, wrong project and privileged keys cannot compile staging',()=>{
 for(const patch of [{appOrigin:''},{appOrigin:'http://mundelo-fixture.onrender.com'},{appOrigin:raw.appOrigin+'/'},{appOrigin:raw.appOrigin+'?next=x'},{appOrigin:'https://user:pass@mundelo-fixture.onrender.com'},{appOrigin:'https://*.onrender.com'},{appOrigin:'https://127.0.0.1:3000'},{projectRef:'anotherproject'},{syntheticOnly:false},{scope:'PRODUCTION'}])
  assert.throws(()=>stagingSettings({...raw,...patch},'sb_publishable_fixture'));
 assert.throws(()=>stagingSettings(raw,'sb_secret_fixture'));
});
test('staging callback accepts only pinned HTTPS path with one code',()=>{
 const s=settings();assert.equal(stagingCallbackCode(s.callbackUrl+'?code=fixture',s),'fixture');
 for(const suffix of ['', '?code=', '?code=a&code=b','?code=a&next=x','?code=a#token'])assert.equal(stagingCallbackCode(s.callbackUrl+suffix,s),null);
 assert.equal(stagingCallbackCode('https://other.onrender.com/adult/callback.html?code=a',s),null);
 assert.equal(stagingCallbackCode(raw.appOrigin+'/wrong?code=a',s),null);
});
test('hosted synthetic passwords are entered privately, not the published local fixtures',()=>{
 for(const p of ['', 'short', 'exemplo-sintetico-123','exemplo-sintetico-456','a'.repeat(129)])assert.equal(stagingPassword(p),false);
 assert.equal(stagingPassword('private-synthetic-fixture-value'),true);
});

test('scoped identity transport refuses other origins and admin APIs',async()=>{
 const {scopedIdentityFetch}=await import('../src/infrastructure/supabaseAdultIdentityAdapter');
 const previous=globalThis.fetch,calls:{url:string;redirect:unknown;credentials:unknown}[]=[];
 globalThis.fetch=async(input,init)=>{calls.push({url:String(input),redirect:init?.redirect,credentials:init?.credentials});return new Response('{}');};
 try{
  const transport=scopedIdentityFetch(settings().apiOrigin);
  await transport(settings().apiOrigin+'/auth/v1/token?grant_type=password',{redirect:'follow',credentials:'include'});
  assert.equal(calls.length,1);assert.equal(calls[0].redirect,'error');assert.equal(calls[0].credentials,'omit');
  for(const target of ['https://other.supabase.co/auth/v1/token',settings().apiOrigin+'/auth/v1/admin/users',settings().apiOrigin+'/storage/v1/object',settings().apiOrigin.replace('https://','https://user:password@')+'/auth/v1/user'])await assert.rejects(transport(target));
  assert.equal(calls.length,1);
 }finally{globalThis.fetch=previous;}
});
