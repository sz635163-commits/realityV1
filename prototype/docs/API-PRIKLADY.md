# 📡 Příklady API volání

Tento dokument obsahuje příklady, jak volat API endpointy přímo (např. pomocí `curl` nebo Postman).

## 🔍 1. Vyhledávání adres

**GET** `/api/address-suggestions?q={dotaz}`

### Příklad:
```bash
curl "http://localhost:4000/api/address-suggestions?q=Vodičkova"
```

### Odpověď:
```json
{
  "suggestions": [
    {
      "label": "Vodičkova 33, Praha",
      "value": "Vodičkova 33, Praha",
      "meta": {
        "street": "Vodičkova",
        "number": "33",
        "city": "Praha",
        "postalCode": "11000",
        "latitude": 50.0818,
        "longitude": 14.4233,
        "cadastralArea": "Praha 1",
        "defaultFloorArea": 78
      }
    }
  ]
}
```

---

## 🏠 2. Katastrální lookup

**POST** `/api/cadastral/lookup`

### Příklad:
```bash
curl -X POST http://localhost:4000/api/cadastral/lookup \
  -H "Content-Type: application/json" \
  -d '{"address": "Vodičkova 33, Praha"}'
```

### Odpověď:
```json
{
  "parcel": {
    "cadastralArea": "Praha 1",
    "suggestedFloorArea": 78,
    "locationCoordinates": {
      "lat": 50.0818,
      "lon": 14.4233
    },
    "dataSource": "offline-sample"
  }
}
```

---

## 📧 3. Odeslání PIN kódu

**POST** `/api/send-code`

### Příklad:
```bash
curl -X POST http://localhost:4000/api/send-code \
  -H "Content-Type: application/json" \
  -d '{
    "contact": {
      "name": "Jan Novák",
      "email": "jan@example.com",
      "phone": "+420 123 456 789"
    },
    "property": {
      "address": "Vodičkova 33, Praha",
      "type": "apartment",
      "floorArea": 78,
      "rooms": 3,
      "condition": "standard",
      "city": "Praha"
    }
  }'
```

### Odpověď (development):
```json
{
  "message": "Verification e-mail dispatched",
  "expiresAt": 1234567890123,
  "devPreviewCode": "123456"
}
```

**Poznámka**: V produkci by `devPreviewCode` nebyl v odpovědi, PIN by byl odeslán e-mailem.

---

## ✅ 4. Ověření PIN kódu

**POST** `/api/verify-code`

### Příklad:
```bash
curl -X POST http://localhost:4000/api/verify-code \
  -H "Content-Type: application/json" \
  -d '{
    "email": "jan@example.com",
    "code": "123456"
  }'
```

### Odpověď (úspěch):
```json
{
  "message": "E-mail ověřen",
  "token": "550e8400-e29b-41d4-a716-446655440000",
  "lead": {
    "contact": {
      "name": "Jan Novák",
      "email": "jan@example.com",
      "phone": "+420 123 456 789"
    },
    "property": {
      "address": "Vodičkova 33, Praha",
      "type": "apartment",
      "floorArea": 78,
      "rooms": 3,
      "condition": "standard",
      "city": "Praha"
    }
  }
}
```

### Odpověď (chyba):
```json
{
  "message": "Kód nesouhlasí, zkuste to znovu."
}
```

---

## 💰 5. Získání odhadu ceny

**POST** `/api/estimate`

**DŮLEŽITÉ**: Tento endpoint vyžaduje Bearer token z předchozího kroku!

### Příklad:
```bash
curl -X POST http://localhost:4000/api/estimate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer 550e8400-e29b-41d4-a716-446655440000" \
  -d '{}'
```

### Odpověď:
```json
{
  "estimate": {
    "valuation": 7410000,
    "pricePerSqm": 95000,
    "breakdown": {
      "basePerSqm": 95000,
      "propertyFactor": 1,
      "conditionFactor": 1,
      "liquidityFactor": 0.98,
      "parkingFactor": 1.04,
      "marketMultiplier": 1,
      "area": 78
    },
    "confidence": 0.8
  },
  "meta": {
    "verifiedAt": "2024-01-15T10:30:00.000Z",
    "address": "Vodičkova 33, Praha"
  }
}
```

---

## 🔄 Kompletní workflow (příklad v bash)

```bash
#!/bin/bash

# 1. Vyhledání adresy
ADDRESS=$(curl -s "http://localhost:4000/api/address-suggestions?q=Vodičkova" | jq -r '.suggestions[0].value')

# 2. Katastrální lookup
CADASTRAL=$(curl -s -X POST http://localhost:4000/api/cadastral/lookup \
  -H "Content-Type: application/json" \
  -d "{\"address\": \"$ADDRESS\"}")

# 3. Odeslání PIN
RESPONSE=$(curl -s -X POST http://localhost:4000/api/send-code \
  -H "Content-Type: application/json" \
  -d "{
    \"contact\": {
      \"name\": \"Test User\",
      \"email\": \"test@example.com\",
      \"phone\": \"+420 123 456 789\"
    },
    \"property\": {
      \"address\": \"$ADDRESS\",
      \"type\": \"apartment\",
      \"floorArea\": 78,
      \"rooms\": 3,
      \"condition\": \"standard\",
      \"city\": \"Praha\"
    }
  }")

PIN=$(echo $RESPONSE | jq -r '.devPreviewCode')
echo "PIN kód: $PIN"

# 4. Ověření PIN
TOKEN=$(curl -s -X POST http://localhost:4000/api/verify-code \
  -H "Content-Type: application/json" \
  -d "{\"email\": \"test@example.com\", \"code\": \"$PIN\"}" | jq -r '.token')

echo "Token: $TOKEN"

# 5. Získání odhadu
ESTIMATE=$(curl -s -X POST http://localhost:4000/api/estimate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{}')

echo "Odhad:"
echo $ESTIMATE | jq '.estimate.valuation'
```

---

## 🧪 Testování s Postman

1. **Import kolekce**: Vytvořte novou kolekci v Postman
2. **Nastavte proměnnou**: `base_url = http://localhost:4000`
3. **Vytvořte requesty** pro každý endpoint
4. **Pro `/api/estimate`**: V sekci "Headers" přidejte:
   - Key: `Authorization`
   - Value: `Bearer {token}` (token získáte z `/api/verify-code`)

---

## ⚠️ Chybové stavy

### 400 Bad Request
```json
{
  "message": "Missing required fields"
}
```

### 401 Unauthorized
```json
{
  "message": "Session expired. Verify e-mail again."
}
```

### 404 Not Found
```json
{
  "message": "Zadaná adresa se nenašla v offline vzorku."
}
```

### 500 Internal Server Error
```json
{
  "message": "Internal server error"
}
```

---

## 📝 Poznámky

- Všechny endpointy vracejí JSON
- Content-Type musí být `application/json` pro POST requesty
- Token pro `/api/estimate` je platný pouze pro jednu session (v prototypu do restartu serveru)
- PIN kód je platný 10 minut
- V produkci by měl být rate limiting (max 5 requestů za minutu z jedné IP)

