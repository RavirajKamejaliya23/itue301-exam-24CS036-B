# MediSlot — Viva Preparation Guide (ITUE301 Set B)

This guide explains the architecture, concepts, and exact code implemented in **MediSlot Clinic Appointment Booking System** so you can explain every line confidently during viva.

---

## 1. Complete Booking Flow (End-to-End)

1. **React Form (`BookAppointmentPage.jsx`):** The patient selects a doctor, date, time slot, and visit type using controlled `useState` inputs. During render, the payable fee is derived directly from `selectedDoctor.consultationFee` (or `Math.round(fee * 0.8)` for `video`).
2. **API Request (`services/api.js`):** Submitting sends `POST /api/v1/appointments` with `Authorization: Bearer <token>` using `VITE_API_URL`.
3. **Express Middleware Pipeline (`server.js`):**
   - `requestLogger` records the start time and attaches a `res.on('finish')` listener.
   - `cors` and `express.json()` parse the request body.
   - `authGuard` verifies the JWT using `JWT_SECRET` and sets `req.user = { id, role }`.
   - `authorize('patient')` ensures only patients can book (`403` otherwise).
   - `validateAppointment` checks `doctorId`, calendar `date` (not in past), `timeSlot`, and `visitType` **without** touching MongoDB.
4. **Controller & MongoDB (`appointmentController.js`):**
   - Verifies the doctor exists and `isAvailable === true`.
   - Normalizes `date` to midnight UTC and checks `Appointment.findOne({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } })`.
   - Computes `fee` on the server (ignoring any client-sent fee) and generates `appointmentNo`.
   - Saves the `Appointment` document (protected by the `unique_active_slot` partial index against race conditions).
5. **Async Event (`appointmentEvents.js` & `reminderListener.js`):** Emits `appointment-booked` and immediately returns `201 Created` (~4 ms). The listener logs `[REMINDER] start`, waits 2 seconds asynchronously with `setTimeout`, and logs `[REMINDER] done`.

---

## 2. Key Files & Functions Explained

- `frontend/src/context/AuthContext.jsx`: Stores `{ user, token, role }` in `useState` and syncs with `sessionStorage` so refresh keeps the user logged in.
- `frontend/src/components/ProtectedRoute.jsx`: Redirects to `/` if `!token`, and redirects to `/my-appointments` if `requiredRole && role !== requiredRole`.
- `frontend/src/components/AppointmentCard.jsx`: Pure presentational component accepting `appointmentNo`, `doctorName`, `date`, `timeSlot`, `visitType`, `status`, `fee`, and `onCancel`. Formats dates as `DD/MM/YYYY`, colours status pills via `STATUS_COLORS`, shows `VIDEO` only for `video`, and shows `Cancel` only when `status === 'booked'`.
- `backend/config/cache.js`: Shared `NodeCache({ stdTTL: 60 })` instance using key `'doctors:all'`.
- `backend/middleware/errorHandler.js`: Maps `ValidationError` → `400`, `11000` → `409`, `CastError` → `400`, others → `500` without leaking stack traces.

---

## 3. 30 Viva Questions & Answers

1. **What is the difference between a controlled and uncontrolled input in React?**  
   In a controlled input (`value={state}` + `onChange`), React state is the single source of truth; in an uncontrolled input, the DOM element holds its own state via `ref`.
2. **Why did we derive `payableFee` during render instead of storing it in `useState`?**  
   Because `payableFee` is completely determined by `doctorId` and `visitType`. Storing derived values in state causes redundant renders and potential state sync bugs.
3. **Why is `AppointmentCard` called a presentational component?**  
   It only receives data and `onCancel` via props and renders UI; it never calls `fetch` or manages API state.
4. **How does `NavBar` avoid full-page reloads?**  
   It uses React Router's `<Link>` component, which updates the URL via the History API instead of triggering a browser document reload.
5. **What does `AuthContext` provide and why use `sessionStorage`?**  
   It provides `{ user, token, role, login, logout }`. `sessionStorage` preserves login across tab refreshes for the exam, though production apps often prefer `HttpOnly` cookies to mitigate XSS.
6. **How does `ProtectedRoute` restrict `/doctor`?**  
   It checks `token` (redirects to `/`) and `requiredRole === 'doctor'` (redirects non-doctors to `/my-appointments`).
7. **Why do we still need backend `authGuard` and `authorize` if `ProtectedRoute` exists?**  
   Frontend routing can be bypassed with Postman/curl; security must always be enforced on the server.
8. **How does `useEffect` in `MyAppointmentsPage` handle cleanup and `loading`?**  
   It uses an `active` flag to avoid state updates after unmount and resets `setLoading(false)` inside a `finally` block so loading always stops on success or error.
9. **How do the two filters work without making API calls?**  
   `appointments.filter(...)` filters the already-fetched `appointments` array in memory during render whenever `statusFilter` or `typeFilter` changes.
10. **How does cancellation update the UI without re-fetching?**  
    `handleCancel` updates only the matching item in `appointments` using `setAppointments(prev => prev.map(...))` with the updated object returned by `PATCH /appointments/:id/cancel`.
11. **What is `React.lazy` and `Suspense`?**  
    `React.lazy(() => import('./pages/DoctorPanel'))` splits `DoctorPanel` into a separate JS chunk loaded on demand; `Suspense` renders `fallback` (`Loading doctor tools…`) while the chunk downloads.
12. **What did our bundle experiment prove?**  
    Before lazy loading, `index` was `180.93 kB`; after lazy loading, `index` dropped to `179.54 kB` and Vite emitted a separate `DoctorPanel` chunk (`2.81 kB`) that only downloads when `/doctor` is visited.
13. **What is the difference between authentication and authorization?**  
    Authentication (`authGuard`) verifies *who* the user is (valid JWT); authorization (`authorize('doctor')`) verifies *what* role/permissions they have.
14. **How is the JWT structured and how long is it valid?**  
    It contains `{ id, role }` signed with `JWT_SECRET` and expires in `1h` (`expiresIn: '1h'`).
15. **Why do we use `bcrypt` with salt rounds instead of plain SHA-256?**  
    `bcrypt` is intentionally slow and includes a per-password salt, making brute-force and rainbow-table attacks much harder.
16. **How do we ensure password hashes are never returned?**  
    `password` has `select: false` in `User.js`, and `register`/`login` explicitly construct safe user objects without `password`.
17. **Why does `requestLogger` use `res.on('finish')`?**  
    Because at the start of the request, the final `res.statusCode` and total elapsed time are not yet known; `'finish'` fires once the response is sent.
18. **Why does `validateAppointment` run before any database query?**  
    To reject malformed ObjectIds, invalid/past dates, or invalid slots (`400`) immediately in memory, saving database load.
19. **What is Richardson Maturity Model Level 2 and why aren't we Level 3?**  
    Level 2 uses resource URLs, HTTP verbs (`GET`, `POST`, `PATCH`), and proper status codes. Level 3 requires HATEOAS hypermedia links in responses.
20. **Why did we set explicit `collection` names in Mongoose schemas?**  
    To match the exact exam collection names (`User`, `Doctor`, `Appointment`) instead of Mongoose's default lowercase pluralization.
21. **Why do we normalize appointment dates to midnight UTC?**  
    So two bookings for the same calendar day from any timezone produce the exact same `Date` value and match in queries and indexes.
22. **Why is our slot unique index a *partial* index instead of a normal unique index?**  
    Because cancelled appointments must release their time slot for other patients to rebook; `partialFilterExpression` only enforces uniqueness for non-cancelled statuses.
23. **What does `.populate('doctorId', 'name specialization')` do?**  
    It replaces the `doctorId` ObjectId with the referenced `Doctor` document's `name` and `specialization` fields.
24. **How does `errorHandler.js` map MongoDB errors?**  
    `ValidationError` → `400`, duplicate key `11000` → `409`, `CastError` → `400`, and unknown errors → `500` without stack traces.
25. **How does `node-cache` work in `GET /api/v1/doctors`?**  
    It checks `cache.get('doctors:all')` with a 60s TTL. On hit, it returns cached data with `X-Cache: HIT`; on miss, it queries MongoDB, stores it, and sets `X-Cache: MISS`.
26. **When is the doctor cache invalidated?**  
    When a doctor calls `PATCH /api/v1/doctors/:id`, `cache.del('doctors:all')` removes the stale entry.
27. **What was the measured cache speedup?**  
    Average MISS was `2.11 ms` vs average HIT `0.80 ms` (~2.6x faster).
28. **How does `EventEmitter` keep `POST /api/v1/appointments` non-blocking?**  
    `appointmentEvents.emit('appointment-booked', ...)` triggers the listener, which yields on `await new Promise(r => setTimeout(r, 2000))`, allowing the controller to send `201 Created` immediately without waiting 2 seconds.
29. **What happens if the reminder listener throws an error?**  
    It is wrapped in `try/catch` and logged with `console.error`, preventing an unhandled rejection from crashing the Express server.
30. **Why do `node-cache` and `EventEmitter` break with 3 backend instances, and how do we fix them?**  
    Both are process-local memory. Across 3 instances behind a load balancer, you replace `node-cache` with **Redis**, replace `EventEmitter` with a durable queue like **RabbitMQ/BullMQ**, and rely on MongoDB's **unique partial index** for atomic slot locking.
