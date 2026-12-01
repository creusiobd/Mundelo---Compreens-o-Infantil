import React from 'react';
import {createRoot} from 'react-dom/client';
import {AdultIdentityJourney} from '../../src/screens/AdultIdentityJourney';
import '../../src/screens/adult-identity.css';
const enabled=import.meta.env.DEV&&location.origin==='http://127.0.0.1:3000'&&!!import.meta.env.VITE_ONB_LAB_PUBLIC_KEY;
createRoot(document.getElementById('root')!).render(enabled?<AdultIdentityJourney/>:<main><h1>Laboratório indisponível</h1></main>);
