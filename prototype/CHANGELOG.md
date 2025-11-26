# Changelog

## [0.3.3] - 2024-11-21

### 🔧 Hlavní opravy
- **Kompletní přepracování ČÚZK API integrace** podle oficiální dokumentace
- **Přesný formát polygonu**: Přesně 2 desetinná místa podle specifikace
- **Větší polygon**: Zvětšeno z 20x20m na 100x100m pro lepší pokrytí
- **Více endpointů**: Zkouší se různé možné endpointy (GET i POST)
- **Lepší převod souřadnic**: Více metod pro převod WGS84 → EPSG:5514

### 📝 Technické změny
- `createPolygonAroundPoint()`: Přesné zaokrouhlení na 2 desetinná místa
- `searchParcelsByPolygon()`: Zkouší 4 různé endpointy s GET i POST metodami
- `convertToSJTSK()`: Více metod pro převod (epsg.io, alternativní API, aproximace)
- Detailní debug logování pro každý krok

### 🐛 Opravy
- Opravena syntaktická chyba v `searchParcelsByPolygon()`
- Odstraněn duplicitní kód
- Lepší error handling pro všechny endpointy

---

## [0.3.2] - 2024-11-21

### ✨ Nové funkce
- **Mapy.com API integrace**: Mapy.com API je nyní primární zdroj pro geokódování (místo Nominatim)
- **Lepší parsování adres**: Mapy.com API poskytuje přesnější regionální strukturu a PSČ

### 🔧 Opravy
- **Katastrální vyhledávání**: Používá souřadnice z Mapy.com API pro přesnější výsledky
- **Autocomplete**: Priorita Mapy.com API → Nominatim (fallback)
- **Backend autocomplete**: Také používá Mapy.com API podle dokumentace

### 📝 Technické změny
- Frontend i backend nyní používají Mapy.com Suggest API
- Parsování regionální struktury z Mapy.com odpovědi
- Extrakce PSČ, bounding boxu a dalších metadat

---

## [0.3.1] - 2024-11-21

### ✨ Nové funkce
- **Rozdělená adresa**: Adresa je nyní rozdělena na 3 pole: Ulice a číslo popisné, Město, PSČ
- **Inteligentní autocomplete**: Autocomplete funguje při psaní do ulice i města
- **Automatické vyplnění**: Při výběru z autocomplete se automaticky vyplní všechna pole (ulice, město, PSČ)

### 🔧 Opravy
- **Autocomplete**: Nyní funguje už od 2 znaků a nabízí relevantní výsledky
- **Automatická výměra**: Opraveno - doplňuje se POUZE výměra z katastru, ne pokoje
- **Sample adresy**: Odstraněny - aplikace se spoléhá pouze na Nominatim API
- **Katastrální lookup**: Opraveno - vrací pouze výměru, ne další hodnoty

### 🗑️ Odstraněno
- Sample adresy z `data/sample-addresses.json` (soubor je nyní prázdný)
- Automatické doplňování pokojů (nyní se doplňuje pouze výměra)

### 📝 Technické změny
- Formulář má nyní 3 samostatná pole pro adresu místo jednoho
- Autocomplete hledá kombinací ulice a města
- Nominatim API filtruje pouze relevantní výsledky (house, building, residential)
- Katastrální API vrací pouze `suggestedFloorArea`, nic jiného

---

## [0.3.0] - 2024-11-21

### ✨ Nové funkce
- **Frontend autocomplete**: Autocomplete nyní funguje přímo z frontendu pomocí Nominatim API
- **Světlejší design**: Kompletně přepracovaný design na světlejší styl podle realitycechy.cz
- **Verze na stránce**: Přidán badge s verzí v pravém dolním rohu

### 🔧 Opravy
- **Autocomplete**: Kompletně přepracován - nyní funguje pro jakoukoli adresu v ČR
- **Fallback mechanismus**: Backend API → Nominatim API (frontend) → Offline databáze
- **Pozice suggestions**: Opravena pozice dropdown panelu pro autocomplete

### 🎨 Design změny
- Bílé pozadí místo tmavého
- Světlé barvy a lepší kontrast
- Moderní gradient tlačítka
- Vylepšené hover efekty
- Responzivní design

### 📝 Technické změny
- Autocomplete nyní volá Nominatim API přímo z frontendu (nezávisle na backendu)
- Lepší error handling a fallback mechanismy
- Optimalizované API volání s debouncing

---

## [0.2.0] - 2024-11-21

### ✨ Nové funkce
- Integrace Mapy.cz API pro autocomplete
- Integrace Katastrální API
- Integrace Claude AI pro odhad ceny
- PIN kód se zobrazuje na obrazovce

### 🔧 Opravy
- Opraveno zobrazení PIN kódu
- Přidány fallback mechanismy pro API

---

## [0.1.0] - 2024-11-21

### ✨ První verze
- Základní prototyp formuláře
- 4-krokový proces
- Offline databáze adres
- Deterministický algoritmus pro odhad ceny
