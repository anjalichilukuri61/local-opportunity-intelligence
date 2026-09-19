import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { useMutation } from '../hooks/useApi';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import Pagination from '../components/Pagination';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  Search, 
  Filter,
  X,
  Calendar,
  MapPin,
  Briefcase,
  Building,
  Users,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';
import opportunityService from '../services/opportunityService';
import applicationService from '../services/applicationService';
import { formatDate } from '../utils/helpers';

const Admin = () => {
  const [activeTab, setActiveTab] = useState('opportunities');
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selectedOpportunity, setSelectedOpportunity] = useState(null);
  const [selectedApplications, setSelectedApplications] = useState([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isApplicationsModalOpen, setIsApplicationsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0 });

  // Form data
  const [formData, setFormData] = useState({
    title: '',
    company: '',
    location: '',
    type: '',
    category: '',
    description: '',
    requirements: '',
    deadline: '',
    url: '',
  });

  // API hooks
  const { data: opportunitiesData, loading: loadingOpportunities, refetch: refetchOpportunities } = useApi('/opportunities');
  const { mutate: createOpportunity, loading: creating } = useMutation('/opportunities', 'POST');
  const { mutate: updateOpportunity, loading: updating } = useMutation('', 'PUT');
  const { mutate: deleteOpportunity, loading: deleting } = useMutation('', 'DELETE');

  useEffect(() => {
    if (opportunitiesData) {
      setOpportunities(opportunitiesData.opportunities || opportunitiesData.data || []);
      setPagination({
        totalPages: opportunitiesData.totalPages || 1,
        total: opportunitiesData.total || 0,
      });
    }
  }, [opportunitiesData]);

  const resetForm = () => {
    setFormData({
      title: '',
      company: '',
      location: '',
      type: '',
      category: '',
      description: '',
      requirements: '',
      deadline: '',
      url: '',
    });
  };

  const handleCreateOpportunity = async (e) => {
    e.preventDefault();
    const result = await createOpportunity(formData);
    if (result.success) {
      setIsCreateModalOpen(false);
      resetForm();
      refetchOpportunities();
    }
  };

  const handleEditOpportunity = async (e) => {
    e.preventDefault();
    const result = await updateOpportunity(`/opportunities/${selectedOpportunity._id}`, formData);
    if (result.success) {
      setIsEditModalOpen(false);
      resetForm();
      setSelectedOpportunity(null);
      refetchOpportunities();
    }
  };

  const handleDeleteOpportunity = async (id) => {
    if (window.confirm('Are you sure you want to delete this opportunity?')) {
      const result = await deleteOpportunity(`/opportunities/${id}`);
      if (result.success) {
        refetchOpportunities();
      }
    }
  };

  const openEditModal = (opportunity) => {
    setSelectedOpportunity(opportunity);
    setFormData({
      title: opportunity.title,
      company: opportunity.company,
      location: opportunity.location,
      type: opportunity.type,
      category: opportunity.category || '',
      description: opportunity.description || '',
      requirements: opportunity.requirements || '',
      deadline: opportunity.deadline ? new Date(opportunity.deadline).toISOString().split('T')[0] : '',
      url: opportunity.url || '',
    });
    setIsEditModalOpen(true);
  };

  const viewApplications = async (opportunityId) => {
    try {
      const response = await applicationService.getByOpportunity(opportunityId);
      setSelectedApplications(response.applications || response.data || []);
      setIsApplicationsModalOpen(true);
    } catch (error) {
      console.error('Failed to fetch applications:', error);
    }
  };

  const filteredOpportunities = opportunities.filter(opp =>
    opp.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    opp.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
    opp.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const OpportunityForm = ({ isEdit = false }) => (
    <form onSubmit={isEdit ? handleEditOpportunity : handleCreateOpportunity} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Title *</label>
          <input
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className="mt-1 input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Company *</label>
          <input
            type="text"
            required
            value={formData.company}
            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
            className="mt-1 input-field"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Location *</label>
          <input
            type="text"
            required
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            className="mt-1 input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Type *</label>
          <select
            required
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            className="mt-1 input-field"
          >
            <option value="">Select type</option>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="Contract">Contract</option>
            <option value="Internship">Internship</option>
            <option value="Remote">Remote</option>
            <option value="Freelance">Freelance</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Category</label>
          <input
            type="text"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            className="mt-1 input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Deadline *</label>
          <input
            type="date"
            required
            value={formData.deadline}
            onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
            className="mt-1 input-field"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">URL</label>
        <input
          type="url"
          value={formData.url}
          onChange={(e) => setFormData({ ...formData, url: e.target.value })}
          className="mt-1 input-field"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">Description</label>
        <textarea
          rows={4}
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          className="mt-1 input-field"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700">Requirements</label>
        <textarea
          rows={4}
          value={formData.requirements}
          onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
          className="mt-1 input-field"
        />
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Admin Panel</h1>
            <p className="mt-2 text-gray-600">
              Manage opportunities and view applications.
            </p>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => setActiveTab('opportunities')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'opportunities'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Briefcase className="w-4 h-4 inline mr-2" />
                Opportunities
              </button>
              <button
                onClick={() => setActiveTab('applications')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'applications'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Users className="w-4 h-4 inline mr-2" />
                Applications
              </button>
            </nav>
          </div>

          {/* Opportunities Tab */}
          {activeTab === 'opportunities' && (
            <div>
              {/* Actions Bar */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 space-y-3 sm:space-y-0">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => {
                      resetForm();
                      setIsCreateModalOpen(true);
                    }}
                    className="btn btn-primary"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Opportunity
                  </button>
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search opportunities..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input-field pl-10"
                  />
                </div>
              </div>

              {/* Opportunities Table */}
              {loadingOpportunities ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner size="lg" />
                </div>
              ) : (
                <div className="card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Title
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Company
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Location
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Type
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Deadline
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {filteredOpportunities.map((opportunity) => (
                          <tr key={opportunity._id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">
                                {opportunity.title}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900">
                                {opportunity.company}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900">
                                {opportunity.location}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                {opportunity.type}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {formatDate(opportunity.deadline)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => viewApplications(opportunity._id)}
                                  className="text-primary-600 hover:text-primary-900"
                                  title="View Applications"
                                >
                                  <Users className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => openEditModal(opportunity)}
                                  className="text-indigo-600 hover:text-indigo-900"
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteOpportunity(opportunity._id)}
                                  className="text-red-600 hover:text-red-900"
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Applications Modal */}
          <Modal
            isOpen={isApplicationsModalOpen}
            onClose={() => setIsApplicationsModalOpen(false)}
            size="lg"
            title="Applications"
          >
            <div className="space-y-4">
              {selectedApplications.length > 0 ? (
                selectedApplications.map((application) => (
                  <div key={application._id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium text-gray-900">{application.user?.name}</h4>
                        <p className="text-sm text-gray-600">{application.user?.email}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          Applied: {formatDate(application.createdAt)}
                        </p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        application.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        application.status === 'accepted' ? 'bg-green-100 text-green-800' :
                        application.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {application.status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-gray-500 py-8">No applications yet</p>
              )}
            </div>
          </Modal>

          {/* Create Modal */}
          <Modal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            size="xl"
            title="Create New Opportunity"
          >
            <OpportunityForm />
            <ModalFooter>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateOpportunity}
                disabled={creating}
                className="btn btn-primary disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Opportunity'}
              </button>
            </ModalFooter>
          </Modal>

          {/* Edit Modal */}
          <Modal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            size="xl"
            title="Edit Opportunity"
          >
            <OpportunityForm isEdit />
            <ModalFooter>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleEditOpportunity}
                disabled={updating}
                className="btn btn-primary disabled:opacity-50"
              >
                {updating ? 'Updating...' : 'Update Opportunity'}
              </button>
            </ModalFooter>
          </Modal>
        </div>
      </div>
    </div>
  );
};

export default Admin;
