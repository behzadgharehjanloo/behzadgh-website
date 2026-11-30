// Local browser-only fixture. Never installed by build, tests, or deployment scripts.
import fs from 'node:fs';import path from 'node:path';
const files=[['tests/fixtures/growth-scroll-page.tsx','app/scroll-regression/page.tsx'],['tests/fixtures/growth-scroll-route.ts','app/scroll-regression/data/route.ts']];
if(process.argv[2]==='clean'){for(const [,target]of files)fs.rmSync(target,{force:true});}else{for(const [source,target]of files){if(fs.existsSync(target))throw Error('Fixture already exists: '+target);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);}}
