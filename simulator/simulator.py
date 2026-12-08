#!/usr/bin/env python3
"""SolarGest continuous solar-production simulator.

The simulator discovers registered inverters from Laravel and sends one
hourly energy reading per inverter. By default, one simulated hour passes
every 10 real seconds.
"""

import argparse
import os
import random
import sys
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import requests


TIMEZONE = ZoneInfo("Africa/Casablanca")
DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1/simulateur/releves"

# Approximate hourly solar-production profile.
# Values are relative production factors, not percentages.
SOLAR_PROFILE = {
    6: 0.05,
    7: 0.15,
    8: 0.35,
    9: 0.65,
    10: 0.95,
    11: 1.20,
    12: 1.35,
    13: 1.30,
    14: 1.15,
    15: 0.95,
    16: 0.70,
    17: 0.35,
    18: 0.05,
}


def build_timestamp(simulated_time: datetime) -> str:
    """Return an ISO-8601 timestamp with the Casablanca timezone."""
    return simulated_time.isoformat(timespec="seconds")


def discover_equipements(
    session: requests.Session, api_url: str
) -> list[dict] | None:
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
            print("        Check SIMULATEUR_API_KEY in Laravel .env and this terminal.")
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

        if seuil < 0:
            print(f"[WARNING] Ignoring {numero_serie}: negative production threshold.")
            continue

        valid_equipements.append(
            {
                "numero_serie": numero_serie,
                "nom": equipement.get("nom") or numero_serie,
                "seuil_production_faible_kwh": seuil,
            }
        )

    return valid_equipements


def production_for_hour(hour: int, threshold: float) -> float:
    """Generate realistic synthetic energy for one simulated hour.

    During the backend's alert window (10:00-15:59), normal readings are
    deliberately kept above the plant threshold. Outside that window,
    production follows the solar profile and can naturally be low or zero.
    """
    factor = SOLAR_PROFILE.get(hour, 0.0)

    if factor <= 0:
        return 0.0

    if 10 <= hour < 16:
        # Keep normal production safely above the alert threshold.
        energy = threshold + 2.0 + (6.0 * factor)
        energy += random.uniform(-0.8, 0.8)
    else:
        # Morning/evening production is lower; these hours are outside
        # the current backend alert-evaluation window.
        energy = (threshold + 8.0) * factor
        energy += random.uniform(-0.5, 0.5)

    return round(max(0.0, energy), 2)


def build_readings(
    equipements: list[dict],
    simulated_time: datetime,
    panne_numero_serie: str | None,
) -> list[dict]:
    """Create one hourly reading per discovered inverter."""
    readings = []

    for equipement in equipements:
        numero_serie = equipement["numero_serie"]
        threshold = equipement["seuil_production_faible_kwh"]

        if numero_serie == panne_numero_serie:
            energie = 0.0
        else:
            energie = production_for_hour(simulated_time.hour, threshold)

        readings.append(
            {
                "numero_serie": numero_serie,
                "energie_kwh": energie,
            }
        )

    return readings


def send_reading(
    session: requests.Session,
    api_url: str,
    timestamp: str,
    reading: dict,
) -> bool:
    """Send one reading to Laravel."""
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
            f"{reading['energie_kwh']:.2f} kWh saved"
        )
        print(f"     Alert created: {'yes' if body.get('alerte_creee') else 'no'}")
        return True

    print(
        f"[FAILED] {reading['numero_serie']}: "
        f"HTTP {response.status_code} {body.get('code', '')}"
    )
    print(f"         {body.get('message', response.text)}")

    if response.status_code == 409:
        print("         This timestamp already exists for this inverter.")
    elif response.status_code == 404:
        print("         The inverter may have been removed since discovery.")
    elif response.status_code == 401:
        print("         Check SIMULATEUR_API_KEY in Laravel .env and this terminal.")

    return False


def run_cycle(
    session: requests.Session,
    api_url: str,
    simulated_time: datetime,
    mode: str,
    panne_numero_serie: str | None,
) -> tuple[int, int] | None:
    """Discover inverters and submit the readings for one simulated hour.

    Return None when discovery fails, otherwise return (accepted, attempted).
    """
    timestamp = build_timestamp(simulated_time)
    print()
    print("=" * 64)
    print(f"Simulated time: {timestamp}")
    print("Discovering registered inverters...")

    equipements = discover_equipements(session, api_url)
    if equipements is None:
        print("[WARNING] This cycle could not be completed.")
        return None

    if not equipements:
        print("[INFO] No inverters are registered. Will check again next cycle.")
        return 0, 0

    if mode == "panne":
        known_serials = [item["numero_serie"] for item in equipements]
        if panne_numero_serie not in known_serials:
            print(
                f"[WARNING] {panne_numero_serie} is not registered yet. "
                "No failure will be simulated for this cycle."
            )

    readings = build_readings(
        equipements,
        simulated_time,
        panne_numero_serie if mode == "panne" else None,
    )

    print(f"Found {len(equipements)} inverter(s):")
    for equipement, reading in zip(equipements, readings):
        print(
            f"  - {equipement['numero_serie']} "
            f"({equipement['nom']}): {reading['energie_kwh']:.2f} kWh"
        )

    accepted = 0
    attempted = 0

    for reading in readings:
        attempted += 1
        if send_reading(session, api_url, timestamp, reading):
            accepted += 1

    print("-" * 64)
    print(f"Cycle result: {accepted}/{attempted} readings accepted.")
    return accepted, attempted


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Continuously simulate SolarGest inverter production. "
            "Default: one simulated hour every 10 seconds."
        )
    )
    parser.add_argument(
        "--mode",
        choices=("normal", "panne"),
        default="normal",
        help="normal production, or zero production for one selected inverter",
    )
    parser.add_argument(
        "--numero-serie",
        help="Inverter serial number to put in panne mode",
    )
    parser.add_argument(
        "--interval",
        type=float,
        default=10.0,
        help="Real seconds between simulated hourly readings (default: 10)",
    )
    parser.add_argument(
        "--start-hour",
        type=int,
        default=None,
        help="Hour (0-23) at which the simulation starts; default: 9",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Send one cycle and exit instead of running continuously",
    )
    parser.add_argument(
        "--heure-alerte",
        action="store_true",
        help="Compatibility option: start at 12:xx so alert rules are evaluated",
    )
    args = parser.parse_args()

    if args.mode == "panne" and not args.numero_serie:
        parser.error("--numero-serie is required when --mode panne is selected.")
    if args.mode == "normal" and args.numero_serie:
        parser.error("--numero-serie can only be used with --mode panne.")
    if args.interval <= 0:
        parser.error("--interval must be greater than zero.")
    if args.start_hour is not None and not 0 <= args.start_hour <= 23:
        parser.error("--start-hour must be between 0 and 23.")
    if args.heure_alerte and args.start_hour is not None:
        parser.error("Use either --heure-alerte or --start-hour, not both.")

    api_key = os.getenv("SIMULATEUR_API_KEY")
    if not api_key:
        print("[ERROR] SIMULATEUR_API_KEY is not set in this terminal.")
        print("Export the same key configured in back_end/.env.")
        return 1

    api_url = os.getenv("SIMULATEUR_API_URL", DEFAULT_API_URL).rstrip("/")

    start_hour = (
        12 if args.heure_alerte
        else args.start_hour if args.start_hour is not None
        else 9
    )

    # Keep today's date and current minute/second, but choose a useful
    # starting hour for the demonstration. Each later cycle advances by
    # exactly one simulated hour.
    now = datetime.now(TIMEZONE)
    simulated_time = now.replace(hour=start_hour, microsecond=0)

    session = requests.Session()
    session.headers.update(
        {
            "X-API-Key": api_key,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
    )

    print("SolarGest - continuous simulator")
    print(f"API: {api_url}")
    print(f"Mode: {args.mode}")
    if args.mode == "panne":
        print(f"Failure target: {args.numero_serie}")
    print(f"Start time (Casablanca): {build_timestamp(simulated_time)}")
    print(f"Simulation speed: 1 simulated hour every {args.interval:g} real seconds")
    print("Inverters are rediscovered on every cycle.")
    print("Press Ctrl+C to stop.")

    cycle_number = 0

    try:
        while True:
            cycle_number += 1
            result = run_cycle(
                session,
                api_url,
                simulated_time,
                args.mode,
                args.numero_serie,
            )

            if args.once:
                if result is None:
                    return 1
                accepted, attempted = result
                return 0 if accepted == attempted else 1

            simulated_time += timedelta(hours=1)
            print(
                f"Next cycle in {args.interval:g} seconds "
                               f"(cycle {cycle_number} complete)..."
            )
            time.sleep(args.interval)

    except KeyboardInterrupt:
        print()
        print("Simulator stopped by user.")
        return 0
    finally:
        session.close()


if __name__ == "__main__":
    sys.exit(main())