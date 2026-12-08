const mongoose = require('mongoose');

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

const ALLOWED_VISIT_TYPES = ['in-person', 'video'];

// Validate booking request body without querying the database
const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body;

  if (!doctorId || !/^[0-9a-fA-F]{24}$/.test(String(doctorId)) || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid doctorId'
    });
  }

  if (!date) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date is required'
    });
  }

  // Parse YYYY-MM-DD or ISO date string and normalize to midnight UTC
  const dateStr = String(date).trim();
  let parsedDate;
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);

  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    parsedDate = new Date(Date.UTC(year, month - 1, day));
    if (
      parsedDate.getUTCFullYear() !== year ||
      parsedDate.getUTCMonth() !== month - 1 ||
      parsedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid calendar date'
      });
    }
  } else {
    const raw = new Date(dateStr);
    if (Number.isNaN(raw.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment date'
      });
    }
    parsedDate = new Date(Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate()));
  }

  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  if (parsedDate < todayUtc) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past'
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}`
    });
  }

  if (!visitType || !ALLOWED_VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid visitType. Allowed types: in-person, video'
    });
  }

  req.normalizedDate = parsedDate;
  next();
};

module.exports = validateAppointment;
