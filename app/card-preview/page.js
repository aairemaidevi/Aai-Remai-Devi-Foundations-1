"use client";

import Image from "next/image";
import styles from "./page.module.css";

function PreviewCard({ kind, title, name, image, message }) {
  const isVolunteer = kind === "volunteer";

  return (
    <article className={`${styles.card} ${isVolunteer ? styles.volunteerCard : styles.donationCard}`}>
      <div className={styles.cardTop}>
        <Image className={styles.brandLogo} src="/BATCH.jpg" alt="" width={42} height={42} />
        <div>
          <p className={styles.brandName}>Aai Remai Devi</p>
          <p className={styles.brandSubtitle}>Education &amp; Social Foundation</p>
        </div>
        <span className={styles.sampleStamp}>SAMPLE</span>
      </div>

      <div className={styles.cardBody}>
        {isVolunteer && (
          <div className={styles.portrait}>
            {image ? <img src={image} alt="Sample volunteer portrait" /> : <span>AS</span>}
          </div>
        )}
        <div className={styles.cardCopy}>
          <p className={styles.cardEyebrow}>{isVolunteer ? "COMMUNITY VOLUNTEER" : "WITH GRATITUDE"}</p>
          <h2 className={styles.cardTitle}>{title}</h2>
          <p className={styles.thankYou}>{message}</p>
          <p className={styles.personName}>{name}</p>
          <p className={styles.causeLine}>
            {isVolunteer ? "Supporting Education & Community" : "Your gift supports Education"}
          </p>
        </div>
      </div>

      <div className={styles.cardFooter}>
        <div>
          <p className={styles.amountLabel}>{isVolunteer ? "REGISTRATION CONTRIBUTION" : "DONATION"}</p>
          <p className={styles.amount}>{isVolunteer ? "₹101" : "₹1,000"}</p>
        </div>
        <div className={styles.verified}>
          <span className={styles.check} aria-hidden="true">✓</span>
          <span>Payment verified<br /><small>03 Dec 2026</small></span>
        </div>
      </div>
    </article>
  );
}

export default function CardPreviewPage() {
  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <a className={styles.backLink} href="/#get-involved">← Back to Get Involved</a>
        <p className={styles.eyebrow}>CARD DESIGN PREVIEW</p>
        <h1>Thank-you &amp; volunteer cards</h1>
        <p className={styles.intro}>
          These are sample layouts only—not real registrations or payment receipts.
          The final PDF will use the verified person’s details and, for volunteers, their uploaded photo.
        </p>
        <button className={styles.printButton} type="button" onClick={() => window.print()}>
          Print or save this preview
        </button>
      </div>

      <section className={styles.cards} aria-label="Sample card designs">
        <PreviewCard
          kind="donation"
          title="Thank you for your generosity"
          name="Asha Sample"
          message="Your generosity helps create brighter opportunities for our community."
        />
        <PreviewCard
          kind="volunteer"
          title="Thank you for volunteering"
          name="Asha Sample"
          message="Your time and care help our community grow stronger."
        />
      </section>
      <p className={styles.notice}>
        The final card is issued only after payment verification. Names and payment details shown here are examples.
      </p>
    </main>
  );
}
