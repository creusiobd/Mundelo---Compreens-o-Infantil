import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PkceLabStorage,SDK_KEY} from '../src/infrastructure/pkceLabStorage';
import {createClient} from '@supabase/supabase-js';
const verifier=SDK_KEY+'-code-verifier',value=JSON.stringify('a'.repeat(64));
function fixture(){const map=new Map<string,string>();const tab={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)},removeItem:(k:string)=>{map.delete(k)}};return {map,tab};}
test('only verifier and context cross reload; session remains volatile',()=>{
 const {map,tab}=fixture(),a=new PkceLabStorage(tab);
 a.begin('CONFIRM_PENDING','adulto-a@example.invalid');a.setItem(verifier,value);a.setItem(SDK_KEY,'synthetic-session');
 const b=new PkceLabStorage(tab);assert.equal(b.getItem(SDK_KEY),null);assert.equal(b.getItem(verifier),value);assert.equal(b.pending()?.email,'adulto-a@example.invalid');assert.equal(map.size,1);
 b.removeItem(verifier);assert.equal(map.size,0);assert.equal(b.pending(),null);
});
test('locked SDK recovery stores a resumable verifier without persisting a session',async()=>{
 const {map,tab}=fixture(),storage=new PkceLabStorage(tab);
 storage.begin('RECOVERY_PENDING','adulto-p@example.invalid');
 let requests=0;
 const client=createClient('http://127.0.0.1:54321','sb_publishable_synthetic',{auth:{storageKey:SDK_KEY,storage,persistSession:true,autoRefreshToken:false,detectSessionInUrl:false,flowType:'pkce'},global:{fetch:async(input,init)=>{
  assert.equal(new URL(String(input)).pathname,'/auth/v1/recover');
  const body=JSON.parse(String(init?.body));
  assert.equal(body.email,'adulto-p@example.invalid');
  assert.equal(body.code_challenge_method,'s256');
  assert.ok(body.code_challenge);
  requests++;
  return new Response('{}',{status:200,headers:{'content-type':'application/json'}});
 }}});
 const result=await client.auth.resetPasswordForEmail('adulto-p@example.invalid',{redirectTo:'http://127.0.0.1:3000/onb-callback'});
 assert.equal(result.error,null);assert.equal(requests,1);
 const reloaded=new PkceLabStorage(tab);
 assert.equal(reloaded.pending()?.mode,'RECOVERY_PENDING');
 assert.match(JSON.parse(reloaded.getItem(verifier)!),/\/recovery$/);
 assert.equal(map.size,1);
 storage.setItem(SDK_KEY,JSON.stringify({access_token:'synthetic',refresh_token:'synthetic'}));
 assert.equal(reloaded.getItem(SDK_KEY),null);
 reloaded.removeItem(verifier);assert.equal(map.size,0);
});
test('invalid, expired or wrong-mode verifier rejected',()=>{
 const {map,tab}=fixture(),a=new PkceLabStorage(tab);
 assert.throws(()=>a.setItem(verifier,value));
 a.begin('RECOVERY_PENDING','adulto-p@example.invalid');a.setItem(verifier,value);assert.equal(a.pending(),null);
 a.begin('CONFIRM_PENDING','adulto-a@example.invalid');a.setItem(verifier,value);
 const key=[...map.keys()][0],r=JSON.parse(map.get(key)!);r.expires=Date.now()-1;map.set(key,JSON.stringify(r));assert.equal(a.pending(),null);assert.equal(map.size,0);
 assert.throws(()=>a.begin('CONFIRM_PENDING','real@example.com'));
});
