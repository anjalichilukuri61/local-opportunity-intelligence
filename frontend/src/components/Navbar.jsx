import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getOpportunitiesLink } from '../utils/pageState';
import {
  Menu, X, Home, Briefcase, User,
  LogOut, Search, Bell, PlusCircle
} from 'lucide-react';

const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showSearch,       setShowSearch]       = useState(false);
  const [showNotifs,       setShowNotifs]       = useState(false);
  const [searchQuery,      setSearchQuery]      = useState('');
  const { user, logout, isAuthenticated }       = useAuth();
  const navigate   = useNavigate();
  const location   = useLocation();
  const searchRef  = useRef(null);
  const notifRef   = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClick(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSearch(false);
      if (notifRef.current  && !notifRef.current.contains(e.target))  setShowNotifs(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
    setIsMobileMenuOpen(false);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/opportunities?keyword=${encodeURIComponent(searchQuery.trim())}`);
      setShowSearch(false);
      setSearchQuery('');
    }
  };

  const isActive = (path) => location.pathname === path;

  const navigation = [
    { name: 'Dashboard',     href: '/dashboard',     icon: Home     },
    { name: 'Opportunities', href: '/opportunities', icon: Briefcase },
    { name: 'Submit',        href: '/submit',        icon: PlusCircle },
    { name: 'Profile',       href: '/profile',       icon: User     },
  ];

  if (!isAuthenticated) return null;

  // Sample notifications
  const notifications = [
    { id: 1, text: 'New hackathon: Smart India Hackathon 2026',  time: '2h ago',  unread: true  },
    { id: 2, text: 'Your application was viewed by TCS',         time: '5h ago',  unread: true  },
    { id: 3, text: 'New internship in Hyderabad added',          time: '1d ago',  unread: false },
  ];
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200 relative z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">

          {/* Left — Logo + Nav links */}
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/dashboard" className="text-xl font-bold text-primary-600">
                OpportunityHub
              </Link>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
              {navigation.map(({ name, href, icon: Icon }) => (
                <Link
                  key={name}
                  to={href === '/opportunities' ? getOpportunitiesLink() : href}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    isActive(href)
                      ? 'border-primary-500 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4 mr-2" />
                  {name}
                </Link>
              ))}
            </div>
          </div>

          {/* Right — Search, Bell, User, Logout */}
          <div className="hidden sm:flex sm:items-center sm:space-x-2">

            {/* ── Search ── */}
            <div ref={searchRef} style={{ position: 'relative' }}>
              <button
                onClick={() => { setShowSearch(!showSearch); setShowNotifs(false); }}
                className="p-2 text-gray-400 hover:text-primary-600 rounded-full hover:bg-gray-100 transition-colors"
                title="Search"
              >
                <Search className="w-5 h-5" />
              </button>

              {showSearch && (
                <div style={{
                  position: 'absolute', right: 0, top: '48px',
                  background: 'white', border: '1px solid #e5e7eb',
                  borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  padding: '12px', width: '300px', zIndex: 100,
                }}>
                  <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
                    <input
                      autoFocus
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search jobs, hackathons..."
                      style={{
                        flex: 1, padding: '8px 12px',
                        border: '1px solid #d1d5db', borderRadius: '8px',
                        fontSize: '14px', outline: 'none',
                      }}
                    />
                    <button type="submit" style={{
                      background: '#6366f1', color: 'white',
                      border: 'none', borderRadius: '8px',
                      padding: '8px 14px', cursor: 'pointer', fontWeight: 600,
                    }}>Go</button>
                  </form>
                  <p style={{ fontSize: '11px', color: '#9ca3af', marginTop: 6 }}>
                    Press Enter to search opportunities
                  </p>
                </div>
              )}
            </div>

            {/* ── Notifications ── */}
            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                onClick={() => { setShowNotifs(!showNotifs); setShowSearch(false); }}
                className="p-2 text-gray-400 hover:text-primary-600 rounded-full hover:bg-gray-100 transition-colors"
                title="Notifications"
                style={{ position: 'relative' }}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span style={{
                    position: 'absolute', top: 4, right: 4,
                    background: '#ef4444', color: 'white',
                    borderRadius: '999px', fontSize: '10px', fontWeight: 700,
                    minWidth: '16px', height: '16px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    padding: '0 3px',
                  }}>{unreadCount}</span>
                )}
              </button>

              {showNotifs && (
                <div style={{
                  position: 'absolute', right: 0, top: '48px',
                  background: 'white', border: '1px solid #e5e7eb',
                  borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  width: '320px', zIndex: 100, overflow: 'hidden',
                }}>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid #f3f4f6', fontWeight: 700, fontSize: 14 }}>
                    🔔 Notifications
                  </div>
                  {notifications.map((n) => (
                    <div key={n.id} style={{
                      padding: '12px 16px',
                      background: n.unread ? '#fafafa' : 'white',
                      borderBottom: '1px solid #f3f4f6',
                      cursor: 'pointer',
                    }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#f5f3ff'}
                      onMouseLeave={(e) => e.currentTarget.style.background = n.unread ? '#fafafa' : 'white'}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        {n.unread && (
                          <div style={{
                            width: 8, height: 8, borderRadius: '50%',
                            background: '#6366f1', marginTop: 5, flexShrink: 0,
                          }} />
                        )}
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 13, color: '#374151', margin: 0 }}>{n.text}</p>
                          <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{n.time}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div style={{ padding: '10px 16px', textAlign: 'center' }}>
                    <Link
                      to="/opportunities"
                      onClick={() => setShowNotifs(false)}
                      style={{ fontSize: 13, color: '#6366f1', fontWeight: 600 }}
                    >
                      View all opportunities →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* ── User avatar → Profile ── */}
            <Link
              to="/profile"
              title="My Profile"
              style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none',
                padding: '4px 8px', borderRadius: '8px', cursor: 'pointer' }}
              className="hover:bg-gray-100 transition-colors"
            >
              <div style={{
                width: 32, height: 32, background: '#6366f1',
                borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <span style={{ color: 'white', fontSize: 13, fontWeight: 700 }}>
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 500, color: '#374151' }}>
                {user?.name || 'User'}
              </span>
            </Link>

            {/* ── Logout ── */}
            <button
              onClick={handleLogout}
              className="p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-50 transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile hamburger */}
          <div className="flex items-center sm:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {isMobileMenuOpen && (
        <div className="sm:hidden border-t border-gray-200">
          <div className="pt-2 pb-3 space-y-1">
            {navigation.map(({ name, href, icon: Icon }) => (
              <Link
                key={name}
                to={href === '/opportunities' ? getOpportunitiesLink() : href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block pl-3 pr-4 py-2 border-l-4 text-base font-medium ${
                  isActive(href)
                    ? 'bg-primary-50 border-primary-500 text-primary-700'
                    : 'border-transparent text-gray-600 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center">
                  <Icon className="w-5 h-5 mr-3" />{name}
                </div>
              </Link>
            ))}
          </div>
          <div className="pt-4 pb-3 border-t border-gray-200 px-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-primary-500 rounded-full flex items-center justify-center">
                <span className="text-white font-medium">{user?.name?.charAt(0).toUpperCase() || 'U'}</span>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">{user?.name}</p>
                <p className="text-xs text-gray-500">{user?.email}</p>
              </div>
            </div>
            <Link to="/profile" onClick={() => setIsMobileMenuOpen(false)}
              className="block py-2 text-sm text-gray-600 hover:text-gray-900">
              👤 My Profile
            </Link>
            <button onClick={handleLogout}
              className="flex items-center gap-2 py-2 text-sm text-red-600 hover:text-red-800 w-full">
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;