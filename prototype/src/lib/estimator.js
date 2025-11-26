/**
 * AI odhad ceny nemovitosti pomocí Claude AI
 */
const CLAUDE_API_KEY = process.env.CLAUDE_AI_API_KEY || '';

const CITY_FACTORS = {
  praha: 95000,
  brno: 65000,
  ostrava: 42000,
  plzen: 52000,
  liberec: 48000,
};

const PROPERTY_TYPE_FACTORS = {
  apartment: 1,
  house: 1.15,
  cottage: 0.85,
};

const CONDITION_FACTORS = {
  new: 1.1,
  renovated: 1.05,
  standard: 1,
  to_renovate: 0.85,
};

export async function estimateValue(property, signalOverrides = {}) {
  // Pokud máme Claude API klíč, použijeme AI, jinak fallback na deterministický algoritmus
  if (CLAUDE_API_KEY) {
    try {
      return await estimateWithAI(property, signalOverrides);
    } catch (error) {
      console.error('Claude AI error, using fallback:', error);
      return fallbackEstimate(property, signalOverrides);
    }
  }
  
  return fallbackEstimate(property, signalOverrides);
}

async function estimateWithAI(property, signalOverrides) {
  const prompt = createPrompt(property);
  
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CLAUDE_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }

  const data = await response.json();
  const content = data.content[0].text;
  
  // Parsování odpovědi z Claude AI
  // Očekáváme JSON odpověď s valuation, pricePerSqm, confidence, breakdown
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const aiResult = JSON.parse(jsonMatch[0]);
      return {
        valuation: aiResult.valuation || fallbackEstimate(property, signalOverrides).valuation,
        pricePerSqm: aiResult.pricePerSqm || 0,
        breakdown: aiResult.breakdown || {},
        confidence: aiResult.confidence || 0.75,
        aiExplanation: aiResult.explanation || content,
        source: 'claude-ai',
      };
    }
  } catch (parseError) {
    console.warn('Failed to parse Claude response, using fallback');
  }

  // Pokud se nepodařilo parsovat, použijeme fallback
  return fallbackEstimate(property, signalOverrides);
}

function createPrompt(property) {
  const city = property.city || 'neznámé město';
  const type = property.type === 'apartment' ? 'byt' : property.type === 'house' ? 'dům' : 'chata';
  const condition = property.condition === 'new' ? 'novostavba' : 
                   property.condition === 'renovated' ? 'po rekonstrukci' :
                   property.condition === 'to_renovate' ? 'před rekonstrukcí' : 'standardní stav';
  
  return `Jsi expert na odhad ceny nemovitostí v České republice. Odhadni tržní hodnotu této nemovitosti:

Lokace: ${property.address || 'Neznámá adresa'}, ${city}
Typ: ${type}
Podlahová plocha: ${property.floorArea} m²
Počet místností: ${property.rooms || 'neuvedeno'}
Stav: ${condition}
Rok výstavby: ${property.yearBuilt || 'neuvedeno'}
Parkování: ${property.parking === 'private' ? 'vlastní' : property.parking === 'shared' ? 'veřejné' : 'není'}

Vrať odpověď jako JSON objekt s těmito poli:
{
  "valuation": <odhadovaná cena v Kč jako číslo>,
  "pricePerSqm": <cena za m² v Kč>,
  "confidence": <důvěra 0-1>,
  "breakdown": {
    "basePerSqm": <základní cena za m²>,
    "locationFactor": <faktor lokace>,
    "conditionFactor": <faktor stavu>,
    "otherFactors": <další faktory>
  },
  "explanation": "<stručné vysvětlení odhadu>"
}

Použij aktuální tržní ceny v ČR (2024).`;
}

function fallbackEstimate(property, signalOverrides) {
  const cityKey = (property.city || '').toLowerCase();
  const basePerSqm = CITY_FACTORS[cityKey] || 45000;
  const propertyFactor = PROPERTY_TYPE_FACTORS[property.type] || 1;
  const conditionFactor = CONDITION_FACTORS[property.condition] || 1;
  const area = Number(property.floorArea) || 0;

  const marketMultiplier = signalOverrides.marketStress ?? 1;
  const liquidityFactor = property.hasElevator || property.garden ? 1.02 : 0.98;
  const parkingFactor = property.parking === 'private' ? 1.04 : property.parking === 'shared' ? 1.01 : 0.97;

  const raw = area * basePerSqm * propertyFactor * conditionFactor * marketMultiplier * liquidityFactor * parkingFactor;

  const agePenalty = property.yearBuilt && property.yearBuilt < 1980 ? 0.95 : 1;
  const bedroomBoost = property.rooms > 3 ? 1.03 : 1;

  const valuation = Math.round(raw * agePenalty * bedroomBoost);

  return {
    valuation,
    pricePerSqm: Math.round(valuation / Math.max(area, 1)),
    breakdown: {
      basePerSqm,
      propertyFactor,
      conditionFactor,
      liquidityFactor,
      parkingFactor,
      marketMultiplier,
      area,
    },
    confidence: computeConfidence(property, signalOverrides),
    source: 'fallback-algorithm',
  };
}

function computeConfidence(property, signalOverrides) {
  let score = 0.5;
  if (property.floorArea) score += 0.1;
  if (property.rooms) score += 0.1;
  if (property.yearBuilt) score += 0.05;
  if (signalOverrides.comps) score += 0.05;
  if (property.condition && property.condition !== 'to_renovate') score += 0.05;
  return Math.min(0.95, score);
}
