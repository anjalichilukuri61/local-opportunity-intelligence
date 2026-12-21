import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApi, useMutation } from '../hooks/useApi';
import { invalidate } from '../utils/queryCache';
import {
  Eye, EyeOff, User, Mail, Lock, AlertCircle,
  CheckCircle, MapPin, Star, Briefcase, Tag, X, Plus
} from 'lucide-react';
import LocationSelector from '../components/LocationSelector';

const INTEREST_OPTIONS = [
  { value: 'job',        label: '💼 Jobs' },
  { value: 'hackathon',  label: '💻 Hackathons' },
  { value: 'workshop',   label: '🛠 Workshops' },
  { value: 'event',      label: '🎉 Events' },
  { value: 'internship', label: '🎓 Internships' },
];

const EXPERIENCE_OPTIONS = [
  { value: 'student',  label: 'Student' },
  { value: 'fresher',  label: 'Fresher (0-1 yr)' },
  { value: 'junior',   label: 'Junior (1-3 yrs)' },
  { value: 'mid',      label: 'Mid-level (3-5 yrs)' },
  { value: 'senior',   label: 'Senior (5+ yrs)' },
];

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab]   = useState('profile');
  const [success, setSuccess]       = useState('');
  const [errors, setErrors]         = useState({});
  const [skillInput, setSkillInput] = useState('');

  const [profileData, setProfileData] = useState({
    name:              '',
    email:             '',
    bio:               '',
    phone:             '',
    preferredLocation: '',
    experienceLevel:   '',
    interests:         [],
    skills:            [],
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword:     '',
    confirmPassword: '',
  });

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword,     setShowNewPassword]     = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { data: profile, loading, refetch } = useApi('/auth/profile');
  const { mutate: updateProfile,  loading: updatingProfile  } = useMutation('/auth/profile',         'PUT');
  const { mutate: changePassword, loading: changingPassword } = useMutation('/auth/change-password', 'PUT');

  useEffect(() => {
    if (profile) {
      setProfileData({
        name:              profile.name              || '',
        email:             profile.email             || '',
        bio:               profile.bio               || '',
        phone:             profile.phone             || '',
        preferredLocation: profile.preferredLocation || '',
        experienceLevel:   profile.experienceLevel   || '',
        interests:         profile.interests         || [],
        skills:            profile.skills            || [],
      });
    }
  }, [profile]);

  const toggleInterest = (value) => {
    setProfileData((prev) => ({
      ...prev,
      interests: prev.interests.includes(value)
        ? prev.interests.filter((i) => i !== value)
        : [...prev.interests, value],
    }));
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !profileData.skills.includes(trimmed)) {
      setProfileData((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    }
    setSkillInput('');
  };

  const removeSkill = (skill) => {
    setProfileData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  };

  const handleProfileSubmit = async (e) => {
    e?.preventDefault();
    setErrors({});
    setSuccess('');

    const validationErrors = {};
    if (!profileData.name)  validationErrors.name  = 'Name is required';
    if (!profileData.email) validationErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(profileData.email))
      validationErrors.email = 'Email is invalid';

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const result = await updateProfile(profileData);
    if (result.success) {
      setSuccess('Profile updated successfully!');
      invalidate('/opportunities/recommended', '/auth/profile'); // recommendations depend on the profile
      updateUser(result.data);
      refetch();
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setErrors({ general: result.error });
    }
  };

  // Save only the detected city, so recommendations use it right away
  const handleGPSDetect = async (city) => {
    setErrors({});
    setSuccess('');
    const result = await updateProfile({ preferredLocation: city });
    if (result.success) {
      invalidate('/opportunities/recommended', '/auth/profile');
      updateUser(result.data);
      setSuccess(`Location saved: ${city}. Your recommendations are updated.`);
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setErrors({ general: result.error });
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setSuccess('');

    const validationErrors = {};
    if (!passwordData.currentPassword) validationErrors.currentPassword = 'Current password is required';
    if (!passwordData.newPassword)     validationErrors.newPassword     = 'New password is required';
    else if (passwordData.newPassword.length < 6)
      validationErrors.newPassword = 'Password must be at least 6 characters';
    if (!passwordData.confirmPassword) validationErrors.confirmPassword = 'Please confirm your password';
    else if (passwordData.newPassword !== passwordData.confirmPassword)
      validationErrors.confirmPassword = 'Passwords do not match';

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const result = await changePassword({
      currentPassword: passwordData.currentPassword,
      newPassword:     passwordData.newPassword,
    });

    if (result.success) {
      setSuccess('Password changed successfully!');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } else {
      setErrors({ password: result.error });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const tabs = [
    { id: 'profile',   name: 'Profile Info', icon: User     },
    { id: 'interests', name: 'Interests',    icon: Star     },
    { id: 'skills',    name: 'Skills',       icon: Tag      },
    { id: 'security',  name: 'Security',     icon: Lock     },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
            <p className="mt-2 text-gray-600">
              Set your interests and location to get personalized opportunity recommendations.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* ── Sidebar ─────────────────────────────── */}
            <div className="lg:col-span-1">
              <div className="card">
                <div className="text-center">
                  <div className="mx-auto h-24 w-24 bg-primary-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-3xl font-bold">
                      {user?.name?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  </div>
                  <h2 className="mt-4 text-xl font-semibold text-gray-900">{user?.name || 'User'}</h2>
                  <p className="text-sm text-gray-500">{user?.email}</p>
                  <p className="mt-1 text-xs text-gray-400">Role: {user?.role || 'user'}</p>
                  {profileData.preferredLocation && (
                    <p className="mt-1 text-xs text-gray-500 flex items-center justify-center gap-1">
                      <MapPin className="h-3 w-3" />{profileData.preferredLocation}
                    </p>
                  )}
                  {profileData.experienceLevel && (
                    <p className="mt-1 text-xs text-indigo-600 font-medium capitalize">
                      {profileData.experienceLevel}
                    </p>
                  )}
                </div>

                {profileData.interests.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs text-gray-400 mb-2">Interested in:</p>
                    <div className="flex flex-wrap gap-1">
                      {profileData.interests.map((i) => (
                        <span key={i} className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full capitalize">
                          {i}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {profileData.skills.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs text-gray-400 mb-2">Skills:</p>
                    <div className="flex flex-wrap gap-1">
                      {profileData.skills.slice(0, 6).map((s) => (
                        <span key={s} className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                <nav className="mt-8">
                  <div className="space-y-1">
                    {tabs.map((tab) => {
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id)}
                          className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                            activeTab === tab.id
                              ? 'bg-primary-100 text-primary-900'
                              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                          }`}
                        >
                          <Icon className="mr-3 h-5 w-5" />{tab.name}
                        </button>
                      );
                    })}
                  </div>
                </nav>
              </div>
            </div>

            {/* ── Main Content ─────────────────────────── */}
            <div className="lg:col-span-2">

              {success && (
                <div className="mb-4 rounded-md bg-green-50 p-4 flex items-center gap-3">
                  <CheckCircle className="h-5 w-5 text-green-400" />
                  <span className="text-sm font-medium text-green-800">{success}</span>
                </div>
              )}
              {errors.general && (
                <div className="mb-4 rounded-md bg-red-50 p-4 flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-red-400" />
                  <span className="text-sm font-medium text-red-800">{errors.general}</span>
                </div>
              )}

              {/* ── PROFILE INFO TAB ─────────────────── */}
              {activeTab === 'profile' && (
                <div className="card">
                  <h3 className="text-lg font-medium text-gray-900 mb-6">Profile Information</h3>
                  <form onSubmit={handleProfileSubmit} className="space-y-5">

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Full Name</label>
                        <input
                          type="text"
                          value={profileData.name}
                          onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                          className={`mt-1 input-field ${errors.name ? 'border-red-500' : ''}`}
                        />
                        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Email Address</label>
                        <input
                          type="email"
                          value={profileData.email}
                          onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                          className={`mt-1 input-field ${errors.email ? 'border-red-500' : ''}`}
                        />
                        {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700">Phone Number</label>
                      <input
                        type="tel"
                        value={profileData.phone}
                        onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="mt-1 input-field"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700">Bio</label>
                      <textarea
                        value={profileData.bio}
                        onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                        placeholder="Tell us a little about yourself..."
                        rows={3}
                        className="mt-1 input-field resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                      {/* ── LocationSelector replaces the old dropdown ── */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          <MapPin className="inline h-4 w-4 mr-1" />
                          Preferred Location
                        </label>
                        <LocationSelector
                          value={profileData.preferredLocation}
                          onChange={(val) => setProfileData((prev) => ({ ...prev, preferredLocation: val }))}
                          onDetect={handleGPSDetect}
                          gpsLabel="Get GPS"
                          placeholder="Type city or use GPS..."
                        />
                        <p className="mt-1 text-xs text-gray-400">
                          Type any city name, pick from list, or click Get GPS to auto-detect
                        </p>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          <Briefcase className="inline h-4 w-4 mr-1" />
                          Experience Level
                        </label>
                        <select
                          value={profileData.experienceLevel}
                          onChange={(e) => setProfileData({ ...profileData, experienceLevel: e.target.value })}
                          className="mt-1 input-field"
                        >
                          <option value="">Select level</option>
                          {EXPERIENCE_OPTIONS.map((exp) => (
                            <option key={exp.value} value={exp.value}>{exp.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button type="submit" disabled={updatingProfile} className="btn btn-primary disabled:opacity-50">
                        {updatingProfile ? 'Saving...' : 'Save Profile'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ── INTERESTS TAB ────────────────────── */}
              {activeTab === 'interests' && (
                <div className="card">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Your Interests</h3>
                  <p className="text-sm text-gray-500 mb-6">
                    Select what types of opportunities you want. We'll recommend based on these.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">
                    {INTEREST_OPTIONS.map((opt) => {
                      const selected = profileData.interests.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleInterest(opt.value)}
                          style={{
                            padding: "16px", borderRadius: "12px",
                            border: selected ? "2px solid #6366f1" : "2px solid #e5e7eb",
                            background: selected ? "#eef2ff" : "white",
                            cursor: "pointer", textAlign: "center",
                            fontWeight: selected ? "600" : "400",
                            color: selected ? "#4338ca" : "#374151",
                            transition: "all 0.2s ease", fontSize: "14px",
                          }}
                        >
                          <div style={{ fontSize: "28px", marginBottom: "6px" }}>
                            {opt.label.split(' ')[0]}
                          </div>
                          <div>{opt.label.split(' ').slice(1).join(' ')}</div>
                          {selected && (
                            <div style={{ color: "#6366f1", fontSize: "12px", marginTop: "4px" }}>✓ Selected</div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex justify-end">
                    <button onClick={handleProfileSubmit} disabled={updatingProfile} className="btn btn-primary disabled:opacity-50">
                      {updatingProfile ? 'Saving...' : 'Save Interests'}
                    </button>
                  </div>
                </div>
              )}

              {/* ── SKILLS TAB ───────────────────────── */}
              {activeTab === 'skills' && (
                <div className="card">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Your Skills</h3>
                  <p className="text-sm text-gray-500 mb-6">
                    Add skills so we can match you with relevant opportunities.
                  </p>

                  <div className="flex gap-2 mb-4">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                      placeholder="e.g. React, Python, Machine Learning..."
                      className="input-field flex-1"
                    />
                    <button
                      type="button"
                      onClick={addSkill}
                      style={{
                        padding: "10px 16px", background: "#6366f1", color: "white",
                        border: "none", borderRadius: "8px", cursor: "pointer",
                        fontWeight: "600", display: "flex", alignItems: "center", gap: "4px",
                      }}
                    >
                      <Plus className="h-4 w-4" /> Add
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6 min-h-[60px] p-3 border border-gray-200 rounded-lg bg-gray-50">
                    {profileData.skills.length === 0 ? (
                      <p className="text-sm text-gray-400">No skills added yet.</p>
                    ) : (
                      profileData.skills.map((skill) => (
                        <span key={skill} style={{
                          display: "flex", alignItems: "center", gap: "6px",
                          background: "#d1fae5", color: "#065f46",
                          padding: "4px 10px", borderRadius: "999px", fontSize: "13px",
                        }}>
                          {skill}
                          <button type="button" onClick={() => removeSkill(skill)}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "#065f46", padding: 0 }}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  <div>
                    <p className="text-sm text-gray-500 mb-2">Quick add popular skills:</p>
                    <div className="flex flex-wrap gap-2">
                      {['React', 'Python', 'Node.js', 'JavaScript', 'Machine Learning',
                        'Data Science', 'Java', 'UI/UX', 'Flutter', 'AWS', 'SQL', 'Git']
                        .filter((s) => !profileData.skills.includes(s))
                        .map((s) => (
                          <button key={s} type="button"
                            onClick={() => setProfileData((prev) => ({ ...prev, skills: [...prev.skills, s] }))}
                            style={{
                              padding: "4px 10px", fontSize: "12px",
                              border: "1px solid #d1d5db", borderRadius: "999px",
                              background: "white", cursor: "pointer", color: "#374151",
                            }}
                          >+ {s}</button>
                        ))}
                    </div>
                  </div>

                  <div className="flex justify-end mt-6">
                    <button onClick={handleProfileSubmit} disabled={updatingProfile} className="btn btn-primary disabled:opacity-50">
                      {updatingProfile ? 'Saving...' : 'Save Skills'}
                    </button>
                  </div>
                </div>
              )}

              {/* ── SECURITY TAB ─────────────────────── */}
              {activeTab === 'security' && (
                <div className="card">
                  <h3 className="text-lg font-medium text-gray-900 mb-6">Change Password</h3>

                  {errors.password && (
                    <div className="mb-4 rounded-md bg-red-50 p-4 flex items-center gap-3">
                      <AlertCircle className="h-5 w-5 text-red-400" />
                      <span className="text-sm font-medium text-red-800">{errors.password}</span>
                    </div>
                  )}

                  <form onSubmit={handlePasswordSubmit} className="space-y-5">
                    {[
                      { id: 'currentPassword', label: 'Current Password', show: showCurrentPassword, toggle: setShowCurrentPassword },
                      { id: 'newPassword',      label: 'New Password',     show: showNewPassword,     toggle: setShowNewPassword     },
                      { id: 'confirmPassword',  label: 'Confirm Password', show: showConfirmPassword, toggle: setShowConfirmPassword },
                    ].map(({ id, label, show, toggle }) => (
                      <div key={id}>
                        <label className="block text-sm font-medium text-gray-700">{label}</label>
                        <div className="mt-1 relative">
                          <input
                            type={show ? 'text' : 'password'}
                            value={passwordData[id]}
                            onChange={(e) => setPasswordData({ ...passwordData, [id]: e.target.value })}
                            className={`input-field pr-10 ${errors[id] ? 'border-red-500' : ''}`}
                          />
                          <button type="button"
                            className="absolute inset-y-0 right-0 pr-3 flex items-center"
                            onClick={() => toggle(!show)}>
                            {show ? <EyeOff className="h-5 w-5 text-gray-400" /> : <Eye className="h-5 w-5 text-gray-400" />}
                          </button>
                        </div>
                        {errors[id] && <p className="mt-1 text-sm text-red-600">{errors[id]}</p>}
                      </div>
                    ))}
                    <div className="flex justify-end">
                      <button type="submit" disabled={changingPassword} className="btn btn-primary disabled:opacity-50">
                        {changingPassword ? 'Changing...' : 'Change Password'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;