import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import Swal from 'sweetalert2';
import burgerToast from '../components/BurgerToast';
import LottieLoader from '../components/LottieLoader';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  FaShieldAlt,
  FaChartPie,
  FaUsers,
  FaLayerGroup,
  FaCog,
  FaBan,
  FaCheck,
  FaTrash,
  FaBullhorn,
  FaTools,
  FaSearch,
  FaArrowLeft,
  FaSun,
  FaMoon,
  FaBars,
  FaTimes,
  FaInbox,
} from 'react-icons/fa';

const PIE_COLORS = ['#3e5039', '#d9a05b', '#ef4444'];

const SuperAdmin = () => {
  const { userData, getAuthHeaders } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const API_URL = import.meta.env.VITE_API_URL;

  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [feedbackFilter, setFeedbackFilter] = useState('all');
  const [feedbackSort, setFeedbackSort] = useState('newest');
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [featureFlags, setFeatureFlags] = useState({
    chatEnabled: true,
    fineEnabled: true,
    costRequestEnabled: true,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  const isSuperAdmin = userData?.role === 'super_admin';

  useEffect(() => {
    if (userData && !isSuperAdmin) {
      navigate('/');
    }
  }, [userData, isSuperAdmin, navigate]);

  const { data: overviewRes, isLoading: overviewLoading } = useQuery({
    queryKey: ['superAdminOverview'],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/super-admin/overview`, { headers });
      return res.data;
    },
    enabled: isSuperAdmin,
  });

  const stats = overviewRes?.stats;
  const charts = overviewRes?.charts;

  const { data: usersData = [], isLoading: usersLoading } = useQuery({
    queryKey: ['superAdminUsers'],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/super-admin/users`, { headers });
      return res.data.users || [];
    },
    enabled: isSuperAdmin && activeTab === 'users',
  });

  const { data: groupsData = [], isLoading: groupsLoading } = useQuery({
    queryKey: ['superAdminGroups'],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/super-admin/groups`, { headers });
      return res.data.groups || [];
    },
    enabled: isSuperAdmin && activeTab === 'groups',
  });

  const { data: feedbacksData = [], isLoading: feedbacksLoading } = useQuery({
    queryKey: ['superAdminFeedbacks', feedbackFilter],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/super-admin/feedback?status=${feedbackFilter}`, { headers });
      return res.data.feedbacks || [];
    },
    enabled: isSuperAdmin && activeTab === 'feedback',
    refetchInterval: 1000 * 10,
  });

  const { data: configData } = useQuery({
    queryKey: ['publicSystemConfig'],
    queryFn: async () => {
      const res = await axios.get(`${API_URL}/super-admin/public-config`);
      return res.data.config;
    },
    enabled: isSuperAdmin,
  });

  useEffect(() => {
    if (configData) {
      setMaintenanceMode(!!configData.maintenanceMode);
      setMaintenanceMessage(configData.maintenanceMessage || '');
      setAnnouncementEnabled(!!configData.announcementEnabled);
      setAnnouncementText(configData.announcementText || '');
      if (configData.featureFlags) {
        setFeatureFlags({
          chatEnabled: configData.featureFlags.chatEnabled ?? true,
          fineEnabled: configData.featureFlags.fineEnabled ?? true,
          costRequestEnabled: configData.featureFlags.costRequestEnabled ?? true,
        });
      }
    }
  }, [configData]);

  const getOtherGroupMembers = (u) =>
    (u.groupId?.members || []).filter((m) => m.userId !== u.uid && !m.hasLeft);

  const customSwalClass = {
    popup: 'swal-logout-popup',
    title: 'swal-logout-title',
    htmlContainer: 'swal-logout-html',
    icon: 'swal-logout-icon',
    confirmButton: 'swal-logout-confirm',
    cancelButton: 'swal-logout-cancel',
    actions: 'swal2-actions',
  };

  const handleToggleBan = async (u) => {
    const actionLabel = u.isBanned ? 'Unban' : 'Ban';
    const isManagerWithOthers = !u.isBanned && u.groupId?.managerId === u.uid && getOtherGroupMembers(u).length > 0;
    const otherMembers = isManagerWithOthers ? getOtherGroupMembers(u) : [];
    const result = await Swal.fire({
      title: `${actionLabel} ${u.name}?`,
      text: u.isBanned
        ? 'This user will regain access to the platform.'
        : isManagerWithOthers
        ? `${u.name} is the Group Manager of "${u.groupId.name}". Select a new manager before banning:`
        : 'This user will be suspended and blocked from using the app.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: isManagerWithOthers ? `Assign & ${actionLabel}` : `Yes, ${actionLabel}`,
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      customClass: customSwalClass,
      ...(isManagerWithOthers && {
        input: 'select',
        inputOptions: Object.fromEntries(otherMembers.map((m) => [m.userId, m.name])),
        inputPlaceholder: 'Select new manager',
        inputValidator: (val) => (!val ? 'Please select a new manager!' : undefined),
      }),
    });
    if (!result.isConfirmed) return;

    setBusyId(u.uid);
    try {
      const headers = await getAuthHeaders();
      await axios.patch(
        `${API_URL}/super-admin/users/${u.uid}/ban`,
        isManagerWithOthers ? { newManagerId: result.value } : {},
        { headers }
      );
      burgerToast.success(`User ${u.isBanned ? 'unbanned' : 'banned'}`);
      queryClient.invalidateQueries({ queryKey: ['superAdminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminGroups'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminOverview'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to update user');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (u) => {
    const isManagerWithOthers = u.groupId?.managerId === u.uid && getOtherGroupMembers(u).length > 0;
    const otherMembers = isManagerWithOthers ? getOtherGroupMembers(u) : [];

    const result = await Swal.fire({
      title: `Delete ${u.name}?`,
      text: isManagerWithOthers
        ? `${u.name} is the Group Manager of "${u.groupId.name}". Select a new manager before deleting:`
        : 'This will permanently delete the user account and remove them from their group.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: isManagerWithOthers ? 'Assign & Delete' : 'Yes, Delete',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      customClass: customSwalClass,
      ...(isManagerWithOthers && {
        input: 'select',
        inputOptions: Object.fromEntries(otherMembers.map((m) => [m.userId, m.name])),
        inputPlaceholder: 'Select new manager',
        inputValidator: (val) => (!val ? 'Please select a new manager!' : undefined),
      }),
    });
    if (!result.isConfirmed) return;

    setBusyId(u.uid);
    try {
      const headers = await getAuthHeaders();
      await axios.delete(`${API_URL}/super-admin/users/${u.uid}`, {
        headers,
        data: isManagerWithOthers ? { newManagerId: result.value } : {},
      });
      burgerToast.success('User deleted');
      queryClient.invalidateQueries({ queryKey: ['superAdminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminGroups'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminOverview'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to delete user');
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeManager = async (groupId, managerId) => {
    setBusyId(groupId);
    try {
      const headers = await getAuthHeaders();
      await axios.patch(`${API_URL}/super-admin/groups/${groupId}/manager`, { managerId }, { headers });
      burgerToast.success('Group manager updated');
      queryClient.invalidateQueries({ queryKey: ['superAdminGroups'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to update manager');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteGroup = async (groupId, name) => {
    const result = await Swal.fire({
      title: `Delete "${name}"?`,
      text: 'This will permanently delete the group and ALL its meals, finances, and history!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Delete Group',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      customClass: customSwalClass,
    });
    if (!result.isConfirmed) return;

    setBusyId(groupId);
    try {
      const headers = await getAuthHeaders();
      await axios.delete(`${API_URL}/super-admin/groups/${groupId}`, { headers });
      burgerToast.success('Group deleted');
      queryClient.invalidateQueries({ queryKey: ['superAdminGroups'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminOverview'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to delete group');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateFeedback = async (id, status, adminReply) => {
    setBusyId(id);
    try {
      const headers = await getAuthHeaders();
      await axios.patch(`${API_URL}/super-admin/feedback/${id}`, { status, adminReply }, { headers });
      burgerToast.success('Feedback updated');
      queryClient.invalidateQueries({ queryKey: ['superAdminFeedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminOverview'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to update feedback');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFeedback = async (fb) => {
    const result = await Swal.fire({
      title: 'Delete feedback?',
      text: `Permanently delete "${fb.subject}" by ${fb.userName}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      customClass: customSwalClass,
    });
    if (!result.isConfirmed) return;

    setBusyId(fb._id);
    try {
      const headers = await getAuthHeaders();
      await axios.delete(`${API_URL}/super-admin/feedback/${fb._id}`, { headers });
      burgerToast.success('Feedback deleted');
      queryClient.invalidateQueries({ queryKey: ['superAdminFeedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['superAdminOverview'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to delete feedback');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSystemConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const headers = await getAuthHeaders();
      await axios.put(
        `${API_URL}/super-admin/system-config`,
        {
          maintenanceMode,
          maintenanceMessage,
          announcementEnabled,
          announcementText,
          featureFlags,
        },
        { headers }
      );
      burgerToast.success('System settings saved');
      queryClient.invalidateQueries({ queryKey: ['publicSystemConfig'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSavingConfig(false);
    }
  };

  if (!isSuperAdmin) return null;

  const filteredUsers = usersData.filter(
    (u) =>
      u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredGroups = groupsData.filter(
    (g) =>
      g.name?.toLowerCase().includes(groupSearch.toLowerCase()) ||
      g.groupCode?.toLowerCase().includes(groupSearch.toLowerCase())
  );

  const sortedFeedbacks = [...feedbacksData].sort((a, b) => {
    if (feedbackSort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
    if (feedbackSort === 'category') return (a.category || '').localeCompare(b.category || '');
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
  const FEEDBACK_PAGE_SIZE = 5;
  const totalFeedbackPages = Math.max(1, Math.ceil(sortedFeedbacks.length / FEEDBACK_PAGE_SIZE));
  const safeFeedbackPage = Math.min(feedbackPage, totalFeedbackPages);
  const paginatedFeedbacks = sortedFeedbacks.slice(
    (safeFeedbackPage - 1) * FEEDBACK_PAGE_SIZE,
    safeFeedbackPage * FEEDBACK_PAGE_SIZE
  );

  const navItems = [
    { key: 'overview', label: 'Analytics Overview', icon: FaChartPie },
    { key: 'users', label: 'User Management', icon: FaUsers },
    { key: 'groups', label: 'Group Management', icon: FaLayerGroup },
    { key: 'feedback', label: 'Feedback & Support', icon: FaInbox },
    { key: 'system', label: 'System & Flags', icon: FaCog },
  ];

  return (
    <div className="min-h-screen bg-base-100 text-base-content flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Standalone Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-neutral text-neutral-content flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <FaShieldAlt className="text-lg" />
            </div>
            <div>
              <h2 className="font-extrabold text-base leading-tight">Super Admin</h2>
              <p className="text-[11px] opacity-75">Mess Manager Control</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden btn btn-ghost btn-xs btn-circle"
          >
            <FaTimes />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-white text-neutral font-bold shadow'
                    : 'text-neutral-content/85 hover:bg-white/10'
                }`}
              >
                <Icon className="text-sm shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full btn btn-sm bg-white/10 hover:bg-white/20 border-0 text-neutral-content justify-start gap-2 rounded-xl"
          >
            <FaArrowLeft className="text-xs" /> Back to App
          </button>
        </div>
      </aside>

      {/* Main Dashboard Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-base-100/90 backdrop-blur-md border-b border-base-content/10 px-4 lg:px-7 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden btn btn-ghost btn-sm btn-square"
            >
              <FaBars />
            </button>
            <h1 className="text-lg sm:text-xl font-extrabold text-base-content">
              {navItems.find((n) => n.key === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-ghost btn-sm btn-circle border border-base-content/15"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <FaSun className="text-warning" /> : <FaMoon />}
            </button>
            <div className="hidden sm:flex items-center gap-2 bg-base-200 px-3 py-1.5 rounded-full border border-base-content/10">
              <span className="w-2 h-2 rounded-full bg-success" />
              <span className="text-xs font-semibold">{userData?.name}</span>
            </div>
          </div>
        </header>

        <main className="p-4 lg:p-7 max-w-[1280px] w-full mx-auto space-y-6">
          {/* 1. OVERVIEW + CHARTS */}
          {activeTab === 'overview' && (
            overviewLoading ? (
              <LottieLoader size={220} />
            ) : (
              <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {[
                    { label: 'Total Users', value: stats?.totalUsers ?? 0, sub: `+${stats?.newUsersToday ?? 0} today` },
                    { label: 'Active / Dormant Groups', value: `${stats?.activeGroups ?? 0} / ${stats?.dormantGroups ?? 0}`, sub: `${stats?.totalGroups ?? 0} total groups` },
                    { label: 'Meal Sheets', value: stats?.totalMealSheets ?? 0, sub: `${stats?.totalFinances ?? 0} finance docs` },
                    { label: 'Open Feedback / Cost Reqs', value: `${stats?.openFeedbacks ?? 0} / ${stats?.pendingCostRequests ?? 0}`, sub: `${stats?.bannedUsers ?? 0} banned users` },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-base-200 border border-base-content/15 rounded-2xl p-4 shadow-sm">
                      <p className="text-xs font-semibold text-base-content/65">{kpi.label}</p>
                      <p className="text-2xl sm:text-3xl font-extrabold text-base-content mt-1 tabular-nums">{kpi.value}</p>
                      <p className="text-[11px] text-base-content/55 mt-1">{kpi.sub}</p>
                    </div>
                  ))}
                </div>

                {/* 7-Day User Growth Area Chart */}
                <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5">
                  <h3 className="text-base font-bold text-base-content mb-1">7-Day User Growth</h3>
                  <p className="text-xs text-base-content/60 mb-4">Daily new user registrations over the last 7 days</p>
                  <ResponsiveContainer width="100%" height={210}>
                    <AreaChart data={charts?.signupTrend || []}>
                      <defs>
                        <linearGradient id="signupFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8cb886" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#8cb886" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.75 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.75 }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="users" stroke="#8cb886" strokeWidth={2.5} fill="url(#signupFill)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Top Groups Line Chart */}
                  <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5">
                    <h3 className="text-base font-bold text-base-content mb-1">Top Groups by Members</h3>
                    <p className="text-xs text-base-content/60 mb-4">Active member distribution across groups</p>
                    <ResponsiveContainer width="100%" height={240}>
                      <LineChart data={charts?.topGroups || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.75 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.75 }} axisLine={false} tickLine={false} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="members"
                          stroke="#8cb886"
                          strokeWidth={3}
                          dot={{ r: 5, fill: '#8cb886', strokeWidth: 2, stroke: '#ffffff' }}
                          activeDot={{ r: 7 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* User Breakdown Pie Chart */}
                  <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5">
                    <h3 className="text-base font-bold text-base-content mb-1">User Status Breakdown</h3>
                    <p className="text-xs text-base-content/60 mb-4">In Group vs No Group vs Banned</p>
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={charts?.userBreakdown || []}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {(charts?.userBreakdown || []).map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex items-center justify-center gap-4 mt-2 flex-wrap">
                      {(charts?.userBreakdown || []).map((entry, idx) => (
                        <div key={entry.name} className="flex items-center gap-1.5 text-xs">
                          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                          <span className="text-base-content/75">{entry.name} ({entry.value})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Cost Request Breakdown Bar */}
                <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5">
                  <h3 className="text-base font-bold text-base-content mb-1">Platform Cost Requests</h3>
                  <p className="text-xs text-base-content/60 mb-4">Pending vs Approved vs Rejected across all groups</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={charts?.costRequestBreakdown || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.7 }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#8cb886" radius={[6, 6, 0, 0]} maxBarSize={60} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )
          )}

          {/* 2. USERS */}
          {activeTab === 'users' && (
            <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-base-content">All Users ({filteredUsers.length})</h2>
                <div className="relative w-full sm:w-72">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/50 text-xs" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="input input-bordered input-sm w-full pl-8 bg-base-100 rounded-xl"
                  />
                </div>
              </div>

              {usersLoading ? (
                <LottieLoader size={180} />
              ) : (
                <div className="space-y-2.5 lg:max-h-[540px] lg:overflow-y-auto lg:pr-1">
                  {filteredUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="bg-base-100 border border-base-content/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-base-content">{u.name}</span>
                          {u.role === 'super_admin' && (
                            <span className="badge badge-sm bg-[#3e5039] text-white border-0 font-semibold">Super Admin</span>
                          )}
                          {u.groupId?.managerId === u.uid && (
                            <span className="badge badge-sm badge-warning font-semibold">Group Manager</span>
                          )}
                          {u.isBanned && <span className="badge badge-error badge-xs">Banned</span>}
                        </div>
                        <p className="text-xs text-base-content/65 truncate">{u.email}</p>
                        <p className="text-xs text-base-content/55 mt-0.5">
                          Group: {u.groupId?.name ? `${u.groupId.name} (${u.groupId.groupCode})` : 'None'}
                        </p>
                      </div>

                      {u.role !== 'super_admin' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === u.uid}
                            onClick={() => handleToggleBan(u)}
                            className={`btn btn-xs rounded-lg ${u.isBanned ? 'btn-success' : 'btn-warning btn-outline'}`}
                          >
                            {u.isBanned ? <><FaCheck /> Unban</> : <><FaBan /> Ban</>}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === u.uid}
                            onClick={() => handleDeleteUser(u)}
                            className="btn btn-xs btn-error btn-outline rounded-lg"
                          >
                            <FaTrash /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. GROUPS */}
          {activeTab === 'groups' && (
            <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-base-content">All Groups ({filteredGroups.length})</h2>
                <div className="relative w-full sm:w-72">
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/50 text-xs" />
                  <input
                    type="text"
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    placeholder="Search group or code..."
                    className="input input-bordered input-sm w-full pl-8 bg-base-100 rounded-xl"
                  />
                </div>
              </div>

              {groupsLoading ? (
                <LottieLoader size={180} />
              ) : (
                <div className="space-y-2.5 lg:max-h-[540px] lg:overflow-y-auto lg:pr-1">
                  {filteredGroups.map((g) => (
                    <div
                      key={g._id}
                      className="bg-base-100 border border-base-content/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-base-content">{g.name}</span>
                          <span className="badge badge-ghost badge-xs">{g.groupCode}</span>
                        </div>
                        <p className="text-xs text-base-content/65 mt-0.5">
                          Members: {g.members?.length || 0}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <select
                          value={g.managerId || ''}
                          disabled={busyId === g._id}
                          onChange={(e) => handleChangeManager(g._id, e.target.value)}
                          className="select select-bordered select-sm w-48 sm:w-56 bg-base-200 rounded-lg"
                        >
                          {g.members?.map((m) => (
                            <option key={m.userId} value={m.userId}>
                              Manager: {m.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyId === g._id}
                          onClick={() => handleDeleteGroup(g._id, g.name)}
                          className="btn btn-xs btn-error btn-outline rounded-lg"
                        >
                          <FaTrash /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. FEEDBACK & SUPPORT */}
          {activeTab === 'feedback' && (
            <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-base-content">Feedback &amp; Support ({feedbacksData.length})</h2>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'open', label: 'Open' },
                    { key: 'in_progress', label: 'In Progress' },
                    { key: 'resolved', label: 'Resolved' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setFeedbackFilter(t.key);
                        setFeedbackPage(1);
                      }}
                      className={`btn btn-xs rounded-full ${
                        feedbackFilter === t.key ? 'btn-neutral' : 'btn-ghost border border-base-content/15'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                  <select
                    value={feedbackSort}
                    onChange={(e) => {
                      setFeedbackSort(e.target.value);
                      setFeedbackPage(1);
                    }}
                    className="select select-bordered select-xs bg-base-100 border-base-content/15 rounded-full px-3 font-medium focus:outline-none"
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="oldest">Sort: Oldest</option>
                    <option value="category">Sort: Category</option>
                  </select>
                </div>
              </div>

              {feedbacksLoading ? (
                <LottieLoader size={180} />
              ) : paginatedFeedbacks.length === 0 ? (
                <p className="text-sm text-base-content/60 py-8 text-center">No feedback items found.</p>
              ) : (
                <>
                <div className="space-y-3">
                  {paginatedFeedbacks.map((fb) => (
                    <div key={fb._id} className="bg-base-100 border border-base-content/10 rounded-xl p-4 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="badge badge-xs badge-ghost uppercase">{fb.category}</span>
                          <span className="font-bold text-base-content">{fb.subject}</span>
                          <span className="text-xs text-base-content/60">by {fb.userName} ({fb.userEmail})</span>
                        </div>
                        <select
                          value={fb.status}
                          disabled={busyId === fb._id}
                          onChange={(e) => handleUpdateFeedback(fb._id, e.target.value, replyDrafts[fb._id] ?? fb.adminReply)}
                          className="select select-bordered select-xs bg-base-200 rounded-lg w-36"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </div>
                      <p className="text-sm text-base-content/80">{fb.message}</p>
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={replyDrafts[fb._id] ?? fb.adminReply ?? ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [fb._id]: e.target.value }))}
                          placeholder="Write a reply to the user..."
                          className="input input-bordered input-xs flex-1 bg-base-200 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={busyId === fb._id}
                          onClick={() => handleUpdateFeedback(fb._id, fb.status, replyDrafts[fb._id] ?? fb.adminReply ?? '')}
                          className="btn btn-xs bg-[#3e5039] hover:bg-[#33422f] text-white border-0 rounded-lg"
                        >
                          Save Reply
                        </button>
                        <button
                          type="button"
                          disabled={busyId === fb._id}
                          onClick={() => handleDeleteFeedback(fb)}
                          className="btn btn-xs btn-error btn-outline rounded-lg"
                        >
                          <FaTrash /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {totalFeedbackPages > 1 && (
                  <div className="flex items-center justify-between pt-4 mt-2 border-t border-base-content/10">
                    <span className="text-xs font-medium text-base-content/65">
                      Showing page <strong className="text-base-content">{safeFeedbackPage}</strong> of <strong className="text-base-content">{totalFeedbackPages}</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeFeedbackPage <= 1}
                        onClick={() => setFeedbackPage((p) => Math.max(1, p - 1))}
                        className="btn btn-xs bg-base-100 border border-base-content/15 hover:bg-base-300 rounded-full px-3 disabled:opacity-40"
                      >
                        ← Prev
                      </button>
                      <button
                        type="button"
                        disabled={safeFeedbackPage >= totalFeedbackPages}
                        onClick={() => setFeedbackPage((p) => Math.min(totalFeedbackPages, p + 1))}
                        className="btn btn-xs bg-base-100 border border-base-content/15 hover:bg-base-300 rounded-full px-3 disabled:opacity-40"
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
                </>
              )}
            </div>
          )}

          {/* 5. SYSTEM */}
          {activeTab === 'system' && (
            <form onSubmit={handleSaveSystemConfig} className="space-y-4 w-full">
              <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FaBullhorn className="text-primary" />
                    <h3 className="font-bold text-base-content">Global Announcement</h3>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-primary toggle-sm"
                    checked={announcementEnabled}
                    onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                  />
                </div>
                <input
                  type="text"
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="e.g. Scheduled maintenance tonight at 12:00 AM..."
                  className="input input-bordered input-sm w-full bg-base-100 rounded-xl"
                />
              </div>

              <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FaTools className="text-warning" />
                    <h3 className="font-bold text-base-content">Maintenance Mode</h3>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-warning toggle-sm"
                    checked={maintenanceMode}
                    onChange={(e) => setMaintenanceMode(e.target.checked)}
                  />
                </div>
                <input
                  type="text"
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  placeholder="Maintenance message shown to users..."
                  className="input input-bordered input-sm w-full bg-base-100 rounded-xl"
                />
              </div>

              <div className="bg-base-200 border border-base-content/15 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-base-content">Global Feature Flags</h3>
                {[
                  { key: 'chatEnabled', label: 'Group Chat' },
                  { key: 'fineEnabled', label: 'Fine System' },
                  { key: 'costRequestEnabled', label: 'User Cost Requests' },
                ].map((flag) => (
                  <div key={flag.key} className="flex items-center justify-between py-1">
                    <span className="text-sm text-base-content/85">{flag.label}</span>
                    <input
                      type="checkbox"
                      className="toggle toggle-success toggle-sm"
                      checked={!!featureFlags[flag.key]}
                      onChange={(e) =>
                        setFeatureFlags((prev) => ({ ...prev, [flag.key]: e.target.checked }))
                      }
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingConfig}
                className="btn w-full rounded-xl font-bold bg-[#3e5039] hover:bg-[#33422f] text-white border-0"
              >
                {savingConfig ? <span className="loading loading-spinner loading-sm" /> : 'Save System Settings'}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};

export default SuperAdmin;
