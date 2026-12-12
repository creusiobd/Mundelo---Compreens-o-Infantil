import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const env=Object.fromEntries(fs.readFileSync(process.argv[2],'utf8').split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^["']|["']$/g,'')];}));
const api=env.API_URL,key=env.ANON_KEY||env.PUBLISHABLE_KEY,db=env.DB_URL;
if(api!=='http://127.0.0.1:54321'||!key||!/^postgresql:\/\/[^@]+@127\.0\.0\.1:\d+\/postgres$/.test(db||''))throw Error('Only disposable loopback fixture allowed');
let count=0;
function ok(v,label){assert.ok(v,label);count++;console.log('PASS: '+label);}
function sql(q){return execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-At','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
async function request(path,body,token,method='POST'){
 const r=await fetch(api+path,{method,redirect:'error',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let data;try{data=await r.json();}catch{data=null;}return {status:r.status,data};
}
const rpc=(name,args,token)=>request('/rest/v1/rpc/onb_lab_'+name,args,token);
const denied=r=>[400,401,403,404].includes(r.status);
ok(sql("select count(*) from onb_lab.allowed_identities where enabled")==='0','migration starts closed');
ok(denied(await request('/auth/v1/signup',{email:'adulto-a@example.invalid',password:crypto.randomBytes(24).toString('hex')})),'disabled fixture cannot sign up');
ok(sql("select count(*) from auth.users")==='0','denied signup created no provider user');
ok(sql("select has_function_privilege('anon','onb_lab.before_user_created(jsonb)','execute')::text")==='false','anonymous cannot invoke hook');
ok(sql("select has_function_privilege('authenticated','onb_lab.before_user_created(jsonb)','execute')::text")==='false','authenticated cannot invoke hook');
ok(sql("select has_table_privilege('supabase_auth_admin','onb_lab.allowed_identities','select')::text")==='true','Auth hook can read allowlist');
ok(sql("select has_table_privilege('supabase_auth_admin','onb_lab.allowed_identities','insert')::text")==='false','Auth hook cannot modify allowlist');
ok(sql("select bool_and(c.relrowsecurity)::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where (n.nspname='onb_lab' or (n.nspname='public' and c.relname like 'onb_lab_%')) and c.relkind='r'")==='true','RLS enabled on every staging table');
sql("update onb_lab.allowed_identities set enabled=true");
ok(denied(await request('/auth/v1/signup',{email:'outside@example.invalid',password:crypto.randomBytes(24).toString('hex')})),'unlisted identity denied at provider signup');
ok(sql("select count(*) from auth.users where email='outside@example.invalid'")==='0','unlisted identity absent from provider database');
async function mailLink(email){
 for(let i=0;i<40;i++){
  const list=await(await fetch('http://127.0.0.1:54324/api/v1/messages',{redirect:'error'})).json();
  for(const hit of list.messages||[]){
   if(!hit.To?.some(t=>t.Address===email))continue;
   const mail=await(await fetch('http://127.0.0.1:54324/api/v1/message/'+encodeURIComponent(hit.ID),{redirect:'error'})).json();
   for(const raw of ((mail.Text||'')+' '+(mail.HTML||'')).match(/https?:\/\/[^\s<>"']+/g)||[]){
    const u=new URL(raw.replaceAll('&amp;','&').replace(/\)\.?$/,''));
    if(u.origin===api&&u.pathname==='/auth/v1/verify'&&u.searchParams.get('type')==='signup'&&u.searchParams.has('token'))return u.href;
   }
  }
  await new Promise(r=>setTimeout(r,500));
 }
 throw Error('Synthetic mail link unavailable');
}
async function account(slot){
 const email='adulto-'+slot.toLowerCase()+'@example.invalid',password=crypto.randomBytes(24).toString('hex'),verifier=crypto.randomBytes(48).toString('base64url');
 const challenge=crypto.createHash('sha256').update(verifier).digest('base64url'),callback='http://127.0.0.1:3000/adult/callback.html';
 const signup=await request('/auth/v1/signup?redirect_to='+encodeURIComponent(callback),{email,password,data:{role:'admin'},code_challenge:challenge,code_challenge_method:'s256'});
 ok(signup.status>=200&&signup.status<300&&!signup.data?.access_token,'allowlisted signup awaits email '+slot);
 ok(denied(await request('/auth/v1/token?grant_type=password',{email,password})),'unconfirmed login denied '+slot);
 const verify=await fetch(await mailLink(email),{redirect:'manual'});
 const location=verify.headers.get('location');ok(!!location&&verify.status>=300&&verify.status<400,'mail verification redirects '+slot);
 const destination=new URL(location);ok(destination.origin+destination.pathname===callback&&!!destination.searchParams.get('code'),'exact local PKCE callback '+slot);
 const exchange=await request('/auth/v1/token?grant_type=pkce',{auth_code:destination.searchParams.get('code'),code_verifier:verifier});
 ok(exchange.status===200&&!!exchange.data?.access_token,'real PKCE exchange '+slot);
 const out=await request('/auth/v1/logout?scope=local',undefined,exchange.data.access_token);
 ok(out.status>=200&&out.status<300,'confirmation session discarded '+slot);
 const login=await request('/auth/v1/token?grant_type=password',{email,password});
 ok(login.status===200&&!!login.data?.access_token,'confirmed password login '+slot);
 return {token:login.data.access_token,loginAgain:async()=>{
  const fresh=await request('/auth/v1/token?grant_type=password',{email,password});
  ok(fresh.status===200&&!!fresh.data?.access_token,'fresh password session '+slot);return fresh.data.access_token;
 }};
}
const a=await account('A'),b=await account('B'),p=await account('P');
ok(denied(await rpc('bootstrap',{p_alias:'Adulto Teste A',p_journey:'FAMILY'},a.token)),'explicit acceptance still required');
for(const u of [a,b,p])ok((await rpc('accept',{p_version:1,p_terms:true,p_privacy:true},u.token)).data===true,'explicit acceptance');
const [a1,a2]=await Promise.all([rpc('bootstrap',{p_alias:'Adulto Teste A',p_journey:'FAMILY'},a.token),rpc('bootstrap',{p_alias:'Adulto Teste A',p_journey:'FAMILY'},a.token)]);
ok(a1.status===200&&a1.data?.space_id===a2.data?.space_id&&!!a1.data?.space_id,'concurrent bootstrap idempotent');
const b1=await rpc('bootstrap',{p_alias:'Adulto Teste B',p_journey:'FAMILY'},b.token);
ok(b1.status===200&&b1.data?.space_id!==a1.data.space_id,'independent family spaces');
ok(denied(await rpc('read_space',{p_space:b1.data.space_id},a.token)),'A cannot read B');
ok(denied(await rpc('read_space',{p_space:a1.data.space_id},b.token)),'B cannot read A');
for(const method of ['GET','PATCH','DELETE','POST'])ok(denied(await request('/rest/v1/onb_lab_spaces',method==='GET'||method==='DELETE'?undefined:{},a.token,method)),'direct staging table '+method+' denied');
const pro=await rpc('bootstrap',{p_alias:'Adulto Teste P',p_journey:'PRO_INFO'},p.token);
ok(pro.status===200&&pro.data?.space_id===null,'professional role grants no family space');
ok(denied(await rpc('read_space',{p_space:a1.data.space_id},p.token)),'professional cannot read family');
const care=(action,payload,token)=>rpc('care',{p_action:action,p_payload:payload},token);
const snapshot=async token=>(await care('snapshot',{},token)).data;
ok(denied(await care('snapshot',{},undefined)),'anonymous cannot read care workspace');
ok(denied(await care('create_child',{alias:'Criança de teste 1',ageMonths:24},p.token)),'professional cannot create family child');
ok(denied(await care('create_child',{alias:'real name rejected',ageMonths:24},a.token)),'real child names rejected by database');
ok(denied(await care('create_child',{alias:'Criança de teste 1',ageMonths:72},a.token)),'child age outside scope rejected');
ok((await care('create_child',{alias:'Criança de teste 1',ageMonths:24},a.token)).data?.ok===true,'guardian creates persistent synthetic child');
let ca=await snapshot(a.token);const child=ca.children[0].id;
ok(ca.children.length===1&&ca.children[0].myRole==='LEGAL_GUARDIAN','creator has explicit synthetic guardian link');
ok((await snapshot(await a.loginAgain())).children[0]?.id===child,'created child persists across a new password session');
ok((await snapshot(b.token)).children.length===0&&(await snapshot(p.token)).children.length===0,'unlinked family and professional see no child');
ok(denied(await care('invite',{childId:child,targetEmail:'adulto-p@example.invalid',role:'PROFESSIONAL',specialty:'PSYCHOLOGIST'},b.token)),'unlinked family cannot invite to another child');
ok((await care('invite',{childId:child,targetEmail:'adulto-p@example.invalid',role:'PROFESSIONAL',specialty:'PSYCHOLOGIST'},a.token)).data?.ok===true,'guardian invites psychologist');
let pi=(await snapshot(p.token)).invitations[0].id;
ok((await snapshot(p.token)).children.length===0,'pending professional invitation grants no child access');
ok(denied(await care('accept_invite',{invitationId:pi},b.token)),'another account cannot accept psychologist invitation');
ok((await care('accept_invite',{invitationId:pi},p.token)).data?.ok===true,'invited psychologist accepts');
ok((await snapshot(p.token)).children[0]?.id===child,'accepted psychologist can read linked child');
ok(denied(await care('accept_invite',{invitationId:pi},p.token)),'accepted invitation cannot be replayed');
ok(denied(await care('invite',{childId:child,targetEmail:'adulto-b@example.invalid',role:'LEGAL_GUARDIAN'},p.token)),'professional cannot grant guardianship');
ok((await care('invite',{childId:child,targetEmail:'adulto-b@example.invalid',role:'FAMILY_CAREGIVER'},a.token)).data?.ok===true,'guardian invites caregiver');
let bi=(await snapshot(b.token)).invitations[0].id;
ok((await care('accept_invite',{invitationId:bi},b.token)).data?.ok===true,'caregiver accepts invitation');
ok((await snapshot(b.token)).children[0].myRole==='FAMILY_CAREGIVER','caregiver reads child with assigned role');
ok(denied(await care('revoke_link',{childId:child,subjectId:sql("select id from auth.users where email='adulto-p@example.invalid'")},b.token)),'caregiver cannot revoke others');
const uidA=sql("select id from auth.users where email='adulto-a@example.invalid'"),uidB=sql("select id from auth.users where email='adulto-b@example.invalid'"),uidP=sql("select id from auth.users where email='adulto-p@example.invalid'");
ok(denied(await care('revoke_link',{childId:child,subjectId:uidA},a.token)),'last guardian cannot be removed');
ok((await care('revoke_link',{childId:child,subjectId:uidP},a.token)).data?.ok===true,'guardian revokes psychologist');
ok((await snapshot(p.token)).children.length===0,'live psychologist JWT loses child access after revocation');
ok((await care('revoke_link',{childId:child,subjectId:uidB},a.token)).data?.ok===true,'guardian revokes caregiver');
ok((await snapshot(b.token)).children.length===0,'live caregiver JWT loses child access after revocation');
ok((await care('invite',{childId:child,targetEmail:'adulto-b@example.invalid',role:'LEGAL_GUARDIAN'},a.token)).data?.ok===true,'guardian can invite a second responsible adult');
bi=(await snapshot(b.token)).invitations[0].id;
ok((await care('accept_invite',{invitationId:bi},b.token)).data?.ok===true,'second responsible adult explicitly accepts');
ok((await snapshot(b.token)).children[0].myRole==='LEGAL_GUARDIAN','second guardian role persisted');
ok((await care('invite',{childId:child,targetEmail:'adulto-p@example.invalid',role:'PROFESSIONAL',specialty:'PSYCHOLOGIST'},a.token)).data?.ok===true,'new professional invitation created');
pi=(await snapshot(p.token)).invitations[0].id;
ok((await care('cancel_invite',{childId:child,invitationId:pi},a.token)).data?.ok===true,'pending invitation cancelled');
ok(denied(await care('accept_invite',{invitationId:pi},p.token)),'cancelled invitation cannot grant access');
ok((await care('invite',{childId:child,targetEmail:'adulto-p@example.invalid',role:'PROFESSIONAL',specialty:'PSYCHOLOGIST'},a.token)).data?.ok===true,'invitation created for expiry check');
pi=(await snapshot(p.token)).invitations[0].id;
sql("update onb_lab.care_invites set expires_at=now()-interval '1 second' where id='"+pi+"'::uuid");
ok(denied(await care('accept_invite',{invitationId:pi},p.token)),'expired invitation grants no access');
ok((await snapshot(p.token)).invitations.length===0,'expired invitation absent from recipient snapshot');
ok(sql("select bool_and(not has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'SELECT'))::text from pg_tables where schemaname='onb_lab' and tablename in ('children','child_links','care_invites')")==='true','care tables cannot be read directly');
sql("update onb_lab.allowed_identities set enabled=false where email='adulto-a@example.invalid'");
ok(denied(await care('snapshot',{},a.token)),'deactivated identity cannot read care workspace with live JWT');
ok(denied(await rpc('read_space',{p_space:a1.data.space_id},a.token)),'deactivation denies existing live JWT');
ok((await rpc('read_space',{p_space:b1.data.space_id},b.token)).status===200,'other fixture remains isolated');
console.log('ONB-005 staging backend: '+count+' assertions; local provider, SQL and mail only; no credentials emitted.');
