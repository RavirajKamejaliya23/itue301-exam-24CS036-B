const EventEmitter = require('events');

class AppointmentEvents extends EventEmitter {}

// Export a single shared EventEmitter instance
module.exports = new AppointmentEvents();
