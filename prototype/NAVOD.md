# 🚀 Rychlý návod k použití

## Krok 1: Spuštění serveru

Otevřete terminál (na Macu: `Cmd + Space`, napište "Terminal") a zadejte:

```bash
cd "/Users/simonzacpal/Library/Mobile Documents/com~apple~CloudDocs/DŮLEŽITÉ/PRACE/realitycechy/prototype"
npm run dev
```

Měli byste vidět:
```
Prototype server listening on http://localhost:4000
```

## Krok 2: Otevření v prohlížeči

Otevřete prohlížeč (Chrome, Safari, Firefox...) a zadejte do adresního řádku:

```
http://localhost:4000
```

## Krok 3: Vyplnění formuláře

### 3.1 Parametry nemovitosti

1. **Adresa**: Začněte psát "Vodičkova" nebo "Praha"
   - Měly by se zobrazit návrhy adres
   - Klikněte na jednu z nich
   - Automaticky se doplní výměra (např. 78 m²)

2. **Typ nemovitosti**: Vyberte z rozbalovacího seznamu
   - Byt
   - Dům
   - Chata/Chalupa

3. **Podlahová plocha**: Měla by být už vyplněná, nebo zadejte ručně (např. 78)

4. **Počet místností**: Zadejte číslo (např. 3)

5. **Stav**: Vyberte z možností
   - Novostavba
   - Po rekonstrukci
   - Standardní stav
   - Před rekonstrukcí

6. **Rok výstavby**: Volitelné (např. 2010)

7. **Parkování**: Vyberte
   - Není
   - Veřejné
   - Vlastní stání

8. Klikněte na **"Pokračovat"**

### 3.2 Kontaktní údaje

1. **Jméno a příjmení**: Zadejte své jméno (např. "Jan Novák")

2. **E-mail**: Zadejte e-mail (např. "jan@example.com")

3. **Telefon**: Zadejte telefon (např. "+420 123 456 789")

4. Klikněte na **"Získat kód"**

5. **DŮLEŽITÉ**: V terminálu a na obrazovce se zobrazí PIN kód (např. "123456")
   - V terminálu uvidíte: `Dev verification code for jan@example.com: 123456`
   - Na obrazovce se PIN zobrazí pod formulářem v šedém textu

### 3.3 Ověření e-mailu

1. Zadejte **PIN kód** (6 číslic), který jste viděli v předchozím kroku

2. Klikněte na **"Ověřit"**

3. Pokud je PIN správný, automaticky se přepnete na výsledek

### 3.4 Výsledek odhadu

Uvidíte:
- **Odhadovaná tržní hodnota** (velké číslo v Kč, např. "7 410 000 Kč")
- **Cena za m²** a **úroveň důvěry** (např. "≈ 95 000 Kč/m² | Důvěra 80 %")
- **Detailní rozklad** faktorů (basePerSqm, propertyFactor, conditionFactor...)

Můžete kliknout na **"Nový odhad"** a začít znovu.

## 📸 Co byste měli vidět

### Úvodní obrazovka
- Modrý/černý gradient pozadí
- Vlevo: text "AI odhad nemovitosti do 2 minut" a popis
- Vpravo: bílý formulář s 4 kroky nahoře

### Po vyplnění a ověření
- Velké číslo s odhadem ceny
- Detailní informace o výpočtu

## ⚠️ Časté problémy a řešení

### Problém: Server neběží
**Řešení**: 
- Zkontrolujte, že jste ve správné složce
- Zkontrolujte, že máte Node.js: `node --version` (mělo by být 18+)
- Zkuste port změnit: `PORT=3000 npm run dev` a pak otevřete `http://localhost:3000`

### Problém: PIN se nezobrazuje
**Řešení**:
- Podívejte se do terminálu, kde běží server – PIN by tam měl být
- Zkontrolujte konzoli prohlížeče (F12 → Console) pro chyby

### Problém: Adresy se nenašly
**Řešení**:
- Zkuste zadat přesně: "Vodičkova 33, Praha" nebo "Brno"
- Nebo zadejte adresu ručně bez použití autocomplete

### Problém: Odhad se nezobrazí
**Řešení**:
- Zkontrolujte, že jste správně zadali PIN (6 číslic)
- Pokud PIN vypršel (10 minut), začněte znovu od kroku 3.2

## 🎯 Tipy pro testování

1. **Rychlý test**: Použijte adresu "Vodičkova 33, Praha" – má všechna data
2. **Různé města**: Zkuste "Brno", "Ostrava", "Plzeň" – každé má jinou základní cenu za m²
3. **Různé typy**: Porovnejte odhad pro byt vs. dům (dům má vyšší cenu)
4. **Stav nemovitosti**: Zkuste "Novostavba" vs. "Před rekonstrukcí" – uvidíte rozdíl

## 📊 Co se děje na pozadí

1. **Autocomplete**: Když zadáte adresu, frontend volá `/api/address-suggestions`
2. **Katastr**: Po výběru adresy se volá `/api/cadastral/lookup` pro výměru
3. **PIN**: Po odeslání kontaktů se volá `/api/send-code` a vygeneruje se PIN
4. **Ověření**: Po zadání PIN se volá `/api/verify-code` a získá se token
5. **Odhad**: Po ověření se volá `/api/estimate` s tokenem a zobrazí se výsledek

Všechna data se ukládají do paměti serveru. Po ukončení serveru (Ctrl+C) se všechno smaže.

## 🔄 Ukončení serveru

Stiskněte v terminálu: `Ctrl + C`

---

**Potřebujete pomoc?** Podívejte se do `README.md` pro podrobnější informace.

