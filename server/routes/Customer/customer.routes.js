const express = require('express');
const router = express.Router();

const customerController = require('../../controller/Customer/customer.controller');
const { validateUpdateProfile, validateChangePassword, validateAddProperty,
    validatePropertyId, validatePictureId, verifyPropertyOwnership, validatePropertyDemand, validateUpdateProperty, validateRequestId, validateInspectionId, validateVisitId, validateVisitRemarks } = require('../../validators/Customer/customer.validator');
const { authenticate, authorize } = require('../../middlewares/authMiddleware');
const { uploadProfileImage, uploadPropertyPictures, MAX_PROPERTY_PICTURES,
    uploadPropertyVideo } = require('../../middlewares/uploadMiddleware');

const requestsController = require('../../controller/Customer/requests.controller');

router.get('/profile', authenticate, authorize('customer'), customerController.getProfile);
router.put('/profile', authenticate, authorize('customer'), validateUpdateProfile, customerController.updateProfile);
router.post('/profile-image', authenticate, authorize('customer'), uploadProfileImage.single('profileImage'), customerController.uploadProfileImage);
router.put('/password', authenticate, authorize('customer'), validateChangePassword, customerController.changePassword);

const verificationsController = require('../../controller/Customer/verifications.controller');
const inspectionsController = require('../../controller/Customer/inspections.controller');
// Requests
router.post('/requests', authenticate, authorize('customer'), requestsController.createRequest);
router.get('/requests', authenticate, authorize('customer'), requestsController.getRequests);
router.get('/requests/:requestId', authenticate, authorize('customer'), validateRequestId, requestsController.getRequestById);
router.patch('/requests/:requestId/withdraw', authenticate, authorize('customer'), validateRequestId, requestsController.withdrawRequest);

const visitsController = require('../../controller/Customer/visits.controller');
// Property Visits
router.get('/property-visits', authenticate, authorize('customer'), visitsController.getPropertyVisits);
router.get('/property-visits/:visitId', authenticate, authorize('customer'), validateVisitId, visitsController.getPropertyVisitById);
router.patch('/property-visits/:visitId/remarks', authenticate, authorize('customer'), validateVisitId, validateVisitRemarks, visitsController.submitPropertyVisitRemarks);

// Verification Reports
router.get('/verification-reports', authenticate, authorize('customer'), verificationsController.getVerificationReports);
router.get('/verification-reports/:propertyId', authenticate, authorize('customer'), validatePropertyId, verificationsController.getVerificationReportById);

// Inspection Reports
router.get('/inspection-reports', authenticate, authorize('customer'), inspectionsController.getInspectionReports);
router.get('/inspection-reports/:inspectionId', authenticate, authorize('customer'), validateInspectionId, inspectionsController.getInspectionReportById);

// Dashboard
router.get('/dashboard/summary', authenticate, authorize('customer'), customerController.getDashboardSummary);
router.get('/dashboard/properties', authenticate, authorize('customer'), customerController.getDashboardProperties);

// Properties
router.get('/properties', authenticate, authorize('customer'), customerController.getProperties);
router.get('/properties/:propertyId', authenticate, authorize('customer'), validatePropertyId, customerController.getPropertyDetail);
router.post('/properties', authenticate, authorize('customer'), validateAddProperty, customerController.addProperty);
router.put('/properties/:propertyId', authenticate, authorize('customer'), validatePropertyId, verifyPropertyOwnership, validateUpdateProperty, customerController.updateProperty);
router.post('/properties/:propertyId/demand', authenticate, authorize('customer'), validatePropertyId, verifyPropertyOwnership, validatePropertyDemand, customerController.setPropertyDemand);

// Property Pictures
// Middleware order: authenticate → authorize → validatePropertyId → verifyPropertyOwnership → multer → controller
// CRITICAL: verifyPropertyOwnership runs BEFORE multer so no files are written for unauthorised requests.
router.post(
    '/properties/:propertyId/pictures',
    authenticate,
    authorize('customer'),
    validatePropertyId,
    verifyPropertyOwnership,
    (req, res, next) => {
        uploadPropertyPictures.array('pictures', MAX_PROPERTY_PICTURES)(req, res, (err) => {
            if (!err) return next();
            if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
                return res.status(400).json({ success: false, message: `Maximum ${MAX_PROPERTY_PICTURES} pictures are allowed per request.` });
            }
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ success: false, message: 'Each image must not exceed 5 MB.' });
            }
            if (err.statusCode === 400) {
                return res.status(400).json({ success: false, message: err.message });
            }
            next(err);
        });
    },
    customerController.uploadPropertyPictures
);

router.delete(
    '/properties/:propertyId/pictures/:pictureId',
    authenticate,
    authorize('customer'),
    validatePropertyId,
    validatePictureId,
    verifyPropertyOwnership,
    customerController.deletePropertyPicture
);

// Property Video
// Middleware order: authenticate → authorize → validatePropertyId → verifyPropertyOwnership → multer.single → controller
// CRITICAL: verifyPropertyOwnership runs BEFORE multer so no file is written for unauthorised requests.
router.post(
    '/properties/:propertyId/video',
    authenticate,
    authorize('customer'),
    validatePropertyId,
    verifyPropertyOwnership,
    (req, res, next) => {
        uploadPropertyVideo.single('video')(req, res, (err) => {
            if (!err) return next();
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ success: false, message: 'Video file must not exceed 50 MB.' });
            }
            if (err.statusCode === 400) {
                // fileFilter rejection (non-MP4)
                return res.status(400).json({ success: false, message: err.message });
            }
            next(err);
        });
    },
    customerController.uploadPropertyVideo
);

router.delete(
    '/properties/:propertyId/video',
    authenticate,
    authorize('customer'),
    validatePropertyId,
    verifyPropertyOwnership,
    customerController.deletePropertyVideo
);

// Messages
const messagesController = require('../../controller/Customer/messages.controller');
router.get('/messages', authenticate, authorize('customer'), messagesController.getMessages);
router.get('/messages/:messageId', authenticate, authorize('customer'), messagesController.getMessageById);
router.post('/messages', authenticate, authorize('customer'), messagesController.createMessage);
router.patch('/messages/:messageId/read', authenticate, authorize('customer'), messagesController.markMessageAsRead);

module.exports = router;

