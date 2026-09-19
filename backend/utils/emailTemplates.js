// backend/utils/emailTemplates.js
// All HTML email templates for OpportunityHub

const APP_NAME    = "OpportunityHub";
const APP_URL     = process.env.FRONTEND_URL || "http://localhost:5173";
const BRAND_COLOR = "#6366f1";

// ── Base wrapper ──────────────────────────────────────────────
function baseTemplate(content) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${APP_NAME}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0"
          style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);max-width:600px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:${BRAND_COLOR};padding:28px 40px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:-0.5px;">
                🎯 ${APP_NAME}
              </h1>
              <p style="margin:4px 0 0;color:#c7d2fe;font-size:13px;">Your gateway to opportunities</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px;">
              ${content}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;color:#9ca3af;font-size:12px;">
                © ${new Date().getFullYear()} ${APP_NAME} · 
                <a href="${APP_URL}" style="color:${BRAND_COLOR};text-decoration:none;">Visit Platform</a> ·
                <a href="${APP_URL}/profile" style="color:${BRAND_COLOR};text-decoration:none;">Manage Preferences</a>
              </p>
              <p style="margin:6px 0 0;color:#d1d5db;font-size:11px;">
                You're receiving this because you have an account on ${APP_NAME}.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── 1. Welcome email (on registration) ───────────────────────
function welcomeEmail(name) {
  const content = `
    <h2 style="margin:0 0 8px;color:#111827;font-size:22px;font-weight:700;">
      Welcome aboard, ${name}! 🎉
    </h2>
    <p style="margin:0 0 20px;color:#6b7280;font-size:15px;line-height:1.6;">
      We're thrilled to have you join <strong>${APP_NAME}</strong>. 
      Your account is ready and you can now discover hundreds of real opportunities.
    </p>

    <!-- What you can do -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      ${[
        ['💼', 'Browse Jobs',       'Find remote and local job listings from top companies worldwide.'],
        ['🎓', 'Internships',       'Discover internship opportunities to kickstart your career.'],
        ['💻', 'Hackathons',        'Join coding competitions and win prizes.'],
        ['🏆', 'Scholarships',      'Find scholarships and funding for your education.'],
        ['🛠', 'Workshops',         'Upskill with free online courses and workshops.'],
      ].map(([icon, title, desc]) => `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="width:40px;font-size:22px;vertical-align:middle;">${icon}</td>
                <td style="vertical-align:middle;padding-left:8px;">
                  <strong style="color:#111827;font-size:14px;">${title}</strong>
                  <p style="margin:2px 0 0;color:#6b7280;font-size:13px;">${desc}</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>`).join('')}
    </table>

    <!-- CTA Button -->
    <div style="text-align:center;margin:28px 0;">
      <a href="${APP_URL}/opportunities"
        style="display:inline-block;background:${BRAND_COLOR};color:#ffffff;
               padding:14px 36px;border-radius:10px;text-decoration:none;
               font-weight:700;font-size:15px;letter-spacing:0.3px;">
        🚀 Explore Opportunities
      </a>
    </div>

    <!-- Tips -->
    <div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:14px 18px;border-radius:0 8px 8px 0;margin-bottom:20px;">
      <p style="margin:0;color:#15803d;font-size:13px;font-weight:600;">💡 Pro Tips to get started:</p>
      <ul style="margin:8px 0 0;padding-left:18px;color:#374151;font-size:13px;line-height:1.8;">
        <li>Complete your <a href="${APP_URL}/profile" style="color:${BRAND_COLOR};">profile</a> to get personalized recommendations</li>
        <li>Set your interests (Jobs, Hackathons, etc.) for a tailored feed</li>
        <li>Add your skills to match with the right opportunities</li>
        <li>Enable location to see opportunities near you</li>
      </ul>
    </div>

    <p style="margin:0;color:#9ca3af;font-size:13px;">
      If you didn't create this account, please ignore this email.
    </p>
  `;
  return baseTemplate(content);
}

// ── 2. Application confirmation email ────────────────────────
function applicationConfirmationEmail(name, opportunity) {
  const oppTitle    = opportunity?.title        || "the opportunity";
  const oppOrg      = opportunity?.organization || opportunity?.company || "the organization";
  const oppLocation = opportunity?.location     || "Remote";
  const oppCategory = opportunity?.category     || opportunity?.type   || "Opportunity";
  const oppUrl      = opportunity?.sourceUrl    || opportunity?.url    || APP_URL + "/opportunities";
  const deadline    = opportunity?.deadline
    ? new Date(opportunity.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "Not specified";

  const content = `
    <h2 style="margin:0 0 8px;color:#111827;font-size:22px;font-weight:700;">
      Application Submitted! ✅
    </h2>
    <p style="margin:0 0 24px;color:#6b7280;font-size:15px;line-height:1.6;">
      Hi <strong>${name}</strong>, your application has been successfully registered on <strong>${APP_NAME}</strong>.
    </p>

    <!-- Opportunity card -->
    <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:20px;margin-bottom:24px;">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
        <div style="background:${BRAND_COLOR};color:white;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;display:inline-block;">
          ${oppCategory}
        </div>
      </div>
      <h3 style="margin:0 0 6px;color:#111827;font-size:17px;font-weight:700;">${oppTitle}</h3>
      <p style="margin:0 0 4px;color:#6b7280;font-size:14px;">🏢 ${oppOrg}</p>
      <p style="margin:0 0 4px;color:#6b7280;font-size:14px;">📍 ${oppLocation}</p>
      <p style="margin:0;color:#6b7280;font-size:14px;">📅 Deadline: ${deadline}</p>
    </div>

    <!-- What's next -->
    <div style="margin-bottom:24px;">
      <h4 style="margin:0 0 12px;color:#111827;font-size:15px;font-weight:700;">📋 What happens next?</h4>
      ${[
        ['1', '#dbeafe', '#1d4ed8', 'Application Registered',  'Your application is now saved in our system.'],
        ['2', '#fef9c3', '#a16207', 'Direct Application',       `Visit the original posting and apply directly at ${oppOrg}.`],
        ['3', '#dcfce7', '#15803d', 'Track Your Progress',      'Check your Dashboard to track all your applications.'],
      ].map(([num, bg, color, title, desc]) => `
        <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:10px;">
          <div style="background:${bg};color:${color};width:28px;height:28px;border-radius:50%;
                      display:flex;align-items:center;justify-content:center;
                      font-weight:800;font-size:13px;flex-shrink:0;line-height:28px;text-align:center;">
            ${num}
          </div>
          <div>
            <p style="margin:0;color:#111827;font-size:14px;font-weight:600;">${title}</p>
            <p style="margin:2px 0 0;color:#6b7280;font-size:13px;">${desc}</p>
          </div>
        </div>`).join('')}
    </div>

    <!-- CTA Buttons -->
    <div style="text-align:center;margin:28px 0;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
      <a href="${oppUrl}" target="_blank"
        style="display:inline-block;background:${BRAND_COLOR};color:#ffffff;
               padding:12px 28px;border-radius:10px;text-decoration:none;
               font-weight:700;font-size:14px;">
        🔗 View Opportunity
      </a>
      <a href="${APP_URL}/dashboard"
        style="display:inline-block;background:#f3f4f6;color:#374151;
               padding:12px 28px;border-radius:10px;text-decoration:none;
               font-weight:700;font-size:14px;">
        📊 My Dashboard
      </a>
    </div>

    <div style="background:#fef9c3;border-left:4px solid #f59e0b;padding:14px 18px;border-radius:0 8px 8px 0;">
      <p style="margin:0;color:#92400e;font-size:13px;">
        <strong>⚠️ Important:</strong> This confirms your interest in the opportunity. 
        Make sure to also apply directly on the original platform for your application to be considered.
      </p>
    </div>
  `;
  return baseTemplate(content);
}

module.exports = { welcomeEmail, applicationConfirmationEmail };