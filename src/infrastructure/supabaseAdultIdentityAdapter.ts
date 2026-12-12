// Synthetic adult identity: local lab/build or explicitly configured HTTPS staging.
import {PkceLabStorage,SDK_KEY,type PendingFlow} from './pkceLabStorage';
import {type CareAction} from '../domain/syntheticCare';
import {IdentityFailure,identityFailureCode} from '../domain/adultIdentityFailure';
import {stagingSettings,stagingAllowed,stagingPassword,stagingCallbackCode,type StagingSettings} from '../domain/adultStagingConfig';
import {localBuiltAllowed,publicClientKey} from '../domain/adultLocalConfig';
import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {callbackCode,localLabAllowed,LOCAL_BUILD_CALLBACK,type AdultIdentityPort,type Journey,type Space} from '../domain/adultIdentityPort';
const API='http://127.0.0.1:54321', CALLBACK='http://127.0.0.1:3000/onb-callback';
const unavailable=()=>new Error('Identidade de ensaio indisponível');
const fixtureEmail=(email:string)=>/^adulto-[abp]@example\.invalid$/.test(email);
const fixturePassword=(password:string)=>['exemplo-sintetico-123','exemplo-sintetico-456'].includes(password);
const uuid=(id:unknown):id is string=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
export function scopedIdentityFetch(apiOrigin:string){
 return async(input:RequestInfo|URL,init?:RequestInit):Promise<Response>=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  if(url.origin!==apiOrigin||url.username||url.password||!(/^\/(?:auth|rest)\/v1(?:\/|$)/.test(url.pathname))||/^\/auth\/v1\/admin(?:\/|$)/.test(url.pathname))throw unavailable();
  return fetch(input,{...init,redirect:'error',credentials:'omit'});
 };
}
export const localFetch=scopedIdentityFetch(API);
type Phase='OUT'|'CONFIRM_PENDING'|'RECOVERY_PENDING'|'RECOVERY_ONLY'|'PASSWORD'|'UNCERTAIN';
export class SupabaseAdultIdentityAdapter implements AdultIdentityPort {
 private readonly client:SupabaseClient;
 private phase:Phase='OUT';
 private busy=false;
 private expires=0;
 private readonly continuity:PkceLabStorage|null;
 private pendingEmail:string|null=null;
 private sessionContext:'NONE'|'PASSWORD'|'RECOVERY'='NONE';
 private readonly callback:string;
 private readonly api:string;
 private readonly staging:StagingSettings|null;
 constructor(config:{dev:boolean;pageOrigin:string;apiOrigin:string;publicKey:string;continuity?:boolean;localBuild?:boolean;staging?:StagingSettings}){
  this.staging=config.staging?stagingSettings(config.staging,config.publicKey):null;
  const staged=!!this.staging&&stagingAllowed(this.staging,import.meta.env?.MODE??'',import.meta.env?.PROD===true,config.pageOrigin)&&config.apiOrigin===this.staging.apiOrigin;
  if(this.staging&&!staged)throw unavailable();
  const built=config.localBuild===true&&localBuiltAllowed(import.meta.env?.MODE??'',import.meta.env?.PROD===true,config.pageOrigin,config.apiOrigin);
  if((!staged&&!localLabAllowed(config.dev||built,config.pageOrigin,config.apiOrigin))||!publicClientKey(config.publicKey))throw unavailable();
  if(typeof window!=='undefined'&&(window.location.origin!==config.pageOrigin||(!import.meta.env.DEV&&!built&&!staged)))throw unavailable();
  this.api=this.staging?.apiOrigin??API;
  this.callback=this.staging?.callbackUrl??(built?LOCAL_BUILD_CALLBACK:CALLBACK);
  this.continuity=config.continuity&&typeof window!=='undefined'?new PkceLabStorage(window.sessionStorage):null;
  const pending=this.continuity?.pending();if(pending){this.phase=pending.mode;this.pendingEmail=pending.email;}
  this.client=createClient(this.api,config.publicKey,{auth:{persistSession:!!this.continuity,autoRefreshToken:false,detectSessionInUrl:false,flowType:'pkce',...(this.continuity?{storageKey:SDK_KEY,storage:this.continuity}:{})},global:{fetch:scopedIdentityFetch(this.api)}});
 }
 private async run<T>(action:()=>Promise<T>):Promise<T>{
  if(this.busy)throw unavailable();
  this.busy=true;
  try{return await action();}catch(error){throw new IdentityFailure(identityFailureCode(error));}finally{this.busy=false;}
 }
 authenticatedContext(){return this.sessionContext;}
 cancelPending(){
  if(this.busy||this.sessionContext!=='NONE')throw unavailable();
  this.continuity?.clear();this.pendingEmail=null;this.phase='OUT';
 }
 pendingFlow():PendingFlow|null{return this.continuity?.pending()??null;}
 private require(p:Phase){if(this.phase!==p)throw unavailable();}
 sessionDeadline():number|null{return this.phase==='PASSWORD'?this.expires:null;}
 private protected(){this.require('PASSWORD');if(Date.now()>=this.expires)throw new IdentityFailure('SESSION_EXPIRED');}
 private credentials(email:string,password:string){if(!fixtureEmail(email)||!(this.staging?stagingPassword(password):fixturePassword(password)))throw new IdentityFailure('INVALID_INPUT');}
 async signup(email:string,password:string){return this.run(async()=>{
  this.require('OUT');this.credentials(email,password);this.phase='UNCERTAIN';
  this.pendingEmail=email;this.continuity?.begin('CONFIRM_PENDING',email);
  const {data,error}=await this.client.auth.signUp({email,password,options:{emailRedirectTo:this.callback}});
  if(data.session)this.sessionContext='PASSWORD';
  if(error||data.session){this.continuity?.clear();throw error??unavailable();}
  this.phase='CONFIRM_PENDING';
 });}
 async requestRecovery(email:string){return this.run(async()=>{
  this.require('OUT');if(!fixtureEmail(email))throw unavailable();this.phase='UNCERTAIN';
  this.pendingEmail=email;this.continuity?.begin('RECOVERY_PENDING',email);
  const {error}=await this.client.auth.resetPasswordForEmail(email,{redirectTo:this.callback});
  if(error){this.continuity?.clear();throw error;}this.phase='RECOVERY_PENDING';
 });}
 async completeCallback(raw:string){return this.run(async()=>{
  const pending=this.phase;
  if(pending!=='CONFIRM_PENDING'&&pending!=='RECOVERY_PENDING')throw new IdentityFailure('INVALID_LINK');
  const code=this.staging?stagingCallbackCode(raw,this.staging):callbackCode(raw,this.callback);if(!code)throw new IdentityFailure('INVALID_LINK');
  this.phase='UNCERTAIN';
  if(this.continuity&&!this.continuity.pending())throw new IdentityFailure('LINK_EXPIRED');
  let result:Awaited<ReturnType<typeof this.client.auth.exchangeCodeForSession>>;
  try{result=await this.client.auth.exchangeCodeForSession(code);}finally{this.continuity?.clear();}
  const {data,error}=result;
  if(data.session)this.sessionContext=pending==='RECOVERY_PENDING'?'RECOVERY':'PASSWORD';
  if(error||!data.session||data.user?.email!==this.pendingEmail){if(data.session){const out=await this.client.auth.signOut({scope:'local'});if(!out.error)this.sessionContext='NONE';}throw error??new IdentityFailure('INVALID_LINK');}
  this.pendingEmail=null;
  if(pending==='RECOVERY_PENDING'){this.phase='RECOVERY_ONLY';return;}
  // Confirmation is not password authentication; require a fresh login.
  const out=await this.client.auth.signOut({scope:'local'});
  if(out.error)throw out.error;this.sessionContext='NONE';this.phase='OUT';
 });}
 async resetPassword(password:string){return this.run(async()=>{
  this.require('RECOVERY_ONLY');if(!(this.staging?stagingPassword(password):fixturePassword(password)))throw unavailable();
  this.phase='UNCERTAIN';
  const {error}=await this.client.auth.updateUser({password});
  if(error)throw error;
  const out=await this.client.auth.signOut({scope:'global'});
  if(out.error)throw out.error;this.sessionContext='NONE';this.phase='OUT';
 });}
 async login(email:string,password:string){return this.run(async()=>{
  this.require('OUT');this.credentials(email,password);this.phase='UNCERTAIN';
  const {data,error}=await this.client.auth.signInWithPassword({email,password});
  if(data.session)this.sessionContext='PASSWORD';
  if(error)throw error;
  if(!data.session||!data.user.email_confirmed_at||!data.session.expires_at)throw unavailable();
  this.expires=data.session.expires_at*1000;this.phase='PASSWORD';
 });}
 async accept(){return this.run(async()=>{
  this.protected();const {data,error}=await this.client.rpc('onb_lab_accept',{p_version:1,p_terms:true,p_privacy:true});
  if(error||data!==true)throw unavailable();this.protected();
 });}
 async bootstrap(alias:string,journey:Journey):Promise<Space>{return this.run(async()=>{
  this.protected();if(!['Adulto Teste A','Adulto Teste B','Adulto Teste P'].includes(alias)||!['FAMILY','PRO_INFO'].includes(journey))throw unavailable();
  const {data,error}=await this.client.rpc('onb_lab_bootstrap',{p_alias:alias,p_journey:journey});
  if(error||!data||data.journey!==journey||(journey==='FAMILY'?!uuid(data.space_id):data.space_id!==null))throw unavailable();
  this.protected();return {journey,space_id:data.space_id};
 });}
 async readSpace(id:string){return this.run(async()=>{
  this.protected();if(!uuid(id))throw unavailable();
  const {data,error}=await this.client.rpc('onb_lab_read_space',{p_space:id});
  if(error||data?.space_id!==id||data?.empty!==true)throw unavailable();this.protected();
 });}
 async revoke(){return this.run(async()=>{
  this.protected();this.phase='UNCERTAIN';
  const {data,error}=await this.client.rpc('onb_lab_revoke_current');
  if(error||data!==true)throw unavailable();
 });}
 async care(action:CareAction,payload:Record<string,unknown>={}){return this.run(async()=>{
  this.protected();
  const {data,error}=await this.client.rpc('onb_lab_care',{p_action:action,p_payload:payload});
  if(error)throw error;
  this.protected();return data;
 });}
 async signOut(){return this.run(async()=>{
  this.phase='UNCERTAIN';this.expires=0;this.continuity?.clear();this.pendingEmail=null;
  const {error}=await this.client.auth.signOut({scope:'local'});
  if(error)throw error;this.sessionContext='NONE';this.phase='OUT';
 });}
}
