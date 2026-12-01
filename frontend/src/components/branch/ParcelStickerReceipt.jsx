import React, { forwardRef } from 'react';

// Code 39 Barcode Generator (standard for logistics & parcel tracking)
const CODE39_PATTERNS = {
    '0': 'NNNWWNWNN', '1': 'WNNWNNNNW', '2': 'NNWWNNNNW', '3': 'WNWWNNNNN', '4': 'NNNWWNNNW',
    '5': 'WNNWWNNNN', '6': 'NNWWWNNNN', '7': 'NNNWNNWNW', '8': 'WNNWNNWNN', '9': 'NNWWNNWNN',
    'A': 'WNNNNWNNW', 'B': 'NNWNNWNNW', 'C': 'WNWNNWNNN', 'D': 'NNNNWWNNW', 'E': 'WNNNWWNNN',
    'F': 'NNWNWWNNN', 'G': 'NNNNNWWNW', 'H': 'WNNNNWWNN', 'I': 'NNWNNWWNN', 'J': 'NNNNWWWNN',
    'K': 'WNNNNNNWW', 'L': 'NNWNNNNWW', 'M': 'WNWNNNNWN', 'N': 'NNNNWNNWW', 'O': 'WNNNWNNWN',
    'P': 'NNWNWNNWN', 'Q': 'NNNNNNWWW', 'R': 'WNNNNNWWN', 'S': 'NNWNNNWWN', 'T': 'NNNNWNWWN',
    'U': 'WWNNNNNNW', 'V': 'NWWNNNNNW', 'W': 'WWWNNNNNN', 'X': 'NWNNWNNNW', 'Y': 'WWNNWNNNN',
    'Z': 'NWWNWNNNN', '-': 'NWNNNNWNW', '.': 'WWNNNNWNN', ' ': 'NWWNNNWNN', '$': 'NWNWNWNNN',
    '/': 'NWNWNNNWN', '+': 'NWNNNWNWN', '%': 'NNNWNWNWN', '*': 'NWNNWNWWN'
};

const BarcodeSVG = ({ value = '', height = 44, narrowWidth = 1.6, wideWidth = 3.6 }) => {
    const rawVal = String(value || 'ONLINEGO').trim().toUpperCase();
    const sanitized = `*${rawVal.replace(/[^0-9A-Z\-. $/+%]/g, '')}*`;
    
    let currentX = 0;
    const bars = [];
    
    for (let charIdx = 0; charIdx < sanitized.length; charIdx++) {
        const char = sanitized[charIdx];
        const pattern = CODE39_PATTERNS[char] || CODE39_PATTERNS['*'];
        
        for (let i = 0; i < pattern.length; i++) {
            const isBar = i % 2 === 0;
            const isWide = pattern[i] === 'W';
            const width = isWide ? wideWidth : narrowWidth;
            
            if (isBar) {
                bars.push({ x: currentX, width });
            }
            currentX += width;
        }
        currentX += narrowWidth; // Inter-character gap
    }
    
    return (
        <svg 
            width="100%" 
            height={height} 
            viewBox={`0 0 ${currentX} ${height}`} 
            preserveAspectRatio="xMidYMid meet"
            className="overflow-visible"
        >
            {bars.map((bar, idx) => (
                <rect 
                    key={idx} 
                    x={bar.x} 
                    y={0} 
                    width={bar.width} 
                    height={height} 
                    fill="#000000" 
                />
            ))}
        </svg>
    );
};

const ParcelStickerReceipt = forwardRef(({ shipment, isCopy = false }, ref) => {
    if (!shipment) return null;

    const trackingNumber = shipment.lrNumber || shipment.trackingId || (shipment._id ? `TRK${String(shipment._id).slice(-8).toUpperCase()}` : 'N/A');
    const bookingDate = shipment.createdAt 
        ? new Date(shipment.createdAt).toLocaleString('en-IN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        })
        : new Date().toLocaleString();

    const customerName = shipment.customerName || shipment.customer?.name || 'N/A';
    const mobileNumber = shipment.mobileNumber || shipment.customer?.mobile || 'N/A';

    const pickupCity = shipment.pickupCity || '';
    const pickupAddress = shipment.pickupAddress || '';
    const deliveryCity = shipment.deliveryCity || '';
    const deliveryAddress = shipment.deliveryAddress || '';

    const parcelType = shipment.parcelType || shipment.packageType || 'Parcel';
    const weight = shipment.weight || 0;
    const quantity = shipment.quantity || 1;
    const transportType = (shipment.transportType || 'STANDARD').toUpperCase();
    const shortRemarks = shipment.remarks || shipment.packageDescription || '';
    const branchName = shipment.currentBranch || 'Central Hub';

    return (
        <div ref={ref} className="parcel-sticker-container bg-white text-black p-3 mx-auto" style={{
            width: '100%',
            maxWidth: '420px',
            fontFamily: "'Segoe UI', Arial, Helvetica, sans-serif",
            color: '#000000',
            boxSizing: 'border-box',
            pageBreakInside: 'avoid'
        }}>
            {/* Outer Box - Designed specifically as a parcel sticker label */}
            <div className="border-[2.5px] border-black rounded-lg p-2.5 space-y-2 bg-white shadow-sm">
                
                {/* Header: Company & Branch details */}
                <div className="flex items-center justify-between border-b-2 border-black pb-2">
                    <div className="flex items-center gap-2">
                        <img 
                            src="/assets/logo.png" 
                            alt="Logo" 
                            className="h-8 w-8 object-contain"
                            onError={(e) => { e.target.style.display = 'none'; }}
                        />
                        <div>
                            <h1 className="text-sm font-black tracking-tight leading-tight uppercase">
                                ONLINE <span className="text-black">GO LOGISTICS</span>
                            </h1>
                            <p className="text-[8.5px] font-semibold text-neutral-600 leading-none mt-0.5">
                                Sangamwadi Parking 3, Pune • 9209081234
                            </p>
                        </div>
                    </div>
                    <div className="text-right">
                        <span className="inline-block border border-black bg-black text-white text-[8px] font-black uppercase px-2 py-0.5 rounded tracking-wider">
                            PARCEL STICKER
                        </span>
                        <p className="text-[8.5px] font-bold text-neutral-800 mt-0.5">
                            Branch: <span className="font-extrabold">{branchName}</span>
                        </p>
                    </div>
                </div>

                {/* Tracking ID & Scannable Barcode Section */}
                <div className="border border-black rounded p-2 text-center bg-neutral-50/50 space-y-1">
                    <div className="flex items-center justify-between text-[9px] font-bold text-neutral-700 px-1">
                        <span>TRACKING ID / LR NO.</span>
                        <span className="text-[8px] uppercase tracking-wider font-extrabold bg-neutral-200 px-1.5 py-0.2 rounded">
                            {transportType}
                        </span>
                    </div>

                    {/* Barcode Graphic */}
                    <div className="py-1 px-2 flex justify-center">
                        <BarcodeSVG value={trackingNumber} height={42} />
                    </div>

                    {/* Large Bold Tracking ID text for easy reading on parcel */}
                    <div className="text-lg font-black tracking-widest text-black font-mono leading-none">
                        {trackingNumber}
                    </div>

                    <div className="flex items-center justify-between text-[8.5px] text-neutral-600 pt-1 border-t border-neutral-300 px-1 font-semibold">
                        <span>📅 Booked: <strong className="text-black">{bookingDate}</strong></span>
                        <span>Status: <strong className="text-black uppercase">{shipment.currentStatus || 'BOOKED'}</strong></span>
                    </div>
                </div>

                {/* Customer & Route Details: FROM & TO side-by-side */}
                <div className="grid grid-cols-2 gap-2 text-[9.5px]">
                    
                    {/* FROM BOX */}
                    <div className="border border-black rounded p-2 flex flex-col justify-between bg-white">
                        <div className="space-y-1">
                            <div className="flex items-center justify-between border-b border-black pb-0.5">
                                <span className="font-black text-[9px] bg-neutral-200 px-1 rounded text-black tracking-wide">
                                    FROM (SENDER)
                                </span>
                            </div>
                            <div>
                                <div className="font-black text-[10.5px] text-black leading-tight">
                                    {customerName}
                                </div>
                                <div className="font-bold text-[9px] text-neutral-800 mt-0.5">
                                    📞 {mobileNumber}
                                </div>
                            </div>
                            <div className="text-[8.5px] text-neutral-700 leading-tight pt-1">
                                {pickupCity && <div className="font-black text-black uppercase">{pickupCity}</div>}
                                <div className="line-clamp-2 mt-0.5">{pickupAddress || 'Origin Hub'}</div>
                            </div>
                        </div>
                    </div>

                    {/* TO BOX */}
                    <div className="border-2 border-black rounded p-2 flex flex-col justify-between bg-neutral-50/30">
                        <div className="space-y-1">
                            <div className="flex items-center justify-between border-b-2 border-black pb-0.5">
                                <span className="font-black text-[9px] bg-black text-white px-1.5 py-0.2 rounded tracking-wide">
                                    TO (DESTINATION)
                                </span>
                            </div>
                            <div>
                                <div className="font-black text-xs text-black leading-tight uppercase tracking-tight">
                                    {deliveryCity || 'DESTINATION'}
                                </div>
                                <div className="font-bold text-[9px] text-neutral-800 mt-0.5">
                                    📞 {mobileNumber}
                                </div>
                            </div>
                            <div className="text-[8.5px] text-neutral-800 leading-tight pt-1 font-medium">
                                <div className="line-clamp-3">{deliveryAddress || `${deliveryCity || 'Destination'}`}</div>
                            </div>
                        </div>
                    </div>

                </div>

                {/* Parcel Details In Short */}
                <div className="border border-black rounded p-2 text-[9.5px] space-y-1.5 bg-white">
                    <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-wider text-neutral-500 border-b border-neutral-300 pb-0.5">
                        <span>📦 Parcel Specifications (In Short)</span>
                        <span>Mode: {transportType}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="border border-neutral-300 rounded p-1 bg-neutral-50">
                            <span className="block text-[7.5px] text-neutral-500 uppercase font-bold">Package Type</span>
                            <span className="font-black text-[10px] text-black uppercase truncate block">{parcelType}</span>
                        </div>
                        <div className="border border-neutral-300 rounded p-1 bg-neutral-50">
                            <span className="block text-[7.5px] text-neutral-500 uppercase font-bold">Weight</span>
                            <span className="font-black text-[10px] text-black block">{weight} kg</span>
                        </div>
                        <div className="border border-neutral-300 rounded p-1 bg-neutral-50">
                            <span className="block text-[7.5px] text-neutral-500 uppercase font-bold">Quantity</span>
                            <span className="font-black text-[10px] text-black block">{quantity} PKG</span>
                        </div>
                    </div>

                    {shortRemarks && (
                        <div className="text-[8px] text-neutral-600 bg-neutral-50 rounded px-1.5 py-1 border border-neutral-200">
                            <strong className="text-black uppercase">Remarks/Info:</strong> {shortRemarks}
                        </div>
                    )}
                </div>

                {/* Footer Warning & Handling */}
                <div className="border-t-2 border-black pt-1.5 flex items-center justify-between text-[8px] font-bold text-neutral-700">
                    <div className="flex items-center gap-1 text-black font-black uppercase tracking-wider">
                        <span>⚠️ STICK ON PARCEL</span>
                        <span className="text-neutral-400">•</span>
                        <span>HANDLE WITH CARE</span>
                    </div>
                    <div className="text-right text-[7.5px] text-neutral-500">
                        onlinegologistics.in
                    </div>
                </div>

            </div>

            {/* Dotted Cut / Stick guide */}
            <div className="text-center text-[8px] font-mono text-neutral-400 mt-2 print:mt-1 border-t border-dashed border-neutral-400 pt-1">
                ✂ Cut along edge & stick firmly onto parcel box/bag ✂
            </div>
        </div>
    );
});

export default ParcelStickerReceipt;
