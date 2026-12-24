import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { askQuestion } from "../services/api";
import {
  Search,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  FileText,
  ChevronDown,
  ChevronUp,
  Landmark,
  Bookmark,
  BookmarkCheck,
  Copy,
  Check,
  Sparkles,
  UserCheck,
  ExternalLink,
  ArrowRight,
  BarChart2,
  MessageSquare,
  AlertTriangle,
  SlidersHorizontal,
} from "lucide-react";
import "./Landing.css";

const QUICK_PRESETS = [
  { label: "Farmer Relief", query: "farmer in Maharashtra financial assistance and crop insurance" },
  { label: "Student Scholarships", query: "scholarship for college students in Maharashtra" },
  { label: "Women Welfare", query: "women empowerment financial assistance scheme Maharashtra" },
  { label: "Health Insurance", query: "free medical treatment and health insurance scheme Maharashtra" },
  { label: "Small Business Loans", query: "entrepreneur self employed business subsidy loan Maharashtra" },
  { label: "Senior & Pension", query: "old age pension and disability welfare scheme Maharashtra" },
];

const SAVED_KEY = "yojana_sarthi_saved_schemes";

function loadSavedSchemes() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const Landing = () => {
  const [query, setQuery] = useState("farmer in Maharashtra with income 1.5 lakhs");
  const [age, setAge] = useState("");
  const [income, setIncome] = useState("");
  const [occupation, setOccupation] = useState("All");
  const [category, setCategory] = useState("All");
  const [gender, setGender] = useState("All");

  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [copiedName, setCopiedName] = useState("");
  const [totalCatalogCount, setTotalCatalogCount] = useState(790);
  const [savedSchemes, setSavedSchemes] = useState(loadSavedSchemes);
  const [schemesData, setSchemesData] = useState({
    eligible: [],
    ineligible: [],
    extracted_params: {},
  });
  const [activeTab, setActiveTab] = useState("eligible");
  const [expandedScheme, setExpandedScheme] = useState(null);

  const showNotice = (msg) => {
    setStatusNotice(msg);
    window.clearTimeout(window.__ysNoticeTimer);
    window.__ysNoticeTimer = window.setTimeout(() => setStatusNotice(""), 2800);
  };

  const fetchSchemes = async (overrideQuery) => {
    const activeQuery = typeof overrideQuery === "string" ? overrideQuery : query;
    setLoading(true);
    setSearchError("");

    try {
      const finalQuery = `${activeQuery}

Age: ${age || "Information not available"}
Annual Income: ${income || "Information not available"}
Occupation: ${occupation}
Category: ${category}
Gender: ${gender}
Please provide a list of government schemes in Maharashtra that the citizen is eligible for, along with reasons for eligibility and ineligibility. Also, extract the citizen's profile parameters from the query.`;

      const result = await askQuestion(finalQuery);
      setSchemesData({
        eligible: result.eligible || [],
        ineligible: result.ineligible || [],
        extracted_params: result.citizen_profile || {},
      });
      if (activeTab === "saved") setActiveTab("eligible");
    } catch (err) {
      console.error("API Error:", err);
      setSchemesData({
        eligible: [],
        ineligible: [],
        extracted_params: {},
      });
      setSearchError("Unable to fetch schemes right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchSchemes();
  };

  const handlePresetClick = (presetQuery) => {
    setQuery(presetQuery);
    fetchSchemes(presetQuery);
  };

  const handleUseMyProfile = () => {
    try {
      const raw = localStorage.getItem("yojana_sarthi_profile");
      if (!raw) {
        showNotice("No saved profile yet — visit Citizen Profile to complete yours.");
        return;
      }
      const p = JSON.parse(raw);
      if (p.age) setAge(String(p.age));
      if (p.income) setIncome(String(p.income));
      if (p.occupation) {
        const occ = p.occupation.toLowerCase();
        if (occ.includes("farm")) setOccupation("farmer");
        else if (occ.includes("student")) setOccupation("student");
        else if (occ.includes("construct")) setOccupation("construction worker");
        else if (occ.includes("self") || occ.includes("business")) setOccupation("entrepreneur");
        else if (occ.includes("artisan")) setOccupation("artisan");
        else if (occ.includes("unemploy")) setOccupation("unemployed");
      }
      if (p.category && p.category !== "All") setCategory(p.category);
      if (p.gender && p.gender !== "All") setGender(p.gender);
      showNotice("Profile filters applied — click Search Schemes to match!");
    } catch {
      showNotice("Could not read saved profile.");
    }
  };

  const toggleSaveScheme = (scheme) => {
    const exists = savedSchemes.some((s) => s.scheme_name === scheme.scheme_name);
    const updated = exists
      ? savedSchemes.filter((s) => s.scheme_name !== scheme.scheme_name)
      : [{ ...scheme, savedAt: new Date().toISOString() }, ...savedSchemes];

    setSavedSchemes(updated);
    localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event("savedSchemesUpdate"));
    showNotice(exists ? "Removed from saved schemes." : "Saved to your Dashboard bookmarks!");
  };

  const handleCopyScheme = async (scheme) => {
    const text = [
      scheme.scheme_name,
      `Category: ${scheme.schemeCategory || "General"} (${scheme.level || "State"})`,
      scheme.benefits ? `Benefits: ${scheme.benefits}` : "",
      scheme.eligibility ? `Eligibility: ${scheme.eligibility}` : "",
      scheme.official_website && scheme.official_website.startsWith("http")
        ? `Portal: ${scheme.official_website}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedName(scheme.scheme_name);
      showNotice("Scheme summary copied to clipboard.");
      setTimeout(() => setCopiedName(""), 2000);
    } catch {
      showNotice("Clipboard access unavailable in this browser.");
    }
  };

  useEffect(() => {
    fetchSchemes();
    fetch("/api/schemes/")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setTotalCatalogCount(data.length);
      })
      .catch(() => {});
    const syncSaved = () => setSavedSchemes(loadSavedSchemes());
    window.addEventListener("savedSchemesUpdate", syncSaved);
    window.addEventListener("storage", syncSaved);
    return () => {
      window.removeEventListener("savedSchemesUpdate", syncSaved);
      window.removeEventListener("storage", syncSaved);
    };
  }, []);

  const profileEntries = Object.entries(schemesData.extracted_params || {}).filter(
    ([k, v]) =>
      k !== "other_attributes" &&
      v &&
      typeof v === "string" &&
      v !== "Not specified"
  );

  const renderSchemeCard = (scheme, isIneligible = false) => {
    const isSaved = savedSchemes.some((s) => s.scheme_name === scheme.scheme_name);
    const hasValidUrl =
      typeof scheme.official_website === "string" &&
      scheme.official_website.startsWith("http");
    const isExpanded = expandedScheme === scheme.scheme_name;

    return (
      <article
        key={scheme.scheme_name}
        className={`scheme-card ${isIneligible ? "ineligible" : "eligible"}`}
      >
        <div className="card-top">
          <div className="card-top-row">
            <div className="card-badge-row">
              <span className={isIneligible ? "badge-ineligible" : "badge-eligible"}>
                {isIneligible ? <XCircle size={12} /> : <CheckCircle2 size={12} />}
                {isIneligible ? "Ineligible" : "Eligible"}
              </span>
              <span className="badge-category">{scheme.schemeCategory}</span>
              {scheme.level && (
                <span className="badge-level">
                  {scheme.level === "Central" ? "Central Govt" : "Maharashtra"}
                </span>
              )}
            </div>

            <div className="card-utility-actions">
              <button
                type="button"
                className="icon-action-btn"
                onClick={() => handleCopyScheme(scheme)}
                title="Copy scheme summary"
              >
                {copiedName === scheme.scheme_name ? <Check size={15} /> : <Copy size={15} />}
              </button>
              <button
                type="button"
                className={`icon-action-btn ${isSaved ? "saved" : ""}`}
                onClick={() => toggleSaveScheme(scheme)}
                title={isSaved ? "Remove bookmark" : "Save scheme"}
              >
                {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              </button>
            </div>
          </div>

          <h3 className="scheme-title">{scheme.scheme_name}</h3>
        </div>

        <p className="scheme-details">{scheme.details}</p>

        {scheme.benefits && scheme.benefits !== "Information not available." && (
          <div className="benefit-box">
            <span className="benefit-label">Key Benefits</span>
            <p>{scheme.benefits}</p>
          </div>
        )}

        {!isIneligible &&
          scheme.eligibility &&
          scheme.eligibility !== "Information not available." && (
            <div className="eligibility-snippet">
              <strong>Eligibility:</strong> {scheme.eligibility}
            </div>
          )}

        {isIneligible ? (
          <div className="reasons-block failed">
            <span className="reasons-heading">Not Eligible Because</span>
            <ul>
              {(scheme.failed_reasons || []).map((reason, index) => (
                <li key={`${scheme.scheme_name}-failed-${index}`}>
                  <XCircle size={14} />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          scheme.passed_reasons?.length > 0 && (
            <div className="reasons-block passed">
              <span className="reasons-heading">Matched Criteria</span>
              <ul>
                {scheme.passed_reasons.map((reason, index) => (
                  <li key={`${scheme.scheme_name}-passed-${index}`}>
                    <CheckCircle2 size={14} />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )
        )}

        <div className="card-actions">
          <button
            type="button"
            className="btn-expand"
            onClick={() => setExpandedScheme(isExpanded ? null : scheme.scheme_name)}
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            <span>{isExpanded ? "Hide Details" : "Documents & Process"}</span>
          </button>

          {hasValidUrl ? (
            <a
              href={scheme.official_website}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-apply"
            >
              <span>Apply on Portal</span>
              <ExternalLink size={14} />
            </a>
          ) : (
            <Link to="/docs" className="btn-apply secondary">
              <span>Check Documents</span>
              <ArrowRight size={14} />
            </Link>
          )}
        </div>

        {isExpanded && (
          <div className="expanded-details">
            {scheme.documents && (
              <div className="detail-section">
                <h4>Required Documents</h4>
                <p>{scheme.documents}</p>
              </div>
            )}
            {scheme.application && (
              <div className="detail-section">
                <h4>Application Process</h4>
                <p>{scheme.application}</p>
              </div>
            )}
            {hasValidUrl && (
              <div className="detail-section">
                <h4>Official Website</h4>
                <a href={scheme.official_website} target="_blank" rel="noopener noreferrer">
                  {scheme.official_website}
                </a>
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="landing-page">
      {statusNotice && (
        <div className="floating-toast" role="status">
          <CheckCircle2 size={16} />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* ================= HERO ================= */}
      <section className="hero-banner">
        <div className="hero-glow hero-glow-1" aria-hidden="true"></div>
        <div className="hero-glow hero-glow-2" aria-hidden="true"></div>

        <div className="hero-content">
          <div className="banner-top-badge">
            <Sparkles size={14} />
            <span>Government of Maharashtra • Smart Welfare Discovery</span>
          </div>

          <h1 className="banner-title">
            Find Every Welfare Scheme <br />
            <span>Built for Your Family</span>
          </h1>

          <p className="banner-lead">
            Describe your situation in plain language or apply demographic filters to discover
            Maharashtra and Central Government schemes, bookmark favorites, check documents, and
            apply directly through official portals.
          </p>

          <div className="hero-cta-row">
            <a href="#scheme-finder" className="hero-btn-primary">
              <Search size={16} />
              <span>Explore Schemes</span>
            </a>
            <Link to="/comparison" className="hero-btn-ghost">
              <BarChart2 size={16} />
              <span>Compare All {totalCatalogCount} Schemes</span>
            </Link>
            <Link to="/ai-assistant" className="hero-btn-ghost">
              <MessageSquare size={16} />
              <span>Open AI Assistant</span>
            </Link>
          </div>
        </div>

        <div className="portal-stats-grid">
          <div className="stat-card">
            <span className="stat-val">{totalCatalogCount}+</span>
            <span className="stat-lbl">Indexed Welfare Schemes</span>
          </div>
          <div className="stat-card">
            <span className="stat-val">3 Langs</span>
            <span className="stat-lbl">English, हिन्दी & मराठी</span>
          </div>
          <div className="stat-card">
            <span className="stat-val">100%</span>
            <span className="stat-lbl">Official Portal Links & DBT</span>
          </div>
        </div>
      </section>

      {/* ================= SEARCH ================= */}
      <section className="scheme-finder-section" id="scheme-finder">
        <div className="section-header-row">
          <div className="section-header">
            <h2>Scheme Search & Eligibility Matcher</h2>
            <p>Search naturally, pick a quick preset, or sync your saved citizen profile.</p>
          </div>
          <button
            type="button"
            className="btn-sync-profile"
            onClick={handleUseMyProfile}
          >
            <UserCheck size={16} />
            <span>Use My Profile</span>
          </button>
        </div>

        <div className="finder-control-panel">
          <form className="search-form" onSubmit={handleSearchSubmit}>
            <div className="input-wrapper">
              <Search size={20} className="search-icon" />
              <input
                type="text"
                placeholder="Describe yourself (e.g. farmer in Maharashtra, student scholarship, senior pension)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" className="search-btn" disabled={loading}>
                {loading ? "Matching..." : "Search Schemes"}
              </button>
            </div>
          </form>

          {/* Quick Preset Chips */}
          <div className="presets-row">
            <span className="presets-label">Popular:</span>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="preset-chip"
                onClick={() => handlePresetClick(preset.query)}
                disabled={loading}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {searchError && (
            <div className="inline-error-banner" role="alert">
              <AlertTriangle size={16} />
              <span>{searchError}</span>
            </div>
          )}

          {/* Filters */}
          <div className="filters-header">
            <SlidersHorizontal size={14} />
            <span>Refine by Citizen Profile</span>
          </div>
          <div className="filters-grid">
            <div className="filter-group">
              <label>Age</label>
              <input
                type="number"
                placeholder="e.g. 32"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>

            <div className="filter-group">
              <label>Annual Income (₹)</label>
              <input
                type="number"
                placeholder="e.g. 150000"
                value={income}
                onChange={(e) => setIncome(e.target.value)}
              />
            </div>

            <div className="filter-group">
              <label>Occupation</label>
              <select value={occupation} onChange={(e) => setOccupation(e.target.value)}>
                <option>All</option>
                <option value="farmer">Farmer</option>
                <option value="student">Student</option>
                <option value="construction worker">Construction Worker</option>
                <option value="entrepreneur">Entrepreneur</option>
                <option value="artisan">Artisan</option>
                <option value="unemployed">Unemployed</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>All</option>
                <option>General</option>
                <option>SC</option>
                <option>ST</option>
                <option>OBC</option>
                <option>VJNT</option>
                <option>SBC</option>
                <option>BPL</option>
                <option>Minority</option>
                <option>PwD</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)}>
                <option>All</option>
                <option>Male</option>
                <option>Female</option>
              </select>
            </div>
          </div>
        </div>

        {/* Detected Profile Card */}
        {profileEntries.length > 0 && (
          <div className="profile-summary-card">
            <div className="profile-summary-header">
              <UserCheck size={16} />
              <h3>Detected Profile Context</h3>
            </div>
            <div className="profile-grid">
              {profileEntries.slice(0, 6).map(([key, val]) => (
                <div key={key} className="profile-chip-item">
                  <span className="profile-chip-label">{key.replace(/_/g, " ")}</span>
                  <strong className="profile-chip-val">{val}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Result Summary & Tabs */}
        <div className="results-toolbar">
          <div className="result-summary">
            <h3>
              Showing <span>{schemesData.eligible.length}</span> matched &{" "}
              <span>{savedSchemes.length}</span> saved schemes
            </h3>
          </div>

          <div className="results-tabs">
            <button
              className={`result-tab ${activeTab === "eligible" ? "active" : ""}`}
              onClick={() => setActiveTab("eligible")}
            >
              <CheckCircle2 size={16} className="icon-success" />
              <span>Eligible ({schemesData.eligible.length})</span>
            </button>
            <button
              className={`result-tab ${activeTab === "ineligible" ? "active" : ""}`}
              onClick={() => setActiveTab("ineligible")}
            >
              <XCircle size={16} className="icon-danger" />
              <span>Ineligible ({schemesData.ineligible.length})</span>
            </button>
            <button
              className={`result-tab ${activeTab === "saved" ? "active" : ""}`}
              onClick={() => setActiveTab("saved")}
            >
              <Bookmark size={16} className="icon-saffron" />
              <span>Saved ({savedSchemes.length})</span>
            </button>
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="skeleton-list" aria-busy="true">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="skeleton-card">
                <div className="skel-line skel-sm"></div>
                <div className="skel-line skel-lg"></div>
                <div className="skel-line skel-md"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="scheme-cards-list">
            {activeTab === "eligible" &&
              (schemesData.eligible.length > 0 ? (
                schemesData.eligible.map((scheme) => renderSchemeCard(scheme, false))
              ) : (
                <div className="empty-state">
                  <h3>No Eligible Schemes Found</h3>
                  <p>Try adjusting Income, Occupation, Category, Age, or picking a quick preset above.</p>
                </div>
              ))}

            {activeTab === "ineligible" &&
              (schemesData.ineligible.length > 0 ? (
                schemesData.ineligible.map((scheme) => renderSchemeCard(scheme, true))
              ) : (
                <div className="empty-state">
                  <h3>No Ineligible Schemes</h3>
                  <p>No schemes were explicitly disqualified based on the current details.</p>
                </div>
              ))}

            {activeTab === "saved" &&
              (savedSchemes.length > 0 ? (
                savedSchemes.map((scheme) => renderSchemeCard(scheme, false))
              ) : (
                <div className="empty-state">
                  <Bookmark size={36} className="empty-bookmark-icon" />
                  <h3>No Saved Schemes Yet</h3>
                  <p>Click the bookmark icon on any scheme card to save it here and on your Dashboard.</p>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* ================= SERVICE PILLARS ================= */}
      <section className="services-section">
        <div className="section-header">
          <h2>Citizen Services Toolkit</h2>
          <p>Everything you need to discover, compare, prepare, and apply with confidence.</p>
        </div>

        <div className="services-grid">
          <Link to="/ai-assistant" className="service-card">
            <div className="service-icon-wrap blue">
              <MessageSquare size={22} />
            </div>
            <h3>AI Scheme Assistant</h3>
            <p>Ask follow-up questions in natural language and inspect cited scheme sources.</p>
            <span className="service-link-txt">
              Ask AI Now <ArrowRight size={14} />
            </span>
          </Link>

          <Link to="/comparison" className="service-card">
            <div className="service-icon-wrap orange">
              <BarChart2 size={22} />
            </div>
            <h3>Compare {totalCatalogCount} Schemes</h3>
            <p>Browse the full catalog, filter by category, and export side-by-side comparisons.</p>
            <span className="service-link-txt">
              Open Matrix <ArrowRight size={14} />
            </span>
          </Link>

          <Link to="/docs" className="service-card">
            <div className="service-icon-wrap green">
              <FileText size={22} />
            </div>
            <h3>Document Compliance</h3>
            <p>Check mandatory certificates before applying so your application is never delayed.</p>
            <span className="service-link-txt">
              Verify Docs <ArrowRight size={14} />
            </span>
          </Link>

          <Link to="/predictor" className="service-card">
            <div className="service-icon-wrap teal">
              <ShieldCheck size={22} />
            </div>
            <h3>Rejection Risk Check</h3>
            <p>Catch missing fields or mismatches before submitting on official government portals.</p>
            <span className="service-link-txt">
              Run Check <ArrowRight size={14} />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Landing;
