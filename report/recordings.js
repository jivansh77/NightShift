export const recordings = {
  "digest": "b2aa56db3a16ff04ef3b14597bbe6a903bd9f517555865d11656e757c53fc1e9",
  "original": {
    "rules": {
      "inventory": "snapshot",
      "recovery": "attempt",
      "discount": "cached"
    },
    "status": "oversold",
    "ledger": [
      {
        "at": 0,
        "orders": []
      },
      {
        "at": 2,
        "orders": [
          {
            "id": "B",
            "quantity": 1,
            "total": 18,
            "key": "B:1"
          },
          {
            "id": "A",
            "quantity": 1,
            "total": 18,
            "key": "A:1"
          }
        ]
      }
    ],
    "receipts": [
      {
        "id": "A",
        "state": "confirmed",
        "confirmation": "Confirmed · $18"
      },
      {
        "id": "B",
        "state": "confirmed",
        "confirmation": "Confirmed · $18"
      }
    ]
  },
  "repaired": {
    "rules": {
      "inventory": "commit",
      "recovery": "intent",
      "discount": "current"
    },
    "status": "pass",
    "ledger": [
      {
        "at": 0,
        "orders": []
      },
      {
        "at": 2,
        "orders": [
          {
            "id": "B",
            "quantity": 1,
            "total": 18,
            "key": "B"
          }
        ]
      }
    ],
    "receipts": [
      {
        "id": "A",
        "state": "sold-out",
        "confirmation": "Sold out"
      },
      {
        "id": "B",
        "state": "confirmed",
        "confirmation": "Confirmed · $18"
      }
    ]
  }
};
