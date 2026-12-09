import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight, CheckCircle2, Home, Wrench, FileText, MapPin, AudioLines, UploadCloud, X,
  Sparkles, Droplets, Zap, Paintbrush, Hammer, Wind, Bug, Leaf, PenTool, DollarSign, AlertTriangle
} from 'lucide-react';
import { getCustomerProperties, getPropertyPurposes, getPPCServices, createCustomerRequest, getCities } from '../../../Services/customer.services';
import { getPublicPropertyById } from '../../../Services/property.service';
import { resolveMediaUrl } from '../../../Services/Api';
import PropertyRequirementsForm from './components/PropertyRequirementsForm';

const REQUEST_CATEGORIES = {
  PROPERTY: 'PROPERTY',
  SERVICE: 'SERVICE'
};

const CustomerRequestCreate = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryPropertyId = searchParams.get('property_id') || sessionStorage.getItem('pending_request_property_id');

  const { t, i18n } = useTranslation(['requests', 'common']);
  const [currentStep, setCurrentStep] = useState(1);
  const [isFetching, setIsFetching] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [purposesList, setPurposesList] = useState([]);
  const [servicesList, setServicesList] = useState([]);
  const [propertiesList, setPropertiesList] = useState([]);
  const [citiesList, setCitiesList] = useState([]);
  const [targetProperty, setTargetProperty] = useState(null);

  const [formData, setFormData] = useState({
    category: '',
    purposeId: '',
    serviceId: '',
    propertyId: '',
    description: '',
    audio: null,
    audioName: '',
    serviceLocation: {
      cityId: '',
      cityLabel: '',
      location: ''
    },
    requirements: {
      propertyTypeId: '',
      propertyTypeLabel: '',
      cityId: '',
      cityLabel: '',
      societyId: '',
      societyLabel: '',
      areaId: '',
      areaLabel: '',
      preferredArea: '',
      minBudget: '',
      maxBudget: '',
      minSize: '',
      maxSize: '',
      sizeUomId: '',
      minRooms: '',
      minBathrooms: ''
    }
  });

  const [errors, setErrors] = useState({});
  const [fetchError, setFetchError] = useState(null);

  const fetchData = async () => {
    try {
      setIsFetching(true);
      setFetchError(null);
      const [purposesRes, servicesRes, propertiesRes, citiesRes, targetPropRes] = await Promise.all([
        getPropertyPurposes(),
        getPPCServices(),
        getCustomerProperties(),
        getCities().catch(() => null),
        queryPropertyId ? getPublicPropertyById(queryPropertyId).catch(() => null) : Promise.resolve(null)
      ]);

      const loadedPurposes = purposesRes?.success ? (purposesRes.data || []) : [];
      if (purposesRes?.success) setPurposesList(loadedPurposes);
      if (servicesRes?.success) setServicesList(servicesRes.data || []);
      if (propertiesRes?.success) setPropertiesList(propertiesRes.data || []);
      if (citiesRes?.success) setCitiesList(citiesRes.data || []);

      if (targetPropRes?.success && targetPropRes.data) {
        const prop = targetPropRes.data;
        setTargetProperty(prop);

        // Pre-configure request for this property
        const demandType = (prop.demand_type || '').toLowerCase();
        let matchedPurpose = null;
        if (demandType.includes('rent') || demandType.includes('lease')) {
          matchedPurpose = loadedPurposes.find(p => {
            const desc = (p.purpose_description || '').toLowerCase();
            return desc.includes('rent') || desc.includes('lease');
          });
        } else {
          matchedPurpose = loadedPurposes.find(p => {
            const desc = (p.purpose_description || '').toLowerCase();
            return desc.includes('purchase') || desc.includes('sale') || desc.includes('buy');
          });
        }

        setFormData(prev => ({
          ...prev,
          category: REQUEST_CATEGORIES.PROPERTY,
          propertyId: prop.property_id,
          purposeId: matchedPurpose ? matchedPurpose.purpose_id : prev.purposeId,
          description: `I am interested in this property (${prop.property_type || 'Property'} in ${prop.society || prop.city || ''}) and would like to request more details.`
        }));

        setCurrentStep(2);
      }
    } catch (error) {
      console.error('Failed to fetch reference data', error);
      setFetchError('Unable to load request purposes.');
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const selectedService = formData.category === REQUEST_CATEGORIES.SERVICE
    ? servicesList.find(s => String(s.service_id) === String(formData.serviceId))
    : null;
  const selectedServiceName = selectedService
    ? ((i18n.language === 'ur' && selectedService.service_urdu) ? selectedService.service_urdu : selectedService.service_english)
    : '';

  const getDynamicSteps = () => {
    const steps = [
      {
        id: 1,
        key: 'category',
        title: t('requests:createCategory'),
        subTitle: formData.category
          ? (formData.category === REQUEST_CATEGORIES.PROPERTY ? t('requests:propertyRequest') : t('requests:ppcServiceRequest'))
          : '',
        icon: FileText
      }
    ];

    if (formData.category) {
      const selectedPurposeName = formData.category === REQUEST_CATEGORIES.PROPERTY
        ? purposesList.find(p => String(p.purpose_id) === String(formData.purposeId))?.purpose_description || ''
        : '';

      steps.push({
        id: 2,
        key: formData.category === REQUEST_CATEGORIES.PROPERTY ? 'purpose' : 'service',
        title: formData.category === REQUEST_CATEGORIES.PROPERTY ? t('requests:createPurpose') : t('requests:createService'),
        subTitle: formData.category === REQUEST_CATEGORIES.PROPERTY ? selectedPurposeName : selectedServiceName,
        icon: Wrench
      });
      steps.push({ id: 3, key: 'property', title: t('requests:createProperty'), icon: MapPin });

      let nextId = 4;
      if (formData.category === REQUEST_CATEGORIES.SERVICE && !formData.propertyId) {
        steps.push({
          id: nextId++,
          key: 'location',
          title: t('requests:createLocation'),
          subTitle: formData.serviceLocation?.cityLabel || '',
          icon: MapPin
        });
      }

      steps.push({ id: nextId++, key: 'details', title: t('requests:createDetails'), icon: AudioLines });
      steps.push({ id: nextId++, key: 'review', title: t('requests:createReview'), icon: CheckCircle2 });
    }
    return steps;
  };

  const steps = getDynamicSteps();

  const isPropertyRequired = () => {
    if (formData.category === REQUEST_CATEGORIES.PROPERTY) {
      const purposeObj = purposesList.find(p => p.purpose_id === formData.purposeId);
      if (purposeObj && (purposeObj.purpose_description === 'Sale' || purposeObj.purpose_description === 'Renovation' || purposeObj.purpose_description === 'Rent')) {
        return true;
      }
    }
    return false;
  };

  const isDeferredPurpose = () => {
    // Return true only if we introduce purposes that are entirely deferred
    return false;
  };

  const isPurchaseOrLease = () => {
    // If a specific property is targeted from public details, bypass generic requirements
    if (formData.propertyId) return false;
    if (formData.category === REQUEST_CATEGORIES.PROPERTY) {
      const purposeObj = purposesList.find(p => p.purpose_id === formData.purposeId);
      if (purposeObj && (purposeObj.purpose_description === 'Purchase' || purposeObj.purpose_description === 'Lease')) {
        return true;
      }
    }
    return false;
  };

  const validateStep = (stepNumber) => {
    const newErrors = {};
    let isValid = true;
    const stepKey = steps[stepNumber - 1]?.key;

    if (stepKey === 'category') {
      if (!formData.category) { newErrors.category = 'Please select a category'; isValid = false; }
    }
    else if (stepKey === 'purpose' || stepKey === 'service') {
      if (formData.category === REQUEST_CATEGORIES.PROPERTY && !formData.purposeId) {
        newErrors.purposeId = 'Please select a purpose'; isValid = false;
      }
      if (formData.category === REQUEST_CATEGORIES.SERVICE && !formData.serviceId) {
        newErrors.serviceId = 'Please select a service'; isValid = false;
      }
      if (isDeferredPurpose()) {
        isValid = false; // Block moving forward for deferred features
      }
    }
    else if (stepKey === 'property') {
      if (isPurchaseOrLease()) {
        const reqs = formData.requirements || {};
        if (!reqs.cityId) {
          newErrors.city = 'Please select a preferred city';
          isValid = false;
        }
        if (reqs.minBudget && reqs.maxBudget && Number(reqs.minBudget) > Number(reqs.maxBudget)) {
          newErrors.budget = 'Minimum budget cannot be greater than maximum budget.';
          isValid = false;
        }
        if (reqs.minSize && reqs.maxSize && Number(reqs.minSize) > Number(reqs.maxSize)) {
          newErrors.size = 'Minimum size cannot be greater than maximum size.';
          isValid = false;
        }
        if ((reqs.minSize || reqs.maxSize) && !reqs.sizeUomId) {
          newErrors.sizeUomId = 'Size Unit is required when size values are provided.';
          isValid = false;
        }
      } else {
        if (isPropertyRequired() && !formData.propertyId) {
          newErrors.propertyId = 'Please select a property for this request'; isValid = false;
        }

        const purposeObj = purposesList.find(p => p.purpose_id === formData.purposeId);
        const selectedPurpose = purposeObj?.purpose_description;

        if (formData.propertyId && (selectedPurpose === 'Sale' || selectedPurpose === 'Rent')) {
          const selectedProp = propertiesList.find(p => String(p.property_id) === String(formData.propertyId));
          const currentDemandType = selectedProp?.demand_type || null;

          if (selectedPurpose === 'Sale') {
            if (!currentDemandType) {
              newErrors.demand = 'No Sale Demand has been set for this property.'; isValid = false;
            } else if (currentDemandType !== 'Sale') {
              newErrors.demand = `This property currently has a ${currentDemandType} Demand. A Sale Demand is required for a Sale Request.`; isValid = false;
            }
          } else if (selectedPurpose === 'Rent') {
            if (!currentDemandType) {
              newErrors.demand = 'No Rent Demand has been set for this property.'; isValid = false;
            } else if (currentDemandType !== 'Rent') {
              newErrors.demand = `This property currently has a ${currentDemandType} Demand. A Rent Demand is required for a Rent Request.`; isValid = false;
            }
          }
        }
      }
    }
    else if (stepKey === 'location') {
      const loc = formData.serviceLocation || {};
      if (!loc.cityId) {
        newErrors.serviceCity = 'Please select a city'; isValid = false;
      }
      if (!loc.location || !loc.location.trim()) {
        newErrors.serviceLocation = 'Please enter the location where you need this service'; isValid = false;
      }
    }
    else if (stepKey === 'details') {
      if (!formData.description || formData.description.trim() === '') {
        newErrors.description = 'Description is required'; isValid = false;
      }
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo(0, 0);
    }
  };

  const handlePrev = () => {
    setCurrentStep(prev => prev - 1);
    window.scrollTo(0, 0);
  };

  const handleCategorySelect = (cat) => {
    setFormData({
      category: cat,
      purposeId: '',
      serviceId: '',
      propertyId: '',
      description: '',
      audio: null,
      audioName: '',
      serviceLocation: {
        cityId: '',
        cityLabel: '',
        location: ''
      },
      requirements: {
        propertyTypeId: '', propertyTypeLabel: '',
        cityId: '', cityLabel: '',
        societyId: '', societyLabel: '',
        areaId: '', areaLabel: '', preferredArea: '',
        minBudget: '', maxBudget: '',
        minSize: '', maxSize: '', sizeUomId: '',
        minRooms: '', minBathrooms: ''
      }
    });
    setErrors({});
    setCurrentStep(2);
  };

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      setErrors(prev => ({ ...prev, submit: null }));

      const payload = {
        description: formData.description
      };

      if (formData.category === REQUEST_CATEGORIES.PROPERTY) {
        payload.requestPurposeId = formData.purposeId;
        payload.propertyId = formData.propertyId || null;
        if (isPurchaseOrLease()) {
          payload.requirements = formData.requirements;
        }
      } else {
        payload.serviceId = formData.serviceId;
        payload.propertyId = formData.propertyId || null;
        if (!formData.propertyId) {
          payload.serviceLocation = {
            cityId: formData.serviceLocation?.cityId || '',
            location: (formData.serviceLocation?.location || '').trim()
          };
        }
      }

      const response = await createCustomerRequest(payload);

      if (response?.success) {
        sessionStorage.removeItem('pending_request_property_id');
        navigate('/customer/requests');
      }
    } catch (error) {
      setErrors(prev => ({ ...prev, submit: error.message || 'Failed to create request. Please try again.' }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getServiceMetadata = (serviceName) => {
    if (!serviceName) return { icon: Wrench, desc: 'Professional PPC service' };
    if (serviceName.includes('Property Care')) return { icon: Home, desc: 'Regular maintenance and supervision' };
    if (serviceName.includes('Cleaning')) return { icon: Sparkles, desc: 'Deep cleaning and sanitization' };
    if (serviceName.includes('Plumbing')) return { icon: Droplets, desc: 'Pipes, leaks, and fixture repairs' };
    if (serviceName.includes('Electrical')) return { icon: Zap, desc: 'Wiring, panels, and lighting fixes' };
    if (serviceName.includes('Drain')) return { icon: Droplets, desc: 'Clear blockages and drainage issues' };
    if (serviceName.includes('Painting')) return { icon: Paintbrush, desc: 'Interior and exterior painting' };
    if (serviceName.includes('Carpentry')) return { icon: Hammer, desc: 'Woodwork, doors, and cabinets' };
    if (serviceName.includes('AC Repair')) return { icon: Wind, desc: 'HVAC servicing and repairs' };
    if (serviceName.includes('Water Tank')) return { icon: Droplets, desc: 'Tank scrubbing and sanitization' };
    if (serviceName.includes('Pest Control')) return { icon: Bug, desc: 'Extermination and prevention' };
    if (serviceName.includes('Gardening')) return { icon: Leaf, desc: 'Landscaping and plant care' };
    if (serviceName.includes('General Repair')) return { icon: PenTool, desc: 'Miscellaneous property repairs' };
    return { icon: Wrench, desc: 'Professional PPC service' };
  };

  const getSelectedPropertyName = () => {
    if (!formData.propertyId) return 'No linked property';
    if (targetProperty && String(targetProperty.property_id) === String(formData.propertyId)) {
      return `${targetProperty.property_type || 'Property'} in ${targetProperty.society || targetProperty.city || 'Pakistan'}`;
    }
    const prop = propertiesList.find(p => String(p.property_id) === String(formData.propertyId));
    return prop ? `${prop.property_type} in ${prop.society}` : 'Unknown Property';
  };

  const currentStepConfig = steps[currentStep - 1];
  const currentStepKey = currentStepConfig?.key;
  const isReviewStep = currentStepKey === 'review';
  const selectedServiceMeta = selectedService ? getServiceMetadata(selectedService.service_english) : null;
  const isServiceStep3 = formData.category === REQUEST_CATEGORIES.SERVICE && currentStepKey === 'property' && Boolean(selectedServiceName);
  const headerIcon = isServiceStep3 && selectedServiceMeta ? selectedServiceMeta.icon : (currentStepConfig?.icon || FileText);
  const headerTitle = isServiceStep3 ? selectedServiceName : (currentStepConfig?.title || '');

  if (isFetching) {
    return (
      <div className="w-full bg-[#FAF8F3] min-h-screen flex items-center justify-center font-sans">
        <div className="flex flex-col items-center">
          <div className="w-8 h-8 border-4 border-[#B8860B] border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-sm font-bold text-gray-500">{t('requests:loadingConfiguration')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#FAF8F3] min-h-screen pb-16 font-sans">
      <div className="pt-6 px-4 sm:px-8 lg:px-12 xl:px-4">
        <div className="flex items-center text-sm font-semibold text-gray-500 gap-2 mb-8">
          <Link to="/customer/dashboard" className="hover:text-gray-900 transition-colors">{t('common:dashboard')}</Link>
          <ChevronRight size={14} className="text-gray-400 rtl:rotate-180" />
          <Link to="/customer/requests" className="hover:text-gray-900 transition-colors">{t('requests:myRequests')}</Link>
          <ChevronRight size={14} className="text-gray-400 rtl:rotate-180" />
          <span className="text-[#1a2b25]">{t('requests:createRequest')}</span>
        </div>
      </div>

      <div className="px-4 sm:px-8 lg:px-12 xl:px-4 max-w-[1000px] mx-auto">
        <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 flex flex-col md:flex-row overflow-hidden">

          {/* Stepper Sidebar */}
          <div className="w-full md:w-64 bg-gray-50/50 border-b md:border-b-0 md:border-e border-gray-100 p-6 sm:p-8 shrink-0">
            <h2 className="text-lg font-serif font-bold text-[#1a2b25] mb-8">{t('requests:newRequest')}</h2>
            <div className="flex flex-row md:flex-col gap-4 overflow-x-auto pb-4 md:pb-0 no-scrollbar">
              {steps.map((step) => {
                const isActive = step.id === currentStep;
                const isCompleted = step.id < currentStep;

                return (
                  <div key={step.id} className={`flex items-center gap-3 shrink-0 md:shrink transition-opacity ${isActive ? 'opacity-100' : isCompleted ? 'opacity-90' : 'opacity-40'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 shrink-0 transition-colors ${isActive ? 'bg-[#1a2b25] border-[#1a2b25] text-white' :
                      isCompleted ? 'bg-[#eaf1ec] border-[#eaf1ec] text-[#1E5631]' : 'border-gray-300 text-gray-400'
                      }`}>
                      {isCompleted ? <CheckCircle2 size={16} /> : step.id}
                    </div>
                    <div className="hidden sm:flex flex-col min-w-0">
                      <span className={`text-sm font-bold leading-tight ${isActive ? 'text-[#1a2b25]' : 'text-gray-600'}`}>
                        {step.title}
                      </span>
                      {step.subTitle && (
                        <span className="text-[11px] font-semibold text-[#B8860B] truncate max-w-[145px] mt-0.5">
                          {step.subTitle}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form Content */}
          <div className="flex-1 p-6 sm:p-10 flex flex-col min-h-[500px]">
            <div className="mb-8 border-b border-gray-100 pb-4">
              <h3 className="text-2xl font-serif font-bold text-[#1a2b25] flex items-center gap-3">
                {React.createElement(headerIcon, { size: 24, className: "text-[#B8860B] shrink-0" })}
                <span>{headerTitle}</span>
              </h3>
              {formData.category === REQUEST_CATEGORIES.SERVICE && selectedServiceName && currentStep >= 3 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-gray-500">
                  <span>{t('requests:ppcServiceRequest')}</span>
                  <ChevronRight size={13} className="text-gray-400 rtl:rotate-180" />
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#faf7f2] text-[#B8860B] border border-[#e4d7be] hover:bg-[#f4ebd0] transition-colors cursor-pointer"
                  >
                    {selectedServiceMeta && React.createElement(selectedServiceMeta.icon, { size: 12 })}
                    <span>{selectedServiceName}</span>
                  </button>
                  <ChevronRight size={13} className="text-gray-400 rtl:rotate-180" />
                  <span className="text-[#1a2b25]">{currentStepConfig?.title}</span>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-6">

              {/* STEP 1: CATEGORY */}
              {currentStepKey === 'category' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 animate-fadeIn">
                  <button
                    onClick={() => handleCategorySelect(REQUEST_CATEGORIES.PROPERTY)}
                    className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center text-center gap-4 ${formData.category === REQUEST_CATEGORIES.PROPERTY ? 'border-[#1a2b25] bg-[#fafcfb] shadow-sm' : 'border-gray-100 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                  >
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center ${formData.category === REQUEST_CATEGORIES.PROPERTY ? 'bg-[#eaf1ec] text-[#1a2b25]' : 'bg-gray-100 text-gray-500'}`}>
                      <Home size={32} />
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-[#1a2b25] mb-2">{t('requests:propertyRequest')}</h4>
                      <p className="text-sm font-medium text-gray-500">{t('requests:propertyRequestDesc')}</p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleCategorySelect(REQUEST_CATEGORIES.SERVICE)}
                    className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center text-center gap-4 ${formData.category === REQUEST_CATEGORIES.SERVICE ? 'border-[#B8860B] bg-[#faf7f2] shadow-sm' : 'border-gray-100 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                  >
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center ${formData.category === REQUEST_CATEGORIES.SERVICE ? 'bg-[#f4ebd0] text-[#B8860B]' : 'bg-gray-100 text-gray-500'}`}>
                      <Wrench size={32} />
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-[#1a2b25] mb-2">{t('requests:ppcServiceRequest')}</h4>
                      <p className="text-sm font-medium text-gray-500">{t('requests:serviceRequestDesc')}</p>
                    </div>
                  </button>
                </div>
              )}

              {/* STEP 2: PURPOSE OR SERVICE */}
              {(currentStepKey === 'purpose' || currentStepKey === 'service') && (
                <div className="animate-fadeIn">
                  {formData.category === REQUEST_CATEGORIES.PROPERTY ? (
                    <div className="space-y-4">
                      <label className="block text-sm font-bold text-gray-800 mb-2">{t('requests:whatIsPurpose')}</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {fetchError ? (
                          <div className="col-span-full py-6 flex flex-col items-center justify-center bg-red-50 border border-red-100 rounded-xl">
                            <AlertTriangle size={24} className="text-red-500 mb-2" />
                            <p className="text-sm font-bold text-red-600 mb-3">{fetchError}</p>
                            <button onClick={fetchData} className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700">{t('requests:retry')}</button>
                          </div>
                        ) : purposesList.length === 0 ? (
                          <div className="col-span-full py-8 flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl bg-gray-50">
                            <p className="text-sm font-bold text-gray-500">{t('requests:noPurposesFound')}</p>
                          </div>
                        ) : (
                          purposesList.map(purpose => (
                            <button
                              key={purpose.purpose_id}
                              onClick={() => { setFormData(prev => ({ ...prev, purposeId: purpose.purpose_id })); setErrors({}); }}
                              className={`p-4 rounded-xl border-2 font-bold text-sm transition-all ${formData.purposeId === purpose.purpose_id ? 'border-[#1a2b25] bg-[#fafcfb] text-[#1a2b25]' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                                }`}
                            >
                              {purpose.purpose_description}
                            </button>
                          ))
                        )}
                      </div>
                      {errors.purposeId && <p className="text-sm text-red-500 font-semibold">{errors.purposeId}</p>}

                      {isDeferredPurpose() && (
                        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mt-4 flex items-start gap-3">
                          <AlertTriangle className="text-orange-500 shrink-0 mt-0.5" size={18} />
                          <p className="text-sm font-medium text-orange-800">
                            The requested workflow is currently under development. Please check back later.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <label className="block text-sm font-bold text-gray-800 mb-2">{t('requests:whichService')}</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {fetchError ? (
                          <div className="col-span-full py-6 flex flex-col items-center justify-center bg-red-50 border border-red-100 rounded-xl">
                            <AlertTriangle size={24} className="text-red-500 mb-2" />
                            <p className="text-sm font-bold text-red-600 mb-3">{fetchError}</p>
                            <button onClick={fetchData} className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700">{t('requests:retry')}</button>
                          </div>
                        ) : servicesList.length === 0 ? (
                          <div className="col-span-full py-8 flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl bg-gray-50">
                            <p className="text-sm font-bold text-gray-500">{t('requests:noServicesFound')}</p>
                          </div>
                        ) : (
                          servicesList.map(service => {
                            const { icon: ServiceIcon, desc } = getServiceMetadata(service.service_english);
                            const isSelected = formData.serviceId === service.service_id;
                            return (
                              <button
                                key={service.service_id}
                                onClick={() => { setFormData(prev => ({ ...prev, serviceId: service.service_id })); setErrors({}); }}
                                className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-start gap-3 text-left group ${isSelected
                                  ? 'border-[#B8860B] bg-[#faf7f2] shadow-sm'
                                  : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50 bg-white'
                                  }`}
                              >
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isSelected ? 'bg-[#f4ebd0] text-[#B8860B]' : 'bg-gray-100 text-gray-500 group-hover:text-gray-700'
                                  }`}>
                                  <ServiceIcon size={20} />
                                </div>
                                <div>
                                  <h4 className={`text-sm font-bold mb-1 transition-colors ${isSelected ? 'text-[#B8860B]' : 'text-[#1a2b25]'}`}>
                                    {service.service_english}
                                  </h4>
                                  <p className="text-xs font-medium text-gray-500 line-clamp-2 leading-relaxed">
                                    {desc}
                                  </p>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                      {errors.serviceId && <p className="text-sm text-red-500 font-semibold mt-2">{errors.serviceId}</p>}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: PROPERTY SELECTION */}
              {currentStepKey === 'property' && (
                <div className="animate-fadeIn space-y-6">
                  {isPurchaseOrLease() ? (
                    <PropertyRequirementsForm 
                      formData={formData} 
                      setFormData={setFormData} 
                      errors={errors} 
                      setErrors={setErrors}
                      purpose={purposesList.find(p => p.purpose_id === formData.purposeId)?.purpose_description} 
                    />
                  ) : (
                    <>
                      <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
                        <MapPin className="text-blue-500 shrink-0 mt-0.5" size={18} />
                        <p className="text-sm font-medium text-blue-800">
                          {isPropertyRequired()
                            ? `A related property is required for this request. Please select one of your registered properties.`
                            : 'You may optionally link this request to one of your registered properties.'}
                        </p>
                      </div>

                      <div className="space-y-4">
                        <label className="block text-sm font-bold text-gray-800">{t('requests:selectProperty')} {isPropertyRequired() ? <span className="text-red-500">*</span> : <span className="text-gray-400 font-normal text-xs ml-1 rtl:mr-1 rtl:ml-0">{t('requests:optional')}</span>}</label>

                        {targetProperty && (
                          <div
                            onClick={() => { setFormData(prev => ({ ...prev, propertyId: targetProperty.property_id })); setErrors({}); }}
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-4 ${
                              String(formData.propertyId) === String(targetProperty.property_id)
                                ? 'border-[#063B29] bg-emerald-50/60 ring-1 ring-[#063B29]/20 shadow-sm'
                                : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-emerald-200/80">
                                {targetProperty.image_url ? (
                                  <img
                                    src={resolveMediaUrl(targetProperty.image_url)}
                                    alt="Property"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Home size={22} className="m-auto text-gray-400 mt-4" />
                                )}
                              </div>
                              <div className="min-w-0 truncate">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="px-2 py-0.5 rounded-md bg-[#063B29] text-white text-[10px] font-bold uppercase tracking-wider">
                                    Requested Property
                                  </span>
                                  <span className="text-xs font-bold text-emerald-800">
                                    {targetProperty.demand_type || 'For Sale'}
                                  </span>
                                </div>
                                <p className="font-bold text-sm text-[#1a2b25] truncate">
                                  {targetProperty.property_type} in {targetProperty.society || targetProperty.city || 'Pakistan'}
                                </p>
                                <p className="text-xs font-semibold text-gray-500">
                                  {targetProperty.current_price ? `PKR ${Number(targetProperty.current_price).toLocaleString()}` : ''}
                                </p>
                              </div>
                            </div>
                            <CheckCircle2
                              size={22}
                              className={`shrink-0 ${
                                String(formData.propertyId) === String(targetProperty.property_id)
                                  ? 'text-[#063B29]'
                                  : 'text-gray-300'
                              }`}
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-4 max-h-[300px] overflow-y-auto pr-2 rtl:pl-2 rtl:pr-0 custom-scrollbar">
                      <button
                        onClick={() => { setFormData(prev => ({ ...prev, propertyId: '' })); setErrors({}); }}
                        className={`p-4 rounded-xl border-2 text-start transition-all ${formData.propertyId === '' ? 'border-[#1a2b25] bg-gray-50' : 'border-gray-200 hover:border-gray-300'
                          }`}
                      >
                        <p className={`font-bold text-sm ${formData.propertyId === '' ? 'text-[#1a2b25]' : 'text-gray-600'}`}>{t('requests:noLinkedProperty')}</p>
                      </button>

                      {propertiesList.map(prop => (
                        <button
                          key={prop.property_id}
                          onClick={() => { setFormData(prev => ({ ...prev, propertyId: prop.property_id })); setErrors({}); }}
                          className={`p-4 rounded-xl border-2 flex items-center gap-4 text-left transition-all ${formData.propertyId === prop.property_id ? 'border-[#1a2b25] bg-[#fafcfb]' : 'border-gray-200 hover:border-gray-300'
                            }`}
                        >
                          <div className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center ${prop.image_url ? 'bg-transparent overflow-hidden' : 'bg-gray-100'}`}>
                            {prop.image_url ? (
                              <img
                                src={resolveMediaUrl(prop.image_url)}
                                alt="prop"
                                className="w-full h-full object-cover rounded-lg"
                                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
                              />
                            ) : null}
                            <Home
                              size={20}
                              className="text-gray-400"
                              style={{ display: prop.image_url ? 'none' : 'block' }}
                            />
                          </div>
                          <div>
                            <p className={`font-bold text-sm mb-1 ${formData.propertyId === prop.property_id ? 'text-[#1a2b25]' : 'text-gray-800'}`}>
                              {prop.property_type} in {prop.society}
                            </p>
                            <p className="text-xs font-semibold text-gray-500">ID: {prop.formatted_id} • {prop.city}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                    {errors.propertyId && <p className="text-sm text-red-500 font-semibold">{errors.propertyId}</p>}
                  </div>

                  {/* Demand Error Display */}
                  {errors.demand && (
                    <div className="bg-[#FAF8F3] border border-red-200 rounded-xl p-6 mt-6 animate-fadeIn">
                      <div className="flex items-center gap-2 mb-4 text-red-600">
                        <AlertTriangle size={20} />
                        <h4 className="font-bold text-sm">Demand Requirement Missing</h4>
                      </div>
                      <div className="space-y-3">
                        <p className="text-sm font-semibold text-gray-700">{errors.demand}</p>
                        <Link to={`/customer/properties/${formData.propertyId}`} className="inline-block px-6 py-2.5 bg-[#1a2b25] text-white text-sm font-bold rounded-xl shadow-sm hover:bg-[#2c4232] transition-colors">
                          Set Demand in Property Settings
                        </Link>
                      </div>
                    </div>
                  )}
                    </>
                  )}

                </div>
              )}

              {/* STEP 4 (Conditional): SERVICE LOCATION WHEN NO PROPERTY LINKED */}
              {currentStepKey === 'location' && (
                <div className="animate-fadeIn space-y-6">
                  <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
                    <MapPin className="text-blue-500 shrink-0 mt-0.5" size={18} />
                    <p className="text-sm font-medium text-blue-800">
                      Since no registered property is linked, please provide the city and location where you need this service.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {/* 1. City */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-gray-800">
                        City <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.serviceLocation?.cityId || ''}
                        onChange={(e) => {
                          const selected = citiesList.find(c => String(c.city_id) === e.target.value);
                          setFormData(prev => ({
                            ...prev,
                            serviceLocation: {
                              ...prev.serviceLocation,
                              cityId: e.target.value,
                              cityLabel: selected ? (selected.city_english || selected.city_name) : ''
                            }
                          }));
                          if (errors.serviceCity) setErrors(prev => ({ ...prev, serviceCity: null }));
                        }}
                        className={`w-full p-3.5 rounded-xl border ${errors.serviceCity ? 'border-red-400 focus:border-red-500' : 'border-gray-200 focus:border-[#B8860B]'} outline-none bg-white text-sm font-medium`}
                      >
                        <option value="">Select City</option>
                        {citiesList.map(c => (
                          <option key={c.city_id} value={c.city_id}>{c.city_english || c.city_name}</option>
                        ))}
                      </select>
                      {errors.serviceCity && <p className="text-xs text-red-500 font-semibold">{errors.serviceCity}</p>}
                    </div>

                    {/* 2. Location */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-gray-800">
                        Location <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.serviceLocation?.location || ''}
                        onChange={(e) => {
                          setFormData(prev => ({
                            ...prev,
                            serviceLocation: { ...prev.serviceLocation, location: e.target.value }
                          }));
                          if (errors.serviceLocation) setErrors(prev => ({ ...prev, serviceLocation: null }));
                        }}
                        placeholder="e.g. House #14, Street 6, Sector G-11/2"
                        className={`w-full p-3.5 rounded-xl border ${errors.serviceLocation ? 'border-red-400 focus:border-red-500' : 'border-gray-200 focus:border-[#B8860B]'} outline-none bg-white text-sm font-medium`}
                      />
                      {errors.serviceLocation && <p className="text-xs text-red-500 font-semibold">{errors.serviceLocation}</p>}
                    </div>
                  </div>
                </div>
              )}

              {/* DETAILS STEP */}
              {currentStepKey === 'details' && (
                <div className="animate-fadeIn space-y-8">
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-gray-800">
                      {isPurchaseOrLease() ? t('requests:additionalRequirements') : t('requests:requestDescription')} <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={5}
                      value={formData.description}
                      onChange={(e) => {
                        setFormData(prev => ({ ...prev, description: e.target.value }));
                        if (errors.description) setErrors(prev => ({ ...prev, description: null }));
                      }}
                      placeholder={isPurchaseOrLease() ? t('requests:tellPPC') : t('requests:pleaseProvideDetails')}
                      className={`w-full p-4 rounded-xl border ${errors.description ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-gray-200 focus:border-[#B8860B] focus:ring-[#B8860B]'} outline-none bg-gray-50/50 text-sm font-medium resize-none transition-all`}
                    />
                    {errors.description && <p className="text-sm text-red-500 font-semibold">{errors.description}</p>}
                  </div>

                  <div className="space-y-4">
                    <label className="block text-sm font-bold text-gray-800">{t('requests:audioNoteComingSoon')} <span className="text-gray-400 font-normal text-xs ml-1 rtl:mr-1 rtl:ml-0">{t('requests:optional')}</span></label>
                    <div className="w-full py-8 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center bg-gray-50 opacity-70 cursor-not-allowed">
                      <UploadCloud size={32} className="text-gray-400 mb-3" />
                      <span className="text-sm font-bold text-gray-500 mb-1">{t('requests:audioNoteComingSoon')}</span>
                      <span className="text-xs font-semibold text-gray-400">{t('requests:disabledFeature')}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* REVIEW STEP */}
              {currentStepKey === 'review' && (
                <div className="animate-fadeIn space-y-6">
                  {errors.submit && (
                    <div className="bg-red-50 border border-red-200 text-red-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
                      <AlertTriangle size={18} />
                      {errors.submit}
                    </div>
                  )}
                  <div className="bg-[#FAF8F3] p-6 rounded-2xl border border-[#e4d7be]">
                    <div className="flex items-start justify-between mb-6">
                      <h4 className="text-lg font-serif font-bold text-[#1a2b25]">{t('requests:requestSummary')}</h4>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-8 text-sm">
                      <div>
                        <span className="text-gray-400 block mb-1 text-xs font-bold uppercase tracking-wider">{t('requests:category')}</span>
                        <span className="font-semibold text-gray-800">
                          {formData.category === REQUEST_CATEGORIES.PROPERTY ? t('requests:propertyRequest') : t('requests:ppcServiceRequest')}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400 block mb-1 text-xs font-bold uppercase tracking-wider">
                          {formData.category === REQUEST_CATEGORIES.PROPERTY ? t('requests:purpose') : t('requests:service')}
                        </span>
                        <span className="font-bold text-[#B8860B]">
                          {formData.category === REQUEST_CATEGORIES.PROPERTY
                            ? purposesList.find(p => p.purpose_id === formData.purposeId)?.purpose_description
                            : servicesList.find(s => s.service_id === formData.serviceId)?.service_english}
                        </span>
                      </div>
                      
                      {!isPurchaseOrLease() ? (
                        <>
                          <div className="md:col-span-2">
                            <span className="text-gray-400 block mb-1 text-xs font-bold uppercase tracking-wider">{t('requests:linkedProperty')}</span>
                            <span className="font-semibold text-gray-800">{getSelectedPropertyName()}</span>
                          </div>
                          {formData.category === REQUEST_CATEGORIES.SERVICE && !formData.propertyId && formData.serviceLocation?.cityId && (
                            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8 p-4 bg-white rounded-xl border border-gray-100">
                              <div>
                                <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">City</span>
                                <span className="font-semibold text-gray-800">{formData.serviceLocation.cityLabel}</span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Location</span>
                                <span className="font-semibold text-gray-800">{formData.serviceLocation.location}</span>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8 mt-2 p-4 bg-gray-50 rounded-xl border border-gray-100">
                          {formData.requirements.propertyTypeLabel && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Property Type</span>
                              <span className="font-semibold text-gray-800">{formData.requirements.propertyTypeLabel}</span>
                            </div>
                          )}
                          <div>
                            <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">City</span>
                            <span className="font-semibold text-gray-800">{formData.requirements.cityLabel || 'Not specified'}</span>
                          </div>
                          {formData.requirements.societyLabel && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Society</span>
                              <span className="font-semibold text-gray-800">{formData.requirements.societyLabel}</span>
                            </div>
                          )}
                          {(formData.requirements.preferredArea || formData.requirements.areaLabel) && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Area</span>
                              <span className="font-semibold text-gray-800">{formData.requirements.preferredArea || formData.requirements.areaLabel}</span>
                            </div>
                          )}
                          {(formData.requirements.minBudget || formData.requirements.maxBudget) && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Budget Range (PKR)</span>
                              <span className="font-semibold text-gray-800">
                                {formData.requirements.minBudget || "0"} - {formData.requirements.maxBudget || "No Limit"}
                              </span>
                            </div>
                          )}
                          {(formData.requirements.minSize || formData.requirements.maxSize) && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Size Range</span>
                              <span className="font-semibold text-gray-800">
                                {formData.requirements.minSize || "0"} - {formData.requirements.maxSize || "No Limit"}
                              </span>
                            </div>
                          )}
                          {formData.requirements.minRooms && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Min Rooms</span>
                              <span className="font-semibold text-gray-800">{formData.requirements.minRooms}</span>
                            </div>
                          )}
                          {formData.requirements.minBathrooms && (
                            <div>
                              <span className="text-gray-400 block text-xs font-bold uppercase tracking-wider mb-1">Min Bathrooms</span>
                              <span className="font-semibold text-gray-800">{formData.requirements.minBathrooms}</span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="md:col-span-2 border-t border-gray-200/60 pt-6">
                        <span className="text-gray-400 block mb-2 text-xs font-bold uppercase tracking-wider">
                          {isPurchaseOrLease() ? "Additional Requirements" : "Description"}
                        </span>
                        <p className="font-medium text-gray-700 bg-white p-4 rounded-xl border border-gray-100 leading-relaxed whitespace-pre-wrap">
                          {formData.description}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Footer Actions */}
            <div className="mt-10 pt-6 border-t border-gray-100 flex items-center justify-between">
              {currentStep > 1 ? (
                <button
                  onClick={handlePrev}
                  className="px-6 py-2.5 rounded-full text-sm font-bold text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  {t('requests:back')}
                </button>
              ) : (
                <button
                  onClick={() => {
                    sessionStorage.removeItem('pending_request_property_id');
                    navigate('/customer/requests');
                  }}
                  className="px-6 py-2.5 rounded-full text-sm font-bold text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  {t('requests:cancel')}
                </button>
              )}

              {!isReviewStep ? (
                <button
                  onClick={handleNext}
                  disabled={(currentStep === 1 && !formData.category) || (currentStep === 2 && isDeferredPurpose())}
                  className={`px-8 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 transition-all ${((currentStep === 1 && !formData.category) || (currentStep === 2 && isDeferredPurpose()))
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-[#1a2b25] text-white shadow-md hover:bg-[#2c4232]'
                    }`}
                >
                  {t('requests:continue')} <ChevronRight size={16} className="rtl:rotate-180" />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className={`px-8 py-2.5 bg-gradient-to-r from-[#B8860B] to-[#d4af37] text-white rounded-full font-bold text-sm shadow-[0_4px_12px_rgba(184,134,11,0.3)] hover:shadow-lg transition-all flex items-center gap-2 ${isSubmitting ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {isSubmitting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  {isSubmitting ? t('requests:submitting') : t('requests:submitRequest')}
                </button>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerRequestCreate;
