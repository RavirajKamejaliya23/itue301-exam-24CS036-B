import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

export default function BookAppointmentPage() {
  const { token } = useAuth();

  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedNo, setBookedNo] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchDoctors() {
      try {
        setDoctorsLoading(true);
        const res = await apiRequest('/doctors');
        if (!active) return;
        const list = res.data || [];
        setDoctors(list);
        const firstAvailable = list.find((d) => d.isAvailable);
        if (firstAvailable) {
          setDoctorId(firstAvailable._id);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load doctors');
        }
      } finally {
        if (active) setDoctorsLoading(false);
      }
    }

    fetchDoctors();
    return () => {
      active = false;
    };
  }, []);

  // Derive payable fee during render (no separate fee state or useEffect)
  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedNo('');
    setSubmitting(true);

    try {
      const res = await apiRequest(
        '/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            doctorId,
            date,
            timeSlot,
            visitType
          })
        },
        token
      );
      setBookedNo(res.data?.appointmentNo || 'Confirmed');
    } catch (err) {
      setError(err.message || 'Failed to book appointment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Book an Appointment</h1>
        <p>Select a specialist, date, time slot, and visit type.</p>
      </div>

      <div className="card-surface form-card">
        {error && <div className="alert alert-error">{error}</div>}
        {bookedNo && (
          <div className="alert alert-success">
            Appointment booked successfully! Reference No: <strong>{bookedNo}</strong>
          </div>
        )}

        {doctorsLoading ? (
          <div className="loading-state">Loading available doctors…</div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="doctor">Doctor</label>
              <select
                id="doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                required
              >
                <option value="">-- Select a Doctor --</option>
                {doctors.map((doc) => (
                  <option
                    key={doc._id}
                    value={doc._id}
                    disabled={!doc.isAvailable}
                  >
                    {doc.name} — {doc.specialization} — ₹{doc.consultationFee}{' '}
                    ({doc.isAvailable ? 'Available' : 'Unavailable'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="date">Date</label>
                <input
                  id="date"
                  type="date"
                  value={date}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="timeSlot">Time Slot</label>
                <select
                  id="timeSlot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  required
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="visitType">Visit Type</label>
              <select
                id="visitType"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
                required
              >
                <option value="in-person">In-Person (100% consultation fee)</option>
                <option value="video">Video Consultation (20% discount)</option>
              </select>
            </div>

            <div className="fee-banner">
              <span>Payable fee: ₹{selectedDoctor ? payableFee : '—'}</span>
              {visitType === 'video' && selectedDoctor && (
                <small>Includes 20% video consultation discount</small>
              )}
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || !doctorId}
            >
              {submitting ? 'Booking Appointment…' : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
