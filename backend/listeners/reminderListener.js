const appointmentEvents = require('../events/appointmentEvents');

// Register the listener once when this module is required at server startup
appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    console.log(`[REMINDER] start ${new Date().toISOString()} [${appointmentNo}]`);

    // Non-blocking 2-second simulated SMS reminder delay
    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log(
      `[REMINDER] done ${new Date().toISOString()} [${appointmentNo}] SMS sent for ${doctorName} on ${new Date(date).toISOString().slice(0, 10)} at ${timeSlot}`
    );
  } catch (err) {
    console.error('[REMINDER] error:', err.message);
  }
});
