import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Home,
  Image as ImageIcon,
  List,
  Mail,
  Map,
  MapPin,
  Maximize,
  Navigation,
  Phone,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
  Video,
  X,
  XCircle
} from 'lucide-react';
import { formatPrice } from './mockAdminProperties';
import PropHouse from '../../../assets/prop_house.png';
import { resolveMediaUrl } from '../../../Services/Api';
import {
  getAdminPropertyById,
  updateAdminPropertyApproval,
  updateAdminPropertyStatus
} from '../../../Services/admin.services';

const formatDate = (isoString) => {
  if (!isoString) return '--';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '--';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '--';
  }
};

const SectionTitle = ({ icon: Icon, title, rightSlot = null }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-b border-gray-100 pb-4">
    <h3 className="text-xl font-serif font-bold text-[#1a2b25] flex items-center gap-2.5">
      <Icon size={22} className="text-[#B8860B]" />
      <span>{title}</span>
    </h3>
    {rightSlot}
  </div>
);

const DetailItem = ({ label, value }) => {
  const displayValue = value !== undefined && value !== null && value !== '' ? value : '--';
  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
      <span className={`block text-sm font-semibold ${displayValue === '--' ? 'text-gray-300' : 'text-gray-800'}`}>
        {displayValue}
      </span>
    </div>
  );
};

const AdminPropertyDetails = () => {
  const { propertyId } = useParams();
  const routeLocation = useLocation();
  const initialProperty = routeLocation.state?.property || null;

  const [property, setProperty] = useState(initialProperty);
  const [loading, setLoading] = useState(!initialProperty);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [toastMessage, setToastMessage] = useState(null);

  const [decisionModal, setDecisionModal] = useState({
    isOpen: false,
    targetStage: 'Approved',
    remarks: ''
  });
  const [isSavingDecision, setIsSavingDecision] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchPropertyDetails = useCallback(async ({ silent = false } = {}) => {
    if (!propertyId || !/^[1-9]\d*$/.test(String(propertyId).trim())) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    if (silent) {
      setRefreshing(true);
    } else if (!initialProperty) {
      setLoading(true);
    }
    setError(null);
    setNotFound(false);

    try {
      const res = await getAdminPropertyById(String(propertyId).trim());
      if (res?.success && res?.data) {
        setProperty((prev) => ({
          ...(prev || {}),
          ...res.data,
          pictures:
            res.data.pictures && res.data.pictures.length > 0
              ? res.data.pictures
              : prev?.pictures || [],
          video_url: res.data.video_url || prev?.video_url || null,
          video: res.data.video || prev?.video || null,
          videos: res.data.videos || prev?.videos || [],
          amenities: res.data.amenities || prev?.amenities || []
        }));
      } else if (res?.status === 404 || res?.message?.toLowerCase().includes('not found')) {
        setNotFound(true);
      } else if (!initialProperty) {
        setError(res?.message || 'Unable to load property details.');
      }
    } catch (err) {
      if (err?.status === 404 || err?.message?.toLowerCase().includes('not found')) {
        setNotFound(true);
      } else if (!initialProperty) {
        setError(err?.message || 'Unable to load property details.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [propertyId]);

  useEffect(() => {
    setActiveMediaIndex(0);
    fetchPropertyDetails();
  }, [fetchPropertyDetails]);

  const mediaItems = useMemo(() => {
    if (!property) return [];
    const items = [];

    if (property.pictures && property.pictures.length > 0) {
      property.pictures.forEach((pic, idx) => {
        items.push({
          type: 'image',
          id: pic.id || `pic-${idx}`,
          url: pic.url,
          title: pic.title || (idx === 0 ? 'Main View' : `Photo ${idx + 1}`)
        });
      });
    } else if (property.cover_image) {
      items.push({
        type: 'image',
        id: 'cover',
        url: property.cover_image,
        title: 'Main View'
      });
    }

    const vUrl = property.video_url || property.video?.video_url || property.videos?.[0]?.video_url;
    if (vUrl) {
      items.push({
        type: 'video',
        id: 'prop-video',
        url: vUrl,
        title: 'Walkthrough Video'
      });
    }

    return items;
  }, [property]);

  const handleSaveDecision = async () => {
    if (!property) return;

    setIsSavingDecision(true);
    try {
      const targetStage = decisionModal.targetStage;
      const remarks = decisionModal.remarks?.trim() || `Marked as ${targetStage} by Administrator.`;

      const res = await updateAdminPropertyApproval(property.property_id, {
        approval_stage: targetStage,
        remarks
      });

      if (res?.success) {
        const newStatus =
          targetStage === 'Approved' ? 'Active' : targetStage === 'Rejected' ? 'Inactive' : property.status;
        setProperty((prev) => ({
          ...prev,
          approval_stage: targetStage,
          status: newStatus,
          approval_remarks: remarks,
          update_date_time: new Date().toISOString()
        }));
        showToast(`Property ${property.formatted_id} updated to "${targetStage}".`);
        setDecisionModal({ isOpen: false, targetStage: 'Approved', remarks: '' });
      } else {
        showToast(res?.message || 'Failed to update approval stage.');
      }
    } catch (err) {
      console.error('Error saving approval decision:', err);
      showToast(err?.message || 'Error occurred while saving approval decision.');
    } finally {
      setIsSavingDecision(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!property || isTogglingStatus) return;
    const nextStatus = property.status === 'Active' ? 'Inactive' : 'Active';
    setIsTogglingStatus(true);
    try {
      const res = await updateAdminPropertyStatus(property.property_id, {
        status: nextStatus,
        remarks: `Toggled status to ${nextStatus} by Administrator.`
      });

      if (res?.success) {
        setProperty((prev) => ({
          ...prev,
          status: nextStatus,
          update_date_time: new Date().toISOString()
        }));
        showToast(`Property ${property.formatted_id} status changed to ${nextStatus}.`);
      } else {
        showToast(res?.message || 'Failed to update property status.');
      }
    } catch (err) {
      console.error('Error toggling status:', err);
      showToast(err?.message || 'Error occurred while updating property status.');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const openDecisionModal = (stage) => {
    setDecisionModal({
      isOpen: true,
      targetStage: stage,
      remarks: ''
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center font-sans">
        <h2 className="text-xl font-bold text-[#1a2b25] animate-pulse">Loading property details...</h2>
      </div>
    );
  }

  if (notFound || (!loading && !property && !error)) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center p-6 font-sans">
        <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mb-4 border border-amber-200">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-serif font-bold text-[#1a2b25] mb-2">Property Not Found</h2>
        <p className="text-sm text-gray-500 mb-5">The requested property listing could not be located.</p>
        <Link to="/admin/properties" className="text-[#B8860B] hover:underline font-bold text-sm">
          Return to Properties
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center p-6 font-sans">
        <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-4 border border-rose-200">
          <XCircle className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-serif font-bold text-rose-800 mb-2">{error}</h2>
        <div className="flex items-center gap-4 mt-2">
          <button
            type="button"
            onClick={() => fetchPropertyDetails()}
            className="px-5 py-2.5 rounded-full bg-[#1a2b25] text-white text-xs font-bold hover:bg-[#2c4232]"
          >
            Try Again
          </button>
          <Link to="/admin/properties" className="text-[#B8860B] hover:underline font-bold text-sm">
            Return to Properties
          </Link>
        </div>
      </div>
    );
  }

  const currentMedia = mediaItems[activeMediaIndex] || mediaItems[0];
  const isApproved = property.approval_stage === 'Approved';
  const isPending = property.approval_stage === 'Pending';
  const isRejected = property.approval_stage === 'Rejected';
  const isActive = property.status === 'Active';

  const formattedId = property.formatted_id || `PRP-${String(property.property_id).padStart(3, '0')}`;
  const locationLine = [property.area, property.society, property.city].filter(Boolean).join(', ');
  const picturesList = property.pictures || [];
  const videoUrl = property.video_url || property.video?.video_url || property.videos?.[0]?.video_url;

  return (
    <div className="w-full bg-[#FAF8F3] min-h-screen pb-16 font-sans text-gray-800">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-[#1a2b25] text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-amber-500/30 animate-bounce">
          <Sparkles className="w-5 h-5 text-[#C59B27]" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Header Breadcrumb Bar */}
      <div className="pt-6 px-4 sm:px-8 lg:px-12 xl:px-14 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center text-sm font-semibold text-gray-500 gap-2">
            <Link to="/admin/dashboard" className="hover:text-gray-900 transition-colors">
              Admin Dashboard
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <Link to="/admin/properties" className="hover:text-gray-900 transition-colors">
              Properties
            </Link>
            <ChevronRight size={14} className="text-gray-400" />
            <span className="text-[#1a2b25]">{formattedId}</span>
          </div>

          <button
            type="button"
            onClick={() => fetchPropertyDetails({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#1a2b25] px-3.5 py-1.5 rounded-full bg-white border border-gray-200 shadow-2xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-8 lg:px-12 xl:px-14 max-w-[1200px] mx-auto space-y-8">
        {/* =================================================================== */}
        {/* HERO SHOWCASE CARD (IMAGE/VIDEO SLIDER + TITLE + ADMIN ACTIONS)     */}
        {/* =================================================================== */}
        <div className="bg-white rounded-[28px] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] border border-gray-100/60 overflow-hidden">
          {/* Widescreen Media Showcase */}
          <div className="w-full h-[350px] md:h-[480px] relative bg-[#FAF8F3] flex items-center justify-center group overflow-hidden">
            {currentMedia ? (
              currentMedia.type === 'video' ? (
                <>
                  <video
                    key={currentMedia.url}
                    controls
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain bg-black"
                    poster={
                      mediaItems.find((m) => m.type === 'image')?.url
                        ? resolveMediaUrl(mediaItems.find((m) => m.type === 'image').url)
                        : undefined
                    }
                  >
                    <source src={resolveMediaUrl(currentMedia.url)} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                  <div className="absolute top-4 end-4 bg-red-600/95 backdrop-blur-md text-white text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm z-10 pointer-events-none">
                    <Video size={14} /> Walkthrough Video
                  </div>
                </>
              ) : (
                <>
                  <img
                    src={resolveMediaUrl(currentMedia.url)}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = PropHouse;
                    }}
                    alt={`${property.property_type || 'Property'} - ${currentMedia.title || 'View'}`}
                    className="w-full h-full object-cover transition-opacity duration-300"
                  />
                  <div className="absolute top-4 end-4 bg-black/50 backdrop-blur-md text-white text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm z-10">
                    <ImageIcon size={14} /> {activeMediaIndex + 1} / {mediaItems.length}
                  </div>
                </>
              )
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-400">
                <Home size={64} className="text-[#e4d7be] mb-4" />
                <span className="text-sm font-bold">No property media uploaded yet</span>
              </div>
            )}

            {/* Status & Approval Badges (Top Left Overlay) */}
            <div className="absolute top-4 start-4 z-10 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={isTogglingStatus}
                title="Click to toggle Active / Inactive status"
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm transition-transform hover:scale-105 cursor-pointer ${
                  isActive ? 'bg-[#EAF3EE] text-[#1E5631]' : 'bg-[#FFF4E5] text-[#B8860B]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-[#1E5631]' : 'bg-[#B8860B]'}`} />
                {property.status || 'Inactive'}
              </button>

              {property.approval_stage && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm ${
                    isApproved
                      ? 'bg-emerald-50 text-emerald-800'
                      : isPending
                        ? 'bg-amber-50 text-amber-800'
                        : isRejected
                          ? 'bg-rose-50 text-rose-800'
                          : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isApproved
                        ? 'bg-emerald-600'
                        : isPending
                          ? 'bg-amber-600'
                          : isRejected
                            ? 'bg-rose-600'
                            : 'bg-blue-700'
                    }`}
                  />
                  {property.approval_stage}
                </span>
              )}
            </div>

            {/* Carousel Controls */}
            {mediaItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveMediaIndex((prev) => (prev === 0 ? mediaItems.length - 1 : prev - 1))
                  }
                  className="absolute start-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#1a2b25] flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.12)] opacity-100 md:opacity-0 group-hover:opacity-100 transition-all duration-200 z-10"
                >
                  <ChevronLeft size={24} className="mr-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveMediaIndex((prev) => (prev === mediaItems.length - 1 ? 0 : prev + 1))
                  }
                  className="absolute end-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 hover:bg-white text-[#1a2b25] flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.12)] opacity-100 md:opacity-0 group-hover:opacity-100 transition-all duration-200 z-10"
                >
                  <ChevronRight size={24} className="ml-0.5" />
                </button>
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10">
                  {mediaItems.map((item, idx) => (
                    <button
                      key={item.id || idx}
                      type="button"
                      onClick={() => setActiveMediaIndex(idx)}
                      className={`rounded-full transition-all duration-300 shadow-sm ${
                        idx === activeMediaIndex
                          ? 'w-6 h-2.5 bg-white'
                          : 'w-2.5 h-2.5 bg-white/55 hover:bg-white/85'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Overview Strip Below Hero Media */}
          <div className="p-6 sm:p-8 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 bg-white">
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-[#B8860B] uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                <Tag size={14} /> {formattedId}
                {property.demand_type && (
                  <span className="text-gray-400 font-semibold tracking-normal uppercase">
                    • For {property.demand_type}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#1a2b25] mb-2">
                {property.property_type || 'Property'} in {property.society || property.city || 'Unknown'}
              </h1>

              {locationLine && (
                <div className="text-gray-600 font-medium text-sm sm:text-base mb-4 flex items-center">
                  <MapPin size={16} className="me-2 text-[#B8860B] shrink-0" />
                  <span>{locationLine}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-[#2c4232]">
                <div className="flex items-center gap-1.5">
                  <Home size={16} className="text-gray-400" />
                  {property.property_type || '--'}
                </div>
                <div className="w-1 h-1 rounded-full bg-gray-300" />
                <div className="flex items-center gap-1.5">
                  <span className="text-gray-400 font-normal">Use:</span> {property.property_use || '--'}
                </div>
                <div className="w-1 h-1 rounded-full bg-gray-300" />
                <div className="flex items-center gap-1.5">
                  <Maximize size={16} className="text-gray-400" />
                  {property.property_size} {property.size_uom}
                </div>
                {property.creation_date_time && (
                  <>
                    <div className="w-1 h-1 rounded-full bg-gray-300" />
                    <div className="flex items-center gap-1.5 text-gray-500 font-medium">
                      <Calendar size={15} className="text-gray-400" />
                      Added {formatDate(property.creation_date_time)}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Admin Decision Action Pills */}
            <div className="w-full lg:w-auto flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openDecisionModal('Rejected')}
                className="px-5 py-3 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors"
              >
                Reject Listing
              </button>
              <button
                type="button"
                onClick={() => openDecisionModal('Under Review')}
                className="px-5 py-3 rounded-full border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-bold transition-colors"
              >
                Mark Under Review
              </button>
              <button
                type="button"
                onClick={() => openDecisionModal('Approved')}
                className="px-7 py-3 rounded-full bg-[#1a2b25] text-white text-xs sm:text-sm font-bold shadow-[0_4px_12px_rgba(26,43,37,0.2)] hover:bg-[#2c4232] transition-colors flex items-center gap-2"
              >
                <CheckCircle2 size={16} className="text-[#C59B27]" />
                Approve Property
              </button>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* CUSTOMER DOSSIER & AUDIT REMARKS                                    */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
            <SectionTitle
              icon={User}
              title="Customer & Ownership Dossier"
              rightSlot={
                property.customer_id && (
                  <Link
                    to={`/admin/customers/${property.customer_id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#B8860B] hover:text-[#1a2b25] transition-colors"
                  >
                    View Profile
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                )
              }
            />
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#1a2b25] text-[#C59B27] flex items-center justify-center font-serif font-bold text-xl shrink-0">
                {(property.customer_name || 'Customer').charAt(0)}
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-bold text-[#1a2b25]">
                    {property.customer_name || 'Customer'}
                  </span>
                  {property.customer_id && (
                    <span className="text-[11px] font-bold text-gray-500 bg-[#FAF8F3] border border-[#e4d7be] px-2.5 py-0.5 rounded-full">
                      #{property.customer_id}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#B8860B]" />
                    {property.customer_mobile || '--'}
                  </span>
                  <span className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-[#B8860B]" />
                    {property.customer_email || '--'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
            <SectionTitle icon={Clock} title="Inspection & Audit Log" />
            <div className="bg-[#FAF8F3] p-4 rounded-xl border border-[#e4d7be]/60 text-sm text-[#1a2b25] leading-relaxed mb-4">
              {property.approval_remarks || (
                <span className="text-gray-400 font-semibold">No inspection or approval remarks recorded yet.</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-6">
              <DetailItem label="Created On" value={formatDate(property.creation_date_time)} />
              <DetailItem label="Last Updated" value={formatDate(property.update_date_time)} />
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* LOCATION INFORMATION                                                */}
        {/* =================================================================== */}
        <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
          <SectionTitle icon={Map} title="Location Information" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-8 gap-x-6">
            <DetailItem label="Country" value={property.country || 'Pakistan'} />
            <DetailItem label="Province" value={property.province} />
            <DetailItem label="Division" value={property.division} />
            <DetailItem label="District" value={property.district} />
            <DetailItem label="Tehsil" value={property.tehsil} />
            <DetailItem label="City" value={property.city} />
            <DetailItem label="Society / Scheme" value={property.society} />
            <DetailItem label="Area / Block" value={property.area} />
            <DetailItem label="Location Type" value={property.property_location} />
          </div>
        </div>

        {/* =================================================================== */}
        {/* SIZE & AREA CALCULATIONS                                            */}
        {/* =================================================================== */}
        <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
          <SectionTitle icon={Ruler} title="Size & Area Breakdown" />

          <h4 className="text-sm font-bold text-[#1a2b25] mb-5">Primary Size</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-6 gap-x-6 mb-8">
            <DetailItem label="Property Size" value={property.property_size} />
            <DetailItem label="Size Unit" value={property.size_uom} />
            <DetailItem label="Marla Reference" value={property.marla_size} />
          </div>

          <h4 className="text-sm font-bold text-[#1a2b25] mb-5 border-t border-gray-100 pt-6">
            Calculated Land Conversions
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-y-6 gap-x-6 mb-8">
            <DetailItem label="Area (Marla)" value={property.property_area_marla} />
            <DetailItem label="Area (Kanal)" value={property.property_area_kanal} />
            <DetailItem label="Area (Acre)" value={property.property_area_acre} />
            <DetailItem label="Area (Sq Ft)" value={property.property_area_sqft} />
            <DetailItem label="Area (Sq Yard)" value={property.property_area_sqyard} />
          </div>

          <h4 className="text-sm font-bold text-[#1a2b25] mb-5 border-t border-gray-100 pt-6">
            Construction Area & Plot Boundaries
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-y-6 gap-x-6">
            <DetailItem
              label="Covered Area"
              value={property.covered_area_sqft ? `${property.covered_area_sqft} SqFt` : '--'}
            />
            <DetailItem
              label="Open Area"
              value={property.open_area_sqft ? `${property.open_area_sqft} SqFt` : '--'}
            />
            <DetailItem
              label="Front Dimension"
              value={property.property_size_front ? `${property.property_size_front} Ft` : '--'}
            />
            <DetailItem
              label="Back Dimension"
              value={property.property_size_back ? `${property.property_size_back} Ft` : '--'}
            />
            <DetailItem
              label="Left Dimension"
              value={property.property_size_left ? `${property.property_size_left} Ft` : '--'}
            />
            <DetailItem
              label="Right Dimension"
              value={property.property_size_right ? `${property.property_size_right} Ft` : '--'}
            />
          </div>
        </div>

        {/* =================================================================== */}
        {/* PROPERTY PARTICULARS & ROAD ACCESS                                  */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
            <SectionTitle icon={List} title="Property Particulars" />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-y-8 gap-x-6">
              <DetailItem label="Bedrooms" value={property.rooms} />
              <DetailItem label="Bathrooms" value={property.bathrooms} />
              <DetailItem label="Floors" value={property.floors} />
              <DetailItem label="Lounges / Living" value={property.lounges} />
              <DetailItem label="Kitchens" value={property.kitchens} />
              <DetailItem label="Drawing Rooms" value={property.drawing_rooms} />
            </div>
          </div>

          <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
            <SectionTitle icon={Navigation} title="Road Access Width" />
            <div className="grid grid-cols-2 gap-y-8 gap-x-6">
              <DetailItem
                label="Front Road"
                value={property.road_front_ft ? `${property.road_front_ft} Ft` : '--'}
              />
              <DetailItem
                label="Back Road"
                value={property.road_back_ft ? `${property.road_back_ft} Ft` : '--'}
              />
              <DetailItem
                label="Left Road"
                value={property.road_left_ft ? `${property.road_left_ft} Ft` : '--'}
              />
              <DetailItem
                label="Right Road"
                value={property.road_right_ft ? `${property.road_right_ft} Ft` : '--'}
              />
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* FEATURES, AMENITIES & DESCRIPTION                                   */}
        {/* =================================================================== */}
        <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
          <SectionTitle icon={CheckSquare} title="Features & Amenities" />

          <div className="grid grid-cols-2 md:grid-cols-5 gap-y-8 gap-x-6 mb-10">
            <DetailItem label="Swimming Pool" value={property.swimming_pool ? 'Yes' : 'No'} />
            <DetailItem label="Media Room" value={property.media_room ? 'Yes' : 'No'} />
            <DetailItem
              label="Solar Power"
              value={
                property.solar_installed
                  ? `Yes (${property.solar_capacity ? `${property.solar_capacity} kW` : 'Installed'})`
                  : 'No'
              }
            />
            <DetailItem label="Electric Meters" value={property.electric_meters ?? '--'} />
            <DetailItem label="Gas Meters" value={property.gas_meters ?? '--'} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Amenities</h4>
              <div className="flex flex-wrap gap-3">
                {property.amenities && property.amenities.length > 0 ? (
                  property.amenities.map((amenity, idx) => (
                    <span
                      key={idx}
                      className="px-4 py-2 bg-[#FAF8F3] border border-[#e4d7be] rounded-xl text-sm font-bold text-[#1a2b25]"
                    >
                      {typeof amenity === 'string'
                        ? amenity
                        : amenity?.name || amenity?.amenity_description || 'Amenity'}
                    </span>
                  ))
                ) : (
                  <span className="text-sm font-semibold text-gray-400">No additional amenities listed</span>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                Customer Remarks & Description
              </h4>
              <div className="bg-[#f4f2ea] p-4 rounded-xl text-sm text-[#1a2b25] whitespace-pre-wrap leading-relaxed">
                {property.property_description || (
                  <span className="text-gray-400 font-semibold">No description provided.</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* PICTURES & WALKTHROUGH VIDEO GRID                                   */}
        {/* =================================================================== */}
        <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100/60 p-8 sm:p-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div>
              <SectionTitle icon={ImageIcon} title="Property Pictures" />
              {picturesList.length > 0 ? (
                <div className="grid grid-cols-2 gap-4">
                  {picturesList.map((pic, idx) => (
                    <div
                      key={pic.id || idx}
                      className="aspect-square rounded-[16px] overflow-hidden border border-gray-200 cursor-pointer"
                      onClick={() => setActiveMediaIndex(idx)}
                    >
                      <img
                        src={resolveMediaUrl(pic.url)}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = PropHouse;
                        }}
                        alt={pic.title || `Property Pic ${idx + 1}`}
                        className="w-full h-full object-cover transition-transform hover:scale-110 duration-500"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-40 rounded-2xl border-2 border-dashed border-gray-200 flex items-center justify-center text-sm font-bold text-gray-400 bg-[#FAF8F3]">
                  No pictures uploaded
                </div>
              )}
            </div>

            <div>
              <SectionTitle icon={Video} title="Walkthrough Video" />
              {videoUrl ? (
                <div className="flex flex-col gap-2 p-4 border border-gray-200 rounded-[16px] bg-[#FAF8F3]">
                  <div className="w-full h-56 bg-black rounded-xl overflow-hidden flex items-center justify-center">
                    <video controls className="w-full h-full object-cover">
                      <source src={resolveMediaUrl(videoUrl)} type="video/mp4" />
                      Your browser does not support the video tag.
                    </video>
                  </div>
                  <span className="text-xs font-bold text-gray-600 truncate mt-1">
                    {videoUrl.split('/').pop()}
                  </span>
                </div>
              ) : (
                <div className="h-40 rounded-2xl border-2 border-dashed border-gray-200 flex items-center justify-center text-sm font-bold text-gray-400 bg-[#FAF8F3]">
                  No walkthrough video uploaded
                </div>
              )}
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* DEMAND & PRICING + FINAL ADMIN DECISION PANEL                       */}
        {/* =================================================================== */}
        <div className="bg-white rounded-[24px] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#e4d7be] overflow-hidden">
          <div className="bg-[#FAF8F3] px-8 py-6 border-b border-[#e4d7be]">
            <h3 className="text-xl font-serif font-bold text-[#1a2b25] flex items-center gap-2">
              <DollarSign size={24} className="text-[#B8860B]" />
              Demand, Pricing & Verification Decision
            </h3>
          </div>

          <div className="p-8 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="w-full md:max-w-md bg-[#FAF8F3] rounded-3xl p-8 border border-[#e4d7be]/60 relative overflow-hidden">
              <div className="absolute top-0 end-0 w-40 h-40 rounded-full -me-12 -mt-12 bg-[#B8860B]/10" />
              <div className="relative">
                <div className="inline-block px-3 py-1 bg-white border border-gray-200 rounded-full text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-5">
                  For {property.demand_type || 'Sale'}
                </div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                  Asking Demand
                </p>
                <p className="text-3xl sm:text-4xl font-bold text-[#1a2b25] mb-2">
                  {formatPrice(property.demand_amount, property.demand_type)}
                </p>
                {property.discount_amount && Number(property.discount_amount) > 0 && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Discount: PKR {Number(property.discount_amount).toLocaleString('en-PK')} • Final: PKR{' '}
                    {Number(property.final_amount || property.demand_amount).toLocaleString('en-PK')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex-1 w-full flex flex-col sm:flex-row lg:flex-col gap-3 max-w-sm">
              <button
                type="button"
                onClick={() => openDecisionModal('Approved')}
                className="w-full px-6 py-3.5 bg-[#1a2b25] text-white text-sm font-bold rounded-xl shadow-md hover:bg-[#2c4232] transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={18} className="text-[#C59B27]" />
                Approve Property
              </button>
              <button
                type="button"
                onClick={() => openDecisionModal('Under Review')}
                className="w-full px-6 py-3 bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-sm font-bold rounded-xl transition-colors"
              >
                Mark Under Review
              </button>
              <button
                type="button"
                onClick={() => openDecisionModal('Rejected')}
                className="w-full px-6 py-3 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-bold rounded-xl transition-colors"
              >
                Reject Listing
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* APPROVAL DECISION MODAL */}
      {decisionModal.isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    decisionModal.targetStage === 'Approved'
                      ? 'bg-emerald-50 text-emerald-600'
                      : decisionModal.targetStage === 'Rejected'
                        ? 'bg-rose-50 text-rose-600'
                        : decisionModal.targetStage === 'Under Review'
                          ? 'bg-blue-50 text-blue-600'
                          : 'bg-amber-50 text-amber-600'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Approval Decision</h3>
                  <span className="text-xs text-gray-500">{formattedId}</span>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingDecision}
                onClick={() => setDecisionModal({ isOpen: false, targetStage: 'Approved', remarks: '' })}
                className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1.5">
                  Select Decision Stage
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {['Pending', 'Under Review', 'Approved', 'Rejected'].map((stage) => (
                    <button
                      key={stage}
                      type="button"
                      disabled={isSavingDecision}
                      onClick={() => setDecisionModal((prev) => ({ ...prev, targetStage: stage }))}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center ${
                        decisionModal.targetStage === stage
                          ? stage === 'Approved'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : stage === 'Rejected'
                              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                              : stage === 'Under Review'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {stage}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1.5">
                  Inspector & Verification Remarks
                </label>
                <textarea
                  rows={3}
                  disabled={isSavingDecision}
                  className="w-full border border-gray-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-[#C59B27] focus:outline-none disabled:bg-gray-50"
                  placeholder="Enter reason, findings, or notes for the customer..."
                  value={decisionModal.remarks}
                  onChange={(e) => setDecisionModal((prev) => ({ ...prev, remarks: e.target.value }))}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSavingDecision}
                onClick={() => setDecisionModal({ isOpen: false, targetStage: 'Approved', remarks: '' })}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingDecision}
                onClick={handleSaveDecision}
                className="px-5 py-2 text-xs font-bold text-white bg-[#1a2b25] hover:bg-[#253c34] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
              >
                {isSavingDecision && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                {isSavingDecision ? 'Saving...' : 'Confirm Decision'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPropertyDetails;
