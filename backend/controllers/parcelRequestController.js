const ParcelRequest = require('../models/ParcelRequest');
const mongoose = require('mongoose');
const MobileUser = require('../models/MobileUser');

const createTrackingId = () => `TRK${Math.random().toString(36).slice(2, 10).toUpperCase()}${Date.now().toString(36).slice(-4).toUpperCase()}`;

const findParcelRequestByTrackingId = async (trackingId) => {
    const normalized = String(trackingId || '').trim();
    if (!normalized) return null;

    const orConditions = [
        { trackingId: normalized },
        { lrNumber: normalized }
    ];

    if (mongoose.Types.ObjectId.isValid(normalized)) {
        orConditions.push({ _id: new mongoose.Types.ObjectId(normalized) });
    }

    if (/^ONL-[0-9A-Fa-f]{6}$/i.test(normalized)) {
        const suffix = normalized.replace(/^ONL-/i, '').toLowerCase();
        return ParcelRequest.findOne({
            $or: [
                ...orConditions,
                {
                    $expr: {
                        $eq: [
                            { $substr: [{ $toLower: { $toString: '$_id' } }, 18, 6] },
                            suffix,
                        ],
                    },
                }
            ]
        })
            .populate('customer', 'name username email mobile company')
            .populate('updatedBy', 'name');
    }

    let found = await ParcelRequest.findOne({ $or: orConditions })
        .populate('customer', 'name username email mobile company')
        .populate('updatedBy', 'name');

    if (!found) {
        // Fallback: Check MobileUser collection for trackingId or shipments.trackingId
        const mobileUserDoc = await MobileUser.findOne({
            $or: [
                { trackingId: normalized },
                { 'shipments.trackingId': normalized },
                { 'shipments.lrNumber': normalized },
            ]
        });
        if (mobileUserDoc) {
            let prId = null;
            if (Array.isArray(mobileUserDoc.shipments)) {
                const matchedSub = mobileUserDoc.shipments.find(s => s.trackingId === normalized || s.lrNumber === normalized);
                if (matchedSub && matchedSub.parcelRequestId) prId = matchedSub.parcelRequestId;
            }
            if (!prId && mobileUserDoc.parcelRequestId) {
                prId = mobileUserDoc.parcelRequestId;
            }
            if (prId && mongoose.isValidObjectId(prId)) {
                found = await ParcelRequest.findById(prId)
                    .populate('customer', 'name username email mobile company')
                    .populate('updatedBy', 'name');
                if (found && (!found.trackingId || found.trackingId !== normalized)) {
                    found.trackingId = normalized;
                    found.lrNumber = normalized;
                    await found.save();
                }
            }
        }
    }

    return found;
};

// @desc    Create new parcel request
// @route   POST /api/parcel-requests
// @access  Private (Customer)
const createParcelRequest = async (req, res) => {
    try {
        const trackingId = createTrackingId();
        const initialStatus = 'Pending';
        const initialBranch = req.body.currentBranch || 'Central Hub';
        const initialLocation = req.body.pickupAddress || '';

        const initialHistory = [{
            status: initialStatus,
            location: initialLocation,
            branchName: initialBranch,
            remark: 'Shipment request created',
            updatedBy: req.user.name || 'Customer',
            dateTime: new Date(),
        }];

        const parcelRequest = new ParcelRequest({
            ...req.body,
            customer: req.user._id,
            trackingId,
            lrNumber: trackingId,
            status: initialStatus,
            currentStatus: initialStatus,
            currentBranch: initialBranch,
            currentLocation: initialLocation,
            trackingHistory: initialHistory,
            assignedStaff: req.body.assignedStaff || '',
        });

        const created = await parcelRequest.save();

        const shipmentItem = {
            _id: created._id,
            trackingId,
            lrNumber: trackingId,
            parcelRequestId: created._id,
            pickupAddress: req.body.pickupAddress,
            deliveryAddress: req.body.deliveryAddress,
            packageDescription: req.body.packageDescription || req.body.parcelType || 'Package',
            parcelType: req.body.parcelType || req.body.packageDescription || 'Package',
            weight: req.body.weight,
            quantity: req.body.quantity,
            remarks: req.body.remarks,
            pickupCity: req.body.pickupCity,
            deliveryCity: req.body.deliveryCity,
            deliveryLocation: req.body.deliveryLocation || null,
            customerName: req.body.customerName || req.user.name,
            mobileNumber: req.body.mobileNumber || req.user.mobile,
            transportType: req.body.transportType || '',
            expectedDeliveryDate: req.body.expectedDeliveryDate || null,
            currentBranch: initialBranch,
            currentLocation: initialLocation,
            currentStatus: initialStatus,
            currentShipmentStatus: initialStatus,
            status: initialStatus,
            assignedStaff: req.body.assignedStaff || '',
            trackingHistory: initialHistory,
            createdAt: created.createdAt || new Date(),
        };

        // If user is a mobile user, ensure previous shipment is preserved in shipments array before pushing new one
        const existingMobileUser = await MobileUser.findById(req.user._id);
        if (existingMobileUser) {
            if (!Array.isArray(existingMobileUser.shipments)) {
                existingMobileUser.shipments = [];
            }

            // Preserve existing top-level shipment if not yet saved in shipments array
            if (existingMobileUser.deliveryAddress && existingMobileUser.deliveryAddress.trim() !== '' && existingMobileUser.deliveryAddress !== 'N/A') {
                const prevPrId = existingMobileUser.parcelRequestId ? existingMobileUser.parcelRequestId.toString() : null;
                const prevTrack = existingMobileUser.trackingId || prevPrId;
                const alreadyPreserved = existingMobileUser.shipments.some(s =>
                    (prevTrack && s.trackingId && s.trackingId === prevTrack) ||
                    (prevPrId && s.parcelRequestId && s.parcelRequestId.toString() === prevPrId) ||
                    (prevPrId && s._id && s._id.toString() === prevPrId)
                );
                if (!alreadyPreserved) {
                    existingMobileUser.shipments.push({
                        _id: existingMobileUser.parcelRequestId || new mongoose.Types.ObjectId(),
                        trackingId: existingMobileUser.trackingId || (existingMobileUser.parcelRequestId ? `TRK${String(existingMobileUser.parcelRequestId).slice(-8).toUpperCase()}` : createTrackingId()),
                        lrNumber: existingMobileUser.lrNumber || existingMobileUser.trackingId,
                        parcelRequestId: existingMobileUser.parcelRequestId,
                        pickupAddress: existingMobileUser.pickupAddress,
                        deliveryAddress: existingMobileUser.deliveryAddress,
                        packageDescription: existingMobileUser.packageDescription || existingMobileUser.parcelType || 'Package',
                        parcelType: existingMobileUser.parcelType || existingMobileUser.packageDescription || 'Package',
                        weight: existingMobileUser.weight || 0,
                        quantity: existingMobileUser.quantity || 1,
                        remarks: existingMobileUser.remarks || '',
                        pickupCity: existingMobileUser.pickupCity || 'Pune',
                        deliveryCity: existingMobileUser.deliveryCity || 'N/A',
                        deliveryLocation: existingMobileUser.deliveryLocation || null,
                        customerName: existingMobileUser.customerName || existingMobileUser.name,
                        mobileNumber: existingMobileUser.mobileNumber || existingMobileUser.mobile,
                        transportType: existingMobileUser.transportType || 'STANDARD',
                        expectedDeliveryDate: existingMobileUser.expectedDeliveryDate || null,
                        currentBranch: existingMobileUser.currentBranch || 'Central Hub',
                        currentLocation: existingMobileUser.currentLocation || existingMobileUser.pickupAddress || '',
                        currentStatus: existingMobileUser.currentStatus || existingMobileUser.status || 'Pickup Pending',
                        currentShipmentStatus: existingMobileUser.currentShipmentStatus || existingMobileUser.currentStatus || 'Pickup Pending',
                        status: existingMobileUser.status || existingMobileUser.currentStatus || 'Pickup Pending',
                        trackingHistory: existingMobileUser.trackingHistory || [],
                        createdAt: existingMobileUser.createdAt || new Date(),
                    });
                }
            }

            // Append the new shipment to shipments array
            existingMobileUser.shipments.push(shipmentItem);

            // Update top-level latest defaults for new shipment
            existingMobileUser.pickupAddress = req.body.pickupAddress;
            existingMobileUser.deliveryAddress = req.body.deliveryAddress;
            existingMobileUser.packageDescription = req.body.packageDescription || req.body.parcelType;
            existingMobileUser.parcelType = req.body.parcelType || req.body.packageDescription;
            existingMobileUser.weight = req.body.weight;
            existingMobileUser.quantity = req.body.quantity;
            existingMobileUser.remarks = req.body.remarks;
            existingMobileUser.pickupCity = req.body.pickupCity;
            existingMobileUser.deliveryCity = req.body.deliveryCity;
            existingMobileUser.deliveryLocation = req.body.deliveryLocation || null;
            existingMobileUser.customerName = req.body.customerName || req.user.name;
            existingMobileUser.mobileNumber = req.body.mobileNumber || req.user.mobile;
            existingMobileUser.transportType = req.body.transportType || '';
            existingMobileUser.expectedDeliveryDate = req.body.expectedDeliveryDate || null;
            existingMobileUser.parcelRequestId = created._id;
            existingMobileUser.customer = req.user._id;
            existingMobileUser.currentBranch = initialBranch;
            existingMobileUser.currentLocation = initialLocation;
            existingMobileUser.currentStatus = initialStatus;
            existingMobileUser.currentShipmentStatus = initialStatus;
            existingMobileUser.status = initialStatus;
            existingMobileUser.trackingHistory = initialHistory;
            existingMobileUser.isActive = true;
            existingMobileUser.trackingId = trackingId;
            existingMobileUser.assignedStaff = req.body.assignedStaff || '';

            existingMobileUser.markModified('shipments');
            await existingMobileUser.save();
        }

        res.status(201).json(created);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Get all parcel requests
// @route   GET /api/parcel-requests
// @access  Private (Customer sees own, Admin/User sees all)
const getParcelRequests = async (req, res) => {
    try {
        let query = {};

        // Customers and mobile users only see their own requests
        if (req.user.role === 'customer' || req.user.role === 'mobile') {
            query.customer = req.user._id;
        }

        const parcelRequests = await ParcelRequest.find(query)
            .populate('customer', 'name username email mobile company')
            .populate('updatedBy', 'name')
            .sort({ createdAt: -1 });

        let customerUserDoc = null;
        if (req.user && (req.user.role === 'customer' || req.user.role === 'mobile')) {
            customerUserDoc = await MobileUser.findById(req.user._id).lean();
        }

        const enrichedRequests = await Promise.all(
            parcelRequests.map(async (pr) => {
                const prObj = pr.toObject();

                // Resolve independent accurate status for this specific shipment
                let resolvedStatus = null;
                if (pr.currentStatus && pr.currentStatus !== 'Pending') {
                    resolvedStatus = pr.currentStatus;
                } else if (pr.status && pr.status !== 'Pending') {
                    resolvedStatus = pr.status;
                } else if (Array.isArray(pr.trackingHistory) && pr.trackingHistory.length > 0) {
                    const lastH = pr.trackingHistory[pr.trackingHistory.length - 1];
                    if (lastH && lastH.status && lastH.status !== 'Pending') {
                        resolvedStatus = lastH.status;
                    }
                }

                // Check MobileUser's shipments array if still Pending or not set
                if (!resolvedStatus || resolvedStatus === 'Pending') {
                    let userDoc = customerUserDoc;
                    if (!userDoc && pr.customer) {
                        const custId = pr.customer._id || pr.customer;
                        userDoc = await MobileUser.findById(custId).lean();
                    }

                    if (userDoc && Array.isArray(userDoc.shipments)) {
                        const matchingSubdoc = userDoc.shipments.find(s =>
                            (s.parcelRequestId && s.parcelRequestId.toString() === pr._id.toString()) ||
                            (s.trackingId && pr.trackingId && s.trackingId === pr.trackingId) ||
                            (s._id && s._id.toString() === pr._id.toString())
                        );
                        if (matchingSubdoc) {
                            if (matchingSubdoc.currentStatus && matchingSubdoc.currentStatus !== 'Pending') {
                                resolvedStatus = matchingSubdoc.currentStatus;
                            } else if (matchingSubdoc.status && matchingSubdoc.status !== 'Pending') {
                                resolvedStatus = matchingSubdoc.status;
                            } else if (matchingSubdoc.currentShipmentStatus && matchingSubdoc.currentShipmentStatus !== 'Pending') {
                                resolvedStatus = matchingSubdoc.currentShipmentStatus;
                            }
                        }
                    }

                    // Only if this specific shipment is the active latest top-level shipment, fallback to top-level
                    if (!resolvedStatus && userDoc && userDoc.parcelRequestId && userDoc.parcelRequestId.toString() === pr._id.toString()) {
                        if (userDoc.currentStatus && userDoc.currentStatus !== 'Pending') {
                            resolvedStatus = userDoc.currentStatus;
                        }
                    }
                }

                const finalStatus = resolvedStatus || pr.currentStatus || pr.status || 'Pending';
                prObj.currentStatus = finalStatus;
                prObj.status = finalStatus;
                if (!prObj.trackingId && pr.trackingId) prObj.trackingId = pr.trackingId;
                if (!prObj.trackingId && pr.lrNumber) prObj.trackingId = pr.lrNumber;
                return prObj;
            })
        );

        if (customerUserDoc && Array.isArray(customerUserDoc.shipments)) {
            customerUserDoc.shipments.forEach(s => {
                const sId = (s.parcelRequestId ? s.parcelRequestId.toString() : null) || (s._id ? s._id.toString() : null) || (s.trackingId || null);
                const sTrack = s.trackingId || s.lrNumber;
                const alreadyIncluded = enrichedRequests.some(r => 
                    (sId && r._id && r._id.toString() === sId) ||
                    (sTrack && r.trackingId && r.trackingId === sTrack)
                );
                if (!alreadyIncluded && s.deliveryAddress) {
                    const fallbackStatus = s.currentStatus || s.status || s.currentShipmentStatus || 'Pending';
                    enrichedRequests.push({
                        ...s,
                        _id: s.parcelRequestId || s._id,
                        status: fallbackStatus,
                        currentStatus: fallbackStatus,
                        trackingId: sTrack || `TRK${String(s._id || '').slice(-8).toUpperCase()}`
                    });
                }
            });
            enrichedRequests.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        }

        res.json(enrichedRequests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get latest mobile user shipment defaults
// @route   GET /api/parcel-requests/mobile-user/defaults
// @access  Private
const getMobileUserDefaults = async (req, res) => {
    try {
        const data = await MobileUser.findById(req.user._id);

        res.json({
            customerName: data?.customerName || data?.name || req.user.name || '',
            mobileNumber: data?.mobileNumber || data?.mobile || req.user.mobile || '',
            pickupAddress: data?.pickupAddress || data?.address || req.user.address || '',
            pickupCity: data?.pickupCity || '',
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get parcel request by ID
// @route   GET /api/parcel-requests/:id
// @access  Private
const getParcelRequestById = async (req, res) => {
    try {
        const parcelRequest = await findParcelRequestByTrackingId(req.params.id);

        if (!parcelRequest) {
            return res.status(404).json({ message: 'Parcel request not found' });
        }

        const customerId = parcelRequest.customer && parcelRequest.customer._id 
            ? parcelRequest.customer._id 
            : (typeof parcelRequest.populated === 'function' ? parcelRequest.populated('customer') : null) || parcelRequest.customer;
        const customerIdStr = customerId ? customerId.toString() : '';

        // Customers and mobile users can only view their own
        if ((req.user.role === 'customer' || req.user.role === 'mobile') && customerIdStr !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to view this request' });
        }

        const prObj = parcelRequest.toObject();

        let resolvedStatus = null;
        if (parcelRequest.currentStatus && parcelRequest.currentStatus !== 'Pending') {
            resolvedStatus = parcelRequest.currentStatus;
        } else if (parcelRequest.status && parcelRequest.status !== 'Pending') {
            resolvedStatus = parcelRequest.status;
        } else if (Array.isArray(parcelRequest.trackingHistory) && parcelRequest.trackingHistory.length > 0) {
            const lastH = parcelRequest.trackingHistory[parcelRequest.trackingHistory.length - 1];
            if (lastH && lastH.status && lastH.status !== 'Pending') {
                resolvedStatus = lastH.status;
            }
        }

        if (!resolvedStatus || resolvedStatus === 'Pending') {
            const userDoc = customerIdStr ? await MobileUser.findById(customerIdStr).lean() : null;
            if (userDoc && Array.isArray(userDoc.shipments)) {
                const matchingSubdoc = userDoc.shipments.find(s =>
                    (s.parcelRequestId && s.parcelRequestId.toString() === parcelRequest._id.toString()) ||
                    (s.trackingId && parcelRequest.trackingId && s.trackingId === parcelRequest.trackingId) ||
                    (s._id && s._id.toString() === parcelRequest._id.toString())
                );
                if (matchingSubdoc) {
                    if (matchingSubdoc.currentStatus && matchingSubdoc.currentStatus !== 'Pending') {
                        resolvedStatus = matchingSubdoc.currentStatus;
                    } else if (matchingSubdoc.status && matchingSubdoc.status !== 'Pending') {
                        resolvedStatus = matchingSubdoc.status;
                    }
                }
            }

            if (!resolvedStatus && userDoc && userDoc.parcelRequestId && userDoc.parcelRequestId.toString() === parcelRequest._id.toString()) {
                if (userDoc.currentStatus && userDoc.currentStatus !== 'Pending') {
                    resolvedStatus = userDoc.currentStatus;
                }
            }
        }

        const finalStatus = resolvedStatus || parcelRequest.currentStatus || parcelRequest.status || 'Pending';
        prObj.currentStatus = finalStatus;
        prObj.status = finalStatus;
        if (!prObj.trackingId && parcelRequest.trackingId) prObj.trackingId = parcelRequest.trackingId;

        res.json(prObj);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateParcelRequestStatus = async (req, res) => {
    try {
        const parcelRequest = await ParcelRequest.findById(req.params.id);

        if (!parcelRequest) {
            return res.status(404).json({ message: 'Parcel request not found' });
        }

        const oldStatus = parcelRequest.status;
        const newStatus = req.body.status;
        parcelRequest.status = newStatus;
        parcelRequest.currentStatus = newStatus;
        parcelRequest.updatedBy = req.user._id;

        const historyEntry = {
            status: newStatus,
            location: req.body.location || parcelRequest.currentLocation || '',
            branchName: req.body.branchName || parcelRequest.currentBranch || '',
            remark: req.body.remarks || req.body.remark || `Shipment status updated to "${newStatus}"`,
            updatedBy: req.user ? req.user.name : 'Staff',
            dateTime: new Date(),
        };

        if (!Array.isArray(parcelRequest.trackingHistory)) {
            parcelRequest.trackingHistory = [];
        }
        parcelRequest.trackingHistory.push(historyEntry);

        const updated = await parcelRequest.save();

        const customerId = parcelRequest.customer ? (parcelRequest.customer._id || parcelRequest.customer) : null;
        let mobileUserForNotif = null;

        if (customerId) {
            // Update inside MobileUser shipments array
            const updateRes = await MobileUser.updateOne(
                { _id: customerId, 'shipments.parcelRequestId': parcelRequest._id },
                {
                    $set: {
                        'shipments.$.status': newStatus,
                        'shipments.$.currentStatus': newStatus,
                        'shipments.$.currentShipmentStatus': newStatus,
                        'shipments.$.currentBranch': historyEntry.branchName,
                        'shipments.$.currentLocation': historyEntry.location,
                    },
                    $push: {
                        'shipments.$.trackingHistory': historyEntry
                    }
                }
            );

            if (updateRes.matchedCount === 0) {
                const subdocItem = {
                    _id: parcelRequest._id,
                    parcelRequestId: parcelRequest._id,
                    trackingId: parcelRequest.trackingId || parcelRequest.lrNumber,
                    lrNumber: parcelRequest.lrNumber || parcelRequest.trackingId,
                    pickupAddress: parcelRequest.pickupAddress,
                    deliveryAddress: parcelRequest.deliveryAddress,
                    pickupCity: parcelRequest.pickupCity,
                    deliveryCity: parcelRequest.deliveryCity,
                    deliveryLocation: parcelRequest.deliveryLocation || null,
                    parcelType: parcelRequest.parcelType,
                    packageDescription: parcelRequest.packageDescription,
                    weight: parcelRequest.weight,
                    quantity: parcelRequest.quantity,
                    remarks: parcelRequest.remarks,
                    expectedDeliveryDate: parcelRequest.expectedDeliveryDate,
                    currentBranch: historyEntry.branchName,
                    currentLocation: historyEntry.location,
                    status: newStatus,
                    currentStatus: newStatus,
                    currentShipmentStatus: newStatus,
                    trackingHistory: parcelRequest.trackingHistory,
                    createdAt: parcelRequest.createdAt || new Date(),
                };
                await MobileUser.updateOne(
                    { _id: customerId },
                    { $push: { shipments: subdocItem } }
                );
            }

            // Update top-level ONLY IF this parcel is the latest top-level shipment
            mobileUserForNotif = await MobileUser.findOneAndUpdate(
                { _id: customerId, parcelRequestId: parcelRequest._id },
                {
                    $set: {
                        status: newStatus,
                        currentStatus: newStatus,
                        currentShipmentStatus: newStatus,
                        currentBranch: historyEntry.branchName,
                        currentLocation: historyEntry.location,
                    },
                    $push: {
                        trackingHistory: historyEntry
                    }
                },
                { new: true }
            );

            if (!mobileUserForNotif) {
                mobileUserForNotif = await MobileUser.findById(customerId);
            }
        }

        // Create a notification for the mobile user if status changed
        if (oldStatus !== newStatus && mobileUserForNotif) {
            const Notification = require('../models/Notification');
            const bookingId = parcelRequest.lrNumber || parcelRequest.trackingId || parcelRequest.manualLrNo || parcelRequest.bookingId || `ONL-${String(parcelRequest._id).slice(-6).toUpperCase()}`;
            await Notification.create({
                user: mobileUserForNotif._id,
                title: 'Shipment Status Updated',
                message: `Your shipment ${bookingId} status has been updated to "${newStatus}".`,
                type: 'shipment',
                referenceId: parcelRequest._id.toString(),
            });
        }

        const populated = await ParcelRequest.findById(updated._id)
            .populate('customer', 'name username email mobile company')
            .populate('updatedBy', 'name');

        res.json(populated);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Update parcel request details
// @route   PUT /api/parcel-requests/:id
// @access  Private (Owner/Admin/Branch)
const updateParcelRequest = async (req, res) => {
    try {
        const parcelRequest = await ParcelRequest.findById(req.params.id);

        if (!parcelRequest) {
            return res.status(404).json({ message: 'Parcel request not found' });
        }

        const customerId = parcelRequest.customer && parcelRequest.customer._id 
            ? parcelRequest.customer._id 
            : (typeof parcelRequest.populated === 'function' ? parcelRequest.populated('customer') : null) || parcelRequest.customer;
        const customerIdStr = customerId ? customerId.toString() : '';
        const isOwner = customerIdStr === req.user._id.toString();
        const canManage = ['admin', 'branch'].includes(req.user.role);

        if (!isOwner && !canManage) {
            return res.status(403).json({ message: 'Not authorized to update this request' });
        }

        const editableFields = [
            'customerName',
            'mobileNumber',
            'pickupAddress',
            'deliveryAddress',
            'pickupCity',
            'deliveryCity',
            'deliveryLocation',
            'parcelType',
            'transportType',
            'packageDescription',
            'weight',
            'quantity',
            'expectedDeliveryDate',
            'remarks',
        ];

        editableFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                parcelRequest[field] = req.body[field];
            }
        });

        parcelRequest.updatedBy = req.user._id;
        const updated = await parcelRequest.save();

        const populated = await ParcelRequest.findById(updated._id)
            .populate('customer', 'name username email mobile company')
            .populate('updatedBy', 'name');

        res.json(populated);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = {
    createParcelRequest,
    getParcelRequests,
    getMobileUserDefaults,
    getParcelRequestById,
    updateParcelRequest,
    updateParcelRequestStatus,
};
