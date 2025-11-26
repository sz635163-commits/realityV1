export async function searchAddresses(query, limit = 5) {
  const MAPY_CZ_API_KEY = process.env.MAPY_CZ_API_KEY || '';
  if (!query || query.trim().length < 3) {
    return [];
  }

  if (!MAPY_CZ_API_KEY) {
    console.warn('MAPY_CZ_API_KEY není nastaven, používám fallback');
    return fallbackSearch(query, limit);
  }

  try {
    // Mapy.com REST API - Našeptávač
    // Dokumentace: https://api.mapy.com/v1/docs/geocode/
    // Použijeme suggest API s omezením na ČR a typy: adresy, ulice, obce
    const url = `https://api.mapy.com/v1/suggest?query=${encodeURIComponent(query)}&lang=cs&limit=${limit}&type=regional.address,regional.street,regional.municipality&locality=cz`;

    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
        },
      });
      
      if (!response.ok) {
        console.warn(`Mapy.com API error: ${response.status} ${response.statusText}`);
        return await fallbackSearch(query, limit);
      }

      const data = await response.json();
    
    debugLogger.logStep('MAPY.COM_PARSING', 'Parsování odpovědi', {
      isArray: Array.isArray(data),
      length: Array.isArray(data) ? data.length : 0,
      firstItem: Array.isArray(data) && data.length > 0 ? data[0] : null,
    });
    
    // Mapy.com vrací pole entit
    if (!Array.isArray(data) || data.length === 0) {
      debugLogger.logStep('MAPY.COM_NO_RESULTS', 'Mapy.com API: žádné výsledky, zkouším fallback');
      return await fallbackSearch(query, limit);
    }

    // Filtrujeme a mapujeme výsledky
    const results = data
        .filter((item) => {
          const type = item.type || '';
          return type === 'regional.address' || type === 'regional.street' || type === 'regional.municipality';
        })
        .slice(0, limit)
        .map((item) => {
          // Parsování regionální struktury
          const regional = item.regionalStructure || [];
          let street = '';
          let number = '';
          let city = '';
          let postalCode = item.zip || '';
          
          // Projdeme regionální strukturu
          for (const region of regional) {
            if (region.type === 'regional.street') {
              street = region.name || '';
            } else if (region.type === 'regional.municipality') {
              city = region.name || city;
            }
          }
          
          // Pro adresy extrahujeme číslo z name
          if (item.type === 'regional.address' && item.name) {
            const nameParts = item.name.split(',');
            const addressPart = nameParts[0].trim();
            const addressMatch = addressPart.match(/^(.+?)\s+(\d+(?:\/\d+)?)$/);
            if (addressMatch) {
              street = addressMatch[1].trim();
              number = addressMatch[2].trim();
            } else {
              street = addressPart;
            }
            if (nameParts[1]) {
              city = nameParts[1].trim();
            }
          }

          const position = item.position || {};
          const lat = position.lat || position[1];
          const lon = position.lon || position[0];

          return {
            label: item.name || item.label || '',
            value: item.name || item.label || '',
            meta: {
              street: street || '',
              number: number || '',
              city: city || '',
              postalCode: postalCode || '',
              latitude: parseFloat(lat) || null,
              longitude: parseFloat(lon) || null,
              cadastralArea: city || '',
              source: 'mapy.com',
              bbox: item.bbox || null,
              regionalStructure: item.regionalStructure || [],
            },
          };
        });

      if (results.length > 0) {
        debugLogger.logStep('MAPY.COM_SUCCESS', 'Mapy.com API úspěch', {
          resultsCount: results.length,
          results: results.map(r => ({
            label: r.label,
            city: r.meta.city,
            street: r.meta.street,
          })),
        });
        return results;
      }
    } catch (err) {
      debugLogger.logError('MAPY.COM', err, { query, limit });
      return await fallbackSearch(query, limit);
    }

    // Pokud všechny endpointy selhaly, zkusíme alternativní API
    console.warn('Mapy.cz API: všechny endpointy selhaly, zkouším alternativní API');
    
    // Zkusíme OpenStreetMap Nominatim (zdarma, funguje pro ČR)
    const osmResults = await tryNominatimAPI(query, limit);
    if (osmResults.length > 0) {
      console.log(`Nominatim API: nalezeno ${osmResults.length} výsledků`);
      return osmResults;
    }

    // Zkusíme RÚIAN API
    const ruianResults = await tryRuianAPI(query, limit);
    if (ruianResults.length > 0) {
      console.log(`RÚIAN API: nalezeno ${ruianResults.length} výsledků`);
      return ruianResults;
    }

    // Nakonec použijeme fallback
    console.warn('Používám offline fallback');
    return await fallbackSearch(query, limit);
  } catch (error) {
    console.error('Mapy.cz API error:', error);
    return await fallbackSearch(query, limit);
  }
}

async function tryNominatimAPI(query, limit) {
  // OpenStreetMap Nominatim - zdarma, funguje pro celý svět včetně ČR
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query + ', Czech Republic')}&format=json&limit=${limit}&addressdetails=1&accept-language=cs`;
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'RealityCechy/1.0', // Nominatim vyžaduje User-Agent
      },
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    
    if (!data || !Array.isArray(data)) {
      return [];
    }

    return data.slice(0, limit).map((item) => {
      const address = item.address || {};
      const street = address.road || address.street || '';
      const number = address.house_number || '';
      const city = address.city || address.town || address.village || address.municipality || '';
      const postalCode = address.postcode || '';
      
      const label = item.display_name || `${street}${number ? ' ' + number : ''}, ${city}`.trim();
      
      return {
        label,
        value: label,
        meta: {
          street,
          number,
          city,
          postalCode,
          latitude: parseFloat(item.lat) || null,
          longitude: parseFloat(item.lon) || null,
          cadastralArea: city,
          source: 'nominatim',
        },
      };
    });
  } catch (error) {
    console.warn('Nominatim API error:', error.message);
    return [];
  }
}

async function tryRuianAPI(query, limit) {
  // RÚIAN (Registr územní identifikace, adres a nemovitostí) - oficiální český registr
  try {
    const url = `https://vdp.cuzk.cz/vdp/ruian/vymennyformat?typ=Adresa&hledat=${encodeURIComponent(query)}&maxpocet=${limit}`;
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    
    if (!data || !Array.isArray(data)) {
      return [];
    }

    return data.slice(0, limit).map((item) => {
      const street = item.ulice || item.nazev_ulice || '';
      const number = item.cislo_domovni || item.cislo_orientacni || '';
      const city = item.nazev_obce || item.nazev_momc || '';
      const postalCode = item.psc || '';
      
      const label = `${street}${number ? ' ' + number : ''}, ${city}`.trim();
      
      return {
        label,
        value: label,
        meta: {
          street,
          number,
          city,
          postalCode,
          latitude: item.souradnice_y || null,
          longitude: item.souradnice_x || null,
          cadastralArea: city,
          source: 'ruian',
        },
      };
    });
  } catch (error) {
    console.warn('RÚIAN API error:', error.message);
    return [];
  }
}

async function fallbackSearch(query, limit) {
  // Offline databáze je prázdná - vracíme prázdné pole
  // Autocomplete se spoléhá na Nominatim API z frontendu
  return [];
}

export function formatAddress(entry) {
  if (typeof entry === 'string') return entry;
  if (entry.street && entry.city) {
    return `${entry.street}${entry.number ? ' ' + entry.number : ''}, ${entry.city}`;
  }
  return entry.label || entry.value || '';
}

function serializeAddress(entry) {
  return [
    entry.street,
    entry.number,
    entry.city,
    entry.postalCode,
    entry.cadastralArea,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}
