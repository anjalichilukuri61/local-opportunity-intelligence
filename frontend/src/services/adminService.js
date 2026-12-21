import adminApi from '../utils/adminApi';
import { invalidate } from '../utils/queryCache';

const data = (promise) => promise.then((res) => res.data);
// After an admin changes an opportunity, the lists everyone sees must load again
const changed = (promise) => data(promise).then((result) => { invalidate('/opportunities'); return result; });

const adminService = {
  stats:        ()           => data(adminApi.get('/admin/stats')),
  list:         (params)     => data(adminApi.get('/admin/opportunities', { params })),
  applications: (id)         => data(adminApi.get(`/admin/opportunities/${id}/applications`)),
  verify:       (id)         => data(adminApi.get(`/admin/opportunities/${id}/verify`)),
  create:       (body)       => changed(adminApi.post('/opportunities', body)),
  update:       (id, body)   => changed(adminApi.put(`/admin/opportunities/${id}`, body)),
  approve:      (id)         => changed(adminApi.patch(`/admin/opportunities/${id}/approve`)),
  reject:       (id, reason) => changed(adminApi.patch(`/admin/opportunities/${id}/reject`, { reason })),
  duplicate:    (id, duplicateOf) => changed(adminApi.patch(`/admin/opportunities/${id}/duplicate`, { duplicateOf })),
  remove:       (id)         => changed(adminApi.delete(`/admin/opportunities/${id}`)),
  admins:         ()           => data(adminApi.get('/admin/admins')),
  createAdmin:    (body)       => data(adminApi.post('/admin/admins', body)),
  setActive:      (id, active) => data(adminApi.patch(`/admin/admins/${id}`, { active })),
  changePassword: (body)       => data(adminApi.put('/admin/password', body)),
};

export default adminService;
