import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/onb-built',
 testMatch:process.env.ONB_EXPECT_DISABLED==='1'?'disabled.spec.ts':'journey.spec.ts',
 workers:1,timeout:90000,reporter:'list',
 use:{actionTimeout:15000,navigationTimeout:30000,baseURL:'http://127.0.0.1:3000',trace:'off',screenshot:'off',video:'off',launchOptions:{args:['--no-sandbox']}},
 webServer:{command:'npx --no-install vite preview --outDir dist-onb-local --host 127.0.0.1 --port 3000 --strictPort',
 url:'http://127.0.0.1:3000/adult/index.html',reuseExistingServer:false,timeout:60000},
});
