import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { token, user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to={token ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/'} className="brand">
          <span className="brand-dot">+</span> MediSlot
        </Link>

        <div className="nav-links">
          {!token && (
            <Link to="/" className="nav-link">
              Login
            </Link>
          )}

          {token && role === 'patient' && (
            <>
              <Link to="/book" className="nav-link">
                Book Appointment
              </Link>
              <Link to="/my-appointments" className="nav-link">
                My Appointments
              </Link>
            </>
          )}

          {token && role === 'doctor' && (
            <>
              <Link to="/doctor" className="nav-link">
                Doctor Panel
              </Link>
              <Link to="/my-appointments" className="nav-link">
                My Appointments
              </Link>
            </>
          )}

          {token && (
            <div className="nav-user">
              <span className="user-chip">
                {user?.name} ({role})
              </span>
              <button type="button" onClick={handleLogout} className="btn-logout">
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
