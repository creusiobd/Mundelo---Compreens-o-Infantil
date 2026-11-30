import {localLabAllowed} from './adultIdentityPort';
// A compiled local build is a separate capability from DEV. Neither permits hosted Auth.
export function localBuiltAllowed(mode:string,prod:boolean,pageOrigin:string,apiOrigin:string){
 return mode==='onb-local'&&prod===true&&localLabAllowed(true,pageOrigin,apiOrigin);
}
export function publicClientKey(key:string):boolean{
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
 try{return key.split('.').length===3&&JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}catch{return false;}
}
