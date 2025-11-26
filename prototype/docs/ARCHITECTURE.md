# Architektura prototypu

## Přehled

```
[UI] public/index.html + app.js (multi-step form)
   ↓ REST fetch
[Node server] server.js
   ├─ /api/address-suggestions → src/lib/addressLookup.js
   ├─ /api/cadastral/lookup    → src/lib/cadastralClient.js (mock ČÚZK)
   ├─ /api/send-code           → src/lib/verificationStore.js (PIN)
   ├─ /api/verify-code         → double opt-in + session token
   └─ /api/estimate            → src/lib/estimator.js (AI heuristika)
```

Všechna data jsou uložena pouze v paměti. Stačí restart a vše je čisté.

## Ověření e-mailu

1. `/api/send-code` uloží lead, vygeneruje PIN (6 číslic) a v dev režimu ho vypíše.
2. `/api/verify-code` porovná PIN, nastaví `verified = true` a vygeneruje `token` (UUID).
3. Token se používá jako Bearer při volání `/api/estimate`. Bez ověření se k odhadu klient nedostane.

Pro produkci je třeba: e-mail provider, anti-spam limit, audit log.

## Katastrální data

`src/lib/cadastralClient.js` zatím vrací údaje z `data/sample-addresses.json`.
Pro přechod na reálný katastr je třeba implementovat SOAP/REST klienta na WSDP ČÚZK a přidat cache (např. Redis).

## AI výpočet

`src/lib/estimator.js` používá deterministické faktory (město, typ, stav, parkování...).
Výstup obsahuje cenu, cenu za m², breakdown a confidence. Na tomto místě lze připojit libovolný model.

## Bezpečnost & GDPR

- Formulář uživatele informuje o zpracování údajů (nutné doplnit odkazy).
- Data se zatím nikam netrvle nepřepisují. Pro produkci přidejte šifrované uložiště + DPA.
- Email verification zajišťuje kvalitnější lead (+ double opt-in pro mailing).
