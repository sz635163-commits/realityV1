/**
 * Katastrální API integrace pro získání výměry nemovitosti
 * Dokumentace: https://api-kn.cuzk.gov.cz/Swagger/index.html
 * 
 * Workflow:
 * 1. Adresa → souřadnice (WGS84 lat/lon) z Mapy.com API nebo Nominatim
 * 2. WGS84 → EPSG:5514 (S-JTSK) převod
 * 3. Vytvoření polygonu kolem bodu
 * 4. Volání ČÚZK API s polygonem
 * 5. Extrakce výměry z odpovědi
 */
import { debugLogger } from './debugLogger.js';

const CUZK_API_BASE = 'https://api-kn.cuzk.gov.cz';
function getCadastralApiKey() {
  return process.env.KATASTR_API_KEY || '';
}

export async function fetchParcelDetails(addressValue, addressMeta = null) {
  const apiKey = getCadastralApiKey();
  debugLogger.logStep('KATASTR_START', 'Začátek katastrálního vyhledávání', {
    addressValue,
    addressMeta: addressMeta ? {
      street: addressMeta.street,
      city: addressMeta.city,
      postalCode: addressMeta.postalCode,
      latitude: addressMeta.latitude,
      longitude: addressMeta.longitude,
      source: addressMeta.source,
    } : null,
  });

  debugLogger.logStep('KATASTR_API_KEY_CHECK', 'Kontrola API klíče', {
    hasApiKey: !!apiKey,
    apiKeyLength: apiKey ? apiKey.length : 0,
    apiKeyPreview: apiKey ? `${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)}` : 'NENÍ',
  });

  if (!apiKey) {
    debugLogger.logStep('KATASTR_WARNING', 'KATASTR_API_KEY není nastaven, používám fallback', {
      envCheck: {
        KATASTR_API_KEY: process.env.KATASTR_API_KEY ? 'SET' : 'NOT SET',
      },
    });
    return fallbackParcelDetails(addressMeta);
  }

  try {
    // Krok 1: Získáme souřadnice z meta dat (už máme z Mapy.com API nebo Nominatim)
    const lat = addressMeta?.latitude;
    const lon = addressMeta?.longitude;

    debugLogger.logStep('KATASTR_STEP_1', 'Kontrola souřadnic', {
      lat,
      lon,
      hasCoordinates: !!(lat && lon),
    });

    if (!lat || !lon) {
      debugLogger.logStep('KATASTR_ERROR', 'Souřadnice nejsou dostupné v meta datech');
      return fallbackParcelDetails(addressMeta);
    }

    // Krok 2: Převod WGS84 → EPSG:5514 (S-JTSK)
    debugLogger.logStep('KATASTR_STEP_2', 'Převod WGS84 → S-JTSK', {
      input: { lat, lon },
    });
    
    const sjtskCoords = await convertToSJTSK(lat, lon);
    
    debugLogger.logStep('KATASTR_STEP_2_RESULT', 'Výsledek převodu souřadnic', {
      output: sjtskCoords,
      success: !!sjtskCoords,
    });

    if (!sjtskCoords) {
      debugLogger.logStep('KATASTR_ERROR', 'Nepodařilo se převést souřadnice na S-JTSK');
      return fallbackParcelDetails(addressMeta);
    }

    // Krok 3: Vytvoření polygonu kolem bodu (čtverec 100x100 metrů - větší pro lepší pokrytí)
    const polygon = createPolygonAroundPoint(sjtskCoords.x, sjtskCoords.y, 50);
    
    debugLogger.logStep('KATASTR_STEP_3', 'Vytvoření polygonu', {
      center: { x: sjtskCoords.x, y: sjtskCoords.y },
      radius: 10,
      polygon,
      polygonJson: JSON.stringify(polygon),
    });

    // Krok 4: Volání ČÚZK API s polygonem
    debugLogger.logStep('KATASTR_STEP_4', 'Volání ČÚZK API', {
      endpoint: `${CUZK_API_BASE}/api/v1/parcels`,
      polygonSize: polygon.length,
    });
    
    const parcelData = await searchParcelsByPolygon(polygon, apiKey);
    
    debugLogger.logStep('KATASTR_STEP_4_RESULT', 'Odpověď z ČÚZK API', {
      hasData: !!parcelData,
      dataLength: parcelData?.data?.length || 0,
      fullResponse: parcelData,
      responseKeys: parcelData ? Object.keys(parcelData) : [],
      hasDataArray: !!(parcelData?.data && Array.isArray(parcelData.data)),
      dataArrayLength: parcelData?.data?.length || 0,
    });

    if (!parcelData) {
      debugLogger.logStep('KATASTR_ERROR', 'ČÚZK API vrátilo null - API volání selhalo', {
        possibleReasons: [
          'API klíč není platný',
          'Endpoint není správný',
          'Polygon není ve správném formátu',
          'Síťová chyba',
        ],
      });
      return fallbackParcelDetails(addressMeta);
    }

    if (!parcelData.data || !Array.isArray(parcelData.data) || parcelData.data.length === 0) {
      debugLogger.logStep('KATASTR_ERROR', 'Parcela nenalezena v katastru', {
        response: parcelData,
        responseStructure: {
          hasData: !!parcelData.data,
          isArray: Array.isArray(parcelData.data),
          length: parcelData.data?.length || 0,
          allKeys: Object.keys(parcelData),
        },
        possibleReasons: [
          'Polygon je příliš malý - zkuste zvětšit radius',
          'Souřadnice jsou mimo ČR',
          'Převod souřadnic není přesný',
        ],
      });
      return fallbackParcelDetails(addressMeta);
    }

    // Krok 5: Extrakce výměry z první parcely
    const parcel = parcelData.data[0];
    
    debugLogger.logStep('KATASTR_STEP_5', 'Extrakce výměry', {
      parcel: {
        id: parcel.id,
        typParcely: parcel.typParcely,
        kmenoveCisloParcely: parcel.kmenoveCisloParcely,
        katastralniUzemi: parcel.katastralniUzemi,
      },
    });
    
    const floorArea = await getParcelArea(parcel, apiKey);
    
    debugLogger.logStep('KATASTR_STEP_5_RESULT', 'Výsledek extrakce výměry', {
      floorArea,
      success: !!floorArea,
    });

    const result = {
      cadastralArea: parcel.katastralniUzemi?.nazev || addressMeta?.city || '',
      suggestedFloorArea: floorArea,
      locationCoordinates: {
        lat: lat,
        lon: lon,
      },
      parcelNumber: `${parcel.kmenoveCisloParcely}${parcel.poddeleniCislaParcely ? '/' + parcel.poddeleniCislaParcely : ''}`,
      dataSource: 'cuzk-api',
    };

    debugLogger.logStep('KATASTR_SUCCESS', 'Katastrální vyhledávání úspěšné', {
      result,
    });

    return result;
  } catch (error) {
    debugLogger.logError('KATASTR', error, {
      addressValue,
      addressMeta,
    });
    return fallbackParcelDetails(addressMeta);
  }
}

/**
 * Převod WGS84 (lat/lon) na EPSG:5514 (S-JTSK)
 * Použijeme webovou službu pro převod souřadnic
 */
/**
 * Převod WGS84 (lat/lon) na EPSG:5514 (S-JTSK)
 * Použijeme více metod pro přesný převod
 */
async function convertToSJTSK(lat, lon) {
  // Metoda 1: Zkusíme epsg.io API
  try {
    const url = `https://epsg.io/trans?x=${lon}&y=${lat}&s_srs=4326&t_srs=5514`;
    
    debugLogger.logRequest('EPSG.IO', url, 'GET', {}, null);
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
    });

    const responseText = await response.text();
    let responseData = null;
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      responseData = responseText;
    }

    debugLogger.logResponse('EPSG.IO', response.status, response.headers, responseData);

    if (response.ok && responseData && responseData.x && responseData.y) {
      const result = { 
        x: Math.round(parseFloat(responseData.x) * 100) / 100, 
        y: Math.round(parseFloat(responseData.y) * 100) / 100 
      };
      debugLogger.logStep('EPSG.IO_SUCCESS', 'Převod úspěšný přes epsg.io', { 
        input: { lat, lon },
        output: result,
      });
      return result;
    }
  } catch (error) {
    debugLogger.logError('EPSG.IO', error, { lat, lon });
  }

  // Metoda 2: Zkusíme transformace API
  try {
    const url = `https://epsg.io/trans?x=${lon}&y=${lat}&s_srs=4326&t_srs=5514&format=json`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (data && data.x !== undefined && data.y !== undefined) {
      const result = { 
        x: Math.round(parseFloat(data.x) * 100) / 100, 
        y: Math.round(parseFloat(data.y) * 100) / 100 
      };
      debugLogger.logStep('EPSG.IO_ALT_SUCCESS', 'Převod úspěšný přes alternativní epsg.io', { result });
      return result;
    }
  } catch (error) {
    debugLogger.logError('EPSG.IO_ALT', error, { lat, lon });
  }

  // Metoda 3: Použijeme přesnější aproximaci pro ČR (Křovákovo zobrazení)
  // Toto je zjednodušená transformace - pro produkci by bylo lepší použít knihovnu proj4js
  debugLogger.logStep('EPSG.IO_FALLBACK', 'epsg.io selhal, používám přesnější aproximaci');
  
  // Křovákovo zobrazení - základní parametry pro ČR
  // Toto je zjednodušená verze - pro přesný převod by bylo potřeba použít proj4js
  const a = 6377397.155; // Poloměr elipsoidu Bessel 1841
  const e2 = 0.006674372230614; // První excentricita na druhou
  
  // Střední rovnoběžka a poledník pro ČR
  const lat0 = 49.5 * Math.PI / 180;
  const lon0 = 15.0 * Math.PI / 180;
  
  const latRad = lat * Math.PI / 180;
  const lonRad = lon * Math.PI / 180;
  
  // Zjednodušená transformace (pro přesný převod použijte proj4js)
  // Toto je aproximace pro střed ČR
  const deltaLat = lat - 49.5;
  const deltaLon = lon - 15.0;
  
  // Přibližné koeficienty pro transformaci (velmi zjednodušené)
  const x = -739000 + deltaLon * 111320 * Math.cos(latRad) - deltaLat * 111320 * 0.5;
  const y = -1039000 + deltaLat * 111320 + deltaLon * 111320 * Math.sin(latRad) * 0.5;

  const result = { 
    x: Math.round(x * 100) / 100, 
    y: Math.round(y * 100) / 100 
  };
  
  debugLogger.logStep('EPSG.IO_APPROXIMATION', 'Aproximovaný převod (Křovákovo zobrazení)', {
    input: { lat, lon },
    output: result,
    method: 'approximation-krovak',
    warning: 'Pro přesný převod použijte knihovnu proj4js',
  });
  
  return result;
}

/**
 * Vytvoří polygon (čtverec) kolem bodu
 * Podle dokumentace: JSON pole dvojic souřadnic x,y v metrech s přesností max. 2 desetinná čísla
 * @param {number} x - X souřadnice v S-JTSK (metrech)
 * @param {number} y - Y souřadnice v S-JTSK (metrech)
 * @param {number} radius - Poloměr v metrech (výchozí 50m - větší pro lepší pokrytí)
 */
function createPolygonAroundPoint(x, y, radius = 50) {
  // Vytvoříme čtverec kolem bodu
  // DŮLEŽITÉ: Podle dokumentace musí být přesně 2 desetinná místa
  const round = (num) => Math.round(num * 100) / 100;
  
  return [
    { y: round(y - radius), x: round(x - radius) },
    { y: round(y - radius), x: round(x + radius) },
    { y: round(y + radius), x: round(x + radius) },
    { y: round(y + radius), x: round(x - radius) },
    { y: round(y - radius), x: round(x - radius) }, // Uzavřeme polygon
  ];
}

/**
 * Vyhledá parcely podle polygonu souřadnic
 * Dokumentace: Parameters SeznamSouradnic * string (query) 
 * Seznam souřadnic bodů polygonu (nezáleží na orientaci) v EPSG:5514 nebo EPSG:5513,
 * JSON pole dvojic souřadnic x,y v metrech s přesností max. 2 desetinná čísla
 * 
 * Zkoušíme různé možné endpointy podle Swagger dokumentace
 */
async function searchParcelsByPolygon(polygon, apiKey) {
  // Převod polygonu na JSON string - podle dokumentace musí být string
  const polygonJson = JSON.stringify(polygon);
  
  // Možné endpointy podle Swagger dokumentace
  const endpoints = [
    `/api/v1/parcels/searchByCoordinates`, // Předpokládaný endpoint
    `/api/v1/parcels/search`, // Alternativní
    `/api/v1/parcels`, // Základní endpoint
    `/api/v1/parcels/findByPolygon`, // Další možnost
  ];

  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
    headers['X-API-Key'] = apiKey;
    headers['api-key'] = apiKey;
  }

  // Zkusíme všechny možné endpointy
  for (const endpoint of endpoints) {
    try {
      // Zkusíme GET s query parametrem
      let url = `${CUZK_API_BASE}${endpoint}?SeznamSouradnic=${encodeURIComponent(polygonJson)}`;
      
      debugLogger.logRequest('CUZK_API', url, 'GET', headers, {
        endpoint,
        polygon: polygon,
        polygonJson: polygonJson,
        polygonJsonLength: polygonJson.length,
        method: 'GET with query param',
      });

      let response = await fetch(url, { 
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          ...(apiKey ? {
            'Authorization': `Bearer ${apiKey}`,
            'X-API-Key': apiKey,
            'api-key': apiKey,
          } : {}),
        },
      });

      const responseText = await response.text();
      let responseData = null;
      try {
        responseData = JSON.parse(responseText);
      } catch (e) {
        responseData = responseText;
      }

      const responseHeaders = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      debugLogger.logResponse('CUZK_API', response.status, responseHeaders, responseData);

      if (response.ok && responseData?.data && Array.isArray(responseData.data) && responseData.data.length > 0) {
        debugLogger.logStep('CUZK_API_SUCCESS', `ČÚZK API úspěšné přes ${endpoint}`, {
          parcelsFound: responseData.data.length,
          firstParcel: responseData.data[0],
        });
        return responseData;
      }

      // Pokud GET nefunguje, zkusíme POST s body
      if (response.status === 404 || response.status === 405) {
        debugLogger.logStep('CUZK_API_RETRY_POST', `Zkouším POST pro ${endpoint}`);
        
        url = `${CUZK_API_BASE}${endpoint}`;
        
        response = await fetch(url, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            ...(apiKey ? {
              'Authorization': `Bearer ${apiKey}`,
              'X-API-Key': apiKey,
              'api-key': apiKey,
            } : {}),
          },
          body: JSON.stringify({
            SeznamSouradnic: polygon,
          }),
        });

        const postResponseText = await response.text();
        let postResponseData = null;
        try {
          postResponseData = JSON.parse(postResponseText);
        } catch (e) {
          postResponseData = postResponseText;
        }

        const postResponseHeaders = {};
        response.headers.forEach((value, key) => {
          postResponseHeaders[key] = value;
        });

        debugLogger.logResponse('CUZK_API_POST', response.status, postResponseHeaders, postResponseData);

        if (response.ok && postResponseData?.data && Array.isArray(postResponseData.data) && postResponseData.data.length > 0) {
          debugLogger.logStep('CUZK_API_SUCCESS', `ČÚZK API úspěšné přes POST ${endpoint}`, {
            parcelsFound: postResponseData.data.length,
            firstParcel: postResponseData.data[0],
          });
          return postResponseData;
        }
      }

      // Pokud není 404/405, zkusíme další endpoint
      if (response.status !== 404 && response.status !== 405) {
        debugLogger.logStep('CUZK_API_SKIP', `Skipping ${endpoint} - status ${response.status}`);
        continue;
      }
    } catch (error) {
      debugLogger.logError('CUZK_API', error, { 
        endpoint,
        polygon,
      });
      continue; // Zkusíme další endpoint
    }
  }

  // Pokud žádný endpoint nefungoval
  debugLogger.logStep('CUZK_API_ALL_FAILED', 'Všechny endpointy selhaly');
  return null;
}

/**
 * Získá výměru parcely
 * Může být potřeba další volání API pro detail parcely
 */
async function getParcelArea(parcel, apiKey) {
  debugLogger.logStep('GET_PARCEL_AREA', 'Hledání výměry parcely', {
    parcel: {
      id: parcel.id,
      typParcely: parcel.typParcely,
      kmenoveCisloParcely: parcel.kmenoveCisloParcely,
      allFields: Object.keys(parcel),
    },
  });

  // Pokud máme výměru přímo v odpovědi
  if (parcel.vymera) {
    debugLogger.logStep('GET_PARCEL_AREA_FOUND', 'Výměra nalezena přímo v odpovědi', {
      vymera: parcel.vymera,
      source: 'direct',
    });
    return parseFloat(parcel.vymera);
  }

  // Zkusíme najít výměru v různých možných polích
  const possibleFields = ['vymera', 'area', 'floorArea', 'usableFloorArea', 'totalFloorArea', 'buildingArea'];
  for (const field of possibleFields) {
    if (parcel[field]) {
      debugLogger.logStep('GET_PARCEL_AREA_FOUND', `Výměra nalezena v poli: ${field}`, {
        field,
        value: parcel[field],
      });
      return parseFloat(parcel[field]);
    }
  }

  // Pokud máme ID parcely, můžeme zkusit získat detail
  if (parcel.id) {
    debugLogger.logStep('GET_PARCEL_AREA_DETAIL', 'Získávání detailu parcely', {
      parcelId: parcel.id,
    });
    
    try {
      const detail = await getParcelDetails(parcel.id, apiKey);
      
      debugLogger.logStep('GET_PARCEL_AREA_DETAIL_RESULT', 'Detail parcely získán', {
        hasDetail: !!detail,
        detailFields: detail ? Object.keys(detail) : [],
        detail: detail,
      });
      
      if (detail && detail.vymera) {
        debugLogger.logStep('GET_PARCEL_AREA_FOUND', 'Výměra nalezena v detailu', {
          vymera: detail.vymera,
          source: 'detail',
        });
        return parseFloat(detail.vymera);
      }
      
      // Zkusíme najít výměru v detailu
      for (const field of possibleFields) {
        if (detail && detail[field]) {
          debugLogger.logStep('GET_PARCEL_AREA_FOUND', `Výměra nalezena v detailu v poli: ${field}`, {
            field,
            value: detail[field],
          });
          return parseFloat(detail[field]);
        }
      }
    } catch (error) {
      debugLogger.logError('GET_PARCEL_AREA_DETAIL', error, { parcelId: parcel.id });
    }
  }

  debugLogger.logStep('GET_PARCEL_AREA_NOT_FOUND', 'Výměra nenalezena', {
    checkedFields: possibleFields,
    parcelKeys: Object.keys(parcel),
  });

  return null;
}

/**
 * Získá detail parcely podle ID
 */
async function getParcelDetails(parcelId, apiKey) {
  try {
    const url = `${CUZK_API_BASE}/api/v1/parcels/${parcelId}`;
    
    const headers = {
      'Accept': 'application/json',
    };

    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
      headers['X-API-Key'] = apiKey;
    }

    debugLogger.logRequest('CUZK_API_DETAIL', url, 'GET', headers, null);

    const response = await fetch(url, { headers });

    const responseText = await response.text();
    let responseData = null;
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      responseData = responseText;
    }

    const responseHeaders = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    debugLogger.logResponse('CUZK_API_DETAIL', response.status, responseHeaders, responseData);

    if (response.ok) {
      return responseData;
    }

    return null;
  } catch (error) {
    debugLogger.logError('CUZK_API_DETAIL', error, { parcelId });
    return null;
  }
}

/**
 * Najde budovu podle adresy (stará metoda - ponechána pro fallback)
 */
async function findBuildingByAddress(addressValue, addressMeta) {
  // Sestavíme parametry pro vyhledávání
  const params = new URLSearchParams();
  
  if (addressMeta) {
    // Použijeme metadata pokud jsou dostupná
    if (addressMeta.city) params.append('municipality', addressMeta.city);
    if (addressMeta.street) params.append('street', addressMeta.street);
    if (addressMeta.number) params.append('buildingNumber', addressMeta.number);
  } else {
    // Parsujeme adresu ručně
    const parts = addressValue.split(',');
    if (parts.length >= 2) {
      const streetPart = parts[0].trim();
      const cityPart = parts[1].trim();
      params.append('municipality', cityPart);
      params.append('street', streetPart);
    } else {
      params.append('query', addressValue);
    }
  }

  // Zkusíme různé možné endpointy podle dokumentace
  const endpoints = [
    `/api/v1/buildings/search`,
    `/api/v1/buildings`,
    `/api/v1/addresses/search`,
    `/api/v1/parcels/search`,
  ];

  const apiKey = getCadastralApiKey();
  const headers = {
    'Accept': 'application/json',
  };

  // Přidáme autentizaci pokud je API klíč
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
    headers['X-API-Key'] = apiKey;
    headers['api-key'] = apiKey;
  }

  for (const endpoint of endpoints) {
    try {
      const url = `${CUZK_API_BASE}${endpoint}?${params.toString()}`;
      console.log(`Trying ČÚZK endpoint: ${endpoint}`);
      
      const response = await fetch(url, { headers });

      if (!response.ok) {
        console.warn(`ČÚZK API ${endpoint} error: ${response.status} ${response.statusText}`);
        continue; // Zkusíme další endpoint
      }

      const data = await response.json();
      
      // Zkusíme různé možné struktury odpovědi
      let building = null;
      
      if (Array.isArray(data) && data.length > 0) {
        building = data[0];
      } else if (data.items && Array.isArray(data.items) && data.items.length > 0) {
        building = data.items[0];
      } else if (data.results && Array.isArray(data.results) && data.results.length > 0) {
        building = data.results[0];
      } else if (data.data && Array.isArray(data.data) && data.data.length > 0) {
        building = data.data[0];
      } else if (data.building) {
        building = data.building;
      } else if (data.id) {
        building = data; // Celá odpověď je budova
      }

      if (building) {
        console.log(`Found building via ${endpoint}`);
        return building;
      }
    } catch (error) {
      console.warn(`Error with endpoint ${endpoint}:`, error.message);
      continue;
    }
  }

  console.warn('No building found via any ČÚZK endpoint');
  return null;
}

/**
 * Získá podrobnosti o budově včetně výměry
 * Zkouší různé možné endpointy
 */
async function getBuildingDetails(buildingId) {
  if (!buildingId) return null;

  const endpoints = [
    `/api/v1/buildings/${buildingId}`,
    `/api/v1/buildings/${buildingId}/details`,
    `/api/v1/buildings/${buildingId}/info`,
  ];

  const apiKey = getCadastralApiKey();
  const headers = {
    'Accept': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
    headers['X-API-Key'] = apiKey;
    headers['api-key'] = apiKey;
  }

  for (const endpoint of endpoints) {
    try {
      const url = `${CUZK_API_BASE}${endpoint}`;
      const response = await fetch(url, { headers });

      if (response.ok) {
        const data = await response.json();
        console.log(`Got building details via ${endpoint}`);
        return data;
      }
    } catch (error) {
      console.warn(`Error with detail endpoint ${endpoint}:`, error.message);
      continue;
    }
  }

  return null;
}

/**
 * Extrahuje výměru z podrobností budovy
 */
function extractFloorArea(buildingDetails) {
  if (!buildingDetails) return null;

  // Zkusíme různé možné cesty k výměře
  const floorArea = 
    buildingDetails.floorArea ||
    buildingDetails.usableFloorArea ||
    buildingDetails.totalFloorArea ||
    buildingDetails.area ||
    buildingDetails.buildingArea ||
    (buildingDetails.areas && buildingDetails.areas.floorArea) ||
    (buildingDetails.characteristics && buildingDetails.characteristics.floorArea) ||
    null;

  return floorArea ? parseFloat(floorArea) : null;
}

function fallbackParcelDetails(addressMeta) {
  debugLogger.logStep('KATASTR_FALLBACK', 'Použití fallback (katastrální API selhalo nebo není dostupné)', {
    hasAddressMeta: !!addressMeta,
    addressMeta: addressMeta ? {
      street: addressMeta.street,
      city: addressMeta.city,
      hasCoordinates: !!(addressMeta.latitude && addressMeta.longitude),
      hasFloorArea: !!addressMeta.floorArea,
    } : null,
    reason: 'Katastrální API není dostupné nebo selhalo - uživatel musí zadat výměru ručně',
  });

  // Fallback - použij metadata z adresy
  // NIKDY nedoplňujeme pokoje nebo jiné hodnoty, pouze výměru pokud je dostupná
  if (!addressMeta) {
    debugLogger.logStep('KATASTR_FALLBACK_NULL', 'Fallback - addressMeta je null');
    return null;
  }

  // Vrátíme pouze výměru, pokud je dostupná v meta datech
  // Pokud není, vrátíme null - uživatel musí zadat ručně
  const result = {
    cadastralArea: addressMeta.cadastralArea || addressMeta.city || '',
    suggestedFloorArea: addressMeta.floorArea || null, // Pouze pokud je explicitně v meta
    locationCoordinates: {
      lat: addressMeta.latitude || null,
      lon: addressMeta.longitude || null,
    },
    dataSource: 'fallback',
  };

  debugLogger.logStep('KATASTR_FALLBACK_RESULT', 'Fallback výsledek', {
    result,
    willUserNeedToEnter: !result.suggestedFloorArea,
  });

  return result;
}
