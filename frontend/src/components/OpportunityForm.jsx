import React, { useState } from 'react';

const CATEGORIES = ['Job', 'Internship', 'Event', 'Training', 'Scholarship'];

const WORK_MODES = ['Remote', 'Hybrid', 'On-site'];
const JOB_TYPES = ['Full-time', 'Internship', 'Part-time', 'Contract'];

const toForm = (opp = {}) => ({
  sourceUrl:    opp.sourceUrl || '',
  title:        opp.title || '',
  organization: opp.organization || '',
  location:     opp.location || '',
  category:     opp.category || '',
  deadline:     opp.deadline ? new Date(opp.deadline).toISOString().slice(0, 10) : '',
  workMode:     opp.workMode || '',
  jobType:      opp.jobType || '',
  stipend:      opp.stipend || '',
  experience:   opp.experience || '',
  applyUrl:     opp.applyUrl || '',
  skills:       Array.isArray(opp.skills) ? opp.skills.join(', ') : opp.skills || '',
  eligibility:  opp.eligibility || '',
  description:  opp.description || '',
});

const FIELDS = [
  ['sourceUrl',    'Job link (source)', { type: 'url', wide: true }],
  ['applyUrl',     'Official application link', { type: 'url', wide: true }],
  ['title',        'Job / internship title', {}],
  ['organization', 'Company name',      {}],
  ['location',     'Location',          {}],
  ['category',     'Category',          { options: CATEGORIES }],
  ['workMode',     'Work mode',         { options: WORK_MODES, empty: 'Select work mode' }],
  ['jobType',      'Job type',          { options: JOB_TYPES, empty: 'Select job type' }],
  ['deadline',     'Deadline',          { type: 'date' }],
  ['stipend',      'Salary / stipend',  {}],
  ['skills',       'Skills (comma separated)', { wide: true }],
  ['experience',   'Experience required', { wide: true }],
  ['eligibility',  'Qualification / eligibility', { wide: true }],
  ['description',  'Description',       { rows: 4, wide: true }],
];

// Used to add, edit and submit. When editing, only the changed fields are sent.
// prefill: values read from a link, shown for review and sent like typed ones.
// missing: names of fields to mark as not found.
const OpportunityForm = ({ initial, prefill, missing = [], onSubmit, onCancel, busy, submitLabel, linkRequired }) => {
  const [start] = useState(() => toForm(initial));
  const [form, setForm] = useState(() => (prefill ? toForm(prefill) : start));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(
      Object.entries(form).filter(([key, value]) => (initial ? value !== start[key] : value !== ''))
    );
    if (await onSubmit(body)) setForm(start);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {FIELDS.map(([name, label, { type = 'text', options, empty = 'Select category', rows, wide }]) => {
          const props = {
            id: `opp-${name}`,
            value: form[name],
            onChange: (e) => setForm({ ...form, [name]: e.target.value }),
            className: `mt-1 input-field ${missing.includes(name) && !form[name] ? '!border-amber-400 bg-amber-50' : ''}`,
            required: linkRequired && name === 'sourceUrl',
          };
          return (
            <div key={name} className={wide ? 'sm:col-span-2' : ''}>
              <label htmlFor={props.id} className="block text-sm font-medium text-gray-700">
                {label}{props.required ? ' *' : ''}
                {missing.includes(name) && !form[name] && <span className="ml-2 text-xs font-normal text-amber-700">Not found</span>}
              </label>
              {options ? (
                <select {...props}>
                  <option value="">{empty}</option>
                  {options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : rows ? (
                <textarea {...props} rows={rows} />
              ) : (
                <input {...props} type={type} />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex justify-end gap-3">
        {onCancel && <button type="button" onClick={onCancel} className="btn btn-secondary">Cancel</button>}
        <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">
          {busy ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
};

export default OpportunityForm;
