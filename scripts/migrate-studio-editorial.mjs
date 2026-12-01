// Explicit release operation, never invoked by the application's request handlers.
// Run only as the reviewed production deployment's one-off build command.
import fs from 'node:fs';
import {neon} from '@neondatabase/serverless';
if(process.env.VERCEL_ENV!=='production'||process.env.VERCEL_PROJECT_ID!=='prj_vXdWZ71qOwpUwvctjP1qBXAI5958'||process.env.NOTES_STUDIO_ENABLED!=='1')throw Error('Editorial migration requires the existing production project and active private studio.');
if(!process.env.DATABASE_URL)throw Error('Production database unavailable.');
const sql=neon(process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL);
const [before]=await sql.query('SELECT COUNT(*)::int AS notes FROM studio_notes');
const migration=fs.readFileSync(new URL('../db/notes-studio-migrations/0007_editorial_stage.sql',import.meta.url),'utf8');
await sql.query(migration);
const [after]=await sql.query("SELECT COUNT(*)::int AS notes,COUNT(*) FILTER(WHERE editorial_stage NOT IN ('draft','review','ready'))::int AS invalid FROM studio_notes");
if(before.notes!==after.notes||after.invalid!==0)throw Error('Editorial schema verification failed.');
console.log('Editorial stage migration verified; existing Notes preserved. No delivery operation executed.');
