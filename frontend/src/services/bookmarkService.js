import api from '../utils/axios';

const bookmarkService = {
  getBookmarks: async () => {
    const response = await api.get('/bookmarks');
    return response.data;
  },

  // Route is POST /bookmarks/:id
  addBookmark: async (opportunityId) => {
    const response = await api.post(`/bookmarks/${opportunityId}`);
    return response.data;
  },

  // Route is DELETE /bookmarks/:id
  removeBookmark: async (opportunityId) => {
    const response = await api.delete(`/bookmarks/${opportunityId}`);
    return response.data;
  },
};

export default bookmarkService;