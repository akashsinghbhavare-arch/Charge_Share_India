import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createVehicleResearchService, normalizeCapacityToKwh, validateVehicleInput } = require('../js/vehicle-research');
const mongoDb = require('../js/db-mongo');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

console.log('\n================================================================');
console.log('ChargeShare India — EV Battery Capacity Research & Verification');
console.log('================================================================\n');

// TEST 1: Successful search with 2 independent sources
await runTest('TEST 1: Successful verification from 2 independent sources', async () => {
  let savedRecord = null;
  const service = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async (rec) => { savedRecord = rec; return { saved: true, record: rec }; },
    tavilySearchFn: async () => [
      { title: 'Tata Motors Official Nexon EV', url: 'https://www.tatamotors.com/nexon-ev', raw_content: 'Tata Nexon EV features a 40.5 kWh battery pack.' },
      { title: 'Autocar India Nexon EV Review', url: 'https://www.autocarindia.com/tata-nexon-ev', raw_content: 'The Tata Nexon EV is equipped with a 40.5 kWh lithium-ion battery.' }
    ],
    groqChatFn: async () => JSON.stringify({
      matchesCompany: true,
      matchesModel: true,
      variants: [{ variant: 'Long Range', capacityValue: 40.5, unit: 'kWh', capacityType: 'unknown', isBatteryCapacity: true }]
    })
  });

  const res = await service.researchVehicleBatteryCapacity({ company: 'Tata', model: 'Nexon EV' });
  assert.equal(res.status, 'Verified');
  assert.equal(res.batteryCapacities.length, 1);
  assert.equal(res.batteryCapacities[0].batteryCapacityKwh, 40.5);
  assert.equal(savedRecord.status, 'Verified');
  assert.equal(savedRecord.sources.length, 2);
});

// TEST 2: Multiple battery variants verified independently
await runTest('TEST 2: Multiple battery variants identified & verified separately', async () => {
  const service = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async (rec) => ({ saved: true, record: rec }),
    tavilySearchFn: async () => [
      { title: 'Tata Curvv EV Official', url: 'https://tatamotors.com/curvv-ev', raw_content: 'Tata Curvv EV comes with 45 kWh and 55 kWh battery packs.' },
      { title: 'CarDekho Tata Curvv EV', url: 'https://cardekho.com/tata-curvv-ev', raw_content: 'Tata Curvv EV offers 45 kWh and 55 kWh battery options.' }
    ],
    groqChatFn: async () => JSON.stringify({
      matchesCompany: true,
      matchesModel: true,
      variants: [
        { variant: '45 kWh', capacityValue: 45, unit: 'kWh', capacityType: 'unknown', isBatteryCapacity: true },
        { variant: '55 kWh', capacityValue: 55, unit: 'kWh', capacityType: 'unknown', isBatteryCapacity: true }
      ]
    })
  });

  const res = await service.researchVehicleBatteryCapacity({ company: 'Tata', model: 'Curvv EV' });
  assert.equal(res.status, 'Verified');
  assert.equal(res.batteryCapacities.length, 2);
  assert.deepEqual(res.batteryCapacities.map(b => b.batteryCapacityKwh), [45, 55]);
});

// TEST 3: Incorrect / non-existent model -> Not Found (no fabrication)
await runTest('TEST 3: Non-existent model returns Not Found without fabrication', async () => {
  const service = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async (rec) => ({ saved: true, record: rec }),
    tavilySearchFn: async () => [],
    groqChatFn: async () => { throw new Error('Should not be called when no sources'); }
  });

  const res = await service.researchVehicleBatteryCapacity({ company: 'FakeMotors', model: 'Phantom X999' });
  assert.equal(res.status, 'Not Found');
  assert.equal(res.batteryCapacities.length, 0);
});

// TEST 4: Conflicting sources -> Needs Review (no false Verified)
await runTest('TEST 4: Conflicting sources return Needs Review (not Verified)', async () => {
  let callCount = 0;
  const service = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async (rec) => ({ saved: true, record: rec }),
    tavilySearchFn: async () => [
      { title: 'Site A TestEV', url: 'https://sitea.com/testev', raw_content: 'Acme TestEV has a 50 kWh battery.' },
      { title: 'Site B TestEV', url: 'https://siteb.com/testev', raw_content: 'Acme TestEV has a 65 kWh battery.' }
    ],
    groqChatFn: async () => {
      callCount++;
      return JSON.stringify({
        matchesCompany: true,
        matchesModel: true,
        variants: [{ variant: 'Standard', capacityValue: callCount === 1 ? 50 : 65, unit: 'kWh', capacityType: 'unknown', isBatteryCapacity: true }]
      });
    }
  });

  const res = await service.researchVehicleBatteryCapacity({ company: 'Acme', model: 'TestEV' });
  assert.equal(res.status, 'Needs Review');
  assert.equal(res.batteryCapacities.length, 0);
});

// TEST 5: Insufficient sources (only 1 domain, even if 2 URLs on same domain) -> Not Verified
await runTest('TEST 5: Single independent source cannot mark Verified', async () => {
  const service = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async (rec) => ({ saved: true, record: rec }),
    tavilySearchFn: async () => [
      { title: 'Site A Page 1', url: 'https://www.sitea.com/ev1', raw_content: 'Acme SoloEV has 42 kWh battery.' },
      { title: 'Site A Page 2', url: 'https://sitea.com/ev2', raw_content: 'Acme SoloEV has 42 kWh battery.' }
    ],
    groqChatFn: async () => JSON.stringify({
      matchesCompany: true,
      matchesModel: true,
      variants: [{ variant: 'Standard', capacityValue: 42, unit: 'kWh', capacityType: 'unknown', isBatteryCapacity: true }]
    })
  });

  const res = await service.researchVehicleBatteryCapacity({ company: 'Acme', model: 'SoloEV' });
  assert.equal(res.status, 'Not Verified');
  assert.equal(res.batteryCapacities.length, 0);
});

// TEST 6: Unit normalization & kW vs Wh vs kWh protection + malformed JSON correction
await runTest('TEST 6: Unit normalization (Wh->kWh, kW rejected) & malformed JSON retry', async () => {
  assert.equal(normalizeCapacityToKwh(55000, 'Wh'), 55);
  assert.equal(normalizeCapacityToKwh('55,000', 'Wh'), 55);
  assert.equal(normalizeCapacityToKwh(55.0, 'kWh'), 55);
  assert.equal(normalizeCapacityToKwh(150, 'kW'), null);
  assert.equal(normalizeCapacityToKwh(450, 'km'), null);

  let groqCalls = 0;
  const service = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async (rec) => ({ saved: true, record: rec }),
    tavilySearchFn: async () => [
      { title: 'Source 1 UnitEV', url: 'https://source1.com/unitev', raw_content: 'Acme UnitEV 55,000 Wh battery.' },
      { title: 'Source 2 UnitEV', url: 'https://source2.com/unitev', raw_content: 'Acme UnitEV 55 kWh battery.' }
    ],
    groqChatFn: async () => {
      groqCalls++;
      if (groqCalls === 1) return '{ invalid json !!!'; // Malformed JSON triggers Correction A
      return JSON.stringify({
        matchesCompany: true,
        matchesModel: true,
        variants: [{ variant: 'Standard', capacityValue: groqCalls === 2 ? 55000 : 55, unit: groqCalls === 2 ? 'Wh' : 'kWh', capacityType: 'unknown', isBatteryCapacity: true }]
      });
    }
  });

  const res = await service.researchVehicleBatteryCapacity({ company: 'Acme', model: 'UnitEV' });
  assert.equal(res.status, 'Verified');
  assert.equal(res.batteryCapacities[0].batteryCapacityKwh, 55);
});

// TEST 7 & 8: Groq & Tavily API failure handling + input validation
await runTest('TEST 7 & 8: API failure handling & input validation', async () => {
  assert.equal(validateVehicleInput('', 'Curvv EV').valid, false);
  assert.equal(validateVehicleInput('Tata', '<script>').valid, false);

  const tavilyFailService = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async () => { throw new Error('Must not save on Tavily failure'); },
    tavilySearchFn: async () => { throw new Error('Tavily unavailable'); }
  });
  await assert.rejects(() => tavilyFailService.researchVehicleBatteryCapacity({ company: 'Tata', model: 'Nexon EV' }), /Tavily unavailable/);

  const groqFailService = createVehicleResearchService({
    getVehicleSpec: async () => null,
    saveVehicleSpec: async () => { throw new Error('Must not save on Groq failure'); },
    tavilySearchFn: async () => [{ title: 'Tata Nexon EV', url: 'https://tatamotors.com/nexon', raw_content: '40.5 kWh' }],
    groqChatFn: async () => { throw new Error('Groq unavailable'); }
  });
  await assert.rejects(() => groqFailService.researchVehicleBatteryCapacity({ company: 'Tata', model: 'Nexon EV' }), /Groq unavailable/);
});

// TEST 9: MongoDB persistence, duplicate prevention & Verified record protection
await runTest('TEST 9: MongoDB saves, prevents duplicates, and protects Verified records', async () => {
  const testCompany = 'TestMongoCo';
  const testModel = 'VoltTest-9000';
  const r1 = await mongoDb.saveVehicleSpec({
    company: testCompany,
    model: testModel,
    status: 'Verified',
    batteryCapacities: [{ variant: '50 kWh', batteryCapacityKwh: 50, capacityType: 'unknown', status: 'Verified' }],
    sources: [
      { title: 'S1', url: 'https://s1.example.com', extractedCapacityKwh: 50 },
      { title: 'S2', url: 'https://s2.example.com', extractedCapacityKwh: 50 }
    ]
  });
  assert.equal(r1.saved, true);

  // Attempt to overwrite Verified with Needs Review -> must be rejected/protected
  const r2 = await mongoDb.saveVehicleSpec({
    company: testCompany,
    model: testModel,
    status: 'Needs Review',
    batteryCapacities: [],
    sources: []
  });
  assert.equal(r2.saved, false);
  assert.equal(r2.protectedExistingVerified, true);

  const fetched = await mongoDb.getVehicleSpec(testCompany, testModel);
  assert.equal(fetched.status, 'Verified');
  assert.equal(fetched.batteryCapacities[0].batteryCapacityKwh, 50);

  // Cleanup test record
  const db = await mongoDb.connectMongo();
  if (db) {
    await db.collection('vehicle_specs').deleteOne({ companyNormalized: 'testmongoco', modelNormalized: 'volttest-9000' });
  }
});

// TEST 10: Frontend UI check (only Company, Model, Search, Battery Capacity output, no API keys)
await runTest('TEST 10: Frontend UI & security check (no API keys in client HTML)', async () => {
  const html = fs.readFileSync(path.resolve('ev-owner/dashboard.html'), 'utf8');
  assert.match(html, /id="form-ev-battery-research"/);
  assert.match(html, /id="ev-research-company"/);
  assert.match(html, /id="ev-research-model"/);
  assert.match(html, /id="btn-ev-research"/);
  assert.match(html, /\/api\/vehicles\/research/);
  assert.doesNotMatch(html, /TAVILY_API_KEY|GROQ_API_KEY|tvly-|gsk_/);
});

// TEST 11: Real Live Integration Test via HTTP POST /api/vehicles/research (Tavily + Groq + MongoDB)
await runTest('TEST 11: Live end-to-end POST /api/vehicles/research (Tata Curvv EV)', async () => {
  const res = await fetch('http://localhost:3000/api/vehicles/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ company: 'Tata', model: 'Curvv EV' })
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  console.log('    Live API Response:', JSON.stringify(data));
  assert.equal(data.ok, true);
  assert.equal(data.company, 'Tata');
  assert.equal(data.model, 'Curvv EV');
  assert.ok(['Verified', 'Needs Review', 'Not Verified'].includes(data.status));
  if (data.status === 'Verified') {
    assert.ok(Array.isArray(data.batteryCapacities) && data.batteryCapacities.length >= 1);
  }
});

console.log(`\nResults: ${passed}/${passed + failed} Vehicle Research Tests Passed\n`);
if (failed > 0) process.exit(1);
process.exit(0);
