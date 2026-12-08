
import requests
from datetime import datetime, timezone

API_URL = "http://127.0.0.1:8000/api/v1/simulateur/releves"
API_KEY = "YOUR_SIMULATOR_API_KEY"

# Predefined readings for the presentation
readings = [
    {
        "numero_serie": "INV-001",
        "energie_kwh": 4.8
    },
    {
        "numero_serie": "INV-002",
        "energie_kwh": 5.2
    },
    {
        "numero_serie": "INV-003",
        "energie_kwh": 0
    }
]

for reading in readings:
    payload = {
        **reading,
        "horodatage": datetime.now(timezone.utc).isoformat()
    }

    try:
        response = requests.post(
            API_URL,
            json=payload,
            headers={"X-API-Key": API_KEY},
            timeout=10
        )

        print(reading["numero_serie"], response.status_code)
        print(response.json())

    except requests.RequestException as error:
        print("Connection error:", error)
