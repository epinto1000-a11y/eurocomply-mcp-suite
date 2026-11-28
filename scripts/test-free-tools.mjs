// Tests for the free client-side tools in docs/.
// Run: node scripts/test-free-tools.mjs
// If the Actor source folders exist as siblings of this repo, outputs are also
// cross-checked for exact parity against the Actors' own engines.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..');
const V = require(path.join(repo, 'docs/eudr-geojson-validator/validator.js'));
const C = require(path.join(repo, 'docs/cbam-calculator/calculator.js'));

const eudrActorPath = path.resolve(repo, '../eu-eudr-geojson-validator/src/eudrEngine.js');
const cbamActorPath = path.resolve(repo, '../eu-cbam-compliance-calculator/src/cbamEngine.js');
const eudrActor = fs.existsSync(eudrActorPath) ? await import(pathToFileURL(eudrActorPath).href) : null;
const cbamActor = fs.existsSync(cbamActorPath) ? await import(pathToFileURL(cbamActorPath).href) : null;

// ---------- EUDR fixtures ----------
const VALID_POLY = {
  type: 'Feature',
  properties: { ProductionPlace: 'Finca-OK', ProducerCountry: 'CO' },
  geometry: { type: 'Polygon', coordinates: [[
    [-75.563591, 6.251841], [-75.560591, 6.251841], [-75.560591, 6.254841], [-75.563591, 6.254841], [-75.563591, 6.251841],
  ]] },
};
const Z_POLY = { type: 'Feature', properties: { ProducerCountry: 'CO' }, geometry: { type: 'Polygon', coordinates: [[
  [-75.563591, 6.251841, 1450], [-75.560591, 6.251841, 1450], [-75.560591, 6.254841, 1450], [-75.563591, 6.254841, 1450], [-75.563591, 6.251841, 1450],
]] } };
const UNCLOSED = { type: 'Feature', properties: { ProducerCountry: 'CO' }, geometry: { type: 'Polygon', coordinates: [[
  [-75.563591, 6.251841], [-75.560591, 6.251841], [-75.560591, 6.254841], [-75.563591, 6.254841],
]] } };
const REVERSED = { type: 'Feature', properties: { ProducerCountry: 'CO' }, geometry: { type: 'Polygon', coordinates: [[
  [-75.563591, 6.251841], [-75.563591, 6.254841], [-75.560591, 6.254841], [-75.560591, 6.251841], [-75.563591, 6.251841],
]] } };
const BOWTIE = { type: 'Feature', properties: { ProducerCountry: 'CO' }, geometry: { type: 'Polygon', coordinates: [[
  [-75.560000, 6.250000], [-75.550000, 6.260000], [-75.550000, 6.250000], [-75.560000, 6.260000], [-75.560000, 6.250000],
]] } };
const BIG_POINT = { type: 'Feature', properties: { Area: 6.5, ProducerCountry: 'CI', commodity: 'cocoa' },
  geometry: { type: 'Point', coordinates: [-5.547081, 7.539989] } };
const CATTLE_POINT = { type: 'Feature', properties: { Area: 10, ProducerCountry: 'BR', commodity: 'cattle' },
  geometry: { type: 'Point', coordinates: [-55.547081, -12.539989] } };
const SWAPPED_POINT = { type: 'Feature', properties: { Area: 1, ProducerCountry: 'CO' },
  geometry: { type: 'Point', coordinates: [6.251841, -175.563591] } };
const LINESTRING = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [1, 1]] } };
const ALL_EUDR = [VALID_POLY, Z_POLY, UNCLOSED, REVERSED, BOWTIE, BIG_POINT, CATTLE_POINT, SWAPPED_POINT, LINESTRING];

const codes = (arr) => arr.map((e) => e.code);

test('EUDR: valid polygon passes as submitted, area ~11 ha', () => {
  const a = V.analyzeFree(VALID_POLY);
  assert.equal(a.plots[0].validAsSubmitted, true);
  assert.equal(a.plots[0].warnings.includes('NON_RFC7946_WINDING_ORDER'), false);
  assert.ok(a.plots[0].areaHectares > 10 && a.plots[0].areaHectares < 12, String(a.plots[0].areaHectares));
  assert.equal(a.anyFixes, false);
});

test('EUDR: 3D Z coordinates flagged, then stripped by auto-fix', () => {
  const a = V.analyzeFree(Z_POLY);
  assert.ok(codes(a.plots[0].errors).includes('Z_COORDINATE_NOT_ALLOWED'));
  assert.equal(a.plots[0].validAfterAutoFix, true);
  assert.ok(a.plots[0].fixesApplied.includes('STRIPPED_Z_COORDINATES'));
  assert.ok(a.fixedGeoJson.features[0].geometry.coordinates[0].every((c) => c.length === 2));
});

test('EUDR: unclosed ring flagged and closed by auto-fix', () => {
  const a = V.analyzeFree(UNCLOSED);
  assert.ok(codes(a.plots[0].errors).includes('UNCLOSED_RING'));
  assert.equal(a.plots[0].validAfterAutoFix, true);
  const ring = a.fixedGeoJson.features[0].geometry.coordinates[0];
  assert.deepEqual(ring[0], ring[ring.length - 1]);
});

test('EUDR: clockwise exterior ring warned and reversed to RFC 7946 CCW', () => {
  const a = V.analyzeFree(REVERSED);
  assert.ok(a.plots[0].warnings.includes('NON_RFC7946_WINDING_ORDER'));
  assert.ok(a.plots[0].fixesApplied.includes('FIXED_RFC7946_WINDING_ORDER'));
  const again = V.analyzeFree(a.fixedGeoJson);
  assert.equal(again.plots[0].warnings.includes('NON_RFC7946_WINDING_ORDER'), false);
});

test('EUDR: bowtie self-intersection is an error that auto-fix cannot repair', () => {
  const a = V.analyzeFree(BOWTIE);
  assert.ok(codes(a.plots[0].errors).includes('SELF_INTERSECTING_POLYGON'));
  assert.equal(a.plots[0].validAfterAutoFix, false);
  assert.ok(codes(a.plots[0].remainingErrors).includes('SELF_INTERSECTING_POLYGON'));
});

test('EUDR: Point declared > 4 ha violates Art. 2(28); cattle Point exempt', () => {
  const a = V.analyzeFree(BIG_POINT);
  assert.ok(codes(a.plots[0].errors).includes('POINT_EXCEEDS_4HA_RULE'));
  assert.equal(a.plots[0].fourHectareRuleStatus, 'VIOLATION_REQUIRES_POLYGON');
  assert.equal(a.plots[0].validAfterAutoFix, false);
  const c = V.analyzeFree(CATTLE_POINT);
  assert.equal(c.plots[0].validAsSubmitted, true);
  assert.equal(c.plots[0].fourHectareRuleStatus, 'EXEMPT_CATTLE_ESTABLISHMENT');
});

test('EUDR: swapped lat/lon detected and swapped back; LineString rejected', () => {
  const a = V.analyzeFree(SWAPPED_POINT);
  assert.ok(codes(a.plots[0].errors).includes('LIKELY_SWAPPED_LAT_LON'));
  assert.equal(a.plots[0].validAfterAutoFix, true);
  assert.deepEqual(a.fixedGeoJson.features[0].geometry.coordinates, [-175.563591, 6.251841]);
  assert.ok(codes(V.analyzeFree(LINESTRING).plots[0].errors).includes('UNSUPPORTED_GEOMETRY_TYPE'));
});

test('EUDR: free tier caps validation at 3 features', () => {
  const fc = { type: 'FeatureCollection', features: [VALID_POLY, Z_POLY, UNCLOSED, REVERSED, BOWTIE] };
  const a = V.analyzeFree(fc);
  assert.equal(a.totalFeatures, 5);
  assert.equal(a.checkedFeatures, 3);
  assert.equal(a.truncated, true);
  assert.equal(a.fixedGeoJson.features.length, 3);
});

test('EUDR: exact parity with Actor engine (autoFix true & false)', { skip: !eudrActor && 'Actor source not found' }, () => {
  for (const autoFix of [true, false]) {
    for (const commodity of ['', 'cattle', 'cocoa']) {
      const fc = { type: 'FeatureCollection', features: ALL_EUDR };
      const mine = V.validateEudrGeoJson(structuredClone(fc), { autoFix, commodity });
      const theirs = eudrActor.validateEudrGeoJson(structuredClone(fc), { autoFix, commodity });
      assert.deepEqual(mine, theirs, `mismatch autoFix=${autoFix} commodity=${commodity}`);
    }
  }
});

// ---------- CBAM fixtures ----------
test('CBAM: steel 100 t TR 2026 @80 = 473.00 EUR (Actor reference case)', () => {
  const r = C.calculateSingle({ cnCode: '7208 10 00', originCountry: 'TR', quantityTonnes: 100, year: 2026, euEtsPriceEur: 80 },
    { applyAnnualDeMinimis: false });
  assert.equal(r.defaultMarkupPercent, 10);
  assert.equal(r.cbamFactorPercent, 2.5);
  assert.equal(r.estimatedCbamCostEur, 473);
  assert.equal(r.grossCertificates, 5.913);
});

test('CBAM: default EUA price is the Actor default (75 EUR)', () => {
  assert.equal(C.DEFAULT_EU_ETS_PRICE_EUR, 75);
  const r = C.calculateSingle({ cnCode: '7601 10 00', originCountry: 'CN', quantityTonnes: 1000, year: 2026 });
  assert.equal(r.euEtsPriceEur, 75);
  // 1000 * (2.25*1.10=2.475) * 0.025 * 75 = 4640.63 (aluminium: direct only)
  assert.equal(r.estimatedCbamCostEur, 4640.63);
});

test('CBAM: electricity 100% factor, Art. 9 credit, EU/Annex III exemptions, scrap out of scope', () => {
  assert.equal(C.calculateSingle({ cnCode: '2716 00 00', originCountry: 'MA', quantityMWh: 1000, year: 2026, euEtsPriceEur: 75 }).estimatedCbamCostEur, 33750);
  const credit = C.calculateSingle({ cnCode: '7208 10 00', originCountry: 'GB', quantityTonnes: 1000, actualDirectEmissions: 1, year: 2026, euEtsPriceEur: 75, carbonPricePaidEurPerTonne: 20 });
  assert.equal(credit.estimatedCbamCostEur, 0);
  assert.equal(credit.fullPhaseIn2034CostEur, 55000);
  assert.equal(C.calculateSingle({ cnCode: '7601', originCountry: 'NO', quantityTonnes: 500 }).status, 'exempt_origin');
  assert.equal(C.calculateSingle({ cnCode: '7601', originCountry: 'DE', quantityTonnes: 500 }).status, 'exempt_origin');
  assert.equal(C.calculateSingle({ cnCode: '7204 10 00', originCountry: 'TR', quantityTonnes: 100 }).status, 'out_of_scope');
});

test('CBAM: 50 t de minimis (shipment-only vs. annual cumulative override)', () => {
  assert.equal(C.calculateSingle({ cnCode: '7208 10 00', originCountry: 'CN', quantityTonnes: 50 }).status, 'exempt_de_minimis');
  assert.equal(C.calculateSingle({ cnCode: '7208 10 00', originCountry: 'CN', quantityTonnes: 50 }, { annualCumulativeTonnes: 300 }).status, 'payable');
  assert.equal(C.calculateSingle({ cnCode: '2804 10 00', originCountry: 'CN', quantityTonnes: 5 }).status, 'payable'); // hydrogen not eligible
});

test('CBAM: exact parity with Actor engine across CN rules, years, origins', { skip: !cbamActor && 'Actor source not found' }, () => {
  const cns = [...C.CBAM_CN_RULES.map((r) => r.prefix), '7204 10 00', '3105 60 00', '8517', '12'];
  const years = [2025, 2026, 2027, 2028, 2030, 2034, 2040];
  const origins = ['TR', 'CN', 'DE', 'NO', 'XX1', ''];
  let n = 0;
  for (const cnCode of cns) for (const year of years) for (const originCountry of origins) {
    const items = [
      { cnCode, originCountry, quantityTonnes: 120, quantityMWh: 120, year, euEtsPriceEur: 72.5 },
      { cnCode, originCountry, quantityTonnes: 40, year, actualDirectEmissions: 1.2, actualIndirectEmissions: 0.3, carbonPricePaidEurPerTonne: 8 },
    ];
    for (const item of items) {
      for (const opts of [{}, { applyAnnualDeMinimis: false }, { annualCumulativeTonnes: 30 }]) {
        const mine = C.evaluateCbamBatch([structuredClone(item)], opts).results[0];
        const theirs = cbamActor.evaluateCbamBatch([structuredClone(item)], opts).results[0];
        assert.deepEqual(mine, theirs, `mismatch ${JSON.stringify(item)} ${JSON.stringify(opts)}`);
        n++;
      }
    }
  }
  assert.ok(n > 5000);
});
