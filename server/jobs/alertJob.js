import cron from "node-cron";
import Supplier from "../models/supplier.js";
import Household from "../models/household.js";
import Alert from "../models/alert.js";
import { predictRunout } from "../services/prediction.js";
import { sendReminderEmail } from "../services/email.js";

const buildMessage = (name, daysLeft) => {
  if (daysLeft < 0) return `${name} is overdue by ${-daysLeft} day(s)`;
  if (daysLeft === 0) return `${name} runs out today`;
  return `${name} runs out in ${daysLeft} day(s)`;
};

// ---------- Pre-runout alerts for the distributor ----------
export async function runAlertCheck(supplierId) {
  const supplier = await Supplier.findById(supplierId);
  if (!supplier) return 0;
  const globalLeadDays = supplier.settings?.alertLeadDays ?? 5;

  // only households not already alerted in this cycle
  const households = await Household.find({
    supplier: supplierId,
    alertedForCycle: { $ne: true },
  });

  let created = 0;
  let emailed = 0;
  for (const h of households) {
    const p = predictRunout(h);
    if (p.daysLeft === null) continue; // no refill data yet

    const leadDays = h.alertLeadDays ?? globalLeadDays;
    if (p.daysLeft > leadDays) continue; // not close enough yet

    await Alert.create({
      supplier: supplierId,
      household: h._id,
      message: buildMessage(h.name, p.daysLeft),
      daysLeft: p.daysLeft,
    });
    h.alertedForCycle = true;
    await h.save();
    created++;

    // tell the customer too, if we have their email (a failure never blocks the alert)
    if (h.email) {
      try {
        await sendReminderEmail({ household: h, supplier, daysLeft: p.daysLeft });
        emailed++;
      } catch (err) {
        console.error("Reminder email failed:", err.message);
      }
    }
  }
  if (emailed) console.log(`Reminder emails sent: ${emailed}`);
  return created;
}

// ---------- The daily schedule ----------
async function runAll() {
  try {
    const suppliers = await Supplier.find({}, "_id");
    let total = 0;
    for (const s of suppliers) total += await runAlertCheck(s._id);
    console.log(`Alert job finished: ${total} new alert(s)`);
  } catch (err) {
    console.error("Alert job failed:", err.message);
  }
}

// "0 8 * * *" means: minute 0, hour 8, every day
export function startAlertJob() {
  cron.schedule("0 8 * * *", runAll, { timezone: "Asia/Kolkata" });
  console.log("Alert job scheduled for 08:00 daily (Asia/Kolkata)");
}