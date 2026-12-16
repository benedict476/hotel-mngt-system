# NOVOTEL RESTAURANT booking prototype

## Run it

Open `index.html` in a browser, or open this folder in VS Code and use a local static server such as Live Server.

## Included

- Guest registration and sign-in, with a show-password option and password hashes.
- Date-based availability and booking history in Kenyan shillings.
- Separate guest and administrator dashboards, with automatic sign-out when switching roles.
- Admin tools for room inventory, rates, guest accounts, cancellations, and editing guest, room, price, and date details on a reservation.
- Direct room-browsing links and a home button on both dashboards.
- Selected booking dates and the current dashboard are restored after a page refresh in the same browser tab.
- Fully booked room cards offer a search for the next available dates.
- Ten room styles: Standard Courtyard, Standard City, Studio City King, Executive Studio, one-, two-, and three-bedroom apartments, Superior Suite, Executive Suite, and Penthouse.
- Six browsable photos per room style and a 30-photo gallery, with room-type filters and a photo viewer.
- Booking detail review with date validation that prevents new bookings in the past.
- Bright/dark theme toggle, a Novotel Nairobi Westlands map, and a footer listing property amenities.
- Responsive layouts and room photography loaded from Unsplash.

## Important

This is a browser-only prototype. Booking data and guest accounts are stored in that browser's local storage; there is no shared database or server-side authentication. The admin access code is checked by frontend code, so it is not secret or suitable for protecting a live system. Before production, move authentication, admin authorization, password hashing, and booking validation to a server and use a database with transactional booking-conflict checks.
