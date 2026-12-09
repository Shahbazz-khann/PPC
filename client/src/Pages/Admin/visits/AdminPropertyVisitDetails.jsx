import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Clock3,
  Edit3,
  ExternalLink,
  Home,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  X
} from 'lucide-react';
import PropHouse from '../../../assets/prop_house.png';
import { resolveMediaUrl } from '../../../Services/Api';
import {
  getAdminVisitById,
  updateAdminVisitRemarks,
  completeAdminVisit,
  rescheduleAdminVisit
} from '../../../Services/admin.services';

const formatDate = (isoOrDateStr) => {
  if (!isoOrDateStr) return '--';
  try {
    const d = new Date(isoOrDateStr);
    if (isNaN(d.getTime())) return isoOrDateStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return isoOrDateStr;
  }
};

const getVisitStatusBadge = (status) => {
  switch (status) {
    case 'Completed':
      return {
        bg: 'bg-[#EAF3EE] text-[#1E5631] border-[#1E5631]/20',
        dot: 'bg-[#1E5631]'
      };
    case 'Scheduled':
      return {
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-600'
      };
    case 'Overdue':
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-600'
      };
    case 'Cancelled':
      return {
        bg: 'bg-gray-100 text-gray-700 border-gray-200',
        dot: 'bg-gray-400'
      };
    default:
      return {
        bg: 'bg-[#FFF4E5] text-[#B8860B] border-[#B8860B]/20',
        dot: 'bg-[#B8860B]'
      };
  }
};

const AdminPropertyVisitDetails = () => {
  const { visitId } = useParams();
  const routeLocation = useLocation();
  const initialVisit = routeLocation.state?.visit || null;

  const [visit, setVisit] = useState(initialVisit);
  const [loading, setLoading] = useState(!initialVisit);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Editable PPC Representative Findings
  const [isEditingRemarks, setIsEditingRemarks] = useState(false);
  const [editedRemarks, setEditedRemarks] = useState(initialVisit?.employee_remarks || '');
  const [savingRemarks, setSavingRemarks] = useState(false);

  // Action Modals
  const [actionLoading, setActionLoading] = useState(false);
  const [completeModal, setCompleteModal] = useState({
    isOpen: false,
    actualDate: '',
    actualTime: '',
    employeeRemarks: ''
  });
  const [rescheduleModal, setRescheduleModal] = useState({
    isOpen: false,
    newDate: '',
    newTime: '',
    reason: ''
  });

  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchVisitDetails = useCallback(async ({ silent = false } = {}) => {
    if (!visitId || !/^[1-9]\d*$/.test(String(visitId).trim())) {
      setError('Invalid visit ID.');
      setLoading(false);
      return;
    }

    if (silent) {
      setRefreshing(true);
    } else if (!initialVisit) {
      setLoading(true);
    }
    setError('');

    try {
      const res = await getAdminVisitById(String(visitId).trim());
      if (res?.success && res?.data) {
        setVisit(res.data);
        setEditedRemarks(res.data.employee_remarks || '');
      } else if (!initialVisit) {
        setError(res?.message || 'Unable to load visit details.');
      }
    } catch (err) {
      if (!initialVisit) {
        setError(err?.message || 'Unable to load visit details.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [visitId]);

  useEffect(() => {
    fetchVisitDetails();
  }, [fetchVisitDetails]);

  const handleSaveFindings = async () => {
    if (!visit) return;
    setSavingRemarks(true);
    try {
      const res = await updateAdminVisitRemarks(visit.id, { remarks: editedRemarks });
      if (res?.success && res?.data) {
        setVisit(res.data);
        setIsEditingRemarks(false);
        showToast('PPC Representative findings updated successfully!');
      } else {
        showToast(res?.message || 'Failed to update findings');
      }
    } catch (err) {
      console.error('Error updating findings:', err);
      showToast(err?.response?.data?.message || err?.message || 'Failed to update findings');
    } finally {
      setSavingRemarks(false);
    }
  };

  const handleSaveComplete = async () => {
    if (!visit) return;
    setActionLoading(true);
    try {
      const actDate = completeModal.actualDate || new Date().toISOString().split('T')[0];
      const actTime = completeModal.actualTime || '11:30 AM';
      const remarks =
        completeModal.employeeRemarks?.trim() || 'Visit conducted successfully. Property condition verified.';

      const res = await completeAdminVisit(visit.id, {
        actualDate: actDate,
        actualTime: actTime,
        remarks
      });

      if (res?.success) {
        if (res.data) {
          setVisit(res.data);
          setEditedRemarks(res.data.employee_remarks || remarks);
        } else {
          await fetchVisitDetails({ silent: true });
        }
        setCompleteModal({ isOpen: false, actualDate: '', actualTime: '', employeeRemarks: '' });
        showToast(`Visit ${visit.formatted_id} marked as Completed.`);
      } else {
        showToast(res?.message || 'Failed to complete visit');
      }
    } catch (err) {
      console.error('Error completing visit:', err);
      showToast(err?.response?.data?.message || err?.message || 'Failed to record completion');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveReschedule = async () => {
    if (!visit || !rescheduleModal.newDate) {
      showToast('Please specify a new date.');
      return;
    }
    setActionLoading(true);
    try {
      const newDate = rescheduleModal.newDate;
      const newTime = rescheduleModal.newTime || '11:00 AM';
      const reason = rescheduleModal.reason?.trim() || 'Rescheduled per customer request.';

      const res = await rescheduleAdminVisit(visit.id, {
        newDate,
        newTime,
        reason
      });

      if (res?.success) {
        if (res.data) {
          setVisit(res.data);
        } else {
          await fetchVisitDetails({ silent: true });
        }
        setRescheduleModal({ isOpen: false, newDate: '', newTime: '', reason: '' });
        showToast(`Visit ${visit.formatted_id} rescheduled to ${formatDate(newDate)}.`);
      } else {
        showToast(res?.message || 'Failed to reschedule visit');
      }
    } catch (err) {
      console.error('Error rescheduling visit:', err);
      showToast(err?.response?.data?.message || err?.message || 'Failed to reschedule visit');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full bg-[#FAF8F3] min-h-screen flex flex-col items-center justify-center font-sans">
        <Loader2 className="animate-spin text-[#B8860B] mb-4" size={40} />
        <h3 className="text-xl font-serif font-bold text-[#1a2b25]">Loading visit details...</h3>
        <p className="text-sm font-medium text-gray-500 mt-2">Please wait</p>
      </div>
    );
  }

  if (error || !visit) {
    return (
      <div className="w-full bg-[#FAF8F3] min-h-screen flex flex-col items-center justify-center p-4 font-sans">
        <div className="bg-white rounded-[24px] shadow-sm border border-rose-100 p-8 sm:p-12 flex flex-col items-center justify-center max-w-lg w-full text-center">
          <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center text-rose-500 mb-6">
            <AlertCircle size={32} />
          </div>
          <h3 className="text-xl font-serif font-bold text-[#1a2b25] mb-3">Visit Not Found</h3>
          <p className="text-sm font-medium text-rose-600 mb-8">
            {error || 'The requested property visit record could not be loaded.'}
          </p>
          <div className="flex gap-4">
            <Link
              to="/admin/property-visits"
              className="px-6 py-2.5 bg-gray-100 text-gray-700 text-sm font-bold rounded-xl shadow-sm hover:bg-gray-200 transition-colors"
            >
              Return to Visits
            </Link>
            <button
              type="button"
              onClick={() => fetchVisitDetails()}
              className="px-6 py-2.5 bg-[#1a2b25] text-white text-sm font-bold rounded-xl shadow-sm hover:bg-[#2c4232] transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const badge = getVisitStatusBadge(visit.status);
  const isCompleted = visit.status === 'Completed' || Boolean(visit.visit_actual_date);
  const isCancelled = visit.status === 'Cancelled';
  const formattedId = visit.formatted_id || `VST-${String(visit.id).padStart(3, '0')}`;

  return (
    <div className="w-full bg-[#FAF8F3] min-h-screen pb-16 font-sans text-gray-800">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-[#1a2b25] text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-amber-500/30 animate-bounce">
          <Sparkles className="w-5 h-5 text-[#C59B27]" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Breadcrumb & Refresh */}
      <div className="pt-6 px-4 sm:px-8 lg:px-12 xl:px-4 max-w-[1400px] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center text-sm font-semibold text-gray-500 gap-2">
            <Link to="/admin/dashboard" className="hover:text-gray-900 transition-colors">
              Admin Dashboard
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <Link to="/admin/property-visits" className="hover:text-gray-900 transition-colors">
              Property Visits
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-[#1a2b25]">{formattedId}</span>
          </div>

          <button
            type="button"
            onClick={() => fetchVisitDetails({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#1a2b25] px-3.5 py-1.5 rounded-full bg-white border border-gray-200 shadow-2xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-8 lg:px-12 xl:px-4 max-w-[1400px] mx-auto space-y-6">
        {/* HERO HEADER CARD */}
        <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 p-5 sm:p-7 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="flex items-start gap-5 w-full">
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center shrink-0 border ${
                isCompleted
                  ? 'bg-[#eaf1ec] border-[#1E5631]/20 text-[#1E5631]'
                  : 'bg-[#faf7f2] border-[#B8860B]/20 text-[#B8860B]'
              }`}
            >
              {isCompleted ? <CheckCircle2 size={34} /> : <Clock size={34} />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="text-sm font-bold text-gray-500 tracking-wide uppercase font-mono">
                  {formattedId}
                </span>
                <span
                  className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-full shadow-2xs border flex items-center gap-1.5 ${badge.bg}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                  {visit.status}
                </span>
                {visit.formatted_request_id && (
                  <span className="px-3 py-1 bg-gray-100 text-gray-600 text-[11px] font-bold uppercase tracking-wider rounded-full border border-gray-200">
                    {visit.formatted_request_id}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#1a2b25]">
                Viewing Inspection Appointment
              </h1>
              {visit.created_at && (
                <p className="text-xs text-gray-500 mt-1.5">
                  Created {formatDate(visit.created_at)}
                  {visit.created_by_name ? ` by ${visit.created_by_name}` : ''}
                </p>
              )}
            </div>
          </div>

          {/* Admin Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto justify-start lg:justify-end">
            {!isCompleted && !isCancelled && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRescheduleModal({
                      isOpen: true,
                      newDate: visit.visit_scheduled_date || '',
                      newTime: visit.visit_scheduled_time || '11:00 AM',
                      reason: ''
                    })
                  }
                  className="px-5 py-2.5 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-xs sm:text-sm font-bold text-[#1a2b25] transition-colors flex items-center gap-1.5"
                >
                  <Clock3 size={16} className="text-[#B8860B]" />
                  Reschedule
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCompleteModal({
                      isOpen: true,
                      actualDate: new Date().toISOString().split('T')[0],
                      actualTime: '11:30 AM',
                      employeeRemarks: visit.employee_remarks || ''
                    })
                  }
                  className="px-6 py-2.5 rounded-full bg-[#1a2b25] hover:bg-[#2c4232] text-white text-xs sm:text-sm font-bold transition-colors shadow-sm flex items-center gap-2"
                >
                  <CheckCircle2 size={16} className="text-[#C59B27]" />
                  Complete Visit
                </button>
              </>
            )}
          </div>
        </div>

        {/* MAIN 2+1 GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT 2 COLUMNS - Schedule & Remarks */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Schedule vs Actual */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center gap-2">
                <Calendar size={20} className="text-[#B8860B]" />
                <h3 className="text-lg font-serif font-bold text-[#1a2b25]">Visit Schedule</h3>
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Scheduled Slot */}
                <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100 relative">
                  <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white flex items-center justify-center text-gray-400 shadow-sm">
                    <Clock size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                    Scheduled Slot
                  </h4>
                  <div className="space-y-1">
                    <div className="text-2xl font-bold text-[#1a2b25]">
                      {formatDate(visit.visit_scheduled_date)}
                    </div>
                    <div className="text-sm font-semibold text-[#B8860B]">
                      {visit.visit_scheduled_time || '11:00 AM'}
                    </div>
                  </div>
                </div>

                {/* Actual Conducted */}
                <div
                  className={`rounded-2xl p-6 border relative ${
                    visit.visit_actual_date
                      ? 'bg-[#f6f9f7] border-[#1E5631]/20'
                      : 'bg-white border-dashed border-gray-200'
                  }`}
                >
                  <div
                    className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center shadow-sm ${
                      visit.visit_actual_date ? 'bg-white text-[#1E5631]' : 'bg-gray-50 text-gray-300'
                    }`}
                  >
                    {visit.visit_actual_date ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                  </div>
                  <h4
                    className={`text-xs font-bold uppercase tracking-wider mb-4 ${
                      visit.visit_actual_date ? 'text-[#1E5631]/70' : 'text-gray-400'
                    }`}
                  >
                    Actual Conducted
                  </h4>

                  {visit.visit_actual_date ? (
                    <div className="space-y-1">
                      <div className="text-2xl font-bold text-[#1E5631]">
                        {formatDate(visit.visit_actual_date)}
                      </div>
                      <div className="text-sm font-semibold text-[#1E5631]/80">
                        {visit.visit_actual_time || '11:30 AM'}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col h-[52px] justify-center">
                      <span className="text-sm font-medium text-gray-500 italic">
                        Visit pending conduct
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. PPC Representative Findings (Editable by Super Admin) */}
            <div className="bg-[#fafcfb] rounded-[20px] shadow-sm border border-[#1E5631]/10 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#1E5631]/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={20} className="text-[#1E5631]" />
                  <h3 className="text-lg font-serif font-bold text-[#1a2b25]">
                    PPC Representative Findings
                  </h3>
                </div>

                {!isEditingRemarks ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditedRemarks(visit.employee_remarks || '');
                      setIsEditingRemarks(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8860B] hover:text-[#1a2b25] transition-colors"
                  >
                    <Edit3 size={14} />
                    {visit.employee_remarks ? 'Edit Findings' : '+ Add Findings'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingRemarks(false)}
                    className="text-xs font-semibold text-gray-500 hover:text-gray-700"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="p-5 sm:p-6">
                {isEditingRemarks ? (
                  <div className="space-y-3">
                    <textarea
                      rows={4}
                      value={editedRemarks}
                      onChange={(e) => setEditedRemarks(e.target.value)}
                      placeholder="Write PPC Representative inspection observations, property status, client feedback, or findings..."
                      className="w-full border border-gray-200 rounded-xl p-3.5 text-sm bg-white focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsEditingRemarks(false)}
                        className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingRemarks}
                        onClick={handleSaveFindings}
                        className="px-5 py-2 rounded-xl bg-[#1a2b25] hover:bg-[#253c34] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                      >
                        {savingRemarks && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <Save size={13} />
                        {savingRemarks ? 'Saving...' : 'Save Findings'}
                      </button>
                    </div>
                  </div>
                ) : visit.employee_remarks ? (
                  <p className="text-[15px] font-medium text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {visit.employee_remarks}
                  </p>
                ) : (
                  <p className="text-sm font-medium text-gray-500 italic">
                    No inspection findings recorded yet. Click &quot;+ Add Findings&quot; to write notes.
                  </p>
                )}
              </div>
            </div>

            {/* 3. Visitor Customer Remarks */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center gap-2">
                <MessageSquare size={20} className="text-[#B8860B]" />
                <h3 className="text-lg font-serif font-bold text-[#1a2b25]">
                  Customer / Visitor Remarks
                </h3>
              </div>
              <div className="p-5 sm:p-6">
                {visit.visitor_remarks ? (
                  <p className="text-[15px] font-medium text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {visit.visitor_remarks}
                  </p>
                ) : (
                  <div className="bg-gray-50 rounded-xl p-6 text-center border border-gray-100">
                    <p className="text-sm font-semibold text-gray-500 italic">
                      Visitor has not submitted feedback yet.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT 1 COLUMN - Field Officer, Visitor Customer & Target Property */}
          <div className="space-y-6">
            {/* Assigned PPC Field Officer */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center gap-2">
                <UserCheck size={18} className="text-[#B8860B]" />
                <h3 className="text-[15px] font-serif font-bold text-[#1a2b25]">
                  Assigned PPC Field Officer
                </h3>
              </div>
              <div className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#eaf1ec] text-[#1E5631] font-bold text-lg flex items-center justify-center shrink-0 shadow-sm border border-white ring-2 ring-gray-50">
                  {visit.employee_name?.charAt(0) || <Briefcase size={18} />}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-gray-800 truncate">
                    {visit.employee_name || 'Unassigned'}
                  </h4>
                  <p className="text-xs font-medium text-gray-500 truncate">
                    {visit.employee_designation || 'Field Operations Officer'}
                  </p>
                  {visit.employee_mobile && (
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                      <Phone size={11} className="text-[#B8860B]" />
                      {visit.employee_mobile}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Visitor Customer Profile */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <User size={18} className="text-[#B8860B]" />
                  <h3 className="text-[15px] font-serif font-bold text-[#1a2b25]">
                    Visitor Customer Profile
                  </h3>
                </div>
                {visit.visitor_customer_id && (
                  <Link
                    to={`/admin/customers/${visit.visitor_customer_id}`}
                    className="text-xs font-bold text-[#B8860B] hover:text-[#1a2b25] inline-flex items-center gap-1"
                  >
                    Profile <ExternalLink size={12} />
                  </Link>
                )}
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#1a2b25] text-[#C59B27] flex items-center justify-center font-bold text-sm shrink-0">
                    {visit.customer_name?.charAt(0) || 'C'}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-gray-900 truncate">
                      {visit.customer_name || 'Customer'}
                    </h4>
                    <p className="text-xs text-gray-500">Customer ID: #{visit.visitor_customer_id}</p>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-gray-100 text-xs">
                  <a
                    href={visit.customer_mobile ? `tel:${visit.customer_mobile}` : undefined}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-100 font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                  >
                    <Phone size={14} className="text-emerald-600 shrink-0" />
                    <span>{visit.customer_mobile || 'No Mobile'}</span>
                  </a>
                  <a
                    href={visit.customer_email ? `mailto:${visit.customer_email}` : undefined}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-100 font-semibold text-gray-700 hover:bg-gray-100 transition-colors truncate"
                  >
                    <Mail size={14} className="text-blue-600 shrink-0" />
                    <span className="truncate">{visit.customer_email || 'No Email'}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Related Target Property */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden flex flex-col">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Home size={18} className="text-[#B8860B]" />
                  <h3 className="text-[15px] font-serif font-bold text-[#1a2b25]">Target Property</h3>
                </div>
                {visit.formatted_property_id && (
                  <span className="text-xs font-mono font-bold text-[#B8860B]">
                    {visit.formatted_property_id}
                  </span>
                )}
              </div>

              <div className="flex-1 flex flex-col">
                <div className="relative h-48 w-full bg-gray-100">
                  <img
                    src={resolveMediaUrl(visit.property_image) || PropHouse}
                    alt={visit.property_title || 'Property'}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = PropHouse;
                    }}
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="grid grid-cols-2 gap-y-4 gap-x-3 mb-6 text-sm">
                    <div className="col-span-2">
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                        Property Title
                      </span>
                      <span className="font-bold text-gray-800 line-clamp-2">
                        {visit.property_title || 'Unknown Property'}
                      </span>
                    </div>

                    <div className="col-span-2">
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                        Location
                      </span>
                      <span className="font-semibold text-gray-600 flex items-center gap-1">
                        <MapPin size={12} className="text-[#B8860B] shrink-0" />
                        {[visit.society, visit.city].filter(Boolean).join(', ') || '--'}
                      </span>
                    </div>

                    {visit.property_type && (
                      <div>
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          Type
                        </span>
                        <span className="font-semibold text-gray-700">{visit.property_type}</span>
                      </div>
                    )}

                    {(visit.property_size || visit.demand_amount) && (
                      <div>
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          {visit.property_size ? 'Size' : 'Demand'}
                        </span>
                        <span className="font-semibold text-gray-700">
                          {visit.property_size
                            ? `${visit.property_size} ${visit.property_size_uom || ''}`.trim()
                            : `PKR ${visit.demand_amount}`}
                        </span>
                      </div>
                    )}

                    {visit.property_size && visit.demand_amount && (
                      <div className="col-span-2">
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          Asking Demand
                        </span>
                        <span className="font-bold text-emerald-700">PKR {visit.demand_amount}</span>
                      </div>
                    )}
                  </div>

                  {visit.property_id && (
                    <div className="mt-auto pt-2">
                      <Link
                        to={`/admin/properties/${visit.property_id}`}
                        className="w-full flex items-center justify-center gap-2 py-3 border border-gray-200 text-[#1a2b25] rounded-xl font-bold text-sm hover:bg-gray-50 transition-colors"
                      >
                        View Property Details
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* COMPLETE VISIT MODAL */}
      {completeModal.isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] max-w-lg w-full p-6 shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Record Visit Completion</h3>
                  <span className="text-xs text-gray-500">
                    {formattedId} • {visit.customer_name}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCompleteModal({ isOpen: false, actualDate: '', actualTime: '', employeeRemarks: '' })
                }
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    Actual Date Conducted
                  </label>
                  <input
                    type="date"
                    value={completeModal.actualDate}
                    onChange={(e) => setCompleteModal({ ...completeModal, actualDate: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    Actual Time
                  </label>
                  <input
                    type="text"
                    value={completeModal.actualTime}
                    onChange={(e) => setCompleteModal({ ...completeModal, actualTime: e.target.value })}
                    placeholder="e.g. 11:30 AM"
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1.5">
                  PPC Field Officer Inspection Findings
                </label>
                <textarea
                  rows={4}
                  value={completeModal.employeeRemarks}
                  onChange={(e) => setCompleteModal({ ...completeModal, employeeRemarks: e.target.value })}
                  placeholder="Record property condition, client satisfaction level, buyer interest, defects noted, and next steps..."
                  className="w-full border border-gray-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setCompleteModal({ isOpen: false, actualDate: '', actualTime: '', employeeRemarks: '' })
                }
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleSaveComplete}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
              >
                {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {actionLoading ? 'Saving...' : 'Save & Mark Completed'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESCHEDULE VISIT MODAL */}
      {rescheduleModal.isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] max-w-lg w-full p-6 shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center">
                  <Clock3 className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Reschedule Property Visit</h3>
                  <span className="text-xs text-gray-500">
                    {formattedId} • {visit.customer_name}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleModal({ isOpen: false, newDate: '', newTime: '', reason: '' })}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    New Visit Date
                  </label>
                  <input
                    type="date"
                    value={rescheduleModal.newDate}
                    onChange={(e) => setRescheduleModal({ ...rescheduleModal, newDate: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">
                    New Time Slot
                  </label>
                  <input
                    type="text"
                    value={rescheduleModal.newTime}
                    onChange={(e) => setRescheduleModal({ ...rescheduleModal, newTime: e.target.value })}
                    placeholder="e.g. 03:00 PM"
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1.5">
                  Reason for Rescheduling
                </label>
                <textarea
                  rows={3}
                  value={rescheduleModal.reason}
                  onChange={(e) => setRescheduleModal({ ...rescheduleModal, reason: e.target.value })}
                  placeholder="Client unavailable, weather delay, seller access requested change..."
                  className="w-full border border-gray-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRescheduleModal({ isOpen: false, newDate: '', newTime: '', reason: '' })}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleSaveReschedule}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
              >
                {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {actionLoading ? 'Rescheduling...' : 'Confirm Reschedule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPropertyVisitDetails;
