import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ArrowUpRight,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  Send,
  Bookmark,
  Trash2,
  MessageSquare,
  Mic,
  BarChart2,
  FileText,
  AlertTriangle,
  Calendar,
  Home
} from 'lucide-react';
import './Dashboard.css';
import { db, withTimeout } from '../firebase';
import { collection, addDoc, getDocs, query, where } from 'firebase/firestore';

const SAVED_KEY = 'yojana_sarthi_saved_schemes';
const LOCAL_GRIEVANCES_KEY = 'yojana_sarthi_local_grievances';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const Dashboard = () => {
  const [profile, setProfile] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [recommendedSchemes, setRecommendedSchemes] = useState([]);
  const [totalSchemes, setTotalSchemes] = useState(790);
  const [savedSchemes, setSavedSchemes] = useState(() => readJson(SAVED_KEY, []));
  const [loading, setLoading] = useState(false);
  const [complaintText, setComplaintText] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [myComplaints, setMyComplaints] = useState(() => readJson(LOCAL_GRIEVANCES_KEY, []));
  const [grievanceNotice, setGrievanceNotice] = useState('');

  const fetchComplaints = async (uid) => {
    try {
      const q = query(collection(db, "support_queries"), where("citizen_id", "==", uid));
      const querySnapshot = await withTimeout(getDocs(q), 4000, 'Firestore complaints read');
      const list = [];
      querySnapshot.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() });
      });
      list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setMyComplaints(list);
    } catch {
      // Keep locally saved grievances when Firestore is offline
      setMyComplaints(readJson(LOCAL_GRIEVANCES_KEY, []));
    }
  };

  useEffect(() => {
    const parsedProfile = readJson('yojana_sarthi_profile', null);
    const parsedDocs = readJson('yojana_sarthi_docs', []);
    const savedUser = readJson('yojana_sarthi_current_user', null);

    setProfile(parsedProfile);
    setDocuments(Array.isArray(parsedDocs) ? parsedDocs : []);
    if (savedUser?.uid) fetchComplaints(savedUser.uid);

    const syncSaved = () => setSavedSchemes(readJson(SAVED_KEY, []));
    window.addEventListener('savedSchemesUpdate', syncSaved);
    window.addEventListener('storage', syncSaved);

    const fetchRecommendations = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/schemes/');
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : (data?.eligible || []);
          setTotalSchemes(list.length || 790);
          setRecommendedSchemes(list.slice(0, 4));
        }
      } catch (err) {
        console.error('Failed to load dashboard recommendations:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
    return () => {
      window.removeEventListener('savedSchemesUpdate', syncSaved);
      window.removeEventListener('storage', syncSaved);
    };
  }, []);

  const removeSavedScheme = (name) => {
    const updated = savedSchemes.filter(s => s.scheme_name !== name);
    setSavedSchemes(updated);
    localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('savedSchemesUpdate'));
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (!complaintText.trim()) return;

    const savedUser = readJson('yojana_sarthi_current_user', null);
    const newEntry = {
      id: `local_${Date.now()}`,
      citizen_id: savedUser?.uid || 'guest',
      citizen_name: profile?.fullName || savedUser?.fullName || 'Citizen',
      message: complaintText.trim(),
      status: 'Pending',
      timestamp: new Date().toISOString(),
      response: ''
    };

    setSubmittingComplaint(true);
    setGrievanceNotice('');
    try {
      await withTimeout(addDoc(collection(db, "support_queries"), {
        citizen_id: newEntry.citizen_id,
        citizen_name: newEntry.citizen_name,
        message: newEntry.message,
        status: newEntry.status,
        timestamp: newEntry.timestamp,
        response: ''
      }), 4000, 'Firestore grievance submit');
      setGrievanceNotice('Grievance submitted to Admin Portal.');
    } catch {
      const updated = [newEntry, ...readJson(LOCAL_GRIEVANCES_KEY, [])];
      localStorage.setItem(LOCAL_GRIEVANCES_KEY, JSON.stringify(updated));
      setMyComplaints(updated);
      setGrievanceNotice('Saved locally (Firestore is offline) and queued in your history.');
    } finally {
      setComplaintText('');
      setSubmittingComplaint(false);
    }
  };

  const calculateScore = () => {
    if (!profile) return 200;
    let score = 200;
    if (profile.fullName) score += 150;
    if (profile.aadhaar) score += 150;
    if (profile.phone) score += 100;
    if (profile.age) score += 100;
    if (profile.income) score += 100;
    if (profile.occupation && profile.occupation !== 'All') score += 50;
    if (profile.category && profile.category !== 'All') score += 50;
    if (profile.gender && profile.gender !== 'All') score += 50;
    score += documents.length * 50;
    return Math.min(score, 1000);
  };

  const currentScore = calculateScore();

  const quickActions = [
    { label: 'Scheme Finder', desc: 'Search & match', to: '/landing', icon: <Home size={18} />, tone: 'blue' },
    { label: 'AI Assistant', desc: 'Ask questions', to: '/ai-assistant', icon: <MessageSquare size={18} />, tone: 'orange' },
    { label: 'Voice Portal', desc: 'Speak in MR/HI/EN', to: '/voice', icon: <Mic size={18} />, tone: 'teal' },
    { label: 'Scheme Matrix', desc: `Compare ${totalSchemes} schemes`, to: '/comparison', icon: <BarChart2 size={18} />, tone: 'blue' },
    { label: 'Documents', desc: 'Check compliance', to: '/docs', icon: <FileText size={18} />, tone: 'green' },
    { label: 'Risk Check', desc: 'Avoid rejections', to: '/predictor', icon: <AlertTriangle size={18} />, tone: 'orange' },
  ];

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Citizen Eligibility Overview</h1>
          <p className="dashboard-sub">
            {profile?.fullName
              ? `Welcome back, ${profile.fullName}! Track your readiness, bookmarks, and matched schemes.`
              : 'Track your eligibility readiness, bookmarked schemes, and citizen services in one place.'}
          </p>
        </div>
        <div className={`dbt-status-pill ${profile?.aadhaar ? 'verified' : 'pending'}`}>
          <ShieldCheck size={16} />
          <span>DBT Status: {profile?.aadhaar ? 'Aadhaar Linked' : 'Aadhaar Pending'}</span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions-grid">
        {quickActions.map((act) => (
          <Link key={act.to} to={act.to} className="quick-action-tile">
            <div className={`qa-icon ${act.tone}`}>{act.icon}</div>
            <div>
              <strong>{act.label}</strong>
              <span>{act.desc}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="dashboard-grid">
        <div className="card eligibility-score-card">
          <div className="card-header">
            <h3>Profile Completeness</h3>
            <span className={`badge-score ${currentScore > 750 ? 'good' : 'warn'}`}>
              {currentScore > 750 ? 'Strong' : 'Needs Details'}
            </span>
          </div>
          <div className="score-viz">
            <div
              className="ring-outer"
              style={{
                background: `conic-gradient(#FF6B00 0% ${(currentScore / 1000) * 100}%, #E2E8F0 ${(currentScore / 1000) * 100}% 100%)`
              }}
            >
              <div className="ring-inner">
                <span className="score-val">{currentScore}</span>
                <span className="score-max">/1000</span>
              </div>
            </div>
          </div>
          <p className="score-desc">
            <CheckCircle2 size={16} className="icon-check" />
            <span>Complete your profile to unlock personalized matches.</span>
          </p>
        </div>

        <div className="card benefit-summary-card">
          <div className="card-header">
            <h3>Saved Documents Vault</h3>
            <Link to="/docs" className="card-mini-link">Manage</Link>
          </div>
          <div className="docs-summary-info">
            <span className="large-count-val">{documents.length}</span>
            <p className="info-desc-txt">Document(s) stored in your readiness wallet.</p>
          </div>
          <div className="documents-status-bullet">
            {documents.length > 0 ? (
              documents.slice(0, 3).map((d, i) => (
                <div key={i} className="bullet-row">✓ {d.name}</div>
              ))
            ) : (
              <div className="bullet-row warning">No documents uploaded yet</div>
            )}
          </div>
        </div>

        <div className="card activity-card">
          <div className="card-header">
            <h3>Saved Schemes & DBT</h3>
            <span className="growth-tag">{savedSchemes.length} Bookmarked</span>
          </div>
          <div className="disb-info-body">
            <p>Direct Benefit Transfer (DBT) payments route through Aadhaar Bridge Payment System (ABPS) after verification.</p>
            <div className="dbt-clearing-status">
              <span>Aadhaar Link Status:</span>
              <strong>{profile?.aadhaar ? 'LINKED' : 'NOT LINKED'}</strong>
            </div>
            <Link to="/profile" className="dash-outline-btn">
              <Calendar size={14} />
              <span>Update Profile & DigiLocker</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Bookmarked Schemes */}
      <div className="section-block">
        <div className="block-header-row">
          <h2>Bookmarked Schemes ({savedSchemes.length})</h2>
          <Link to="/landing" className="block-header-link">Browse More →</Link>
        </div>
        {savedSchemes.length > 0 ? (
          <div className="scheme-list">
            {savedSchemes.map((scheme) => (
              <div key={scheme.scheme_name} className="scheme-card-dash bookmarked">
                <div className="dash-card-left">
                  <div className="scheme-meta-tags">
                    <span className="tag-saved"><Bookmark size={11} /> Saved</span>
                    <span className="tag-cat">{scheme.schemeCategory || 'General Welfare'}</span>
                  </div>
                  <h4>{scheme.scheme_name}</h4>
                  {scheme.benefits && <p className="benefit-text">{scheme.benefits}</p>}
                </div>
                <div className="dash-card-right">
                  {scheme.official_website && scheme.official_website.startsWith('http') && (
                    <a
                      href={scheme.official_website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-view-details"
                    >
                      <span>Portal</span>
                      <ArrowUpRight size={15} />
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn-remove-bookmark"
                    onClick={() => removeSavedScheme(scheme.scheme_name)}
                    title="Remove bookmark"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-recommendations compact">
            <Bookmark size={28} />
            <p>No bookmarked schemes yet. Click the bookmark icon on any scheme in <Link to="/landing">Scheme Finder</Link> or <Link to="/comparison">Scheme Matrix</Link>.</p>
          </div>
        )}
      </div>

      {/* Featured Schemes */}
      <div className="section-block">
        <div className="block-header-row">
          <h2>Featured Welfare Schemes</h2>
          <Link to="/comparison" className="block-header-link">Compare All {totalSchemes} →</Link>
        </div>

        {loading ? (
          <div className="empty-recommendations compact">
            <p>Loading welfare schemes...</p>
          </div>
        ) : (
          <div className="scheme-list">
            {recommendedSchemes.length > 0 ? (
              recommendedSchemes.map((scheme, idx) => (
                <div key={scheme.id || idx} className="scheme-card-dash">
                  <div className="dash-card-left">
                    <div className="scheme-meta-tags">
                      <span className="tag-type">Maharashtra</span>
                      <span className="tag-cat">{scheme.category || 'General Welfare'}</span>
                    </div>
                    <h4>{scheme.name || scheme.scheme_name}</h4>
                    <p className="benefit-text">{scheme.benefit || scheme.benefits}</p>
                  </div>
                  <div className="dash-card-right">
                    {(scheme.application_url || scheme.source_url) && (
                      <a
                        href={scheme.application_url || scheme.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-view-details"
                      >
                        <span>Apply</span>
                        <ArrowUpRight size={15} />
                      </a>
                    )}
                    <Link to="/comparison" className="btn-view-details">
                      <span>Compare</span>
                    </Link>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-recommendations">
                <AlertCircle size={32} />
                <p>No schemes loaded right now. Check the backend server and refresh.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Support Helpdesk */}
      <div className="section-block">
        <div className="block-header-row">
          <div>
            <h2>Grievance & Support Helpdesk</h2>
            <p className="block-sub">Submit questions or complaints to the portal team.</p>
          </div>
        </div>

        <div className="support-helpdesk-grid">
          <div className="support-card">
            <h3>Submit a Grievance / Question</h3>
            {grievanceNotice && (
              <div className="grievance-notice">{grievanceNotice}</div>
            )}
            <form onSubmit={handleSubmitComplaint}>
              <label className="support-label">Write your complaint or query:</label>
              <textarea
                className="support-textarea"
                placeholder="e.g. How do I verify my income certificate for a scholarship?"
                value={complaintText}
                onChange={(e) => setComplaintText(e.target.value)}
                required
              />
              <button type="submit" disabled={submittingComplaint} className="support-submit-btn">
                <Send size={15} />
                <span>{submittingComplaint ? 'Submitting...' : 'Submit Grievance'}</span>
              </button>
            </form>
          </div>

          <div className="support-card">
            <h3>Support & Grievance History</h3>
            <div className="complaint-list">
              {myComplaints.length > 0 ? (
                myComplaints.map((c) => (
                  <div key={c.id} className="complaint-item">
                    <div className="complaint-meta">
                      <span>{new Date(c.timestamp).toLocaleString()}</span>
                      <span className={`complaint-status ${c.status === 'Resolved' ? 'resolved' : 'pending'}`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="complaint-msg">{c.message}</p>
                    {c.response ? (
                      <div className="complaint-reply">
                        <strong>Response:</strong> {c.response}
                      </div>
                    ) : (
                      <div className="complaint-waiting">Awaiting response from administrator...</div>
                    )}
                  </div>
                ))
              ) : (
                <div className="complaint-empty">
                  <HelpCircle size={30} />
                  <p>No grievances submitted yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
