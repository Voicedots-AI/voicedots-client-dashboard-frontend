import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'student-directory.spec.ts',workers:1,timeout:60000,use:{baseURL:'http://127.0.0.1:5197'},webServer:{command:'npm run dev -- --host 127.0.0.1 --port 5197 --strictPort',url:'http://127.0.0.1:5197',reuseExistingServer:false}});
