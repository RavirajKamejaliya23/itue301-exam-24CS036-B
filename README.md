# MediSlot Clinic Appointment Booking System

**Student Name:** Raviraj Kamejaliya  
**Roll Number:** 24CS036  
**Batch:** B1  
**University:** CHARUSAT  
**Institute:** CSPIT  
**Subject:** ITUE301 — Advanced Web Development Frameworks  
**Semester:** 5 (AY 2026–27)  
**Examination:** Open-Book Practical Examination — Set B  
**GitHub Repository:** https://github.com/RavirajKamejaliya23/itue301-exam-24CS036-B.git  

---

## Project Description

MediSlot is a multi-speciality clinic appointment booking platform built to replace manual telephone bookings and handwritten registers. Patients can register, log in, view available doctors with live consultation fee calculation, book in-person or video appointments without slot clashes, filter their appointments client-side, and cancel eligible bookings. Doctors can log into a lazy-loaded Doctor Panel to manage doctor availability (invalidating the in-memory cache) and advance appointment statuses through the clinic workflow.

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, React Router DOM, React Context API (`AuthContext`), `useState`, `useEffect`, `React.lazy`, `Suspense`, Fetch API, Plain CSS
- **Backend:** Node.js, Express.js (CommonJS), MongoDB, Mongoose, `jsonwebtoken`, `bcrypt`, `node-cache`, Node.js built-in `events` (`EventEmitter`), `dotenv`, `cors`

---

## Main Features

- **Role-based Authentication & Authorization:** JWT authentication (1-hour expiry), `bcrypt` password hashing, `authGuard`, and `authorize(...roles)` middleware.
- **Live Fee Calculation:** In-person visits charge `consultationFee`; video consultations charge `Math.round(consultationFee * 0.8)` (20% discount), derived during render on the frontend and enforced authoritatively on the backend.
- **Double-Booking Prevention:** Server-side clash detection (`status: { $ne: 'cancelled' }`) backed by a MongoDB unique partial index (`unique_active_slot`) on `{ doctorId, date, timeSlot }`.
- **Client-Side Filtering & State Updates:** Combined status and visit-type filtering without extra API calls, and single-item state updates on cancellation.
- **Route-Based Code Splitting:** `DoctorPanel` is lazy-loaded with `React.lazy` and `Suspense`.
- **In-Memory Caching:** `GET /api/v1/doctors` is cached for 60 seconds with `node-cache` (`doctors:all`), returning `X-Cache: MISS` or `X-Cache: HIT`, and invalidated on `PATCH /api/v1/doctors/:id`.
- **Event-Driven Background Reminders:** `AppointmentEvents` (`EventEmitter`) emits `appointment-booked` after saving, and `reminderListener.js` simulates a 2-second asynchronous SMS reminder without blocking the `201 Created` response.

---

## Folder Structure

```text
MediSlot/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── NavBar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── MyAppointmentsPage.jsx
│   │   │   └── DoctorPanel.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   ├── Doctor.js
│   │   └── Appointment.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── doctorRoutes.js
│   │   └── appointmentRoutes.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── doctorController.js
│   │   └── appointmentController.js
│   ├── middleware/
│   │   ├── requestLogger.js
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── validateAppointment.js
│   │   ├── notFound.js
│   │   └── errorHandler.js
│   ├── events/
│   │   └── appointmentEvents.js
│   ├── listeners/
│   │   └── reminderListener.js
│   ├── config/
│   │   ├── db.js
│   │   └── cache.js
│   ├── scripts/
│   │   └── seed.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── evidence/
├── testing/
│   ├── MediSlot_Postman_Collection.json
│   ├── run_api_tests.js
│   ├── api_test_results.json
│   └── api_test_results.txt
├── .gitignore
├── .env.example
├── README.md
├── VIVA_GUIDE.md
└── 24CS036_SetB_Report.pdf
```

---

## Prerequisites

- Node.js (v18+ recommended; tested on v24.21.0)
- npm
- MongoDB Server running locally on `mongodb://127.0.0.1:27017` (tested on v8.2.6)

---

## Setup & Startup Instructions

### 1. MongoDB Setup

Ensure the local MongoDB service is running on port `27017`. The application uses the `medislot` database with explicit collection names `User`, `Doctor`, and `Appointment`.

### 2. Environment Variables

Copy the `.env.example` files in `backend/` and `frontend/` to `.env`:

**`backend/.env`:**
```env
MONGO_URI=mongodb://127.0.0.1:27017/medislot
JWT_SECRET=<your-secure-random-secret>
PORT=5000
```

**`frontend/.env`:**
```env
VITE_API_URL=http://localhost:5000/api/v1
```

### 3. Backend Installation, Seeding & Startup

```bash
cd backend
npm install
npm run seed
npm start
```
(Or `node server.js` — backend listens on `http://localhost:5000`.)

### 4. Frontend Installation & Startup

```bash
cd frontend
npm install
npm run dev
```
For production build & preview:
```bash
npm run build
npm run preview
```

---

## Demonstration Login Accounts

Created by `backend/scripts/seed.js` (idempotent):

| Role | Email | Password |
|---|---|---|
| Doctor | `doctor@medislot.demo` | `Password123!` |
| Patient 1 | `patient1@medislot.demo` | `Password123!` |
| Patient 2 | `patient2@medislot.demo` | `Password123!` |

Seeded doctors:
- **Dr. Meera Shah** — General Physician — ₹500 — Available
- **Dr. Aarav Patel** — Cardiologist — ₹800 — Available
- **Dr. Kavya Desai** — Dermatologist — ₹600 — Unavailable

---

## REST API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Public (forces role `patient`) |
| `POST` | `/api/v1/auth/login` | Public |
| `GET` | `/api/v1/doctors` | Public (cached 60s) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor only (invalidates cache) |
| `POST` | `/api/v1/appointments` | Patient only |
| `GET` | `/api/v1/appointments/my` | Patient only |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Appointment owner only |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor only |

---

## Appointment Booking Business Rules

1. **Allowed Time Slots:** `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`.
2. **Visit Types & Fee Calculation:** `in-person` = `consultationFee`; `video` = `Math.round(consultationFee * 0.8)`. Client-supplied fees are ignored.
3. **Date Normalization:** Dates are validated (not in the past) and normalized to midnight UTC.
4. **Double-Booking Prevention:** Any existing non-cancelled appointment for the same doctor, date, and time slot returns `409 Conflict`. Cancelled appointments release the slot for rebooking.
5. **Cancellation & Status Transitions:** Only `booked` appointments can be cancelled by their owner (`403` for non-owners, `400` for other statuses). Doctors can only advance status forward: `booked` → `checked-in` → `in-consultation` → `completed`.

---

## Middleware Pipeline

1. `requestLogger` (global) — logs `[METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]` via `res.on('finish')`.
2. `cors` & `express.json()` — enables CORS (exposing `X-Cache`) and parses JSON bodies.
3. `authGuard` — verifies Bearer JWT and attaches `req.user = { id, role }`.
4. `authorize(...roles)` — enforces role-based access (`403` if unauthorized).
5. `validateAppointment` — validates `doctorId`, `date`, `timeSlot`, and `visitType` before any database query.
6. Route controllers.
7. `notFound` — returns `404` JSON for unknown routes.
8. `errorHandler` — maps Mongoose `ValidationError` (`400`), duplicate key `11000` (`409`), `CastError` (`400`), and unexpected errors (`500`) without exposing stack traces.

---

## Richardson Maturity Model

This API reaches **Richardson Maturity Model Level 2** because it uses resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments`), standard HTTP verbs (`GET`, `POST`, `PATCH`) matching operation semantics, and meaningful HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`).  
It is **not Level 3** because responses do not include HATEOAS hypermedia links (`_links`) guiding clients to subsequent state transitions.

---

## Lazy-Loading Bundle Performance (Task 2)

Measured using `npm run build` (`vite build`):

| Build configuration | Main JS bundle size |
|---|---|
| Before lazy loading | 180.93 kB (gzip: 58.19 kB) |
| After lazy loading | 179.54 kB (gzip: 58.23 kB) + `DoctorPanel` chunk: 2.81 kB (gzip: 1.16 kB) |

**Interpretation:** Moving `DoctorPanel` behind `React.lazy` and `Suspense` split the 2.81 kB doctor-only page out of the initial `index` bundle (reducing the main JS bundle from 180.93 kB to 179.54 kB), so patients never download `DoctorPanel` code unless `/doctor` is visited.

---

## Cache Performance Measurements (Task 5)

Measured against the running Express + MongoDB server (`GET /api/v1/doctors`, with cache invalidated via `PATCH /api/v1/doctors/:id` before each pair):

| Request | MISS (ms) | HIT (ms) |
|---|---|---|
| 1 | 2.85 | 1.05 |
| 2 | 1.85 | 0.64 |
| 3 | 1.63 | 0.70 |
| **Average** | **2.11** | **0.80** |

*(Note: Automated HTTP measurements were recorded via `testing/run_api_tests.js`; capture Postman GUI screenshots using `testing/MediSlot_Postman_Collection.json` for visual evidence.)*

**Interpretation:** Cache HITs averaged 0.80 ms compared to 2.11 ms for cache MISSes (roughly 2.6x faster) because serving from in-memory `node-cache` avoids a MongoDB network round-trip and query execution.

---

## EventEmitter & Asynchronous Reminder

`backend/events/appointmentEvents.js` exports a shared `AppointmentEvents` instance extending Node.js `EventEmitter`. After saving an appointment in `POST /api/v1/appointments`, the controller emits `appointment-booked` and immediately returns `201 Created` without awaiting the listener. `backend/listeners/reminderListener.js` handles the event asynchronously using a non-blocking 2-second `setTimeout` delay and catches all errors, so `[POST] [/api/v1/appointments] [201]` is logged in ~4 ms while `[REMINDER] done` logs ~2 seconds later.

---

## Scaling Analysis (3 Backend Instances Behind a Load Balancer)

With 3 backend instances behind a load balancer, `node-cache` becomes instance-local so invalidating cache on Instance A leaves stale doctor data on Instances B and C; replace it with a shared **Redis** cache. The in-process `EventEmitter` only runs inside the originating instance and loses pending 2-second reminders if that process crashes; replace it with a durable message queue (**RabbitMQ** or **BullMQ**) with background workers. A `findOne` + `save` clash check alone has a race condition when two instances book the same slot simultaneously; our MongoDB unique partial index (`unique_active_slot` on `{ doctorId, date, timeSlot }` for non-cancelled statuses) enforces atomicity at the database layer so only one instance succeeds and the other receives `409 Conflict`. Overall, backend instances must remain stateless and share external persistent/cache/queue infrastructure.

---

## Testing Instructions

1. Start MongoDB and the backend (`cd backend && npm start`).
2. Run the automated 34-case API & concurrency test suite:
   ```bash
   node testing/run_api_tests.js
   ```
3. Import `testing/MediSlot_Postman_Collection.json` into Postman for manual endpoint verification and header inspection.

---

## Evidence Screenshots & Logs

All mandatory evidence files are stored in `evidence/`:
- `evidence/01_my_appointments.png` — MyAppointmentsPage with AppointmentCards, status badges, and filters
- `evidence/02_booking_201.png` — Postman `POST /api/v1/appointments` returning HTTP 201
- `evidence/03_duplicate_booking_409.png` — Postman duplicate slot booking returning HTTP 409
- `evidence/04_build_before_lazy.png` & `evidence/build_before_lazy.txt` — Production build before lazy loading
- `evidence/05_build_after_lazy.png` & `evidence/build_after_lazy.txt` — Production build showing separate `DoctorPanel` chunk
- `evidence/06_network_before_doctor.png` — DevTools Network tab (Slow 3G) before opening `/doctor`
- `evidence/07_network_doctor_chunk.png` — DevTools Network tab (Slow 3G) loading `DoctorPanel` chunk on `/doctor`
- `evidence/08_cache_miss.png` — Postman `X-Cache: MISS` header
- `evidence/09_cache_hit.png` — Postman `X-Cache: HIT` header
- `evidence/10_async_reminder.png` & `evidence/backend_console.log` — `POST` response logged before `[REMINDER] done`
- `evidence/11_mongodb_appointment.png` — MongoDB Compass showing saved `Appointment` document
- `testing/api_test_results.txt` — Automated 34/34 API & concurrency test results
