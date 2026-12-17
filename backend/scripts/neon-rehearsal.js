// PostgreSQL --single aislado. Nunca copiar datos de autenticación reales al clúster temporal.
const {standalone}=require('./standalone-pg');
const {readSource,transfer,counts,models}=require('./neon-install');
const assert=require('node:assert/strict');
const fs=require('node:fs');
async function run(){
  const source=readSource(JSON.parse(fs.readFileSync('../backups/neon-plan.json')));
  const admin=source.User[0];
  Object.assign(admin,{id:'qa-admin',email:'qa@example.invalid',username:null,phone:'',fullName:'QA',
    passwordHash:'synthetic-only',passwordChangedAt:'2026-01-01',updatedAt:'2026-01-01',createdAt:'2026-01-01'});
  source.UserRole[0].userId=admin.id;
  const pg=await standalone();
  try {
    await pg.migrate();
    const db={query:async(text,values=[])=>{
      const {rows,fields}=await pg.pool.query({text,values,types:require('pg').types});
      return {rows:rows.map(row=>Object.fromEntries(fields.map((f,i)=>[f.name,row[i]])))};
    }};
    await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
    await db.query('LOCK TABLE '+models.map(t=>'public."'+t+'"').join(',')+' IN SHARE ROW EXCLUSIVE MODE');
    await counts(db,false);
    await transfer(db,source,true);
    await db.query('COMMIT');
    await db.query('BEGIN READ ONLY');
    await transfer(db,source,false);
    const {rows:[r]}=await db.query(`SELECT
      (SELECT count(*)::int FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='f') AS fk,
      (SELECT count(*)::int FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='c') AS checks,
      (SELECT count(*)::int FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
        WHERE c.relnamespace='public'::regnamespace AND indisvalid AND NOT indisprimary) AS indexes,
      (SELECT count(*)::int FROM information_schema.columns WHERE table_schema='public'
        AND table_name IN ('Product','UsedTire') AND column_name='photos' AND udt_name='_text') AS photos`);
    console.log('Estructura',r);
    assert.deepEqual(r,{fk:38,checks:16,indexes:47,photos:2});
    await db.query('COMMIT');
    console.log('Ensayo correcto. 207 filas, 38 modelos, administrador sintético.');
  } finally {pg.close();}
}
run().catch(e=>{console.error('Ensayo fallido',e.code,e.stack?.match(/neon-[a-z]+\.js:\d+/g));process.exitCode=1;});
