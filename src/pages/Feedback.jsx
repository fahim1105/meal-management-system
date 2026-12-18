import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import axios from 'axios';
import Swal from 'sweetalert2';
import burgerToast from '../components/BurgerToast';
import LottieLoader from '../components/LottieLoader';
import { FaBug, FaLightbulb, FaCommentDots, FaPaperPlane, FaReply, FaEdit, FaTrash, FaCheck } from 'react-icons/fa';

const Feedback = () => {
  const { userData, getAuthHeaders } = useAuth();
  const queryClient = useQueryClient();
  const API_URL = import.meta.env.VITE_API_URL;

  const [category, setCategory] = useState('bug');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editSubject, setEditSubject] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [busyId, setBusyId] = useState(null);

  const { data: feedbacks = [], isLoading } = useQuery({
    queryKey: ['myFeedbacks'],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${API_URL}/feedback/my`, { headers });
      return res.data.feedbacks || [];
    },
    enabled: !!userData,
    refetchInterval: 1000 * 10,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      await axios.post(`${API_URL}/feedback`, { category, subject, message }, { headers });
      burgerToast.success('Thank you! Your feedback has been sent.');
      setSubject('');
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['myFeedbacks'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (id) => {
    setBusyId(id);
    try {
      const headers = await getAuthHeaders();
      await axios.put(
        `${API_URL}/feedback/${id}`,
        { subject: editSubject, message: editMessage },
        { headers }
      );
      burgerToast.success('Feedback updated');
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['myFeedbacks'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to update feedback');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (fb) => {
    const result = await Swal.fire({
      title: 'Delete feedback?',
      text: `Delete "${fb.subject}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      customClass: {
        popup: 'swal-logout-popup',
        title: 'swal-logout-title',
        htmlContainer: 'swal-logout-html',
        icon: 'swal-logout-icon',
        confirmButton: 'swal-logout-confirm',
        cancelButton: 'swal-logout-cancel',
        actions: 'swal2-actions',
      },
    });
    if (!result.isConfirmed) return;

    setBusyId(fb._id);
    try {
      const headers = await getAuthHeaders();
      await axios.delete(`${API_URL}/feedback/${fb._id}`, { headers });
      burgerToast.success('Feedback deleted');
      queryClient.invalidateQueries({ queryKey: ['myFeedbacks'] });
    } catch (err) {
      burgerToast.error(err.response?.data?.error || 'Failed to delete feedback');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="container mx-auto px-3.5 lg:px-5 py-4 max-w-[1120px] space-y-6"
      style={{ paddingBottom: 'calc(88px + 24px + env(safe-area-inset-bottom, 0px))' }}
    >
      {/* Header */}
      <div
        className="bg-neutral rounded-[22px] p-[18px] lg:p-[24px_28px] shadow-lg flex items-center gap-4"
        style={{ color: 'var(--hs-on-strong)' }}
      >
        <div
          className="w-[50px] h-[50px] rounded-[15px] flex items-center justify-center shrink-0"
          style={{ background: 'rgba(255,255,255,.18)' }}
        >
          <FaCommentDots className="text-[24px]" />
        </div>
        <div>
          <h1 className="text-[23px] lg:text-[28px] font-[800] leading-tight tracking-tight">Feedback &amp; Bug Report</h1>
          <p className="text-sm mt-0.5" style={{ opacity: 0.9 }}>
            Report issues or share ideas directly with the Super Admin
          </p>
        </div>
      </div>

      {/* Submit Form */}
      <form onSubmit={handleSubmit} className="bg-base-200 border border-base-content/15 rounded-[18px] p-5 space-y-4">
        <div>
          <label className="block text-sm font-semibold text-base-content mb-2">Category</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'bug', label: 'Bug Report', icon: FaBug },
              { key: 'feature', label: 'Feature Idea', icon: FaLightbulb },
              { key: 'general', label: 'General', icon: FaCommentDots },
            ].map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className={`btn btn-sm rounded-xl gap-1.5 ${
                    category === cat.key ? 'btn-neutral' : 'bg-base-100 border border-base-content/15 text-base-content/80'
                  }`}
                >
                  <Icon className="text-xs" />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-base-content mb-1.5">Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of the issue or idea..."
            className="input input-bordered w-full bg-base-100 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-base-content mb-1.5">Details</label>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe what happened or what you'd like to see..."
            className="textarea textarea-bordered w-full bg-base-100 rounded-xl"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn w-full rounded-xl font-bold bg-[#3e5039] hover:bg-[#33422f] text-white border-0 gap-2"
        >
          {submitting ? <span className="loading loading-spinner loading-sm" /> : <><FaPaperPlane /> Submit Feedback</>}
        </button>
      </form>

      {/* Previous Submissions */}
      <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-5 space-y-3">
        <h2 className="text-lg font-bold text-base-content">My Submissions ({feedbacks.length})</h2>
        {isLoading ? (
          <LottieLoader size={160} />
        ) : feedbacks.length === 0 ? (
          <p className="text-sm text-base-content/60 py-6 text-center">You haven&apos;t submitted any feedback yet.</p>
        ) : (
          <div className="space-y-3 h-[360px] overflow-y-auto pr-1">
            {feedbacks.map((fb) => {
              const isEditing = editingId === fb._id;
              const isBusy = busyId === fb._id;
              return (
              <div key={fb._id} className="bg-base-100 border border-base-content/10 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="badge badge-sm badge-ghost uppercase">{fb.category}</span>
                    {!isEditing && <span className="font-bold text-base-content">{fb.subject}</span>}
                  </div>
                  <span
                    className={`badge badge-sm ${
                      fb.status === 'resolved'
                        ? 'badge-success'
                        : fb.status === 'in_progress'
                        ? 'badge-info'
                        : 'badge-warning'
                    }`}
                  >
                    {fb.status === 'in_progress' ? 'In Progress' : fb.status.charAt(0).toUpperCase() + fb.status.slice(1)}
                  </span>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="input input-bordered input-sm w-full bg-base-200 rounded-lg"
                      placeholder="Subject"
                    />
                    <textarea
                      rows={3}
                      value={editMessage}
                      onChange={(e) => setEditMessage(e.target.value)}
                      className="textarea textarea-bordered textarea-sm w-full bg-base-200 rounded-lg"
                      placeholder="Details"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveEdit(fb._id)}
                        className="btn btn-xs btn-success rounded-lg gap-1"
                      >
                        <FaCheck /> Save
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setEditingId(null)}
                        className="btn btn-xs btn-ghost rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-base-content/80">{fb.message}</p>
                )}

                {fb.adminReply && (
                  <div className="bg-base-200 border border-base-content/10 rounded-lg p-3 text-sm flex items-start gap-2">
                    <FaReply className="text-primary mt-1 shrink-0 text-xs" />
                    <div>
                      <span className="font-semibold text-xs text-primary block">Super Admin Reply:</span>
                      <span className="text-base-content/85">{fb.adminReply}</span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-xs text-base-content/50">
                    {format(new Date(fb.createdAt), 'dd MMM yyyy, hh:mm a')}
                  </p>
                  {fb.status === 'open' && !isEditing && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingId(fb._id);
                          setEditSubject(fb.subject);
                          setEditMessage(fb.message);
                        }}
                        className="btn btn-xs btn-ghost border border-base-content/15 rounded-lg"
                      >
                        <FaEdit /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(fb)}
                        className="btn btn-xs btn-error btn-outline rounded-lg"
                      >
                        <FaTrash /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Feedback;
