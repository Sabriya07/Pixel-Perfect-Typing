import { Keyboard, LogOut, Swords, User } from 'lucide-react';

interface NavbarProps {
  currentPage: string;
  setCurrentPage: (page: 'home' | 'test' | 'race' | 'dashboard' | 'leaderboard') => void;
  showLogin: () => void;
}

const Navbar = ({ currentPage, setCurrentPage, showLogin }: NavbarProps) => {
  const token = localStorage.getItem('token');
  const name = localStorage.getItem('name') || 'Guest';

  const handleLogout = () => {
    localStorage.clear();
    window.location.reload();
  };

  return (
    <nav className="navbar">
      <div className="nav-content">
        <button type="button" className="logo logo-button" onClick={() => setCurrentPage('home')}>
          <Keyboard size={28} />
          <span>HyperType</span>
        </button>

        <div className="nav-links">
          <button type="button" className={`nav-link ${currentPage === 'home' ? 'active' : ''}`} onClick={() => setCurrentPage('home')}>Home</button>
          <button type="button" className={`nav-link ${currentPage === 'test' ? 'active' : ''}`} onClick={() => setCurrentPage('test')}>Practice / Test</button>
          <button type="button" className={`nav-link ${currentPage === 'race' ? 'active' : ''}`} onClick={() => setCurrentPage('race')}>
            <Swords size={16} />
            Multiplayer
          </button>
          <button type="button" className={`nav-link ${currentPage === 'dashboard' ? 'active' : ''}`} onClick={() => setCurrentPage('dashboard')}>Dashboard</button>
          <button type="button" className={`nav-link ${currentPage === 'leaderboard' ? 'active' : ''}`} onClick={() => setCurrentPage('leaderboard')}>Leaderboard</button>
        </div>

        <div className="nav-actions">
          {token ? (
            <div className="nav-user-group">
              <div className="nav-user">
                <User size={20} />
                <span>{name}</span>
              </div>
              <button onClick={handleLogout} className="btn btn-danger">
                <LogOut size={18} />
                Logout
              </button>
            </div>
          ) : (
            <button onClick={showLogin} className="btn btn-primary">Login / Register</button>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
