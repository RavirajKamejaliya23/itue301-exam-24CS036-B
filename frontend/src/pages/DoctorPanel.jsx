import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function DoctorPanel() {
  const { token, user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [appointmentId, setAppointmentId] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    async function loadDoctors() {
      try {
        const res = await apiRequest('/doctors');
        setDoctors(res.data || []);
      } catch (err) {
        setError(err.message || 'Unable to load doctors');
      } finally {
        setLoading(false);
      }
    }
    loadDoctors();
  }, []);

  const handleToggleAvailability = async (doctor) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest(
        `/doctors/${doctor._id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ isAvailable: !doctor.isAvailable })
        },
        token
      );
      setDoctors((prev) =>
        prev.map((d) => (d._id === doctor._id ? res.data : d))
      );
      setMessage(
        `${res.data.name} is now ${res.data.isAvailable ? 'Available' : 'Unavailable'}`
      );
    } catch (err) {
      setError(err.message || 'Failed to update availability');
    }
  };

  const handleAdvanceStatus = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setStatusError('');
    try {
      const res = await apiRequest(
        `/appointments/${appointmentId.trim()}/status`,
        { method: 'PATCH' },
        token
      );
      setStatusMessage(res.message || 'Appointment status updated');
      setAppointmentId('');
    } catch (err) {
      setStatusError(err.message || 'Failed to update appointment status');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Doctor Panel</h1>
        <p>Welcome, {user?.name}. Manage clinic availability and patient consultation flow.</p>
      </div>

      <div className="doctor-grid">
        <section className="card-surface">
          <h2>Appointment Status Updates</h2>
          <p className="muted-text">
            Advance a patient appointment along the workflow: booked → checked-in → in-consultation → completed.
          </p>

          {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
          {statusError && <div className="alert alert-error">{statusError}</div>}

          <form onSubmit={handleAdvanceStatus} className="form-stack">
            <div className="form-group">
              <label htmlFor="appointmentId">Appointment MongoDB ID</label>
              <input
                id="appointmentId"
                type="text"
                value={appointmentId}
                onChange={(e) => setAppointmentId(e.target.value)}
                placeholder="Paste appointment _id"
                required
              />
            </div>
            <button type="submit" className="btn-primary">
              Advance to Next Status
            </button>
          </form>
        </section>

        <section className="card-surface">
          <h2>Doctor Availability Management</h2>
          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          {loading ? (
            <div className="loading-state">Loading doctors…</div>
          ) : (
            <div className="doctor-list">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-row">
                  <div>
                    <strong>{doc.name}</strong>
                    <div className="muted-text">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={doc.isAvailable ? 'btn-secondary' : 'btn-primary'}
                    onClick={() => handleToggleAvailability(doc)}
                  >
                    {doc.isAvailable ? 'Set Unavailable' : 'Set Available'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
