import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import OpportunityCard from '../components/OpportunityCard';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  Bookmark, FileText, TrendingUp, Bell,
  Calendar, MapPin, Briefcase, Eye, ArrowRight
} from 'lucide-react';
import bookmarkService from '../services/bookmarkService';
import applicationService from '../services/applicationService';
import { formatDate } from '../utils/helpers';

const Dashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  const { data: bookmarks,            loading: loadingSaved,        refetch: refetchSaved        } = useApi('/bookmarks');
  const { data: myApplications,       loading: loadingApplications, refetch: refetchApplications } = useApi('/applications/my-applications');
  const { data: trendingOpportunities,loading: loadingTrending,     refetch: refetchTrending     } = useApi('/opportunities/trending');
  const { data: recommendedOpportunities, loading: loadingRecommended                            } = useApi('/opportunities/recommended');

  // /bookmarks returns { _id, opportunity } records; the cards need the opportunity itself.
  // Skip deleted posts and posts that were saved more than once.
  const savedOpportunities = [...new Map(
    (bookmarks || []).map((b) => b.opportunity).filter(Boolean).map((o) => [o._id, o])
  ).values()];

  const { data: closingSoon, loading: loadingClosing, error: closingError, refetch: refetchClosing } =
    useApi(`/opportunities/closing-soon?tzOffset=${new Date().getTimezoneOffset()}`);

  const handleBookmarkChange    = () => { refetchSaved(); refetchTrending(); };
  const handleApplicationChange = () => { refetchApplications(); refetchTrending(); };

  // Reload when the calendar date changes while the page is left open
  useEffect(() => {
    let day = new Date().toDateString();
    const timer = setInterval(() => {
      if (new Date().toDateString() !== day) {
        day = new Date().toDateString();
        refetchClosing();
      }
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const stats = [
    { name: 'Saved',          value: savedOpportunities?.length    || 0, icon: Bookmark,   color: 'bg-blue-500',   tab: 'saved'        },
    { name: 'Applications',   value: myApplications?.length        || 0, icon: FileText,   color: 'bg-green-500',  tab: 'applications' },
    { name: 'Trending',       value: trendingOpportunities?.length || 0, icon: TrendingUp, color: 'bg-purple-500', tab: 'trending'     },
    { name: 'Deadlines Soon', value: closingSoon?.length || 0,            icon: Bell,       color: 'bg-red-500',    tab: 'closing'      },
  ];

  // ── Get time-based greeting ────────────────────────────────
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  // ── Overview Tab ───────────────────────────────────────────
  const renderOverview = () => (
    <div className="space-y-6">

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.name}
              onClick={() => setActiveTab(stat.tab)}
              className="card card-hover cursor-pointer text-left w-full"
            >
              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-lg ${stat.color} flex-shrink-0`}>
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">{stat.name}</p>
                  <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Recommended */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Recommended for You</h3>
          <Link to="/opportunities" className="text-sm text-primary-600 hover:text-primary-500 flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {loadingRecommended ? <LoadingSpinner /> :
          recommendedOpportunities?.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recommendedOpportunities.slice(0, 6).map((opp) => (
                <OpportunityCard key={opp._id} opportunity={opp}
                  onBookmarkChange={handleBookmarkChange}
                  onApplicationChange={handleApplicationChange} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 card">
              <Eye className="mx-auto h-10 w-10 text-gray-300 mb-3" />
              <p className="text-gray-500 font-medium">No recommendations yet</p>
              <p className="text-sm text-gray-400 mt-1">Set your interests in Profile to get personalized picks</p>
              <Link to="/profile" className="inline-flex items-center mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700">
                Set Interests
              </Link>
            </div>
          )}
      </div>
    </div>
  );

  // ── Saved Tab ──────────────────────────────────────────────
  const renderSaved = () => (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Saved Opportunities</h2>
      {loadingSaved ? <LoadingSpinner /> :
        savedOpportunities?.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedOpportunities.map((opp) => (
              <OpportunityCard key={opp._id} opportunity={{ ...opp, isBookmarked: true }}
                onBookmarkChange={handleBookmarkChange}
                onApplicationChange={handleApplicationChange} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 card">
            <Bookmark className="mx-auto h-10 w-10 text-gray-300 mb-3" />
            <p className="text-gray-500 font-medium">No saved opportunities</p>
            <Link to="/opportunities" className="inline-flex items-center mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium">
              Browse Opportunities
            </Link>
          </div>
        )}
    </div>
  );

  // ── Applications Tab ───────────────────────────────────────
  const renderApplications = () => (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Applications</h2>
      {loadingApplications ? <LoadingSpinner /> :
        myApplications?.length > 0 ? (
          <div className="space-y-4">
            {myApplications.map((application) => {
              const opp = application.opportunity;
              const link = opp?.sourceUrl || opp?.url;
              return (
                <div key={application._id} className="card">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <h3 className="text-base font-semibold text-gray-900">{opp?.title}</h3>
                      <p className="text-sm text-gray-500 mt-0.5">
                        🏢 {opp?.organization || opp?.company}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />{opp?.location || "Remote"}
                        </span>
                        <span className="flex items-center gap-1">
                          <Briefcase className="w-3 h-3" />{opp?.category || opp?.type || "Opportunity"}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />Applied: {formatDate(application.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        application.status === 'pending'  ? 'bg-yellow-100 text-yellow-800' :
                        application.status === 'accepted' ? 'bg-green-100 text-green-800'  :
                        application.status === 'rejected' ? 'bg-red-100 text-red-800'      :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {application.status || "pending"}
                      </span>
                      {link && (
                        <a href={link} target="_blank" rel="noopener noreferrer"
                          className="text-xs text-primary-600 hover:underline flex items-center gap-1">
                          View post <ArrowRight className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 card">
            <FileText className="mx-auto h-10 w-10 text-gray-300 mb-3" />
            <p className="text-gray-500 font-medium">No applications yet</p>
            <Link to="/opportunities" className="inline-flex items-center mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium">
              Browse Opportunities
            </Link>
          </div>
        )}
    </div>
  );

  // ── Closing Soon Tab ───────────────────────────────────────
  const renderClosing = () => (
    <div id="deadlines" className="card">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-red-500" /> Closing Soon
        </h3>
        <p className="text-sm text-gray-500">Deadlines from tomorrow to the next 7 days</p>
      </div>
      {loadingClosing && !closingSoon ? <LoadingSpinner /> :
        closingError ? (
          <p className="text-center py-6 text-sm text-red-600">Could not load closing opportunities.</p>
        ) : closingSoon?.length > 0 ? (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {closingSoon.map((opp) => (
              <div key={opp._id} className="flex items-center justify-between gap-4 p-3 bg-red-50 rounded-lg">
                <div className="min-w-0">
                  {opp.sourceUrl?.startsWith('http') ? (
                    <a href={opp.sourceUrl} target="_blank" rel="noopener noreferrer"
                      className="font-medium text-gray-900 text-sm hover:underline">{opp.title}</a>
                  ) : (
                    <p className="font-medium text-gray-900 text-sm">{opp.title}</p>
                  )}
                  <p className="text-xs text-gray-500">{opp.organization} · {opp.location}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-red-600">
                    {opp.daysLeft === 1 ? 'Expires Tomorrow' : `Expires in ${opp.daysLeft} Days`}
                  </p>
                  <p className="text-xs text-gray-500">{formatDate(opp.deadline)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Calendar className="mx-auto h-10 w-10 text-gray-300 mb-3" />
            <p className="text-gray-500 font-medium">Nothing is closing soon</p>
            <p className="text-sm text-gray-400 mt-1">No opportunities have a deadline in the next 7 days</p>
          </div>
        )}
    </div>
  );

  // ── Trending Tab ───────────────────────────────────────────
  const renderTrending = () => (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Trending Now</h2>
      {loadingTrending && !trendingOpportunities ? <LoadingSpinner /> :
        trendingOpportunities?.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trendingOpportunities.map((opp) => (
              <OpportunityCard key={opp._id} opportunity={opp}
                onBookmarkChange={handleBookmarkChange}
                onApplicationChange={handleApplicationChange} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 card">
            <TrendingUp className="mx-auto h-10 w-10 text-gray-300 mb-3" />
            <p className="text-gray-500 font-medium">No trending opportunities yet</p>
          </div>
        )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* ── Header with username ── */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">
              {getGreeting()}, <span className="text-primary-600">{user?.name || "there"}</span>! 👋
            </h1>
            <p className="mt-1 text-gray-500">
              Here's what's happening with your opportunities today.
            </p>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8 overflow-x-auto">
              {[
                { id: 'overview',     name: '🏠 Overview'     },
                { id: 'saved',        name: '🔖 Saved'        },
                { id: 'applications', name: '📋 Applications' },
                { id: 'trending',     name: '🔥 Trending'     },
                { id: 'closing',      name: '⏰ Closing Soon' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-3 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {tab.name}
                </button>
              ))}
            </nav>
          </div>

          {activeTab === 'overview'     && renderOverview()}
          {activeTab === 'saved'        && renderSaved()}
          {activeTab === 'applications' && renderApplications()}
          {activeTab === 'trending'     && renderTrending()}
          {activeTab === 'closing'      && renderClosing()}

        </div>
      </div>
    </div>
  );
};

export default Dashboard;