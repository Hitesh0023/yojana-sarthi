import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const BUNDLE_GZ_PATH = path.join(process.cwd(), 'lib', 'schemes_bundle.json.gz');
const CHUNKS_FALLBACK_PATH = path.join(process.cwd(), 'data', 'embeddings', 'chunks_metadata.json');

let cachedRawSchemes = null;
let cachedApiSchemes = null;

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  ndash: '–',
  mdash: '—',
};

function decodeEntitiesOnce(str) {
  return str.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? full;
  });
}

/**
 * Clean HTML tags, double-encoded HTML entities, and markdown markers from scheme text.
 */
export function cleanText(text) {
  if (!text) return '';
  let s = decodeEntitiesOnce(decodeEntitiesOnce(String(text)));
  s = s.replace(/<br\s*\/?>/gi, ' ');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  s = s.replace(/^\s*#{1,6}\s*/gm, '');
  s = s.replace(/\s+#{1,6}\s+/g, ' ');
  s = s.replace(/^\s*>\s*/gm, '');
  s = s.replace(/\s+>\s+/g, ' — ');
  s = s.replace(/^\s*[-*•]\s+/gm, '');
  s = s.replace(/\*\*|__|\*/g, '');
  return s.replace(/\s+/g, ' ').trim();
}

export function truncateText(text, limit = 280) {
  const cleaned = cleanText(text);
  if (cleaned.length <= limit) return cleaned;
  const sliced = cleaned.slice(0, limit);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > limit * 0.6 ? sliced.slice(0, lastSpace) : sliced) + '...';
}

function extractUrl(sections = {}, sourceUrl = '') {
  const candidates = [sections['Application URL'] || '', sourceUrl || ''];
  for (const candidate of candidates) {
    const match = String(candidate).match(/https?:\/\/[^\s)\]>"]+/);
    if (match) return match[0].replace(/[.,;]+$/, '');
  }
  return '';
}

function buildRawSchemesFromChunks(chunks) {
  const unique = new Map();
  for (const c of chunks) {
    const title = c.title;
    if (!title) continue;
    if (!unique.has(title)) {
      const metadata = c.metadata || {};
      const categories = Array.isArray(metadata.categories) && metadata.categories.length
        ? metadata.categories
        : ['Other'];
      unique.set(title, {
        id: c.slug || title.toLowerCase().replace(/\s+/g, '-'),
        name: title,
        category: categories[0] || 'Other',
        level: metadata.level || 'State',
        source_url: metadata.source_url || '',
        tags: Array.isArray(metadata.tags) ? metadata.tags : [],
        beneficiaries: Array.isArray(metadata.beneficiaries) ? metadata.beneficiaries : [],
        department: metadata.department || '',
        sections: {},
      });
    }
    if (c.section && c.text) {
      unique.get(title).sections[c.section] = c.text;
    }
  }
  return Array.from(unique.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function loadRawSchemes() {
  if (cachedRawSchemes) return cachedRawSchemes;

  if (fs.existsSync(BUNDLE_GZ_PATH)) {
    const gz = fs.readFileSync(BUNDLE_GZ_PATH);
    const json = zlib.gunzipSync(gz).toString('utf8');
    cachedRawSchemes = JSON.parse(json);
    return cachedRawSchemes;
  }

  if (fs.existsSync(CHUNKS_FALLBACK_PATH)) {
    const raw = fs.readFileSync(CHUNKS_FALLBACK_PATH, 'utf8');
    cachedRawSchemes = buildRawSchemesFromChunks(JSON.parse(raw));
    return cachedRawSchemes;
  }

  return [];
}

function normalizeSchemeForApi(raw) {
  const sections = raw.sections || {};
  const sourceUrl = raw.source_url || '';
  const applicationUrl = extractUrl(sections, sourceUrl);

  const benefitsRaw = sections['Benefits'] || '';
  const eligibilityRaw = sections['Eligibility'] || '';
  const descRaw = sections['Brief Description'] || sections['Description'] || '';
  const docsRaw = sections['Documents Required'] || '';
  const appRaw = sections['Application Process'] || '';

  const cleanBenefits = cleanText(benefitsRaw);
  const cleanEligibility = cleanText(eligibilityRaw);
  const cleanDesc = cleanText(descRaw);
  const cleanApp = cleanText(appRaw);

  let benefit = 'Financial Assistance / Subsidy';
  let benefitAmount = 5000;
  let details = cleanDesc || 'Click Apply or refer to official department portal.';

  if (cleanBenefits) {
    benefit = cleanBenefits.length > 120 ? cleanBenefits.slice(0, 120) + '...' : cleanBenefits;
    details = cleanBenefits.length > 420 ? cleanBenefits.slice(0, 420) + '...' : cleanBenefits;
    const amtMatch = cleanBenefits.match(/(?:₹|Rs\.?)\s*([\d,]+)/);
    if (amtMatch && amtMatch[1]) {
      const parsed = parseInt(amtMatch[1].replace(/,/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > 0) benefitAmount = parsed;
    }
  }

  let eligibility = 'Resident of Maharashtra meeting scheme criteria.';
  let ageMin = 18;
  let ageMax = 65;

  if (cleanEligibility) {
    eligibility = cleanEligibility.length > 150 ? cleanEligibility.slice(0, 150) + '...' : cleanEligibility;
    const lowerElig = cleanEligibility.toLowerCase();
    const ageRange = lowerElig.match(/(\d+)\s*(?:to|-)\s*(\d+)\s*years/);
    if (ageRange) {
      ageMin = parseInt(ageRange[1], 10);
      ageMax = parseInt(ageRange[2], 10);
    } else {
      const ageMinMatch = lowerElig.match(/age\s*(?:above|of|at least)\s*(\d+)/);
      if (ageMinMatch) ageMin = parseInt(ageMinMatch[1], 10);
    }
  }

  let documents = ['Aadhaar Card', 'Income Certificate', 'Residence Certificate'];
  if (docsRaw) {
    const parsedDocs = docsRaw
      .split('\n')
      .map((line) => cleanText(line))
      .filter((line) => line.length > 0 && line.length < 80);
    if (parsedDocs.length > 0) documents = parsedDocs.slice(0, 6);
  }

  const applicationProcess = cleanApp
    ? (cleanApp.length > 260 ? cleanApp.slice(0, 260) + '...' : cleanApp)
    : 'Visit the official MyScheme or department portal for application instructions.';

  return {
    id: raw.id,
    name: raw.name,
    category: raw.category || 'Other',
    level: raw.level || 'State',
    source_url: sourceUrl,
    application_url: applicationUrl,
    application_process: applicationProcess,
    benefit,
    benefit_amount: benefitAmount,
    eligibility,
    age_min: ageMin,
    age_max: ageMax,
    income_max: 800000,
    occupation: 'All',
    category_target: 'All',
    priority: 'Medium',
    documents,
    details,
    // Compact cleaned sections keep GET /api/schemes/ well under Vercel's 4.5 MB limit
    // while giving Student Scholarship Finder full keyword coverage.
    sections: {
      'Brief Description': cleanDesc.slice(0, 320),
      Benefits: cleanBenefits.slice(0, 340),
      Eligibility: cleanEligibility.slice(0, 480),
    },
  };
}

/**
 * Return all schemes normalized for /api/schemes/ and /api/schemes/compare.
 */
export function getSchemesList() {
  if (cachedApiSchemes) return cachedApiSchemes;
  const raw = loadRawSchemes();
  cachedApiSchemes = raw.map(normalizeSchemeForApi);
  return cachedApiSchemes;
}

/**
 * Parse demographic hints embedded by Landing, AIAssistant, or VoiceInterface queries.
 */
export function extractProfileFromQuery(query = '') {
  const grab = (regex, fallback = 'Not specified') => {
    const match = query.match(regex);
    if (!match || !match[1]) return fallback;
    const val = match[1].replace(/[\],.;\r]+$/, '').trim();
    if (!val || /^(all|n\/a|information not available)$/i.test(val)) return fallback;
    return val;
  };

  return {
    state: grab(/State:\s*([^\n,\]]+)/i, 'Maharashtra'),
    district: grab(/District:\s*([^\n,\]]+)/i),
    age: grab(/Age[:\s]+(\d{1,3}(?:\s*years?\s*old)?|[^\n,\]]+)/i),
    gender: grab(/Gender:\s*([^\n,\]]+)/i),
    occupation: grab(/Occupation:\s*([^\n,\]]+)/i),
    category: grab(/Category:\s*([^\n,\]]+)/i),
    annual_income: grab(/(?:Annual\s+)?Income[:\s]+((?:Rs\.?|₹)?\s*[\d.,]+(?:\s*lakhs?)?|[^\n,\]]+)/i),
    education: 'Not specified',
    disability: 'Not specified',
    marital_status: 'Not specified',
    farmer_type: 'Not specified',
    other_attributes: [],
  };
}

const SYNONYMS = {
  farmer: ['farmer', 'krishi', 'krushi', 'kisan', 'shetkari', 'agriculture', 'crop', 'irrigation', 'pashudhan', 'dairy', 'mahadbt'],
  student: ['student', 'scholarship', 'freeship', 'matric', 'fellowship', 'hostel', 'tuition', 'education', 'college', 'degree'],
  women: ['women', 'woman', 'mahila', 'girl', 'girls', 'female', 'ladki', 'widow', 'maternity'],
  health: ['health', 'medical', 'hospital', 'ayushman', 'insurance', 'mjpjay', 'treatment', 'disease'],
  business: ['entrepreneur', 'business', 'loan', 'mudra', 'msme', 'startup', 'enterprise', 'self-employed', 'udyam', 'subsidy'],
  housing: ['housing', 'awas', 'house', 'home', 'shelter', 'gharkul', 'ramai', 'shabari', 'modi'],
  senior: ['senior', 'old age', 'elderly', 'pension', 'shravanbal', 'vridha', 'disability', 'divyang'],
};

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'please',
  'provide', 'list', 'government', 'schemes', 'scheme', 'citizen', 'eligible',
  'along', 'reasons', 'eligibility', 'ineligibility', 'also', 'extract',
  'parameters', 'query', 'profile', 'context', 'information', 'available',
  'not', 'specified', 'annual', 'income', 'occupation', 'category', 'gender',
  'age', 'state', 'all', 'what', 'which', 'how', 'are', 'can', 'get',
]);

function parseNumericIncome(rawIncome) {
  if (!rawIncome || rawIncome === 'Not specified') return null;
  const cleaned = String(rawIncome).replace(/[,₹Rs.\s]/gi, '');
  const lakhMatch = String(rawIncome).match(/([\d.]+)\s*lakhs?/i);
  if (lakhMatch) return parseFloat(lakhMatch[1]) * 100000;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseNumericAge(rawAge) {
  if (!rawAge || rawAge === 'Not specified') return null;
  const m = String(rawAge).match(/\d{1,3}/);
  return m ? parseInt(m[0], 10) : null;
}

function evaluateSchemeEligibility(raw, profile, lowerCombined) {
  const passed = [];
  const failed = [];
  const age = parseNumericAge(profile.age);
  const income = parseNumericIncome(profile.annual_income);
  const gender = (profile.gender || '').toLowerCase();
  const occupation = (profile.occupation || '').toLowerCase();
  const category = (profile.category || '').toLowerCase();

  const eligText = cleanText(raw.sections?.['Eligibility'] || '');
  const lowerElig = eligText.toLowerCase();

  // 1. Level/State relevance
  if ((raw.level || '').toLowerCase().includes('central')) {
    passed.push('Central Government scheme applicable across Maharashtra.');
  } else {
    passed.push('Maharashtra State welfare scheme matching state residency.');
  }

  // 2. Age range check
  if (age !== null) {
    const rangeMatch = lowerElig.match(/\b(\d{1,2})\s*(?:to|-)\s*(\d{1,2})\s*years\b/);
    const minMatch = lowerElig.match(/\b(?:minimum age|age(?:\s+should\s+be)?\s*(?:above|at least|>=?)|at least)\s*(\d{1,2})\s*years?\b/);
    const maxMatch = lowerElig.match(/\b(?:maximum age|below|under|up\s*to)\s*(\d{1,2})\s*years\b/);

    if (rangeMatch) {
      const lo = parseInt(rangeMatch[1], 10);
      const hi = parseInt(rangeMatch[2], 10);
      if (age < lo || age > hi) {
        failed.push(`Applicant age (${age}) is outside the typical ${lo}–${hi} years bracket.`);
      } else {
        passed.push(`Age ${age} falls within the eligible ${lo}–${hi} years range.`);
      }
    } else if (minMatch && age < parseInt(minMatch[1], 10)) {
      failed.push(`Minimum required age appears to be ${minMatch[1]} years (applicant age: ${age}).`);
    } else if (maxMatch && age > parseInt(maxMatch[1], 10)) {
      failed.push(`Maximum age limit appears to be ${maxMatch[1]} years (applicant age: ${age}).`);
    }
  }

  // 3. Income check
  if (income !== null) {
    const lakhCap = lowerElig.match(/(?:below|under|less than|not exceed|up\s*to|<=?)\s*(?:₹|rs\.?)?\s*([\d.]+)\s*lakhs?/);
    const numCap = lowerElig.match(/(?:below|under|less than|not exceed|up\s*to|<=?)\s*(?:₹|rs\.?)?\s*([\d,]{5,9})/);
    let cap = null;
    if (lakhCap) cap = parseFloat(lakhCap[1]) * 100000;
    else if (numCap) cap = parseInt(numCap[1].replace(/,/g, ''), 10);

    if (cap && Number.isFinite(cap)) {
      if (income > cap) {
        failed.push(`Reported income (₹${income.toLocaleString('en-IN')}) exceeds scheme ceiling (₹${cap.toLocaleString('en-IN')}).`);
      } else {
        passed.push(`Reported income (₹${income.toLocaleString('en-IN')}) is within the ₹${cap.toLocaleString('en-IN')} ceiling.`);
      }
    }
  }

  // 4. Gender check (avoid matching Male to strict Women/Girl-only schemes)
  const isWomenOnly = /\b(female|woman|women|girl child|widow|mahila)\b/.test(lowerElig) &&
    !/\b(male and female|both male and female|men and women|irrespective of gender)\b/.test(lowerElig);
  if (gender === 'male' && isWomenOnly) {
    failed.push('Scheme is primarily targeted at women / girl beneficiaries.');
  }

  // 5. Category & occupation positive signal
  if (category && category !== 'not specified' && lowerCombined.includes(category)) {
    passed.push(`Matches ${profile.category} category criteria.`);
  }
  if (occupation && occupation !== 'not specified' && lowerCombined.includes(occupation)) {
    passed.push(`Targeted for ${profile.occupation} applicants.`);
  }

  return { passed, failed };
}

/**
 * Search and rank schemes using semantic keyword expansion and demographic evaluation.
 */
export function searchAndEvaluateSchemes(query = '') {
  const rawSchemes = loadRawSchemes();
  const profile = extractProfileFromQuery(query);

  // Strip the trailing template boilerplate so query keywords carry accurate weight
  const mainPart = query.split(/Please provide a list of government schemes/i)[0] || query;
  const rawTokens = mainPart
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));

  const expandedTerms = new Set(rawTokens);
  for (const token of rawTokens) {
    for (const [key, list] of Object.entries(SYNONYMS)) {
      if (token === key || list.includes(token)) {
        list.forEach((syn) => expandedTerms.add(syn));
      }
    }
  }
  if (profile.occupation && profile.occupation !== 'Not specified') {
    expandedTerms.add(profile.occupation.toLowerCase());
  }
  if (profile.category && profile.category !== 'Not specified') {
    expandedTerms.add(profile.category.toLowerCase());
  }

  const scored = rawSchemes.map((raw) => {
    const titleLower = (raw.name || '').toLowerCase();
    const catLower = (raw.category || '').toLowerCase();
    const tagsLower = (raw.tags || []).join(' ').toLowerCase();
    const benLower = (raw.beneficiaries || []).join(' ').toLowerCase();
    const sectionsText = cleanText(
      [
        raw.sections?.['Brief Description'] || '',
        raw.sections?.['Benefits'] || '',
        raw.sections?.['Eligibility'] || '',
      ].join(' ')
    ).toLowerCase();

    let score = 0;
    for (const term of expandedTerms) {
      const isCore = rawTokens.includes(term);
      const mult = isCore ? 2 : 1;
      if (titleLower.includes(term)) score += 12 * mult;
      if (catLower.includes(term) || tagsLower.includes(term)) score += 7 * mult;
      if (benLower.includes(term)) score += 5 * mult;
      if (sectionsText.includes(term)) score += 2 * mult;
    }

    if ((raw.level || '').toLowerCase().includes('state')) {
      score += 1.5;
    }

    return { raw, score, combinedText: `${titleLower} ${catLower} ${tagsLower} ${sectionsText}` };
  });

  scored.sort((a, b) => b.score - a.score);
  const topCandidates = scored.slice(0, 12);

  const eligible = [];
  const ineligible = [];
  const sources = [];

  for (const item of topCandidates) {
    const { raw, score, combinedText } = item;
    if (score <= 1.5 && eligible.length >= 4) break;

    const { passed, failed } = evaluateSchemeEligibility(raw, profile, combinedText);
    const officialUrl = extractUrl(raw.sections, raw.source_url) || 'Information not available.';
    const schemeCard = {
      scheme_name: raw.name,
      schemeCategory: raw.category || 'General Welfare',
      level: raw.level || 'State',
      details: truncateText(
        raw.sections?.['Brief Description'] || raw.sections?.['Benefits'] || 'Refer to official department portal for complete details.',
        300
      ),
      benefits: truncateText(raw.sections?.['Benefits'] || 'Refer to official scheme guidelines.', 320),
      eligibility: truncateText(raw.sections?.['Eligibility'] || 'Refer to official scheme eligibility criteria.', 320),
      documents: truncateText(
        raw.sections?.['Documents Required'] || 'Aadhaar Card, Income Certificate, Residence Proof (check Document Advisor).',
        260
      ),
      application: truncateText(raw.sections?.['Application Process'] || 'Apply through the official portal or nearest Maha-e-Seva Kendra.', 320),
      official_website: officialUrl,
    };

    if (failed.length > 0 && ineligible.length < 4) {
      ineligible.push({
        ...schemeCard,
        failed_reasons: failed,
        passed_reasons: passed,
      });
    } else if (eligible.length < 6) {
      eligible.push({
        ...schemeCard,
        passed_reasons: passed.length ? passed : ['Matches your search criteria in the Maharashtra scheme index.'],
      });
    }

    sources.push({
      title: raw.name,
      department: raw.department || null,
      level: raw.level || 'State',
      beneficiaries: raw.beneficiaries || [],
      categories: raw.category ? [raw.category] : [],
      score: Number(score.toFixed(2)),
    });
  }

  return {
    citizen_profile: profile,
    eligible,
    ineligible,
    query,
    total_schemes: rawSchemes.length,
    sources: sources.slice(0, 8),
  };
}

export function buildMarkdownSummary(eligible = [], note = null) {
  const lines = [];
  if (eligible.length > 0) {
    lines.push(`Here are **${eligible.length} matching government schemes** for your query:\n`);
    eligible.slice(0, 5).forEach((sch, idx) => {
      lines.push(`### ${idx + 1}. ${sch.scheme_name || 'Scheme'}`);
      lines.push(`- **Category:** ${sch.schemeCategory || 'General Welfare'} (${sch.level || 'State'})`);
      if (sch.benefits) lines.push(`- **Benefits:** ${truncateText(sch.benefits, 180)}`);
      if (sch.eligibility) lines.push(`- **Eligibility:** ${truncateText(sch.eligibility, 160)}`);
      if (sch.official_website && sch.official_website.startsWith('http')) {
        lines.push(`- **Portal:** [Official Website](${sch.official_website})`);
      }
      lines.push('');
    });
  } else {
    lines.push("I couldn't find matching schemes for your query. Try terms like farmer, student, scholarship, health, or women welfare.");
  }

  if (note) {
    lines.push('---');
    lines.push(`*${note}*`);
  }
  return lines.join('\n').trim();
}
