import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Layers, Clock, CheckCircle, XCircle, Copy, CalendarX, LayoutDashboard,
  Plus, Eye, Edit, Trash2, Search, AlertCircle, ExternalLink, Briefcase, Users, LogOut, ShieldCheck,
} from 'lucide-react';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import Pagination from '../components/Pagination';
import OpportunityForm from '../components/OpportunityForm';
import StatusBadge from '../components/StatusBadge';
import adminService from '../services/adminService';
import AdminAccounts from '../components/AdminAccounts';
import { useAdminAuth } from '../context/AdminAuthContext';
import { formatDate } from '../utils/helpers';

const VIEWS = [
  { id: 'dashboard',  name: 'Dashboard',  icon: LayoutDashboard },
  { id: 'pending',    name: 'Pending Approvals', icon: Clock,       card: 'Pending approvals',     key: 'pending',    color: 'bg-yellow-500' },
  { id: 'approved',   name: 'Approved',   icon: CheckCircle, card: 'Approved',              key: 'approved',   color: 'bg-green-500'  },
  { id: 'rejected',   name: 'Rejected',   icon: XCircle,     card: 'Rejected',              key: 'rejected',   color: 'bg-red-500'    },
  { id: 'duplicates', name: 'Duplicates', icon: Copy,        card: 'Duplicate submissions', key: 'duplicates', color: 'bg-gray-500'   },
  { id: 'expired',    name: 'Expired',    icon: CalendarX,   card: 'Expired',               key: 'expired',    color: 'bg-purple-500' },
  { id: 'all',        name: 'Opportunity Management', icon: Briefcase },
  { id: 'accounts',   name: 'Admin Accounts',         icon: Users },
];
const CARDS = [{ id: 'all', card: 'Total opportunities', key: 'total', color: 'bg-blue-500', icon: Layers }, ...VIEWS.filter((v) => v.card)];

const isLink = (url) => /^https?:\/\//i.test(url || '');
const errorText = (error) => error.response?.data?.message || 'Something went wrong. Please try again.';

const Detail = ({ label, children }) => (
  <div>
    <dt className="text-xs text-gray-400">{label}</dt>
    <dd className="text-sm text-gray-800 break-words">{children || <span className="text-gray-400">Not provided</span>}</dd>
  </div>
);

// What the submitter changed from what was read from the link
const changedFields = (opp) => Object.entries(opp.extraction?.fields || {})
  .filter(([name, value]) => {
    const now = name === 'deadline' ? opp.deadline?.slice(0, 10)
      : name === 'skills' ? opp.skills?.join(', ') : opp[name];
    const flat = (v) => String(v || '').replace(/\s*,\s*|\s+/g, ' ').trim();
    return flat(value) !== flat(now);
  });

// What must be filled in before Approve is allowed (the server checks this too)
const REQUIRED = [
  ['organization', 'Company name'], ['sourceUrl', 'Job link'], ['category', 'Category'], ['location', 'Location'],
  ['title', 'Title'], ['description', 'Description'], ['deadline', 'Deadline'],
];
const approvalProblems = (opp) => {
  const problems = REQUIRED.filter(([field]) => !String(opp[field] || '').trim()).map(([, label]) => label);
  if (opp.deadline && new Date(opp.deadline) < new Date()) problems.push('Deadline (already passed)');
  return problems;
};

const LinkValue = ({ url }) => (isLink(url)
  ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline break-all">{url}</a>
  : url || null);

const Details = ({ opp, full }) => (
  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
    <Detail label="Location">{opp.location}</Detail>
    <Detail label="Category">{opp.category}</Detail>
    <Detail label="Work mode">{opp.workMode}</Detail>
    <Detail label="Job type">{opp.jobType}</Detail>
    <Detail label="Experience">{opp.experience}</Detail>
    <Detail label="Salary / stipend">{opp.stipend}</Detail>
    <Detail label="Deadline">{opp.deadline && formatDate(opp.deadline)}</Detail>
    <Detail label="Skills">{opp.skills?.join(', ')}</Detail>
    <Detail label="Eligibility">{opp.eligibility}</Detail>
    <Detail label="Source URL"><LinkValue url={opp.sourceUrl} /></Detail>
    <Detail label="Application URL"><LinkValue url={opp.applyUrl} /></Detail>
    <Detail label="Submitted date">{formatDate(opp.submittedAt || opp.createdAt)}</Detail>
    <Detail label="Submitted by">
      {opp.submittedBy ? `${opp.submittedBy.name} (${opp.submittedBy.email})` : `Not user-submitted (${opp.source})`}
    </Detail>
    <div className="sm:col-span-2">
      <Detail label="Description">
        {opp.description && <span className={full ? 'whitespace-pre-line' : 'line-clamp-3'}>{opp.description.replace(/<[^>]*>/g, ' ')}</span>}
      </Detail>
    </div>
    {full && opp.extraction && (
      <div className="sm:col-span-2">
        <Detail label="Changed by the submitter (value read from the link)">
          {changedFields(opp).length
            ? changedFields(opp).map(([name, value]) => <span key={name} className="block line-clamp-2">{name}: {value}</span>)
            : 'Nothing was changed'}
        </Detail>
      </div>
    )}
    {full && opp.extraction && opp.extraction.linkStatus !== 'ok' && (
      <Detail label="Link when submitted">Could not be read ({opp.extraction.linkStatus})</Detail>
    )}
    {opp.reviewedAt && (
      <Detail label="Last reviewed">{`${opp.reviewedBy?.name || 'Admin'} on ${formatDate(opp.reviewedAt)}`}</Detail>
    )}
    {opp.rejectionReason && <Detail label="Rejection reason">{opp.rejectionReason}</Detail>}
    {opp.duplicateOf && <Detail label="Duplicate of">{`${opp.duplicateOf.title || opp.duplicateOf.sourceUrl} (${opp.duplicateOf.status})`}</Detail>}
    {full && <Detail label="ID">{opp._id}</Detail>}
  </dl>
);

const Admin = () => {
  const { admin, logout } = useAdminAuth();
  const [view, setView] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [result, setResult] = useState({ opportunities: [], totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }
  const [dialog, setDialog] = useState(null);   // { kind, opp }
  const [input, setInput] = useState('');
  const [applications, setApplications] = useState([]);
  const [check, setCheck] = useState(null); // { loading } | { source, apply, duplicates } | { error }
  const latest = useRef(0);

  const load = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const [counts, list] = await Promise.all([
        adminService.stats(),
        ['dashboard', 'accounts'].includes(view) ? null : adminService.list({ view, page, search, category }),
      ]);
      if (id !== latest.current) return;
      setStats(counts);
      if (list) {
        // The last item on a page was just moved away: step back a page
        if (page > 1 && !list.opportunities.length) setPage(page - 1);
        setResult(list);
      }
    } catch (error) {
      if (id === latest.current) setMessage({ type: 'error', text: errorText(error) });
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [view, page, search, category]);

  useEffect(() => { load(); }, [load]);

  const openView = (id) => {
    setView(id); setPage(1); setSearch(''); setSearchText(''); setCategory('');
    setResult({ opportunities: [], totalPages: 1, total: 0 });
    setMessage(null);
  };

  const openDialog = async (kind, opp) => {
    setDialog({ kind, opp });
    setInput(kind === 'duplicate' ? opp.duplicateOf?._id || '' : '');
    setMessage(null);
    setApplications([]);
    setCheck(null);
    if (kind === 'view') {
      try { setApplications(await adminService.applications(opp._id)); } catch { /* details still show */ }
    }
  };

  const verify = async (opp) => {
    setCheck({ loading: true });
    try { setCheck(await adminService.verify(opp._id)); } catch (error) { setCheck({ error: errorText(error) }); }
  };

  const close = useCallback(() => setDialog(null), []);

  // Runs one admin action, reports the outcome and refreshes the counts and list
  const run = async (action, successText) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setDialog(null);
      setMessage({ type: 'success', text: successText });
      await load();
      return true;
    } catch (error) {
      setMessage({ type: 'error', text: errorText(error) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const banner = message && (
    <div role="status" className={`mb-4 rounded-md p-3 flex items-center gap-2 text-sm ${
      message.type === 'error' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
      {message.type === 'error' ? <AlertCircle className="h-5 w-5 flex-shrink-0" /> : <CheckCircle className="h-5 w-5 flex-shrink-0" />}
      {message.text}
    </div>
  );

  const actions = (opp) => {
    const own = opp.submittedBy?.email?.toLowerCase() === admin.email;
    const missing = opp.status !== 'APPROVED' ? approvalProblems(opp) : [];
    const button = 'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium border';
    return (
      <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-gray-100">
        <button className={`${button} border-gray-300 text-gray-700`} onClick={() => openDialog('view', opp)}><Eye className="w-4 h-4" />View details</button>
        <button className={`${button} border-gray-300 text-gray-700`} onClick={() => openDialog('edit', opp)}><Edit className="w-4 h-4" />Edit</button>
        {isLink(opp.sourceUrl) && (
          <a href={opp.sourceUrl} target="_blank" rel="noopener noreferrer" className={`${button} border-gray-300 text-gray-700`}>
            <ExternalLink className="w-4 h-4" />Open job page
          </a>
        )}
        {opp.status !== 'APPROVED' && (
          <button disabled={own || missing.length > 0}
            title={own ? 'Another admin must approve your own submission' : missing.length ? 'Fill in the required details first (Edit)' : undefined}
            className={`${button} border-green-600 bg-green-600 text-white disabled:opacity-40 disabled:cursor-not-allowed`}
            onClick={() => openDialog('approve', opp)}><CheckCircle className="w-4 h-4" />Approve</button>
        )}
        {opp.status !== 'REJECTED' && (
          <button className={`${button} border-red-300 text-red-700`} onClick={() => openDialog('reject', opp)}>
            <XCircle className="w-4 h-4" />{opp.status === 'APPROVED' ? 'Remove from site' : 'Reject'}
          </button>
        )}
        {opp.status !== 'DUPLICATE' && (
          <button className={`${button} border-gray-300 text-gray-700`} onClick={() => openDialog('duplicate', opp)}><Copy className="w-4 h-4" />Mark as duplicate</button>
        )}
        {['manual', 'user'].includes(opp.source) && (
          <button className={`${button} border-red-300 text-red-700`} onClick={() => openDialog('delete', opp)}><Trash2 className="w-4 h-4" />Delete</button>
        )}
        {missing.length > 0 && (
          <p className="w-full text-sm text-amber-700">Required before approval: {missing.join(', ')}. Use Edit to add them.</p>
        )}
      </div>
    );
  };

  const CONFIRM = {
    approve:   { title: 'Approve opportunity', label: 'Approve', style: 'btn-primary', text: 'It will become visible to everyone.',
                 action: (o) => adminService.approve(o._id), done: 'Approved and published.' },
    reject:    { title: 'Reject opportunity', label: 'Reject', style: 'btn-danger', text: 'It will not be shown in the application.',
                 action: (o) => adminService.reject(o._id, input), done: 'Rejected.', field: 'Rejection reason *', required: true },
    duplicate: { title: 'Mark as duplicate', label: 'Mark as duplicate', style: 'btn-primary', text: 'The record is kept but not shown.',
                 action: (o) => adminService.duplicate(o._id, input.trim() || undefined), done: 'Marked as duplicate.', field: 'ID of the original (optional)' },
    delete:    { title: 'Delete opportunity', label: 'Delete', style: 'btn-danger', text: 'This permanently deletes it, with its saves and applications.',
                 action: (o) => adminService.remove(o._id), done: 'Deleted.' },
  };
  const confirm = dialog && CONFIRM[dialog.kind];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <span className="font-bold inline-flex items-center gap-2"><ShieldCheck className="w-5 h-5" />OpportunityHub Admin</span>
          <span className="flex items-center gap-4 text-sm">
            <span className="hidden sm:inline text-gray-300">{admin.name}</span>
            <button onClick={logout} className="inline-flex items-center gap-1 hover:text-gray-300"><LogOut className="w-4 h-4" />Logout</button>
          </span>
        </div>
      </header>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{VIEWS.find((v) => v.id === view)?.name}</h1>
            <p className="mt-1 text-gray-500">Review and manage opportunities.</p>
          </div>
          <button className="btn btn-primary inline-flex items-center gap-2" onClick={() => openDialog('create', null)}>
            <Plus className="w-4 h-4" />Add opportunity
          </button>
        </div>

        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex gap-6 overflow-x-auto">
            {VIEWS.map(({ id, name, icon: Icon, key }) => (
              <button key={id} onClick={() => openView(id)}
                className={`py-3 border-b-2 text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 ${
                  view === id ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                <Icon className="w-4 h-4" />{name}
                {key === 'pending' && stats?.pending > 0 && (
                  <span className="bg-yellow-100 text-yellow-800 text-xs rounded-full px-2">{stats.pending}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {!dialog && banner}

        {view === 'accounts' ? <AdminAccounts /> : view === 'dashboard' ? (
          !stats ? (loading && <LoadingSpinner />) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {CARDS.map(({ id, card, key, color, icon: Icon }) => (
                <button key={key} onClick={() => openView(id)} className="card card-hover text-left flex items-center gap-3">
                  <span className={`p-3 rounded-lg ${color} flex-shrink-0`}><Icon className="h-5 w-5 text-white" /></span>
                  <span>
                    <span className="block text-xs text-gray-500 font-medium">{card}</span>
                    <span className="block text-2xl font-bold text-gray-900">{stats[key]}</span>
                  </span>
                </button>
              ))}
            </div>
          )
        ) : (
          <>
            <form className="flex flex-col sm:flex-row gap-3 mb-4"
              onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchText); }}>
              <input value={searchText} onChange={(e) => setSearchText(e.target.value)} className="input-field sm:flex-1"
                placeholder="Search title, company, location or link" aria-label="Search" />
              <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}
                className="input-field sm:w-48" aria-label="Category">
                <option value="">All categories</option>
                {['Job', 'Internship', 'Event', 'Training', 'Scholarship'].map((c) => <option key={c}>{c}</option>)}
              </select>
              <button type="submit" className="btn btn-secondary inline-flex items-center justify-center gap-2"><Search className="w-4 h-4" />Search</button>
            </form>

            {loading ? <LoadingSpinner /> : result.opportunities.length === 0 ? (
              <div className="card text-center py-12 text-gray-500">Nothing here.</div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-400">{result.total} found</p>
                {result.opportunities.map((opp) => (
                  <article key={opp._id} className="card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900 break-words">{opp.title || 'No title yet'}</h3>
                        <p className="text-sm text-gray-600">{opp.organization || 'No company yet'}</p>
                      </div>
                      <div className="flex gap-2">
                        {opp.deadline && new Date(opp.deadline) < new Date() && (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">Expired</span>
                        )}
                        <StatusBadge status={opp.status} />
                      </div>
                    </div>
                    <Details opp={opp} />
                    {actions(opp)}
                  </article>
                ))}
              </div>
            )}
            {result.totalPages > 1 && (
              <div className="mt-6"><Pagination currentPage={page} totalPages={result.totalPages} onPageChange={setPage} /></div>
            )}
          </>
        )}

        <Modal isOpen={dialog?.kind === 'view'} onClose={close} size="xl" title={dialog?.opp?.title || 'Opportunity'}>
          {dialog?.kind === 'view' && (
            <>
              <p className="text-sm text-gray-600 flex items-center gap-2">{dialog.opp.organization}<StatusBadge status={dialog.opp.status} /></p>
              <Details opp={dialog.opp} full />
              <button type="button" className="btn btn-secondary mt-4" disabled={check?.loading} onClick={() => verify(dialog.opp)}>
                {check?.loading ? 'Checking...' : 'Check links and duplicates'}
              </button>
              {check && !check.loading && (
                <div role="status" className="mt-2 text-sm text-gray-700 space-y-1">
                  {check.error && <p className="text-red-700">{check.error}</p>}
                  {[['Source link', check.source], ['Application link', check.apply]].map(([label, r]) => r && (
                    <p key={label} className={r.status === 'ok' ? 'text-green-700' : 'text-red-700'}>{label}: {r.message}</p>
                  ))}
                  {check.duplicates?.map((m) => (
                    <p key={m._id} className="text-amber-700">
                      Possible duplicate ({m.sameLink ? 'same link' : 'same title and company'}): {m.title || 'untitled'}, {m.status}, ID {m._id}
                    </p>
                  ))}
                  {check.duplicates?.length === 0 && <p>No duplicates found.</p>}
                </div>
              )}
              <h4 className="mt-5 mb-2 text-sm font-semibold text-gray-900">Applications ({applications.length})</h4>
              {applications.map((a) => (
                <p key={a._id} className="text-sm text-gray-600">{a.user?.name} · {a.user?.email} · {formatDate(a.createdAt)}</p>
              ))}
            </>
          )}
        </Modal>

        <Modal isOpen={dialog?.kind === 'edit' || dialog?.kind === 'create'} onClose={close} size="xl"
          title={dialog?.kind === 'create' ? 'Add opportunity' : 'Edit details'}>
          {(dialog?.kind === 'edit' || dialog?.kind === 'create') && (
            <>
              {banner}
              {dialog.kind === 'create' && <p className="text-sm text-gray-500 mb-3">Published immediately. Fill in title, company, location, category, deadline and description.</p>}
              <OpportunityForm
                initial={dialog.opp || undefined}
                busy={busy}
                onCancel={close}
                submitLabel={dialog.kind === 'create' ? 'Publish' : 'Save changes'}
                onSubmit={(body) => run(
                  () => (dialog.kind === 'create' ? adminService.create(body) : adminService.update(dialog.opp._id, body)),
                  dialog.kind === 'create' ? 'Opportunity published.' : 'Details saved.'
                )}
              />
            </>
          )}
        </Modal>

        <Modal isOpen={!!confirm} onClose={close} title={confirm?.title}>
          {confirm && (
            <form onSubmit={(e) => { e.preventDefault(); run(() => confirm.action(dialog.opp), confirm.done); }}>
              {banner}
              <p className="text-sm font-medium text-gray-900 break-words">{dialog.opp.title || dialog.opp.sourceUrl}</p>
              <p className="text-sm text-gray-500 mt-1">{confirm.text}</p>
              {dialog.kind === 'approve' && (
                <ul className="mt-3 list-disc list-inside text-sm text-gray-600">
                  <li>I opened the job page, or verified the job another way.</li>
                  <li>The details match the source.</li>
                  <li>The application link works and is for this job.</li>
                  <li>It does not look fake, misleading or expired.</li>
                </ul>
              )}
              {confirm.field && (
                <label className="block mt-4 text-sm font-medium text-gray-700">
                  {confirm.field}
                  <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} required={confirm.required}
                    maxLength={500} className="mt-1 input-field" />
                </label>
              )}
              <div className="flex justify-end gap-3 mt-5">
                <button type="button" onClick={close} className="btn btn-secondary">Cancel</button>
                <button type="submit" disabled={busy} className={`btn ${confirm.style} disabled:opacity-50`}>
                  {busy ? 'Please wait...' : confirm.label}
                </button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </div>
  );
};

export default Admin;
