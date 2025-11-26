# 🔍 Debug Režim - Ultimátní Testování

Kompletní debug systém pro sledování všech API volání, requestů, odpovědí a mezistupňů.

## 🚀 Spuštění v Debug Režimu

### Automaticky při `npm run dev`
Debug režim je automaticky zapnutý při spuštění `npm run dev` (nastaveno v `package.json`).

### Manuálně
```bash
DEBUG=true npm run dev
```

## 📊 Co se loguje

### 1. **Autocomplete (Frontend)**
- ✅ Dotaz uživatele
- ✅ Volání Mapy.com API
- ✅ Odpověď z API
- ✅ Parsování výsledků
- ✅ Výběr adresy
- ✅ Metadata uložená do formuláře

### 2. **Autocomplete (Backend)**
- ✅ Request na `/api/address-suggestions`
- ✅ Volání Mapy.com API
- ✅ Odpověď z API
- ✅ Parsování a filtrování výsledků

### 3. **Katastrální Vyhledávání**
- ✅ Začátek procesu
- ✅ Kontrola souřadnic
- ✅ Převod WGS84 → S-JTSK (epsg.io)
- ✅ Vytvoření polygonu
- ✅ Volání ČÚZK API
- ✅ Odpověď z ČÚZK API
- ✅ Extrakce výměry
- ✅ Detail parcely (pokud je potřeba)

### 4. **Všechna API volání**
- ✅ URL endpointu
- ✅ HTTP metoda
- ✅ Headers (s maskovanými API klíči)
- ✅ Request body
- ✅ Response status
- ✅ Response headers
- ✅ Response body

## 🖥️ Debug Rozhraní

### Webové rozhraní
Otevřete v prohlížeči:
```
http://localhost:4000/debug.html
```

**Funkce:**
- 📋 Zobrazení všech logů v reálném čase
- 🔍 Filtrování podle služby (Mapy.com, ČÚZK API, EPSG.io)
- 🔄 Auto-refresh každé 2 sekundy
- 🗑️ Vymazání logů
- 📊 Barevné označení (REQUEST, RESPONSE, ERROR, STEP)

### API Endpointy

#### Získání všech logů
```
GET /api/debug/logs
```

#### Filtrování podle služby
```
GET /api/debug/logs?service=MAPY.COM
GET /api/debug/logs?service=CUZK_API
GET /api/debug/logs?service=EPSG.IO
GET /api/debug/logs?service=KATASTR
```

#### Vymazání logů
```
DELETE /api/debug/logs
```

## 📝 Formát Logů

Každý log obsahuje:
```json
{
  "timestamp": "2024-11-21T12:30:45.123Z",
  "step": "REQUEST [MAPY.COM]",
  "data": {
    "service": "MAPY.COM",
    "url": "https://api.mapy.com/v1/suggest?...",
    "method": "GET",
    "headers": { ... },
    "body": null
  }
}
```

## 🎨 Typy Logů

### REQUEST
Modrá - Odesílá se request na API

### RESPONSE
Zelená - Přichází odpověď z API

### ERROR
Červená - Došlo k chybě

### STEP
Fialová - Mezistupeň procesu

## 🔐 Bezpečnost

- API klíče jsou automaticky maskovány v logách
- Authorization headers jsou skryté
- Citlivé údaje jsou sanitizovány

## 📊 Příklady Debug Výstupu

### Autocomplete Request
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 DEBUG [REQUEST [MAPY.COM]] 12:30:45
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{
  "service": "MAPY.COM",
  "url": "https://api.mapy.com/v1/suggest?query=Vodičkova&...",
  "method": "GET",
  "headers": {
    "Accept": "application/json"
  }
}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Katastrální Vyhledávání
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 DEBUG [KATASTR_STEP_1] 12:30:46
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{
  "description": "Kontrola souřadnic",
  "lat": 50.0818,
  "lon": 14.4233,
  "hasCoordinates": true
}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## 🧪 Testování Scénáře

### 1. Test Autocomplete
1. Otevřete `http://localhost:4000`
2. Otevřete `http://localhost:4000/debug.html` v jiném okně
3. Zadejte adresu do formuláře
4. Sledujte logy v debug rozhraní

### 2. Test Katastrálního Vyhledávání
1. Vyberte adresu z autocomplete
2. Sledujte logy:
   - `KATASTR_START` - začátek
   - `KATASTR_STEP_1` - kontrola souřadnic
   - `KATASTR_STEP_2` - převod souřadnic
   - `KATASTR_STEP_3` - vytvoření polygonu
   - `KATASTR_STEP_4` - volání ČÚZK API
   - `KATASTR_STEP_5` - extrakce výměry
   - `KATASTR_SUCCESS` - úspěch

### 3. Test Chybových Stavů
- Zkuste adresu bez souřadnic
- Zkuste neplatný API klíč
- Sledujte ERROR logy

## 💡 Tipy

1. **Filtrování**: Použijte filtr v debug rozhraní pro zobrazení pouze konkrétní služby
2. **Auto-refresh**: Zapněte auto-refresh pro sledování v reálném čase
3. **Konzole**: Sledujte také konzoli prohlížeče (F12) pro frontend logy
4. **Terminál**: Sledujte terminál serveru pro backend logy

## 🐛 Řešení Problémů

### Logy se nezobrazují
- Zkontrolujte, že je DEBUG=true v prostředí
- Zkontrolujte, že server běží
- Zkontrolujte konzoli prohlížeče pro chyby

### API volání se nelogují
- Zkontrolujte, že debugLogger je importován
- Zkontrolujte, že DEBUG_MODE je true

### Debug rozhraní nefunguje
- Zkontrolujte, že `/api/debug/logs` endpoint funguje
- Zkontrolujte konzoli prohlížeče pro chyby

---

**Verze**: 0.3.2  
**Datum**: 2024-11-21

