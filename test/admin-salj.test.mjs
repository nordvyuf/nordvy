import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { pipeline, sparaMal } from '../src/admin/salj.js';
import { updateLead } from '../src/admin/leads.js';
import { metrics } from '../public/admin/salj-data.js';

function setup() {
  const db=sqliteD1();
  db.raw.exec("INSERT INTO leads(foretag,status,agare,skapad,uppdaterad) VALUES('Demo','utkast','Måns','x','x')");
  return db;
}

test('Säljmål kan ändras individuellt, rensas och hålls isär mellan månader',async()=>{
  const db=setup();
  const g={namn:'Måns',manad:'2026-12',kronor:15000,antal:3};
  for (const extra of [{namn:'Okänd'},{kronor:-1},{antal:0},{manad:'2026-13'}])
    assert.equal((await sparaMal(db,{...g,...extra})).status,400);
  await sparaMal(db,g);
  await sparaMal(db,{...g,namn:'Wille'});
  await sparaMal(db,{...g,kronor:'',antal:4});
  const data=await (await pipeline(db,g.manad)).json();
  assert.equal(data.mal.length,2);
  assert.deepEqual(data.mal.find(r=>r.namn===g.namn),{namn:g.namn,kronor:null,antal:4});
  assert.equal((await (await pipeline(db,'2027-01')).json()).mal.length,0);
});

test('Vinst använder ägare och värde vid avslut. Återöppning nollställer månadens vinst',async()=>{
  const db=setup();
  const save=body=>updateLead(db,1,body,{namn:'Philip'});
  for(const body of [{chans:101},{affarsvarde:-10},{avslutsdatum:'2027-02-31'}])
    assert.equal((await save(body)).status,400);
  assert.equal((await save({agare:'Wille',affarsvarde:4900,status:'kund',version:'x'})).status,200);
  assert.equal((await save({version:'x',status:'utkast'})).status,409);
  await save({agare:'Måns',affarsvarde:5000});
  const read=async()=>metrics(await (await pipeline(db)).json(),'Wille');
  assert.equal((await read()).revenue,4900);
  assert.equal((await read()).rate,100);
  await save({status:'utkast'});
  assert.equal((await read()).rate,null);
  await save({agare:'Wille',status:'inte_aktuell'});
  assert.equal((await read()).rate,0);
  assert.equal((await read()).total,1);
});

test('Stockholms midnatt, avvisade förslag och saknade belopp',async()=>{
  const db=setup();
  db.raw.exec("INSERT INTO lead_events(lead_id,typ,fran,till,tid) VALUES(1,'status','utkast','kund','2026-12-31T23:00:00.000Z'),(NULL,'status','förslag','inte_aktuell','2027-01-02T10:00:00.000Z')");
  const dec=metrics(await (await pipeline(db,'2026-12')).json());
  const jan=metrics(await (await pipeline(db,'2027-01')).json());
  assert.equal(dec.total,0);
  assert.equal(jan.missing,1);
  assert.equal(jan.total,1);
});

test('Viktat värde över årsskiftet utesluter ofullständiga, sena och avlägsna affärer',()=>{
  const l={agare:'Måns',affarsvarde:4500,chans:25,avslutsdatum:'2026-12-17'};
  const data={datum:'2026-12-17',utfall:[],leads:[l,{...l,chans:0},{...l,chans:null},{...l,affarsvarde:null},
    {...l,avslutsdatum:'2026-12-16'},{...l,avslutsdatum:'2027-03-01'},{...l,avslutsdatum:'2027-02-28',agare:null}]};
  const m=metrics(data);
  assert.equal(m.included,3);
  assert.equal(m.forecast,2250);
  assert.equal(metrics(data,'-').forecast,1125);
  assert.equal(metrics(data,'Måns').forecast,1125);
});
