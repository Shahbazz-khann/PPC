const { getPublicProperties, getPublicPropertyFilters } = require('../../models/Public/public.model');
const logger = require('../../utils/logger');
const { sendContactEnquiryEmail } = require('../../utils/email');

const getProperties = async (req, res, next) => {
    try {
        const { 
            propertyId,
            intent, city, propertyType, minPrice, maxPrice,
            society, area, propertyUse, minSize, maxSize, sizeUom, rooms, bathrooms
        } = req.query;

        // Validation for prices
        const parsedMin = minPrice ? parseFloat(minPrice) : null;
        const parsedMax = maxPrice ? parseFloat(maxPrice) : null;

        if (minPrice && (isNaN(parsedMin) || parsedMin < 0)) {
            const err = new Error('Invalid minPrice');
            err.statusCode = 400;
            throw err;
        }
        if (maxPrice && (isNaN(parsedMax) || parsedMax < 0)) {
            const err = new Error('Invalid maxPrice');
            err.statusCode = 400;
            throw err;
        }
        if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
            const err = new Error('minPrice cannot be greater than maxPrice');
            err.statusCode = 400;
            throw err;
        }

        // Validation for Size rules
        const parsedMinSize = minSize ? parseFloat(minSize) : null;
        const parsedMaxSize = maxSize ? parseFloat(maxSize) : null;
        
        if (minSize && (isNaN(parsedMinSize) || parsedMinSize < 0)) {
            const err = new Error('Invalid minSize');
            err.statusCode = 400;
            throw err;
        }
        if (maxSize && (isNaN(parsedMaxSize) || parsedMaxSize < 0)) {
            const err = new Error('Invalid maxSize');
            err.statusCode = 400;
            throw err;
        }
        if (parsedMinSize !== null && parsedMaxSize !== null && parsedMinSize > parsedMaxSize) {
            const err = new Error('minSize cannot be greater than maxSize');
            err.statusCode = 400;
            throw err;
        }
        if ((parsedMinSize !== null || parsedMaxSize !== null) && !sizeUom) {
            const err = new Error('sizeUom MUST be supplied when filtering by minSize or maxSize');
            err.statusCode = 400;
            throw err;
        }

        // Validation for Rooms / Bathrooms
        const parsedRooms = rooms ? parseInt(rooms, 10) : null;
        const parsedBathrooms = bathrooms ? parseInt(bathrooms, 10) : null;

        if (rooms && (isNaN(parsedRooms) || parsedRooms < 0)) {
            const err = new Error('Invalid rooms');
            err.statusCode = 400;
            throw err;
        }
        if (bathrooms && (isNaN(parsedBathrooms) || parsedBathrooms < 0)) {
            const err = new Error('Invalid bathrooms');
            err.statusCode = 400;
            throw err;
        }

        const filters = {
            propertyId: propertyId ? parseInt(propertyId, 10) : undefined,
            intent: intent === 'Buy' ? 'Sale' : (intent === 'Rent' ? 'Rent' : intent),
            city,
            propertyType,
            minPrice: parsedMin,
            maxPrice: parsedMax,
            society,
            area,
            propertyUse,
            minSize: parsedMinSize,
            maxSize: parsedMaxSize,
            sizeUom,
            rooms: parsedRooms,
            bathrooms: parsedBathrooms
        };

        const parsedLimit = req.query.limit ? parseInt(req.query.limit, 10) : 50; // default 50
        if (req.query.limit && (isNaN(parsedLimit) || parsedLimit <= 0)) {
            const err = new Error('Invalid limit');
            err.statusCode = 400;
            throw err;
        }

        const properties = await getPublicProperties(filters, parsedLimit);

        res.status(200).json({
            success: true,
            message: 'Properties retrieved successfully',
            data: properties
        });
    } catch (error) {
        logger.error(`Error in getPublicProperties: ${error.message}`);
        next(error);
    }
};

const getPropertyById = async (req, res, next) => {
    try {
        const { propertyId } = req.params;
        const parsedId = parseInt(propertyId, 10);
        if (isNaN(parsedId) || parsedId <= 0) {
            const err = new Error('Invalid propertyId');
            err.statusCode = 400;
            throw err;
        }

        const properties = await getPublicProperties({ propertyId: parsedId }, 1);
        if (!properties || properties.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Property not found or not currently active'
            });
        }

        res.status(200).json({
            success: true,
            data: properties[0]
        });
    } catch (error) {
        logger.error(`Error in getPropertyById: ${error.message}`);
        next(error);
    }
};

const getFilters = async (req, res, next) => {
    try {
        const { city, society } = req.query;
        const filters = await getPublicPropertyFilters(city, society);
        res.status(200).json({
            success: true,
            message: 'Filters retrieved successfully',
            data: filters
        });
    } catch (error) {
        logger.error(`Error in getFilters: ${error.message}`);
        next(error);
    }
};

const submitContactEnquiry = async (req, res, next) => {
    try {
        const { firstName, name, email, phone, country, message } = req.body;
        const senderName = (firstName || name || '').trim();
        const senderEmail = (email || '').trim();
        const senderPhone = (phone || '').trim();
        const senderCountry = (country || '').trim();
        const senderMessage = (message || '').trim();

        if (!senderName) {
            const err = new Error('Full name is required.');
            err.statusCode = 400;
            throw err;
        }

        if (!senderEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
            const err = new Error('A valid email address is required.');
            err.statusCode = 400;
            throw err;
        }

        if (!senderMessage) {
            const err = new Error('Message cannot be empty.');
            err.statusCode = 400;
            throw err;
        }

        const emailSent = await sendContactEnquiryEmail({
            name: senderName,
            email: senderEmail,
            phone: senderPhone,
            country: senderCountry,
            message: senderMessage
        });

        if (!emailSent) {
            const err = new Error('Failed to send message. Please try again later.');
            err.statusCode = 500;
            throw err;
        }

        res.status(200).json({
            success: true,
            message: 'Your message has been sent successfully. We will get back to you shortly!'
        });
    } catch (error) {
        logger.error(`Error in submitContactEnquiry: ${error.message}`);
        next(error);
    }
};

module.exports = {
    getProperties,
    getPropertyById,
    getFilters,
    submitContactEnquiry
};
