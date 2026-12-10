# RideVista — Ride-hailing platform prototype

RideVista is a polished ride-hailing product prototype with rider, driver, and operations concepts. The GitHub Pages demo focuses on the visible product experience and uses Leaflet with OpenStreetMap tiles so the map works without a paid API key.

## Live demo

After the GitHub Pages workflow completes, open:

`https://codChirag.github.io/RideVista/`

If this is the first deployment, set the repository's **Settings → Pages** source to **GitHub Actions**.

## Demo capabilities

- Map with live-looking nearby vehicle markers and route drawing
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
