import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import OpportunityCard from '../components/OpportunityCard';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import RecommendedSection from "../components/RecommendedSection";
import LocationSelector from "../components/LocationSelector";
import { Search } from 'lucide-react';
import opportunityService from '../services/opportunityService';

// All category types matching DB values
const TYPES = ['Job', 'Internship', 'Event', 'Training', 'Scholarship'];

const TYPE_STYLES = {
  Job:         { bg: '#dbeafe', text: '#1d4ed8' },
  Internship:  { bg: '#ede9fe', text: '#6d28d9' },
  Event:       { bg: '#dcfce7', text: '#15803d' },
  Training:    { bg: '#ffedd5', text: '#c2410c' },
  Scholarship: { bg: '#fef9c3', text: '#a16207' },
};

const Opportunities = () => {
  const [searchParams, setSearchParams]   = useSearchParams();
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState('');
  const [userLocation, setUserLocation]   = useState(null);

  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, total: 0 });

  const [searchKeyword,    setSearchKeyword]    = useState(searchParams.get('keyword')  || '');
  const [selectedLocation, setSelectedLocation] = useState(searchParams.get('location') || '');
  const [selectedType,     setSelectedType]     = useState(searchParams.get('type')     || '');

  const searchTimer = useRef(null);
  const keywordRef  = useRef(searchKeyword); // latest text in the search box
  const requestId   = useRef(0);             // only the newest request may update the list

  // ── Parse API response consistently ───────────────────────
  const parseResponse = (response, page) => {
    // handles both { opportunities: [], total, totalPages }
    // and plain array responses
    if (Array.isArray(response)) {
      setOpportunities(response);
      setPagination({ currentPage: page, totalPages: 1, total: response.length });
    } else {
      setOpportunities(response.opportunities || response.data || []);
      setPagination({
        currentPage: response.currentPage || response.page || page,
        totalPages:  response.totalPages  || 1,
        total:       response.total       || 0,
      });
    }
  };

  // ── Fetch opportunities ───────────────────────────────────
  const fetchOpportunities = async (page = 1, filters = {}) => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await opportunityService.getAll({ page, limit: 12, ...filters });
      if (id === requestId.current) parseResponse(response, page);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err.response?.data?.message || 'Failed to fetch opportunities');
      setOpportunities([]);
      setPagination({ currentPage: 1, totalPages: 1, total: 0 });
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  // ── On mount ──────────────────────────────────────────────
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {}
    );
  }, []);

  // ── URL param sync ────────────────────────────────────────
  useEffect(() => {
    const keyword  = searchParams.get('keyword')  || '';
    const location = searchParams.get('location') || '';
    const type     = searchParams.get('type')     || '';
    const page     = parseInt(searchParams.get('page')) || 1;
    keywordRef.current = keyword;
    setSearchKeyword(keyword);
    setSelectedLocation(location);
    setSelectedType(type);
    fetchOpportunities(page, { keyword, location, type });
    return () => clearTimeout(searchTimer.current);
  }, [searchParams]);

  // ── Apply filters (always returns to page 1) ──────────────
  // Reads the current URL, so a late GPS result cannot restore old filters
  const applyFilters = (changes = {}) => {
    clearTimeout(searchTimer.current);
    const current = new URLSearchParams(window.location.search);
    const next = {
      keyword:  keywordRef.current,
      location: current.get('location') || '',
      type:     current.get('type')     || '',
      ...changes,
    };
    const p = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => { if (value) p.set(key, value); });
    setSearchParams(p);
  };

  // ── Search handler (debounced) ────────────────────────────
  const handleSearch = (value) => {
    keywordRef.current = value;
    setSearchKeyword(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(applyFilters, 400);
  };

  // ── Location handler ──────────────────────────────────────
  const handleLocationChange = (location) => {
    setSelectedLocation(location);
    applyFilters({ location });
  };

  // ── Type filter handler ───────────────────────────────────
  const handleTypeChange = (type) => {
    setSelectedType(type);
    applyFilters({ type });
  };

  const handlePageChange = (page) => {
    const p = new URLSearchParams(searchParams);
    p.set('page', page);
    setSearchParams(p);
  };

  const clearFilters = () => {
    clearTimeout(searchTimer.current);
    keywordRef.current = '';
    setSearchKeyword('');
    setSelectedLocation('');
    setSelectedType('');
    setSearchParams({});
  };

  const hasActiveFilters = searchKeyword || selectedLocation || selectedType;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4">

          {/* Header */}
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900">Opportunities</h1>
            <p className="mt-1 text-gray-500">
              Discover jobs, internships, hackathons, events and scholarships.
            </p>
          </div>

          {/* ── Filters row ─────────────────────────────── */}
          <div className="mb-3 flex flex-wrap gap-3 items-start">

            {/* Keyword search */}
            <div className="relative" style={{ flex: 2, minWidth: '200px' }}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search jobs, hackathons, internships..."
                className="input-field pl-9"
              />
            </div>

            {/* Location */}
            <div style={{ flex: 1, minWidth: '200px' }}>
              <LocationSelector
                value={selectedLocation}
                onChange={handleLocationChange}
                onCoordsChange={(coords) => { if (coords) setUserLocation(coords); }}
                placeholder="Filter by location..."
                autoGPS={false}
              />
            </div>

            {/* Type filter — pill buttons */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {/* "All" pill */}
              <button
                onClick={() => handleTypeChange('')}
                style={{
                  padding: '6px 14px', borderRadius: '999px', fontSize: 13, fontWeight: 600,
                  border: !selectedType ? '2px solid #6366f1' : '2px solid #e5e7eb',
                  background: !selectedType ? '#eef2ff' : 'white',
                  color: !selectedType ? '#4338ca' : '#6b7280',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
              >
                All
              </button>

              {TYPES.map((type) => {
                const s = TYPE_STYLES[type] || { bg: '#f3f4f6', text: '#374151' };
                const active = selectedType === type;
                return (
                  <button
                    key={type}
                    onClick={() => handleTypeChange(active ? '' : type)}
                    style={{
                      padding: '6px 14px', borderRadius: '999px', fontSize: 13, fontWeight: 600,
                      border: active ? `2px solid ${s.text}` : '2px solid #e5e7eb',
                      background: active ? s.bg : 'white',
                      color: active ? s.text : '#6b7280',
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    {type === 'Job'         ? '💼 Jobs'         :
                     type === 'Internship'  ? '🎓 Internships'  :
                     type === 'Event'       ? '💻 Hackathons'   :
                     type === 'Training'    ? '🛠 Workshops'     :
                     type === 'Scholarship' ? '🏆 Scholarships' : type}
                  </button>
                );
              })}
            </div>

          </div>

          {/* Active filter pills + clear */}
          {hasActiveFilters && (
            <div className="flex flex-wrap gap-2 mb-3 items-center">
              {searchKeyword && (
                <span style={{ background: '#fef9c3', color: '#a16207', padding: '3px 10px',
                  borderRadius: '999px', fontSize: 12, fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: 4 }}>
                  🔍 "{searchKeyword}"
                  <button onClick={() => handleSearch('')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#a16207', fontSize: 14, padding: 0 }}>×</button>
                </span>
              )}
              {selectedLocation && (
                <span style={{ background: '#eef2ff', color: '#4338ca', padding: '3px 10px',
                  borderRadius: '999px', fontSize: 12, fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: 4 }}>
                  📍 {selectedLocation}
                  <button onClick={() => handleLocationChange('')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4338ca', fontSize: 14, padding: 0 }}>×</button>
                </span>
              )}
              <button onClick={clearFilters}
                style={{ padding: '3px 12px', background: '#fee2e2', color: '#dc2626',
                  border: 'none', borderRadius: '999px', cursor: 'pointer',
                  fontWeight: 600, fontSize: 12 }}>
                ✕ Clear all
              </button>
            </div>
          )}

          {/* Count */}
          {pagination.total > 0 && (
            <p className="text-sm text-gray-400 mb-4">
              {pagination.total} opportunities found
              {selectedType && ` · ${selectedType}s`}
              {selectedLocation && ` in ${selectedLocation}`}
            </p>
          )}

          {/* LIST VIEW */}
          {/* Hidden while searching, so only matching results show */}
          {!hasActiveFilters && <RecommendedSection userLocation={userLocation} />}

          <div className="mb-4">
            <h2 className="text-xl font-bold text-gray-900">
              {selectedType
                ? `${selectedType === 'Event' ? 'Hackathons & Events'
                    : selectedType === 'Training' ? 'Workshops & Training'
                    : selectedType + 's'}`
                : 'All Opportunities'}
            </h2>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : error ? (
            <div className="text-center py-12 text-red-500">{error}</div>
          ) : opportunities.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {opportunities.map((opp) => (
                <OpportunityCard key={opp._id} opportunity={opp} />
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-4xl mb-4">🔍</p>
              <p className="text-gray-500 text-lg font-medium">No opportunities found</p>
              <p className="text-gray-400 text-sm mt-1">
                {searchKeyword
                  ? `No results for "${searchKeyword}"`
                  : selectedLocation
                  ? `No opportunities in ${selectedLocation} yet`
                  : 'Try adjusting your filters'}
              </p>
              {hasActiveFilters && (
                <button onClick={clearFilters} className="mt-4 text-primary-600 underline text-sm">
                  Clear all filters
                </button>
              )}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="mt-8">
              <Pagination
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default Opportunities;