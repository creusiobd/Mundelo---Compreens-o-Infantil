import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {readFileSync} from 'node:fs';
import {stagingSettings} from './src/domain/adultStagingConfig';
import {defineConfig,loadEnv,type Plugin} from 'vite';
import {publicClientKey} from './src/domain/adultLocalConfig';

export default defineConfig(({ command, mode }) => {
  if(command==='build'&&mode==='onb-local'){
    const key=loadEnv(mode,process.cwd(),'VITE_ONB_').VITE_ONB_LAB_PUBLIC_KEY;
    if(key&&!publicClientKey(key))throw Error('Only public client key material allowed for local adult build');
  }
  const staging=command==='build'&&mode==='onb-staging'?stagingSettings({
    ...JSON.parse(readFileSync(path.resolve(__dirname,'deploy/onb-staging.json'),'utf8')),
    appOrigin:loadEnv(mode,process.cwd(),'VITE_ONB_').VITE_ONB_STAGING_ORIGIN||process.env.RENDER_EXTERNAL_URL,
  },loadEnv(mode,process.cwd(),'VITE_ONB_').VITE_ONB_STAGING_PUBLIC_KEY??''):null;
  const releaseSha=process.env.ONB_BUILD_SHA||process.env.RENDER_GIT_COMMIT||'';
  if(staging&&!/^[0-9a-f]{40}$/.test(releaseSha))throw Error('Staging build requires exact release SHA');
  return {
    define: {__ONB_STAGING_SETTINGS__:JSON.stringify(staging)},
    build: ['onb-local','onb-staging'].includes(mode) ? {
      outDir: mode==='onb-staging'?'dist-onb-staging':'dist-onb-local',
      rolldownOptions: {input: {
        ...(mode==='onb-local'?{demo:path.resolve(__dirname,'index.html')}:{}),
        adult: path.resolve(__dirname, 'adult/index.html'),
        callback: path.resolve(__dirname, 'adult/callback.html'),
      }},
    } : {},
    plugins: [
      react(),
      tailwindcss(),
      ...(staging?[{
        name:'onb-staging-boundaries',
        transformIndexHtml(html:string){return html.replace('connect-src http://127.0.0.1:54321;','connect-src '+staging.apiOrigin+';');},
        generateBundle(){this.emitFile({type:'asset',fileName:'onb-release.json',source:JSON.stringify({scope:staging.scope,syntheticOnly:true,sha:releaseSha,appOrigin:staging.appOrigin,apiOrigin:staging.apiOrigin,callbackUrl:staging.callbackUrl})});},
      } satisfies Plugin]:[]),
      ...(command === 'build'
        ? [
            {
              name: 'exclude-security-lab-in-prod',
              enforce: 'pre' as const,
              resolveId(id: string) {
                if (id.includes('SecurityLabScreen')) {
                  return '\0virtual:empty-security-lab';
                }
                return null;
              },
              load(id: string) {
                if (id === '\0virtual:empty-security-lab') {
                  return 'export const SecurityLabScreen = () => null;';
                }
                return null;
              },
            },
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
