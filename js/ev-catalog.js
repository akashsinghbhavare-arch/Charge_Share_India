/**
 * ChargeShare India - Authoritative EV Manufacturer, Model, Variant & Battery Catalog
 * Supports automatic battery capacity lookup and connector compatibility classification.
 */
(function(globalScope) {
  const TWO_WHEELER_CONNECTORS = [
    'Type 2 AC',
    'GB/T AC',
    'GB/T DC'
  ];

  const FOUR_WHEELER_CONNECTORS = [
    'Type 2 AC',
    'CCS2 DC (Combo 2)',
    'CCS1 DC (Combo 1)',
    'CHAdeMO DC',
    'GB/T AC',
    'GB/T DC',
    'Type 1 AC'
  ];

  const EV_CONNECTOR_TYPES = FOUR_WHEELER_CONNECTORS.slice();

  const EV_CATALOG = {
    Tata: {
      'Curvv EV': [
        { variant: 'Curvv.ev 45 (Creative / Accomplished)', batteryKWh: 45, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 70 },
        { variant: 'Curvv.ev 55 (Empowered+ A)', batteryKWh: 55, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 70 }
      ],
      'Nexon EV': [
        { variant: 'Medium Range (MR)', batteryKWh: 30, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 30 },
        { variant: 'Long Range (LR)', batteryKWh: 40.5, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 50 },
        { variant: 'Nexon.ev 45', batteryKWh: 45, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 60 }
      ],
      'Punch EV': [
        { variant: 'Medium Range (MR)', batteryKWh: 25, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 3.3, maxDcKW: 50 },
        { variant: 'Long Range (LR)', batteryKWh: 35, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 50 }
      ],
      'Tiago EV': [
        { variant: 'Medium Range (MR)', batteryKWh: 19.2, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 3.3, maxDcKW: 25 },
        { variant: 'Long Range (LR)', batteryKWh: 24, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 25 }
      ],
      'Tigor EV': [
        { variant: 'XZ+ / XZ+ Lux', batteryKWh: 26, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 3.3, maxDcKW: 25 }
      ]
    },
    MG: {
      'ZS EV': [
        { variant: 'Executive / Excite / Exclusive', batteryKWh: 50.3, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.4, maxDcKW: 50 }
      ],
      'Windsor EV': [
        { variant: 'Excite / Exclusive / Essence', batteryKWh: 38, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.4, maxDcKW: 45 }
      ],
      'Comet EV': [
        { variant: 'Pace / Play / Plush', batteryKWh: 17.3, connectorType: 'Type 2 AC', maxAcKW: 3.3, maxDcKW: 0 }
      ]
    },
    Mahindra: {
      'XUV400': [
        { variant: 'EC Pro (34.5 kWh)', batteryKWh: 34.5, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 50 },
        { variant: 'EL Pro (39.4 kWh)', batteryKWh: 39.4, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 50 }
      ],
      'BE 6': [
        { variant: 'Pack One / Pack Two (59 kWh)', batteryKWh: 59, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 140 },
        { variant: 'Pack Three (79 kWh)', batteryKWh: 79, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 175 }
      ],
      'XEV 9e': [
        { variant: 'Pack One (59 kWh)', batteryKWh: 59, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 140 },
        { variant: 'Pack Three (79 kWh)', batteryKWh: 79, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 175 }
      ]
    },
    Hyundai: {
      'Creta Electric': [
        { variant: 'Standard Range (42 kWh)', batteryKWh: 42, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 50 },
        { variant: 'Long Range (51.4 kWh)', batteryKWh: 51.4, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 50 }
      ],
      'Kona Electric': [
        { variant: 'Premium', batteryKWh: 39.2, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7.2, maxDcKW: 50 }
      ],
      'IONIQ 5': [
        { variant: 'RWD Long Range', batteryKWh: 72.6, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 350 }
      ]
    },
    BYD: {
      'Atto 3': [
        { variant: 'Dynamic (49.92 kWh)', batteryKWh: 49.92, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7, maxDcKW: 70 },
        { variant: 'Premium / Superior (60.48 kWh)', batteryKWh: 60.48, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7, maxDcKW: 80 }
      ],
      'Seal': [
        { variant: 'Dynamic (61.44 kWh)', batteryKWh: 61.44, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7, maxDcKW: 110 },
        { variant: 'Premium / Performance (82.56 kWh)', batteryKWh: 82.56, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 150 }
      ],
      'eMAX 7': [
        { variant: 'Premium (55.4 kWh)', batteryKWh: 55.4, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7, maxDcKW: 89 },
        { variant: 'Superior (71.8 kWh)', batteryKWh: 71.8, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 7, maxDcKW: 115 }
      ]
    },
    Kia: {
      'EV6': [
        { variant: 'GT-Line RWD / AWD', batteryKWh: 77.4, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 11, maxDcKW: 350 }
      ]
    },
    Citroen: {
      'eC3': [
        { variant: 'Live / Feel / Shine', category: '4-Wheeler', batteryKWh: 29.2, connectorType: 'CCS2 DC (Combo 2)', maxAcKW: 3.3, maxDcKW: 30 }
      ]
    },
    Ather: {
      '450X': [
        { variant: '450X 2.9 kWh', category: '2-Wheeler', batteryKWh: 2.9, connectorType: 'Type 2 AC', maxAcKW: 0.7, maxDcKW: 0 },
        { variant: '450X 3.7 kWh', category: '2-Wheeler', batteryKWh: 3.7, connectorType: 'Type 2 AC', maxAcKW: 0.7, maxDcKW: 0 }
      ],
      'Rizta': [
        { variant: 'Rizta S / Z (2.9 kWh)', category: '2-Wheeler', batteryKWh: 2.9, connectorType: 'Type 2 AC', maxAcKW: 0.7, maxDcKW: 0 },
        { variant: 'Rizta Z (3.7 kWh)', category: '2-Wheeler', batteryKWh: 3.7, connectorType: 'Type 2 AC', maxAcKW: 0.7, maxDcKW: 0 }
      ]
    },
    'Ola Electric': {
      'S1 Pro': [
        { variant: 'S1 Pro Gen 2 (4 kWh)', category: '2-Wheeler', batteryKWh: 4.0, connectorType: 'GB/T DC', maxAcKW: 0.75, maxDcKW: 3 }
      ],
      'S1 Air': [
        { variant: 'S1 Air (3 kWh)', category: '2-Wheeler', batteryKWh: 3.0, connectorType: 'GB/T AC', maxAcKW: 0.75, maxDcKW: 0 }
      ]
    },
    TVS: {
      'iQube': [
        { variant: 'iQube (3.4 kWh)', category: '2-Wheeler', batteryKWh: 3.4, connectorType: 'Type 2 AC', maxAcKW: 0.95, maxDcKW: 0 },
        { variant: 'iQube ST (5.1 kWh)', category: '2-Wheeler', batteryKWh: 5.1, connectorType: 'Type 2 AC', maxAcKW: 0.95, maxDcKW: 0 }
      ]
    },
    Bajaj: {
      'Chetak': [
        { variant: 'Chetak Premium (3.2 kWh)', category: '2-Wheeler', batteryKWh: 3.2, connectorType: 'Type 2 AC', maxAcKW: 0.8, maxDcKW: 0 }
      ]
    }
  };

  function getManufacturers() {
    return Object.keys(EV_CATALOG);
  }

  function getModelsForManufacturer(make) {
    if (!make || !EV_CATALOG[make]) return [];
    return Object.keys(EV_CATALOG[make]);
  }

  function getVariantsForModel(make, model) {
    if (!make || !model || !EV_CATALOG[make] || !EV_CATALOG[make][model]) return [];
    return EV_CATALOG[make][model];
  }

  /**
   * Authoritative Connector Compatibility Check preserving AC/DC classification.
   * Supports all 7 new standard connector types as well as legacy records safely.
   */
  const FIXED_AC_PRICE_INR = 18;
  const FIXED_DC_PRICE_INR = 25;

  function getConnectorElectricalType(connector) {
    const lower = String(connector || '').toLowerCase().trim();
    if (!lower) return null;
    if (lower.includes('dc') || lower.includes('ccs2') || lower.includes('ccs1') || lower.includes('chademo')) {
      return 'DC';
    }
    if (lower.includes('ac') || lower.includes('type 2') || lower.includes('type 1')) {
      return 'AC';
    }
    return null;
  }

  function getFixedPriceForConnector(connector) {
    const kind = getConnectorElectricalType(connector);
    if (kind === 'DC') return FIXED_DC_PRICE_INR;
    if (kind === 'AC') return FIXED_AC_PRICE_INR;
    return null;
  }

  function computeStationFixedPricing({ twoWheelerConnectors = [], fourWheelerConnectors = [] } = {}) {
    const c2w = Array.isArray(twoWheelerConnectors) ? twoWheelerConnectors.filter(Boolean) : [];
    const c4w = Array.isArray(fourWheelerConnectors) ? fourWheelerConnectors.filter(Boolean) : [];
    const twoWheelerPricePerKWh = c2w.length > 0 ? getFixedPriceForConnector(c2w[0]) : null;
    const fourWheelerPricePerKWh = c4w.length > 0 ? getFixedPriceForConnector(c4w[0]) : null;
    const all = [...c2w, ...c4w];
    const acDcClassification = all.length > 0 ? classifyConnectorElectricalType(all) : null;
    const primaryTariffPerKWh = fourWheelerPricePerKWh || twoWheelerPricePerKWh || null;
    return {
      twoWheelerPricePerKWh,
      fourWheelerPricePerKWh,
      acDcClassification,
      primaryTariffPerKWh
    };
  }

  function classifyConnectorElectricalType(connectors = []) {
    const list = (Array.isArray(connectors) ? connectors : [connectors]).filter(Boolean);
    let hasAC = false;
    let hasDC = false;
    for (const c of list) {
      const lower = String(c).toLowerCase();
      if (lower.includes('dc') || lower.includes('ccs') || lower.includes('chademo')) hasDC = true;
      if (lower.includes('ac') || lower.includes('type 2') || lower.includes('type 1') || lower.includes('15a') || lower.includes('bharat')) hasAC = true;
    }
    if (hasAC && hasDC) return 'AC & DC';
    if (hasDC) return 'DC';
    return 'AC';
  }

  function checkSingleConnectorCompatibility(vehConnector, stationConnector) {
    if (!vehConnector || !stationConnector) {
      return { compatible: true, message: 'Standard Connection' };
    }
    const vc = String(vehConnector).toLowerCase().trim();
    const ct = String(stationConnector).toLowerCase().trim();

    // Classify station connector
    const stationIsCCS2 = ct.includes('ccs2');
    const stationIsCCS1 = ct.includes('ccs1');
    const stationIsType2AC = ct.includes('type 2');
    const stationIsType1AC = ct.includes('type 1');
    const stationIsCHAdeMO = ct.includes('chademo');
    const stationIsGbtAC = ct.includes('gb/t ac') || ct.includes('gbt ac');
    const stationIsGbtDC = ct.includes('gb/t dc') || ct.includes('gbt dc');
    const stationIsLegacy15A = ct.includes('15a') || ct.includes('domestic');
    const stationIsLegacyBharat = ct.includes('bharat');

    // Classify vehicle port
    const vehIsCCS2 = vc.includes('ccs2');
    const vehIsCCS1 = vc.includes('ccs1');
    const vehIsType2AC = vc.includes('type 2');
    const vehIsType1AC = vc.includes('type 1');
    const vehIsCHAdeMO = vc.includes('chademo');
    const vehIsGbtAC = vc.includes('gb/t ac') || vc.includes('gbt ac');
    const vehIsGbtDC = vc.includes('gb/t dc') || vc.includes('gbt dc');

    // Type 2 AC wallbox matches Type 2 AC or CCS2 (CCS2 includes Type 2 AC pins)
    if (stationIsType2AC) {
      if (vehIsType2AC || vehIsCCS2) {
        return { compatible: true, message: 'Type 2 AC Matches EV Port' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (AC), EV port is ${vehConnector}.` };
    }

    // Type 1 AC wallbox matches Type 1 AC or CCS1 (CCS1 includes Type 1 AC pins)
    if (stationIsType1AC) {
      if (vehIsType1AC || vehIsCCS1) {
        return { compatible: true, message: 'Type 1 AC Matches EV Port' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (AC), EV port is ${vehConnector}.` };
    }

    if (stationIsCCS2) {
      if (vehIsCCS2) {
        return { compatible: true, message: 'CCS2 DC (Combo 2) Protocol Supported' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (DC), EV port is ${vehConnector}.` };
    }

    if (stationIsCCS1) {
      if (vehIsCCS1) {
        return { compatible: true, message: 'CCS1 DC (Combo 1) Protocol Supported' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (DC), EV port is ${vehConnector}.` };
    }

    if (stationIsCHAdeMO) {
      if (vehIsCHAdeMO) {
        return { compatible: true, message: 'CHAdeMO DC Protocol Matches' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (DC), EV port is ${vehConnector}.` };
    }

    if (stationIsGbtAC) {
      if (vehIsGbtAC) {
        return { compatible: true, message: 'GB/T AC Standard Matches' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (AC), EV port is ${vehConnector}.` };
    }

    if (stationIsGbtDC) {
      if (vehIsGbtDC) {
        return { compatible: true, message: 'GB/T DC Standard Matches' };
      }
      return { compatible: false, message: `Incompatible: Station is ${stationConnector} (DC), EV port is ${vehConnector}.` };
    }

    // Legacy 15A / Bharat records preserved safely
    if (stationIsLegacy15A && (vc.includes('15a') || vc.includes('portable') || vehIsType2AC || vehIsCCS2)) {
      return { compatible: true, message: 'Legacy 15A Portable Charger Compatible' };
    }
    if (stationIsLegacyBharat && vc.includes('bharat')) {
      return { compatible: true, message: 'Legacy Bharat Standard Compatible' };
    }

    return {
      compatible: false,
      message: `Connector Mismatch: Station is ${stationConnector}, EV has ${vehConnector}.`
    };
  }

  function checkConnectorCompatibility(vehConnector, chargerOrType, vehCategory = null) {
    if (!chargerOrType) return { compatible: true, message: 'Standard Connection' };
    if (typeof chargerOrType === 'string') {
      return checkSingleConnectorCompatibility(vehConnector, chargerOrType);
    }

    const charger = chargerOrType;
    const vTypes = Array.isArray(charger.vehicleTypes) ? charger.vehicleTypes : [];
    if (vehCategory && vTypes.length > 0 && !vTypes.includes(vehCategory)) {
      return {
        compatible: false,
        message: `Vehicle Category Mismatch: Station supports ${vTypes.join(' & ')}, selected EV is ${vehCategory}.`
      };
    }

    let stationConnectors = [];
    if (vehCategory === '2-Wheeler' && Array.isArray(charger.twoWheelerConnectors) && charger.twoWheelerConnectors.length > 0) {
      stationConnectors = charger.twoWheelerConnectors;
    } else if (vehCategory === '4-Wheeler' && Array.isArray(charger.fourWheelerConnectors) && charger.fourWheelerConnectors.length > 0) {
      stationConnectors = charger.fourWheelerConnectors;
    } else {
      const combined = [
        ...(Array.isArray(charger.twoWheelerConnectors) ? charger.twoWheelerConnectors : []),
        ...(Array.isArray(charger.fourWheelerConnectors) ? charger.fourWheelerConnectors : [])
      ];
      stationConnectors = combined.length > 0 ? Array.from(new Set(combined)) : [charger.stationConnector].filter(Boolean);
    }

    for (const sc of stationConnectors) {
      const res = checkSingleConnectorCompatibility(vehConnector, sc);
      if (res.compatible) return res;
    }

    return {
      compatible: false,
      message: `Connector Mismatch: Station supports ${stationConnectors.join(', ') || charger.stationConnector || 'N/A'}, EV has ${vehConnector}.`
    };
  }

  const api = {
    TWO_WHEELER_CONNECTORS,
    FOUR_WHEELER_CONNECTORS,
    EV_CONNECTOR_TYPES,
    EV_CATALOG,
    FIXED_AC_PRICE_INR,
    FIXED_DC_PRICE_INR,
    getManufacturers,
    getModelsForManufacturer,
    getVariantsForModel,
    getConnectorElectricalType,
    getFixedPriceForConnector,
    computeStationFixedPricing,
    classifyConnectorElectricalType,
    checkSingleConnectorCompatibility,
    checkConnectorCompatibility
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.ChargeShareEVCatalog = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
