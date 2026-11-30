const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

// escape text before putting it into the email's HTML
const esc = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// "4 Nov 2026", shown in Indian time
const fmt = (d) =>
  new Date(d).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// the closing lines shared by every email
const footer = (supplier) => {
  const phone = supplier?.settings?.phone;
  return `${
    phone
      ? `<p>Questions? Call ${esc(supplier.name)} on <b>${esc(phone)}</b>.</p>`
      : ""
  }
    <p>Thank you,<br>${esc(supplier?.name)}</p>`;
};

export async function sendEmail({ to, toName, subject, html }) {
  if (!process.env.BREVO_API_KEY || !process.env.MAIL_FROM) {
    throw new Error("Email is not set up (BREVO_API_KEY and MAIL_FROM are missing)");
  }

  const res = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: process.env.MAIL_FROM_NAME || "GasQueue", email: process.env.MAIL_FROM },
      to: [{ email: to, name: toName }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000), // give up after 10 seconds
  });

  if (!res.ok) {
    throw new Error(`Brevo error ${res.status}: ${await res.text()}`);
  }
}

// Email 1: the cylinder is about to run out (sent when the alert is created)
export function sendReminderEmail({ household, supplier, daysLeft }) {
  let when;
  let subject;
  if (daysLeft < 0) {
    when = `is overdue by ${-daysLeft} day(s)`;
    subject = "Your gas cylinder refill is overdue";
  } else if (daysLeft === 0) {
    when = "is expected to run out today";
    subject = "Your gas cylinder runs out today";
  } else {
    when = `is expected to run out in about ${daysLeft} day(s)`;
    subject = `Your gas cylinder runs out in about ${daysLeft} day(s)`;
  }

  const html = `
    <p>Hi ${esc(household.name)},</p>
    <p>Based on your usage, your gas cylinder ${when}.</p>
    <p>${esc(supplier?.name)} has been notified and will arrange your next refill.</p>
    ${footer(supplier)}`;

  return sendEmail({ to: household.email, toName: household.name, subject, html });
}

// Email 2: a refill was recorded (sent when the distributor logs the refill)
export function sendRefillEmail({ household, supplier, date, nextRunout }) {
  const html = `
    <p>Hi ${esc(household.name)},</p>
    <p>We have recorded a gas cylinder refill for <b>${esc(household.name)}</b> on <b>${esc(fmt(date))}</b>.</p>
    ${
      nextRunout
        ? `<p>Based on your usage, your next refill is expected around <b>${esc(fmt(nextRunout))}</b> (an estimate).</p>`
        : ""
    }
    ${footer(supplier)}`;

  return sendEmail({
    to: household.email,
    toName: household.name,
    subject: "Your gas cylinder refill is recorded",
    html,
  });
}