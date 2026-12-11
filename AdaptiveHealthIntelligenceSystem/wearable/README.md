# Wearable Device Integration

This folder contains the wearable bridge for the Adaptive Health Intelligence System.

## Supported Devices (ready to configure)

| Device | Provider Class | Setup Required |
|---|---|---|
| Any BLE smartwatch | `BLEWearableProvider` | MAC address + pip install bleak |
| Google Fit / Wear OS | `GoogleFitProvider` | OAuth2 token |
| Fitbit | `FitbitProvider` | OAuth2 token from dev.fitbit.com |
| Samsung Galaxy Watch | `SamsungHealthProvider` | Local Android bridge |
| Testing (no device) | `MockWearableProvider` | Nothing — works now |

## Quick Start (Mock / Test Mode)

```powershell
# From project root
python wearable/wearable_bridge.py
```

This runs the mock provider and pushes simulated vitals to the backend every 15 seconds.

## Connect a Real Device

Edit `wearable_bridge.py` bottom section:

```python
# BLE Watch (Bluetooth)
provider = BLEWearableProvider("AA:BB:CC:DD:EE:FF", "My Watch")

# OR Fitbit
provider = FitbitProvider("your_fitbit_access_token")

# OR Google Fit
provider = GoogleFitProvider("your_google_access_token")
```

Also set your `PATIENT_ID` and `TOKEN` from the app.

## Architecture

```
Wearable Device
      ↓  (BLE / REST API)
WearableProvider (reads data)
      ↓
WearableBridge (formats + pushes)
      ↓  (HTTP POST)
Backend /api/observations
      ↓
Dashboard (shows live vitals)
```
