/**
 * SMS Service for dreamztechnolgy gateway
 */
const sendLoginOtpSms = async (mobile, otp) => {
    const apiUrl = process.env.SMS_API_URL || 'http://trans.dreamztechnolgy.org/smsstatuswithid.aspx';
    const apiKey = process.env.SMS_API_KEY || '76bda706af0d42b5a7ea8a615567ad4f';
    const username = process.env.SMS_USERNAME || '9923400506';
    const password = process.env.SMS_PASSWORD || 'WorknAi@2';
    const senderId = process.env.SMS_SENDER_ID || 'WRKTIP';
    const templateId = process.env.SMS_TEMPLATE_ID || '1707178281387100124';

    // Normalize 10-digit mobile number
    let cleanMobile = String(mobile || '').replace(/\D/g, '');
    if (cleanMobile.length > 10 && cleanMobile.startsWith('91')) {
        cleanMobile = cleanMobile.slice(-10);
    }

    if (!cleanMobile || cleanMobile.length !== 10) {
        throw new Error('A valid 10-digit mobile number is required to receive SMS OTP.');
    }

    const message = `Your OTP is ${otp}. WorknAi`;

    const query = new URLSearchParams({
        mobile: username,
        pass: password,
        senderid: senderId,
        to: cleanMobile,
        msg: message,
        templateid: templateId,
        apikey: apiKey
    });

    const url = `${apiUrl}?${query.toString()}`;
    const response = await fetch(url);
    const data = await response.text();

    console.log(`[SMS Service] Sent OTP to ${cleanMobile}, status: ${response.status}, response: ${data}`);
    return { success: true, response: data };
};

module.exports = {
    sendLoginOtpSms
};
