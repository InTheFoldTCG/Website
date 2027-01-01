import { useEffect, type ReactNode } from "react";

// Shown at the top of all three policy pages. Change it whenever the wording changes.
const EFFECTIVE_DATE = "January 1, 2027";
const EMAIL = "info@inthefoldtcg.com";

// Footer links used on every page
export function PolicyLinks({ newTab = false, className = "" }: { newTab?: boolean; className?: string }) {
  return (
    <nav aria-label="Policies" className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-muted-foreground ${className}`}>
      {[
        { label: "Order & Refund Policy", href: "/policies" },
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Accessibility", href: "/accessibility" },
      ].map(({ label, href }) => (
        <a
          key={href}
          href={href}
          target={newTab ? "_blank" : undefined}
          rel={newTab ? "noopener noreferrer" : undefined}
          className="underline underline-offset-4 py-1 hover:text-foreground transition-colors"
        >
          {label}
          {newTab && <span className="sr-only"> (opens in a new tab)</span>}
        </a>
      ))}
    </nav>
  );
}

function Email() {
  return (
    <a href={`mailto:${EMAIL}`} className="text-primary underline underline-offset-4">
      {EMAIL}
    </a>
  );
}

function PolicyPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `In The Fold TCG - ${title}`;
  }, [title]);
  return (
    <div className="min-h-screen bg-background text-foreground" style={{ fontFamily: "'Outfit', sans-serif" }}>
      <main className="max-w-3xl mx-auto px-6 py-12 sm:py-16 text-base leading-relaxed text-foreground/90">
        <a href="/" className="text-primary underline underline-offset-4">
          Back to In The Fold TCG
        </a>
        <h1 className="text-3xl sm:text-4xl font-bold uppercase text-foreground mt-8 mb-2" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
          {title}
        </h1>
        <p className="text-muted-foreground mb-10">Effective {EFFECTIVE_DATE}</p>
        <div className="space-y-8">{children}</div>
      </main>
      <footer className="border-t border-border py-8 px-6">
        <PolicyLinks />
      </footer>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-foreground" style={{ fontFamily: "'Chakra Petch', sans-serif" }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

const LIST = "list-disc pl-6 space-y-2";

export function OrderPolicy() {
  return (
    <PolicyPage title="Order & Refund Policy">
      <p>
        This policy covers custom cards, slabs and sticker sheets ordered from In The Fold TCG, a business of Sixfold Holdings LLC in
        Arizona. By placing an order, you agree to it.
      </p>

      <Section title="All sales are final">
        <p>
          <strong>We do not offer refunds, returns or exchanges on custom items.</strong> Each one is made just for you. Please check
          your photo, names, spelling and options before you order.
        </p>
        <p>
          If your item arrives damaged, or we made a mistake on it, email a photo and your order number to <Email /> within 7 days of
          receiving it. We will remake it at no cost.
        </p>
        <p>
          We will refund you if we are unable to make or ship your order. Nothing in this policy takes away any right you have under
          the law.
        </p>
      </Section>

      <Section title="Payment and cancellations">
        <ul className={LIST}>
          <li>Orders must be paid in full before we start making them. Sending the order form does not charge you.</li>
          <li>We send invoices from Sixfold Holdings.</li>
          <li>You can change or cancel an order any time before you pay. After payment, the order is final.</li>
          <li>We may turn down an order we are not able to make.</li>
        </ul>
      </Section>

      <Section title="Shipping">
        <ul className={LIST}>
          <li>
            <strong>We ship within 7 days after your payment is received.</strong> Delivery time after that depends on the carrier.
          </li>
          <li>We ship within the continental US only (48 states and DC).</li>
          <li>
            If we can&rsquo;t ship on time, we will contact you with a new date. You can agree to the new date or cancel for a full
            refund.
          </li>
          <li>Please check your address before you order. If a package comes back because the address was wrong, you may need to pay to ship it again.</li>
        </ul>
      </Section>

      <Section title="Pickup at a show">
        <p>
          Pickup is free at the show listed on the order form. If you can&rsquo;t make it, contact us and we will arrange another show
          or ship it for the regular shipping price.
        </p>
      </Section>

      <Section title="Your photos and text">
        <ul className={LIST}>
          <li>Only send photos and text you own or have permission to use.</li>
          <li>If a photo shows someone else, make sure they are okay with it. For a child, you must be the parent or guardian, or have their permission.</li>
          <li>We may turn down content that is illegal, hateful, sexual, or that belongs to someone else.</li>
          <li>
            If you check the box on the order form, we can use your photo and finished item in photos and videos on social media and
            our website, such as a video of us making it or showing it at a show. It&rsquo;s optional and doesn&rsquo;t change your
            order. If you change your mind, email <Email /> and we won&rsquo;t use it in anything new.
          </li>
          <li>If you are under 18, please have a parent or guardian place the order.</li>
        </ul>
      </Section>

      <Section title="About custom items">
        <ul className={LIST}>
          <li>Custom cards, slabs and stickers are novelty keepsakes. They are not official trading cards and can&rsquo;t be used in tournament play.</li>
          <li>The grade on a custom slab is one you choose. It is not a grade from PSA or any other grading company.</li>
          <li>Colors and holo patterns can look a little different in person than on a screen.</li>
          <li>
            In The Fold TCG is not affiliated with, sponsored by or endorsed by Nintendo, The Pok&eacute;mon Company, or any other game
            publisher or grading company.
          </li>
        </ul>
      </Section>

      <Section title="Questions">
        <p>
          Email <Email /> with your order number and we will help.
        </p>
      </Section>
    </PolicyPage>
  );
}

export function PrivacyPolicy() {
  return (
    <PolicyPage title="Privacy Policy">
      <p>
        This policy explains what information In The Fold TCG, a business of Sixfold Holdings LLC (&ldquo;we&rdquo;), collects through
        inthefoldtcg.com and how we use it.
      </p>

      <Section title="What we collect">
        <ul className={LIST}>
          <li><strong>Order details:</strong> your name, phone number and what you ordered. If we ship to you, also your email and shipping address.</li>
          <li><strong>Photos and text</strong> you send us for a custom item. These may show other people.</li>
          <li><strong>Your email</strong>, if you sign up for show updates.</li>
          <li><strong>Messages</strong> you send us.</li>
          <li><strong>Basic technical information</strong>, such as your IP address and device type, which our website host and font provider receive when a page loads.</li>
        </ul>
        <p>Payment is handled through an invoice or in person. We do not collect or store card numbers on this website.</p>
      </Section>

      <Section title="How we use it">
        <ul className={LIST}>
          <li>To make, invoice, ship or hand over your order, and to contact you about it.</li>
          <li>To feature your photo and finished item on social media and our website, if you checked that box on your order.</li>
          <li>To send show updates, if you signed up. Email us any time to be taken off the list.</li>
          <li>To answer questions, keep business and tax records, and keep the site secure.</li>
        </ul>
      </Section>

      <Section title="Who we share it with">
        <p>
          <strong>We do not sell your information or share it for advertising.</strong> We share it only with companies that help us run
          the business:
        </p>
        <ul className={LIST}>
          <li>Google, which stores orders, photos and email signups, and provides our fonts</li>
          <li>Vercel, which hosts this website</li>
          <li>Our bank and payment providers, for invoices and payments</li>
          <li>Shipping carriers, for deliveries</li>
          <li>Messaging services we use to get alerts about new orders</li>
        </ul>
        <p>We may also share information if the law requires it.</p>
      </Section>

      <Section title="Saved on your device">
        <p>
          The order form saves your unfinished order in your own browser so you don&rsquo;t lose it. It is cleared after you place the
          order, and you can clear it yourself in your browser settings. If you share a device, clear it if you don&rsquo;t finish. We do
          not use advertising or tracking cookies.
        </p>
      </Section>

      <Section title="Do Not Track">
        <p>
          We don&rsquo;t track you across other websites, so the site works the same whether or not your browser sends a Do Not Track
          signal. We don&rsquo;t allow advertisers to track you here.
        </p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep order details and photos as long as we need them to make your order, fix any problems with it, and keep the business
          and tax records we have to keep. You can ask us to delete your photos after your order is complete.
        </p>
      </Section>

      <Section title="Your choices">
        <p>
          You can ask to see, correct or delete your information, wherever you live, by emailing <Email />. We may need to keep some
          records, such as proof of a sale, when the law requires it.
        </p>
      </Section>

      <Section title="Children">
        <p>
          This site is not meant for children under 13 to use on their own, and we don&rsquo;t knowingly collect information from them.
          Parents and guardians may send photos of their own children for an order. If you think a child sent us information, email us
          and we will delete it.
        </p>
      </Section>

      <Section title="Security and changes">
        <p>
          We take reasonable steps to protect your information, but no website is completely secure. If we change this policy, we will
          post the new version here with a new date.
        </p>
      </Section>
    </PolicyPage>
  );
}

export function AccessibilityStatement() {
  return (
    <PolicyPage title="Accessibility">
      <p>In The Fold TCG wants everyone to be able to use our website, including people with disabilities.</p>

      <Section title="What we aim for">
        <p>
          We work toward the Web Content Accessibility Guidelines (WCAG) 2.1, Level AA. We check the site with automated tools and
          keyboard testing, and we fix problems as we find them.
        </p>
      </Section>

      <Section title="Known limits">
        <p>Some links lead to sites we don&rsquo;t control, such as our Collectr inventory, Instagram and event pages. Those may not meet the same standard.</p>
      </Section>

      <Section title="Need help?">
        <p>
          If something on the site doesn&rsquo;t work for you, email <Email /> and tell us which page and what happened. We can also take
          your order by email.
        </p>
      </Section>
    </PolicyPage>
  );
}
