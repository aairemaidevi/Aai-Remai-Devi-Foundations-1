import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { jsPDF } from "jspdf";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabaseConfig";

export const runtime = "nodejs";

const CAUSES = {
  education: "Education",
  livelihoods: "Livelihoods",
  health: "Health and wellbeing",
  women: "Women-led communities",
};

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

function hasValidSecret(request, expectedSecret) {
  const authorization = request.headers.get("authorization") || "";
  const providedSecret = authorization.startsWith("Bearer ")
    ? Buffer.from(authorization.slice(7))
    : Buffer.alloc(0);
  const expected = Buffer.from(expectedSecret);

  return providedSecret.length === expected.length
    && timingSafeEqual(providedSecret, expected);
}

async function createConfirmationPdf({ supportType, details, photo, paidAt }) {
  const isDonation = supportType === "donation";
  const card = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [190, 110],
  });

  card.setFillColor(250, 248, 242);
  card.rect(0, 0, 190, 110, "F");
  card.setFillColor(255, 254, 250);
  card.setDrawColor(225, 211, 170);
  card.setLineWidth(0.35);
  card.roundedRect(9, 8, 172, 94, 6, 6, "FD");
  card.setDrawColor(245, 239, 224);
  [7, 11, 15].forEach((radius) => card.circle(164, 19, radius, "S"));

  const logoPath = path.join(process.cwd(), "public", "BATCH.jpg");
  const logoData = `data:image/jpeg;base64,${(await readFile(logoPath)).toString("base64")}`;
  card.addImage(logoData, "JPEG", 16, 14.5, 14, 14);
  card.setDrawColor(225, 211, 170);
  card.setLineWidth(0.35);
  card.circle(23, 21.5, 7.1, "S");
  card.setTextColor(15, 27, 61);
  card.setFont("helvetica", "bold");
  card.setFontSize(11);
  card.text("Aai Remai Devi", 32, 21);
  card.setTextColor(103, 101, 96);
  card.setFont("helvetica", "normal");
  card.setFontSize(6.5);
  card.text("Education & Social Foundation", 32, 26);

  card.setDrawColor(203, 187, 153);
  card.setLineWidth(0.25);
  const stampWidth = isDonation ? 15 : 19;
  const stampX = 174 - stampWidth;
  card.roundedRect(stampX, 17, stampWidth, 6, 1, 1, "S");
  card.setTextColor(100, 78, 70);
  card.setFont("helvetica", "bold");
  card.setFontSize(4.5);
  card.text(isDonation ? "DONATION" : "VOLUNTEER", stampX + stampWidth / 2, 21, { align: "center" });

  card.setDrawColor(229, 222, 207);
  card.line(16, 31, 174, 31);
  card.setTextColor(isDonation ? 169 : 63, isDonation ? 112 : 125, isDonation ? 42 : 66);
  card.setFont("helvetica", "bold");
  card.setFontSize(6);
  card.text(isDonation ? "WITH GRATITUDE" : "COMMUNITY VOLUNTEER", 17, 38);
  card.setTextColor(15, 27, 61);
  card.setFontSize(isDonation ? 15 : 14);
  card.text(
    isDonation ? "Thank you for your generosity" : "Thank you for volunteering",
    photo ? 43 : 17,
    45,
    { maxWidth: photo ? 125 : 145 },
  );
  card.setTextColor(103, 101, 96);
  card.setFont("helvetica", "normal");
  card.setFontSize(6.5);
  card.text(
    isDonation
      ? "Your generosity helps create brighter opportunities for our community."
      : "Your time and care help our community grow stronger.",
    photo ? 43 : 17,
    52,
    { maxWidth: photo ? 125 : 145 },
  );
  card.setTextColor(15, 27, 61);
  card.setFont("helvetica", "bold");
  card.setFontSize(12);
  card.text(details.name, photo ? 43 : 17, 58, { maxWidth: photo ? 125 : 145 });
  const cause = CAUSES[details.cause] || details.cause;
  card.setTextColor(103, 101, 96);
  card.setFont("helvetica", "normal");
  card.setFontSize(6.5);
  card.text(
    isDonation ? `Your gift supports ${cause}` : `Supporting ${cause} & community`,
    photo ? 43 : 17,
    63,
    { maxWidth: photo ? 125 : 145 },
  );

  if (photo) {
    const format = photo.contentType === "image/png" ? "PNG" : "JPEG";
    const photoData = `data:${photo.contentType};base64,${photo.buffer.toString("base64")}`;
    const imageSize = card.getImageProperties(photoData);
    const frame = { x: 17, y: 40, width: 20, height: 27 };
    const scale = Math.min(frame.width / imageSize.width, frame.height / imageSize.height);
    const width = imageSize.width * scale;
    const height = imageSize.height * scale;
    card.addImage(
      photoData,
      format,
      frame.x + (frame.width - width) / 2,
      frame.y + (frame.height - height) / 2,
      width,
      height,
    );
    card.setDrawColor(63, 125, 66);
    card.setLineWidth(0.35);
    card.roundedRect(frame.x, frame.y, frame.width, frame.height, 2, 2, "S");
  }

  const amount = isDonation
    ? new Intl.NumberFormat("en-IN").format(details.amount)
    : "101";
  card.setFillColor(15, 27, 61);
  card.roundedRect(17, 73, 156, 19, 3, 3, "F");
  card.setTextColor(246, 213, 130);
  card.setFont("helvetica", "bold");
  card.setFontSize(4.5);
  card.text(isDonation ? "DONATION" : "REGISTRATION CONTRIBUTION", 21, 79);
  card.setTextColor(255, 255, 255);
  card.setFontSize(9);
  card.text(`INR ${amount}`, 21, 87);
  card.setFillColor(195, 228, 204);
  card.circle(147, 82.5, 3.2, "F");
  card.setDrawColor(38, 113, 77);
  card.setLineWidth(0.7);
  card.line(145.5, 82.5, 146.6, 83.6);
  card.line(146.6, 83.6, 148.8, 81.1);
  card.setTextColor(255, 255, 255);
  card.setFont("helvetica", "normal");
  card.setFontSize(5.5);
  card.text("Payment verified", 152, 82);
  card.setFontSize(4.5);
  card.text(
    new Date(paidAt || Date.now()).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    152,
    87,
  );

  return Buffer.from(card.output("arraybuffer"));
}

export async function POST(request) {
  const webhookSecret = process.env.PAYMENT_CONFIRMATION_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("Payment confirmation webhook secret is not configured.");
    return Response.json({ error: "Webhook is not configured." }, { status: 503 });
  }

  if (!hasValidSecret(request, webhookSecret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  const isVolunteer = payload?.table === "volunteer_submissions";
  const isDonation = payload?.table === "donations";
  const record = payload?.record;
  if ((!isVolunteer && !isDonation) || !record || typeof record !== "object") {
    return Response.json({ error: "Unsupported payment notification." }, { status: 400 });
  }

  const status = isVolunteer ? record.payment_status : record.status;
  const name = isVolunteer ? record.name : record.donor_name;
  const email = isVolunteer ? record.email : record.donor_email;
  const cause = record.cause;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const amount = isVolunteer ? 101 : Number(record.amount_paise) / 100;

  if (
    status !== "paid"
    || typeof record.id !== "string"
    || !/^[0-9a-f-]{36}$/i.test(record.id)
    || typeof name !== "string"
    || !name.trim()
    || name.length > 120
    || typeof email !== "string"
    || !emailPattern.test(email)
    || email.length > 254
    || !CAUSES[cause]
    || !Number.isSafeInteger(amount)
    || amount <= 0
  ) {
    return Response.json({ error: "Invalid paid submission details." }, { status: 400 });
  }

  const sender = process.env.GMAIL_USER;
  const appPassword = process.env.GMAIL_APP_PASSWORD;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sender || !appPassword || !serviceRoleKey) {
    console.error("Payment confirmation email settings are incomplete.");
    return Response.json({ error: "Email delivery is not configured." }, { status: 503 });
  }

  const supabase = createClient(SUPABASE_URL, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const table = isVolunteer ? "volunteer_submissions" : "donations";
  const statusColumn = isVolunteer ? "payment_status" : "status";
  const claimedAt = new Date().toISOString();
  const { data: claim, error: claimError } = await supabase
    .from(table)
    .update({ confirmation_email_sent_at: claimedAt })
    .eq("id", record.id)
    .eq(statusColumn, "paid")
    .is("confirmation_email_sent_at", null)
    .select("id")
    .maybeSingle();

  if (claimError) {
    console.error("Could not claim the payment confirmation email:", claimError);
    return Response.json({ error: "Could not prepare confirmation email." }, { status: 500 });
  }
  if (!claim) {
    return Response.json({ sent: false, reason: "already-sent-or-not-paid" });
  }

  let photo;
  try {
    if (isVolunteer) {
      const photoPath = record.photo_path;
      if (typeof photoPath !== "string" || !/^registrations\/[0-9a-f-]+\.(jpg|png)$/i.test(photoPath)) {
        throw new Error("Volunteer photo path is invalid.");
      }

      const { data, error } = await supabase.storage
        .from("volunteer-photos")
        .download(photoPath);
      if (error || !data) throw error || new Error("Volunteer photo was not found.");

      const contentType = photoPath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
      photo = { buffer: Buffer.from(await data.arrayBuffer()), contentType };
    }

    const supportType = isVolunteer ? "volunteer" : "donation";
    const details = {
      name: name.trim(),
      cause,
      amount,
    };
    const pdf = await createConfirmationPdf({
      supportType,
      details,
      photo,
      paidAt: record.paid_at,
    });
    const safeName = escapeHtml(details.name);
    const subject = isVolunteer
      ? "Thank you for joining our volunteer team"
      : "Thank you for your generous donation";
    const message = isVolunteer
      ? `Thank you for registering as a volunteer with Aai Ramai Devi Educational and Social Institution, Ghonse. Your payment has been verified, and your personalized volunteer card is attached.`
      : `Thank you for supporting Aai Ramai Devi Educational and Social Institution, Ghonse. Your donation of INR ${new Intl.NumberFormat("en-IN").format(amount)} has been verified, and your personalized thank-you card is attached.`;
    const html = `
      <p>Dear ${safeName},</p>
      <p>${escapeHtml(message)}</p>
      <p>With gratitude,<br />Aai Ramai Devi Educational and Social Institution</p>
    `;
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: sender, pass: appPassword },
    });

    await transporter.sendMail({
      from: { name: "Aai Ramai Devi Foundation", address: sender },
      to: email,
      subject,
      text: `Dear ${details.name},\n\n${message}\n\nWith gratitude,\nAai Ramai Devi Educational and Social Institution`,
      html,
      attachments: [{
        filename: isVolunteer
          ? "aai-remai-devi-volunteer-card.pdf"
          : "aai-remai-devi-donation-thank-you.pdf",
        content: pdf,
        contentType: "application/pdf",
      }],
    });

    return Response.json({ sent: true });
  } catch (error) {
    console.error("Payment confirmation email delivery failed:", error);
    const { error: releaseError } = await supabase
      .from(table)
      .update({ confirmation_email_sent_at: null })
      .eq("id", record.id)
      .eq("confirmation_email_sent_at", claimedAt);

    if (releaseError) {
      console.error("Could not release the payment confirmation email claim:", releaseError);
    }

    return Response.json({ error: "Could not send the payment confirmation email." }, { status: 502 });
  }
}
