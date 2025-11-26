const form = document.getElementById('valuation-form');
const stepper = document.getElementById('stepper');
const templates = {
  1: document.getElementById('step1-template'),
  2: document.getElementById('step2-template'),
  3: document.getElementById('step3-template'),
  4: document.getElementById('step4-template'),
};

const state = {
  activeStep: 1,
  property: {},
  contact: {},
  token: null,
  pendingToken: null,
  lastDevCode: null,
};

renderStep();

function renderStep() {
  [...form.querySelectorAll('.step')].forEach((stepEl) => {
    const step = Number(stepEl.dataset.step);
    stepEl.replaceChildren();
    if (step === state.activeStep) {
      const fragment = templates[step].content.cloneNode(true);
      stepEl.appendChild(fragment);
      stepEl.hidden = false;
      hydrateStep(stepEl, step);
    } else {
      stepEl.hidden = true;
    }
  });
  [...stepper.querySelectorAll('button')].forEach((button) => {
    button.classList.toggle('is-active', Number(button.dataset.step) === state.activeStep);
  });
}

function hydrateStep(stepEl, step) {
  if (step === 1) {
    attachAddressAutocomplete(stepEl);
    stepEl.querySelector('[data-action="next"]').addEventListener('click', () => {
      const payload = readStepOne(stepEl);
      if (!payload) return;
      state.property = payload;
      goToStep(2);
    });
    if (state.property.street || state.property.city) {
      fillFields(stepEl, {
        street: state.property.street || '',
        city: state.property.city || '',
        postalCode: state.property.postalCode || '',
        floorArea: state.property.floorArea || '',
        rooms: state.property.rooms || '',
        type: state.property.type || '',
        condition: state.property.condition || '',
        yearBuilt: state.property.yearBuilt || '',
        parking: state.property.parking || '',
      });
    }
  }
  if (step === 2) {
    stepEl.querySelector('[data-action="back"]').addEventListener('click', () => goToStep(1));
    stepEl.querySelector('[data-action="submit-lead"]').addEventListener('click', async () => {
      const payload = readStepTwo(stepEl);
      if (!payload) return;
      state.contact = payload;
      await requestPin();
    });
    if (state.contact.email) {
      fillFields(stepEl, { email: state.contact.email, fullName: state.contact.name, phone: state.contact.phone });
    }
  }
  if (step === 3) {
    stepEl.querySelector('[data-action="back"]').addEventListener('click', () => goToStep(2));
    stepEl.querySelector('[data-action="verify"]').addEventListener('click', () => verifyPin(stepEl));
    const devPin = stepEl.querySelector('#dev-pin');
    if (state.lastDevCode) {
      devPin.textContent = `Váš PIN kód: ${state.lastDevCode}`;
      devPin.style.color = '#22c55e';
      devPin.style.fontWeight = '600';
    }
  }
  if (step === 4) {
    stepEl.querySelector('[data-action="restart"]').addEventListener('click', () => {
      state.activeStep = 1;
      state.property = {};
      state.contact = {};
      state.token = null;
      state.pendingToken = null;
      state.lastDevCode = null;
      renderStep();
    });
    requestEstimate(stepEl);
  }
}

function goToStep(step) {
  state.activeStep = step;
  renderStep();
}

function readStepOne(stepEl) {
  const street = stepEl.querySelector('input[name="street"]')?.value || '';
  const city = stepEl.querySelector('input[name="city"]')?.value || '';
  const postalCode = stepEl.querySelector('input[name="postalCode"]')?.value || '';
  const type = stepEl.querySelector('select[name="type"]').value;
  const floorArea = stepEl.querySelector('input[name="floorArea"]').value;
  
  if (!street || !city || !type || !floorArea) {
    alert('Vyplňte povinné údaje (ulice, město, typ nemovitosti, výměra).');
    return null;
  }
  
  // Sestavíme plnou adresu
  const address = `${street}, ${city}`.trim();
  
  // Zkusíme získat meta z ulice, pokud ne, vytvoříme nové
  const streetInput = stepEl.querySelector('input[name="street"]');
  let addressMeta = null;
  if (streetInput?.dataset.meta) {
    try {
      addressMeta = JSON.parse(streetInput.dataset.meta);
    } catch (e) {
      console.warn('Failed to parse address meta');
    }
  }
  
  if (!addressMeta) {
    addressMeta = {
      street,
      city,
      postalCode,
    };
  }
  
  return {
    address,
    addressMeta,
    street,
    city,
    postalCode,
    type,
    floorArea,
    rooms: stepEl.querySelector('input[name="rooms"]').value,
    condition: stepEl.querySelector('select[name="condition"]').value,
    yearBuilt: stepEl.querySelector('input[name="yearBuilt"]').value,
    parking: stepEl.querySelector('select[name="parking"]').value,
  };
}

function readStepTwo(stepEl) {
  const name = stepEl.querySelector('input[name="fullName"]').value;
  const email = stepEl.querySelector('input[name="email"]').value;
  const phone = stepEl.querySelector('input[name="phone"]').value;
  if (!name || !email || !phone) {
    alert('Prosím doplňte kontakt.');
    return null;
  }
  return { name, email, phone };
}

async function requestPin() {
  const response = await fetch('/api/send-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contact: {
        name: state.contact.name,
        email: state.contact.email,
        phone: state.contact.phone,
      },
      property: {
        ...state.property,
        city: state.property.city || getCityFromProperty(state.property),
      },
    }),
  });
  if (!response.ok) {
    const error = await response.json();
    alert(error.message || 'Nepodařilo se odeslat kód.');
    return;
  }
  const json = await response.json();
  state.lastDevCode = json.code; // PIN se teď vždy vrací v poli 'code'
  state.pendingToken = json.token;
  goToStep(3);
}

async function verifyPin(stepEl) {
  const pin = stepEl.querySelector('input[name="pin"]').value;
  if (!pin) {
    alert('Zadejte PIN.');
    return;
  }
  if (!state.pendingToken) {
    alert('Chybí autorizační token. Vraťte se prosím o krok zpět a požádejte o PIN znovu.');
    return;
  }
  const res = await fetch('/api/verify-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: pin, token: state.pendingToken }),
  });
  const data = await res.json();
  if (!res.ok) {
    alert(data.message || 'Ověření selhalo');
    return;
  }
  state.token = data.token;
  state.pendingToken = null;
  goToStep(4);
}

async function requestEstimate(stepEl) {
  const res = await fetch('/api/estimate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.token}`,
    },
    body: JSON.stringify({}),
  });
  const data = await res.json();
  if (!res.ok) {
    alert(data.message || 'Chyba při výpočtu odhadu');
    goToStep(3);
    return;
  }
  stepEl.querySelector('#estimate-value').textContent = new Intl.NumberFormat('cs-CZ', {
    style: 'currency',
    currency: 'CZK',
    maximumFractionDigits: 0,
  }).format(data.estimate.valuation);
  stepEl.querySelector('#estimate-subtitle').textContent = `≈ ${data.estimate.pricePerSqm.toLocaleString('cs-CZ')} Kč/m² | Důvěra ${Math.round(data.estimate.confidence * 100)} %`;
  const dl = stepEl.querySelector('#estimate-breakdown');
  dl.innerHTML = '';
  Object.entries(data.estimate.breakdown).forEach(([label, value]) => {
    dl.insertAdjacentHTML(
      'beforeend',
      `<dt>${label}</dt><dd>${typeof value === 'number' ? value.toLocaleString('cs-CZ') : value}</dd>`
    );
  });
}

function attachAddressAutocomplete(stepEl) {
  const streetInput = stepEl.querySelector('input[name="street"]');
  const cityInput = stepEl.querySelector('input[name="city"]');
  const postalCodeInput = stepEl.querySelector('input[name="postalCode"]');
  
  if (!streetInput) return;
  
  const inputContainer = streetInput.closest('div[style*="position: relative"]') || streetInput.parentElement;
  let panel = inputContainer.querySelector('.suggestions');
  
  // Pokud panel neexistuje, vytvoříme ho
  if (!panel) {
    panel = document.createElement('div');
    panel.className = 'suggestions';
    panel.hidden = true;
    inputContainer.appendChild(panel);
  }
  
  let debounceId;
  let lastQuery = '';

  // Autocomplete se spouští při psaní do ulice nebo města
  const triggerInputs = [streetInput, cityInput];
  
  triggerInputs.forEach(input => {
    if (!input) return;
    
    input.addEventListener('input', () => {
      clearTimeout(debounceId);
      
      // Sestavíme dotaz z ulice a města
      const street = streetInput.value.trim();
      const city = cityInput.value.trim();
      const term = `${street} ${city}`.trim();
      
      if (!term || term.length < 2) {
        panel.hidden = true;
        return;
      }

      // Pokud se dotaz nezměnil, nehledej znovu
      if (term === lastQuery) {
        return;
      }
      lastQuery = term;

      debounceId = setTimeout(async () => {
      try {
        // Zkusíme backend API
        const backendRes = await fetch(`/api/address-suggestions?q=${encodeURIComponent(term)}`);
        if (backendRes.ok) {
          const { suggestions } = await backendRes.json();
          if (suggestions && suggestions.length > 0) {
            displaySuggestions(suggestions, streetInput, cityInput, postalCodeInput, panel, stepEl);
            return;
          }
        }
      } catch (error) {
        console.warn('Backend API failed, trying frontend:', error);
      }

      // Použijeme Mapy.com API (priorita) nebo Nominatim (fallback)
      try {
        const suggestions = await searchNominatim(term);
        if (suggestions.length > 0) {
          displaySuggestions(suggestions, streetInput, cityInput, postalCodeInput, panel, stepEl);
        } else {
          panel.hidden = true;
        }
      } catch (error) {
        console.error('Autocomplete error:', error);
        panel.hidden = true;
      }
    }, 300);
    });
  });

  // Skryj panel při kliknutí mimo
  document.addEventListener('click', (e) => {
    if (!stepEl.contains(e.target)) {
      panel.hidden = true;
    }
  });
}


async function searchNominatim(query) {
  // OpenStreetMap Nominatim - zdarma, funguje pro celý svět včetně ČR
  // Přidáme "Czech Republic" pouze pokud dotaz neobsahuje město
  const searchQuery = query.toLowerCase().includes('praha') || 
                      query.toLowerCase().includes('brno') || 
                      query.toLowerCase().includes('ostrava') ||
                      query.toLowerCase().includes('plzeň') ||
                      query.toLowerCase().includes('liberec') ||
                      query.toLowerCase().includes('čr') ||
                      query.toLowerCase().includes('czech')
    ? query 
    : `${query}, Czech Republic`;
  
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=8&addressdetails=1&accept-language=cs`;
  
  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'RealityCechy/1.0',
    },
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .filter((item) => {
      // Filtrujeme pouze adresy (ne kraj, okres, atd.)
      const type = item.type || item.class || '';
      const address = item.address || {};
      // Přijímáme: house, building, residential, commercial, atd.
      return type === 'house' || 
             type === 'building' || 
             type === 'residential' ||
             type === 'commercial' ||
             (address.road && (address.city || address.town || address.village || address.municipality));
    })
    .map((item) => {
      const address = item.address || {};
      const street = address.road || address.street || '';
      const number = address.house_number || address.house_name || '';
      const city = address.city || address.town || address.village || address.municipality || address.county || '';
      const postalCode = address.postcode || '';
      
      // Vytvoříme hezčí label
      let label = '';
      if (street && city) {
        label = `${street}${number ? ' ' + number : ''}, ${city}`;
      } else if (city) {
        label = city;
      } else {
        label = item.display_name.split(',')[0]; // První část display_name
      }

      return {
        label,
        value: label,
        meta: {
          street: street || '', // Pokud není ulice, necháme prázdné
          number: number || '',
          city: city || '',
          postalCode: postalCode || '',
          latitude: parseFloat(item.lat) || null,
          longitude: parseFloat(item.lon) || null,
          cadastralArea: city || '',
          source: 'nominatim',
          displayName: item.display_name,
        },
      };
    });
}

function displaySuggestions(suggestions, streetInput, cityInput, postalCodeInput, panel, stepEl) {
  if (!suggestions || suggestions.length === 0) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  panel.replaceChildren(
    ...suggestions.map((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.label;
      button.className = 'suggestion-item';
      button.addEventListener('click', async () => {
        // Vyplníme všechna pole z meta dat
        const meta = item.meta || {};
        
        console.log('🔍 DEBUG: Výběr adresy z autocomplete', {
          item: {
            label: item.label,
            value: item.value,
          },
          meta: {
            street: meta.street,
            number: meta.number,
            city: meta.city,
            postalCode: meta.postalCode,
            latitude: meta.latitude,
            longitude: meta.longitude,
            source: meta.source,
          },
        });
        
        // Sestavíme ulici s číslem
        const streetName = meta.street || '';
        const streetNumber = meta.number || '';
        const fullStreet = streetNumber 
          ? `${streetName} ${streetNumber}`.trim() 
          : streetName || '';
        
        console.log('🔍 DEBUG: Vyplňování polí', {
          fullStreet,
          city: meta.city,
          postalCode: meta.postalCode,
        });
        
        // Vyplníme pole
        if (streetInput) streetInput.value = fullStreet;
        if (cityInput) cityInput.value = meta.city || '';
        if (postalCodeInput) postalCodeInput.value = meta.postalCode || '';
        
        // Uložíme meta pro pozdější použití (s ulicí a číslem odděleně)
        const metaToStore = {
          ...meta,
          street: streetName,
          number: streetNumber,
        };
        if (streetInput) streetInput.dataset.meta = JSON.stringify(metaToStore);
        
        console.log('🔍 DEBUG: Meta uloženo', {
          metaToStore,
          stored: !!streetInput?.dataset.meta,
        });
        
        panel.hidden = true;
        
        // Zkusíme získat výměru z katastru
        console.log('🔍 DEBUG: Spouštím katastrální vyhledávání');
        await hydrateFromCadastral(metaToStore, stepEl);
      });
      return button;
    })
  );
}

async function hydrateFromCadastral(meta, stepEl) {
  if (!meta) {
    console.log('🔍 DEBUG: hydrateFromCadastral - meta je prázdné');
    return;
  }
  
  console.log('🔍 DEBUG: hydrateFromCadastral START', {
    meta: {
      street: meta.street,
      number: meta.number,
      city: meta.city,
      postalCode: meta.postalCode,
      latitude: meta.latitude,
      longitude: meta.longitude,
      source: meta.source,
    },
  });
  
  try {
    // Sestavíme adresu z meta dat
    const street = meta.street || '';
    const number = meta.number || '';
    const city = meta.city || '';
    const address = `${street}${number ? ' ' + number : ''}, ${city}`.trim();
    
    console.log('🔍 DEBUG: Sestavená adresa', { address, street, number, city });
    
    if (!address || address === ',' || !city) {
      console.warn('🔍 DEBUG: Cadastral lookup - nedostatečné údaje pro adresu', {
        address,
        hasCity: !!city,
        hasStreet: !!street,
      });
      return;
    }
    
    const requestBody = { address, addressMeta: meta };
    console.log('🔍 DEBUG: Odesílám request na /api/cadastral/lookup', {
      url: '/api/cadastral/lookup',
      method: 'POST',
      body: requestBody,
    });
    
    const res = await fetch('/api/cadastral/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });
    
    console.log('🔍 DEBUG: Response status', {
      status: res.status,
      statusText: res.statusText,
      ok: res.ok,
    });
    
    const responseText = await res.text();
    let responseData = null;
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      responseData = responseText;
    }
    
    console.log('🔍 DEBUG: Response data', {
      status: res.status,
      data: responseData,
    });
    
    if (!res.ok) {
      console.warn('🔍 DEBUG: Cadastral lookup failed', {
        status: res.status,
        response: responseData,
      });
      return;
    }
    
    const { parcel } = responseData;
    console.log('🔍 DEBUG: Parcela z API', {
      parcel,
      hasSuggestedFloorArea: !!parcel?.suggestedFloorArea,
      suggestedFloorArea: parcel?.suggestedFloorArea,
    });
    
    const floorField = stepEl.querySelector('input[name="floorArea"]');
    console.log('🔍 DEBUG: Floor field', {
      found: !!floorField,
      currentValue: floorField?.value,
      willFill: !!(parcel?.suggestedFloorArea && floorField && !floorField.value),
    });
    
    // Doplníme POUZE výměru, pokud je dostupná a pole je prázdné
    // NIKDY nedoplňujeme pokoje nebo jiné hodnoty
    if (parcel?.suggestedFloorArea && floorField && !floorField.value) {
      floorField.value = parcel.suggestedFloorArea;
      console.log('✅ DEBUG: Výměra doplněna z katastru', {
        value: parcel.suggestedFloorArea,
        field: 'floorArea',
      });
    } else if (!parcel?.suggestedFloorArea) {
      console.log('⚠️ DEBUG: Výměra z katastru není dostupná', {
        parcel,
        reason: 'suggestedFloorArea není v odpovědi',
      });
    } else {
      console.log('⚠️ DEBUG: Výměra nedoplněna', {
        hasSuggestedFloorArea: !!parcel?.suggestedFloorArea,
        hasFloorField: !!floorField,
        floorFieldHasValue: !!floorField?.value,
      });
    }
  } catch (error) {
    console.error('❌ DEBUG: Cadastral lookup error', {
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
      meta,
    });
  }
}

function inputMaybe(stepEl, name, value) {
  if (!value) return;
  const el = stepEl.querySelector(`[name="${name}"]`);
  if (el && !el.value) {
    el.value = value;
  }
}

function fillFields(container, values) {
  Object.entries(values).forEach(([key, value]) => {
    const input = container.querySelector(`[name="${key}"]`);
    if (input) input.value = value;
  });
}

function extractCity(address) {
  if (!address) return '';
  const parts = address.split(',');
  return parts[1] ? parts[1].trim() : '';
}

// Pomocná funkce pro extrakci města z property objektu
function getCityFromProperty(property) {
  if (property.city) return property.city;
  if (property.address) return extractCity(property.address);
  return '';
}
