import api from '../utils/axios';

const opportunityService = {

  // Get all opportunities (paginated)
  getAll: async (params = {}) => {
    const response = await api.get('/opportunities', { params });
    return response.data;
  },

  // Search by keyword
  search: async (keyword, params = {}) => {
    const response = await api.get('/opportunities/search', {
      params: { keyword, ...params },
    });
    return response.data;
  },

  // Filter by location (text match)
  getByLocation: async (location, params = {}) => {
    const response = await api.get(`/opportunities/location/${encodeURIComponent(location)}`, {
      params,
    });
    return response.data;
  },

  // Filter by type/category
  getByType: async (type, params = {}) => {
    const response = await api.get(`/opportunities/type/${encodeURIComponent(type)}`, {
      params,
    });
    return response.data;
  },

  // Get nearby by GPS coords
  getNearby: async (lat, lng, radius = 1000, params = {}) => {
    const response = await api.get('/opportunities/nearby', {
      params: { lat, lng, radius, ...params },
    });
    return response.data;
  },

  // Get single opportunity
  getById: async (id) => {
    const response = await api.get(`/opportunities/${id}`);
    return response.data;
  },

  // Get trending
  getTrending: async (limit = 5) => {
    const response = await api.get('/opportunities/trending', { params: { limit } });
    return response.data;
  },

  // Get recommended
  getRecommended: async (params = {}) => {
    const response = await api.get('/opportunities/recommended', { params });
    return response.data;
  },
};

export default opportunityService;