// Keep one local environment file for the web and API processes. Loading it
// here avoids passing Node-only CLI flags down to Next.js build workers.
const { existsSync } = require('node:fs');
const path = require('node:path');
const env = path.resolve(__dirname, '../.env.local');
if (existsSync(env)) process.loadEnvFile(env);

process.chdir(path.resolve(__dirname, '../client'));
require('next/dist/bin/next');
