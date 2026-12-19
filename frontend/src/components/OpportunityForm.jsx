import React, { useState } from 'react';

const CATEGORIES = ['Job', 'Internship', 'Event', 'Training', 'Scholarship'];

const toForm = (opp = {}) => ({
  sourceUrl:    opp.sourceUrl || '',
  title:        opp.title || '',
  organization: opp.organization || '',
  location:     opp.location || '',
  category:     opp.category || '',
  deadline:     opp.deadline ? new Date(opp.deadline).toISOString().slice(0, 10) : '',
  stipend:      opp.stipend || '',
  skills:       (opp.skills || []).join(', '),
  eligibility:  opp.eligibility || '',
  description:  opp.description || '',
});

const FIELDS = [
  ['sourceUrl',    'Job link',          { type: 'url', wide: true }],
  ['title',        'Job / internship title', {}],
  ['organization', 'Company name',      {}],
  ['location',     'Location',          {}],
  ['category',     'Category',          { options: CATEGORIES }],
  ['deadline',     'Deadline',          { type: 'date' }],
  ['stipend',      'Salary / stipend',  {}],
  ['skills',       'Skills (comma separated)', { wide: true }],
  ['eligibility',  'Eligibility',       { wide: true }],
  ['description',  'Description',       { rows: 4, wide: true }],
];

// Used to add, edit and submit. When editing, only the changed fields are sent.
const OpportunityForm = ({ initial, onSubmit, onCancel, busy, submitLabel, linkRequired }) => {
  const [start] = useState(() => toForm(initial));
  const [form, setForm] = useState(start);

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
        {FIELDS.map(([name, label, { type = 'text', options, rows, wide }]) => {
          const props = {
            id: `opp-${name}`,
            value: form[name],
            onChange: (e) => setForm({ ...form, [name]: e.target.value }),
            className: 'mt-1 input-field',
            required: linkRequired && name === 'sourceUrl',
          };
          return (
            <div key={name} className={wide ? 'sm:col-span-2' : ''}>
              <label htmlFor={props.id} className="block text-sm font-medium text-gray-700">
                {label}{props.required ? ' *' : ''}
              </label>
              {options ? (
                <select {...props}>
                  <option value="">Select category</option>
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
