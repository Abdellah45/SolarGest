#!/usr/bin/env python3
"""SolarGest presentation simulator: sends predefined readings to Laravel."""

import argparse
import os
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

TIMEZONE = ZoneInfo("Africa/Casablanca")
DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1/simulateur/releves"

# Replace these with the exact serial numbers registered in Admin > Équipements.
READINGS = [
    {"numero_serie": "INV-001", "energie_kwh": 4.8},
    {"numero_serie": "INV-002", "energie_kwh": 5.2},
    {"numero_serie": "INV-003", "energie_kwh": 3.9},
]


def build_timestamp(force_alert_window: bool) -> str:
    now = datetime.now(TIMEZONE)
    if force_alert_window:
        # Backend evaluates alerts for local hours 10:00 <= hour < 16:00.
        now = now.replace(hour=12)
    return now.isoformat(timespec="seconds")


def send_reading(session: requests.Session, api_url: str, timestamp: str, reading: dict) -> bool:
    payload = {
        "numero_serie": reading["numero_serie"],
        "horodatage": timestamp,
        "energie_kwh": reading["energie_kwh"],
    }

    try:
        response = session.post(api_url, json=payload, timeout=10)
    except requests.RequestException as error:
        print(f"[ERROR] {reading['numero_serie']}: cannot reach API: {error}")
        return False

    try:
        body = response.json()
    except ValueError:
        body = {"message": response.text or "Non-JSON response"}

    if response.status_code == 201:
        print(f"[OK] {reading['numero_serie']}: reading saved ({reading['energie_kwh']} kWh)")
        print(f"     Alert created: {'yes' if body.get('alerte_creee') else 'no'}")
        return True

    print(f"[FAILED] {reading['numero_serie']}: HTTP {response.status_code} {body.get('code', '')}")
    print(f"         {body.get('message', response.text)}")
    if response.status_code == 409:
        print("         This reading already exists. Run again with a new timestamp (wait at least one second).")
    elif response.status_code == 404:
        print("         Check that this inverter serial number exists in SolarGest.")
    elif response.status_code == 401:
        print("         Check SIMULATEUR_API_KEY in Laravel .env and in this terminal.")
    return False


def main() -> int:
    parser = argparse.ArgumentParser(description="Send demo readings to the SolarGest API.")
    parser.add_argument("--mode", choices=("normal", "panne"), default="normal",
                        help="normal: predefined positive readings; panne: send 0 kWh for INV-003")
    parser.add_argument("--heure-alerte", action="store_true",
                        help="Use 12:xx Casablanca time so backend alert rules are evaluated")
    args = parser.parse_args()

    api_key = os.getenv("SIMULATEUR_API_KEY")
    if not api_key:
        print("[ERROR] SIMULATEUR_API_KEY is not set in this terminal.")
        print("Export the same key that you configured in back_end/.env.")
        return 1

    api_url = os.getenv("SIMULATEUR_API_URL", DEFAULT_API_URL).rstrip("/")
    timestamp = build_timestamp(args.heure_alerte)
    readings = [item.copy() for item in READINGS]
    if args.mode == "panne":
        readings[-1]["energie_kwh"] = 0.0

    print("SolarGest - demo simulator")
    print(f"API: {api_url}")
    print(f"Mode: {args.mode}")
    print(f"Timestamp (Casablanca): {timestamp}")
    print("-" * 48)

    session = requests.Session()
    session.headers.update({
        "X-API-Key": api_key,
        "Accept": "application/json",
        "Content-Type": "application/json",
    })
    results = [send_reading(session, api_url, timestamp, reading) for reading in readings]
    print("-" * 48)
    print(f"Result: {sum(results)}/{len(results)} readings accepted.")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())