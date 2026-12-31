# GharKaaj

Local Service Booking and Management Platform

This is my Second Year Project for BSc (Hons) Computing at Itahari International College. It is a full-stack web application where customers can request local home services, and verified technicians can accept the job, give a price, do the work and get paid.

Student: Krish Shah
Supervisor: Binu Rai
Pathway: Entrepreneurship

## The problem

When a fan stops working or the refrigerator stops cooling, most people do not know who to call. They ask neighbours, relatives or friends, or search online. They cannot be sure the technician is genuine, whether he works in their area, or what the work will cost. There is no agreed price and no record of what was done.

GharKaaj puts the whole process in one place. The customer describes the problem, a suitable technician is found, the price is agreed before any work starts, and the customer pays only after the service is finished.

## How it works

```mermaid
flowchart TD
    A[Customer creates a service request] --> B[System finds matching providers]
    B --> C[A provider accepts the request]
    C --> D[Provider sends a quotation]
    D --> E{Customer decision}
    E -- Accepts --> F[Booking confirmed]
    E -- Rejects --> B
    F --> G[Provider reports arrival]
    G --> H[Customer confirms arrival]
    H --> I[Service in progress]
    I --> J[Provider completes the service]
    J --> K[Customer pays]
    K --> L[Customer reviews the provider]
    L --> M[Saved in service history]
```

Payment always comes after the service is completed, never when the technician arrives.

## Users

There are three roles in the system.

A customer can register, create a service request, look at the quotation from a provider, accept or reject it, confirm that the technician arrived, pay after the work, leave a review and see past services.

A service provider (electrician, plumber, appliance repair technician and so on) can set up a profile with skills, service areas and availability. Matching requests show up for them. They can accept or decline, send a quotation, report their arrival, complete the job and see their ratings.

An admin approves or rejects provider registrations, manages the service categories and services, keeps an eye on requests, bookings and payments, and can suspend users.

## What is built so far

- The database design (ERD and SQL schema with 18 tables), WBS and Gantt chart
- The six main wireframes for the customer, provider and admin screens
- Registration and login with role-based access (JWT + bcrypt)
- A home page and a separate dashboard for each of the three roles
- Admin: add, edit, deactivate and delete service categories and services
- Provider profile: experience, ID number, skills, service areas, weekly availability and an "available for new requests" switch
- Admin provider verification: approve, or reject with a reason; a rejected provider can fix the profile and send it again
- Customer service request form (wireframe 1) that creates a ticket number such as GK-20261204-0001
- Customer "My Requests" page to view and cancel requests (only before a booking exists)
- Provider "New Requests" page with basic matching: approved and available provider, skill, service area, working time and workload
- Provider accepts a matching request; only the first provider can take it (atomic claim in one SQL UPDATE)
- Provider declines a request (it is hidden for that provider) or withdraws before sending a quotation
- Provider "My Jobs" page; the customer's phone and house number are shown only after accepting
- Provider sends a quotation (amount and what is included)
- Customer accepts or rejects the quotation; rejecting sends the request back to other providers
- Accepting creates a booking with a booking number such as BK-20261218-0001; customer "My Bookings" page
- Provider presses "I've Arrived", the customer presses "Confirm Arrival"
- Provider can start the service only after the customer confirmed the arrival (status IN_PROGRESS)
- Provider completes the service with work performed, materials used and notes
- Customer sees the completion details; a payment request (PENDING) is created automatically after completion
- Payment after completion: clearly labelled simulated eSewa / Khalti / QR payment (no real money)
- Payment receipt with transaction reference; the booking becomes PAID
- Customer rates (1 to 5 stars) and reviews the provider after payment, once per booking
- Provider average rating shown to customers on quotations and bookings; provider sees own reviews
- Customer service history and provider job history with total earnings
- In-app notifications with a bell counter (accepted, quotation, booking, arrival, completion, payment, review)
- Admin user management: search, filter by role, suspend and activate accounts
- Admin monitoring of requests and bookings with search and status filters
- Admin payments list and review moderation (hide / show a review)

The rest of the workflow (statistics, account settings and booking cancellation) is still to be built. I will update this file as each part is finished.

## Progress by supervisor meeting

| Meeting | Date | Shown to supervisor |
|---|---|---|
| 1 | 2026-10-02 | Idea approved; payment workflow to be added to the proposal |
| 2 | 2026-11-20 | ERD, wireframes and GitHub repository presented |
| 3 | 2026-11-27 | WBS, Gantt chart and authentication presented |
| 4 | 2026-12-04 | Service catalogue, provider profile and provider verification presented |
| 5 | 2026-12-11 | Service requests, provider matching, accept / decline and My Jobs |

## Main features planned

- Service categories and services managed by the admin
- Provider profiles with skills, service areas, availability and admin approval
- Manual service request form
- Matching of requests to providers by skill, area, availability and workload
- Provider accepting a request (only the first provider can take it) and sending a quotation
- Customer accepting or rejecting the quotation, which creates the booking
- Arrival reported by the provider and confirmed by the customer
- Service completion form
- Payment after completion (a demo flow with QR, eSewa and Khalti style options, no real money)
- Reviews and ratings, service history for customers and job history for providers
- Dashboards, search and filters

Things like AI-assisted requests, exact GPS distance and OTP verification are only ideas for later. The system does not depend on them.

## Technology

- Frontend: React (Vite), React Router and plain CSS
- Backend: Node.js and Express
- Database: MySQL
- Login: JWT tokens and bcrypt password hashing
- Tools: Git, GitHub and VS Code

## Running it on your computer

You need Node.js 18 or newer and MySQL 8.

1. Create the database. In MySQL Workbench, run `database/schema.sql` first and then `database/seed.sql`. (If you created the database with an older version, run the files in `database/migrations` once, in date order, instead of recreating it.) Or from a terminal:

   ```
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```

2. Set up the backend:

   ```
   cd Backend
   npm install
   ```

   Make a copy of `.env.example`, name it `.env`, and fill in your MySQL password and any long random text for `JWT_SECRET`. The `.env` file is ignored by Git, so it never goes to GitHub.

3. Create the first admin account (admins cannot register on the website):

   ```
   npm run create-admin
   ```

4. Start the backend. It runs on port 3000.

   ```
   npm start
   ```

5. Open a second terminal and start the frontend:

   ```
   cd Frontend
   npm install
   npm run dev
   ```

Then open http://localhost:5173 in the browser. Keep both terminals running. On Windows, use Command Prompt if PowerShell blocks npm.

## Folder structure

```
GharKaaj/
  Backend/
    config/         database connection
    controllers/    one file per feature (auth, catalogue, provider, requests ...)
    middleware/     token check and role check
    routes/
    scripts/        creates the first admin
    server.js
  Frontend/
    src/
      Assets/
      CSS/
      Components/
      JS/           login helper functions
      Pages/
      App.jsx
      main.jsx
  database/         schema.sql and seed.sql
  docs/             ERD, WBS, Gantt chart and database notes
```

## Request and booking status

A service request moves through OPEN, ACCEPTED, QUOTE_SUBMITTED and BOOKED, and it can also be CANCELLED.

After the booking is created it moves through BOOKED, ARRIVED, IN_PROGRESS, SERVICE_COMPLETED, PAYMENT_PENDING, PAID and REVIEWED.

The backend will block any invalid jump between these statuses. More detail is in `docs/database-design.md`.

## Database

The ERD is in `docs/erd/GharKaaj_ERD.pdf`. The reasons behind the design are written in `docs/database-design.md`. The SQL files are in the `database` folder.

## API

Login
- `POST /api/auth/register` registers a customer or a provider
- `POST /api/auth/login` logs in and returns a token
- `GET /api/auth/me` returns the details of the logged-in user

Catalogue (admin only)
- `GET/POST /api/admin/categories`, `PUT/DELETE /api/admin/categories/:id`
- `GET/POST /api/admin/services`, `PUT/DELETE /api/admin/services/:id`

Catalogue (any logged-in user, only active items)
- `GET /api/catalogue/services`
- `GET /api/catalogue/areas`

Provider profile (provider only)
- `GET /api/provider/profile`
- `PUT /api/provider/profile` (about me, experience, ID number, available switch)
- `PUT /api/provider/skills` with `{ "serviceIds": [6, 8] }`
- `PUT /api/provider/areas` with `{ "areaIds": [2, 3] }`
- `PUT /api/provider/availability` with `{ "slots": [{ "dayOfWeek": 1, "startTime": "09:00", "endTime": "17:00" }] }`
- `POST /api/provider/resubmit` (rejected provider sends the profile again)

Provider verification (admin only)
- `GET /api/admin/providers`
- `GET /api/admin/providers/:id`
- `PATCH /api/admin/providers/:id/verification` with `{ "decision": "APPROVED" }` or `{ "decision": "REJECTED", "reason": "..." }`

Service requests (customer only)
- `POST /api/customer/requests` creates a request and returns the ticket number
- `GET /api/customer/requests`, `GET /api/customer/requests/:id`
- `PATCH /api/customer/requests/:id/cancel` with `{ "reason": "..." }`

Matching (provider only)
- `GET /api/provider/requests` returns the OPEN requests that match the logged-in provider

Accepting jobs (provider only)
- `POST /api/provider/requests/:id/accept` (first valid provider wins, others get 409)
- `POST /api/provider/requests/:id/decline` with `{ "reason": "..." }`
- `GET /api/provider/jobs` accepted requests and bookings of the provider
- `POST /api/provider/jobs/:id/withdraw` gives an accepted request back before quoting

Quotation and booking
- `POST /api/provider/jobs/:id/quotation` with `{ "amount": 1500, "note": "..." }` (provider)
- `PATCH /api/customer/requests/:id/quotation` with `{ "decision": "ACCEPTED" }` or `{ "decision": "REJECTED", "reason": "..." }` (customer)
- `GET /api/customer/bookings`, `GET /api/customer/bookings/:id` (customer)

Arrival and start (booking)
- `PATCH /api/provider/bookings/:id/arrive` (provider)
- `PATCH /api/customer/bookings/:id/confirm-arrival` (customer)
- `PATCH /api/provider/bookings/:id/start` (provider, only after the confirmation)

Completion
- `PATCH /api/provider/bookings/:id/complete` with `{ "workPerformed": "...", "materialsUsed": "...", "completionNotes": "..." }`; creates the PENDING payment

Payment (customer)
- `POST /api/customer/bookings/:id/pay` with `{ "method": "ESEWA" }` (ESEWA, KHALTI or QR, simulated)
- `GET /api/customer/bookings/:id/receipt`

Reviews
- `POST /api/customer/bookings/:id/review` with `{ "rating": 5, "comment": "..." }` (customer, after payment)
- `GET /api/provider/reviews` (provider)

History and notifications
- `GET /api/customer/history`, `GET /api/provider/history`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` (any user)

Admin monitoring
- `GET /api/admin/monitor/users?role=&status=&search=`, `PATCH /api/admin/monitor/users/:id/status` with `{ "status": "SUSPENDED" }`
- `GET /api/admin/monitor/requests?status=&search=`, `GET /api/admin/monitor/bookings?status=&search=`
- `GET /api/admin/monitor/payments?status=`, `GET /api/admin/monitor/reviews`, `PATCH /api/admin/monitor/reviews/:id/visibility` with `{ "isHidden": true }`
