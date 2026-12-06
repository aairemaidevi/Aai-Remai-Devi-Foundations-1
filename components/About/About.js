"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { jsPDF } from "jspdf";
import styles from "./About.module.css";
import { supabase } from "@/lib/supabaseClient";
import { getSiteImageUrl } from "@/lib/siteImages";

const CAUSES = [
  ["education", "Education"],
  ["livelihoods", "Livelihoods"],
  ["health", "Health and wellbeing"],
  ["women", "Women-led communities"],
];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png"];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

function formatRupees(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function createTextImage(text, { width, height, fontSize, color, align = "left" }) {
  const canvas = globalThis.document.createElement("canvas");
  const scale = 3;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the thank-you card artwork.");

  context.scale(scale, scale);
  context.fillStyle = color;
  context.font = `700 ${fontSize}px "Nirmala UI", "Noto Sans Devanagari", sans-serif`;
  context.textAlign = align;
  context.textBaseline = "middle";
  context.fillText(text, align === "center" ? width / 2 : 2, height / 2, width - 4);
  return canvas.toDataURL("image/png");
}

function loadImageAsDataUrl(source) {
  return new Promise((resolve, reject) => {
    const image = new globalThis.Image();
    image.onload = () => {
      const size = 512;
      const canvas = globalThis.document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not prepare the foundation logo."));
        return;
      }

      context.fillStyle = "#fffefa";
      context.fillRect(0, 0, size, size);
      context.save();
      context.beginPath();
      context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      context.clip();
      context.drawImage(image, 0, 0, size, size);
      context.restore();
      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    image.onerror = () => reject(new Error("Could not load the foundation logo."));
    image.src = source;
  });
}

async function createSupportCardPdf({ supportType, details, photo }) {
  const isDonation = supportType === "donation";
  const card = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [190, 110],
  });
  const officialLogo = await loadImageAsDataUrl("/BATCH.jpg");
  const photoData = !isDonation && photo ? await readFileAsDataUrl(photo) : null;

  card.setFillColor(250, 248, 242);
  card.rect(0, 0, 190, 110, "F");
  card.setFillColor(255, 254, 250);
  card.setDrawColor(225, 211, 170);
  card.setLineWidth(0.35);
  card.roundedRect(9, 8, 172, 94, 6, 6, "FD");

  card.setDrawColor(245, 239, 224);
  card.setLineWidth(0.3);
  [7, 11, 15].forEach((radius) => card.circle(164, 19, radius, "S"));

  card.addImage(
    officialLogo,
    "JPEG",
    16,
    14.5,
    14,
    14,
  );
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
    photoData ? 43 : 17,
    45,
    { maxWidth: photoData ? 125 : 145 },
  );
  card.setTextColor(103, 101, 96);
  card.setFont("helvetica", "normal");
  card.setFontSize(6.5);
  card.text(
    isDonation
      ? "Your generosity helps create brighter opportunities for our community."
      : "Your time and care help our community grow stronger.",
    photoData ? 43 : 17,
    52,
    { maxWidth: photoData ? 125 : 145 },
  );
  card.setTextColor(15, 27, 61);
  card.setFont("helvetica", "bold");
  card.setFontSize(12);
  card.text(details.name, photoData ? 43 : 17, 58, { maxWidth: photoData ? 125 : 145 });
  const cause = CAUSES.find(([value]) => value === details.cause)?.[1] || details.cause;
  card.setTextColor(103, 101, 96);
  card.setFont("helvetica", "normal");
  card.setFontSize(6.5);
  card.text(
    isDonation ? `Your gift supports ${cause}` : `Supporting ${cause} & community`,
    photoData ? 43 : 17,
    63,
    { maxWidth: photoData ? 125 : 145 },
  );

  if (photoData) {
    const format = photo.type === "image/png" ? "PNG" : "JPEG";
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

  card.setFillColor(15, 27, 61);
  card.roundedRect(17, 73, 156, 19, 3, 3, "F");
  card.setTextColor(246, 213, 130);
  card.setFont("helvetica", "bold");
  card.setFontSize(4.5);
  card.text(isDonation ? "DONATION" : "REGISTRATION CONTRIBUTION", 21, 79);
  card.addImage(
    createTextImage(`₹${(isDonation ? details.amount : 101).toLocaleString("en-IN")}`, {
      width: 48,
      height: 9,
      fontSize: 6,
      color: "#ffffff",
    }),
    "PNG",
    20,
    81,
    48,
    9,
  );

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
  card.text(new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }), 152, 87);

  card.save(isDonation ? "aai-remai-devi-donation-thank-you.pdf" : "aai-remai-devi-volunteer-card.pdf");
}

function createConfirmationPdf({ supportType, details, photo }) {
  return createSupportCardPdf({ supportType, details, photo });
}

function getSubmissionErrorMessage(error) {
  if (error?.code === "42501") {
    return "Supabase blocked this submission. Apply the updated supabase/setup.sql policies in your Supabase SQL Editor.";
  }

  if (["42703", "PGRST204", "PGRST205"].includes(error?.code)) {
    return "The Supabase tables are not up to date. Run the latest supabase/setup.sql in your Supabase SQL Editor, wait a few seconds, then reload this page.";
  }

  return "We could not save your details. Please check them and try again.";
}

export default function About() {
  const [supportType, setSupportType] = useState(null);
  const [stage, setStage] = useState("choose");
  const [details, setDetails] = useState(null);
  const [volunteerPhoto, setVolunteerPhoto] = useState(null);
  const [qrUrl, setQrUrl] = useState("");
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState("");
  const [qrRetry, setQrRetry] = useState(0);
  const [submissionError, setSubmissionError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [recordId, setRecordId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (stage !== "payment" || !supportType) return undefined;

    let isCurrent = true;
    async function loadPaymentQr() {
      setQrLoading(true);
      setQrError("");
      setQrUrl("");

      if (supportType === "donation") {
        setQrUrl(getSiteImageUrl("Payment/WhatsApp Image 2026-11-29 at 16.02.48.jpeg"));
        setQrLoading(false);
        return;
      }

      const { data: config, error } = await supabase
        .from("payment_qr_config")
        .select("storage_bucket, storage_path")
        .eq("kind", supportType)
        .eq("active", true)
        .maybeSingle();

      if (!isCurrent) return;
      if (error) {
        if (["PGRST205", "42P01"].includes(error.code)) {
          setQrError("Payment QR setup is not installed yet. Run supabase/setup.sql in the Supabase SQL Editor, then add an active QR configuration for this payment type.");
        } else {
          console.error("Could not load the payment QR configuration:", error);
          setQrError("The payment QR could not be loaded. Please try again later.");
        }
        setQrLoading(false);
        return;
      }

      if (!config?.storage_bucket || !config?.storage_path) {
        setQrError("No active QR is configured for this payment type yet. Add its Supabase bucket and file path to payment_qr_config.");
        setQrLoading(false);
        return;
      }

      const { data: signedImage, error: signedUrlError } = await supabase.storage
        .from(config.storage_bucket)
        .createSignedUrl(config.storage_path, 60 * 60);

      if (!isCurrent) return;
      if (signedUrlError || !signedImage?.signedUrl) {
        console.error("Could not create a signed URL for the payment QR:", signedUrlError);
        setQrError("The payment QR could not be loaded. Please try again later.");
      } else {
        setQrUrl(signedImage.signedUrl);
      }
      setQrLoading(false);
    }

    loadPaymentQr();
    return () => {
      isCurrent = false;
    };
  }, [stage, supportType, qrRetry]);

  function startFlow(type) {
    setSupportType(type);
    setDetails(null);
    setVolunteerPhoto(null);
    setSubmissionError("");
    setStatusMessage("");
    setStage("details");
  }

  function continueToPayment(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const amount = Number(formData.get("customAmount") || formData.get("amount"));

    if (supportType === "donation" && (!Number.isSafeInteger(amount) || amount <= 0)) {
      setSubmissionError("Enter a valid donation amount in whole rupees.");
      return;
    }

    if (supportType === "volunteer" && !volunteerPhoto) {
      setSubmissionError("Please add a volunteer photo to continue.");
      return;
    }

    setDetails({
      name: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      mobile: String(formData.get("mobile") || "").trim(),
      address: String(formData.get("address") || "").trim(),
      interests: String(formData.get("interests") || "").trim(),
      cause: String(formData.get("cause") || ""),
      amount,
      frequency: String(formData.get("frequency") || "once"),
    });
    setSubmissionError("");
    setStage("payment");
  }

  async function submitPaymentReference(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const paymentReference = String(formData.get("paymentReference") || "").trim();

    if (paymentReference.length < 6 || paymentReference.length > 64) {
      setSubmissionError("Enter a valid UTR or transaction reference (6–64 characters).");
      return;
    }

    setIsSubmitting(true);
    setSubmissionError("");
    setStatusMessage("");
    const id = crypto.randomUUID();

    try {
      if (supportType === "volunteer") {
        const extension = volunteerPhoto.type === "image/png" ? "png" : "jpg";
        const photoPath = `registrations/${id}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("volunteer-photos")
          .upload(photoPath, volunteerPhoto, {
            contentType: volunteerPhoto.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { error } = await supabase.from("volunteer_submissions").insert({
          id,
          name: details.name,
          email: details.email,
          mobile: details.mobile,
          address: details.address,
          cause: details.cause,
          interests: details.interests,
          photo_path: photoPath,
          registration_fee_paise: 10100,
          payment_reference: paymentReference,
          payment_status: "pending",
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.from("donations").insert({
          id,
          donor_name: details.name,
          donor_email: details.email,
          donor_mobile: details.mobile,
          cause: details.cause,
          frequency: details.frequency,
          amount_paise: details.amount * 100,
          payment_reference: paymentReference,
          status: "pending",
        });
        if (error) throw error;
      }

      setRecordId(id);
      setStage("pending");
      setStatusMessage("Your payment reference was submitted and is waiting for verification.");
    } catch (error) {
      console.error("Could not save the payment submission:", error);
      setSubmissionError(getSubmissionErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function checkPaymentStatus() {
    setIsChecking(true);
    setStatusMessage("");
    const functionName = supportType === "volunteer"
      ? "get_volunteer_payment_status"
      : "get_donation_payment_status";
    const { data, error } = await supabase.rpc(functionName, { submission_id: recordId });
    setIsChecking(false);

    if (error) {
      console.error("Could not check the payment status:", error);
      setSubmissionError("We could not check the payment status. Please try again.");
      return;
    }

    if (data === "paid") {
      setSubmissionError("");
      setStage("verified");
      setStatusMessage("Payment verified—thank you for supporting our community.");
    } else if (data === "failed" || data === "refunded") {
      setSubmissionError("This payment was not verified. Please contact the foundation for help.");
    } else if (data === null) {
      setSubmissionError("We could not find this submission. Please contact the foundation with your reference.");
    } else {
      setStatusMessage("Payment is still awaiting verification. You can check again later.");
    }
  }

  async function downloadCard() {
    setIsDownloading(true);
    try {
      await createConfirmationPdf({ supportType, details, photo: volunteerPhoto });
    } catch (error) {
      console.error("Could not create the confirmation PDF:", error);
      setSubmissionError("We could not create the PDF card. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  }

  function resetFlow() {
    setSupportType(null);
    setDetails(null);
    setVolunteerPhoto(null);
    setQrUrl("");
    setQrError("");
    setSubmissionError("");
    setStatusMessage("");
    setRecordId("");
    setStage("choose");
  }

  return (
    <section className={styles.section} id="get-involved">
      <div className={`container ${styles.layout}`}>
        <div className={styles.mediaPanel}>
          <Image
            className={styles.media}
            src="/3.jpeg"
            alt="Foundation members celebrating their community work together"
            fill
            priority
            sizes="(max-width: 860px) 100vw, 58vw"
          />
          <div className={styles.mediaShade} />
          <div className={styles.mediaContent}>
            <span className={styles.mediaEyebrow}>आई रेमाई देवी</span>
            <h2 className={styles.title}>Be part of a stronger future</h2>
            <p className={styles.text}>
              Every act of kindness can open a door. Your support helps rural
              families access education, health, and new opportunities. Give
              what you can—or share your time and skills with our community.
            </p>
            <div className={styles.pillarsRow}>
              <span>सेवा — Service</span>
              <span>संस्कार — Sanskar</span>
              <span>समर्पण — Dedication</span>
            </div>
          </div>
        </div>

        <div className={styles.card} id="donate">
          {stage === "choose" && (
            <div className={styles.choiceScreen}>
              <span className={styles.kicker}>MAKE A DIFFERENCE</span>
              <h3 className={styles.cardTitle}>Get involved</h3>
              <p className={styles.cardText}>
                Choose how you would like to stand with our community.
              </p>
              <div className={styles.actionCards}>
                <button className={styles.actionButton} type="button" onClick={() => startFlow("donation")}>
                  <span className={styles.actionIcon} aria-hidden="true">♥</span>
                  <span className={styles.actionLabel}>Donate</span>
                  <span className={styles.actionDescription}>Support the cause you care about.</span>
                  <span className={styles.actionArrow} aria-hidden="true">→</span>
                </button>
                <button className={styles.actionButton} type="button" onClick={() => startFlow("volunteer")}>
                  <span className={styles.actionIcon} aria-hidden="true">✦</span>
                  <span className={styles.actionLabel}>Volunteer</span>
                  <span className={styles.actionDescription}>Give your time, skills, and care.</span>
                  <span className={styles.actionArrow} aria-hidden="true">→</span>
                </button>
              </div>
              <p className={styles.trustNote}>Your details are handled securely through Supabase.</p>
            </div>
          )}

          {stage === "details" && (
            <div className={styles.flowScreen}>
              <button className={styles.backButton} type="button" onClick={resetFlow}>← All ways to help</button>
              <span className={styles.kicker}>{supportType === "donation" ? "YOUR GIFT" : "JOIN OUR TEAM"}</span>
              <h3 className={styles.cardTitle}>{supportType === "donation" ? "Make a donation" : "Volunteer with us"}</h3>
              <p className={styles.cardText}>
                {supportType === "donation"
                  ? "Tell us a little about yourself and choose the amount you would like to give."
                  : "Share your details and a little about how you would like to help. Registration contribution: ₹101."}
              </p>
              <form className={styles.form} onSubmit={continueToPayment}>
                {submissionError && <p className={styles.errorMessage} role="alert">{submissionError}</p>}
                <label className={styles.label} htmlFor="support-name">Full name</label>
                <input className={styles.field} id="support-name" name="name" autoComplete="name" maxLength="120" required />
                <label className={styles.label} htmlFor="support-mobile">Mobile number</label>
                <input className={styles.field} id="support-mobile" name="mobile" type="tel" autoComplete="tel" maxLength="30" required />
                <label className={styles.label} htmlFor="support-email">Email address</label>
                <input className={styles.field} id="support-email" name="email" type="email" autoComplete="email" maxLength="254" required />

                <label className={styles.label} htmlFor="support-cause">Choose a cause</label>
                <select className={styles.field} id="support-cause" name="cause" defaultValue="education">
                  {CAUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>

                {supportType === "donation" ? (
                  <>
                    <span className={styles.label}>Donation amount (INR)</span>
                    <div className={styles.amountGrid}>
                      {[500, 1000, 2000, 5000].map((amount, index) => (
                        <label className={styles.amount} key={amount}>
                          <input type="radio" name="amount" value={amount} defaultChecked={index === 0} />
                          <span>{formatRupees(amount)}</span>
                        </label>
                      ))}
                    </div>
                    <label className={styles.label} htmlFor="custom-amount">Or enter another amount</label>
                    <input className={styles.field} id="custom-amount" name="customAmount" type="number" min="1" step="1" placeholder="Amount in ₹" />
                    <label className={styles.label} htmlFor="frequency">Donation frequency</label>
                    <select className={styles.field} id="frequency" name="frequency" defaultValue="once">
                      <option value="once">One-time donation</option>
                      <option value="monthly">Monthly donation</option>
                    </select>
                  </>
                ) : (
                  <>
                    <label className={styles.label} htmlFor="volunteer-address">Address</label>
                    <textarea className={`${styles.field} ${styles.address}`} id="volunteer-address" name="address" autoComplete="street-address" maxLength="1000" required />
                    <label className={styles.label} htmlFor="volunteer-interests">Skills or areas you would like to help with</label>
                    <textarea className={`${styles.field} ${styles.address}`} id="volunteer-interests" name="interests" maxLength="1000" placeholder="For example: teaching, health camps, event support" />
                    <label className={styles.label} htmlFor="volunteer-photo">Your photo</label>
                    <input
                      className={styles.fileField}
                      id="volunteer-photo"
                      name="photo"
                      type="file"
                      accept="image/jpeg,image/png"
                      required
                      onChange={(event) => {
                        const selected = event.target.files?.[0] || null;
                        if (selected && (!ALLOWED_PHOTO_TYPES.includes(selected.type) || selected.size > MAX_PHOTO_BYTES)) {
                          setVolunteerPhoto(null);
                          event.target.value = "";
                          setSubmissionError("Choose a JPG or PNG photo under 5 MB.");
                        } else {
                          setVolunteerPhoto(selected);
                          setSubmissionError("");
                        }
                      }}
                    />
                    <span className={styles.helpText}>JPG or PNG · maximum 5 MB. Your photo is stored in a private bucket.</span>
                  </>
                )}
                <button className={styles.primaryButton} type="submit">Continue to payment <span aria-hidden="true">→</span></button>
              </form>
            </div>
          )}

          {stage === "payment" && details && (
            <div className={styles.flowScreen}>
              <button className={styles.backButton} type="button" onClick={() => setStage("details")}>← Edit your details</button>
              <span className={styles.kicker}>SECURE PAYMENT</span>
              <h3 className={styles.cardTitle}>Scan to pay</h3>
              <p className={styles.cardText}>
                Pay {formatRupees(supportType === "donation" ? details.amount : 101)} using your banking app, then enter the UTR/reference number.
              </p>
              <div className={styles.paymentPanel}>
                {qrLoading && <p className={styles.qrMessage}>Loading secure QR…</p>}
                {!qrLoading && qrUrl && (
                  <Image className={styles.qrImage} src={qrUrl} alt="Payment QR code" width={220} height={220} unoptimized />
                )}
                {!qrLoading && qrError && (
                  <div className={styles.qrUnavailable}>
                    <p className={styles.qrMessage}>{qrError}</p>
                    <button className={styles.retryButton} type="button" onClick={() => setQrRetry((attempt) => attempt + 1)}>
                      Try loading QR again
                    </button>
                  </div>
                )}
              </div>
              <form className={styles.form} onSubmit={submitPaymentReference}>
                {submissionError && <p className={styles.errorMessage} role="alert">{submissionError}</p>}
                <label className={styles.label} htmlFor="payment-reference">UTR or transaction reference</label>
                <input className={styles.field} id="payment-reference" name="paymentReference" minLength="6" maxLength="64" required />
                <p className={styles.helpText}>Your submission stays pending until the foundation verifies the payment.</p>
                <button className={styles.primaryButton} type="submit" disabled={isSubmitting || !qrUrl}>
                  {isSubmitting ? "Submitting…" : "Submit payment reference"}
                </button>
              </form>
            </div>
          )}

          {stage === "pending" && (
            <div className={styles.statusScreen}>
              <span className={`${styles.statusMark} ${styles.pendingMark}`} aria-hidden="true">…</span>
              <span className={styles.kicker}>PAYMENT RECEIVED FOR REVIEW</span>
              <h3 className={styles.cardTitle}>Thank you, {details?.name}</h3>
              <p className={styles.cardText}>{statusMessage}</p>
              <p className={styles.referenceText}>Reference: <strong>{recordId}</strong></p>
              {submissionError && <p className={styles.errorMessage} role="alert">{submissionError}</p>}
              <button className={styles.primaryButton} type="button" onClick={checkPaymentStatus} disabled={isChecking}>
                {isChecking ? "Checking…" : "Check verification status"}
              </button>
              <p className={styles.helpText}>A downloadable PDF card will be available here once payment is verified. Keep this page open until then.</p>
            </div>
          )}

          {stage === "verified" && details && (
            <div className={styles.statusScreen}>
              <span className={`${styles.statusMark} ${styles.successMark}`} aria-hidden="true">✓</span>
              <span className={styles.kicker}>PAYMENT VERIFIED</span>
              <h3 className={styles.cardTitle}>Thank you, {details.name}!</h3>
              <p className={styles.cardText}>Your support means a great deal to our community.</p>
              {submissionError && <p className={styles.errorMessage} role="alert">{submissionError}</p>}
              <button className={styles.primaryButton} type="button" onClick={downloadCard} disabled={isDownloading}>
                {isDownloading ? "Preparing PDF…" : "Download your PDF card"}
              </button>
              <button className={styles.textButton} type="button" onClick={resetFlow}>Done</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
