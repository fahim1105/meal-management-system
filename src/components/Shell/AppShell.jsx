import { useAuth } from '../../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, fetchGroup, fetchFines, fetchJoinRequests } from '../../lib/queries';
import { format } from 'date-fns';
import axios from 'axios';
import DesktopNav from './DesktopNav';
import MobileDock from './MobileDock';
import MobileHeader from './MobileHeader';
import RightDrawer from './RightDrawer';
import { useState, useEffect } from 'react';
import { Outlet } from 'react-router';
import Swal from 'sweetalert2';
import LottieLoader from '../LottieLoader';
import ChatModal from '../Chat/ChatModal';

const AppShell = () => {
  const { currentUser, userData, userDataLoading, loading: authLoading, getAuthHeaders } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatModalOpen, setChatModalOpen] = useState(false);

  // Listen for drawer open event from HomeDashboard
  useEffect(() => {
    const handleOpenDrawer = () => setDrawerOpen(true);
    window.addEventListener('openDrawer', handleOpenDrawer);
    const chatEnabled = systemConfig?.featureFlags?.chatEnabled !== false;
  const fineEnabled = systemConfig?.featureFlags?.fineEnabled !== false;
  const costRequestEnabled = systemConfig?.featureFlags?.costRequestEnabled !== false;

  return () => window.removeEventListener('openDrawer', handleOpenDrawer);
  }, []);

  // Fetch group data when user has an active group
  const { data: group } = useQuery({
    queryKey: queryKeys.group(),
    queryFn: () => fetchGroup(getAuthHeaders),
    enabled: !!userData?.groupId && !!userData?.isActive && !!currentUser,
    refetchInterval: 15000,
  });

  // Logged-out users should not wait on profile fetch
  const isLoading = authLoading || (!!currentUser && userDataLoading);
  const isLoggedIn = !!currentUser;
  const hasGroup = !!userData?.groupId && !!userData?.isActive;
  const isManager = group?.managerId === userData?.uid;

  // Shell states:
  // A: Logged out (!isLoggedIn)
  // B: Logged in, no group (isLoggedIn && !hasGroup)
  // C: Logged in + in group (isLoggedIn && hasGroup)

  // Shell states:
  // A: Logged out (!isLoggedIn)
  // B: Logged in, no group (isLoggedIn && !hasGroup)
  // C: Logged in + in group (isLoggedIn && hasGroup)
  const shellState = !isLoggedIn ? 'A' : !hasGroup ? 'B' : 'C';
  const currentMonth = format(new Date(), 'yyyy-MM');
  const API_URL = import.meta.env.VITE_API_URL;

  const { data: pendingCostData } = useQuery({
    queryKey: ['pendingCostRequests'],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/cost-requests/pending`, { headers });
      return res.data.requests || [];
    },
    enabled: !isLoading && shellState === 'C' && isManager,
    refetchInterval: 1000 * 15,
  });

  const { data: fineData } = useQuery({
    queryKey: queryKeys.fines(currentMonth),
    queryFn: () => fetchFines(getAuthHeaders, currentMonth),
    enabled: !isLoading && shellState === 'C' && isManager && group?.fineEnabled !== false,
    refetchInterval: 1000 * 15,
  });

  const { data: joinRequestsData } = useQuery({
    queryKey: queryKeys.joinRequests('pending'),
    queryFn: () => fetchJoinRequests(getAuthHeaders, 'pending'),
    enabled: !isLoading && shellState === 'C' && isManager,
    refetchInterval: 1000 * 15,
  });

  const { data: systemConfig } = useQuery({
    queryKey: ['publicSystemConfig'],
    queryFn: async () => {
      const res = await axios.get(`${API_URL}/super-admin/public-config`);
      return res.data.config;
    },
    refetchInterval: 1000 * 30,
  });

  useEffect(() => {
    if (!systemConfig?.announcementEnabled || !systemConfig?.announcementText) return;
    const text = systemConfig.announcementText;
    const seenInSession = sessionStorage.getItem('seenGlobalAnnouncement');
    if (seenInSession === text) return;

    sessionStorage.setItem('seenGlobalAnnouncement', text);
    const isDark = document.documentElement.classList.contains('dark');
    Swal.fire({
      title: 'Announcement',
      text,
      icon: 'info',
      confirmButtonText: 'Got it',
      confirmButtonColor: '#3e5039',
      background: isDark ? '#242e23' : '#ffffff',
      color: isDark ? '#ede8d5' : '#1f2920',
    });
  }, [systemConfig?.announcementEnabled, systemConfig?.announcementText]);

  // Show lightweight skeleton while loading to prevent flash
  if (isLoading) {
    const chatEnabled = systemConfig?.featureFlags?.chatEnabled !== false;
  const fineEnabled = systemConfig?.featureFlags?.fineEnabled !== false;
  const costRequestEnabled = systemConfig?.featureFlags?.costRequestEnabled !== false;

  return (
      <div className="min-h-screen flex items-center justify-center bg-base-100">
        <LottieLoader size={200} text="Loading..." />
      </div>
    );
  }

  const pendingMembersCount = isManager ? (joinRequestsData?.requests?.length || 0) : 0;
  const pendingCostsCount = isManager ? (pendingCostData?.length || 0) : 0;
  const pendingFinesCount = isManager && group?.fineEnabled !== false ? (fineData?.pending?.length || 0) : 0;
  const hasPendingNotifications = pendingMembersCount + pendingCostsCount + pendingFinesCount > 0;

  if (userData?.isBanned) {
    const chatEnabled = systemConfig?.featureFlags?.chatEnabled !== false;
  const fineEnabled = systemConfig?.featureFlags?.fineEnabled !== false;
  const costRequestEnabled = systemConfig?.featureFlags?.costRequestEnabled !== false;

  return (
      <div className="min-h-screen flex items-center justify-center bg-base-100 p-6 text-center">
        <div className="max-w-md bg-base-200 border border-error/30 rounded-2xl p-6 space-y-2">
          <h2 className="text-xl font-bold text-error">Account Suspended</h2>
          <p className="text-sm text-base-content/75">
            Your account has been suspended by the administrator.
          </p>
        </div>
      </div>
    );
  }

  if (systemConfig?.maintenanceMode && userData?.role !== 'super_admin') {
    const chatEnabled = systemConfig?.featureFlags?.chatEnabled !== false;
  const fineEnabled = systemConfig?.featureFlags?.fineEnabled !== false;
  const costRequestEnabled = systemConfig?.featureFlags?.costRequestEnabled !== false;

  return (
      <div className="min-h-screen flex items-center justify-center bg-base-100 p-6 text-center">
        <div className="max-w-md bg-base-200 border border-warning/30 rounded-2xl p-6 space-y-2">
          <h2 className="text-xl font-bold text-warning">Under Maintenance</h2>
          <p className="text-sm text-base-content/75">
            {systemConfig.maintenanceMessage || 'We are currently performing scheduled maintenance.'}
          </p>
        </div>
      </div>
    );
  }

  const chatEnabled = systemConfig?.featureFlags?.chatEnabled !== false;
  const fineEnabled = systemConfig?.featureFlags?.fineEnabled !== false;
  const costRequestEnabled = systemConfig?.featureFlags?.costRequestEnabled !== false;

  return (
    <div className="min-h-screen bg-base-100 text-base-content">
      {/* Desktop Nav (>= 821px) */}
      <DesktopNav 
        state={shellState}
        userData={userData}
        group={group}
        isManager={isManager}
        onOpenDrawer={() => setDrawerOpen(true)}
        hasPendingNotifications={hasPendingNotifications}
      />

      {/* Mobile Header (< 821px, states B and C) */}
      {shellState !== 'A' && (
        <MobileHeader
          state={shellState}
          userData={userData}
          group={group}
          onOpenDrawer={() => setDrawerOpen(true)}
          hasPendingNotifications={hasPendingNotifications}
        />
      )}

      {/* Main content */}
      <main className={shellState !== 'A' ? 'pb-[calc(70px+24px+env(safe-area-inset-bottom))] lg:pb-0' : ''}>
        <Outlet />
      </main>

      {/* Mobile Dock (< 821px) */}
      <MobileDock 
        state={shellState} 
        userData={userData}
        onChatClick={() => setChatModalOpen(true)}
        hasUnreadMessages={false} // TODO: Implement unread tracking
        chatEnabled={chatEnabled}
      />

      {/* Mobile Chat Modal (state C only) */}
      {shellState === 'C' && chatEnabled && (
        <ChatModal
          isOpen={chatModalOpen}
          onClose={() => setChatModalOpen(false)}
          groupId={group?._id}
          isManager={isManager}
          groupMembers={group?.members || []}
        />
      )}

      {/* Right Drawer — full menu in a group, profile-only before joining */}
      {shellState !== 'A' && (
        <RightDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          userData={userData}
          group={group}
          isManager={isManager}
          limited={shellState === 'B'}
          pendingMembersCount={pendingMembersCount}
          pendingCostsCount={pendingCostsCount}
          pendingFinesCount={pendingFinesCount}
          fineEnabled={fineEnabled}
          costRequestEnabled={costRequestEnabled}
        />
      )}
    </div>
  );
};

export default AppShell;
