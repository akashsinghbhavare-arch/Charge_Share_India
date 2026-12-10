const mongoDb = require('./db-mongo');

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 20;

const rateLimitMap = new Map();

function checkRateLimit(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const entry = rateLimitMap.get(key) || [];
  const recent = entry.filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(key, recent);
    return { allowed: false, retryAfterSec: Math.ceil((RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  rateLimitMap.set(key, recent);
  return { allowed: true };
}

function sanitizeText(input) {
  return String(input || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function validateVehicleInput(company, model) {
  const cleanCompany = sanitizeText(company);
  const cleanModel = sanitizeText(model);

  if (!cleanCompany || cleanCompany.length < 2 || cleanCompany.length > 60) {
    return { valid: false, error: 'Please enter a valid Car Company / Manufacturer (2–60 characters).' };
  }
  if (!cleanModel || cleanModel.length < 2 || cleanModel.length > 80) {
    return { valid: false, error: 'Please enter a valid Car Model (2–80 characters).' };
  }
  if (!/[a-zA-Z0-9]/.test(cleanCompany) || !/[a-zA-Z0-9]/.test(cleanModel)) {
    return { valid: false, error: 'Company and Model must contain valid alphanumeric characters.' };
  }
  // Reject obvious script/injection characters
  if (/[<>`$\\{}]/.test(cleanCompany) || /[<>`$\\{}]/.test(cleanModel)) {
    return { valid: false, error: 'Company or Model contains invalid characters.' };
  }

  return { valid: true, company: cleanCompany, model: cleanModel };
}

function normalizeCapacityToKwh(rawValue, rawUnit) {
  if (rawValue === null || rawValue === undefined || rawValue === '') return null;

  let unit = String(rawUnit || '').trim().toLowerCase();
  let numericStr = String(rawValue).trim();

  // Handle combined strings like "55 kWh" or "55,000 Wh"
  const embeddedMatch = numericStr.match(/^([\d,]+(?:\.\d+)?)\s*(kwh|wh|kw)?$/i);
  if (embeddedMatch) {
    numericStr = embeddedMatch[1];
    if (!unit && embeddedMatch[2]) {
      unit = embeddedMatch[2].toLowerCase();
    }
  }

  const num = Number(numericStr.replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return null;

  // Strictly reject power or unrelated units
  if (unit === 'kw' || unit === 'km' || unit === 'mi' || unit === 'bhp' || unit === 'ps' || unit === 'nm' || unit === 'w') {
    return null;
  }

  let kwh = null;
  if (unit === 'wh') {
    kwh = num / 1000;
  } else if (unit === 'kwh' || unit === '') {
    // Only allow empty unit if value is plausibly in EV kWh range (1..250)
    kwh = num;
  } else {
    return null;
  }

  // Passenger EV battery pack sanity bounds: 1 kWh to 250 kWh
  if (!Number.isFinite(kwh) || kwh < 1 || kwh > 250) {
    return null;
  }

  return Math.round(kwh * 100) / 100;
}

function getRegistrableDomain(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch (_) {
    return null;
  }
}

function extractRelevantEvidenceWindow(text, maxChars = 4200) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxChars) return clean;

  const matches = [];
  const regex = /(battery|kwh|wh\b|pack|capacity|usable|gross)/gi;
  let m;
  while ((m = regex.exec(clean)) !== null && matches.length < 8) {
    matches.push(m.index);
  }
  if (matches.length === 0) {
    return clean.slice(0, maxChars);
  }

  const snippets = [];
  const seenRanges = [];
  const radius = 320;
  for (const idx of matches) {
    const start = Math.max(0, idx - radius);
    const end = Math.min(clean.length, idx + radius);
    if (seenRanges.some(([s, e]) => start <= e && end >= s)) continue;
    seenRanges.push([start, end]);
    snippets.push(clean.slice(start, end));
    if (snippets.join(' ... ').length >= maxChars) break;
  }
  return snippets.join(' ... ').slice(0, maxChars);
}

async function fetchWithRetry(url, options, maxRetries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18000);
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeout);

      if (res.status >= 500 || res.status === 429) {
        lastErr = new Error(`Upstream HTTP ${res.status}`);
        if (attempt < maxRetries) {
          await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
    }
  }
  throw lastErr || new Error('Upstream request failed');
}

async function defaultTavilySearch(query) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    throw new Error('TAVILY_API_KEY is not configured on the server.');
  }

  const res = await fetchWithRetry('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'advanced',
      include_raw_content: true,
      max_results: 6
    })
  });

  if (!res.ok) {
    throw new Error(`Tavily API returned HTTP ${res.status}`);
  }
  const data = await res.json();
  return Array.isArray(data.results) ? data.results : [];
}

async function defaultGroqChat(messages) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured on the server.');
  }

  const candidateModels = [
    process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b'
  ];

  let lastStatus = 0;
  for (const model of candidateModels) {
    const res = await fetchWithRetry('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages
      })
    });

    if (res.ok) {
      const data = await res.json();
      return data?.choices?.[0]?.message?.content || '';
    }
    lastStatus = res.status;
    // If model is not found (404), try next candidate model
    if (res.status !== 404) {
      throw new Error(`Groq API returned HTTP ${res.status}`);
    }
  }

  throw new Error(`Groq API returned HTTP ${lastStatus}`);
}

function parseAndValidateGroqJson(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (_) {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  if (typeof parsed.matchesCompany !== 'boolean' || typeof parsed.matchesModel !== 'boolean') {
    return null;
  }
  if (!Array.isArray(parsed.variants)) {
    return null;
  }
  return parsed;
}

function normalizeCapacityType(val) {
  const lower = String(val || '').trim().toLowerCase();
  if (lower === 'gross') return 'gross';
  if (lower === 'usable' || lower === 'net') return 'usable';
  return 'unknown';
}

function textMentionsVehicle(text, company, model) {
  const hay = String(text || '').toLowerCase();
  const companyTokens = company.toLowerCase().split(/\s+/).filter(t => t.length >= 2);
  const modelTokens = model.toLowerCase().split(/\s+/).filter(t => t.length >= 2 && t !== 'ev');

  const companyOk = companyTokens.some(t => hay.includes(t));
  const modelOk = modelTokens.length === 0
    ? hay.includes(model.toLowerCase())
    : modelTokens.every(t => hay.includes(t)) || hay.includes(model.toLowerCase());

  return companyOk && modelOk;
}

function normalizeVariantLabel(variantName, capacityKwh) {
  const clean = sanitizeText(variantName || '');
  if (!clean || /^(standard|default|base|single|main|unknown|n\/a)$/i.test(clean)) {
    return `${capacityKwh} kWh`;
  }
  return clean;
}

function createVehicleResearchService(deps = {}) {
  const tavilySearchFn = deps.tavilySearchFn || defaultTavilySearch;
  const groqChatFn = deps.groqChatFn || defaultGroqChat;
  const getSpecFn = deps.getVehicleSpec || mongoDb.getVehicleSpec;
  const saveSpecFn = deps.saveVehicleSpec || mongoDb.saveVehicleSpec;

  async function extractFromSource(company, model, source, unitRetry = false) {
    const contentWindow = extractRelevantEvidenceWindow(source.raw_content || source.content || '');
    if (!contentWindow) return null;

    const systemPrompt = [
      'You are a strict automotive data extraction engine.',
      'Extract ONLY the EV battery pack energy capacity (in kWh or Wh) for the exact requested Car Company and Car Model from the provided source text.',
      'Rules:',
      '1. NEVER invent or guess missing numbers.',
      '2. NEVER confuse charging power (kW), motor power (kW), or driving range (km) with battery capacity (kWh / Wh).',
      '3. If the source is about a DIFFERENT vehicle or model, set matchesModel=false and variants=[].',
      '4. If the vehicle has multiple battery pack variants in the source, list each variant separately.',
      '5. Respond ONLY with valid JSON matching this schema:',
      '{"matchesCompany": boolean, "matchesModel": boolean, "variants": [{"variant": string, "capacityValue": number, "unit": "kWh" | "Wh", "capacityType": "gross" | "usable" | "unknown", "isBatteryCapacity": boolean, "evidence": string}]}'
    ].join('\n');

    const userPrompt = [
      `Target Company: ${company}`,
      `Target Model: ${model}`,
      unitRetry ? 'IMPORTANT: Previous extraction had a unit error (e.g., kW instead of kWh). Extract ONLY battery energy capacity in kWh or Wh.' : '',
      `Source Title: ${source.title || ''}`,
      `Source URL: ${source.url || ''}`,
      `Source Content:\n${contentWindow}`
    ].filter(Boolean).join('\n');

    let raw = await groqChatFn([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]);

    let parsed = parseAndValidateGroqJson(raw);

    // Correction A: Retry malformed JSON once with strict repair prompt
    if (!parsed) {
      raw = await groqChatFn([
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `${userPrompt}\n\nYour previous response was not valid JSON matching the schema. Return ONLY the valid JSON object.`
        }
      ]);
      parsed = parseAndValidateGroqJson(raw);
      if (!parsed) return null;
    }

    // Correction B: Wrong vehicle match check (AI flag + deterministic text check)
    const combinedSourceText = `${source.title || ''} ${source.url || ''} ${contentWindow}`;
    if (!parsed.matchesCompany || !parsed.matchesModel || !textMentionsVehicle(combinedSourceText, company, model)) {
      return { rejectedWrongVehicle: true, domain: source.domain, url: source.url, title: source.title };
    }

    const validVariants = [];
    let sawUnitError = false;

    for (const v of parsed.variants) {
      if (!v || v.isBatteryCapacity === false) continue;
      const rawUnit = String(v.unit || '').trim().toLowerCase();
      if (rawUnit === 'kw' || rawUnit === 'km' || rawUnit === 'bhp' || rawUnit === 'ps') {
        sawUnitError = true;
        continue;
      }
      const kwh = normalizeCapacityToKwh(v.capacityValue, v.unit);
      if (kwh !== null) {
        validVariants.push({
          variant: normalizeVariantLabel(v.variant, kwh),
          batteryCapacityKwh: kwh,
          capacityType: normalizeCapacityType(v.capacityType)
        });
      }
    }

    // Correction D: Unit error retry if kWh/Wh appears in source text
    if (validVariants.length === 0 && sawUnitError && !unitRetry && /\b(kwh|wh)\b/i.test(contentWindow)) {
      return extractFromSource(company, model, source, true);
    }

    if (validVariants.length === 0) return null;

    return {
      domain: source.domain,
      url: source.url,
      title: source.title || source.domain,
      variants: validVariants
    };
  }

  function verifyAcrossSources(sourceExtractions) {
    // Group per independent domain so one site never self-verifies
    const byDomain = new Map();
    for (const ext of sourceExtractions) {
      if (!ext || ext.rejectedWrongVehicle || !ext.domain || !Array.isArray(ext.variants)) continue;
      if (!byDomain.has(ext.domain)) {
        byDomain.set(ext.domain, ext);
      }
    }

    const independentSources = Array.from(byDomain.values());
    if (independentSources.length === 0) {
      return { status: 'Not Found', batteryCapacities: [], sources: [] };
    }

    // Cluster observations by capacity buckets (within 0.5 kWh) and check variant/type compatibility
    const clusters = [];
    for (const src of independentSources) {
      for (const v of src.variants) {
        const match = clusters.find(c => Math.abs(c.representativeKwh - v.batteryCapacityKwh) <= 0.5);
        if (match) {
          match.observations.push({
            domain: src.domain,
            url: src.url,
            title: src.title,
            variant: v.variant,
            kwh: v.batteryCapacityKwh,
            capacityType: v.capacityType
          });
        } else {
          clusters.push({
            representativeKwh: v.batteryCapacityKwh,
            observations: [{
              domain: src.domain,
              url: src.url,
              title: src.title,
              variant: v.variant,
              kwh: v.batteryCapacityKwh,
              capacityType: v.capacityType
            }]
          });
        }
      }
    }

    // Check if there are multiple distinct capacities from single sources that conflict
    // (e.g. Source A reports ONLY [40 kWh], Source B reports ONLY [55 kWh] -> conflict!)
    if (independentSources.length >= 2 && clusters.every(c => new Set(c.observations.map(o => o.domain)).size < 2)) {
      return {
        status: 'Needs Review',
        batteryCapacities: [],
        sources: independentSources.map(s => ({
          title: s.title,
          url: s.url,
          extractedCapacityKwh: s.variants[0]?.batteryCapacityKwh ?? null
        }))
      };
    }

    const verifiedCapacities = [];
    const unverifiedOrConflicting = [];
    const supportingSourcesMap = new Map();

    for (const cluster of clusters) {
      const distinctDomains = new Set(cluster.observations.map(o => o.domain));
      if (distinctDomains.size >= 2) {
        // Check capacityType compatibility (do not treat gross == usable if different explicit types disagree on exact value)
        const explicitTypes = new Set(cluster.observations.map(o => o.capacityType).filter(t => t !== 'unknown'));
        if (explicitTypes.has('gross') && explicitTypes.has('usable')) {
          unverifiedOrConflicting.push({
            variant: cluster.observations[0].variant,
            batteryCapacityKwh: cluster.representativeKwh,
            capacityType: 'unknown',
            status: 'Needs Review'
          });
          continue;
        }

        // Exact value check within cluster (if values differ > 0.5 they wouldn't be in same cluster, take consensus)
        const consensusType = explicitTypes.size === 1 ? Array.from(explicitTypes)[0] : 'unknown';
        // Prefer descriptive variant name over generic "XX kWh" if any source provided one
        const descriptive = cluster.observations.find(o => o.variant && !/^\d+(\.\d+)?\s*kwh$/i.test(o.variant));
        const variantLabel = descriptive ? descriptive.variant : `${cluster.representativeKwh} kWh`;

        verifiedCapacities.push({
          variant: variantLabel,
          batteryCapacityKwh: cluster.representativeKwh,
          capacityType: consensusType,
          status: 'Verified'
        });

        for (const obs of cluster.observations) {
          if (!supportingSourcesMap.has(obs.domain)) {
            supportingSourcesMap.set(obs.domain, {
              title: obs.title,
              url: obs.url,
              extractedCapacityKwh: obs.kwh
            });
          }
        }
      }
    }

    if (verifiedCapacities.length > 0) {
      verifiedCapacities.sort((a, b) => a.batteryCapacityKwh - b.batteryCapacityKwh);
      return {
        status: 'Verified',
        batteryCapacities: verifiedCapacities,
        sources: Array.from(supportingSourcesMap.values())
      };
    }

    if (unverifiedOrConflicting.length > 0) {
      return {
        status: 'Needs Review',
        batteryCapacities: [],
        sources: independentSources.map(s => ({
          title: s.title,
          url: s.url,
          extractedCapacityKwh: s.variants[0]?.batteryCapacityKwh ?? null
        }))
      };
    }

    // Only 1 independent source found -> Not Verified
    return {
      status: 'Not Verified',
      batteryCapacities: [],
      sources: independentSources.map(s => ({
        title: s.title,
        url: s.url,
        extractedCapacityKwh: s.variants[0]?.batteryCapacityKwh ?? null
      }))
    };
  }

  function finalSelfReview(company, model, verificationResult) {
    if (verificationResult.status !== 'Verified') {
      return verificationResult;
    }
    const distinctSourceDomains = new Set(
      (verificationResult.sources || []).map(s => getRegistrableDomain(s.url)).filter(Boolean)
    );
    const validCaps = (verificationResult.batteryCapacities || []).filter(c =>
      c &&
      c.status === 'Verified' &&
      Number.isFinite(c.batteryCapacityKwh) &&
      c.batteryCapacityKwh >= 1 &&
      c.batteryCapacityKwh <= 250
    );

    if (!company || !model || distinctSourceDomains.size < 2 || validCaps.length === 0) {
      return {
        status: 'Not Verified',
        batteryCapacities: [],
        sources: verificationResult.sources || []
      };
    }

    return {
      status: 'Verified',
      batteryCapacities: validCaps,
      sources: verificationResult.sources
    };
  }

  async function collectSources(queries) {
    const seenDomains = new Set();
    const collected = [];

    for (const q of queries) {
      const results = await tavilySearchFn(q);
      for (const r of results) {
        const domain = getRegistrableDomain(r.url);
        if (!domain || seenDomains.has(domain)) continue;
        seenDomains.add(domain);
        collected.push({
          title: r.title || domain,
          url: r.url,
          domain,
          content: r.content || '',
          raw_content: r.raw_content || ''
        });
        if (collected.length >= 6) return collected;
      }
    }
    return collected;
  }

  async function researchVehicleBatteryCapacity({ company, model, forceRefresh = false } = {}) {
    const validation = validateVehicleInput(company, model);
    if (!validation.valid) {
      const err = new Error(validation.error);
      err.statusCode = 400;
      throw err;
    }

    const cleanCompany = validation.company;
    const cleanModel = validation.model;

    // 1. Check MongoDB cache for an existing Verified record
    if (!forceRefresh && typeof getSpecFn === 'function') {
      try {
        const cached = await getSpecFn(cleanCompany, cleanModel);
        if (
          cached &&
          cached.status === 'Verified' &&
          Array.isArray(cached.batteryCapacities) &&
          cached.batteryCapacities.length > 0 &&
          cached.lastVerifiedAt &&
          Date.now() - new Date(cached.lastVerifiedAt).getTime() < CACHE_TTL_MS
        ) {
          return {
            ok: true,
            company: cached.company,
            model: cached.model,
            status: 'Verified',
            batteryCapacities: cached.batteryCapacities.map(b => ({
              variant: b.variant,
              batteryCapacityKwh: b.batteryCapacityKwh,
              capacityType: b.capacityType || 'unknown',
              status: b.status
            })),
            cached: true
          };
        }
      } catch (_) {}
    }

    // 2. Tavily Web Search (Official + reputable independent sources)
    const primaryQueries = [
      `${cleanCompany} ${cleanModel} EV battery capacity kWh`,
      `${cleanCompany} official ${cleanModel} battery pack specifications kWh`
    ];
    let sources = await collectSources(primaryQueries);

    if (sources.length === 0) {
      const fallbackRecord = {
        company: cleanCompany,
        model: cleanModel,
        status: 'Not Found',
        batteryCapacities: [],
        sources: []
      };
      if (typeof saveSpecFn === 'function') {
        try { await saveSpecFn(fallbackRecord); } catch (_) {}
      }
      return {
        ok: true,
        company: cleanCompany,
        model: cleanModel,
        status: 'Not Found',
        batteryCapacities: [],
        cached: false
      };
    }

    // 3. Groq Extraction per independent source
    let extractions = [];
    for (const src of sources) {
      const ext = await extractFromSource(cleanCompany, cleanModel, src);
      if (ext) extractions.push(ext);
    }

    // Correction B: If all sources rejected due to wrong vehicle, run one exact-quoted search
    const validExtractions = extractions.filter(e => !e.rejectedWrongVehicle);
    if (validExtractions.length === 0 && extractions.some(e => e.rejectedWrongVehicle)) {
      const strictSources = await collectSources([`"${cleanCompany}" "${cleanModel}" battery capacity kWh`]);
      for (const src of strictSources) {
        if (sources.some(existing => existing.domain === src.domain)) continue;
        const ext = await extractFromSource(cleanCompany, cleanModel, src);
        if (ext && !ext.rejectedWrongVehicle) extractions.push(ext);
      }
    }

    // 4. Independent Verification
    let verification = verifyAcrossSources(extractions);

    // Correction C: On source conflict (Needs Review) or insufficient sources, try 1 extra targeted search
    if (verification.status === 'Needs Review' || verification.status === 'Not Verified') {
      const extraSources = await collectSources([`"${cleanCompany} ${cleanModel}" battery pack kWh specifications`]);
      let added = false;
      for (const src of extraSources) {
        if (sources.some(existing => existing.domain === src.domain)) continue;
        const ext = await extractFromSource(cleanCompany, cleanModel, src);
        if (ext && !ext.rejectedWrongVehicle) {
          extractions.push(ext);
          added = true;
        }
      }
      if (added) {
        verification = verifyAcrossSources(extractions);
      }
    }

    // 5. Final Self-Review Gate
    const finalResult = finalSelfReview(cleanCompany, cleanModel, verification);

    // 6. Save to MongoDB (protects existing Verified records)
    if (typeof saveSpecFn === 'function') {
      try {
        await saveSpecFn({
          company: cleanCompany,
          model: cleanModel,
          status: finalResult.status,
          batteryCapacities: finalResult.batteryCapacities,
          sources: finalResult.sources
        });
      } catch (_) {}
    }

    return {
      ok: true,
      company: cleanCompany,
      model: cleanModel,
      status: finalResult.status,
      batteryCapacities: finalResult.batteryCapacities,
      cached: false
    };
  }

  return {
    researchVehicleBatteryCapacity,
    validateVehicleInput,
    normalizeCapacityToKwh,
    verifyAcrossSources,
    finalSelfReview
  };
}

const defaultService = createVehicleResearchService();

module.exports = {
  createVehicleResearchService,
  researchVehicleBatteryCapacity: defaultService.researchVehicleBatteryCapacity,
  validateVehicleInput: defaultService.validateVehicleInput,
  normalizeCapacityToKwh: defaultService.normalizeCapacityToKwh,
  checkRateLimit
};
