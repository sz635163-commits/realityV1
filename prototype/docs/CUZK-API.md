# ČÚZK API Integrace

## Dokumentace
Oficiální Swagger dokumentace: https://api-kn.cuzk.gov.cz/Swagger/index.html

## Autentizace
ČÚZK API vyžaduje API klíč, který je uložen v `.env` jako `KATASTR_API_KEY`.

**DŮLEŽITÉ**: Pro přístup k API může být nutná registrace na https://www.cuzk.gov.cz/Katastr-nemovitosti/Poskytovani-udaju-z-KN/Dalkovy-pristup.aspx

## Workflow

1. **Adresa → Souřadnice**: Získáme WGS84 souřadnice (lat/lon) z **Mapy.com API** (priorita) nebo Nominatim (fallback)
2. **WGS84 → S-JTSK**: Převod na EPSG:5514 (S-JTSK) pomocí epsg.io nebo aproximace
3. **Polygon**: Vytvoříme malý polygon (čtverec 20x20m) kolem bodu
4. **API volání**: Voláme ČÚZK API s polygonem souřadnic
5. **Extrakce výměry**: Získáme výměru z odpovědi nebo detailu parcely

## Mapy.com API

**Priorita pro autocomplete**: Mapy.com API je nyní použito jako primární zdroj pro geokódování.

**Dokumentace**: https://api.mapy.com/v1/docs/geocode/

**Endpoint**: `GET /api/v1/suggest`

**Parametry**:
- `query` - hledaný výraz
- `lang=cs` - český jazyk
- `type=regional.address,regional.street,regional.municipality` - typy výsledků
- `locality=cz` - omezení na ČR
- `limit=8` - max počet výsledků

**Výhody Mapy.com API**:
- Přesnější souřadnice pro ČR
- Lepší parsování regionální struktury
- PSČ v odpovědi
- Bounding box pro každou entitu

## Implementace

Funkce `fetchParcelDetails()` v `src/lib/cadastralClient.js`:

### 1. Převod souřadnic
**Funkce**: `convertToSJTSK(lat, lon)`

Zkouší:
- epsg.io službu pro převod WGS84 → EPSG:5514
- Fallback na aproximaci pro ČR

### 2. Vytvoření polygonu
**Funkce**: `createPolygonAroundPoint(x, y, radius)`

Vytvoří čtverec kolem bodu (výchozí radius 10m = čtverec 20x20m)

### 3. Vyhledání parcel podle polygonu
**Endpoint**: `GET /api/v1/parcels?SeznamSouradnic={polygon}`

**Parametr**: `SeznamSouradnic` - JSON pole dvojic souřadnic x,y v metrech (EPSG:5514)

**Příklad polygonu**:
```json
[
  {"y":-1039161.96,"x":-739860.96},
  {"y":-1039156.08,"x":-739788.58},
  {"y":-1039197.24,"x":-739849.20},
  {"y":-1039221.18,"x":-739849.48},
  {"y":-1039161.96,"x":-739860.96}
]
```

**Odpověď**:
```json
{
  "data": [
    {
      "id": 0,
      "typParcely": "PKN",
      "kmenoveCisloParcely": 605,
      "poddeleniCislaParcely": 12,
      "katastralniUzemi": {
        "kod": 999999,
        "nazev": "string"
      }
    }
  ]
}
```

### 4. Detail parcely (pro výměru)
**Endpoint**: `GET /api/v1/parcels/{id}`

Získá detail parcely včetně výměry (`vymera`)

## Headers

Všechna volání zkouší různé formáty autentizace:
```
Authorization: Bearer {API_KEY}
X-API-Key: {API_KEY}
api-key: {API_KEY}
Accept: application/json
```

## Extrakce výměry

Funkce `extractFloorArea()` hledá výměru v těchto polích (v pořadí):
1. `floorArea`
2. `usableFloorArea`
3. `totalFloorArea`
4. `area`
5. `buildingArea`
6. `areas.floorArea`
7. `characteristics.floorArea`

## Chybové stavy

- `401` - Neplatný API klíč nebo chybějící autentizace
- `404` - Budova nenalezena
- `429` - Příliš mnoho požadavků (rate limiting)
- `500` - Chyba serveru

## Fallback

Pokud API selže nebo není klíč nastaven, použije se fallback na metadata z adresy (pokud jsou dostupná).

## Testování

1. **Zkontrolujte API klíč** v `.env` souboru
2. **Otevřete Swagger dokumentaci**: https://api-kn.cuzk.gov.cz/Swagger/index.html
3. **Vyzkoušejte endpointy** přímo v Swagger UI
4. **Sledujte konzoli serveru** - uvidíte, které endpointy se zkouší

## Debugging

V konzoli serveru uvidíte:
- `Trying ČÚZK endpoint: /api/v1/buildings/search` - zkouší se endpoint
- `Found building via /api/v1/buildings/search` - budova nalezena
- `ČÚZK API error: 401` - chyba autentizace
- `No building found via any ČÚZK endpoint` - žádná budova nenalezena

## Poznámky

- API může mít rate limiting - respektujte limity
- Některé endpointy mohou vyžadovat registraci a placený přístup
- Struktura odpovědi se může lišit - implementace zkouší různé varianty
- Pokud API nefunguje, použije se fallback (metadata z adresy)

## Další kroky

1. Ověřte, že máte platný API klíč
2. Zkontrolujte Swagger dokumentaci pro aktuální endpointy
3. Pokud endpointy nefungují, upravte je v `src/lib/cadastralClient.js`
4. Pro produkci zvažte caching výsledků

