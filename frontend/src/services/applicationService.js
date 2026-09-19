import api from '../utils/axios';

export const applicationService = {
  apply: async (opportunityId, applicationData = {}) => {
    const response = await api.post(`/applications/apply/${opportunityId}`, applicationData);
    return response.data;
  },

  getMyApplications: async (params = {}) => {
    const response = await api.get('/applications/my-applications', { params });
    return response.data;
  },

  getByOpportunity: async (opportunityId, params = {}) => {
    const response = await api.get('/applications', {
      params: { opportunityId, ...params }
    });
    return response.data;
  },

  updateStatus: async (applicationId, status) => {
    const response = await api.put(`/applications/${applicationId}/status`, { status });
    return response.data;
  },

  delete: async (applicationId) => {
    const response = await api.delete(`/applications/${applicationId}`);
    return response.data;
  },
};
export default applicationService;