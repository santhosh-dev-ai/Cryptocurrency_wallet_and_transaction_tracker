const { Resend } = require('resend');

/**
 * Email Service
 * Dispatches real emails via Resend API using credentials configured in environment variables.
 */
exports.sendEmail = async ({ to, subject, html, text }) => {
  const apiKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM || 'CryptoVault <security@santo-ken.me>';

  if (!apiKey) {
    console.error('Email send failed: RESEND_API_KEY environment variable is missing.');
    throw new Error('Email configuration missing.');
  }

  try {
    const resend = new Resend(apiKey);
    const data = await resend.emails.send({
      from: emailFrom,
      to,
      subject,
      text: text || '',
      html: html || ''
    });

    if (data.error) {
      console.error(`Email send failed: ${data.error.message}`);
      throw new Error(data.error.message);
    }

    console.log('Email sent successfully');
    return { success: true, messageId: data.data?.id || 'resend-id' };
  } catch (err) {
    console.error(`Email send failed: ${err.message}`);
    throw err;
  }
};
