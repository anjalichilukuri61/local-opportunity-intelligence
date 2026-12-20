import adminApi from '../utils/adminApi';

const data = (promise) => promise.then((res) => res.data);

const adminService = {
  stats:        ()           => data(adminApi.get('/admin/stats')),
  list:         (params)     => data(adminApi.get('/admin/opportunities', { params })),
  applications: (id)         => data(adminApi.get(`/admin/opportunities/${id}/applications`)),
  verify:       (id)         => data(adminApi.get(`/admin/opportunities/${id}/verify`)),
  create:       (body)       => data(adminApi.post('/opportunities', body)),
  update:       (id, body)   => data(adminApi.put(`/admin/opportunities/${id}`, body)),
  approve:      (id)         => data(adminApi.patch(`/admin/opportunities/${id}/approve`)),
  reject:       (id, reason) => data(adminApi.patch(`/admin/opportunities/${id}/reject`, { reason })),
  duplicate:    (id, duplicateOf) => data(adminApi.patch(`/admin/opportunities/${id}/duplicate`, { duplicateOf })),
  remove:       (id)         => data(adminApi.delete(`/admin/opportunities/${id}`)),
  admins:         ()           => data(adminApi.get('/admin/admins')),
  createAdmin:    (body)       => data(adminApi.post('/admin/admins', body)),
  setActive:      (id, active) => data(adminApi.patch(`/admin/admins/${id}`, { active })),
  changePassword: (body)       => data(adminApi.put('/admin/password', body)),
};

export default adminService;
