import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig,loadEnv} from 'vite';
import {publicClientKey} from './src/domain/adultLocalConfig';

export default defineConfig(({ command, mode }) => {
  if(command==='build'&&mode==='onb-local'){
    const key=loadEnv(mode,process.cwd(),'VITE_ONB_').VITE_ONB_LAB_PUBLIC_KEY;
    if(key&&!publicClientKey(key))throw Error('Only public client key material allowed for local adult build');
  }
  return {
    build: mode === 'onb-local' ? {
      outDir: 'dist-onb-local',
      rolldownOptions: {input: {
        demo: path.resolve(__dirname, 'index.html'),
        adult: path.resolve(__dirname, 'adult/index.html'),
        callback: path.resolve(__dirname, 'adult/callback.html'),
      }},
    } : {},
    plugins: [
      react(),
      tailwindcss(),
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
