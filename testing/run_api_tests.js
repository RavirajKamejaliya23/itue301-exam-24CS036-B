const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:5000/api/v1';

const results = [];
function record(name, passed, details) {
  results.push({ name, passed, details });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] ${name} -> ${details}`);
}

async function req(endpoint, options = {}, token = null) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const start = performance.now();
  const res = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
  const elapsedMs = Math.round((performance.now() - start) * 100) / 100;
  const body = await res.json().catch(() => ({}));
  return {
    status: res.status,
    xCache: res.headers.get('x-cache'),
    elapsedMs,
    body
  };
}

async function main() {
  const uniqueSuffix = Date.now();
  const testEmail = `test_${uniqueSuffix}@medislot.demo`;
  const futureDate = '2026-12-25';
  const rebookDate = '2026-12-26';
  const raceDate = '2026-12-27';

  // 1. Register valid patient (with attempted role: 'doctor' to test forced patient role)
  let r = await req('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'API Test Patient',
      email: testEmail,
      password: 'Password123!',
      phone: '9988776655',
      role: 'doctor'
    })
  });
  record(
    'Register valid patient & force role=patient',
    r.status === 201 && r.body.data?.user?.role === 'patient' && !r.body.data?.user?.password,
    `status=${r.status}, role=${r.body.data?.user?.role}`
  );

  // 2. Register duplicate email -> 409
  r = await req('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Dup Patient',
      email: testEmail,
      password: 'Password123!',
      phone: '9988776655'
    })
  });
  record('Register duplicate email -> 409', r.status === 409, `status=${r.status}`);

  // 3. Register invalid phone -> Mongoose ValidationError 400
  r = await req('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Bad Phone',
      email: `badphone_${uniqueSuffix}@medislot.demo`,
      password: 'Password123!',
      phone: '123'
    })
  });
  record(
    'Mongoose ValidationError on invalid phone -> 400',
    r.status === 400 && Array.isArray(r.body.errors),
    `status=${r.status}, message=${r.body.message}`
  );

  // 4. Invalid login credentials -> 401
  r = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'patient1@medislot.demo', password: 'WrongPassword' })
  });
  record('Invalid login credentials -> 401', r.status === 401, `status=${r.status}`);

  // 5. Valid patient 1 login -> 200
  r = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'patient1@medislot.demo', password: 'Password123!' })
  });
  const patient1Token = r.body.data?.token;
  record(
    'Valid patient1 login -> 200 & JWT',
    r.status === 200 && Boolean(patient1Token) && !r.body.data?.user?.password,
    `status=${r.status}`
  );

  // 6. Valid patient 2 login -> 200
  r = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'patient2@medislot.demo', password: 'Password123!' })
  });
  const patient2Token = r.body.data?.token;
  record('Valid patient2 login -> 200', r.status === 200 && Boolean(patient2Token), `status=${r.status}`);

  // 7. Valid doctor login -> 200
  r = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'doctor@medislot.demo', password: 'Password123!' })
  });
  const doctorToken = r.body.data?.token;
  record('Valid doctor login -> 200 & JWT', r.status === 200 && Boolean(doctorToken), `status=${r.status}`);

  // 8. Missing token -> 401
  r = await req('/appointments/my');
  record('Missing auth token -> 401', r.status === 401, `status=${r.status}`);

  // 9. Invalid token -> 401
  r = await req('/appointments/my', {}, 'invalid.jwt.token');
  record('Invalid auth token -> 401', r.status === 401, `status=${r.status}`);

  // 10. Cache MISS & HIT + 3x3 timing measurement
  const cacheTimings = [];
  // Fetch doctors first to get IDs
  let docRes = await req('/doctors');
  const doctors = docRes.body.data || [];
  const availableDoc = doctors.find((d) => d.isAvailable);
  const unavailableDoc = doctors.find((d) => !d.isAvailable);
  record('Seeded doctors include available & unavailable', Boolean(availableDoc && unavailableDoc), `count=${doctors.length}`);

  for (let i = 1; i <= 3; i++) {
    // Invalidate cache via doctor endpoint
    await req(
      `/doctors/${availableDoc._id}`,
      { method: 'PATCH', body: JSON.stringify({ isAvailable: true }) },
      doctorToken
    );
    const missRes = await req('/doctors');
    const hitRes = await req('/doctors');
    cacheTimings.push({
      pair: i,
      missHeader: missRes.xCache,
      missMs: missRes.elapsedMs,
      hitHeader: hitRes.xCache,
      hitMs: hitRes.elapsedMs
    });
  }
  const allCacheHeadersValid = cacheTimings.every((t) => t.missHeader === 'MISS' && t.hitHeader === 'HIT');
  record('Cache MISS/HIT headers & invalidation', allCacheHeadersValid, JSON.stringify(cacheTimings));

  // 11. Patient accessing doctor endpoint -> 403
  r = await req(
    `/doctors/${availableDoc._id}`,
    { method: 'PATCH', body: JSON.stringify({ isAvailable: false }) },
    patient1Token
  );
  record('Patient accessing doctor endpoint -> 403', r.status === 403, `status=${r.status}`);

  // 12. Doctor accessing patient-only booking endpoint -> 403
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: availableDoc._id,
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person'
      })
    },
    doctorToken
  );
  record('Doctor accessing patient-only booking -> 403', r.status === 403, `status=${r.status}`);

  // 13. Validation tests on POST /appointments
  const invalidCases = [
    ['Invalid doctor ObjectId -> 400', { doctorId: 'not-an-id', date: futureDate, timeSlot: '09:00', visitType: 'in-person' }],
    ['Invalid date -> 400', { doctorId: availableDoc._id, date: '2026-02-31', timeSlot: '09:00', visitType: 'in-person' }],
    ['Past date -> 400', { doctorId: availableDoc._id, date: '2020-01-01', timeSlot: '09:00', visitType: 'in-person' }],
    ['Invalid time slot -> 400', { doctorId: availableDoc._id, date: futureDate, timeSlot: '14:00', visitType: 'in-person' }],
    ['Invalid visit type -> 400', { doctorId: availableDoc._id, date: futureDate, timeSlot: '09:00', visitType: 'phone' }]
  ];
  for (const [label, payload] of invalidCases) {
    const res = await req('/appointments', { method: 'POST', body: JSON.stringify(payload) }, patient1Token);
    record(label, res.status === 400, `status=${res.status}, msg=${res.body.message}`);
  }

  // 14. Booking unavailable doctor -> 400
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: unavailableDoc._id,
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person'
      })
    },
    patient1Token
  );
  record('Booking unavailable doctor -> 400', r.status === 400, `status=${r.status}`);

  // 15. Booking nonexistent doctor -> 400
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: '650000000000000000000000',
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person'
      })
    },
    patient1Token
  );
  record('Booking nonexistent doctor -> 400', r.status === 400, `status=${r.status}`);

  // 16. Valid in-person booking with manipulated client fee -> 201 & server fee
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: availableDoc._id,
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person',
        fee: 1
      })
    },
    patient1Token
  );
  const inPersonAppt = r.body.data;
  record(
    'Valid in-person booking (ignores client fee) -> 201',
    r.status === 201 && inPersonAppt?.fee === availableDoc.consultationFee,
    `status=${r.status}, fee=${inPersonAppt?.fee}, apptNo=${inPersonAppt?.appointmentNo}`
  );

  // 17. Valid video booking -> 201 & 80% fee
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: availableDoc._id,
        date: futureDate,
        timeSlot: '09:30',
        visitType: 'video',
        fee: 0
      })
    },
    patient1Token
  );
  const videoAppt = r.body.data;
  const expectedVideoFee = Math.round(availableDoc.consultationFee * 0.8);
  record(
    'Valid video booking (80% fee) -> 201',
    r.status === 201 && videoAppt?.fee === expectedVideoFee,
    `status=${r.status}, fee=${videoAppt?.fee}, expected=${expectedVideoFee}`
  );

  // 18. Duplicate active slot booking -> 409
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: availableDoc._id,
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person'
      })
    },
    patient2Token
  );
  record('Duplicate active slot booking -> 409', r.status === 409, `status=${r.status}`);

  // 19. Simultaneous booking of same slot -> only 1 succeeds (201) and 1 fails (409)
  const [sim1, sim2] = await Promise.all([
    req(
      '/appointments',
      {
        method: 'POST',
        body: JSON.stringify({
          doctorId: availableDoc._id,
          date: raceDate,
          timeSlot: '11:00',
          visitType: 'in-person'
        })
      },
      patient1Token
    ),
    req(
      '/appointments',
      {
        method: 'POST',
        body: JSON.stringify({
          doctorId: availableDoc._id,
          date: raceDate,
          timeSlot: '11:00',
          visitType: 'in-person'
        })
      },
      patient2Token
    )
  ]);
  const simStatuses = [sim1.status, sim2.status].sort();
  record(
    'Simultaneous booking of same slot -> [201, 409]',
    simStatuses[0] === 201 && simStatuses[1] === 409,
    `statuses=${JSON.stringify(simStatuses)}`
  );

  // 20. Retrieve own appointments -> 200 & populated doctorId
  r = await req('/appointments/my', {}, patient1Token);
  const hasPopulatedDoctor = Array.isArray(r.body.data) && r.body.data.length > 0 && Boolean(r.body.data[0]?.doctorId?.name);
  record('GET /appointments/my -> 200 & populated doctor', r.status === 200 && hasPopulatedDoctor, `count=${r.body.data?.length}`);

  // 21. Patient2 cancelling Patient1's appointment -> 403
  r = await req(`/appointments/${inPersonAppt._id}/cancel`, { method: 'PATCH' }, patient2Token);
  record('Cancel another patient appointment -> 403', r.status === 403, `status=${r.status}`);

  // 22. Patient1 cancelling own booked appointment -> 200
  r = await req(`/appointments/${inPersonAppt._id}/cancel`, { method: 'PATCH' }, patient1Token);
  record('Cancel own booked appointment -> 200', r.status === 200 && r.body.data?.status === 'cancelled', `status=${r.status}`);

  // 23. Cancel already cancelled appointment -> 400
  r = await req(`/appointments/${inPersonAppt._id}/cancel`, { method: 'PATCH' }, patient1Token);
  record('Cancel already cancelled appointment -> 400', r.status === 400, `status=${r.status}`);

  // 24. Rebook cancelled slot -> 201
  r = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        doctorId: availableDoc._id,
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person'
      })
    },
    patient2Token
  );
  record('Rebook cancelled slot -> 201', r.status === 201, `status=${r.status}`);

  // 25. Status transitions on videoAppt (booked -> checked-in -> in-consultation -> completed)
  r = await req(`/appointments/${videoAppt._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) }, doctorToken);
  record('Skip status transition -> 400', r.status === 400, `status=${r.status}`);

  r = await req(`/appointments/${videoAppt._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'checked-in' }) }, doctorToken);
  record('Valid transition booked -> checked-in -> 200', r.status === 200 && r.body.data?.status === 'checked-in', `status=${r.status}`);

  r = await req(`/appointments/${videoAppt._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'booked' }) }, doctorToken);
  record('Backward status transition -> 400', r.status === 400, `status=${r.status}`);

  await req(`/appointments/${videoAppt._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'in-consultation' }) }, doctorToken);
  await req(`/appointments/${videoAppt._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) }, doctorToken);

  r = await req(`/appointments/${videoAppt._id}/cancel`, { method: 'PATCH' }, patient1Token);
  record('Cancel completed appointment -> 400', r.status === 400, `status=${r.status}`);

  // 26. Unknown API route -> 404
  r = await req('/unknown-route');
  record('Unknown API route -> 404', r.status === 404, `status=${r.status}`);

  // Wait 2.5 seconds so background reminder finishes before exiting
  await new Promise((resolve) => setTimeout(resolve, 2500));

  const passedCount = results.filter((x) => x.passed).length;
  const totalCount = results.length;
  console.log(`\nSUMMARY: ${passedCount}/${totalCount} tests passed.`);

  fs.writeFileSync(
    path.join(__dirname, 'api_test_results.json'),
    JSON.stringify({ summary: `${passedCount}/${totalCount} passed`, cacheTimings, results }, null, 2)
  );
  if (passedCount !== totalCount) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
