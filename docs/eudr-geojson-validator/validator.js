/*!
 * EuroComply Data — Free EUDR GeoJSON Validator (browser + Node)
 * Faithful client-side port of the validation engine used by the Apify Actor
 * https://apify.com/eurocomply_data/eu-eudr-geojson-validator (engine v1.1.0).
 * Informational screening only — not legal advice.
 * MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EudrValidator = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var EUDR_RULES = {
    regulation: 'Regulation (EU) 2023/1115 (EUDR)',
    applicationDates: {
      largeAndMediumOperators: '2026-12-30',
      microAndSmallOperators: '2027-06-30 (except timber previously under EUTR: 2026-12-30)',
    },
    coordinateSystem: 'WGS84 (EPSG:4326)',
    minDecimalPlaces: 6,
    fourHectarePolygonThresholdHa: 4.0,
    cattleExemptFromFourHectarePolygonRule: true,
    allowedGeometryTypes: ['Point', 'Polygon', 'MultiPolygon'],
    maxRecommendedVerticesPerPolygon: 10000,
  };

  var ENGINE_VERSION = '1.1.0';
  var RULES_VERSION = 'EUDR-(EU)2023/1115+TRACES-NT-GeoJSON-v1';
  var DISCLAIMER = 'Informational EUDR GeoJSON & Annex I screening only — not legal advice. Confirm final TRACES NT Due Diligence Statement acceptance with competent authorities.';
  var FREE_FEATURE_LIMIT = 3;

  var EARTH_RADIUS_M = 6378137;
  var DEG_TO_RAD = Math.PI / 180;

  function round(val, decimals) {
    if (decimals === undefined) decimals = 6;
    var f = Math.pow(10, decimals);
    return Math.round((val + Number.EPSILON) * f) / f;
  }

  function countDecimals(num) {
    if (!Number.isFinite(num)) return 0;
    var s = String(num);
    if (s.indexOf('e-') !== -1 || s.indexOf('E-') !== -1) return 6;
    var idx = s.indexOf('.');
    return idx === -1 ? 0 : s.length - idx - 1;
  }

  // Signed planar area (RFC 7946 winding order check: >0 = CCW, <0 = CW)
  function signedRingArea(ring) {
    var sum = 0;
    for (var i = 0; i < ring.length - 1; i++) {
      var x1 = ring[i][0], y1 = ring[i][1];
      var x2 = ring[i + 1][0], y2 = ring[i + 1][1];
      sum += (x2 - x1) * (y2 + y1);
    }
    return -sum / 2;
  }

  // Chamberlain & Duquette spherical excess geodesic area in m² (antimeridian-safe)
  function ringGeodesicAreaM2(ring) {
    if (!Array.isArray(ring) || ring.length < 4) return 0;
    var total = 0;
    var len = ring.length;
    for (var i = 0; i < len - 1; i++) {
      var p1 = ring[i];
      var p2 = ring[(i + 1) % (len - 1)];
      var p3 = ring[(i + 2) % (len - 1)];
      var lon1 = p1[0] * DEG_TO_RAD;
      var lat2 = p2[1] * DEG_TO_RAD;
      var lon3 = p3[0] * DEG_TO_RAD;
      var dLon = lon3 - lon1;
      if (dLon > Math.PI) dLon -= 2 * Math.PI;
      else if (dLon < -Math.PI) dLon += 2 * Math.PI;
      total += dLon * Math.sin(lat2);
    }
    return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  }

  function polygonAreaHectares(rings, errors) {
    if (!Array.isArray(rings) || rings.length === 0) return 0;
    var exteriorM2 = ringGeodesicAreaM2(rings[0]);
    var holesM2 = 0;
    for (var i = 1; i < rings.length; i++) holesM2 += ringGeodesicAreaM2(rings[i]);
    if (holesM2 > exteriorM2 && Array.isArray(errors)) {
      errors.push({
        code: 'HOLE_EXCEEDS_EXTERIOR_RING',
        message: 'Interior hole ring(s) have greater area than the exterior polygon ring.',
      });
    }
    return Math.max(0, (exteriorM2 - holesM2) / 10000);
  }

  function ccw(ax, ay, bx, by, cx, cy) {
    return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
  }

  function segmentsIntersect(a, b, c, d) {
    if (
      (a[0] === c[0] && a[1] === c[1]) ||
      (a[0] === d[0] && a[1] === d[1]) ||
      (b[0] === c[0] && b[1] === c[1]) ||
      (b[0] === d[0] && b[1] === d[1])
    ) {
      return false;
    }
    return (
      ccw(a[0], a[1], c[0], c[1], d[0], d[1]) !== ccw(b[0], b[1], c[0], c[1], d[0], d[1]) &&
      ccw(a[0], a[1], b[0], b[1], c[0], c[1]) !== ccw(a[0], a[1], b[0], b[1], d[0], d[1])
    );
  }

  function hasSelfIntersection(ring) {
    if (!Array.isArray(ring) || ring.length < 5) return false;
    var edgeCount = ring.length - 1;
    if (edgeCount > 2500) return false;
    for (var i = 0; i < edgeCount; i++) {
      var a = ring[i];
      var b = ring[i + 1];
      for (var j = i + 2; j < edgeCount; j++) {
        if (i === 0 && j === edgeCount - 1) continue;
        if (segmentsIntersect(a, b, ring[j], ring[j + 1])) return true;
      }
    }
    return false;
  }

  function validateAndFixCoord(coord, autoFix, errors, warnings, fixes) {
    if (!Array.isArray(coord) || coord.length < 2) {
      errors.push({ code: 'INVALID_COORDINATE', message: 'Coordinate must be an array of [longitude, latitude].' });
      return coord;
    }
    var lon = Number(coord[0]);
    var lat = Number(coord[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      errors.push({ code: 'NON_NUMERIC_COORDINATE', message: 'Non-numeric coordinate found: ' + JSON.stringify(coord) });
      return coord;
    }
    if (coord.length > 2) {
      if (autoFix) fixes.add('STRIPPED_Z_COORDINATES');
      else errors.push({
        code: 'Z_COORDINATE_NOT_ALLOWED',
        message: '3D elevation (Z) coordinate found; EU TRACES NT only accepts 2D [lon, lat] coordinates.',
      });
    }
    if (Math.abs(lat) > 90 && Math.abs(lon) <= 90 && Math.abs(lat) <= 180) {
      if (autoFix) {
        var t = lon; lon = lat; lat = t;
        fixes.add('SWAPPED_LAT_LON');
      } else {
        errors.push({
          code: 'LIKELY_SWAPPED_LAT_LON',
          message: 'Latitude ' + lat + ' is out of [-90, 90] while longitude ' + lon + ' is within [-90, 90] — likely [lat, lon] instead of GeoJSON [lon, lat].',
        });
      }
    }
    if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      errors.push({ code: 'COORDINATE_OUT_OF_BOUNDS', message: 'WGS84 coordinate out of bounds: [' + lon + ', ' + lat + '].' });
    }
    if (countDecimals(lon) < 6 || countDecimals(lat) < 6) warnings.add('PRECISION_BELOW_6_DECIMALS');
    return autoFix ? [round(lon, 6), round(lat, 6)] : [lon, lat];
  }

  function validateAndFixRing(rawRing, isExterior, autoFix, errors, warnings, fixes) {
    if (!Array.isArray(rawRing) || rawRing.length < 3) {
      errors.push({ code: 'RING_TOO_SHORT', message: 'Polygon ring must have at least 4 coordinates (3 distinct vertices + closing vertex).' });
      return rawRing;
    }
    var ring = rawRing.map(function (c) { return validateAndFixCoord(c, autoFix, errors, warnings, fixes); });

    var deduped = [ring[0]];
    for (var i = 1; i < ring.length; i++) {
      var prev = deduped[deduped.length - 1];
      var curr = ring[i];
      if (curr[0] === prev[0] && curr[1] === prev[1]) {
        if (autoFix) fixes.add('REMOVED_DUPLICATE_CONSECUTIVE_VERTICES');
        else { warnings.add('DUPLICATE_CONSECUTIVE_VERTICES'); deduped.push(curr); }
      } else {
        deduped.push(curr);
      }
    }
    ring = deduped;

    var first = ring[0];
    var last = ring[ring.length - 1];
    var isClosed = first[0] === last[0] && first[1] === last[1];
    if (!isClosed) {
      if (autoFix) { ring.push([first[0], first[1]]); fixes.add('CLOSED_UNCLOSED_RING'); }
      else errors.push({ code: 'UNCLOSED_RING', message: 'Polygon linear ring is not closed (first and last coordinate must match for TRACES NT).' });
    }

    if (ring.length < 4) {
      errors.push({ code: 'DEGENERATE_RING', message: 'Ring has fewer than 4 vertices after cleanup.' });
      return ring;
    }

    var signedArea = signedRingArea(ring);
    var wrongWinding = isExterior ? signedArea < 0 : signedArea > 0;
    if (wrongWinding) {
      if (autoFix) { ring.reverse(); fixes.add('FIXED_RFC7946_WINDING_ORDER'); }
      else warnings.add('NON_RFC7946_WINDING_ORDER');
    }

    if (ring.length - 1 > 2500) {
      warnings.add('SELF_INTERSECTION_CHECK_SKIPPED_OVER_2500_VERTICES');
    } else if (hasSelfIntersection(ring)) {
      errors.push({
        code: 'SELF_INTERSECTING_POLYGON',
        message: 'Polygon ring contains self-intersecting edges (rejected by EU TRACES NT). Manual geometry repair required.',
      });
    }
    return ring;
  }

  function validateEudrFeature(feature, index, options) {
    options = options || {};
    var autoFix = options.autoFix !== undefined && options.autoFix !== null ? options.autoFix : true;
    var defaultCommodity = String(options.commodity != null ? options.commodity : '').trim().toLowerCase();
    var props = (feature && feature.properties) || {};
    var geom = (feature && feature.geometry) || null;
    var plotId = props.ProductionPlace || props.plotId || props.id || (feature && feature.id) || ('plot-' + (index + 1));
    var commodity = String(props.commodity || props.Commodity || defaultCommodity || '').trim().toLowerCase();
    var declaredArea = props.Area !== undefined ? Number(props.Area) : props.area !== undefined ? Number(props.area) : null;

    var errors = [];
    var warningSet = new Set();
    var fixSet = new Set();

    if (!geom || !geom.type || !geom.coordinates) {
      errors.push({ code: 'MISSING_GEOMETRY', message: 'Feature has no valid GeoJSON geometry.' });
      return {
        report: {
          plotId: plotId, geometryType: null, validForTracesNt: false, autoFixed: false, areaHectares: 0,
          fourHectareRuleStatus: 'INVALID_GEOMETRY', errorCount: errors.length, warningCount: 0,
          errors: errors, warnings: [], fixesApplied: [],
        },
        fixedFeature: feature,
      };
    }

    if (EUDR_RULES.allowedGeometryTypes.indexOf(geom.type) === -1) {
      errors.push({
        code: 'UNSUPPORTED_GEOMETRY_TYPE',
        message: 'Geometry type "' + geom.type + '" is not accepted by EU TRACES NT. Allowed: Point, Polygon, MultiPolygon.',
      });
    }

    var fixedGeometry = JSON.parse(JSON.stringify(geom));
    var areaHectares = 0;

    if (geom.type === 'Point') {
      fixedGeometry.coordinates = validateAndFixCoord(geom.coordinates, autoFix, errors, warningSet, fixSet);
      if (declaredArea !== null && (!Number.isFinite(declaredArea) || declaredArea < 0)) {
        errors.push({ code: 'INVALID_DECLARED_AREA', message: 'Point declared Area (' + (props.Area != null ? props.Area : props.area) + ') must be a non-negative number.' });
        areaHectares = null;
      } else {
        areaHectares = declaredArea !== null ? round(declaredArea, 4) : null;
      }
    } else if (geom.type === 'Polygon') {
      fixedGeometry.coordinates = geom.coordinates.map(function (ring, rIdx) {
        return validateAndFixRing(ring, rIdx === 0, autoFix, errors, warningSet, fixSet);
      });
      areaHectares = round(polygonAreaHectares(fixedGeometry.coordinates, errors), 4);
      if (areaHectares <= 0) errors.push({ code: 'ZERO_AREA_POLYGON', message: 'Polygon has 0 geodesic area.' });
    } else if (geom.type === 'MultiPolygon') {
      fixedGeometry.coordinates = geom.coordinates.map(function (poly) {
        return poly.map(function (ring, rIdx) {
          return validateAndFixRing(ring, rIdx === 0, autoFix, errors, warningSet, fixSet);
        });
      });
      areaHectares = round(fixedGeometry.coordinates.reduce(function (sum, poly) {
        return sum + polygonAreaHectares(poly, errors);
      }, 0), 4);
      if (areaHectares <= 0) errors.push({ code: 'ZERO_AREA_MULTIPOLYGON', message: 'MultiPolygon has 0 geodesic area.' });
    }

    // EUDR Article 2(28) 4-hectare rule
    var fourHectareRuleStatus = 'COMPLIANT';
    if (geom.type === 'Point') {
      if (commodity === 'cattle') {
        fourHectareRuleStatus = 'EXEMPT_CATTLE_ESTABLISHMENT';
      } else if (declaredArea !== null && Number.isFinite(declaredArea) && declaredArea > 4.0) {
        fourHectareRuleStatus = 'VIOLATION_REQUIRES_POLYGON';
        errors.push({
          code: 'POINT_EXCEEDS_4HA_RULE',
          message: 'Plot declared area (' + declaredArea + ' ha) exceeds 4 hectares. Under EUDR Art. 2(28), plots > 4 ha MUST be submitted as a Polygon, not a Point.',
        });
      } else if (declaredArea === null) {
        fourHectareRuleStatus = 'UNVERIFIED_POINT_AREA';
        warningSet.add('POINT_MISSING_AREA_PROPERTY_CONFIRM_LTE_4HA');
      }
    }

    if (!props.ProducerCountry) warningSet.add('MISSING_PRODUCER_COUNTRY_PROPERTY');

    var fixedProps = Object.assign({}, props);
    if (autoFix) {
      if (!fixedProps.ProductionPlace) fixedProps.ProductionPlace = plotId;
      if (areaHectares !== null && fixedProps.Area === undefined) fixedProps.Area = areaHectares;
    }

    var warnings = Array.from(warningSet);
    var fixesApplied = Array.from(fixSet);
    return {
      report: {
        plotId: plotId,
        commodity: commodity || null,
        producerCountry: props.ProducerCountry || null,
        geometryType: geom.type,
        validForTracesNt: errors.length === 0,
        autoFixed: fixesApplied.length > 0,
        areaHectares: areaHectares,
        fourHectareRuleStatus: fourHectareRuleStatus,
        errorCount: errors.length,
        warningCount: warnings.length,
        errors: errors,
        warnings: warnings,
        fixesApplied: fixesApplied,
      },
      fixedFeature: { type: 'Feature', properties: fixedProps, geometry: fixedGeometry },
    };
  }

  function normalizeToFeatures(geojson) {
    if (!geojson || typeof geojson !== 'object') return [];
    if (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features)) return geojson.features;
    if (geojson.type === 'Feature') return [geojson];
    if (['Point', 'Polygon', 'MultiPolygon'].indexOf(geojson.type) !== -1) {
      return [{ type: 'Feature', properties: {}, geometry: geojson }];
    }
    return [];
  }

  function validateEudrGeoJson(geojson, options) {
    options = options || {};
    var features = normalizeToFeatures(geojson);
    var reports = [];
    var fixedFeatures = [];
    features.forEach(function (f, idx) {
      var out = validateEudrFeature(f, idx, options);
      reports.push(out.report);
      fixedFeatures.push(out.fixedFeature);
    });
    var summary = {
      totalPlots: reports.length,
      validPlots: reports.filter(function (r) { return r.validForTracesNt; }).length,
      invalidPlots: reports.filter(function (r) { return !r.validForTracesNt; }).length,
      autoFixedPlots: reports.filter(function (r) { return r.autoFixed; }).length,
      totalAreaHectares: round(reports.reduce(function (acc, r) {
        return acc + (Number.isFinite(r.areaHectares) ? r.areaHectares : 0);
      }, 0), 4),
      readyForTracesNt: reports.length > 0 && reports.every(function (r) { return r.validForTracesNt; }),
      engineVersion: ENGINE_VERSION,
      rulesVersion: RULES_VERSION,
      disclaimer: DISCLAIMER,
    };
    return { summary: summary, results: reports, fixedGeoJson: { type: 'FeatureCollection', features: fixedFeatures } };
  }

  // Issues the Actor repairs automatically when autoFix=true
  var AUTO_FIXABLE = {
    Z_COORDINATE_NOT_ALLOWED: 'STRIPPED_Z_COORDINATES',
    LIKELY_SWAPPED_LAT_LON: 'SWAPPED_LAT_LON',
    UNCLOSED_RING: 'CLOSED_UNCLOSED_RING',
    NON_RFC7946_WINDING_ORDER: 'FIXED_RFC7946_WINDING_ORDER',
    DUPLICATE_CONSECUTIVE_VERTICES: 'REMOVED_DUPLICATE_CONSECUTIVE_VERTICES',
  };

  /**
   * Free-tier browser analysis: strict diagnosis (autoFix=false) + repaired output (autoFix=true)
   * for at most FREE_FEATURE_LIMIT features.
   */
  function analyzeFree(geojson, options) {
    options = options || {};
    var limit = options.limit || FREE_FEATURE_LIMIT;
    var all = normalizeToFeatures(geojson);
    var subset = all.slice(0, limit);
    var input = { type: 'FeatureCollection', features: subset };
    var strict = validateEudrGeoJson(input, { autoFix: false, commodity: options.commodity || '' });
    var fixed = validateEudrGeoJson(input, { autoFix: true, commodity: options.commodity || '' });
    var plots = strict.results.map(function (r, i) {
      var f = fixed.results[i];
      return {
        plotId: r.plotId,
        geometryType: r.geometryType,
        areaHectares: f.areaHectares,
        fourHectareRuleStatus: f.fourHectareRuleStatus,
        validAsSubmitted: r.validForTracesNt,
        validAfterAutoFix: f.validForTracesNt,
        errors: r.errors,
        warnings: r.warnings,
        fixesApplied: f.fixesApplied,
        remainingErrors: f.errors,
        remainingWarnings: f.warnings,
      };
    });
    return {
      totalFeatures: all.length,
      checkedFeatures: subset.length,
      truncated: all.length > subset.length,
      limit: limit,
      plots: plots,
      anyFixes: fixed.results.some(function (r) { return r.autoFixed; }),
      fixedGeoJson: fixed.fixedGeoJson,
      summary: fixed.summary,
    };
  }

  return {
    EUDR_RULES: EUDR_RULES,
    ENGINE_VERSION: ENGINE_VERSION,
    RULES_VERSION: RULES_VERSION,
    DISCLAIMER: DISCLAIMER,
    FREE_FEATURE_LIMIT: FREE_FEATURE_LIMIT,
    AUTO_FIXABLE: AUTO_FIXABLE,
    ringGeodesicAreaM2: ringGeodesicAreaM2,
    polygonAreaHectares: polygonAreaHectares,
    hasSelfIntersection: hasSelfIntersection,
    validateEudrFeature: validateEudrFeature,
    normalizeToFeatures: normalizeToFeatures,
    validateEudrGeoJson: validateEudrGeoJson,
    analyzeFree: analyzeFree,
  };
});
