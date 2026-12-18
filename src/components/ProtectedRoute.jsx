import { Navigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import LottieLoader from './LottieLoader';

const ProtectedRoute = ({ children, requireGroup = false, featureFlag = null }) => {
  const { currentUser, userData, loading, userDataLoading } = useAuth();
  const API_URL = import.meta.env.VITE_API_URL;

  const { data: systemConfig } = useQuery({
    queryKey: ['publicSystemConfig'],
    queryFn: async () => {
      const res = await axios.get(`${API_URL}/super-admin/public-config`);
      return res.data.config;
    },
    enabled: !!featureFlag,
    refetchInterval: 1000 * 30,
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-100">
        <LottieLoader size={270} text="Loading..." />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (requireGroup && userDataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-100">
        <LottieLoader size={270} text="Loading your group info..." />
      </div>
    );
  }

  // Check if user is in an ACTIVE group (not just has groupId)
  if (requireGroup && userData && (!userData.groupId || !userData.isActive)) {
    return <Navigate to="/group-setup" replace />;
  }

  if (featureFlag && systemConfig?.featureFlags?.[featureFlag] === false) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
