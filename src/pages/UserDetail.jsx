import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Edit2, Save, X,
  User, Mail, Phone, MapPin, Briefcase, Building2,
  Star, DollarSign, Globe, Hash, MessageSquare, Calendar,
  ShieldCheck, Clock, ShieldX,
} from 'lucide-react';
import { useToast } from '../components/ToastProvider';
import api from '../api/axios';
import './UserDetail.css';
import Sidebar from '../components/Sidebar';

const statusMeta = {
  verified:  { label: 'Verified',  cls: 'verified',  Icon: ShieldCheck },
  pending:   { label: 'Pending',   cls: 'pending',   Icon: Clock },
  rejected:  { label: 'Rejected',  cls: 'rejected',  Icon: ShieldX },
};

export default function UserDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [editMode, setEditMode]   = useState(false);
  const [saving, setSaving]       = useState(false);
  const [editedData, setEditedData] = useState({});

  useEffect(() => { fetchUserDetails(); }, [id]);

  const fetchUserDetails = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/admin/users/${id}`);
      setUser(data.data);
      setEditedData(data.data);
    } catch (err) {
      console.error('Failed to load user details:', err);
      toast.showToast(err.response?.data?.message || 'Failed to load user details', { type: 'error' });
      if (err.response?.status === 401 || err.response?.status === 403) navigate('/admin/login');
    } finally {
      setLoading(false);
    }
  };

  const handleEditToggle = () => {
    if (editMode) setEditedData(user);
    setEditMode(!editMode);
  };

  const handleInputChange = (field, value) => setEditedData(prev => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const allowedFields = ['name', 'email', 'phone', 'workCity', 'workState', 'location', 'role',
        'primarySkill', 'experience', 'salary', 'salaryType', 'willingtoRelocate',
        'companyName', 'gstNumber', 'workArea', 'whatsappNumber', 'website'];
      const updates = {};
      Object.keys(editedData).forEach(key => {
        if (editedData[key] !== user[key] && allowedFields.includes(key)) updates[key] = editedData[key];
      });
      if (Object.keys(updates).length === 0) {
        toast.showToast('No changes to save', { type: 'info' });
        setEditMode(false);
        return;
      }
      await api.put(`/admin/users/${id}`, updates);
      await fetchUserDetails();
      setEditMode(false);
      toast.showToast('User details updated successfully', { type: 'success' });
    } catch (err) {
      toast.showToast(err.response?.data?.message || 'Failed to update user details', { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="ud-page">
        <Sidebar />
        <main className="ud-main">
          <div className="ud-loading">
            <div className="ud-spinner" />
            <p>Loading user details...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="ud-page">
        <Sidebar />
        <main className="ud-main">
          <div className="ud-loading error"><p>User not found</p></div>
        </main>
      </div>
    );
  }

  const isWorker = user.userType === 'worker';
  const isVendor = user.userType === 'vendor';
  const statusKey = user.verificationStatus?.toLowerCase() || 'pending';
  const status = statusMeta[statusKey] || statusMeta.pending;
  const StatusIcon = status.Icon;

  const avatarSrc = isVendor
    ? (user.companyLogo || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.companyName || 'V')}&background=9d174d&color=fff`)
    : (user.profileImage || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'U')}&background=1e40af&color=fff`);

  const Field = ({ label, field, type = 'text', children }) => (
    <div className="ud-field">
      <label>{label}</label>
      {editMode && field ? (
        type === 'select' ? children : (
          <input
            type={type}
            value={editedData[field] ?? ''}
            onChange={(e) => handleInputChange(field, e.target.value)}
          />
        )
      ) : (
        <span>{children ?? (user[field] || 'N/A')}</span>
      )}
    </div>
  );

  return (
    <div className="ud-page">
      <Sidebar />
      <main className="ud-main">

        {/* ── HEADER ── */}
        <div className="ud-header">
          <button className="ud-back-btn" onClick={() => navigate('/admin/user-management')}>
            <ArrowLeft size={15} /> Back to Users
          </button>
          <div className="ud-header-actions">
            {editMode ? (
              <>
                <button className="ud-btn cancel" onClick={handleEditToggle} disabled={saving}>
                  <X size={15} /> Cancel
                </button>
                <button className="ud-btn save" onClick={handleSave} disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            ) : (
              <button className="ud-btn edit" onClick={handleEditToggle}>
                <Edit2 size={15} /> Edit Profile
              </button>
            )}
          </div>
        </div>

        <div className="ud-content">

          {/* ── PROFILE HERO ── */}
          <div className="ud-profile-card">
            <div className="ud-profile-card-inner">
              <div className="ud-avatar-wrap">
                <img
                  src={avatarSrc}
                  alt={user.name}
                  onError={(e) => { e.target.onerror = null; e.target.src = 'https://randomuser.me/api/portraits/lego/1.jpg'; }}
                />
              </div>
              <div className="ud-profile-info">
                <h1>{isVendor ? user.companyName : user.name}</h1>
                {isVendor && user.name && <p className="ud-contact-name">{user.name}</p>}
                <div className="ud-meta-row">
                  <span className="ud-type-badge">{user.userType}</span>
                  <span className={`ud-status-badge ${status.cls}`}>
                    <StatusIcon size={11} />
                    {status.label}
                  </span>
                  {user.isBlocked && <span className="ud-status-badge blocked">Blocked</span>}
                </div>
                <div className="ud-quick-info">
                  {user.email && (
                    <span><Mail size={12} />{user.email}</span>
                  )}
                  {user.phone && (
                    <span><Phone size={12} />{user.phone}</span>
                  )}
                  {(user.workCity || user.city) && (
                    <span><MapPin size={12} />{user.workCity || user.city}{user.workState ? `, ${user.workState}` : ''}</span>
                  )}
                  {user.createdAt && (
                    <span><Calendar size={12} />Joined {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── INFO SECTIONS ── */}
          <div className="ud-sections">

            {/* Contact & Personal */}
            <div className="ud-section">
              <h3><User size={14} /> Contact &amp; Personal</h3>
              <div className="ud-field-grid">
                <Field label="Full Name" field="name" />
                <Field label="Email" field="email" type="email" />
                <Field label="Phone" field="phone" type="tel" />
                {isVendor && <Field label="WhatsApp" field="whatsappNumber" type="tel" />}
                <Field label="Work City" field="workCity">
                  {editMode
                    ? <input type="text" value={editedData.workCity || editedData.city || ''} onChange={(e) => handleInputChange('workCity', e.target.value)} />
                    : (user.workCity || user.city || 'N/A')}
                </Field>
                <Field label="Work State" field="workState" />
                {isWorker && user.location && <Field label="Location" field="location" />}
              </div>
            </div>

            {/* Professional / Business */}
            {isWorker ? (
              <div className="ud-section">
                <h3><Briefcase size={14} /> Professional Information</h3>
                <div className="ud-field-grid">
                  <Field label="Role" field="role" />
                  <Field label="Primary Skill" field="primarySkill" />
                  <Field label="Experience" field="experience" />
                  <Field label="Nominee Name">
                    <span>{user.nomineeName || 'Not provided'}</span>
                  </Field>
                  <Field label="Salary Type" field="salaryType" type="select">
                    {editMode ? (
                      <select value={editedData.salaryType || ''} onChange={(e) => handleInputChange('salaryType', e.target.value)}>
                        <option value="">Select</option>
                        <option value="monthly">Monthly</option>
                        <option value="daily">Daily</option>
                        <option value="hourly">Hourly</option>
                      </select>
                    ) : (user.salaryType || 'N/A')}
                  </Field>
                  <Field label="Salary" field="salary" type="number">
                    {!editMode && (user.salary ? `₹${user.salary}` : 'N/A')}
                  </Field>
                  <Field label="Willing to Relocate" field="willingtoRelocate" type="select">
                    {editMode ? (
                      <select value={String(editedData.willingtoRelocate)} onChange={(e) => handleInputChange('willingtoRelocate', e.target.value)}>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    ) : (user.willingtoRelocate ? 'Yes' : 'No')}
                  </Field>
                </div>
                {user.skills?.length > 0 && (
                  <div className="ud-skills">
                    <label>Additional Skills</label>
                    <div className="ud-skill-tags">
                      {user.skills.map((s, i) => <span key={i}>{s.skillName || s}</span>)}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="ud-section">
                <h3><Building2 size={14} /> Business Information</h3>
                <div className="ud-field-grid">
                  <Field label="Company Name" field="companyName" />
                  <Field label="Designation" field="role" />
                  <Field label="GST Number" field="gstNumber" />
                  <Field label="Work Area" field="workArea" />
                  <Field label="Website" field="website" type="url" />
                </div>
              </div>
            )}

            {/* Account Information */}
            <div className="ud-section">
              <h3><ShieldCheck size={14} /> Account Information</h3>
              <div className="ud-field-grid">
                <div className="ud-field">
                  <label>User ID</label>
                  <span className="ud-mono">{user.id || user._id}</span>
                </div>
                <div className="ud-field">
                  <label>User Type</label>
                  <span style={{ textTransform: 'capitalize' }}>{user.userType}</span>
                </div>
                <div className="ud-field">
                  <label>Verification Status</label>
                  <span className={`ud-inline-status ${status.cls}`}>
                    <StatusIcon size={12} /> {status.label}
                  </span>
                </div>
                <div className="ud-field">
                  <label>Account Status</label>
                  <span className={`ud-inline-status ${user.isBlocked ? 'blocked' : 'verified'}`}>
                    {user.isBlocked ? 'Blocked' : 'Active'}
                  </span>
                </div>
                <div className="ud-field">
                  <label>Joined</label>
                  <span>
                    {user.createdAt
                      ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
