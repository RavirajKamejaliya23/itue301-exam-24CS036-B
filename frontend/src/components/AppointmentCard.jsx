const STATUS_COLORS = {
  booked: '#1d4ed8',
  'checked-in': '#0f766e',
  'in-consultation': '#d97706',
  completed: '#15803d',
  cancelled: '#6b7280'
};

function formatDateDDMMYYYY(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel
}) {
  const badgeColor = STATUS_COLORS[status] || '#6b7280';

  return (
    <div className="appointment-card">
      <div className="card-header">
        <div>
          <span className="appointment-no">{appointmentNo}</span>
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
        </div>
        <span className="status-badge" style={{ backgroundColor: badgeColor }}>
          {status}
        </span>
      </div>

      <div className="card-body">
        <h3 className="doctor-name">{doctorName}</h3>
        <div className="card-details">
          <div>
            <span className="detail-label">Date:</span> {formatDateDDMMYYYY(date)}
          </div>
          <div>
            <span className="detail-label">Time Slot:</span> {timeSlot}
          </div>
          <div>
            <span className="detail-label">Visit Type:</span> {visitType}
          </div>
          <div>
            <span className="detail-label">Fee:</span> ₹{fee}
          </div>
        </div>
      </div>

      {status === 'booked' && (
        <div className="card-actions">
          <button
            type="button"
            className="btn-cancel"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
