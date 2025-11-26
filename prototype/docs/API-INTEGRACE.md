# 🔌 Integrace API

Tento dokument popisuje, jak jsou integrované externí API služby.

## 📍 Mapy.cz API (Autocomplete adres)

**Endpoint**: `https://api.mapy.cz/v1/suggest`

**API klíč**: Nastaven v `.env` jako `MAPY_CZ_API_KEY`

**Funkce**: Automatické doplňování adres při psaní

**Implementace**: `src/lib/addressLookup.js`

**Fallback**: Pokud API selže nebo není klíč nastaven, použije se offline databáze z `data/sample-addresses.json`

### Příklad použití:
```javascript
const suggestions = await searchAddresses("Vodičkova", 5);
// Vrátí pole objektů s label, value a meta (street, city, coordinates...)
```

---

## 🏠 Katastrální API

**API klíč**: Nastaven v `.env` jako `KATASTR_API_KEY`

**Funkce**: Získání výměry nemovitosti a katastrálních údajů na základě adresy

**Implementace**: `src/lib/cadastralClient.js`

**Fallback**: Pokud API selže, použije se metadata z adresy (pokud jsou dostupná)

### POZNÁMKA:
Endpoint katastrálního API se může lišit podle konkrétního poskytovatele. V kódu je použita obecná struktura:
```
https://api.katastr.cz/v1/parcels/search?address={adresa}&apikey={klíč}
```

**Možné úpravy**:
- Pokud máte jiný endpoint, upravte URL v `cadastralClient.js`
- Pokud API vyžaduje jiný formát requestu, upravte funkci `fetchParcelDetails`

---

## 🤖 Claude AI API (Odhad ceny)

**Endpoint**: `https://api.anthropic.com/v1/messages`

**API klíč**: Nastaven v `.env` jako `CLAUDE_AI_API_KEY`

**Model**: `claude-3-5-sonnet-20241022`

**Funkce**: AI odhad tržní hodnoty nemovitosti na základě parametrů

**Implementace**: `src/lib/estimator.js`

**Fallback**: Pokud API selže nebo není klíč nastaven, použije se deterministický algoritmus

### Jak to funguje:

1. **Prompt**: Vytvoří se prompt s parametry nemovitosti v češtině
2. **Request**: Odešle se požadavek na Claude API
3. **Response**: Claude vrátí JSON s odhadem ceny, cenou za m², důvěrou a rozkladem
4. **Parsing**: Odpověď se parsuje a použije, nebo se použije fallback

### Příklad promptu:
```
Jsi expert na odhad ceny nemovitostí v České republice. Odhadni tržní hodnotu této nemovitosti:

Lokace: Vodičkova 33, Praha
Typ: byt
Podlahová plocha: 78 m²
Počet místností: 3
Stav: standardní stav
...
```

### Očekávaná odpověď:
```json
{
  "valuation": 7410000,
  "pricePerSqm": 95000,
  "confidence": 0.8,
  "breakdown": {
    "basePerSqm": 95000,
    "locationFactor": 1.0,
    "conditionFactor": 1.0
  },
  "explanation": "Byt v centru Prahy..."
}
```

---

## ⚙️ Konfigurace

Všechny API klíče jsou uloženy v souboru `.env` v kořenovém adresáři projektu:

```env
MAPY_CZ_API_KEY=your_key_here
CLAUDE_AI_API_KEY=your_key_here
KATASTR_API_KEY=your_key_here
```

**DŮLEŽITÉ**: Soubor `.env` je v `.gitignore` a **NIKDY** se necommituje do gitu!

---

## 🔄 Fallback mechanismus

Všechny API mají fallback mechanismus:

1. **Mapy.cz**: → Offline databáze adres
2. **Katastr**: → Metadata z adresy
3. **Claude AI**: → Deterministický algoritmus

To zajišťuje, že aplikace funguje i když:
- API klíče nejsou nastaveny
- API služby jsou nedostupné
- Došlo k chybě při volání API

---

## 🐛 Řešení problémů

### Mapy.cz API nefunguje

1. Zkontrolujte, že máte správný API klíč v `.env`
2. Zkontrolujte, že endpoint je správný (může se změnit)
3. Podívejte se do konzole serveru pro chybové hlášky
4. Aplikace automaticky použije fallback

### Katastrální API nefunguje

1. **DŮLEŽITÉ**: Endpoint v kódu je příklad - může se lišit!
2. Zkontrolujte dokumentaci vašeho katastrálního API poskytovatele
3. Upravte URL a formát requestu v `cadastralClient.js`
4. Aplikace použije metadata z adresy jako fallback

### Claude AI nefunguje

1. Zkontrolujte API klíč v `.env`
2. Zkontrolujte, že máte kredity na účtu Anthropic
3. Zkontrolujte formát promptu (musí být v češtině)
4. Aplikace automaticky použije deterministický algoritmus

---

## 📊 Monitoring

Všechny API volání logují chyby do konzole serveru:

```javascript
console.warn('Mapy.cz API error:', error);
console.error('Claude AI error:', error);
```

Pro produkci doporučujeme přidat:
- Error tracking (Sentry, Rollbar)
- API usage monitoring
- Rate limiting
- Caching (Redis) pro opakované dotazy

---

## 🔐 Bezpečnost

- **API klíče**: Nikdy necommitovat do gitu
- **Rate limiting**: Přidat limity na počet requestů
- **Validace**: Validovat všechny vstupy před odesláním do API
- **Timeout**: Nastavit timeouty pro API volání (např. 5 sekund)

---

## 📝 Poznámky k produkci

1. **Mapy.cz**: Zkontrolujte licenční podmínky a požadavky na zobrazení loga
2. **Katastr**: Ověřte, že máte oprávnění k použití API
3. **Claude AI**: Zkontrolujte pricing a limity API volání
4. **Caching**: Implementujte cache pro snížení počtu API volání
5. **Error handling**: Přidejte lepší error handling a user-friendly chybové hlášky

