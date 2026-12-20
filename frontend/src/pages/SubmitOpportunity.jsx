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
  const [link, setLink] = useState('');
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [version, setVersion] = useState(0); // a new value starts the form afresh

  const extract = async (e) => {
    e.preventDefault();
    setReading(true);
    setMessage(null);
    try {
      const res = await api.post('/opportunities/preview', { url: link });
      setPreview(res.data);
      setVersion((v) => v + 1);
    } catch (error) {
      setMessage({ ok: false, text: error.response?.data?.message || 'Could not read the link. You can enter the details below.' });
    } finally {
      setReading(false);
    }
  };

  const submit = async (body) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.post('/opportunities/submit', body);
      setMessage({ ok: true, text: res.data.message });
      refetch();
      setPreview(null);
      setLink('');
      setVersion((v) => v + 1);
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
          Paste a job or internship link, check the details and post it. An admin reviews it before anyone else can see it.
        </p>

        {message && (
          <div role="status" ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className={`mb-4 rounded-md p-3 text-sm ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={extract} className="card mb-4">
          <label htmlFor="job-url" className="block text-sm font-medium text-gray-700">Paste Job URL</label>
          <p className="text-xs text-gray-500">You can also paste the whole message that contains the link.</p>
          <div className="mt-2 flex flex-col sm:flex-row gap-3">
            <textarea id="job-url" rows={2} value={link} onChange={(e) => setLink(e.target.value)} required
              maxLength={5000} placeholder="https://..." className="input-field sm:flex-1" />
            <button type="submit" disabled={reading || !link.trim()} className="btn btn-primary self-stretch sm:self-start disabled:opacity-50">
              {reading ? 'Reading the page...' : 'Extract Details'}
            </button>
          </div>
          {reading && <p role="status" className="mt-2 text-sm text-gray-500">This can take a few seconds.</p>}
        </form>

        {preview && (
          <div role="status" className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900 space-y-1">
            <p className="font-semibold">Please review the extracted details before submitting.</p>
            {preview.warnings.map((w) => <p key={w}>{w}</p>)}
            {preview.duplicates.map((d) => (
              <p key={d._id}>
                {d.mine ? 'You already submitted' : d.sameLink ? 'This link is already listed as' : 'A similar opportunity is already listed:'}
                {' '}<strong>{d.title || 'this link'}</strong>{d.organization ? ` (${d.organization})` : ''}
              </p>
            ))}
          </div>
        )}

        <div className="card mb-8">
          <OpportunityForm key={version} prefill={preview?.fields} missing={preview?.missing}
            onSubmit={submit} busy={busy} submitLabel="Post Opportunity" linkRequired />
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
