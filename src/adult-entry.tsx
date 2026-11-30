import React from 'react';
import {createRoot} from 'react-dom/client';
import {AdultIdentityJourney} from './screens/AdultIdentityJourney';
import './screens/adult-identity.css';
import {localBuiltAllowed,publicClientKey} from './domain/adultLocalConfig';

// This compiled entry does not enable hosted Auth or turn on Vite DEV.
const enabled=localBuiltAllowed(import.meta.env.MODE,import.meta.env.PROD,location.origin,'http://127.0.0.1:54321')&&publicClientKey(import.meta.env.VITE_ONB_LAB_PUBLIC_KEY??'');
createRoot(document.getElementById('root')!).render(enabled
 ? <AdultIdentityJourney localBuild/>
 : <main><h1>Homologação indisponível</h1><p>A configuração local de ensaio não está disponível.</p></main>);
