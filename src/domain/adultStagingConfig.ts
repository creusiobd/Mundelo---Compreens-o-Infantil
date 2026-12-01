import {publicClientKey} from './adultLocalConfig';
export const STAGING_PROJECT='qopxjinlcravchuignuk';
export const STAGING_SCOPE='ONB-005-SYNTHETIC-STAGING';
export type StagingSettings=Readonly<{scope:typeof STAGING_SCOPE;syntheticOnly:true;projectRef:string;appOrigin:string;apiOrigin:string;callbackUrl:string;publicKey:string}>;
const unavailable=()=>new Error('Configuração HTTPS sintética incompleta ou inválida');
export function stagingSettings(raw:unknown,publicKey:string):StagingSettings{
 const r=raw as Partial<StagingSettings>;
 if(!r||r.scope!==STAGING_SCOPE||r.syntheticOnly!==true||r.projectRef!==STAGING_PROJECT||
  typeof r.appOrigin!=='string'||!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.onrender\.com$/.test(r.appOrigin)||!publicClientKey(publicKey))throw unavailable();
 return Object.freeze({scope:STAGING_SCOPE,syntheticOnly:true,projectRef:STAGING_PROJECT,appOrigin:r.appOrigin,
  apiOrigin:'https://'+STAGING_PROJECT+'.supabase.co',callbackUrl:r.appOrigin+'/adult/callback.html',publicKey});
}
export function stagingAllowed(settings:StagingSettings,mode:string,prod:boolean,pageOrigin:string){
 return mode==='onb-staging'&&prod===true&&pageOrigin===settings.appOrigin;
}
export function stagingPassword(password:string){
 return password.length>=16&&password.length<=128&&!['exemplo-sintetico-123','exemplo-sintetico-456'].includes(password);
}
export function stagingCallbackCode(raw:string,settings:StagingSettings):string|null{
 try{
  const u=new URL(raw);
  if(u.origin+u.pathname!==settings.callbackUrl||u.username||u.password||u.hash||
   u.searchParams.getAll('code').length!==1||[...u.searchParams.keys()].some(k=>k!=='code'))return null;
  return u.searchParams.get('code')||null;
 }catch{return null;}
}
