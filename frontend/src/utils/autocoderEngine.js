/**
 * Client-Side AI Autocoder & Medical Terminology Matcher Engine
 */

// Medical synonym & normalization dictionary
const SYNONYMS = {
  'ca': 'carcinoma',
  'cancer': 'carcinoma',
  'nsclc': 'non-small cell lung carcinoma',
  'sclc': 'small cell lung carcinoma',
  'hcc': 'hepatocellular carcinoma',
  'all': 'acute lymphoblastic leukemia',
  'aml': 'acute myeloid leukemia',
  'infilt': 'infiltrating',
  'infiltrative': 'infiltrating',
  'prostatic': 'prostate',
  'cervical': 'cervix',
  'pap': 'papillary',
  'dx': 'diagnosis',
  'malig': 'malignant',
  'malignancy': 'malignant'
};

// Normalize clinical phrase into comparable tokens
export function normalizePhrase(text) {
  if (!text) return [];
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();

  const words = cleaned.split(/\s+/).filter(Boolean);
  return words.map(w => SYNONYMS[w] || w);
}

// Calculate token overlap and Jaccard similarity
export function calculateSimilarity(sourceText, targetText, targetTags = []) {
  const srcTokens = new Set(normalizePhrase(sourceText));
  const targetTokens = new Set([
    ...normalizePhrase(targetText),
    ...targetTags.flatMap(t => normalizePhrase(t))
  ]);

  if (srcTokens.size === 0 || targetTokens.size === 0) return 0;

  let matches = 0;
  for (const token of srcTokens) {
    if (targetTokens.has(token)) {
      matches += 1;
    } else {
      // Partial prefix check for medical stems (e.g. lympho -> lymphoblastic)
      for (const tTarget of targetTokens) {
        if (tTarget.length > 4 && token.length > 4 && (tTarget.startsWith(token) || token.startsWith(tTarget))) {
          matches += 0.8;
          break;
        }
      }
    }
  }

  const union = new Set([...srcTokens, ...targetTokens]).size;
  // Weight recall higher for medical terms (if the key organs/types match)
  const precision = matches / srcTokens.size;
  const jaccard = matches / union;

  return Math.min(1, precision * 0.7 + jaccard * 0.3);
}

/**
 * Run Autocoder across standard FHIR CodeSystem
 */
export function runAutocoder(localTerm, fhirStandards) {
  const candidates = fhirStandards.map(std => {
    const scoreDisplay = calculateSimilarity(localTerm, std.display, [std.category, std.snomedDisplay, std.icdo3Display]);
    const scoreICDO3 = calculateSimilarity(localTerm, std.icdo3Display || '', [std.display]);
    const scoreSnomed = calculateSimilarity(localTerm, std.snomedDisplay || '', [std.display]);

    const bestScore = Math.max(scoreDisplay, scoreICDO3, scoreSnomed);

    return {
      fhirStandard: std,
      confidence: Math.round(bestScore * 100)
    };
  });

  // Sort descending by confidence
  candidates.sort((a, b) => b.confidence - a.confidence);

  const topMatch = candidates[0];

  let status = 'UNMATCHED';
  if (topMatch && topMatch.confidence >= 65) {
    status = 'HIGH_CONFIDENCE';
  } else if (topMatch && topMatch.confidence >= 35) {
    status = 'NEEDS_REVIEW';
  }

  return {
    topMatch: topMatch.confidence >= 35 ? topMatch : null,
    alternativeCandidates: candidates.slice(1, 4),
    status,
    initialConfidence: topMatch ? topMatch.confidence : 0
  };
}
