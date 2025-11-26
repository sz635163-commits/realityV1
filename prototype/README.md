# Reality Čechy – Prototyp AI odhadu nemovitostí

Kompletní prototyp banneru a formuláře pro získávání leadů pomocí AI odhadu ceny nemovitosti. Systém funguje podobně jako na reas.cz – uživatel vyplní údaje, ověří e-mail PIN kódem a až poté uvidí odhad ceny.

## 📋 Obsah

- [Rychlý start](#rychlý-start)
- [Jak to funguje](#jak-to-funguje)
- [Struktura projektu](#struktura-projektu)
- [Testování](#testování)
- [Příprava na produkci](#příprava-na-produkci)
- [Integrace do existujícího webu](#integrace-do-existujícího-webu)

## 🚀 Rychlý start

### Požadavky

- Node.js verze 18 nebo vyšší
- Příkazový řádek (Terminal)
- API klíče (jsou už nastavené v `.env` souboru)

### Instalace a spuštění

1. **Otevřete terminál** a přejděte do složky projektu:
   ```bash
   cd "/Users/simonzacpal/Library/Mobile Documents/com~apple~CloudDocs/DŮLEŽITÉ/PRACE/realitycechy/prototype"
   ```

2. **Zkontrolujte API klíče** (soubor `.env` už obsahuje vaše klíče):
   - Mapy.cz API klíč
   - Claude AI API klíč
   - Katastrální API klíč

3. **Spusťte server** (není potřeba instalovat žádné balíčky, vše běží na čistém Node.js):
   ```bash
   npm run dev
   ```

3. **Otevřete prohlížeč** a přejděte na:
   ```
   http://localhost:4000
   ```

4. **Vyzkoušejte formulář:**
   - Vyplňte adresu (zkuste "Vodičkova" nebo "Praha")
   - Vyberte typ nemovitosti a další parametry
   - Zadejte kontaktní údaje
   - Po kliknutí na "Získat kód" se v terminálu a na obrazovce zobrazí testovací PIN
   - Zadejte PIN a uvidíte odhad ceny

## 🎯 Jak to funguje

### 4 kroky formuláře

1. **Krok 1: Parametry nemovitosti**
   - Adresa s automatickým doplněním (funguje s offline databází vzorových adres)
   - Typ nemovitosti (byt/dům/chata)
   - Podlahová plocha, počet místností, stav, rok výstavby, parkování
   - Po výběru adresy se automaticky doplní výměra z katastru (mock)

2. **Krok 2: Kontaktní údaje**
   - Jméno, e-mail, telefon
   - Po odeslání se vygeneruje PIN kód

3. **Krok 3: Ověření e-mailu**
   - Zadejte 6místný PIN kód
   - V prototypu se PIN zobrazí přímo na obrazovce a v terminálu
   - Po správném zadání se získá přístupový token

4. **Krok 4: Výsledek odhadu**
   - Zobrazí se odhadovaná tržní hodnota v Kč
   - Cena za m²
   - Úroveň důvěry (confidence)
   - Detailní rozklad faktorů

### Technické detaily

- **Autocomplete adres**: Integrované **Mapy.cz API** pro reálné vyhledávání adres v ČR (fallback na offline databázi)
- **Katastrální data**: Integrované **Katastrální API** pro získání výměry nemovitosti (fallback na metadata z adresy)
- **Ověření PIN**: Kód je platný 10 minut, PIN se zobrazuje přímo na obrazovce (bez e-mailu)
- **AI odhad**: Integrované **Claude AI** pro inteligentní odhad ceny na základě parametrů (fallback na deterministický algoritmus)
- **Uložení leadů**: Data se ukládají pouze do paměti (po restartu serveru se smažou)

## 📁 Struktura projektu

```
prototype/
├── server.js                 # Hlavní server (Node.js HTTP)
├── package.json              # Konfigurace projektu
├── README.md                 # Tento soubor
│
├── public/                   # Frontend soubory
│   ├── index.html           # HTML stránka s formulářem
│   ├── app.js               # JavaScript logika formuláře
│   └── styles.css           # Styly
│
├── src/lib/                  # Backend logika
│   ├── addressLookup.js     # Vyhledávání adres
│   ├── cadastralClient.js   # Mock katastrální API
│   ├── estimator.js         # AI výpočet odhadu
│   └── verificationStore.js # Správa PIN kódů a leadů
│
├── data/
│   └── sample-addresses.json # Vzorové adresy pro autocomplete
│
└── docs/
    └── ARCHITECTURE.md       # Technická dokumentace
```

## 🧪 Testování

### Testovací scénář

1. **Otevřete** `http://localhost:4000`
2. **Krok 1**: Zadejte "Vodičkova" → vyberte "Vodičkova 33, Praha"
   - Mělo by se automaticky doplnit 78 m²
3. **Vyplňte** typ: Byt, místnosti: 3, stav: Standardní, parkování: Vlastní stání
4. **Klikněte** "Pokračovat"
5. **Krok 2**: Zadejte jméno, e-mail, telefon
6. **Klikněte** "Získat kód"
   - V terminálu uvidíte: `Dev verification code for [email]: 123456`
   - Na obrazovce se zobrazí PIN pod formulářem
7. **Krok 3**: Zadejte PIN a klikněte "Ověřit"
8. **Krok 4**: Uvidíte odhad ceny (např. ~7 410 000 Kč pro byt 78 m² v Praze)

### Testovací adresy

V databázi jsou tyto adresy:
- `Vodičkova 33, Praha` → 78 m²
- `Milady Horákové 195/66, Brno` → 92 m²
- `Masarykovo náměstí 15, Ostrava` → 105 m²
- `Smetanovo nábřeží 6, Plzeň` → 120 m²
- `Štefánikova 28, Liberec` → 88 m²

Zkuste zadat část názvu ulice nebo města a měly by se zobrazit návrhy.

## 🔧 Příprava na produkci

### 1. E-mailový provider

**Současný stav**: PIN se zobrazuje přímo na obrazovce (bez e-mailu)

**Co je potřeba**:
- Zaregistrovat se u e-mailového providera (Resend, Mailgun, AWS SES, SendGrid)
- Upravit `server.js` v endpointu `/api/send-code`:

```javascript
// Příklad s Resend
import { Resend } from 'resend';
const resend = new Resend(process.env.RESEND_API_KEY);

// V endpointu /api/send-code:
await resend.emails.send({
  from: 'odhad@realitycechy.cz',
  to: contact.email,
  subject: 'Váš ověřovací kód pro odhad nemovitosti',
  html: `<p>Váš PIN kód: <strong>${result.code}</strong></p><p>Platný 10 minut.</p>`
});

// Odstranit z response pole 'code' a nechat pouze 'message'
```

### 2. Katastrální API

**Současný stav**: ✅ Integrované API (klíč v `.env`)

**Co je potřeba**:
- Ověřit, že endpoint v `src/lib/cadastralClient.js` odpovídá vašemu API poskytovateli
- Pokud máte jiný endpoint, upravte URL v `cadastralClient.js`
- Přidat cache (Redis) pro opakované dotazy
- Přidat error handling pro různé chybové stavy API

### 3. Databáze pro leady

**Současný stav**: Data v paměti (po restartu se smažou)

**Co je potřeba**:
- Zvolit databázi (PostgreSQL, MongoDB, Supabase, Airtable)
- Uložit leady po ověření PIN kódu
- Přidat export do CRM (např. HubSpot, Pipedrive)

**Příklad s JSON souborem** (pro začátek):
```javascript
import fs from 'fs';
const leadsFile = 'leads.json';

// Po ověření PIN:
const lead = { ...outcome.payload, verifiedAt: new Date() };
const leads = JSON.parse(fs.readFileSync(leadsFile, 'utf8') || '[]');
leads.push(lead);
fs.writeFileSync(leadsFile, JSON.stringify(leads, null, 2));
```

### 4. AI model pro odhad

**Současný stav**: ✅ Integrované Claude AI (klíč v `.env`)

**Co je potřeba**:
- Ověřit, že Claude AI API máte aktivní a máte kredity
- Možná upravit prompt v `src/lib/estimator.js` pro lepší výsledky
- Přidat více faktorů do promptu (orientace, patro, balkon, garáž...)
- Zvážit caching výsledků pro stejné parametry

**Fallback**: Pokud Claude AI selže, automaticky se použije deterministický algoritmus

### 5. Autocomplete adres

**Současný stav**: ✅ Integrované Mapy.cz API (klíč v `.env`)

**Co je potřeba**:
- Ověřit licenční podmínky Mapy.cz a požadavky na zobrazení loga
- Zkontrolovat rate limiting (kolik requestů za den/měsíc)
- Přidat caching pro často hledané adresy

## 🔗 Integrace do existujícího webu

### Možnost 1: Iframe

Nejjednodušší způsob – vložte do HTML vašeho webu:

```html
<iframe 
  src="https://vas-server.cz/prototype" 
  width="100%" 
  height="800px"
  frameborder="0">
</iframe>
```

### Možnost 2: React komponenta

Pokud máte React web, můžete extrahovat logiku z `app.js` do komponenty:

```jsx
import { useState } from 'react';

export function ValuationBanner() {
  const [step, setStep] = useState(1);
  // ... logika z app.js
  return (
    <div className="valuation-banner">
      {/* HTML z index.html */}
    </div>
  );
}
```

### Možnost 3: Modal/Popup

Upravte `public/index.html` tak, aby se formulář zobrazoval jako overlay:

```css
.page {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: 9999;
}
```

### Možnost 4: API integrace

Pokud chcete použít pouze backend API, můžete vytvořit vlastní frontend:

```javascript
// Váš frontend volá API:
const response = await fetch('https://vas-server.cz/api/send-code', {
  method: 'POST',
  body: JSON.stringify({ contact, property })
});
```

## ☁️ Nasazení na Vercel

Repo už obsahuje konfiguraci `vercel.json` i serverless vstup `api/index.js`, takže deployment je hotový během pár minut:

1. **CLI & login**
   ```bash
   cd prototype
   npm install -g vercel
   vercel login
   ```
2. **Link projektu**
   ```bash
   vercel link
   ```
   Vyberte existující projekt nebo vytvořte nový (typ „Other“).
3. **Env proměnné** (Vercel → Project → Settings → Environment Variables)
   - `MAPY_CZ_API_KEY`
   - `KATASTR_API_KEY`
   - `CLAUDE_AI_API_KEY`
   - `RESEND_API_KEY` *(pokud chcete reálně posílat PIN e-mailem)*
   - `EMAIL_FROM` *(např. `Reality Cechy <noreply@realitycechy.cz>`; použije se v e-mailu)*
   - `SESSION_SECRET` (libovolný tajný řetězec pro podepisování tokenů)
4. **Deploy**
   ```bash
   vercel --prod
   ```
   - Static files ze složky `public/` servíruje Vercel automaticky.
   - Všechny `/api/*` requesty jdou na `api/index.js`, který používá stejný handler jako lokální `server.js`.
5. **GitHub integration** (volitelné)
   - V dashboardu Vercel → Import Project → vyberte GitHub repo.
   - Každý push na `main` vytvoří nový build a nasazení.

Hotovo – celá aplikace běží čistě na Vercelu bez nutnosti vlastního Node serveru.

## 🐛 Řešení problémů

### Server neběží

- Zkontrolujte, že máte Node.js 18+: `node --version`
- Zkontrolujte, že jste ve správné složce: `pwd`
- Zkontrolujte, že port 4000 není obsazený: `lsof -i :4000`

### PIN se nezobrazuje

- V terminálu by měl být vidět kód po kliknutí na "Získat kód"
- Pokud ne, zkontrolujte konzoli prohlížeče (F12) pro chyby

### Adresy se nenašly

- Zkuste zadat přesný název z `data/sample-addresses.json`
- Nebo zadejte adresu ručně bez autocomplete

### Odhad se nezobrazí

- Zkontrolujte, že jste správně zadali PIN
- Token může vypršet – zkuste znovu od začátku

## 📞 Podpora

Pro dotazy nebo problémy:
- Zkontrolujte `docs/ARCHITECTURE.md` pro technické detaily
- Prohlédněte si kód v `src/lib/` pro pochopení logiky

## 📝 Poznámky

- **GDPR**: Nezapomeňte přidat souhlas se zpracováním osobních údajů a privacy policy
- **Bezpečnost**: V produkci přidejte rate limiting (max 3 pokusy na PIN, max 5 odhadů za den z jedné IP)
- **Analytics**: Přidejte Google Analytics nebo podobný nástroj pro sledování konverzí
- **A/B testování**: Můžete testovat různé texty banneru nebo počet kroků formuláře

---

**Verze**: 0.1.0 (Prototyp)  
**Poslední aktualizace**: 2024
