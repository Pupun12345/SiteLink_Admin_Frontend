import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search, Download, Users, CheckCircle, Clock,
  Edit2, Trash2, Check, X, Lock, Unlock, ChevronLeft, ChevronRight,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import "./UserManagement.css";
import api from "../api/axios";
import { hasPermission, usePermissions } from "../hooks/usePermissions";
import toast, { Toaster } from "react-hot-toast";

const statusColors = { Active: "active", Verified: "active", Pending: "pending", Rejected: "rejected" };
const typeColors   = { Worker: "worker-badge", Vendor: "vendor-badge" };

export default function UserManagement() {
  const navigate = useNavigate();
  const [users, setUsers]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [searchTerm, setSearchTerm]     = useState("");
  const [userTypeFilter, setUserTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage]   = useState(1);
  const [rejectModal, setRejectModal]   = useState({ show: false, userId: null, reason: "" });
  const [deleteModal, setDeleteModal]   = useState({ show: false, userId: null });
  const [actionLoading, setActionLoading] = useState(null);
  const [exporting, setExporting]       = useState(false);

  useEffect(() => { fetchUsers(); }, [userTypeFilter, statusFilter, currentPage]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (userTypeFilter !== "All") params.append("userType", userTypeFilter.toLowerCase());
      if (statusFilter !== "All")   params.append("status", statusFilter.toLowerCase());
      params.append("page", currentPage);
      params.append("limit", 10);
      const response = await api.get(`/admin/users?${params.toString()}`);
      setUsers(response.data.data || []);
      setError(null);
    } catch (err) {
      console.error("Failed to fetch users:", err);
      setError("Failed to load users");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const blockedCount = users.filter(u => u.isBlocked).length;
  const workerCount = users.filter(u => u.userType === "worker").length;
  const vendorCount = users.filter(u => u.userType === "vendor").length;

  const filteredUsers = users.filter(u =>
    !searchTerm ||
    u.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getUserType    = (u) => u.userType === "worker" ? "Worker" : u.userType === "vendor" ? "Vendor" : u.userType;
  const getStatusDisplay = (s) => !s ? "Pending" : s.charAt(0).toUpperCase() + s.slice(1);

  const handleApprove = async (userId) => {
    const user = users.find(u => u._id === userId);
    if (!user) return;
    setActionLoading(userId);
    try {
      const endpoint = user.userType === "worker" ? `/admin/workers/${userId}/verify` : `/admin/vendors/${userId}/verify`;
      await api.put(endpoint);
      fetchUsers();
    } catch (err) {
      console.error("Failed to approve user:", err);
      toast.error("Failed to approve user");
    } finally { setActionLoading(null); }
  };

  const handleRejectSubmit = async () => {
    if (!rejectModal.reason.trim()) { toast.error("Please provide a rejection reason"); return; }
    const user = users.find(u => u._id === rejectModal.userId);
    if (!user) return;
    setActionLoading(rejectModal.userId);
    try {
      const endpoint = user.userType === "worker"
        ? `/admin/workers/${rejectModal.userId}/reject`
        : `/admin/vendors/${rejectModal.userId}/reject`;
      await api.put(endpoint, { reason: rejectModal.reason });
      setRejectModal({ show: false, userId: null, reason: "" });
      fetchUsers();
    } catch (err) {
      console.error("Failed to reject user:", err);
      toast.error("Failed to reject user");
    } finally { setActionLoading(null); }
  };

  const handleDeleteSubmit = async (e) => {
    e.preventDefault(); e.stopPropagation();
    setActionLoading(deleteModal.userId);
    try {
      await api.delete(`/admin/users/${deleteModal.userId}`);
      setDeleteModal({ show: false, userId: null });
      fetchUsers();
    } catch (err) {
      console.error("Failed to delete user:", err);
      toast.error("Failed to delete user");
    } finally { setActionLoading(null); }
  };

  const handleToggleBlock = async (e, userId) => {
    e.preventDefault(); e.stopPropagation();
    const user = users.find(u => u._id === userId);
    if (!user) return;
    const successMsg = user.isBlocked ? "User unblocked successfully" : "User blocked successfully";
    setActionLoading(userId);
    const loadingToast = toast.loading(user.isBlocked ? "Unblocking user..." : "Blocking user...");
    try {
      await api.put(`/admin/users/${userId}/block`);
      toast.success(successMsg, { id: loadingToast });
      fetchUsers();
    } catch (err) {
      toast.error("Failed to update user block status", { id: loadingToast });
    } finally { setActionLoading(null); }
  };

  const handleExport = () => {
    setExporting(true);
    try {
      const exportData = filteredUsers.map(user => ({
        "User Name": user.name || "N/A",
        "Email": user.email || "N/A",
        "Phone": user.phone || "N/A",
        "User Type": getUserType(user),
        "Status": getStatusDisplay(user.verificationStatus),
        "Join Date": user.join || "N/A",
        "City": user.city || "N/A",
        "Work State": user.workState || "N/A",
        ...(user.userType === "worker" ? {
          "Role": user.role || "N/A",
          "Primary Skill": user.primarySkill || "N/A",
          "Experience": user.experience || "N/A",
          "Salary": user.salary || "N/A",
        } : {}),
        ...(user.userType === "vendor" ? {
          "Company Name": user.companyName || "N/A",
          "GST Number": user.gstNumber || "N/A",
          "Work Area": user.workArea || "N/A",
        } : {}),
      }));
      const headers = Object.keys(exportData[0] || {});
      const csvContent = [
        headers.join(","),
        ...exportData.map(row =>
          headers.map(h => `"${String(row[h] || "").replace(/"/g, '""')}"`).join(",")
        ),
      ].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `users_export_${new Date().toISOString().split("T")[0]}.csv`;
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      toast.error("Failed to export data");
    } finally { setExporting(false); }
  };

  let canAccess = true;
  const adminUser = localStorage.getItem("adminUser");
  if (adminUser) {
    const permissions = usePermissions();
    canAccess = hasPermission(permissions, "canVerifyUsers");
  }

  if (!canAccess) {
    return (
      <div className="user-mgmt-page">
        <Sidebar />
        <main className="user-mgmt-main">
          <div className="user-mgmt-header">
            <div className="user-mgmt-header-left">
              <p className="um-eyebrow">Workers &amp; vendors</p>
              <h1>User Management</h1>
              <p>Manage system access, roles, and user compliance.</p>
            </div>
          </div>
          <div className="access-denied-wrap">
            <div className="access-denied-icon">🚫</div>
            <h2>Access Denied</h2>
            <p>You do not have permission to access the User Management page.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="user-mgmt-page">
      <Toaster position="top-right" reverseOrder={false} />
      <Sidebar />

      <div className="user-mgmt-main">
        {/* ── HEADER ── */}
        <div className="user-mgmt-header">
          <div className="user-mgmt-header-left">
            <p className="um-eyebrow">Workers &amp; vendors</p>
            <h1>User Management</h1>
            <p>Manage system access, roles, and user compliance across the organization.</p>
          </div>
          <div className="user-mgmt-header-actions">
            <button className="export-btn" onClick={handleExport} disabled={exporting}>
              <Download size={14} />
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
          </div>
        </div>

        {/* ── STATS ── */}
        <div className="user-mgmt-stats">
          <div className="stat-box">
            <div className="stat-box-icon" style={{ background: "#dbeafe", color: "#2463eb" }}>
              <Users size={18} />
            </div>
            <div>
              <div className="stat-label">Total Users</div>
              <div className="stat-value">
                {users.length}
              </div>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-box-icon" style={{ background: "#d1fae5", color: "#065f46" }}>
              <CheckCircle size={18} />
            </div>
            <div>
              <div className="stat-label">Verified</div>
              <div className="stat-value">
                {users.filter(u => u.verificationStatus?.toLowerCase() === "verified").length}
              </div>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-box-icon" style={{ background: "#fef3c7", color: "#92400e" }}>
              <Clock size={18} />
            </div>
            <div>
              <div className="stat-label">Pending Approval</div>
              <div className="stat-value">
                {users.filter(u => u.verificationStatus?.toLowerCase() === "pending").length}
              </div>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-box-icon" style={{ background: "#fef3c7", color: "#92400e" }}>
              <Clock size={18} />
            </div>
            <div>
              <div className="stat-label">Blocked</div>
              <div className="stat-value">
                {blockedCount}
              </div>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-box-icon" style={{ background: "#fef3c7", color: "#92400e" }}>
              <Clock size={18} />
            </div>
            <div>
              <div className="stat-label">Vendors</div>
              <div className="stat-value">
                {vendorCount}
              </div>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-box-icon" style={{ background: "#fef3c7", color: "#92400e" }}>
              <Clock size={18} />
            </div>
            <div>
              <div className="stat-label">Workers</div>
              <div className="stat-value">
                {workerCount}
              </div>
            </div>
          </div>
        </div>

        {/* ── FILTERS ── */}
        <div className="user-mgmt-table-controls">
          <div className="user-mgmt-search-bar">
            <Search size={16} className="user-mgmt-search-icon" />
            <input
              type="text"
              className="user-mgmt-search-input"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="user-mgmt-search-clear"
                onClick={() => setSearchTerm("")}
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="table-filters">
            <div className="filter-group">
              <label htmlFor="userTypeFilter" className="filter-label">Type</label>
              <select
                id="userTypeFilter"
                value={userTypeFilter}
                onChange={(e) => { setUserTypeFilter(e.target.value); setCurrentPage(1); }}
              >
                <option value="All">All</option>
                <option value="Worker">Worker</option>
                <option value="Vendor">Vendor</option>
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="statusFilter" className="filter-label">Status</label>
              <select
                id="statusFilter"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              >
                <option value="All">All</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            {(searchTerm || userTypeFilter !== "All" || statusFilter !== "All") && (
              <button
                type="button"
                className="filter-reset-btn"
                onClick={() => { setSearchTerm(""); setUserTypeFilter("All"); setStatusFilter("All"); setCurrentPage(1); }}
                title="Reset all filters"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* ── TABLE ── */}
        <div className="user-mgmt-table-card">
          {loading ? (
            <div className="table-state">
              <div className="table-spinner" />
              <p>Loading users...</p>
            </div>
          ) : error ? (
            <div className="table-state error">{error}</div>
          ) : filteredUsers.length === 0 ? (
            <div className="table-state">
              <Users size={36} strokeWidth={1.2} />
              <p>No users found</p>
            </div>
          ) : (
            <>
              <table className="user-mgmt-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th>Subscription</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u._id}>
                      <td>
                        <div className="user-cell">
                          <img
                            src={u.userType?.toLowerCase() === "vendor" ? u.companyLogo : u.profileImage}
                            className="user-avatar"
                            onError={(e) => { e.target.onerror = null; e.target.src = "https://randomuser.me/api/portraits/lego/1.jpg"; }}
                            alt={u.name}
                          />
                          <div>
                            <div className="user-name" onClick={() => navigate(`/admin/user-profile/${u._id}`)}>
                              {u.name}
                            </div>
                            <div className="user-email">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`user-type-badge ${typeColors[getUserType(u)] || "worker-badge"}`}>
                          {getUserType(u)}
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge ${statusColors[getStatusDisplay(u.verificationStatus)] || "pending"}`}>
                          {getStatusDisplay(u.verificationStatus)}
                        </span>
                      </td>
                      <td className="td-muted">{u.join || "—"}</td>
                      <td className="td-muted">—</td>
                      <td>
                        <div className="action-btns">
                          <button
                            type="button"
                            className="action-btn edit"
                            title="View / Edit"
                            onClick={() => navigate(`/admin/user-profile/${u._id}`)}
                          >
                            <Edit2 size={13} />
                            <span>Edit</span>
                          </button>

                          {u.verificationStatus?.toLowerCase() === "pending" && (
                            <>
                              <button
                                type="button"
                                className="action-btn approve"
                                title="Approve"
                                onClick={() => handleApprove(u._id)}
                                disabled={actionLoading === u._id}
                              >
                                <Check size={13} />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                className="action-btn reject"
                                title="Reject"
                                onClick={() => setRejectModal({ show: true, userId: u._id, reason: "" })}
                                disabled={actionLoading === u._id}
                              >
                                <X size={13} />
                                <span>Reject</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            className={`action-btn ${u.isBlocked ? "unblock" : "block"}`}
                            title={u.isBlocked ? "Unblock" : "Block"}
                            onClick={(e) => handleToggleBlock(e, u._id)}
                            disabled={actionLoading === u._id}
                          >
                            {u.isBlocked ? (
                              <>
                                <Unlock size={13} />
                                <span>Unblock</span>
                              </>
                            ) : (
                              <>
                                <Lock size={13} />
                                <span>Block</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            className="action-btn delete"
                            title="Delete"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteModal({ show: true, userId: u._id }); }}
                            disabled={actionLoading === u._id}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="user-mgmt-table-footer">
                <span>Showing {filteredUsers.length} user{filteredUsers.length !== 1 ? "s" : ""}</span>
                <div className="pagination">
                  <button
                    className="page-btn"
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button className="page-btn active">{currentPage}</button>
                  <button className="page-btn" onClick={() => setCurrentPage(currentPage + 1)}>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── REJECT MODAL ── */}
      {rejectModal.show && (
        <div className="modal-overlay" onClick={() => setRejectModal({ show: false, userId: null, reason: "" })}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-wrap danger">
              <X size={20} />
            </div>
            <h2>Reject User</h2>
            <p>Please provide a reason for rejection. This will be shared with the user.</p>
            <textarea
              value={rejectModal.reason}
              onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
              placeholder="Enter rejection reason..."
              rows="4"
            />
            <div className="modal-actions">
              <button className="modal-btn cancel-btn" onClick={() => setRejectModal({ show: false, userId: null, reason: "" })}>
                Cancel
              </button>
              <button
                className="modal-btn reject-btn"
                onClick={handleRejectSubmit}
                disabled={actionLoading === rejectModal.userId}
              >
                {actionLoading === rejectModal.userId ? "Rejecting..." : "Reject User"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE MODAL ── */}
      {deleteModal.show && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setDeleteModal({ show: false, userId: null }); }}
        >
          <div className="modal-content" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-wrap danger">
              <Trash2 size={20} />
            </div>
            <h2>Delete User</h2>
            <p>Are you sure you want to permanently delete this user? This action cannot be undone.</p>
            <div className="modal-actions">
              <button className="modal-btn cancel-btn" onClick={() => setDeleteModal({ show: false, userId: null })}>
                Cancel
              </button>
              <button
                className="modal-btn delete-btn"
                onClick={handleDeleteSubmit}
                disabled={actionLoading === deleteModal.userId}
              >
                {actionLoading === deleteModal.userId ? "Deleting..." : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
