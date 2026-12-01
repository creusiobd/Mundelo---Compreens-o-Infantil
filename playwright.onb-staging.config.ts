import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/onb-staging',testMatch:'*.spec.ts',workers:1,timeout:30000,
 use:{trace:'off',screenshot:'off',video:'off',actionTimeout:10000,launchOptions:{args:['--no-sandbox']}},
});
