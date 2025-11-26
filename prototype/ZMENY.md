# 📝 Seznam změn - API integrace

## ✅ Co bylo implementováno

### 1. Mapy.cz API integrace
- ✅ Přidána integrace Mapy.cz REST API pro autocomplete adres
- ✅ API klíč uložen v `.env` souboru
- ✅ Fallback na offline databázi, pokud API selže
- **Soubor**: `src/lib/addressLookup.js`

### 2. Katastrální API integrace
- ✅ Přidána integrace katastrálního API pro získání výměry
- ✅ API klíč uložen v `.env` souboru
- ✅ Fallback na metadata z adresy, pokud API selže
- **Soubor**: `src/lib/cadastralClient.js`
- **POZNÁMKA**: Endpoint může být potřeba upravit podle konkrétního API poskytovatele

### 3. Claude AI integrace
- ✅ Přidána integrace Claude AI pro inteligentní odhad ceny
- ✅ API klíč uložen v `.env` souboru
- ✅ Fallback na deterministický algoritmus, pokud AI selže
- ✅ Prompt v češtině pro lepší výsledky
- **Soubor**: `src/lib/estimator.js`

### 4. Zobrazení PIN kódu
- ✅ PIN se nyní vždy zobrazuje na obrazovce (bez e-mailu)
- ✅ Odstraněna podmínka pro dev režim
- ✅ PIN se zobrazuje zeleně pro lepší viditelnost
- **Soubory**: `server.js`, `public/app.js`, `public/index.html`

### 5. Konfigurace
- ✅ Vytvořen `.env` soubor s API klíči
- ✅ Přidán `.gitignore` pro ochranu API klíčů
- ✅ Server načítá `.env` soubor při startu
- **Soubory**: `.env`, `.gitignore`, `server.js`

### 6. Dokumentace
- ✅ Vytvořen `docs/API-INTEGRACE.md` s podrobným popisem API
- ✅ Aktualizován `README.md` s informacemi o API integraci
- ✅ Přidány poznámky k fallback mechanismům

## 🔧 Technické změny

### Backend (`server.js`)
- Přidáno načítání `.env` souboru
- Změněn endpoint `/api/send-code` - vždy vrací PIN v poli `code`
- Změněn endpoint `/api/address-suggestions` - nyní async
- Změněn endpoint `/api/cadastral/lookup` - nyní async a přijímá `addressMeta`
- Změněn endpoint `/api/estimate` - nyní async (kvůli Claude AI)

### Frontend (`public/app.js`)
- Upraveno zobrazení PIN kódu (vždy se zobrazí)
- Upraveno volání `/api/cadastral/lookup` - posílá `addressMeta`
- Změněna barva PIN kódu na zelenou

### Nové soubory
- `.env` - API klíče
- `.gitignore` - ochrana citlivých dat
- `docs/API-INTEGRACE.md` - dokumentace API

## ⚠️ Důležité poznámky

1. **Katastrální API**: Endpoint v kódu je příklad. Může být potřeba upravit URL a formát requestu podle vašeho API poskytovatele.

2. **Mapy.cz API**: Zkontrolujte licenční podmínky a požadavky na zobrazení loga.

3. **Claude AI**: Ujistěte se, že máte aktivní účet a kredity na Anthropic.

4. **PIN kód**: Nyní se zobrazuje přímo na obrazovce. Pro produkci doporučujeme přidat e-mailový provider.

## 🚀 Jak otestovat

1. Spusťte server: `npm run dev`
2. Otevřete `http://localhost:4000`
3. Zadejte adresu - měly by se zobrazit návrhy z Mapy.cz API
4. Vyberte adresu - měla by se automaticky doplnit výměra z katastru
5. Vyplňte formulář a zadejte PIN (zobrazí se na obrazovce)
6. Uvidíte odhad ceny z Claude AI

## 📊 Fallback mechanismy

Všechny API mají fallback:
- **Mapy.cz** → Offline databáze adres
- **Katastr** → Metadata z adresy
- **Claude AI** → Deterministický algoritmus

Aplikace funguje i když API selžou nebo nejsou klíče nastaveny.

## 🔐 Bezpečnost

- API klíče jsou v `.env` (není v gitu)
- `.gitignore` chrání citlivá data
- Pro produkci přidejte rate limiting a error tracking

---

**Datum**: 2024  
**Verze**: 0.2.0 (s API integrací)

