# RideVista — Ride-hailing platform prototype

RideVista is a polished ride-hailing product prototype with rider, driver, and operations concepts. The map supports Google Maps when a restricted browser key is supplied through GitHub Actions, with a Leaflet/OpenStreetMap fallback when no key is configured.

## Live demo

After the GitHub Pages workflow completes, open:

`https://codChirag.github.io/RideVista/`

If this is the first deployment, set the repository's **Settings → Pages** source to **GitHub Actions**.

## Optional Google Maps setup

The public repository intentionally does not contain the Google Maps key. To enable Google Maps on the deployed site:

1. In Google Cloud, restrict the browser key by HTTP referrer to `https://codChirag.github.io/RideVista/*` and your local development origin. Restrict the key to the Maps JavaScript API.
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Create the secret `RIDEVISTA_GOOGLE_MAPS_API_KEY` and paste the restricted key as its value.
4. Run the **Deploy RideVista to GitHub Pages** workflow again.

The workflow generates `config.js` during deployment. The key is never committed to the repository. If the secret is absent or Google Maps fails to load, the app automatically uses the backup Leaflet map.

## Demo capabilities

- Map with live-looking nearby vehicle markers and route drawing (Google Maps or Leaflet fallback)
- Pickup and destination search with saved destination shortcuts
- Geolocation button with graceful permission fallback
- Multiple vehicle types including Go, Comfort, Auto, Moto, XL, and Premier
- Capacity, estimated arrival, fare range, and route-based fare changes
- Ride request lifecycle with driver matching and driver arrival state
- Wallet balance, top-up simulation, payment-method switching, and transactions
- Activity history and continue-ready ride records
- Account area with preferences, saved places, invite, privacy, and driver onboarding states
- Safety centre, trip support, responsive mobile navigation, and accessible controls
- PHP rider, driver, admin, authentication, and fare files retained under `src/` for server deployment

## Run locally when needed

The deployed demo does not require localhost. For local development, serve the repository with any static server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Backend path

The original PHP flow remains in the repository under `src/`. A full production deployment would connect the frontend to a PHP API and MySQL database for authentication, live driver availability, trip state, wallet ledger, notifications, and secure payment processing. The demo uses browser storage and simulated state so it can run from GitHub Pages without exposing credentials.
