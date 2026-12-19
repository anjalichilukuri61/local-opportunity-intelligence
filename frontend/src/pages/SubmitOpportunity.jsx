import React, { useState } from 'react';
import OpportunityForm from '../components/OpportunityForm';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useApi } from '../hooks/useApi';
import api from '../utils/axios';
import { formatDate } from '../utils/helpers';

const SubmitOpportunity = () => {
  const { data: mine, loading, refetch } = useApi('/opportunities/my-submissions');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (body) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.post('/opportunities/submit', body);
      setMessage({ ok: true, text: res.data.message });
      refetch();
      return true;
    } catch (error) {
      setMessage({ ok: false, text: error.response?.data?.message || 'Could not submit. Please try again.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-6">
        <h1 className="text-3xl font-bold text-gray-900">Submit an Opportunity</h1>
        <p className="mt-1 mb-6 text-gray-500">
          Paste a job or internship link and add what you know. An admin reviews it before anyone else can see it.
        </p>

        {message && (
          <div role="status" className={`mb-4 rounded-md p-3 text-sm ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
            {message.text}
          </div>
        )}

        <div className="card mb-8">
          <OpportunityForm onSubmit={submit} busy={busy} submitLabel="Submit for review" linkRequired />
        </div>

        <h2 className="text-xl font-bold text-gray-900 mb-3">My submissions</h2>
        {loading && !mine ? <LoadingSpinner /> : !mine?.length ? (
          <div className="card text-center text-gray-500">You haven't submitted anything yet.</div>
        ) : (
          <div className="space-y-2">
            {mine.map((item) => (
              <div key={item._id} className="card flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 break-all">{item.title || item.sourceUrl}</p>
                  <p className="text-xs text-gray-500">{formatDate(item.submittedAt)}</p>
                  {item.rejectionReason && <p className="text-xs text-red-700 mt-1">Reason: {item.rejectionReason}</p>}
                </div>
                <StatusBadge status={item.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SubmitOpportunity;
