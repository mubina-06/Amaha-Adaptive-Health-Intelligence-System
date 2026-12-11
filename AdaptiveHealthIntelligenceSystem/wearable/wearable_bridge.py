"""
Wearable Device Integration Bridge
====================================
Adaptive Health Intelligence System — Wearable Module

This file is a scaffold for connecting wearable devices (smartwatches, fitness bands)
to the backend. When you have a physical wearable device, implement the relevant
provider class below and register it in WearableBridge.

Supported integration paths (ready to implement):
  - BLE (Bluetooth Low Energy) via bleak
  - Google Fit / Health Connect (Android)
  - Apple HealthKit (iOS)
  - Garmin Connect IQ
  - Fitbit Web API
  - Samsung Health
  - Polar API
  - Generic WebSocket stream (custom devices)

Install optional deps when needed:
  pip install bleak  # BLE
  pip install requests  # REST-based APIs
"""

from __future__ import annotations

import datetime
import asyncio
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Data models
# ---------------------------------------------------------------------------

@dataclass
class WearableReading:
    """A single reading from a wearable device."""
    device_id: str
    device_name: str
    metric: str            # e.g. "heart_rate", "steps", "spo2", "temperature"
    value: float
    unit: str              # e.g. "bpm", "steps", "%", "°C"
    recorded_at: datetime.datetime = field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc))
    raw: Optional[Dict[str, Any]] = None

    def to_observation_payload(self, patient_id: str) -> dict:
        """Convert to backend /api/observations POST payload."""
        return {
            "patient_id": patient_id,
            "observation_type": self.metric,
            "value": self.value,
            "unit": self.unit,
            "source": f"wearable:{self.device_name}",
            "recorded_at": self.recorded_at.isoformat(),
        }


# ---------------------------------------------------------------------------
# Base provider interface
# ---------------------------------------------------------------------------

class WearableProvider(ABC):
    """Base class for all wearable device providers."""

    name: str = "unknown"

    @abstractmethod
    async def connect(self) -> bool:
        """Establish connection to device. Returns True on success."""
        ...

    @abstractmethod
    async def disconnect(self) -> None:
        """Cleanly disconnect from device."""
        ...

    @abstractmethod
    async def get_latest_readings(self) -> List[WearableReading]:
        """Fetch latest available readings from device."""
        ...

    async def stream(self, callback: Callable[[WearableReading], None], interval_seconds: int = 10) -> None:
        """Poll device at interval and call callback with each reading."""
        logger.info(f"[{self.name}] Starting stream, interval={interval_seconds}s")
        while True:
            try:
                readings = await self.get_latest_readings()
                for r in readings:
                    callback(r)
            except Exception as e:
                logger.warning(f"[{self.name}] Stream error: {e}")
            await asyncio.sleep(interval_seconds)


# ---------------------------------------------------------------------------
# BLE Provider (via bleak — install: pip install bleak)
# ---------------------------------------------------------------------------

class BLEWearableProvider(WearableProvider):
    """
    Bluetooth Low Energy wearable provider.
    Uses the 'bleak' library for cross-platform BLE.

    To activate:
      1. pip install bleak
      2. Set device_address to your watch's BLE MAC address
      3. Set the GATT characteristic UUIDs for your device
    """

    name = "BLE"

    # Standard BLE GATT UUIDs (Heart Rate service)
    HEART_RATE_SERVICE_UUID       = "0000180d-0000-1000-8000-00805f9b34fb"
    HEART_RATE_MEASUREMENT_UUID   = "00002a37-0000-1000-8000-00805f9b34fb"
    BATTERY_LEVEL_UUID            = "00002a19-0000-1000-8000-00805f9b34fb"
    # SpO2 (varies by device — common Polar/Garmin UUID)
    SPO2_UUID                     = "00002a5f-0000-1000-8000-00805f9b34fb"

    def __init__(self, device_address: str, device_name: str = "BLE Watch"):
        self.device_address = device_address
        self.device_name = device_name
        self._client = None

    async def connect(self) -> bool:
        try:
            from bleak import BleakClient  # type: ignore
            self._client = BleakClient(self.device_address)
            await self._client.connect()
            logger.info(f"[BLE] Connected to {self.device_address}")
            return True
        except ImportError:
            logger.error("[BLE] bleak not installed. Run: pip install bleak")
            return False
        except Exception as e:
            logger.error(f"[BLE] Connection failed: {e}")
            return False

    async def disconnect(self) -> None:
        if self._client:
            await self._client.disconnect()
            logger.info("[BLE] Disconnected")

    async def get_latest_readings(self) -> List[WearableReading]:
        if not self._client or not self._client.is_connected:
            logger.warning("[BLE] Not connected")
            return []
        readings = []
        try:
            hr_data = await self._client.read_gatt_char(self.HEART_RATE_MEASUREMENT_UUID)
            hr_value = hr_data[1]
            readings.append(WearableReading(
                device_id=self.device_address,
                device_name=self.device_name,
                metric="heart_rate",
                value=float(hr_value),
                unit="bpm",
            ))
        except Exception as e:
            logger.debug(f"[BLE] Heart rate read failed: {e}")
        return readings


# ---------------------------------------------------------------------------
# Google Fit / Health Connect Provider
# ---------------------------------------------------------------------------

class GoogleFitProvider(WearableProvider):
    """
    Google Fit REST API provider.

    To activate:
      1. Create a Google Cloud project
      2. Enable Fitness API
      3. Create OAuth2 credentials
      4. Set access_token below (or implement OAuth flow)

    Docs: https://developers.google.com/fit/rest/v1/reference
    """

    name = "GoogleFit"

    def __init__(self, access_token: str):
        self.access_token = access_token
        self._base = "https://www.googleapis.com/fitness/v1/users/me"

    async def connect(self) -> bool:
        logger.info("[GoogleFit] Using token-based auth — no persistent connection needed")
        return bool(self.access_token)

    async def disconnect(self) -> None:
        pass

    async def get_latest_readings(self) -> List[WearableReading]:
        try:
            import requests  # type: ignore
        except ImportError:
            logger.error("[GoogleFit] requests not installed. Run: pip install requests")
            return []
        headers = {"Authorization": f"Bearer {self.access_token}"}
        now_ns = int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1e9)
        start_ns = now_ns - int(86400 * 1e9)  # last 24h

        datasets = {
            "heart_rate": "derived:com.google.heart_rate.bpm:com.google.android.gms:merge_heart_rate_bpm",
            "steps": "derived:com.google.step_count.delta:com.google.android.gms:merge_step_deltas",
        }

        readings = []
        for metric, data_source in datasets.items():
            url = f"{self._base}/dataSources/{data_source}/datasets/{start_ns}-{now_ns}"
            try:
                r = requests.get(url, headers=headers, timeout=10)
                r.raise_for_status()
                points = r.json().get("point", [])
                if points:
                    last = points[-1]
                    val = last["value"][0].get("fpVal") or last["value"][0].get("intVal", 0)
                    readings.append(WearableReading(
                        device_id="google_fit",
                        device_name="Google Fit",
                        metric=metric,
                        value=float(val),
                        unit="bpm" if metric == "heart_rate" else "steps",
                        raw=last,
                    ))
            except Exception as e:
                logger.debug(f"[GoogleFit] {metric} failed: {e}")
        return readings


# ---------------------------------------------------------------------------
# Fitbit Provider
# ---------------------------------------------------------------------------

class FitbitProvider(WearableProvider):
    """
    Fitbit Web API provider.

    To activate:
      1. Register app at https://dev.fitbit.com
      2. Implement OAuth2 and get access_token
      3. Pass access_token to constructor

    Docs: https://dev.fitbit.com/build/reference/web-api/
    """

    name = "Fitbit"

    def __init__(self, access_token: str):
        self.access_token = access_token

    async def connect(self) -> bool:
        return bool(self.access_token)

    async def disconnect(self) -> None:
        pass

    async def get_latest_readings(self) -> List[WearableReading]:
        try:
            import requests  # type: ignore
        except ImportError:
            logger.error("[Fitbit] requests not installed. Run: pip install requests")
            return []

        headers = {"Authorization": f"Bearer {self.access_token}"}
        today = datetime.date.today().isoformat()
        readings = []

        endpoints = {
            "heart_rate": f"https://api.fitbit.com/1/user/-/activities/heart/date/{today}/1d.json",
            "steps":      f"https://api.fitbit.com/1/user/-/activities/steps/date/{today}/1d.json",
        }

        for metric, url in endpoints.items():
            try:
                r = requests.get(url, headers=headers, timeout=10)
                r.raise_for_status()
                data = r.json()
                if metric == "heart_rate":
                    resting = data.get("activities-heart", [{}])[0].get("value", {}).get("restingHeartRate")
                    if resting:
                        readings.append(WearableReading(
                            device_id="fitbit", device_name="Fitbit",
                            metric="heart_rate", value=float(resting), unit="bpm",
                        ))
                elif metric == "steps":
                    steps = data.get("activities-steps", [{}])[0].get("value", 0)
                    readings.append(WearableReading(
                        device_id="fitbit", device_name="Fitbit",
                        metric="steps", value=float(steps), unit="steps",
                    ))
            except Exception as e:
                logger.debug(f"[Fitbit] {metric} failed: {e}")
        return readings


# ---------------------------------------------------------------------------
# Samsung Health Provider (placeholder)
# ---------------------------------------------------------------------------

class SamsungHealthProvider(WearableProvider):
    """
    Samsung Health SDK integration placeholder.
    Samsung Health requires the Android SDK — this is a simulation scaffold.

    To integrate on Android:
      - Use Samsung Health SDK for Android in the Kotlin app
      - Expose data via a local HTTP endpoint or intent
      - Connect this provider to that local endpoint
    """

    name = "SamsungHealth"

    def __init__(self, local_endpoint: str = "http://127.0.0.1:9100"):
        self.local_endpoint = local_endpoint

    async def connect(self) -> bool:
        logger.info(f"[SamsungHealth] Connecting to local Android bridge at {self.local_endpoint}")
        return True

    async def disconnect(self) -> None:
        pass

    async def get_latest_readings(self) -> List[WearableReading]:
        try:
            import requests  # type: ignore
            r = requests.get(f"{self.local_endpoint}/vitals", timeout=5)
            r.raise_for_status()
            data = r.json()
            readings = []
            for item in data.get("readings", []):
                readings.append(WearableReading(
                    device_id="samsung_health",
                    device_name="Samsung Health",
                    metric=item["metric"],
                    value=float(item["value"]),
                    unit=item.get("unit", ""),
                ))
            return readings
        except Exception as e:
            logger.debug(f"[SamsungHealth] fetch failed: {e}")
            return []


# ---------------------------------------------------------------------------
# Simulated/Mock Provider (for testing without a physical device)
# ---------------------------------------------------------------------------

class MockWearableProvider(WearableProvider):
    """
    Mock wearable that generates realistic synthetic vitals.
    Use this for testing the pipeline without a physical device.
    """

    name = "MockWatch"

    async def connect(self) -> bool:
        logger.info("[MockWatch] Connected (simulation mode)")
        return True

    async def disconnect(self) -> None:
        logger.info("[MockWatch] Disconnected")

    async def get_latest_readings(self) -> List[WearableReading]:
        import random, math
        t = datetime.datetime.now(datetime.timezone.utc)
        hour = t.hour
        # Realistic variation by time of day
        hr_base = 72 if 6 <= hour <= 22 else 58
        readings = [
            WearableReading("mock-001", "MockWatch", "heart_rate",
                            round(hr_base + random.gauss(0, 5), 1), "bpm"),
            WearableReading("mock-001", "MockWatch", "oxygen_saturation",
                            round(97 + random.gauss(0, 0.5), 1), "%"),
            WearableReading("mock-001", "MockWatch", "steps",
                            float(random.randint(200, 800)), "steps"),
            WearableReading("mock-001", "MockWatch", "temperature",
                            round(36.6 + random.gauss(0, 0.2), 1), "°C"),
        ]
        return readings


# ---------------------------------------------------------------------------
# Main bridge
# ---------------------------------------------------------------------------

class WearableBridge:
    """
    Coordinates a wearable provider and pushes readings to the backend API.

    Usage:
        bridge = WearableBridge(
            provider=MockWearableProvider(),
            backend_url="http://127.0.0.1:8000",
            patient_id="<uuid>",
            token="<jwt>",
        )
        asyncio.run(bridge.run())
    """

    def __init__(
        self,
        provider: WearableProvider,
        backend_url: str,
        patient_id: str,
        token: str,
        interval_seconds: int = 30,
    ):
        self.provider = provider
        self.backend_url = backend_url
        self.patient_id = patient_id
        self.token = token
        self.interval = interval_seconds

    def _push(self, reading: WearableReading) -> None:
        try:
            import requests  # type: ignore
            payload = reading.to_observation_payload(self.patient_id)
            r = requests.post(
                f"{self.backend_url}/api/observations",
                json=payload,
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=10,
            )
            if r.ok:
                logger.info(f"[Bridge] Pushed {reading.metric}={reading.value}{reading.unit}")
            else:
                logger.warning(f"[Bridge] Push failed {r.status_code}: {r.text}")
        except Exception as e:
            logger.warning(f"[Bridge] Push error: {e}")

    async def run(self) -> None:
        connected = await self.provider.connect()
        if not connected:
            logger.error(f"[Bridge] Could not connect to {self.provider.name}")
            return
        logger.info(f"[Bridge] Running with {self.provider.name}, interval={self.interval}s")
        try:
            await self.provider.stream(self._push, self.interval)
        except KeyboardInterrupt:
            logger.info("[Bridge] Stopped by user")
        finally:
            await self.provider.disconnect()


# ---------------------------------------------------------------------------
# CLI entry point (run standalone to test with mock device)
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import sys
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    # --- CONFIGURE THESE ---
    BACKEND_URL  = "http://127.0.0.1:8000"
    PATIENT_ID   = "REPLACE_WITH_PATIENT_UUID"
    TOKEN        = "REPLACE_WITH_JWT_TOKEN"
    INTERVAL_SEC = 15
    # -----------------------

    # To use a real device, replace MockWearableProvider with:
    #   BLEWearableProvider("XX:XX:XX:XX:XX:XX")
    #   FitbitProvider("your_access_token")
    #   GoogleFitProvider("your_access_token")
    #   SamsungHealthProvider()

    provider = MockWearableProvider()
    bridge = WearableBridge(
        provider=provider,
        backend_url=BACKEND_URL,
        patient_id=PATIENT_ID,
        token=TOKEN,
        interval_seconds=INTERVAL_SEC,
    )

    print(f"""
╔══════════════════════════════════════════════════════╗
║       Wearable Bridge — Adaptive Health System       ║
╠══════════════════════════════════════════════════════╣
║  Provider  : {provider.name:<38} ║
║  Backend   : {BACKEND_URL:<38} ║
║  Patient   : {PATIENT_ID[:36]:<38} ║
║  Interval  : {INTERVAL_SEC}s{'':<36} ║
╚══════════════════════════════════════════════════════╝
Press Ctrl+C to stop.
""")

    asyncio.run(bridge.run())
