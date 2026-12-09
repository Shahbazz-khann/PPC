import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Home,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Printer,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck
} from 'lucide-react';
import { CHECKLIST_STATUS_MAP } from './mockAdminInspections';
import PropHouse from '../../../assets/prop_house.png';
import { resolveMediaUrl } from '../../../Services/Api';
import {
  getAdminInspectionById,
  updateAdminInspectionFindings,
  updateAdminInspectionChecklistItem,
  completeAdminInspection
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

const getInspectionStatusBadge = (status) => {
  switch (status) {
    case 'Verified':
      return {
        bg: 'bg-[#EAF3EE] text-[#1E5631] border-[#1E5631]/20',
        dot: 'bg-[#1E5631]',
        label: 'Verified / Passed'
      };
    case 'Issues Flagged':
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-600',
        label: 'Issues Flagged'
      };
    case 'Scheduled':
      return {
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-600',
        label: 'Scheduled'
      };
    case 'In Progress':
      return {
        bg: 'bg-[#FFF4E5] text-[#B8860B] border-[#B8860B]/20',
        dot: 'bg-[#B8860B]',
        label: 'In Progress'
      };
    default:
      return {
        bg: 'bg-gray-100 text-gray-700 border-gray-200',
        dot: 'bg-gray-400',
        label: status || 'Unknown'
      };
  }
};

const AdminInspectionReportDetails = () => {
  const { inspectionId } = useParams();
  const routeLocation = useLocation();
  const initialInspection = routeLocation.state?.inspection || null;

  const [inspection, setInspection] = useState(initialInspection);
  const [loading, setLoading] = useState(!initialInspection);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Editable Executive Findings
  const [isEditingFindings, setIsEditingFindings] = useState(false);
  const [editedFindings, setEditedFindings] = useState(initialInspection?.inspection_findings || '');
  const [isSavingFindings, setIsSavingFindings] = useState(false);

  // Editable Checklist Item
  const [editingChecklistId, setEditingChecklistId] = useState(null);
  const [editChecklistCategory, setEditChecklistCategory] = useState('');
  const [editChecklistTitle, setEditChecklistTitle] = useState('');
  const [editChecklistStatus, setEditChecklistStatus] = useState(1);
  const [editChecklistRemarks, setEditChecklistRemarks] = useState('');
  const [isSavingChecklist, setIsSavingChecklist] = useState(false);
  const [isCompletingInspection, setIsCompletingInspection] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchInspectionDetails = useCallback(async ({ silent = false } = {}) => {
    if (!inspectionId || !/^[1-9]\d*$/.test(String(inspectionId).trim())) {
      setError('Invalid inspection report ID.');
      setLoading(false);
      return;
    }

    if (silent) {
      setRefreshing(true);
    } else if (!initialInspection) {
      setLoading(true);
    }
    setError('');

    try {
      const res = await getAdminInspectionById(String(inspectionId).trim());
      if (res && res.data) {
        setInspection(res.data);
        setEditedFindings(res.data.inspection_findings || '');
      } else if (!initialInspection) {
        setError(res?.message || 'Unable to load inspection report.');
      }
    } catch (err) {
      if (!initialInspection) {
        setError(err?.message || 'Unable to load inspection report.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [inspectionId]);

  useEffect(() => {
    fetchInspectionDetails();
  }, [fetchInspectionDetails]);

  const handleSaveFindings = async () => {
    if (!inspection) return;
    setIsSavingFindings(true);
    try {
      const res = await updateAdminInspectionFindings(inspection.id, {
        findings: editedFindings
      });
      const updated = res?.data || {
        ...inspection,
        inspection_findings: editedFindings
      };
      setInspection(updated);
      setIsEditingFindings(false);
      showToast('Inspection findings updated successfully!');
    } catch (err) {
      console.error('Error updating findings:', err);
      setInspection((prev) => ({ ...prev, inspection_findings: editedFindings }));
      setIsEditingFindings(false);
      showToast('Inspection findings updated locally.');
    } finally {
      setIsSavingFindings(false);
    }
  };

  const handleStartEditChecklist = (ch) => {
    setEditingChecklistId(ch.id);
    setEditChecklistCategory(ch.category || '');
    setEditChecklistTitle(ch.item_title || '');
    setEditChecklistStatus(Number(ch.status_id) || 4);
    setEditChecklistRemarks(ch.remarks || '');
  };

  const handleCancelEditChecklist = () => {
    setEditingChecklistId(null);
  };

  const handleSaveChecklistItem = async (detailId) => {
    if (!inspection) return;
    if (!editChecklistTitle.trim()) {
      showToast('Checklist item title cannot be empty.');
      return;
    }
    setIsSavingChecklist(true);
    try {
      const res = await updateAdminInspectionChecklistItem(inspection.id, detailId, {
        category: editChecklistCategory.trim(),
        item_title: editChecklistTitle.trim(),
        status_id: editChecklistStatus,
        remarks: editChecklistRemarks
      });

      const updatedList = (inspection.checklist || []).map((item) => {
        if (String(item.id) === String(detailId)) {
          return (
            res?.data || {
              ...item,
              category: editChecklistCategory.trim() || item.category,
              item_title: editChecklistTitle.trim(),
              status_id: editChecklistStatus,
              remarks: editChecklistRemarks,
              status_label:
                editChecklistStatus === 1
                  ? 'Verified'
                  : editChecklistStatus === 2
                    ? 'Not Verified'
                    : editChecklistStatus === 3
                      ? 'Partially Verified'
                      : 'Not Applicable'
            }
          );
        }
        return item;
      });

      setInspection((prev) => ({
        ...prev,
        checklist: updatedList
      }));

      setEditingChecklistId(null);
      showToast('Checklist item updated successfully!');

      const freshParent = await getAdminInspectionById(inspection.id);
      if (freshParent?.data) {
        setInspection(freshParent.data);
      }
    } catch (err) {
      console.error('Error updating checklist item:', err);
      showToast('Failed to update checklist item.');
    } finally {
      setIsSavingChecklist(false);
    }
  };

  const handleCompleteInspection = async () => {
    if (!inspection) return;
    setIsCompletingInspection(true);
    try {
      const res = await completeAdminInspection(inspection.id);
      if (res?.success && res?.data) {
        setInspection(res.data);
        showToast('Inspection marked as completed!');
      } else {
        showToast(res?.message || 'Failed to mark inspection as completed.');
      }
    } catch (err) {
      console.error('Error completing inspection:', err);
      showToast(err?.response?.data?.message || err?.message || 'Failed to complete inspection.');
    } finally {
      setIsCompletingInspection(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full bg-[#FAF8F3] min-h-screen flex flex-col items-center justify-center font-sans">
        <Loader2 className="animate-spin text-[#B8860B] mb-4" size={40} />
        <h3 className="text-xl font-serif font-bold text-[#1a2b25]">Loading inspection report...</h3>
        <p className="text-sm font-medium text-gray-500 mt-2">Fetching engineering checklist & findings</p>
      </div>
    );
  }

  if (error || !inspection) {
    return (
      <div className="w-full bg-[#FAF8F3] min-h-screen flex flex-col items-center justify-center p-4 font-sans">
        <div className="bg-white rounded-[24px] shadow-sm border border-rose-100 p-8 sm:p-12 flex flex-col items-center justify-center max-w-lg w-full text-center">
          <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center text-rose-500 mb-6">
            <AlertCircle size={32} />
          </div>
          <h3 className="text-xl font-serif font-bold text-[#1a2b25] mb-3">Inspection Report Not Found</h3>
          <p className="text-sm font-medium text-rose-600 mb-8">
            {error || 'The requested inspection report could not be located.'}
          </p>
          <div className="flex gap-4">
            <Link
              to="/admin/inspection-reports"
              className="px-6 py-2.5 bg-gray-100 text-gray-700 text-sm font-bold rounded-xl shadow-sm hover:bg-gray-200 transition-colors"
            >
              Return to Reports
            </Link>
            <button
              type="button"
              onClick={() => fetchInspectionDetails()}
              className="px-6 py-2.5 bg-[#1a2b25] text-white text-sm font-bold rounded-xl shadow-sm hover:bg-[#2c4232] transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const badge = getInspectionStatusBadge(inspection.status);
  const formattedId = inspection.formatted_id || `INS-${String(inspection.id).padStart(3, '0')}`;
  const isCompleted = Boolean(inspection.inspection_actual_date);
  const displayDate = isCompleted ? inspection.inspection_actual_date : inspection.inspection_scheduled_date;

  return (
    <div className="w-full bg-[#FAF8F3] min-h-screen pb-16 font-sans text-gray-800">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-[#1a2b25] text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-amber-500/30 animate-bounce print:hidden">
          <Sparkles className="w-5 h-5 text-[#C59B27]" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Breadcrumb & Refresh */}
      <div className="pt-6 px-4 sm:px-8 lg:px-12 xl:px-4 max-w-[1400px] mx-auto print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center text-sm font-semibold text-gray-500 gap-2">
            <Link to="/admin/dashboard" className="hover:text-gray-900 transition-colors">
              Admin Dashboard
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <Link to="/admin/inspection-reports" className="hover:text-gray-900 transition-colors">
              Inspection Reports
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-[#1a2b25]">{formattedId}</span>
          </div>

          <button
            type="button"
            onClick={() => fetchInspectionDetails({ silent: true })}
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
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center shrink-0 border bg-[#fafcfb] border-[#1E5631]/20 text-[#1E5631]">
              <FileText size={34} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="text-sm font-bold text-gray-500 tracking-wide uppercase font-mono">
                  {formattedId}
                </span>
                <span
                  className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-full border flex items-center gap-1.5 ${badge.bg}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                  {inspection.status}
                </span>
                {inspection.formatted_property_id && (
                  <span className="px-3 py-1 bg-[#FAF8F3] text-[#B8860B] text-[11px] font-bold uppercase tracking-wider rounded-full border border-[#e4d7be] font-mono">
                    {inspection.formatted_property_id}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#1a2b25] mb-1.5">
                Property Inspection Report
              </h1>

              <p className="text-xs sm:text-sm font-semibold text-gray-600 flex flex-wrap items-center gap-2">
                <Calendar size={14} className="text-gray-400" /> {formatDate(displayDate)}
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 mx-0.5" />
                <Home size={14} className="text-gray-400" /> {inspection.property_title || 'Property'}
              </p>
            </div>
          </div>

          {/* Admin Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto justify-start lg:justify-end print:hidden">
            {!inspection.inspection_actual_date && (
              <button
                type="button"
                disabled={isCompletingInspection}
                onClick={handleCompleteInspection}
                className="px-6 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold transition-colors shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isCompletingInspection ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                {isCompletingInspection ? 'Completing...' : 'Mark Completed'}
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="px-6 py-2.5 rounded-full bg-[#1a2b25] hover:bg-[#2c4232] text-white text-xs sm:text-sm font-bold transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
            >
              <Printer size={16} className="text-[#C59B27]" />
              Print Inspection Report
            </button>
          </div>
        </div>

        {/* MAIN 2+1 GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT 2 COLUMNS - Audit Schedule, Findings & Engineering Checklist */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Schedule vs Conducted Timings */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar size={20} className="text-[#B8860B]" />
                  <h3 className="text-lg font-serif font-bold text-[#1a2b25]">
                    Inspection Audit Schedule
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-gray-500">
                  GPS: {inspection.gps_coordinates || '33.7294° N, 73.0551° E'}
                </span>
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100 relative">
                  <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white flex items-center justify-center text-gray-400 shadow-sm">
                    <Clock size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                    Scheduled Audit Slot
                  </h4>
                  <div className="space-y-1">
                    <div className="text-2xl font-bold text-[#1a2b25]">
                      {formatDate(inspection.inspection_scheduled_date)}
                    </div>
                    <div className="text-sm font-semibold text-[#B8860B]">
                      {inspection.inspection_scheduled_time || '11:00 AM'}
                    </div>
                  </div>
                </div>

                <div
                  className={`rounded-2xl p-6 border relative ${
                    inspection.inspection_actual_date
                      ? 'bg-[#f6f9f7] border-[#1E5631]/20'
                      : 'bg-white border-dashed border-gray-200'
                  }`}
                >
                  <div
                    className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center shadow-sm ${
                      inspection.inspection_actual_date
                        ? 'bg-white text-[#1E5631]'
                        : 'bg-gray-50 text-gray-300'
                    }`}
                  >
                    {inspection.inspection_actual_date ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <Clock size={16} />
                    )}
                  </div>
                  <h4
                    className={`text-xs font-bold uppercase tracking-wider mb-4 ${
                      inspection.inspection_actual_date ? 'text-[#1E5631]/70' : 'text-gray-400'
                    }`}
                  >
                    Conducted & Verified
                  </h4>

                  {inspection.inspection_actual_date ? (
                    <div className="space-y-1">
                      <div className="text-2xl font-bold text-[#1E5631]">
                        {formatDate(inspection.inspection_actual_date)}
                      </div>
                      <div className="text-sm font-semibold text-[#1E5631]/80">
                        {inspection.inspection_actual_time || '11:15 AM'}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col h-[52px] justify-center">
                      <span className="text-sm font-medium text-gray-500 italic">
                        On-site walk pending
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Executive Inspection Findings (Super Admin Editable) */}
            <div className="bg-[#fafcfb] rounded-[20px] shadow-sm border border-[#1E5631]/10 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#1E5631]/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={20} className="text-[#1E5631]" />
                  <h3 className="text-lg font-serif font-bold text-[#1a2b25]">
                    Executive Inspection Findings
                  </h3>
                </div>

                {!isEditingFindings ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingFindings(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8860B] hover:text-[#1a2b25] transition-colors cursor-pointer print:hidden"
                  >
                    <Edit3 size={14} />
                    {inspection.inspection_findings ? 'Edit Findings' : '+ Add Findings'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingFindings(false)}
                    className="text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer print:hidden"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="p-5 sm:p-6">
                {isEditingFindings ? (
                  <div className="space-y-3">
                    <textarea
                      rows={4}
                      value={editedFindings}
                      onChange={(e) => setEditedFindings(e.target.value)}
                      placeholder="Write structural observations, wiring status, moisture levels, or findings..."
                      className="w-full border border-gray-200 rounded-xl p-3.5 text-sm bg-white focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsEditingFindings(false)}
                        className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSavingFindings}
                        onClick={handleSaveFindings}
                        className="px-5 py-2 rounded-xl bg-[#1a2b25] hover:bg-[#253c34] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        {isSavingFindings ? (
                          <>
                            <Loader2 size={13} className="animate-spin text-[#C59B27]" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save size={13} />
                            Save Findings
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : inspection.inspection_findings ? (
                  <p className="text-[15px] font-medium text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {inspection.inspection_findings}
                  </p>
                ) : (
                  <p className="text-sm font-medium text-gray-500 italic">
                    No inspection findings recorded yet.
                  </p>
                )}
              </div>
            </div>

            {/* 3. Engineering Checklist Breakdown (Editable per item) */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardList size={20} className="text-[#B8860B]" />
                  <h3 className="text-lg font-serif font-bold text-[#1a2b25]">
                    Engineering Checklist Breakdown ({inspection.checklist?.length || 0} Items)
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Quality Controlled
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                {(inspection.checklist || []).length === 0 ? (
                  <div className="py-8 text-center text-gray-400 bg-[#FAF8F3] rounded-2xl border border-dashed border-gray-200">
                    <p className="text-sm font-medium text-gray-500 italic">
                      Checklist pending inspection survey.
                    </p>
                  </div>
                ) : (
                  (inspection.checklist || []).map((ch) => {
                    const statusConfig = CHECKLIST_STATUS_MAP[Number(ch.status_id)] || CHECKLIST_STATUS_MAP[4];
                    const isEditingThis = editingChecklistId === ch.id;

                    return (
                      <div
                        key={ch.id}
                        className={`p-5 rounded-2xl border transition-all ${
                          isEditingThis
                            ? 'border-[#C59B27] bg-amber-50/10 ring-2 ring-[#C59B27]/20 shadow-sm'
                            : 'border-gray-100 bg-gray-50/60 hover:border-gray-200'
                        }`}
                      >
                        {isEditingThis ? (
                          <div className="space-y-3.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">
                                Checklist Item Details
                              </span>
                              <span className="text-[11px] font-bold text-[#C59B27] flex items-center gap-1">
                                <Edit3 size={12} /> Editing Item #{ch.id}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                                  Category:
                                </label>
                                <input
                                  type="text"
                                  value={editChecklistCategory}
                                  onChange={(e) => setEditChecklistCategory(e.target.value)}
                                  placeholder="e.g. Structural & Civil Works"
                                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 bg-white focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                                  Checklist Item Title: <span className="text-rose-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  value={editChecklistTitle}
                                  onChange={(e) => setEditChecklistTitle(e.target.value)}
                                  placeholder="e.g. Foundation, Beams & Columns"
                                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-900 bg-white focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block mb-1.5">
                                Select Verification Status:
                              </label>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {[
                                  { id: 1, label: 'Verified', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
                                  { id: 2, label: 'Not Verified', color: 'bg-rose-50 text-rose-800 border-rose-300' },
                                  { id: 3, label: 'Partially Verified', color: 'bg-amber-50 text-amber-800 border-amber-300' },
                                  { id: 4, label: 'Not Applicable', color: 'bg-gray-100 text-gray-800 border-gray-300' }
                                ].map((st) => (
                                  <button
                                    key={st.id}
                                    type="button"
                                    onClick={() => setEditChecklistStatus(st.id)}
                                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                                      editChecklistStatus === st.id || Number(editChecklistStatus) === st.id
                                        ? `${st.color} ring-2 ring-[#C59B27] shadow-xs`
                                        : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
                                Remarks & Deficiencies:
                              </label>
                              <textarea
                                rows={2}
                                value={editChecklistRemarks}
                                onChange={(e) => setEditChecklistRemarks(e.target.value)}
                                placeholder="Enter observations, test results, or deficiency notes..."
                                className="w-full border border-gray-300 rounded-xl p-3 text-xs bg-white focus:ring-2 focus:ring-[#C59B27] focus:outline-none"
                              />
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                disabled={isSavingChecklist}
                                onClick={handleCancelEditChecklist}
                                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isSavingChecklist}
                                onClick={() => handleSaveChecklistItem(ch.id)}
                                className="px-4 py-2 rounded-xl bg-[#1a2b25] hover:bg-[#253c34] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                              >
                                {isSavingChecklist ? (
                                  <>
                                    <Loader2 size={12} className="animate-spin text-[#C59B27]" />
                                    Saving...
                                  </>
                                ) : (
                                  <>
                                    <Save size={12} />
                                    Save Status & Remarks
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start">
                            <div className="flex-1 space-y-1.5">
                              {ch.category && (
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                  {ch.category}
                                </span>
                              )}
                              <h4 className="text-sm font-bold text-[#1a2b25]">{ch.item_title}</h4>
                              <p className="text-xs font-medium text-gray-600 leading-relaxed">
                                {ch.remarks || (
                                  <span className="text-gray-400 italic">No remarks recorded.</span>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-bold border ${statusConfig.color}`}
                              >
                                {statusConfig.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStartEditChecklist(ch)}
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#B8860B] hover:text-[#1a2b25] transition-colors cursor-pointer print:hidden"
                              >
                                <Edit3 size={13} />
                                Edit
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 4. PPC Engineering Seal */}
            <div className="p-5 rounded-[20px] bg-amber-50/60 border border-[#e4d7be] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1a2b25] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck size={20} className="text-[#C59B27]" />
                </div>
                <div>
                  <h5 className="text-sm font-bold text-[#1a2b25]">PPC Engineering Seal</h5>
                  <p className="text-xs text-gray-600">
                    Verified by Super Admin • Quality Assurance Cleared
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-gray-500">ID: #{inspection.id}</span>
            </div>
          </div>

          {/* RIGHT 1 COLUMN - Inspector, Owner & Inspected Property */}
          <div className="space-y-6">
            {/* Assigned PPC Field Inspector */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center gap-2">
                <UserCheck size={18} className="text-[#B8860B]" />
                <h3 className="text-[15px] font-serif font-bold text-[#1a2b25]">
                  Assigned PPC Field Inspector
                </h3>
              </div>
              <div className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#eaf1ec] text-[#1E5631] font-bold text-lg flex items-center justify-center shrink-0 shadow-sm border border-white ring-2 ring-gray-50 uppercase">
                  {inspection.employee_name?.charAt(0) || 'A'}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-gray-800 truncate">
                    {inspection.employee_name || 'Super Admin'}
                  </h4>
                  <p className="text-xs font-medium text-gray-500 truncate">
                    {inspection.employee_designation || 'Field Operations Officer'}
                  </p>
                  {inspection.employee_mobile && (
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 font-mono">
                      <Phone size={11} className="text-[#B8860B]" />
                      {inspection.employee_mobile}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Owner Dossier */}
            {(inspection.customer_name || inspection.customer_mobile) && (
              <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <User size={18} className="text-[#B8860B]" />
                    <h3 className="text-[15px] font-serif font-bold text-[#1a2b25]">Property Owner</h3>
                  </div>
                  {inspection.customer_id && (
                    <Link
                      to={`/admin/customers/${inspection.customer_id}`}
                      className="text-xs font-bold text-[#B8860B] hover:text-[#1a2b25] inline-flex items-center gap-1 print:hidden"
                    >
                      Profile <ExternalLink size={12} />
                    </Link>
                  )}
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#1a2b25] text-[#C59B27] flex items-center justify-center font-bold text-sm shrink-0">
                      {inspection.customer_name?.charAt(0) || 'C'}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-gray-900 truncate">
                        {inspection.customer_name || 'Customer'}
                      </h4>
                      {inspection.customer_id && (
                        <p className="text-xs text-gray-500">Customer ID: #{inspection.customer_id}</p>
                      )}
                    </div>
                  </div>
                  {inspection.customer_mobile && (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs font-semibold text-gray-700">
                      <Phone size={13} className="text-emerald-600 shrink-0" />
                      <span className="font-mono">{inspection.customer_mobile}</span>
                    </div>
                  )}
                  {inspection.customer_email && (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs font-semibold text-gray-700 truncate">
                      <Mail size={13} className="text-blue-600 shrink-0" />
                      <span className="truncate">{inspection.customer_email}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Related Inspected Property */}
            <div className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden flex flex-col">
              <div className="p-4 sm:p-5 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Home size={18} className="text-[#B8860B]" />
                  <h3 className="text-[15px] font-serif font-bold text-[#1a2b25]">
                    Inspected Property
                  </h3>
                </div>
                {inspection.formatted_property_id && (
                  <span className="text-xs font-mono font-bold text-[#B8860B]">
                    {inspection.formatted_property_id}
                  </span>
                )}
              </div>

              <div className="flex-1 flex flex-col">
                <div className="relative h-48 w-full bg-gray-100">
                  <img
                    src={resolveMediaUrl(inspection.property_image) || PropHouse}
                    alt={inspection.property_title || 'Property'}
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
                        {inspection.property_title || 'Unknown Property'}
                      </span>
                    </div>

                    <div className="col-span-2">
                      <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                        Location
                      </span>
                      <span className="font-semibold text-gray-600 flex items-center gap-1">
                        <MapPin size={12} className="text-[#B8860B] shrink-0" />
                        {[inspection.society, inspection.city].filter(Boolean).join(', ') || '--'}
                      </span>
                    </div>

                    {inspection.property_type && (
                      <div>
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          Type
                        </span>
                        <span className="font-semibold text-gray-700">{inspection.property_type}</span>
                      </div>
                    )}

                    {inspection.demand_amount && (
                      <div>
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          Demand
                        </span>
                        <span className="font-bold text-emerald-700">PKR {inspection.demand_amount}</span>
                      </div>
                    )}
                  </div>

                  {inspection.property_id && (
                    <div className="mt-auto pt-2 print:hidden">
                      <Link
                        to={`/admin/properties/${inspection.property_id}`}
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
    </div>
  );
};

export default AdminInspectionReportDetails;
