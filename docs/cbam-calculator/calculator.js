/*!
 * EuroComply Data — Free CBAM 2026 Cost Calculator (browser + Node)
 * Faithful client-side port of the calculation engine used by the Apify Actor
 * https://apify.com/eurocomply_data/eu-cbam-compliance-calculator (engine v1.2.0).
 * Informational screening only — not customs, tax or legal advice.
 * MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CbamCalculator = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ---- Reference data (generated verbatim from the Actor's src/cbamData.js) ----
  var CBAM_PHASE_IN_SCHEDULE = {
    "2026": {
      "cbamFactorPercent": 2.5,
      "freeAllocationPercent": 97.5
    },
    "2027": {
      "cbamFactorPercent": 5,
      "freeAllocationPercent": 95
    },
    "2028": {
      "cbamFactorPercent": 10,
      "freeAllocationPercent": 90
    },
    "2029": {
      "cbamFactorPercent": 22.5,
      "freeAllocationPercent": 77.5
    },
    "2030": {
      "cbamFactorPercent": 48.5,
      "freeAllocationPercent": 51.5
    },
    "2031": {
      "cbamFactorPercent": 61,
      "freeAllocationPercent": 39
    },
    "2032": {
      "cbamFactorPercent": 73.5,
      "freeAllocationPercent": 26.5
    },
    "2033": {
      "cbamFactorPercent": 86,
      "freeAllocationPercent": 14
    },
    "2034": {
      "cbamFactorPercent": 100,
      "freeAllocationPercent": 0
    }
  };
  var EU_MEMBER_STATES = new Set(["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
  var ANNEX_III_EXEMPT_COUNTRIES = new Set(["IS","LI","NO","CH"]);
  var DE_MINIMIS_ANNUAL_TONNES = 50;
  var CBAM_CN_RULES = [
    {"prefix":"25070080","sector":"Cement","productGroup":"Other kaolinic clays (calcined)","unit":"tonne","defaultDirect":0.34,"defaultIndirect":0.05,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"25231000","sector":"Cement","productGroup":"Cement clinkers","unit":"tonne","defaultDirect":0.87,"defaultIndirect":0.05,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"25232100","sector":"Cement","productGroup":"White Portland cement","unit":"tonne","defaultDirect":0.96,"defaultIndirect":0.07,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"25232900","sector":"Cement","productGroup":"Other Portland cement","unit":"tonne","defaultDirect":0.72,"defaultIndirect":0.06,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"25233000","sector":"Cement","productGroup":"Aluminous cement","unit":"tonne","defaultDirect":0.56,"defaultIndirect":0.08,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"25239000","sector":"Cement","productGroup":"Other hydraulic cements","unit":"tonne","defaultDirect":0.53,"defaultIndirect":0.05,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"27160000","sector":"Electricity","productGroup":"Electrical energy","unit":"MWh","defaultDirect":0.45,"defaultIndirect":0,"indirectCountedForCertificates":false,"deMinimisEligible":false},
    {"prefix":"28080000","sector":"Fertilisers","productGroup":"Nitric acid; sulphonitric acids","unit":"tonne","defaultDirect":2.38,"defaultIndirect":0.03,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"2814","sector":"Fertilisers","productGroup":"Ammonia, anhydrous or in aqueous solution","unit":"tonne","defaultDirect":2.6,"defaultIndirect":0.08,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"28342100","sector":"Fertilisers","productGroup":"Nitrates of potassium","unit":"tonne","defaultDirect":1.48,"defaultIndirect":0.06,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"310210","sector":"Fertilisers","productGroup":"Urea","unit":"tonne","defaultDirect":1.95,"defaultIndirect":0.08,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"3102","sector":"Fertilisers","productGroup":"Mineral or chemical fertilisers, nitrogenous","unit":"tonne","defaultDirect":2.35,"defaultIndirect":0.08,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"3105","sector":"Fertilisers","productGroup":"Mineral or chemical fertilisers containing nitrogen (NPK/mixed)","unit":"tonne","defaultDirect":1.55,"defaultIndirect":0.07,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"28041000","sector":"Hydrogen","productGroup":"Hydrogen","unit":"tonne","defaultDirect":10.4,"defaultIndirect":0,"indirectCountedForCertificates":false,"deMinimisEligible":false},
    {"prefix":"26011200","sector":"Iron and Steel","productGroup":"Agglomerated iron ores and concentrates (sintered ore)","unit":"tonne","defaultDirect":0.32,"defaultIndirect":0.04,"indirectCountedForCertificates":true,"deMinimisEligible":true},
    {"prefix":"7201","sector":"Iron and Steel","productGroup":"Pig iron and spiegeleisen","unit":"tonne","defaultDirect":1.98,"defaultIndirect":0.1,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"72021","sector":"Iron and Steel","productGroup":"Ferro-manganese","unit":"tonne","defaultDirect":1.56,"defaultIndirect":0.72,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"72024","sector":"Iron and Steel","productGroup":"Ferro-chromium","unit":"tonne","defaultDirect":1.78,"defaultIndirect":1.15,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"72026","sector":"Iron and Steel","productGroup":"Ferro-nickel","unit":"tonne","defaultDirect":4.1,"defaultIndirect":1.45,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7203","sector":"Iron and Steel","productGroup":"Direct reduced iron (DRI) / ferrous products","unit":"tonne","defaultDirect":1.15,"defaultIndirect":0.08,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7205","sector":"Iron and Steel","productGroup":"Granules and powders of pig iron or steel","unit":"tonne","defaultDirect":2.02,"defaultIndirect":0.14,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7206","sector":"Iron and Steel","productGroup":"Iron and non-alloy steel in ingots or primary forms","unit":"tonne","defaultDirect":1.9,"defaultIndirect":0.18,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7207","sector":"Iron and Steel","productGroup":"Semi-finished products of iron or non-alloy steel","unit":"tonne","defaultDirect":1.95,"defaultIndirect":0.18,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7208","sector":"Iron and Steel","productGroup":"Flat-rolled products of iron or non-alloy steel, hot-rolled","unit":"tonne","defaultDirect":2.15,"defaultIndirect":0.22,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7209","sector":"Iron and Steel","productGroup":"Flat-rolled products of iron or non-alloy steel, cold-rolled","unit":"tonne","defaultDirect":2.28,"defaultIndirect":0.26,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7210","sector":"Iron and Steel","productGroup":"Flat-rolled products of iron or non-alloy steel, plated or coated","unit":"tonne","defaultDirect":2.38,"defaultIndirect":0.28,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7211","sector":"Iron and Steel","productGroup":"Flat-rolled products of iron/non-alloy steel, width < 600mm","unit":"tonne","defaultDirect":2.25,"defaultIndirect":0.24,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7212","sector":"Iron and Steel","productGroup":"Flat-rolled products of iron/non-alloy steel, width < 600mm, clad/coated","unit":"tonne","defaultDirect":2.36,"defaultIndirect":0.27,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7213","sector":"Iron and Steel","productGroup":"Bars and rods, hot-rolled, in irregularly wound coils","unit":"tonne","defaultDirect":1.98,"defaultIndirect":0.24,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7214","sector":"Iron and Steel","productGroup":"Other bars and rods of iron or non-alloy steel (rebar)","unit":"tonne","defaultDirect":1.85,"defaultIndirect":0.28,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7215","sector":"Iron and Steel","productGroup":"Other bars and rods of iron or non-alloy steel, cold-formed","unit":"tonne","defaultDirect":2.04,"defaultIndirect":0.26,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7216","sector":"Iron and Steel","productGroup":"Angles, shapes and sections of iron or non-alloy steel","unit":"tonne","defaultDirect":1.92,"defaultIndirect":0.25,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7217","sector":"Iron and Steel","productGroup":"Wire of iron or non-alloy steel","unit":"tonne","defaultDirect":2.2,"defaultIndirect":0.28,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7218","sector":"Iron and Steel","productGroup":"Stainless steel in ingots or semi-finished products","unit":"tonne","defaultDirect":2.95,"defaultIndirect":0.55,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7219","sector":"Iron and Steel","productGroup":"Flat-rolled products of stainless steel, width >= 600mm","unit":"tonne","defaultDirect":3.35,"defaultIndirect":0.62,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7220","sector":"Iron and Steel","productGroup":"Flat-rolled products of stainless steel, width < 600mm","unit":"tonne","defaultDirect":3.35,"defaultIndirect":0.62,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7221","sector":"Iron and Steel","productGroup":"Bars and rods of stainless steel, hot-rolled coils","unit":"tonne","defaultDirect":3.15,"defaultIndirect":0.58,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7222","sector":"Iron and Steel","productGroup":"Other bars, rods, angles, shapes and sections of stainless steel","unit":"tonne","defaultDirect":3.15,"defaultIndirect":0.58,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7223","sector":"Iron and Steel","productGroup":"Wire of stainless steel","unit":"tonne","defaultDirect":3.45,"defaultIndirect":0.65,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7224","sector":"Iron and Steel","productGroup":"Other alloy steel in ingots or semi-finished products","unit":"tonne","defaultDirect":2.1,"defaultIndirect":0.3,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7225","sector":"Iron and Steel","productGroup":"Flat-rolled products of other alloy steel, width >= 600mm","unit":"tonne","defaultDirect":2.35,"defaultIndirect":0.32,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7226","sector":"Iron and Steel","productGroup":"Flat-rolled products of other alloy steel, width < 600mm","unit":"tonne","defaultDirect":2.35,"defaultIndirect":0.32,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7227","sector":"Iron and Steel","productGroup":"Bars and rods, hot-rolled coils, of other alloy steel","unit":"tonne","defaultDirect":2.15,"defaultIndirect":0.3,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7228","sector":"Iron and Steel","productGroup":"Other bars, rods, shapes and sections of other alloy steel","unit":"tonne","defaultDirect":2.15,"defaultIndirect":0.3,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7229","sector":"Iron and Steel","productGroup":"Wire of other alloy steel","unit":"tonne","defaultDirect":2.3,"defaultIndirect":0.32,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7301","sector":"Iron and Steel","productGroup":"Sheet piling and welded angles/shapes of iron or steel","unit":"tonne","defaultDirect":2.25,"defaultIndirect":0.25,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7302","sector":"Iron and Steel","productGroup":"Railway or tramway track construction material of iron or steel","unit":"tonne","defaultDirect":2.2,"defaultIndirect":0.24,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7303","sector":"Iron and Steel","productGroup":"Tubes, pipes and hollow profiles of cast iron","unit":"tonne","defaultDirect":2.05,"defaultIndirect":0.2,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7304","sector":"Iron and Steel","productGroup":"Tubes, pipes and hollow profiles, seamless, of iron or steel","unit":"tonne","defaultDirect":2.4,"defaultIndirect":0.32,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7305","sector":"Iron and Steel","productGroup":"Other tubes and pipes, circular cross-section > 406.4mm","unit":"tonne","defaultDirect":2.35,"defaultIndirect":0.28,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7306","sector":"Iron and Steel","productGroup":"Other tubes, pipes and hollow profiles of iron or steel","unit":"tonne","defaultDirect":2.32,"defaultIndirect":0.28,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7307","sector":"Iron and Steel","productGroup":"Tube or pipe fittings of iron or steel","unit":"tonne","defaultDirect":2.55,"defaultIndirect":0.35,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7308","sector":"Iron and Steel","productGroup":"Structures and parts of structures of iron or steel","unit":"tonne","defaultDirect":2.3,"defaultIndirect":0.26,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7309","sector":"Iron and Steel","productGroup":"Reservoirs, tanks, vats > 300L of iron or steel","unit":"tonne","defaultDirect":2.38,"defaultIndirect":0.28,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7310","sector":"Iron and Steel","productGroup":"Tanks, casks, drums, cans <= 300L of iron or steel","unit":"tonne","defaultDirect":2.42,"defaultIndirect":0.29,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7311","sector":"Iron and Steel","productGroup":"Containers for compressed or liquefied gas of iron or steel","unit":"tonne","defaultDirect":2.45,"defaultIndirect":0.3,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7318","sector":"Iron and Steel","productGroup":"Screws, bolts, nuts, coach screws, rivets, washers of iron or steel","unit":"tonne","defaultDirect":2.5,"defaultIndirect":0.34,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7326","sector":"Iron and Steel","productGroup":"Other articles of iron or steel (forged/stamped)","unit":"tonne","defaultDirect":2.48,"defaultIndirect":0.32,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7601","sector":"Aluminium","productGroup":"Unwrought aluminium","unit":"tonne","defaultDirect":2.25,"defaultIndirect":7.4,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7603","sector":"Aluminium","productGroup":"Aluminium powders and flakes","unit":"tonne","defaultDirect":2.45,"defaultIndirect":7.6,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7604","sector":"Aluminium","productGroup":"Aluminium bars, rods and profiles","unit":"tonne","defaultDirect":2.65,"defaultIndirect":7.8,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7605","sector":"Aluminium","productGroup":"Aluminium wire","unit":"tonne","defaultDirect":2.55,"defaultIndirect":7.7,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7606","sector":"Aluminium","productGroup":"Aluminium plates, sheets and strip, thickness > 0.2mm","unit":"tonne","defaultDirect":2.75,"defaultIndirect":7.9,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7607","sector":"Aluminium","productGroup":"Aluminium foil, thickness <= 0.2mm","unit":"tonne","defaultDirect":2.95,"defaultIndirect":8.1,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7608","sector":"Aluminium","productGroup":"Aluminium tubes and pipes","unit":"tonne","defaultDirect":2.7,"defaultIndirect":7.85,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7609","sector":"Aluminium","productGroup":"Aluminium tube or pipe fittings","unit":"tonne","defaultDirect":2.85,"defaultIndirect":7.95,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7610","sector":"Aluminium","productGroup":"Aluminium structures and parts of structures","unit":"tonne","defaultDirect":2.9,"defaultIndirect":8,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7611","sector":"Aluminium","productGroup":"Aluminium reservoirs, tanks, vats > 300L","unit":"tonne","defaultDirect":2.88,"defaultIndirect":7.95,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7612","sector":"Aluminium","productGroup":"Aluminium casks, drums, cans, boxes <= 300L","unit":"tonne","defaultDirect":2.92,"defaultIndirect":8.05,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7613","sector":"Aluminium","productGroup":"Aluminium containers for compressed or liquefied gas","unit":"tonne","defaultDirect":2.95,"defaultIndirect":8.05,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7614","sector":"Aluminium","productGroup":"Stranded wire, cables, plaited bands of aluminium","unit":"tonne","defaultDirect":2.75,"defaultIndirect":7.85,"indirectCountedForCertificates":false,"deMinimisEligible":true},
    {"prefix":"7616","sector":"Aluminium","productGroup":"Other articles of aluminium","unit":"tonne","defaultDirect":2.95,"defaultIndirect":8.05,"indirectCountedForCertificates":false,"deMinimisEligible":true}
  ];
  var CBAM_EXCLUSIONS = [
    {"prefix":"31056000","reason":"Mineral or chemical fertilisers containing phosphorus and potassium (3105 60 00 — no nitrogen) are explicitly excluded from EU CBAM Annex I."},
    {"prefix":"72022","reason":"Ferro-silicon (7202 2) is excluded from EU CBAM Annex I."},
    {"prefix":"72023","reason":"Ferro-silico-manganese (7202 3) is excluded from EU CBAM Annex I."},
    {"prefix":"72025","reason":"Ferro-silico-chromium (7202 5) is excluded from EU CBAM Annex I."},
    {"prefix":"72027","reason":"Ferro-molybdenum (7202 7) is excluded from EU CBAM Annex I."},
    {"prefix":"72028","reason":"Ferro-tungsten (7202 8) is excluded from EU CBAM Annex I."},
    {"prefix":"72029","reason":"Other ferro-alloys (7202 9) are excluded from EU CBAM Annex I."},
    {"prefix":"7204","reason":"Ferrous waste and scrap (7204) is excluded from EU CBAM Annex I."},
    {"prefix":"7602","reason":"Aluminium waste and scrap (7602) is excluded from EU CBAM Annex I."}
  ];

  var DEFAULT_EU_ETS_PRICE_EUR = 75; // Actor input default `defaultEuEtsPriceEur`
  var DEFAULT_YEAR = 2026;

  var ENGINE_VERSION = '1.2.0';
  var RULES_VERSION = 'CBAM-(EU)2023/956+2025/2083+2025/2620+2025/2621';
  var DISCLAIMER = 'Informational EU CBAM screening only — not customs or tax advice. Verify official country-specific default values, CN codes, and accredited installation emissions before filing CBAM declarations.';

  // Statutory default-value mark-ups (Implementing Regulation (EU) 2025/2621)
  function getDefaultValueMarkupPercent(sector, year) {
    if (year < 2026) return 0;
    if (sector === 'Electricity') return 0;
    if (sector === 'Fertilisers') return 1;
    if (year === 2026) return 10;
    if (year === 2027) return 20;
    return 30;
  }

  function normalizeCnCode(raw) {
    return String(raw == null ? '' : raw).replace(/[^0-9]/g, '');
  }

  function formatCnCode(digits) {
    if (digits.length === 8) return digits.slice(0, 4) + ' ' + digits.slice(4, 6) + ' ' + digits.slice(6, 8);
    if (digits.length === 6) return digits.slice(0, 4) + ' ' + digits.slice(4, 6);
    return digits;
  }

  function getPhaseInForYear(year) {
    var y = Number(year) || 2026;
    if (y < 2026) return { year: y, cbamFactorPercent: 0, freeAllocationPercent: 100, period: 'transitional' };
    if (y >= 2034) return { year: y, cbamFactorPercent: 100.0, freeAllocationPercent: 0.0, period: 'definitive' };
    var e = CBAM_PHASE_IN_SCHEDULE[y];
    return { year: y, cbamFactorPercent: e.cbamFactorPercent, freeAllocationPercent: e.freeAllocationPercent, period: 'definitive' };
  }

  function lookupCnCode(rawCnCode) {
    var input = String(rawCnCode == null ? '' : rawCnCode);
    var digits = normalizeCnCode(rawCnCode);
    if (digits.length < 4) {
      return { cnCodeInput: input, cnCodeNormalized: digits, validFormat: false, inScope: false,
        error: 'CN/HS code must contain at least 4 digits (e.g., 7208 10 00).' };
    }
    for (var i = 0; i < CBAM_EXCLUSIONS.length; i++) {
      var ex = CBAM_EXCLUSIONS[i];
      if (digits.indexOf(ex.prefix) === 0) {
        return { cnCodeInput: input, cnCodeNormalized: formatCnCode(digits), validFormat: true, inScope: false,
          excludedExplicitly: true, exclusionReason: ex.reason };
      }
    }
    var best = null;
    for (var j = 0; j < CBAM_CN_RULES.length; j++) {
      var rule = CBAM_CN_RULES[j];
      if (digits.indexOf(rule.prefix) === 0 && (!best || rule.prefix.length > best.prefix.length)) best = rule;
    }
    if (!best) {
      return { cnCodeInput: input, cnCodeNormalized: formatCnCode(digits), validFormat: true, inScope: false,
        excludedExplicitly: false, exclusionReason: 'CN code is not listed in Annex I of EU CBAM Regulation (EU) 2023/956.' };
    }
    return {
      cnCodeInput: input,
      cnCodeNormalized: formatCnCode(digits),
      validFormat: true,
      inScope: true,
      matchedPrefix: best.prefix,
      sector: best.sector,
      productGroup: best.productGroup,
      unit: best.unit,
      defaultDirectTco2ePerUnit: best.defaultDirect,
      defaultIndirectTco2ePerUnit: best.defaultIndirect,
      indirectCountedForCertificates: best.indirectCountedForCertificates,
      deMinimisEligible: best.deMinimisEligible,
    };
  }

  function round(val, decimals) {
    if (decimals === undefined) decimals = 4;
    var f = Math.pow(10, decimals);
    var eps = val >= 0 ? Number.EPSILON : -Number.EPSILON;
    return Math.round((val + eps) * f) / f;
  }

  function pick() {
    // `a ?? b ?? fallback` — the last argument is always the fallback
    for (var i = 0; i < arguments.length - 1; i++) if (arguments[i] !== undefined && arguments[i] !== null) return arguments[i];
    return arguments[arguments.length - 1];
  }

  function zeroed(base, extra) {
    return Object.assign({}, base, {
      dataSource: 'none', defaultMarkupPercent: 0, directEmissionsTco2e: 0, indirectEmissionsTco2e: 0,
      totalEmbeddedEmissionsTco2e: 0, certificateScopeEmissionsTco2e: 0, payableEmissionsTco2e: 0,
      carbonPriceCreditEur: 0, estimatedCbamCostEur: 0, fullPhaseIn2034CostEur: 0,
    }, extra);
  }

  function evaluateCbamItem(item, options) {
    options = options || {};
    var warnings = [];
    if (!item || typeof item !== 'object') {
      return { status: 'invalid_input', validFormat: false, inScope: false, exempt: false,
        warnings: ['Shipment item must be a JSON object.'], estimatedCbamCostEur: 0, fullPhaseIn2034CostEur: 0,
        engineVersion: ENGINE_VERSION, rulesVersion: RULES_VERSION, disclaimer: DISCLAIMER };
    }
    var defaultYear = pick(options.defaultYear, DEFAULT_YEAR);
    var defaultEuEtsPriceEur = pick(options.defaultEuEtsPriceEur, DEFAULT_EU_ETS_PRICE_EUR);
    var batchDeMinimisExempt = Boolean(options.batchDeMinimisExempt);

    var cnInfo = lookupCnCode(item.cnCode);
    var originCountry = String(pick(item.originCountry, '')).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(originCountry)) {
      warnings.push('originCountry "' + originCountry + '" is missing or not a valid ISO 2-letter code; origin exemptions could not be verified.');
    }
    var isElectricity = cnInfo.sector === 'Electricity';
    var rawQtyInput = isElectricity
      ? pick(item.quantityMWh, item.quantityTonnes, item.quantity, 0)
      : pick(item.quantityTonnes, item.quantity, 0);
    var rawQty = Number(rawQtyInput);
    var quantity = Number.isFinite(rawQty) && rawQty >= 0 ? rawQty : 0;
    if (!Number.isFinite(rawQty) || rawQty < 0) warnings.push('Invalid quantity (' + rawQtyInput + '); clamped to 0.');
    var rawYear = Number(pick(item.year, defaultYear));
    var year = Number.isInteger(rawYear) && rawYear >= 2023 && rawYear <= 2050 ? rawYear : defaultYear;
    if (item.year !== undefined && (!Number.isInteger(rawYear) || rawYear < 2023 || rawYear > 2050)) {
      warnings.push('Invalid reporting year (' + item.year + '); defaulted to ' + defaultYear + '.');
    }
    if (year < 2026) warnings.push('Year ' + year + ' is in the CBAM transitional period (reporting only; 0% financial certificate obligation).');
    var priceRaw = Number(pick(item.euEtsPriceEur, defaultEuEtsPriceEur));
    var euEtsPriceEur = Math.max(0, Number.isFinite(priceRaw) ? priceRaw : defaultEuEtsPriceEur);
    var paidRaw = Number(pick(item.carbonPricePaidEurPerTonne, 0));
    var carbonPricePaidEurPerTonne = Math.max(0, Number.isFinite(paidRaw) ? paidRaw : 0);

    var rawPhaseIn = getPhaseInForYear(year);
    var phaseIn = isElectricity && year >= 2026
      ? { year: year, cbamFactorPercent: 100.0, freeAllocationPercent: 0.0, period: 'definitive' }
      : rawPhaseIn;

    var confidence = /^[A-Z]{2}$/.test(originCountry) && Number.isFinite(rawQty) && rawQty >= 0 ? 'high' : 'partial';

    var base = Object.assign({ reference: pick(item.reference, null) }, cnInfo, {
      originCountry: originCountry || null,
      quantityTonnes: isElectricity ? null : quantity,
      quantityMWh: isElectricity ? quantity : null,
      quantityUnit: cnInfo.unit || 'tonne',
      reportingYear: year,
      cbamPeriod: phaseIn.period,
      cbamFactorPercent: phaseIn.cbamFactorPercent,
      freeAllocationPercent: phaseIn.freeAllocationPercent,
      euEtsPriceEur: euEtsPriceEur,
      carbonPricePaidEurPerTonne: carbonPricePaidEurPerTonne,
      confidence: confidence,
      warnings: warnings,
      engineVersion: ENGINE_VERSION,
      rulesVersion: RULES_VERSION,
      disclaimer: DISCLAIMER,
    });

    if (!cnInfo.validFormat || !cnInfo.inScope) {
      return zeroed(base, { status: cnInfo.validFormat ? 'out_of_scope' : 'invalid_input', exempt: false,
        outOfScopeReason: cnInfo.error || cnInfo.exclusionReason, exemptionReason: null });
    }
    if (EU_MEMBER_STATES.has(originCountry)) {
      return zeroed(base, { status: 'exempt_origin', exempt: true,
        exemptionReason: 'Origin country ' + originCountry + ' is an EU Member State (already covered by EU ETS).' });
    }
    if (ANNEX_III_EXEMPT_COUNTRIES.has(originCountry)) {
      return zeroed(base, { status: 'exempt_origin', exempt: true,
        exemptionReason: 'Origin country ' + originCountry + ' is exempt under Annex III (EEA / linked to EU ETS).' });
    }

    var hasVal = function (v) { return v !== undefined && v !== null && v !== ''; };
    var rawActualDirect = hasVal(item.actualDirectEmissions) ? Number(item.actualDirectEmissions) : null;
    var rawActualIndirect = hasVal(item.actualIndirectEmissions) ? Number(item.actualIndirectEmissions) : null;
    var hasActualDirect = rawActualDirect !== null && Number.isFinite(rawActualDirect) && rawActualDirect >= 0;
    var hasActualIndirect = rawActualIndirect !== null && Number.isFinite(rawActualIndirect) && rawActualIndirect >= 0;
    if (rawActualDirect !== null && !hasActualDirect) warnings.push('Invalid actualDirectEmissions (' + item.actualDirectEmissions + '); fell back to EU default benchmark.');
    if (rawActualIndirect !== null && !hasActualIndirect) warnings.push('Invalid actualIndirectEmissions (' + item.actualIndirectEmissions + '); fell back to EU default benchmark.');

    var defaultMarkupPercent = getDefaultValueMarkupPercent(cnInfo.sector, year);
    var markupMultiplier = 1 + defaultMarkupPercent / 100;
    var directFactor = hasActualDirect ? rawActualDirect : round(cnInfo.defaultDirectTco2ePerUnit * markupMultiplier, 4);
    var indirectFactor = hasActualIndirect ? rawActualIndirect : round(cnInfo.defaultIndirectTco2ePerUnit * markupMultiplier, 4);
    var dataSource = hasActualDirect && (!cnInfo.indirectCountedForCertificates || hasActualIndirect)
      ? 'actual_verified'
      : (hasActualDirect || hasActualIndirect ? 'actual_or_mixed' : 'eu_default_fallback');

    var directEmissions = quantity * directFactor;
    var indirectEmissions = quantity * indirectFactor;
    var certificateScopeEmissions = cnInfo.indirectCountedForCertificates ? directEmissions + indirectEmissions : directEmissions;
    var totalEmbedded = certificateScopeEmissions;

    var isDeMinimisExempt = cnInfo.deMinimisEligible && batchDeMinimisExempt;
    var effectivePayableEmissions = isDeMinimisExempt ? 0 : certificateScopeEmissions * (phaseIn.cbamFactorPercent / 100);

    // Art. 9: third-country carbon price paid is deducted from total liability (not scaled by phase-in)
    var grossCbamCostEur = effectivePayableEmissions * euEtsPriceEur;
    var carbonPriceCreditEur = isDeMinimisExempt ? 0 : carbonPricePaidEurPerTonne * certificateScopeEmissions;
    var estimatedCbamCostEur = Math.max(0, grossCbamCostEur - carbonPriceCreditEur);
    var fullPhaseIn2034CostEur = isDeMinimisExempt ? 0 : Math.max(0, certificateScopeEmissions * euEtsPriceEur - carbonPriceCreditEur);

    return Object.assign({}, base, {
      status: isDeMinimisExempt ? 'exempt_de_minimis' : 'payable',
      exempt: isDeMinimisExempt,
      exemptionReason: isDeMinimisExempt
        ? 'Annual cumulative CBAM goods <= ' + DE_MINIMIS_ANNUAL_TONNES + ' tonnes (de minimis threshold, Reg. 2025/2083 Art. 2a).'
        : null,
      dataSource: dataSource,
      defaultMarkupPercent: dataSource === 'actual_verified' ? 0 : defaultMarkupPercent,
      directFactorTco2ePerUnit: directFactor,
      indirectFactorTco2ePerUnit: indirectFactor,
      directEmissionsTco2e: round(directEmissions, 3),
      indirectEmissionsTco2e: round(indirectEmissions, 3),
      indirectCountedInScope: cnInfo.indirectCountedForCertificates,
      totalEmbeddedEmissionsTco2e: round(totalEmbedded, 3),
      certificateScopeEmissionsTco2e: round(certificateScopeEmissions, 3),
      payableEmissionsTco2e: round(effectivePayableEmissions, 3),
      carbonPriceCreditEur: round(carbonPriceCreditEur, 2),
      estimatedCbamCostEur: round(estimatedCbamCostEur, 2),
      fullPhaseIn2034CostEur: round(fullPhaseIn2034CostEur, 2),
      complianceNotes: [
        dataSource !== 'actual_verified'
          ? 'Using EU default emission benchmarks (+' + defaultMarkupPercent + '% statutory mark-up for ' + year + ' under Reg. 2025/2621); country-specific defaults or verified supplier actuals will refine final liability.'
          : 'Using supplier-reported actual emission values (requires accredited verifier documentation).',
        isElectricity ? 'Electricity receives 0% EU ETS free allocation (Reg. 2025/2620): 100% CBAM factor applies from 2026.' : null,
        !cnInfo.deMinimisEligible ? cnInfo.sector + ' is NOT eligible for the 50-tonne annual de minimis exemption.' : null,
      ].filter(Boolean),
    });
  }

  function evaluateCbamBatch(items, options) {
    items = items || [];
    options = options || {};
    var applyAnnualDeMinimis = pick(options.applyAnnualDeMinimis, true);
    var externalAnnualCumulative = options.annualCumulativeTonnes !== undefined && options.annualCumulativeTonnes !== null
      ? Number(options.annualCumulativeTonnes) : null;

    var batchEligibleTonnes = 0;
    items.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var cnInfo = lookupCnCode(item.cnCode);
      var origin = String(pick(item.originCountry, '')).trim().toUpperCase();
      var qty = Number(pick(item.quantityTonnes, item.quantity, 0));
      if (Number.isFinite(qty) && qty > 0 && cnInfo.inScope && cnInfo.deMinimisEligible &&
          !EU_MEMBER_STATES.has(origin) && !ANNEX_III_EXEMPT_COUNTRIES.has(origin)) {
        batchEligibleTonnes += qty;
      }
    });
    var cumulativeEligibleTonnes = Number.isFinite(externalAnnualCumulative) && externalAnnualCumulative >= 0
      ? externalAnnualCumulative : batchEligibleTonnes;
    var batchDeMinimisExempt = applyAnnualDeMinimis && cumulativeEligibleTonnes > 0 && cumulativeEligibleTonnes <= DE_MINIMIS_ANNUAL_TONNES;

    var results = items.map(function (item) {
      return evaluateCbamItem(item, Object.assign({}, options, { batchDeMinimisExempt: batchDeMinimisExempt }));
    });
    var sum = function (k) { return results.reduce(function (a, r) { return a + (r[k] || 0); }, 0); };
    return {
      summary: {
        totalItemsChecked: results.length,
        inScopeItems: results.filter(function (r) { return r.inScope; }).length,
        exemptItems: results.filter(function (r) { return r.inScope && r.exempt; }).length,
        cumulativeDeMinimisEligibleTonnes: round(cumulativeEligibleTonnes, 3),
        deMinimisThresholdTonnes: DE_MINIMIS_ANNUAL_TONNES,
        deMinimisExemptionApplied: batchDeMinimisExempt,
        totalEmbeddedEmissionsTco2e: round(sum('totalEmbeddedEmissionsTco2e'), 3),
        totalPayableEmissionsTco2e: round(sum('payableEmissionsTco2e'), 3),
        totalEstimatedCbamCostEur: round(sum('estimatedCbamCostEur'), 2),
        totalFullPhaseIn2034CostEur: round(sum('fullPhaseIn2034CostEur'), 2),
        engineVersion: ENGINE_VERSION,
        rulesVersion: RULES_VERSION,
        disclaimer: DISCLAIMER,
      },
      results: results,
    };
  }

  /**
   * Free single-calculation helper used by the web page.
   * annualCumulativeTonnes: importer's total annual de-minimis-eligible CBAM tonnage (optional;
   * defaults to this shipment only, exactly like a one-item Actor batch).
   */
  function calculateSingle(input, opts) {
    opts = opts || {};
    var out = evaluateCbamBatch([input], {
      applyAnnualDeMinimis: pick(opts.applyAnnualDeMinimis, true),
      annualCumulativeTonnes: opts.annualCumulativeTonnes,
      defaultEuEtsPriceEur: DEFAULT_EU_ETS_PRICE_EUR,
      defaultYear: DEFAULT_YEAR,
    });
    var r = out.results[0];
    var price = r.euEtsPriceEur || 0;
    // 1 CBAM certificate = 1 tCO2e. Net certificates = cost after Art. 9 deduction / certificate price.
    r.grossCertificates = r.payableEmissionsTco2e || 0;
    r.netCertificatesEquivalent = price > 0 ? round((r.estimatedCbamCostEur || 0) / price, 3) : 0;
    r.deMinimisExemptionApplied = out.summary.deMinimisExemptionApplied;
    r.cumulativeDeMinimisEligibleTonnes = out.summary.cumulativeDeMinimisEligibleTonnes;
    return r;
  }

  return {
    CBAM_PHASE_IN_SCHEDULE: CBAM_PHASE_IN_SCHEDULE,
    CBAM_CN_RULES: CBAM_CN_RULES,
    CBAM_EXCLUSIONS: CBAM_EXCLUSIONS,
    EU_MEMBER_STATES: EU_MEMBER_STATES,
    ANNEX_III_EXEMPT_COUNTRIES: ANNEX_III_EXEMPT_COUNTRIES,
    DE_MINIMIS_ANNUAL_TONNES: DE_MINIMIS_ANNUAL_TONNES,
    DEFAULT_EU_ETS_PRICE_EUR: DEFAULT_EU_ETS_PRICE_EUR,
    ENGINE_VERSION: ENGINE_VERSION,
    RULES_VERSION: RULES_VERSION,
    DISCLAIMER: DISCLAIMER,
    getDefaultValueMarkupPercent: getDefaultValueMarkupPercent,
    getPhaseInForYear: getPhaseInForYear,
    lookupCnCode: lookupCnCode,
    evaluateCbamItem: evaluateCbamItem,
    evaluateCbamBatch: evaluateCbamBatch,
    calculateSingle: calculateSingle,
  };
});
