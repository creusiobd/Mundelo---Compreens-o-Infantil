import React from 'react';
import {createRoot} from 'react-dom/client';
import {AdultIdentityJourney} from './screens/AdultIdentityJourney';
import './screens/adult-identity.css';
import {localBuiltAllowed,publicClientKey} from './domain/adultLocalConfig';
import {stagingSettings,stagingAllowed,type StagingSettings} from './domain/adultStagingConfig';
declare const __ONB_STAGING_SETTINGS__:unknown;
let staging:StagingSettings|undefined;
try{
 if(import.meta.env.MODE==='onb-staging'&&import.meta.env.PROD){
  const raw=__ONB_STAGING_SETTINGS__ as Partial<StagingSettings>;
  staging=stagingSettings(raw,raw?.publicKey??'');
 }
}catch{}
const enabled=staging
 ? stagingAllowed(staging,import.meta.env.MODE,import.meta.env.PROD,location.origin)
 : localBuiltAllowed(import.meta.env.MODE,import.meta.env.PROD,location.origin,'http://127.0.0.1:54321')&&publicClientKey(import.meta.env.VITE_ONB_LAB_PUBLIC_KEY??'');
createRoot(document.getElementById('root')!).render(enabled
 ? <AdultIdentityJourney localBuild={!staging} staging={staging}/>
 : <main><h1>Homologação indisponível</h1><p>A configuração de ensaio não está disponível nesta origem.</p></main>);
