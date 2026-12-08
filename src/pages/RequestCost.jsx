import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import axios from 'axios';
import burgerToast from '../components/BurgerToast';
import LottieLoader from '../components/LottieLoader';
import { FaMoneyBillWave, FaShoppingCart, FaEdit, FaTrash, FaCheck, FaTimes, FaClock, FaInfoCircle } from 'react-icons/fa';

const RequestCost = () => {
  const { userData, getAuthHeaders } = useAuth();
  const queryClient = useQueryClient();
  const API_URL = import.meta.env.VITE_API_URL;
  const currentMonth = format(new Date(), 'yyyy-MM');
  const currentMonthLabel = format(new Date(), 'MMMM yyyy');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [statusFilter, setStatusFilter] = useState('pending');

  // Deposit form
  const [depositAmount, setDepositAmount] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [depositLoading, setDepositLoading] = useState(false);

  // Bazar form
  const [bazarAmount, setBazarAmount] = useState('');
  const [bazarDescription, setBazarDescription] = useState('');
  const [bazarLoading, setBazarLoading] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['myCostRequests', selectedMonth],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/cost-requests/my?month=${selectedMonth}`, { headers });
      return res.data;
    },
    enabled: !!userData?.groupId,
    refetchInterval: 1000 * 15,
  });

  const requests = data?.requests || [];
  const filteredRequests = statusFilter === 'all' ? requests : requests.filter((r) => r.status === statusFilter);
  const hasMealConfig = data?.hasMealConfig ?? false;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['myCostRequests'] });
  };

  const handleDepositRequest = async (e) => {
    e.preventDefault();
    setDepositLoading(true);
    try {
      const headers = await getAuthHeaders();
      await axios.post(
        `${API_URL}/cost-requests`,
        {
          type: 'deposit',
          amount: parseFloat(depositAmount),
          description: depositNote.trim(),
        },
        { headers }
      );
      burgerToast.success('Deposit request sent to manager');
      setDepositAmount('');
      setDepositNote('');
      invalidate();
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to send deposit request');
    } finally {
      setDepositLoading(false);
    }
  };

  const handleBazarRequest = async (e) => {
    e.preventDefault();
    setBazarLoading(true);
    try {
      const headers = await getAuthHeaders();
      await axios.post(
        `${API_URL}/cost-requests`,
        {
          type: 'bazar',
          amount: parseFloat(bazarAmount),
          description: bazarDescription.trim(),
        },
        { headers }
      );
      burgerToast.success('Bazar cost request sent to manager');
      setBazarAmount('');
      setBazarDescription('');
      invalidate();
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to send bazar request');
    } finally {
      setBazarLoading(false);
    }
  };

  const startEdit = (req) => {
    setEditingId(req._id);
    setEditAmount(String(req.amount));
    setEditDescription(req.description || '');
  };

  const handleSaveEdit = async (id) => {
    setActionLoadingId(id);
    try {
      const headers = await getAuthHeaders();
      await axios.put(
        `${API_URL}/cost-requests/${id}`,
        {
          amount: parseFloat(editAmount),
          description: editDescription.trim(),
        },
        { headers }
      );
      burgerToast.success('Request updated');
      setEditingId(null);
      invalidate();
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to update request');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCancelRequest = async (id) => {
    setActionLoadingId(id);
    try {
      const headers = await getAuthHeaders();
      await axios.delete(`${API_URL}/cost-requests/${id}`, { headers });
      burgerToast.success('Request cancelled');
      invalidate();
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to cancel request');
    } finally {
      setActionLoadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-100">
        <LottieLoader size={270} />
      </div>
    );
  }

  return (
    <div
      className="container mx-auto px-3.5 lg:px-5 py-[14px] lg:py-[22px] max-w-[1040px] space-y-6"
      style={{ paddingBottom: 'calc(88px + 24px + env(safe-area-inset-bottom, 0px))' }}
    >
      {/* Header */}
      <div className="bg-neutral rounded-[22px] p-[18px] lg:p-[24px_28px] shadow-lg flex items-center gap-4" style={{ color: 'var(--hs-on-strong)' }}>
        <div className="w-[50px] h-[50px] rounded-[15px] flex items-center justify-center shrink-0" style={{ background: 'rgba(255,255,255,.18)' }}>
          <FaMoneyBillWave className="text-[24px]" />
        </div>
        <div>
          <h1 className="text-[23px] lg:text-[28px] font-[800] leading-tight tracking-tight">Request Cost</h1>
          <p className="text-sm mt-0.5" style={{ opacity: 0.9 }}>
            Submit deposit or bazar requests for {currentMonthLabel}
          </p>
        </div>
      </div>

      {/* Two Cards Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Request Deposit Card */}
        <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-[22px]">
          <div className="grid gap-[16px]">
            <div className="flex items-center gap-3">
              <div
                className="w-[44px] h-[44px] rounded-[13px] flex items-center justify-center shrink-0"
                style={{ background: 'var(--hs-tile)' }}
              >
                <FaMoneyBillWave className="text-[20px] text-base-content" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-[19px] font-[700] text-base-content">Request Deposit</h3>
                <p className="text-[13.5px] text-base-content/70">Add money for yourself ({userData?.name})</p>
              </div>
            </div>

            <form onSubmit={handleDepositRequest} className="grid gap-[14px]">
              <div>
                <label className="block text-[14.5px] font-[600] text-base-content mb-2">
                  Amount (৳)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="e.g. 1000"
                  className="input input-bordered w-full bg-base-100 rounded-[12px]"
                />
              </div>

              <div>
                <label className="block text-[14.5px] font-[600] text-base-content mb-2">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="e.g. Sent via bKash"
                  className="input input-bordered w-full bg-base-100 rounded-[12px]"
                />
              </div>

              <button
                type="submit"
                disabled={depositLoading}
                className="btn btn-primary w-full rounded-[12px] font-[700]"
              >
                {depositLoading ? <span className="loading loading-spinner loading-sm" /> : 'Send Deposit Request'}
              </button>
            </form>
          </div>
        </div>

        {/* Request Bazar Card */}
        <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-[22px]">
          <div className="grid gap-[16px]">
            <div className="flex items-center gap-3">
              <div
                className="w-[44px] h-[44px] rounded-[13px] flex items-center justify-center shrink-0"
                style={{ background: 'var(--hs-tile)' }}
              >
                <FaShoppingCart className="text-[20px] text-base-content" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-[19px] font-[700] text-base-content">Request Bazar Cost</h3>
                <p className="text-[13.5px] text-base-content/70">Submit bazar expense for approval</p>
              </div>
            </div>

            {!hasMealConfig && (
              <div className="alert bg-warning/15 border border-warning/30 text-sm rounded-[12px] py-2.5 px-3">
                <FaInfoCircle className="text-warning shrink-0" />
                <span>
                  Meal configuration for {currentMonthLabel} is not set yet. You can only request deposits until the manager configures meals.
                </span>
              </div>
            )}

            <form onSubmit={handleBazarRequest} className="grid gap-[14px]">
              <div>
                <label className="block text-[14.5px] font-[600] text-base-content mb-2">
                  Amount (৳)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  disabled={!hasMealConfig}
                  value={bazarAmount}
                  onChange={(e) => setBazarAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="input input-bordered w-full bg-base-100 rounded-[12px] disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-[14.5px] font-[600] text-base-content mb-2">
                  Bazar Items / Description
                </label>
                <input
                  type="text"
                  required
                  disabled={!hasMealConfig}
                  value={bazarDescription}
                  onChange={(e) => setBazarDescription(e.target.value)}
                  placeholder="e.g. Rice, Chicken, Vegetables"
                  className="input input-bordered w-full bg-base-100 rounded-[12px] disabled:opacity-50"
                />
              </div>

              <button
                type="submit"
                disabled={bazarLoading || !hasMealConfig}
                className="btn btn-primary w-full rounded-[12px] font-[700]"
              >
                {bazarLoading ? <span className="loading loading-spinner loading-sm" /> : 'Send Bazar Request'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* My Requests List */}
      <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-[22px]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-[19px] font-[700] text-base-content">
            My Requests ({format(new Date(selectedMonth + '-01'), 'MMMM yyyy')})
          </h2>
          <input
            type="month"
            value={selectedMonth}
            max={currentMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className="input input-bordered input-sm bg-base-100 rounded-[10px] w-full sm:w-auto min-w-[190px] px-3"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 sm:gap-2 mb-4">
          {[
            { key: 'pending', label: 'Pending' },
            { key: 'approved', label: 'Approved' },
            { key: 'rejected', label: 'Rejected' },
            { key: 'all', label: 'All' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`btn btn-xs sm:btn-sm rounded-full px-2 sm:px-4 ${
                statusFilter === tab.key ? 'btn-neutral' : 'btn-ghost border border-base-content/15'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredRequests.length === 0 ? (
          <p className="text-sm text-base-content/60 py-6 text-center">
            No {statusFilter === 'all' ? '' : statusFilter} cost requests found for {format(new Date(selectedMonth + '-01'), 'MMMM yyyy')}.
          </p>
        ) : (
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {filteredRequests.map((req) => {
              const isEditing = editingId === req._id;
              const isBusy = actionLoadingId === req._id;

              return (
                <div
                  key={req._id}
                  className="bg-base-100 border border-base-content/10 rounded-[14px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="input input-bordered input-sm bg-base-200"
                        placeholder="Amount"
                      />
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="input input-bordered input-sm bg-base-200"
                        placeholder={req.type === 'bazar' ? 'Bazar description' : 'Note (optional)'}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`badge badge-sm font-semibold ${req.type === 'bazar' ? 'badge-secondary' : 'badge-primary'}`}>
                          {req.type === 'bazar' ? 'Bazar' : 'Deposit'}
                        </span>
                        <span className="font-bold text-base-content text-[16px]">৳{req.amount.toFixed(2)}</span>
                        <span
                          className={`badge badge-sm gap-1 ${
                            req.status === 'approved'
                              ? 'badge-success'
                              : req.status === 'rejected'
                              ? 'badge-error'
                              : 'badge-warning'
                          }`}
                        >
                          {req.status === 'pending' && <FaClock className="text-[10px]" />}
                          {req.status === 'approved' && <FaCheck className="text-[10px]" />}
                          {req.status === 'rejected' && <FaTimes className="text-[10px]" />}
                          {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                        </span>
                      </div>
                      {req.description && (
                        <p className="text-sm text-base-content/75">{req.description}</p>
                      )}
                      <p className="text-xs text-base-content/50">
                        {format(new Date(req.createdAt), 'dd MMM yyyy, hh:mm a')}
                      </p>
                    </div>
                  )}

                  {req.status === 'pending' && (
                    <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-base-content/10">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveEdit(req._id)}
                            className="btn btn-success btn-sm rounded-lg w-full sm:w-auto"
                          >
                            <FaCheck /> Save
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setEditingId(null)}
                            className="btn btn-ghost btn-sm rounded-lg w-full sm:w-auto"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(req)}
                            className="btn btn-ghost btn-sm border border-base-content/15 rounded-lg text-base-content/80 w-full sm:w-auto"
                            title="Edit request"
                          >
                            <FaEdit /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancelRequest(req._id)}
                            className="btn btn-error btn-sm btn-outline rounded-lg w-full sm:w-auto"
                            title="Cancel request"
                          >
                            <FaTrash /> Cancel
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default RequestCost;
