import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, differenceInDays, parseISO, subMonths, getDaysInMonth, startOfMonth, getDay } from 'date-fns';
import axios from 'axios';
import burgerToast from '../components/BurgerToast';
import LottieLoader from '../components/LottieLoader';
import { queryKeys, fetchGroup, fetchSchedule } from '../lib/queries';
import { FaCalendarCheck, FaSave, FaCalendarAlt, FaRegCalendarAlt, FaMagic, FaCopy, FaSyncAlt, FaCalendarDay, FaRedo } from 'react-icons/fa';
import PageTitle from '../components/Admin/PageTitle';
import MemberAvatar from '../components/Admin/MemberAvatar';
import StickySaveBar from '../components/Admin/StickySaveBar';

const formatDisplayDate = (value) => {
  if (!value) return '';
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
};

const DateField = ({ id, label, value, min, onChange }) => (
  <div className="min-w-0 max-w-full">
    <label htmlFor={id} className="block text-[13.5px] sm:text-[13px] font-[600] text-base-content/80 mb-1.5">
      {label}
    </label>
    <div
      className="relative w-full min-w-0 rounded-xl border-[1.5px] bg-base-200 focus-within:ring-3"
      style={{
        borderColor: 'var(--ad-line)',
        '--tw-ring-color': 'color-mix(in oklab, var(--color-neutral) 28%, transparent)',
      }}
    >
      <div className="flex items-center gap-2 w-full min-h-[46px] px-[12px] py-[11px] pointer-events-none">
        <span className={`text-[15px] truncate ${value ? 'text-base-content' : 'text-base-content/40'}`}>
          {value ? formatDisplayDate(value) : 'dd/mm/yyyy'}
        </span>
        <FaRegCalendarAlt className="ml-auto text-base-content/55 shrink-0 text-[15px]" />
      </div>
      <input
        id={id}
        type="date"
        value={value || ''}
        min={min}
        onChange={onChange}
        className="absolute inset-0 w-full h-full cursor-pointer opacity-[0.01] text-[16px] bg-transparent border-0 p-0 m-0"
      />
    </div>
  </div>
);

const AdminBazar = () => {
  const [scheduleMonth, setScheduleMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [ranges, setRanges] = useState({});
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [mode, setMode] = useState('range'); // 'range' | 'auto' | 'specific' | 'weekly'
  const [daysPerMember, setDaysPerMember] = useState(5);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [specificDatesMap, setSpecificDatesMap] = useState({}); // { 'YYYY-MM-DD': userId }
  const [weekdayMap, setWeekdayMap] = useState({}); // { 0..6: userId }

  const { userData, getAuthHeaders } = useAuth();
  const queryClient = useQueryClient();

  const API_URL = import.meta.env.VITE_API_URL;

  const { data: group, isLoading: groupLoading } = useQuery({
    queryKey: queryKeys.group(),
    queryFn: () => fetchGroup(getAuthHeaders),
    enabled: !!userData?.groupId,
    refetchInterval: 1000 * 15,
  });

  const { data: existingSchedule } = useQuery({
    queryKey: queryKeys.schedule(scheduleMonth),
    queryFn: () => fetchSchedule(getAuthHeaders, scheduleMonth),
    enabled: !!group,
    refetchInterval: 1000 * 10, // Auto-refresh every 10 seconds
  });

  const prevMonthStr = format(subMonths(new Date(scheduleMonth + '-01'), 1), 'yyyy-MM');
  const { data: prevSchedule } = useQuery({
    queryKey: queryKeys.schedule(prevMonthStr),
    queryFn: () => fetchSchedule(getAuthHeaders, prevMonthStr),
    enabled: !!group,
  });

  useEffect(() => {
    if (existingSchedule?.ranges?.length) {
      const prefilled = {};
      existingSchedule.ranges.forEach(r => {
        prefilled[r.userId] = {
          fromDate: format(new Date(r.fromDate), 'yyyy-MM-dd'),
          toDate: format(new Date(r.toDate), 'yyyy-MM-dd'),
        };
      });
      setRanges(prefilled);
    } else {
      setRanges({});
    }
  }, [existingSchedule, scheduleMonth]);

  const activeMembers = group?.members?.filter(m => m.status === 'active') || [];
  const assignedCount = activeMembers.filter(m => ranges[m.userId]?.fromDate && ranges[m.userId]?.toDate).length;
  const totalCount = activeMembers.length;

  const handleRangeChange = (userId, field, value) => {
    setRanges(prev => ({ ...prev, [userId]: { ...prev[userId], [field]: value } }));
  };

  const totalDaysInMonth = getDaysInMonth(new Date(scheduleMonth + '-01'));
  const padDay = (d) => `${scheduleMonth}-${String(d).padStart(2, '0')}`;

  const handleAutoSplit = () => {
    if (!activeMembers.length) return;
    const perMember = Math.max(1, Number(daysPerMember) || 5);
    const nextRanges = {};
    let day = 1;
    let idx = 0;
    while (day <= totalDaysInMonth && idx < activeMembers.length) {
      const m = activeMembers[idx];
      const endDay = Math.min(totalDaysInMonth, day + perMember - 1);
      nextRanges[m.userId] = {
        fromDate: padDay(day),
        toDate: padDay(endDay),
      };
      day = endDay + 1;
      idx++;
    }
    setRanges(nextRanges);
    setMode('range');
    burgerToast.success('Auto-split generated! Review and click Save.');
  };

  const handleCopyOrRotateLastMonth = (rotate = false) => {
    if (!prevSchedule?.ranges?.length) {
      burgerToast.error('No schedule found in previous month');
      return;
    }
    const prevRanges = prevSchedule.ranges;
    const nextRanges = {};
    prevRanges.forEach((r, i) => {
      const targetMember = rotate
        ? prevRanges[(i + 1) % prevRanges.length]
        : r;
      const fromDay = Math.min(totalDaysInMonth, new Date(r.fromDate).getUTCDate());
      const toDay = Math.min(totalDaysInMonth, new Date(r.toDate).getUTCDate());
      nextRanges[targetMember.userId] = {
        fromDate: padDay(fromDay),
        toDate: padDay(Math.max(fromDay, toDay)),
      };
    });
    setRanges(nextRanges);
    setMode('range');
    burgerToast.success(rotate ? 'Rotated from last month!' : 'Copied from last month!');
  };

  const toggleSpecificDate = (dateStr) => {
    if (!selectedMemberId) {
      burgerToast.error('Please select a member first');
      return;
    }
    setSpecificDatesMap((prev) => {
      const next = { ...prev };
      if (next[dateStr] === selectedMemberId) {
        delete next[dateStr];
      } else {
        next[dateStr] = selectedMemberId;
      }
      return next;
    });
  };

  const handleSaveSchedule = async () => {
    let payload = [];

    if (mode === 'specific') {
      payload = Object.entries(specificDatesMap).map(([dateStr, userId]) => ({
        userId,
        fromDate: dateStr,
        toDate: dateStr,
      }));
      if (!payload.length) {
        burgerToast.error('Please select at least one date on the calendar');
        return;
      }
    } else if (mode === 'weekly') {
      for (let d = 1; d <= totalDaysInMonth; d++) {
        const dateStr = padDay(d);
        const dow = getDay(new Date(dateStr + 'T00:00:00'));
        const userId = weekdayMap[dow];
        if (userId) {
          payload.push({ userId, fromDate: dateStr, toDate: dateStr });
        }
      }
      if (!payload.length) {
        burgerToast.error('Please assign at least one weekday to a member');
        return;
      }
    } else {
      const filled = activeMembers.filter(m => ranges[m.userId]?.fromDate && ranges[m.userId]?.toDate);
      if (!filled.length) {
        burgerToast.error('Please set at least one member range');
        return;
      }
      for (const m of filled) {
        if (ranges[m.userId].toDate < ranges[m.userId].fromDate) {
          burgerToast.error(`${m.name}: End date must be after start date`);
          return;
        }
      }
      payload = filled.map(m => ({
        userId: m.userId,
        fromDate: ranges[m.userId].fromDate,
        toDate: ranges[m.userId].toDate,
      }));
    }

    setSavingSchedule(true);
    try {
      const headers = await getAuthHeaders();
      await axios.post(`${API_URL}/bazar-schedule`, { 
        month: scheduleMonth, 
        ranges: payload 
      }, { headers });
      burgerToast.success('Schedule saved');
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule(scheduleMonth) });
    } catch (error) {
      burgerToast.error(error.response?.data?.error || 'Failed to save schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  if (groupLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-100">
        <LottieLoader size={270} />
      </div>
    );
  }

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 820);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 820);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="container mx-auto px-3.5 lg:px-5 py-[14px] lg:py-[22px] max-w-[1040px]" style={{ paddingBottom: 'calc(168px + env(safe-area-inset-bottom, 0px))' }}>
      <PageTitle 
        icon={FaCalendarCheck}
        title="Set Bazar Schedule"
        subtitle="Assign bazar duty date ranges to members"
      />

      {/* Select Month + Copy/Rotate from Last Month */}
      <div className="mb-[18px] flex flex-col sm:flex-row sm:items-end justify-between gap-3 max-w-full">
        <div>
          <label htmlFor="schedule-month" className="block text-[14.5px] font-[600] text-base-content mb-2">
            Select Month
          </label>
          <input
            id="schedule-month"
            type="month"
            className="block w-full max-w-[13.75rem] min-w-0 px-[14px] py-[12px] rounded-xl border-[1.5px] bg-base-200 text-base-content cursor-pointer focus:outline-none focus:ring-3"
            style={{ 
              borderColor: 'var(--ad-line)',
              '--tw-ring-color': 'color-mix(in oklab, var(--color-neutral) 28%, transparent)'
            }}
            value={scheduleMonth}
            onChange={e => setScheduleMonth(e.target.value)}
          />
        </div>

        {prevSchedule?.ranges?.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleCopyOrRotateLastMonth(false)}
              className="btn btn-sm rounded-xl bg-base-200 border border-base-content/15 hover:bg-base-300"
            >
              <FaCopy className="text-xs" /> Copy Last Month
            </button>
            <button
              type="button"
              onClick={() => handleCopyOrRotateLastMonth(true)}
              className="btn btn-sm rounded-xl bg-base-200 border border-base-content/15 hover:bg-base-300"
            >
              <FaSyncAlt className="text-xs" /> Rotate Order
            </button>
          </div>
        )}
      </div>

      {/* Mode Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
        {[
          { key: 'range', label: 'Date Range', icon: FaCalendarAlt },
          { key: 'auto', label: 'Auto-Split', icon: FaMagic },
          { key: 'specific', label: 'Specific Dates', icon: FaCalendarDay },
          { key: 'weekly', label: 'Weekly Rotation', icon: FaRedo },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setMode(t.key)}
              className={`btn btn-sm rounded-xl gap-2 ${
                mode === t.key ? 'btn-neutral' : 'bg-base-200 border border-base-content/15 text-base-content/80'
              }`}
            >
              <Icon className="text-xs" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Auto-Split Panel */}
      {mode === 'auto' && (
        <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-5 mb-6 space-y-4">
          <div>
            <h3 className="text-[17px] font-[700] text-base-content">Auto-Split Full Month</h3>
            <p className="text-xs text-base-content/70 mt-0.5">
              Automatically divide {totalDaysInMonth} days among {activeMembers.length} active members starting from Day 1.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-base-content/80 mb-1.5">
                Days per Member
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={daysPerMember}
                onChange={(e) => setDaysPerMember(e.target.value)}
                className="input input-bordered input-sm bg-base-100 rounded-xl w-36"
              />
            </div>
            <button
              type="button"
              onClick={handleAutoSplit}
              className="btn btn-primary btn-sm rounded-xl gap-2"
            >
              <FaMagic /> Generate Schedule
            </button>
          </div>
        </div>
      )}

      {/* Specific Dates Panel */}
      {mode === 'specific' && (
        <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-5 mb-6 space-y-4">
          <div>
            <h3 className="text-[17px] font-[700] text-base-content">Specific Dates</h3>
            <p className="text-xs text-base-content/70 mt-0.5">
              Select a member, then tap any dates on the calendar to assign them.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {activeMembers.map((m) => (
              <button
                key={m.userId}
                type="button"
                onClick={() => setSelectedMemberId(m.userId)}
                className={`btn btn-sm rounded-full ${
                  selectedMemberId === m.userId ? 'btn-primary' : 'bg-base-100 border border-base-content/15'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-[11px] font-bold text-base-content/60 py-1">{d}</div>
            ))}
            {Array.from({ length: getDay(startOfMonth(new Date(scheduleMonth + '-01'))) }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: totalDaysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateStr = padDay(dayNum);
              const assignedId = specificDatesMap[dateStr];
              const assignedMember = activeMembers.find((m) => m.userId === assignedId);
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => toggleSpecificDate(dateStr)}
                  className={`p-1.5 sm:p-2 rounded-xl border text-center transition-all ${
                    assignedId
                      ? 'bg-primary text-primary-content border-primary font-bold'
                      : 'bg-base-100 border-base-content/10 hover:border-base-content/30'
                  }`}
                >
                  <div className="text-xs sm:text-sm">{dayNum}</div>
                  {assignedMember && (
                    <div className="text-[9px] truncate opacity-90">{assignedMember.name.split(' ')[0]}</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Weekly Rotation Panel */}
      {mode === 'weekly' && (
        <div className="bg-base-200 border border-base-content/15 rounded-[18px] p-5 mb-6 space-y-4">
          <div>
            <h3 className="text-[17px] font-[700] text-base-content">Weekly Day-Based Rotation</h3>
            <p className="text-xs text-base-content/70 mt-0.5">
              Assign a member to each day of the week for the entire month.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((dayName, dow) => (
              <div key={dayName} className="bg-base-100 border border-base-content/10 rounded-xl p-3">
                <label className="block text-xs font-bold text-base-content/80 mb-1.5">{dayName}</label>
                <select
                  value={weekdayMap[dow] || ''}
                  onChange={(e) => setWeekdayMap((prev) => ({ ...prev, [dow]: e.target.value }))}
                  className="select select-bordered select-sm w-full bg-base-200 rounded-lg"
                >
                  <option value="">-- Unassigned --</option>
                  {activeMembers.map((m) => (
                    <option key={m.userId} value={m.userId}>{m.name}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Member Cards Grid (Date Range Mode) */}
      {mode === 'range' && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[14px] mb-[22px]">
        {[...activeMembers].sort((a, b) => {
          const aDate = ranges[a.userId]?.fromDate || '';
          const bDate = ranges[b.userId]?.fromDate || '';
          if (!aDate && !bDate) return 0;
          if (!aDate) return 1;
          if (!bDate) return -1;
          return aDate.localeCompare(bDate);
        }).map((member) => {
          const hasRange = ranges[member.userId]?.fromDate && ranges[member.userId]?.toDate;
          const isCurrentUser = member.userId === userData?.uid;
          let dayCount = 0;
          if (hasRange) {
            try {
              const from = parseISO(ranges[member.userId].fromDate);
              const to = parseISO(ranges[member.userId].toDate);
              dayCount = differenceInDays(to, from) + 1;
            } catch {}
          }

          return (
            <div 
              key={member.userId} 
              className="bg-base-200 border rounded-[18px] p-[16px_18px] min-w-0 overflow-hidden"
              style={{ 
                borderColor: isCurrentUser ? 'var(--color-neutral)' : 'var(--ad-line)',
                borderWidth: isCurrentUser ? '1.5px' : '1px'
              }}
            >
              <div className="grid gap-[14px] min-w-0">
                {/* Top Row: Avatar + Name + Status */}
                <div className="flex items-start sm:items-center gap-3">
                  <MemberAvatar 
                    photoURL={member.photoURL}
                    name={member.name}
                    isYou={isCurrentUser}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-[700] text-[15px] sm:text-base text-base-content break-words">{member.name}</span>
                      {hasRange && (
                        <span 
                          className="text-[11px] font-[700] rounded-full px-[10px] py-[3px]"
                          style={{ 
                            background: 'var(--color-neutral)',
                            color: 'var(--ad-on-strong)'
                          }}
                        >
                          set
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] sm:text-[13px] text-base-content/70 break-all">{member.email}</p>
                  </div>
                </div>

                {/* Date Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px] min-w-0">
                  <DateField
                    id={`from-${member.userId}`}
                    label="From Date"
                    value={ranges[member.userId]?.fromDate || ''}
                    onChange={e => handleRangeChange(member.userId, 'fromDate', e.target.value)}
                  />
                  <DateField
                    id={`to-${member.userId}`}
                    label="To Date"
                    value={ranges[member.userId]?.toDate || ''}
                    min={ranges[member.userId]?.fromDate || ''}
                    onChange={e => handleRangeChange(member.userId, 'toDate', e.target.value)}
                  />
                </div>

                {/* Day Count Display */}
                {hasRange && dayCount > 0 && (
                  <div 
                    className="rounded-xl px-3 py-2 flex items-center gap-2"
                    style={{ background: 'var(--ad-tile)' }}
                  >
                    <FaCalendarAlt className="text-base-content shrink-0" />
                    <span className="text-[13px] font-[600] text-base-content">
                      {dayCount} day{dayCount !== 1 ? 's' : ''} of bazar duty
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Sticky Save Bar */}
      <StickySaveBar 
        mobile={isMobile}
        statusContent={
          <div>
            <p className="text-[13px] text-base-content/70 mb-1.5">
              {assignedCount} of {totalCount} members assigned
            </p>
            <div 
              className="h-2 rounded-full overflow-hidden"
              style={{ background: 'var(--ad-line)' }}
            >
              <div 
                className="h-full transition-all duration-300"
                style={{ 
                  width: `${totalCount > 0 ? (assignedCount / totalCount) * 100 : 0}%`,
                  background: 'var(--color-neutral)'
                }}
              />
            </div>
          </div>
        }
        button={
          <button
            onClick={handleSaveSchedule}
            disabled={savingSchedule}
            className="w-full px-5 py-3 rounded-xl text-[15px] font-[700] flex items-center justify-center gap-2 transition-all disabled:cursor-not-allowed disabled:opacity-50 hover:brightness-110"
            style={{
              background: savingSchedule ? 'var(--ad-tile)' : 'var(--color-neutral)',
              color: savingSchedule ? 'var(--color-base-content)' : 'var(--ad-on-strong)'
            }}
          >
            {savingSchedule ? (
              <>
                <span className="loading loading-spinner loading-sm" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <FaSave />
                Save Schedule ({assignedCount}/{totalCount} set)
              </>
            )}
          </button>
        }
      />
    </div>
  );
};

export default AdminBazar;
