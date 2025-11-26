# 🔧 Oprava autocomplete adres

## Problém
Autocomplete fungoval pouze pro testovací adresy z offline databáze, ale nefungoval pro jiné adresy z Mapy.cz API.

## Řešení

### 1. Vylepšené Mapy.cz API volání
- ✅ Zkouší se oba možné endpointy (`api.mapy.com` i `api.mapy.cz`)
- ✅ Podpora různých formátů odpovědi (items, suggestions, results, array)
- ✅ Lepší parsování dat z různých formátů
- ✅ Podrobný logging pro diagnostiku

### 2. Alternativní API zdroje
Pokud Mapy.cz API nefunguje, automaticky se zkusí:

1. **OpenStreetMap Nominatim** (zdarma, prioritní fallback)
   - Funguje pro celý svět včetně ČR
   - Nevyžaduje API klíč
   - Má rate limiting (max 1 request za sekundu)

2. **RÚIAN API** (oficiální český registr)
   - Český úřad zeměměřický a katastrální
   - Oficiální zdroj adres v ČR

3. **Offline databáze** (poslední fallback)
   - Testovací adresy z `data/sample-addresses.json`

## Jak to funguje

```
Uživatel zadá adresu
    ↓
1. Zkusí Mapy.cz API (api.mapy.com)
    ↓ (pokud selže)
2. Zkusí Mapy.cz API (api.mapy.cz)
    ↓ (pokud selže)
3. Zkusí OpenStreetMap Nominatim
    ↓ (pokud selže)
4. Zkusí RÚIAN API
    ↓ (pokud selže)
5. Použije offline databázi
```

## Diagnostika

V konzoli serveru uvidíte:
- `Mapy.cz API: nalezeno X výsledků pro "query"` - úspěch
- `Mapy.cz API error: ...` - chyba API
- `Nominatim API: nalezeno X výsledků` - použito alternativní API
- `Používám offline fallback` - použita offline databáze

## Možné problémy a řešení

### Mapy.cz API nefunguje
**Příčiny:**
- API klíč má omezení (IP, referer)
- API klíč nemá povolený přístup k suggest API
- Endpoint se změnil

**Řešení:**
1. Zkontrolujte nastavení API klíče na developer.mapy.com
2. Ověřte, že máte povolený přístup k "suggest" funkcionalitě
3. Aplikace automaticky použije Nominatim API jako fallback

### Nominatim API má rate limiting
**Příčina:**
- Nominatim má limit 1 request za sekundu

**Řešení:**
- Pro produkci zvažte vlastní Nominatim instanci nebo caching
- Nebo použijte placené API (Mapy.cz, Google Places)

### Žádné výsledky se nezobrazují
**Příčiny:**
- Všechna API selhala
- Offline databáze neobsahuje hledanou adresu

**Řešení:**
1. Zkontrolujte konzoli serveru pro chybové hlášky
2. Zkuste jinou adresu
3. Přidejte více testovacích adres do `data/sample-addresses.json`

## Testování

1. Spusťte server: `npm run dev`
2. Otevřete `http://localhost:4000`
3. Zadejte různé adresy:
   - "Praha" - mělo by najít město
   - "Vodičkova" - mělo by najít ulici
   - "Brno" - mělo by najít město
   - Jakákoli jiná adresa v ČR

4. Sledujte konzoli serveru pro diagnostické zprávy

## Výhody nového řešení

✅ **Robustnost**: Více fallback zdrojů zajišťuje, že autocomplete funguje i když jedno API selže

✅ **Zdarma**: Nominatim je zdarma a nevyžaduje API klíč

✅ **Lepší UX**: Uživatel vždy dostane nějaké výsledky (i když jen z offline DB)

✅ **Diagnostika**: Podrobný logging pomáhá identifikovat problémy

## Pro produkci

Pro produkční prostředí doporučujeme:

1. **Caching**: Cache výsledky autocomplete (Redis, memory cache)
2. **Rate limiting**: Omezit počet requestů na API
3. **Monitoring**: Sledovat úspěšnost jednotlivých API
4. **Prioritizace**: Upřednostnit placené API (Mapy.cz) před zdarma (Nominatim)

---

**Datum opravy**: 2024  
**Verze**: 0.2.1

