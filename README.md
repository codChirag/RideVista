# RideVista — Ride-hailing platform prototype

RideVista is a polished ride-hailing product prototype with separate rider and driver experiences. It demonstrates the complete booking loop—from rider request to driver acceptance, arrival, and completion—with responsive layouts, multi-vehicle pricing, account switching, wallet simulation, and map-based route presentation.

## Live demo

After the GitHub Pages workflow completes, open:

`https://codChirag.github.io/RideVista/`

If this is the first deployment, set the repository's **Settings → Pages** source to **GitHub Actions**.

The published demo is configured through GitHub Actions. When the restricted Google Maps browser key is available, the site renders Google Maps; Leaflet/OpenStreetMap remains a deliberate fallback for local development or deployments without the secret.

## Optional Google Maps setup

The public repository intentionally does not contain the Google Maps key. To enable Google Maps on the deployed site:

1. In Google Cloud, restrict the browser key by HTTP referrer to `https://codchirag.github.io/*` and your local development origin. Restrict the key to the Maps JavaScript API. The origin wildcard is intentional because browsers may omit the path from the referrer.
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Create the secret `RIDEVISTA_GOOGLE_MAPS_API_KEY` and paste the restricted key as its value.
4. Run the **Deploy RideVista to GitHub Pages** workflow again.

The workflow generates `runtime-config.js` during deployment. The key is never committed to the repository. The deployment refuses to publish when the secret is missing, so a bad push cannot silently replace a configured Google Maps build with the Leaflet fallback. Local development still uses the backup map when no key is supplied.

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
- Separate Rider and Driver shells: Rider keeps Ride, Activity, Wallet, and Account; Driver keeps the Driver console and Account with driver-specific options
- Demo Rider and Driver logins with logout, role switching, shared ride requests, driver acceptance, arrival, completion, and cross-tab synchronization
- Driver availability toggle, incoming request card, accept/decline actions, arrival updates, and completion state
- PHP rider, driver, admin, authentication, and fare files retained under `src/` for server deployment

## Run locally when needed

The deployed demo does not require localhost. For local development, serve the repository with any static server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Backend path

The original PHP flow remains in the repository under `src/`. A full production deployment would connect the frontend to a PHP API and MySQL database for authentication, live driver availability, trip state, wallet ledger, notifications, and secure payment processing. The demo uses browser storage and simulated state so it can run from GitHub Pages without exposing credentials.

## Rider and Driver demo flow

Use the **Rider** and **Driver** quick-login buttons on the access screen. Open the deployed site in two tabs of the same browser, sign in as Rider in one tab and Driver in the other, then:

1. Sign in as Driver and choose **Go online**.
2. Sign in as Rider in the other tab, choose a destination, and request a ride.
3. Return to the Driver tab and accept the incoming request.
4. The Rider tab updates to show the accepted ride. The Driver can mark arrival and complete the trip.

The static demo uses `sessionStorage` for separate tab sessions and `localStorage` plus `BroadcastChannel` for same-browser communication. Different browsers or devices require the PHP/MySQL backend path; GitHub Pages cannot share mutable ride state between browsers by itself.
