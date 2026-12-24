import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Minus,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  HelpCircle,
  Search,
  Download,
  Bookmark,
  BookmarkCheck,
  X,
  ExternalLink,
  GraduationCap,
  Sprout,
  HeartHandshake,
  HeartPulse,
  Briefcase,
  Home,
  Wrench,
  Layers,
  Building2,
  ChevronDown,
  ChevronUp,
  Landmark
} from 'lucide-react';
import './SchemeComparison.css';

const SAVED_KEY = 'yojana_sarthi_saved_schemes';

const CATEGORY_DISPLAY_NAMES = {
  'All': 'All Departments',
  'Agriculture,Rural & Environment': 'Agriculture & Rural',
  'Banking,Financial Services and Insurance': 'Banking & Insurance',
  'Business & Entrepreneurship': 'Business & Startups',
  'Education & Learning': 'Education & Learning',
  'Health & Wellness': 'Health & Wellness',
  'Housing & Shelter': 'Housing & Shelter',
  'Public Safety,Law & Justice': 'Law & Public Safety',
  'Science, IT & Communications': 'Science, IT & Tech',
  'Skills & Employment': 'Skills & Employment',
  'Social welfare & Empowerment': 'Social Welfare',
  'Sports & Culture': 'Sports & Culture',
  'Transport & Infrastructure': 'Transport & Infra',
  'Travel & Tourism': 'Travel & Tourism',
  'Utility & Sanitation': 'Utilities & Sanitation',
  'Women and Child': 'Women & Child',
};

function formatCategoryName(raw) {
  if (!raw) return 'Other';
  if (CATEGORY_DISPLAY_NAMES[raw]) return CATEGORY_DISPLAY_NAMES[raw];
  return raw.replace(/,(\S)/g, ', $1');
}

const STUDENT_EDUCATION_LEVELS = [
  { id: 'all', label: 'All Classes / Levels', match: () => true },
  {
    id: 'primary',
    label: 'Primary / Middle (1st–8th)',
    match: (txt) => /\b(primary|middle school|pre-?matric|1st|2nd|3rd|4th|5th|6th|7th|8th|class [1-8]|std\.?\s*[1-8]|elementary)\b/.test(txt),
  },
  {
    id: 'highschool',
    label: 'High School (9th–10th)',
    match: (txt) => /\b(high school|secondary school|9th|10th|ssc\b|matric|class 9|class 10|std\.?\s*(9|10)|pre-?matric)\b/.test(txt),
  },
  {
    id: 'junior',
    label: '11th–12th / Junior College',
    match: (txt) => /\b(11th|12th|hsc\b|higher secondary|junior college|intermediate|class 11|class 12|std\.?\s*(11|12))\b/.test(txt),
  },
  {
    id: 'diploma',
    label: 'ITI / Diploma / Vocational',
    match: (txt) => /\b(iti\b|diploma|polytechnic|vocational|certificate course|industrial training)\b/.test(txt),
  },
  {
    id: 'ug',
    label: 'Graduation (UG / Degree)',
    match: (txt) => /\b(undergraduate|under-?graduate|graduation|graduate|bachelor|degree|b\.?tech|b\.?e\.?|mbbs|b\.?sc|b\.?com|b\.?a\.?|b\.?pharm|post-?matric|professional course|higher education|engineering|medical|pharmacy|architecture|law)\b/.test(txt),
  },
  {
    id: 'pg',
    label: 'Post Graduation (PG / Masters)',
    match: (txt) => /\b(post-?graduat|masters?|m\.?tech|m\.?sc|m\.?a\.?|m\.?com|mba\b|m\.?pharm|pg\s+course|post-?matric|higher education)\b/.test(txt),
  },
  {
    id: 'phd',
    label: 'PhD / Research / Fellowship',
    match: (txt) => /\b(ph\.?d|doctoral|doctorate|research scholar|fellowship|post-?doctoral|jrf|srf)\b/.test(txt),
  },
  {
    id: 'exam',
    label: 'Competitive Exams (UPSC/MPSC/JEE/NEET)',
    match: (txt) => /\b(upsc|mpsc|neet|jee|mht-?cet|competitive exam|coaching|pre-?exam)\b/.test(txt),
  },
];

const STUDENT_CATEGORIES = [
  { id: 'all', label: 'All Categories', match: () => true },
  {
    id: 'general',
    label: 'Open / General / EBC',
    match: (txt) => /\b(open category|general category|ebc\b|economically backward|all categories|unreserved)\b/.test(txt),
  },
  {
    id: 'ews',
    label: 'EWS',
    match: (txt) => /\b(ews\b|economically weaker)\b/.test(txt),
  },
  {
    id: 'sc',
    label: 'SC',
    match: (txt) => /\b(scs?\b|scheduled castes?|neo-?buddhist|nav-?buddha|barti)\b/.test(txt),
  },
  {
    id: 'st',
    label: 'ST',
    match: (txt) => /\b(sts?\b|scheduled tribes?|tribal|adivasi|swayam)\b/.test(txt),
  },
  {
    id: 'obc',
    label: 'OBC',
    match: (txt) => /\b(obcs?\b|other backward|non-?creamy|mahajyoti)\b/.test(txt),
  },
  {
    id: 'vjnt',
    label: 'VJNT / DNT',
    match: (txt) => /\b(vjnt|dnt\b|vimukta|nomadic tribes?|nt-?[abcd]|mahajyoti)\b/.test(txt),
  },
  {
    id: 'sbc',
    label: 'SBC',
    match: (txt) => /\b(sbc\b|special backward)\b/.test(txt),
  },
  {
    id: 'sebc',
    label: 'SEBC / Maratha',
    match: (txt) => /\b(sebc|maratha|kunbi|sarthi)\b/.test(txt),
  },
  {
    id: 'minority',
    label: 'Minority',
    match: (txt) => /\b(minority|minorities|muslim|christian|sikh|buddhist|jain|parsi|jew)\b/.test(txt),
  },
  {
    id: 'girls',
    label: 'Girls / Female',
    match: (txt) => /\b(girl|girls|female|woman|women|ladki|single girl|beti|savitribai)\b/.test(txt),
  },
  {
    id: 'pwd',
    label: 'PwD / Divyang',
    match: (txt) => /\b(pwd\b|disabilit|divyang|handicap|differently abled|visually impaired|deaf)\b/.test(txt),
  },
];

function getSchemeSearchText(s) {
  const sec = s.sections || {};
  return [
    s.name || '',
    s.benefit || '',
    s.eligibility || '',
    s.details || '',
    sec['Brief Description'] || '',
    sec['Benefits'] || '',
    sec['Eligibility'] || '',
  ]
    .join(' ')
    .toLowerCase();
}

const AUDIENCE_SECTIONS = [
  {
    id: 'all',
    label: 'All Schemes',
    icon: Layers,
    match: () => true,
  },
  {
    id: 'students',
    label: 'Students & Scholarships',
    icon: GraduationCap,
    match: (s) => {
      if (s.category === 'Education & Learning') return true;
      const text = `${s.name || ''} ${s.benefit || ''}`.toLowerCase();
      return /(student|scholarship|fellowship|freeship|hostel|tuition|matric|swayam|mahajyoti|barti|sarthi|stipend|education)/.test(text);
    },
  },
  {
    id: 'farmers',
    label: 'Farmers & Agriculture',
    icon: Sprout,
    match: (s) => {
      if (s.category === 'Agriculture,Rural & Environment') return true;
      const text = `${s.name || ''} ${s.benefit || ''}`.toLowerCase();
      return /(farmer|krishi|krushi|kisan|shetkari|pashudhan|dairy|poultry|goat|sheep|irrigation|mahadbt 2\.0|crop|pocra|horticulture)/.test(text);
    },
  },
  {
    id: 'women',
    label: 'Women & Child',
    icon: HeartHandshake,
    match: (s) => {
      if (s.category === 'Women and Child') return true;
      const text = `${s.name || ''} ${s.benefit || ''}`.toLowerCase();
      return /(women|mahila|girl|ladki|widow|maternity|bal sangopan|matru)/.test(text);
    },
  },
  {
    id: 'health',
    label: 'Health & Wellness',
    icon: HeartPulse,
    match: (s) => s.category === 'Health & Wellness' || /(health|medical|arogya|hospital|insurance|treatment)/.test(`${s.name || ''}`.toLowerCase()),
  },
  {
    id: 'business',
    label: 'Business & Loans',
    icon: Briefcase,
    match: (s) => s.category === 'Business & Entrepreneurship' || s.category === 'Banking,Financial Services and Insurance',
  },
  {
    id: 'skills',
    label: 'Jobs & Skills',
    icon: Wrench,
    match: (s) => s.category === 'Skills & Employment' || /(skill|training|internship|yuva karya|employment|apprentice)/.test(`${s.name || ''}`.toLowerCase()),
  },
  {
    id: 'housing',
    label: 'Housing & Shelter',
    icon: Home,
    match: (s) => s.category === 'Housing & Shelter' || /(awas|gharkul|housing|shelter)/.test(`${s.name || ''}`.toLowerCase()),
  },
];

function loadSavedSchemes() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const SchemeComparison = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [schemes, setSchemes] = useState([]);
  const [selectedSchemes, setSelectedSchemes] = useState([]);
  const [savedSchemes, setSavedSchemes] = useState(loadSavedSchemes);
  const [sectionFilter, setSectionFilter] = useState(() => {
    const param = (searchParams.get('section') || '').toLowerCase();
    return AUDIENCE_SECTIONS.some(sec => sec.id === param) ? param : 'all';
  });
  const [studentEdu, setStudentEdu] = useState(() => {
    const param = (searchParams.get('edu') || '').toLowerCase();
    return STUDENT_EDUCATION_LEVELS.some(e => e.id === param) ? param : 'all';
  });
  const [studentCategory, setStudentCategory] = useState(() => {
    const param = (searchParams.get('cat') || '').toLowerCase();
    return STUDENT_CATEGORIES.some(c => c.id === param) ? param : 'all';
  });
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [levelFilter, setLevelFilter] = useState('All');
  const [showDepartments, setShowDepartments] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [limitWarning, setLimitWarning] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const param = (searchParams.get('section') || '').toLowerCase();
    if (AUDIENCE_SECTIONS.some(sec => sec.id === param)) {
      setSectionFilter(param);
      setCategoryFilter('All');
    }
    const eduParam = (searchParams.get('edu') || '').toLowerCase();
    setStudentEdu(STUDENT_EDUCATION_LEVELS.some(e => e.id === eduParam) ? eduParam : 'all');
    const catParam = (searchParams.get('cat') || '').toLowerCase();
    setStudentCategory(STUDENT_CATEGORIES.some(c => c.id === catParam) ? catParam : 'all');
  }, [searchParams]);

  const loadSchemes = (retriesLeft = 1) => {
    setLoading(true);
    setError('');
    fetch('/api/schemes/')
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch schemes catalog');
        return res.json();
      })
      .then(data => {
        setSchemes(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        if (retriesLeft > 0) {
          setTimeout(() => loadSchemes(retriesLeft - 1), 1500);
          return;
        }
        console.error(err);
        setError('Could not connect to the schemes catalog server. Please click Retry.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadSchemes();
  }, []);

  const handleToggleSelect = (scheme) => {
    setLimitWarning('');
    if (selectedSchemes.find(s => s.id === scheme.id)) {
      setSelectedSchemes(prev => prev.filter(s => s.id !== scheme.id));
    } else {
      if (selectedSchemes.length >= 4) {
        setLimitWarning('You can compare up to 4 schemes side-by-side at a time. Remove one to add another.');
        return;
      }
      setSelectedSchemes(prev => [...prev, scheme]);
    }
  };

  const handleToggleBookmark = (e, scheme) => {
    e.stopPropagation();
    const exists = savedSchemes.some(s => s.scheme_name === scheme.name);
    const normalized = {
      scheme_name: scheme.name,
      schemeCategory: scheme.category,
      level: 'State',
      details: scheme.details || '',
      benefits: scheme.benefit || '',
      eligibility: scheme.eligibility || '',
      documents: Array.isArray(scheme.documents) ? scheme.documents.join(', ') : '',
      official_website: scheme.application_url || scheme.source_url || 'Information not available.',
      savedAt: new Date().toISOString()
    };
    const updated = exists
      ? savedSchemes.filter(s => s.scheme_name !== scheme.name)
      : [normalized, ...savedSchemes];

    setSavedSchemes(updated);
    localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('savedSchemesUpdate'));
  };

  const exportComparisonCsv = () => {
    if (!selectedSchemes.length) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Field', ...selectedSchemes.map(s => s.name)],
      ['Category', ...selectedSchemes.map(s => s.category)],
      ['Benefit', ...selectedSchemes.map(s => s.benefit)],
      ['Est. Amount (INR)', ...selectedSchemes.map(s => s.benefit_amount || 0)],
      ['Eligibility', ...selectedSchemes.map(s => s.eligibility)],
      ['Age Range', ...selectedSchemes.map(s => `${s.age_min || 0}-${s.age_max || 'N/A'} yrs`)],
      ['Income Cap (INR)', ...selectedSchemes.map(s => s.income_max || 'No cap')],
      ['Documents', ...selectedSchemes.map(s => (s.documents || []).join('; '))],
      ['How to Apply', ...selectedSchemes.map(s => s.application_process || '')],
      ['Apply URL', ...selectedSchemes.map(s => s.application_url || s.source_url || '')],
    ];
    const csv = rows.map(r => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yojana-sarthi-comparison.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const getUniqueCategories = () => {
    const categories = new Set(schemes.map(s => s.category));
    return ['All', ...Array.from(categories).sort((a, b) => formatCategoryName(a).localeCompare(formatCategoryName(b)))];
  };

  const activeSection = AUDIENCE_SECTIONS.find(sec => sec.id === sectionFilter) || AUDIENCE_SECTIONS[0];
  const activeEdu = STUDENT_EDUCATION_LEVELS.find(e => e.id === studentEdu) || STUDENT_EDUCATION_LEVELS[0];
  const activeStudentCat = STUDENT_CATEGORIES.find(c => c.id === studentCategory) || STUDENT_CATEGORIES[0];

  const levelCounts = useMemo(() => {
    const scoped = schemes.filter(s => {
      if (!activeSection.match(s)) return false;
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (sectionFilter === 'students' && (studentEdu !== 'all' || studentCategory !== 'all')) {
        const txt = getSchemeSearchText(s);
        if (!activeEdu.match(txt) || !activeStudentCat.match(txt)) return false;
      }
      return true;
    });
    const central = scoped.filter(s => (s.level || 'State').toLowerCase().includes('central')).length;
    return {
      All: scoped.length,
      State: scoped.length - central,
      Central: central,
    };
  }, [schemes, activeSection, categoryFilter, sectionFilter, studentEdu, studentCategory, activeEdu, activeStudentCat]);

  const categoryCounts = useMemo(() => {
    const counts = { All: 0 };
    schemes.forEach(s => {
      const lvl = (s.level || 'State').toLowerCase();
      if (levelFilter === 'Central' && !lvl.includes('central')) return;
      if (levelFilter === 'State' && lvl.includes('central')) return;
      counts.All += 1;
      const cat = s.category || 'Other';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [schemes, levelFilter]);

  const syncQueryParams = (nextSection, nextEdu, nextCat) => {
    const params = {};
    if (nextSection && nextSection !== 'all') params.section = nextSection;
    if (nextSection === 'students') {
      if (nextEdu && nextEdu !== 'all') params.edu = nextEdu;
      if (nextCat && nextCat !== 'all') params.cat = nextCat;
    }
    setSearchParams(params, { replace: true });
  };

  const sectionCounts = useMemo(() => {
    const counts = {};
    AUDIENCE_SECTIONS.forEach(sec => {
      counts[sec.id] = schemes.filter(sec.match).length;
    });
    return counts;
  }, [schemes]);

  const studentBaseList = useMemo(() => {
    const studentSec = AUDIENCE_SECTIONS.find(sec => sec.id === 'students');
    return schemes
      .filter(s => {
        if (!studentSec.match(s)) return false;
        const lvl = (s.level || 'State').toLowerCase();
        if (levelFilter === 'Central') return lvl.includes('central');
        if (levelFilter === 'State') return !lvl.includes('central');
        return true;
      })
      .map(s => ({ scheme: s, text: getSchemeSearchText(s) }));
  }, [schemes, levelFilter]);

  const studentEduCounts = useMemo(() => {
    const counts = {};
    STUDENT_EDUCATION_LEVELS.forEach(edu => {
      counts[edu.id] = studentBaseList.filter(
        ({ text }) => edu.match(text) && activeStudentCat.match(text)
      ).length;
    });
    return counts;
  }, [studentBaseList, activeStudentCat]);

  const studentCatCounts = useMemo(() => {
    const counts = {};
    STUDENT_CATEGORIES.forEach(cat => {
      counts[cat.id] = studentBaseList.filter(
        ({ text }) => activeEdu.match(text) && cat.match(text)
      ).length;
    });
    return counts;
  }, [studentBaseList, activeEdu]);

  const handleSelectSection = (id) => {
    setSectionFilter(id);
    setCategoryFilter('All');
    if (id !== 'students') {
      setStudentEdu('all');
      setStudentCategory('all');
      syncQueryParams(id, 'all', 'all');
    } else {
      syncQueryParams('students', studentEdu, studentCategory);
    }
  };

  const handleSelectEdu = (id) => {
    setStudentEdu(id);
    syncQueryParams('students', id, studentCategory);
  };

  const handleSelectStudentCat = (id) => {
    setStudentCategory(id);
    syncQueryParams('students', studentEdu, id);
  };

  const resetStudentFilters = () => {
    setStudentEdu('all');
    setStudentCategory('all');
    syncQueryParams('students', 'all', 'all');
  };

  const normalizedTerm = searchTerm.trim().toLowerCase();
  const filteredSchemes = schemes.filter(s => {
    const secOk = activeSection.match(s);
    const catOk = categoryFilter === 'All' || s.category === categoryFilter;
    const lvl = (s.level || 'State').toLowerCase();
    const levelOk =
      levelFilter === 'All' ||
      (levelFilter === 'Central' && lvl.includes('central')) ||
      (levelFilter === 'State' && !lvl.includes('central'));
    let studentOk = true;
    if (sectionFilter === 'students' && (studentEdu !== 'all' || studentCategory !== 'all')) {
      const txt = getSchemeSearchText(s);
      studentOk = activeEdu.match(txt) && activeStudentCat.match(txt);
    }
    const searchOk =
      !normalizedTerm ||
      s.name.toLowerCase().includes(normalizedTerm) ||
      (s.benefit || '').toLowerCase().includes(normalizedTerm) ||
      (s.category || '').toLowerCase().includes(normalizedTerm);
    return secOk && catOk && levelOk && studentOk && searchOk;
  });

  const calculateTotalBenefits = () => {
    return selectedSchemes.reduce((acc, curr) => acc + (curr.benefit_amount || 0), 0);
  };

  if (loading) {
    return (
      <div className="comparison-loading">
        <div className="spinner"></div>
        <p>Loading Yojana Sarthi Schemes Matrix...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="comparison-error">
        <AlertCircle size={48} className="err-icon" />
        <h2>Connection Error</h2>
        <p>{error}</p>
        <button className="export-csv-btn" style={{ marginTop: '1rem' }} onClick={() => loadSchemes(0)}>
          Retry Loading Schemes
        </button>
      </div>
    );
  }

  return (
    <div className="comparison-page">
      <div className="comparison-header">
        <div className="comparison-header-top">
          <div>
            <div className="header-badge">
              <Sparkles size={14} />
              <span>Interactive Scheme Matrix • {schemes.length} Schemes</span>
            </div>
            <h1>Welfare Scheme Matrix & Comparison</h1>
            <p className="subtitle">
              Search, bookmark, and compare up to 4 schemes side-by-side — then export your shortlist as CSV.
            </p>
          </div>
          <div className="matrix-search-box">
            <Search size={18} className="matrix-search-icon" />
            <input
              type="text"
              placeholder="Search schemes by name, benefit, or category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="matrix-search-clear"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {limitWarning && (
        <div className="matrix-warning-banner" role="alert">
          <AlertCircle size={16} />
          <span>{limitWarning}</span>
          <button type="button" onClick={() => setLimitWarning('')}><X size={14} /></button>
        </div>
      )}

      {selectedSchemes.length > 0 && (
        <div className="allocation-summary-card">
          <div className="summary-left">
            <span className="summary-lbl">Selected for Comparison ({selectedSchemes.length}/4)</span>
            <div className="summary-amount">
              ₹{calculateTotalBenefits().toLocaleString('en-IN')} <span className="period">est. combined value</span>
            </div>
            <p className="summary-desc">Estimated total direct benefits, subsidies, and fee waivers across selected schemes.</p>
          </div>
          <div className="summary-right">
            <div className="selected-pills-row">
              {selectedSchemes.map(s => (
                <div key={s.id} className="selected-pill">
                  <span>{s.name.split(' (')[0]}</span>
                  <button className="remove-pill" onClick={() => handleToggleSelect(s)} title="Remove">
                    <Minus size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="summary-action-btns">
              <button className="export-csv-btn" onClick={exportComparisonCsv}>
                <Download size={15} />
                <span>Export CSV</span>
              </button>
              <button className="clear-all-btn" onClick={() => { setSelectedSchemes([]); setLimitWarning(''); }}>
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="matrix-control-panel">
        <div className="filter-section-label">Browse by Section (Who is this for?)</div>
        <div className="audience-sections-grid">
          {AUDIENCE_SECTIONS.map(sec => {
            const Icon = sec.icon;
            const isActive = sectionFilter === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                className={`audience-section-chip ${isActive ? 'active' : ''}`}
                onClick={() => handleSelectSection(sec.id)}
              >
                <Icon size={16} />
                <span className="aud-label">{sec.label}</span>
                <span className="aud-count">{sectionCounts[sec.id] ?? 0}</span>
              </button>
            );
          })}
        </div>

        {sectionFilter === 'students' && (
          <div className="student-wizard-card">
            <div className="student-wizard-header">
              <div className="student-wizard-title">
                <span className="student-wizard-icon"><GraduationCap size={20} /></span>
                <div>
                  <h3>Student Scholarship Finder</h3>
                  <p>Select your current class/course and category to narrow down matching schemes.</p>
                </div>
              </div>
              {(studentEdu !== 'all' || studentCategory !== 'all') && (
                <button type="button" className="student-reset-btn" onClick={resetStudentFilters}>
                  <X size={14} />
                  <span>Reset Student Filters</span>
                </button>
              )}
            </div>

            <div className="student-step-block">
              <div className="student-step-label">
                <span className="step-num">1</span>
                <span>Currently studying in which class / course?</span>
              </div>
              <div className="student-pills-row">
                {STUDENT_EDUCATION_LEVELS.map(edu => {
                  const count = studentEduCounts[edu.id] ?? 0;
                  const active = studentEdu === edu.id;
                  return (
                    <button
                      key={edu.id}
                      type="button"
                      className={`student-pill ${active ? 'active' : ''} ${count === 0 && !active ? 'zero' : ''}`}
                      onClick={() => handleSelectEdu(edu.id)}
                    >
                      <span>{edu.label}</span>
                      <span className="sp-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="student-step-block">
              <div className="student-step-label">
                <span className="step-num">2</span>
                <span>Select your category</span>
              </div>
              <div className="student-pills-row">
                {STUDENT_CATEGORIES.map(cat => {
                  const count = studentCatCounts[cat.id] ?? 0;
                  const active = studentCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`student-pill cat ${active ? 'active' : ''} ${count === 0 && !active ? 'zero' : ''}`}
                      onClick={() => handleSelectStudentCat(cat.id)}
                    >
                      <span>{cat.label}</span>
                      <span className="sp-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="student-selection-summary">
              <span>Active filter:</span>
              <strong>{activeEdu.label}</strong>
              <span className="summary-sep">→</span>
              <strong>{activeStudentCat.label}</strong>
              <span className="summary-sep">•</span>
              <span className="summary-matches">{filteredSchemes.length} matching schemes</span>
            </div>
          </div>
        )}

        <div className="matrix-toolbar-card">
          <div className="toolbar-top-row">
            <div className="toolbar-level-group">
              <span className="toolbar-inline-label">
                <Landmark size={14} />
                <span>Level</span>
              </span>
              <div className="segmented-level-bar" role="tablist" aria-label="Government Level">
                {[
                  { id: 'All', label: 'All Levels' },
                  { id: 'State', label: 'Maharashtra State' },
                  { id: 'Central', label: 'Central Govt' },
                ].map(lvl => (
                  <button
                    key={`lvl-${lvl.id}`}
                    type="button"
                    role="tab"
                    aria-selected={levelFilter === lvl.id}
                    className={`seg-level-btn ${levelFilter === lvl.id ? 'active' : ''}`}
                    onClick={() => setLevelFilter(lvl.id)}
                  >
                    <span>{lvl.label}</span>
                    <span className="seg-count">{levelCounts[lvl.id] ?? 0}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className={`dept-toggle-btn ${showDepartments || categoryFilter !== 'All' ? 'active' : ''}`}
              onClick={() => setShowDepartments(prev => !prev)}
            >
              <Building2 size={15} />
              <span>
                {categoryFilter === 'All'
                  ? 'Department Category'
                  : formatCategoryName(categoryFilter)}
              </span>
              {categoryFilter !== 'All' && (
                <span className="dept-active-dot" aria-label="Active department filter" />
              )}
              {showDepartments ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>

          {showDepartments && (
            <div className="department-drawer">
              <div className="department-drawer-header">
                <span>Choose a Department Category</span>
                {categoryFilter !== 'All' && (
                  <button
                    type="button"
                    className="dept-clear-link"
                    onClick={() => setCategoryFilter('All')}
                  >
                    Clear department filter
                  </button>
                )}
              </div>
              <div className="department-grid">
                {getUniqueCategories().map(cat => {
                  const isActive = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`dept-card-pill ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setSectionFilter('all');
                        setStudentEdu('all');
                        setStudentCategory('all');
                        setCategoryFilter(cat);
                        syncQueryParams('all', 'all', 'all');
                      }}
                    >
                      <span className="dept-name">{formatCategoryName(cat)}</span>
                      <span className="dept-count">{categoryCounts[cat] ?? 0}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="matrix-results-meta">
          Showing <strong>{filteredSchemes.length}</strong> of {schemes.length} schemes — click a card to compare, or click <strong>Apply</strong> to open the official portal.
        </div>

        <div className="schemes-selection-grid">
          {filteredSchemes.map(scheme => {
            const isSelected = selectedSchemes.some(s => s.id === scheme.id);
            const isSaved = savedSchemes.some(s => s.scheme_name === scheme.name);
            return (
              <div
                key={scheme.id}
                className={`scheme-select-card ${isSelected ? 'selected' : ''}`}
                onClick={() => handleToggleSelect(scheme)}
              >
                <div className="card-header-row">
                  <span className="card-category">{formatCategoryName(scheme.category)} • {(scheme.level || '').toLowerCase().includes('central') ? 'Central' : 'Maharashtra'}</span>
                  <div className="card-header-actions">
                    <button
                      type="button"
                      className={`matrix-bookmark-btn ${isSaved ? 'saved' : ''}`}
                      onClick={(e) => handleToggleBookmark(e, scheme)}
                      title={isSaved ? 'Remove bookmark' : 'Save scheme'}
                    >
                      {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    </button>
                    <div className={`checkbox-circle ${isSelected ? 'checked' : ''}`}>
                      {isSelected && <CheckCircle2 size={14} />}
                    </div>
                  </div>
                </div>
                <h3>{scheme.name}</h3>
                <p className="card-benefit">{scheme.benefit}</p>
                <div className="card-footer-row">
                  <div className="card-footer-meta">
                    <span className={`priority-badge ${scheme.priority.toLowerCase()}`}>
                      {scheme.priority}
                    </span>
                    <span className="card-age">{scheme.age_min || 0}-{scheme.age_max || 'N/A'} yrs</span>
                  </div>
                  {(scheme.application_url || scheme.source_url) && (
                    <a
                      href={scheme.application_url || scheme.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="card-apply-link"
                      onClick={(e) => e.stopPropagation()}
                      title="Open official application portal"
                    >
                      <span>Apply</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedSchemes.length > 0 ? (
        <div className="matrix-comparison-section">
          <div className="matrix-comparison-header">
            <h2>Detailed Side-by-Side Comparison</h2>
            <button className="export-csv-btn dark" onClick={exportComparisonCsv}>
              <Download size={15} />
              <span>Download CSV</span>
            </button>
          </div>
          <p className="table-scroll-hint">Swipe horizontally to compare schemes →</p>
          <div className="comparison-table-wrapper">
            <table className="comparison-matrix-table">
              <thead>
                <tr>
                  <th className="feature-col">Feature</th>
                  {selectedSchemes.map(s => (
                    <th key={s.id} className="scheme-header-col">
                      <div className="th-container">
                        <h4>{s.name}</h4>
                        <span className="th-category">{formatCategoryName(s.category)}</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="feature-label">Benefit Summary</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id} className="benefit-cell">{s.benefit}</td>
                  ))}
                </tr>
                <tr>
                  <td className="feature-label">Eligibility Criteria</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id}>{s.eligibility}</td>
                  ))}
                </tr>
                <tr>
                  <td className="feature-label">Income Ceiling</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id}>
                      {s.income_max ? `Under ₹${s.income_max.toLocaleString('en-IN')} / year` : 'No Income Cap'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="feature-label">Target Audience</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id}>
                      <strong>{s.occupation || 'All Occupations'}</strong>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="feature-label">Required Documents</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id}>
                      <ul className="comparison-docs-list">
                        {(s.documents || []).map((doc, idx) => (
                          <li key={idx}>
                            <span className="bullet">✓</span> {doc}
                          </li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="feature-label">How to Apply</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id}>{s.application_process || 'Visit the official portal to apply.'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="feature-label">Official Application</td>
                  {selectedSchemes.map(s => {
                    const applyUrl = s.application_url || s.source_url;
                    const hasSeparateInfo = s.source_url && applyUrl && s.source_url !== applyUrl;
                    return (
                      <td key={s.id}>
                        <div className="table-apply-stack">
                          {applyUrl && (
                            <a
                              href={applyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="table-apply-btn"
                            >
                              <span>Apply Now</span>
                              <ExternalLink size={13} />
                            </a>
                          )}
                          {hasSeparateInfo && (
                            <a
                              href={s.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="table-secondary-link"
                            >
                              View on MyScheme
                            </a>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="feature-label">Detailed Overview</td>
                  {selectedSchemes.map(s => (
                    <td key={s.id}>{s.details}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="empty-matrix-state">
          <HelpCircle size={44} className="empty-icon" />
          <h3>No schemes selected for comparison</h3>
          <p>Click up to 4 scheme cards above to generate an interactive comparison matrix.</p>
        </div>
      )}
    </div>
  );
};

export default SchemeComparison;
