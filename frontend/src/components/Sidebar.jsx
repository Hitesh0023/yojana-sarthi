import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Home,
  UserPlus,
  MessageSquare,
  LayoutDashboard,
  FileText,
  BarChart2,
  AlertTriangle,
  Calendar,
  Mic,
  User,
  Languages,
  X,
  LogOut,
  Users,
  HelpCircle,
  GraduationCap
} from 'lucide-react';
import emblem from '../assets/images/emblem.png';
import './Sidebar.css';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { useTranslation } from 'react-i18next';

const Sidebar = ({ isOpen, onClose, savedCount = 0 }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState(null);
  const [profile, setProfile] = useState(null);

  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to log out?')) {
      try {
        if (auth) await signOut(auth);
      } catch (err) {
        console.error('Sign out error:', err);
      } finally {
        localStorage.removeItem('yojana_sarthi_current_user');
        localStorage.removeItem('yojana_sarthi_profile');
        localStorage.removeItem('yojana_sarthi_docs');
        window.dispatchEvent(new Event('profileUpdate'));
        onClose();
        navigate('/login');
      }
    }
  };

  useEffect(() => {
    const syncState = () => {
      const userStr = localStorage.getItem('yojana_sarthi_current_user');
      if (userStr) {
        try { setCurrentUser(JSON.parse(userStr)); } catch {}
      } else {
        setCurrentUser(null);
      }

      const profileStr = localStorage.getItem('yojana_sarthi_profile');
      if (profileStr) {
        try { setProfile(JSON.parse(profileStr)); } catch {}
      } else {
        setProfile(null);
      }
    };

    syncState();
    window.addEventListener('storage', syncState);
    window.addEventListener('profileUpdate', syncState);
    return () => {
      window.removeEventListener('storage', syncState);
      window.removeEventListener('profileUpdate', syncState);
    };
  }, [isOpen]);

  const fullName = currentUser?.fullName || (currentUser?.email ? currentUser.email.split('@')[0] : 'Citizen');
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'C';

  const isAdmin = currentUser?.role === 'admin';

  const citizenSections = [
    {
      title: 'Discover',
      items: [
        { name: t('nav.home', 'Portal Home & Finder'), icon: <Home size={18} />, path: '/landing' },
        { name: t('nav.matrix', 'Scheme Matrix'), icon: <BarChart2 size={18} />, path: '/comparison' },
        { name: 'Students & Scholarships', icon: <GraduationCap size={18} />, path: '/comparison?section=students' },
        { name: t('nav.dashboard', 'Citizen Dashboard'), icon: <LayoutDashboard size={18} />, path: '/dashboard', badge: savedCount > 0 ? savedCount : null },
        { name: t('nav.wizard', 'Application Wizard'), icon: <UserPlus size={18} />, path: '/onboarding' },
      ]
    },
    {
      title: 'AI & Citizen Tools',
      items: [
        { name: 'AI Scheme Assistant', icon: <MessageSquare size={18} />, path: '/ai-assistant' },
        { name: 'Voice Assistant', icon: <Mic size={18} />, path: '/voice' },
        { name: t('nav.docs', 'Document Advisor'), icon: <FileText size={18} />, path: '/docs' },
        { name: t('nav.predictor', 'Rejection Risk Check'), icon: <AlertTriangle size={18} />, path: '/predictor' },
        { name: t('nav.planner', 'Lifecycle Planner'), icon: <Calendar size={18} />, path: '/planner' },
      ]
    },
    {
      title: 'Account & Preferences',
      items: [
        { name: t('nav.profile', 'Citizen Profile'), icon: <User size={18} />, path: '/profile' },
        { name: 'Language Settings', icon: <Languages size={18} />, path: '/multilingual' },
      ]
    }
  ];

  const adminSections = [
    {
      title: 'Operations Center',
      items: [
        { name: 'Summary', icon: <LayoutDashboard size={18} />, path: '/admin?tab=summary' },
        { name: 'Citizens', icon: <Users size={18} />, path: '/admin?tab=citizens' },
        { name: 'Fraud Alerts', icon: <AlertTriangle size={18} />, path: '/admin?tab=fraudalerts' },
        { name: 'Citizen Complaints', icon: <HelpCircle size={18} />, path: '/admin?tab=complaints' },
      ]
    }
  ];

  const sections = isAdmin ? adminSections : citizenSections;
  const defaultHomePath = isAdmin ? '/admin?tab=summary' : '/landing';

  return (
    <aside className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        <Link to={defaultHomePath} onClick={onClose} className="sidebar-brand-link">
          <div className="logo-container">
            <img src={emblem} alt="Government Emblem" className="sidebar-emblem" />
          </div>
          <div className="brand-titles">
            <h2>Yojana Sarthi</h2>
            <span className="brand-subtitle">{isAdmin ? t('nav.admin_sub', 'Administrator Portal') : t('nav.citizen_sub', 'Citizen Welfare Hub')}</span>
          </div>
        </Link>
        <button className="close-sidebar-btn" onClick={onClose} title="Close Navigation" aria-label="Close Navigation">
          <X size={18} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {sections.map((section) => (
          <div key={section.title} className="nav-section-group">
            <span className="nav-section-label">{section.title}</span>
            {section.items.map((item) => {
              const isTabActive = item.path.includes('?')
                ? (location.pathname + location.search) === item.path
                : location.pathname === item.path && !location.search;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={() => `nav-item ${isTabActive ? 'active' : ''}`}
                >
                  <span className="icon">{item.icon}</span>
                  <span className="label">{item.name}</span>
                  {item.badge && <span className="nav-count-badge">{item.badge}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <Link to="/profile" onClick={onClose} className="user-mini-profile-link">
          <div className="user-mini-profile">
            <div className="avatar">{initials}</div>
            <div className="info">
              <p className="name">{fullName}</p>
              <span className={`status-pill ${isAdmin ? 'verified' : (profile?.verification_status === 'Verified' ? 'verified' : 'unverified')}`}>
                {isAdmin ? 'System Administrator' : (profile?.verification_status === 'Verified' ? 'Verified Beneficiary' : 'Standard Citizen')}
              </span>
            </div>
          </div>
        </Link>
        <button className="sidebar-logout-btn" onClick={handleLogout} title="Log Out" aria-label="Log Out">
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
