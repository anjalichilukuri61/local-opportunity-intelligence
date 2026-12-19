import React from 'react';

const STYLES = {
  PENDING:   'bg-yellow-100 text-yellow-800',
  APPROVED:  'bg-green-100 text-green-800',
  REJECTED:  'bg-red-100 text-red-800',
  DUPLICATE: 'bg-gray-200 text-gray-700',
};

const StatusBadge = ({ status = 'APPROVED' }) => (
  <span className={`px-2 py-0.5 text-xs font-semibold rounded-full whitespace-nowrap ${STYLES[status] || STYLES.DUPLICATE}`}>
    {status.charAt(0) + status.slice(1).toLowerCase()}
  </span>
);

export default StatusBadge;
