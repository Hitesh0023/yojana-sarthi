import React, { useState, useEffect } from 'react';
import {
  Menu,
  X,
  Globe,
  User,
  Shield,
  Home,
  BarChart2,
  MessageSquare,
  Mic,
  LayoutDashboard,
  Bookmark
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Sidebar from './Sidebar';
import ChatWidget from './ChatWidget';
import emblem from '../assets/images/emblem.png';
import './Layout.css';

const LANGS = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'हिन्दी', native: 'Hindi' },
  { code: 'mr', label: 'मराठी', native: 'Marathi' },
];

const Layout = ({ children }) => {
  const { i18n } = useTranslation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [langIndex, setLangIndex] = useState(() => {
    const saved = localStorage.getItem('ys_lang_index');
    if (saved) return parseInt(saved, 10);
    const idx = LANGS.findIndex(l => l.code === i18n.language);
    return idx !== -1 ? idx : 0;
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [savedCount, setSavedCount] = useState(0);
  const lang = LANGS[langIndex] || LANGS[0];

  useEffect(() => {
    const handleStorageChange = () => {
      const userStr = localStorage.getItem('yojana_sarthi_current_user');
      if (userStr) {
        try {
          setCurrentUser(JSON.parse(userStr));
        } catch (err) {
          console.error('Failed to parse user session:', err);
        }
      } else {
        setCurrentUser(null);
      }

      const savedStr = localStorage.getItem('yojana_sarthi_saved_schemes');
      if (savedStr) {
        try {
          const parsed = JSON.parse(savedStr);
          setSavedCount(Array.isArray(parsed) ? parsed.length : 0);
        } catch {
          setSavedCount(0);
        }
      } else {
        setSavedCount(0);
      }
    };

    handleStorageChange();
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('profileUpdate', handleStorageChange);
    window.addEventListener('savedSchemesUpdate', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('profileUpdate', handleStorageChange);
      window.removeEventListener('savedSchemesUpdate', handleStorageChange);
    };
  }, []);

  const toggleSidebar = () => setIsSidebarOpen(prev => !prev);
  const closeSidebar = () => setIsSidebarOpen(false);

  const isAdmin = currentUser?.role === 'admin';
  const displayName = currentUser?.fullName || (currentUser?.email ? currentUser.email.split('@')[0] : (isAdmin ? 'Administrator' : 'Citizen'));
  const homePath = isAdmin ? '/admin' : '/landing';

  const quickNav = isAdmin
    ? [{ label: 'Admin Center', to: '/admin', icon: <Shield size={15} /> }]
    : [
        { label: 'Finder', to: '/landing', icon: <Home size={15} /> },
        { label: 'Matrix', to: '/comparison', icon: <BarChart2 size={15} /> },
        { label: 'AI Chat', to: '/ai-assistant', icon: <MessageSquare size={15} /> },
        { label: 'Voice', to: '/voice', icon: <Mic size={15} /> },
        { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard size={15} /> },
      ];

  return (
    <div className="layout">
      <div className="official-tricolor-strip">
        <div className="strip-saffron"></div>
        <div className="strip-white"></div>
        <div className="strip-green"></div>
      </div>

      <header className="top-header">
        <div className="header-left-brand">
          <button className="menu-toggle-btn" onClick={toggleSidebar} title="Toggle Navigation Menu" aria-label="Toggle Navigation Menu">
            {isSidebarOpen ? <X size={19} /> : <Menu size={19} />}
            <span className="menu-lbl">Menu</span>
          </button>

          <Link to={homePath} className="header-brand-link">
            <div className="brand-emblem-box">
              <img src={emblem} alt="Government Emblem" className="gov-emblem" />
            </div>
            <div className="gov-title-block">
              <span className="gov-subtitle">महाराष्ट्र शासन • Govt. of Maharashtra</span>
              <h1 className="portal-name">Yojana Sarthi</h1>
            </div>
          </Link>
        </div>

        <nav className="header-quick-nav" aria-label="Quick navigation">
          {quickNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `header-nav-pill ${isActive ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="header-right-actions">
          {!isAdmin && (
            <Link to="/dashboard" className="header-saved-chip" title="View saved schemes on Dashboard">
              <Bookmark size={14} />
              <span>{savedCount}</span>
            </Link>
          )}

          <button
            className="lang-select-btn"
            onClick={() => {
              const next = (langIndex + 1) % LANGS.length;
              const nextLang = LANGS[next];
              setLangIndex(next);
              localStorage.setItem('ys_lang_index', String(next));
              localStorage.setItem('yojana_sarthi_lang', nextLang.code);
              i18n.changeLanguage(nextLang.code);
              window.dispatchEvent(new CustomEvent('languageChanged', { detail: nextLang.code }));
              if (typeof window.changeSiteLanguage === 'function') {
                window.changeSiteLanguage(nextLang.code);
              }
            }}
            title={`Switch language (current: ${lang.native})`}
          >
            <Globe size={15} />
            <span>{lang.label}</span>
          </button>

          <Link to="/profile" className="user-profile-badge-link" title="View Profile Vault">
            <div className="user-profile-badge">
              <span className="profile-avatar-dot"><User size={14} /></span>
              <span className="profile-display-name">{displayName}</span>
            </div>
          </Link>
        </div>
      </header>

      <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} savedCount={savedCount} />

      {isSidebarOpen && (
        <div className="sidebar-backdrop" onClick={closeSidebar}></div>
      )}

      <main className="main-content">
        <div className="page-container">
          {children}
        </div>
      </main>

      <footer className="gov-footer">
        <div className="footer-inner-wrap">
          <div className="footer-brand">
            <img src={emblem} alt="Emblem" className="footer-emblem" />
            <div>
              <strong>Yojana Sarthi — Digital Citizen Scheme Portal</strong>
              <p>© 2026 Government of Maharashtra Welfare Discovery Initiative</p>
            </div>
          </div>
          <div className="footer-links">
            <Link to="/landing">Scheme Finder</Link>
            <Link to="/comparison">Compare Matrix</Link>
            <Link to="/ai-assistant">AI Assistant</Link>
            <Link to="/docs">Document Vault</Link>
            <Link to="/profile">Profile</Link>
          </div>
        </div>
      </footer>

      <ChatWidget />
    </div>
  );
};

export default Layout;
