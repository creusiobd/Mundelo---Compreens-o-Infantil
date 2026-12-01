import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localBuiltAllowed,publicClientKey} from '../src/domain/adultLocalConfig';
import {callbackCode,LOCAL_BUILD_CALLBACK} from '../src/domain/adultIdentityPort';
test('compiled local identity cannot be enabled as DEV, ordinary production or external origin',()=>{
 assert.equal(localBuiltAllowed('onb-local',true,'http://127.0.0.1:3000','http://127.0.0.1:54321'),true);
 for(const [mode,prod,page,api] of [
  ['production',true,'http://127.0.0.1:3000','http://127.0.0.1:54321'],
  ['onb-local',false,'http://127.0.0.1:3000','http://127.0.0.1:54321'],
  ['onb-local',true,'http://localhost:3000','http://127.0.0.1:54321'],
  ['onb-local',true,'https://preview.example.invalid','http://127.0.0.1:54321'],
  ['onb-local',true,'http://127.0.0.1:3000','https://db.example.invalid'],
  ['onb-local',true,'http://127.0.0.1:3001','http://127.0.0.1:54321'],
 ] as const)assert.equal(localBuiltAllowed(mode,prod,page,api),false);
});
test('only public key material allowed before compiling client assets',()=>{
 assert.equal(publicClientKey('sb_publishable_synthetic'),true);
 const jwt=(role:string)=>'e30.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.synthetic';
 assert.equal(publicClientKey(jwt('anon')),true);
 for(const key of ['', 'sb_secret_synthetic',jwt('service_role'),jwt('authenticated'),'malformed'])assert.equal(publicClientKey(key),false);
});
test('built callback is exact and does not broaden the old lab callback',()=>{
 assert.equal(callbackCode(LOCAL_BUILD_CALLBACK+'?code=fixture',LOCAL_BUILD_CALLBACK),'fixture');
 assert.equal(callbackCode(LOCAL_BUILD_CALLBACK+'?code=fixture'),null);
 for(const suffix of ['', '?code=', '?code=a&code=b','?code=a&next=https://external.invalid','?code=a#token'])
  assert.equal(callbackCode(LOCAL_BUILD_CALLBACK+suffix,LOCAL_BUILD_CALLBACK),null);
 assert.equal(callbackCode('http://127.0.0.1:3000/adult/other.html?code=a',LOCAL_BUILD_CALLBACK),null);
 assert.equal(callbackCode('http://user:password@127.0.0.1:3000/adult/callback.html?code=a',LOCAL_BUILD_CALLBACK),null);
 assert.equal(callbackCode('https://external.invalid/adult/callback.html?code=a','https://external.invalid/adult/callback.html'),null);
});
