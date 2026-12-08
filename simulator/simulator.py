#!/usr/bin/env python3
"""SolarGest simulator: discovers registered inverters and sends production readings."""

import argparse
import os
import random
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

TIMEZONE = ZoneInfo("Africa/Casablanca")
DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1/simulateur/releves"


def build_timestamp(force_alert_window: bool) -> str:
    now = datetime.now(TIMEZONE)
    if force_alert_window:
        # Backend evaluates alerts for local hours 10:00 <= hour < 16:00.
        now = now.replace(hour=12)
    return now.isoformat(timespec="seconds")


def discover_equipements(session: requests.Session, api_url: str) -> list[dict] | None:
    """Fetch the current inverter list from Laravel; return None on API errors."""
    equipements_url = api_url.rsplit("/", 1)[0] + "/equipements"

    try:
        response = session.get(equipements_url, timeout=10)
    except requests.RequestException as error:
        print(f"[ERROR] Cannot retrieve the inverter list: {error}")
        return None

    try:
        body = response.json()
    except ValueError:
        body = {}

    if response.status_code != 200:
        print(
            f"[ERROR] Inverter discovery failed: HTTP {response.status_code} "
            f"{body.get('code', '')}"
        )
        print(f"        {body.get('message', response.text)}")
        if response.status_code == 401:
            print("        Check SIMULATEUR_API_KEY in Laravel .env and in this terminal.")
        return None

    equipements = body.get("data") if isinstance(body, dict) else None
    if not isinstance(equipements, list):
        print("[ERROR] The API returned an invalid inverter list.")
        return None

    valid_equipements = []
    for equipement in equipements:
        if not isinstance(equipement, dict):
            continue
        numero_serie = equipement.get("numero_serie")
        seuil = equipement.get("seuil_production_faible_kwh")
        if not isinstance(numero_serie, str) or not numero_serie.strip():
            print("[WARNING] Ignoring an inverter without a serial number.")
            continue
        try:
            seuil = float(seuil)
        except (TypeError, ValueError):
            print(f"[WARNING] Ignoring {numero_serie}: invalid production threshold.")
            continue
        valid_equipements.append({
            "numero_serie": numero_serie,
            "nom": equipement.get("nom") or numero_serie,
            "seuil_production_faible_kwh": seuil,
        })

    return valid_equipements


def build_readings(equipements: list[dict], panne_numero_serie: str | None) -> list[dict]:
    """Create one reading per discovered inverter.

    Normal readings are generated above each inverter's low-production threshold.
    In panne mode, only the selected inverter reports zero production.
    """
    readings = []

    for equipement in equipements:
        seuil = equipement["seuil_production_faible_kwh"]
        energie = round(random.uniform(seuil + 2, seuil + 8), 2)

        if equipement["numero_serie"] == panne_numero_serie:
            energie = 0.0

        readings.append({
            "numero_serie": equipement["numero_serie"],
            "energie_kwh": energie,
        })

    return readings


def send_reading(
    session: requests.Session,
    api_url: str,
    timestamp: str,
    reading: dict,
) -> bool:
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
        print(
            f"[OK] {reading['numero_serie']}: "
            f"{reading['energie_kwh']} kWh saved"
        )
        print(f"     Alert created: {'yes' if body.get('alerte_creee') else 'no'}")
        return True

    print(
        f"[FAILED] {reading['numero_serie']}: "
        f"HTTP {response.status_code} {body.get('code', '')}"
    )
    print(f"         {body.get('message', response.text)}")

    if response.status_code == 409:
        print("         This reading already exists. Run again with a new timestamp.")
    elif response.status_code == 404:
        print("         The inverter may have been removed since discovery.")
    elif response.status_code == 401:
        print("         Check SIMULATEUR_API_KEY in Laravel .env and in this terminal.")

    return False


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Discover SolarGest inverters and send demo production readings."
    )
    parser.add_argument(
        "--mode",
        choices=("normal", "panne"),
        default="normal",
        help="normal: generate production above the threshold; panne: simulate zero production",
    )
    parser.add_argument(
        "--numero-serie",
        help="Inverter serial number to put in panne mode (required with --mode panne)",
    )
    parser.add_argument(
        "--heure-alerte",
        action="store_true",
        help="Use 12:xx Casablanca time so backend alert rules are evaluated",
    )
    args = parser.parse_args()

    if args.mode == "panne" and not args.numero_serie:
        parser.error("--numero-serie is required when --mode panne is selected.")
    if args.mode == "normal" and args.numero_serie:
        parser.error("--numero-serie can only be used with --mode panne.")

    api_key = os.getenv("SIMULATEUR_API_KEY")
    if not api_key:
        print("[ERROR] SIMULATEUR_API_KEY is not set in this terminal.")
        print("Export the same key that you configured in back_end/.env.")
        return 1

    api_url = os.getenv("SIMULATEUR_API_URL", DEFAULT_API_URL).rstrip("/")
    timestamp = build_timestamp(args.heure_alerte)

    session = requests.Session()
    session.headers.update({
        "X-API-Key": api_key,
        "Accept": "application/json",
        "Content-Type": "application/json",
    })

    print("SolarGest - simulator")
    print(f"API: {api_url}")
    print(f"Mode: {args.mode}")
    print(f"Timestamp (Casablanca): {timestamp}")
    print("Retrieving registered inverters...")

    equipements = discover_equipements(session, api_url)
    if equipements is None:
        return 1
    if not equipements:
        print("[INFO] No inverters are registered. Nothing to send.")
        return 0

    known_serials = [item["numero_serie"] for item in equipements]
    if args.mode == "panne" and args.numero_serie not in known_serials:
        print(f"[ERROR] Inverter {args.numero_serie} was not found.")
        print(f"        Available serial numbers: {', '.join(known_serials)}")
        return 1

    readings = build_readings(
        equipements,
        args.numero_serie if args.mode == "panne" else None,
    )

    print(f"Found {len(equipements)} inverter(s):")
    for equipement, reading in zip(equipements, readings):
        print(
            f"  - {equipement['numero_serie']} ({equipement['nom']}): "
            f"{reading['energie_kwh']} kWh"
        )
    print("-" * 56)

    results = [
        send_reading(session, api_url, timestamp, reading)
        for reading in readings
    ]

    print("-" * 56)
    print(f"Result: {sum(results)}/{len(results)} readings accepted.")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())