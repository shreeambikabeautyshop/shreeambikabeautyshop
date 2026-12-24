import { Metadata } from "next";
import FAQClient from "./FAQClient";

export const metadata: Metadata = {
  title: "FAQ | Shree Ambika Beauty Shop Mumbai — Orders, Delivery, Returns & More",
  description:
    "Got questions? ✅ How to order on WhatsApp · ⚡ Same-day delivery Mumbai · 🚚 Pan India shipping · 💳 COD & UPI · Returns policy — all answered. Call/WhatsApp Vinod: +91 82914 55297.",
  alternates: { canonical: "https://www.shreeambikabeauty.com/faq" },
  openGraph: {
    title: "FAQ | Shree Ambika Beauty Shop Mumbai — Ordering, Delivery & Products",
    description:
      "Got questions? Find answers about ordering, delivery, returns, and more at Shree Ambika Beauty Shop Mumbai. WhatsApp +918291455297.",
    url: "https://www.shreeambikabeauty.com/faq",
    siteName: "Shree Ambika Beauty Shop",
    images: [
      {
        url: "https://res.cloudinary.com/zjlchjal/image/upload/v1784047036/slider-1_orhz8e.png",
        width: 1200,
        height: 630,
        alt: "FAQ — Shree Ambika Beauty Shop Mumbai",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
};

export default function FAQPage() {
  // FAQPage JSON-LD — enables Google FAQ rich results and AEO featured snippets
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      { "@type": "Question", name: "How do I place an order at Shree Ambika Beauty Shop?", acceptedAnswer: { "@type": "Answer", text: "WhatsApp Vinod at +91 82914 55297. Browse products at shreeambikabeauty.com, then send the product name and quantity via WhatsApp. No app download needed." } },
      { "@type": "Question", name: "Is delivery free from Shree Ambika Beauty Shop?", acceptedAnswer: { "@type": "Answer", text: "Yes, free delivery on all orders above ₹999 Pan India. Below ₹999 a flat ₹79 shipping fee applies. Same-day delivery available in Mumbai for orders before 2 PM." } },
      { "@type": "Question", name: "Are all products at Shree Ambika 100% original?", acceptedAnswer: { "@type": "Answer", text: "Yes, 100%. Every product is sourced directly from authorized brand distributors. Shree Ambika Beauty Shop has been in business since 2001 with a reputation built entirely on authenticity." } },
      { "@type": "Question", name: "How long does delivery take from Shree Ambika Beauty Shop?", acceptedAnswer: { "@type": "Answer", text: "Same-day delivery in Mumbai for orders before 2 PM. Pan India delivery takes 4–7 working days. International orders vary — WhatsApp Vinod for a quote." } },
      { "@type": "Question", name: "What is the return policy at Shree Ambika Beauty Shop?", acceptedAnswer: { "@type": "Answer", text: "Returns accepted within 3 days of delivery for defective or wrong items. Product must be unused and in original sealed packaging. WhatsApp Vinod at +918291455297 within 3 days to initiate a return." } },
      { "@type": "Question", name: "What beauty brands does Shree Ambika Beauty Shop stock?", acceptedAnswer: { "@type": "Answer", text: "500+ brands including Lakme, Maybelline, L'Oréal, SUGAR Cosmetics, Pilgrim, Wella, Garnier, Mamaearth, Biotique, Neutrogena, Cetaphil, Himalaya, Swiss Beauty, Insight Professional, Schwarzkopf, Matrix and many more." } },
      { "@type": "Question", name: "Where is Shree Ambika Beauty Shop located?", acceptedAnswer: { "@type": "Answer", text: "Shop No. 8, Ashapura Shopping Centre, C S Complex, Road No. 2, Near Shanji Hotel, Anand Nagar, Dahisar East, Mumbai 400068. Near Anand Nagar Metro Station, Western Line." } },
      { "@type": "Question", name: "What payment methods does Shree Ambika accept?", acceptedAnswer: { "@type": "Answer", text: "UPI (Google Pay, PhonePe, Paytm), credit/debit cards, net banking, and Cash on Delivery (COD). Cash payment also available for in-store and Mumbai same-day delivery orders." } },
      { "@type": "Question", name: "Does Shree Ambika Beauty Shop deliver Pan India?", acceptedAnswer: { "@type": "Answer", text: "Yes, we deliver to every city, town and village across India via Delhivery, Blue Dart and DTDC. Standard delivery 4–7 working days. International shipping also available." } },
      { "@type": "Question", name: "What are the store hours of Shree Ambika Beauty Shop?", acceptedAnswer: { "@type": "Answer", text: "Open Monday to Sunday, 9:00 AM to 10:00 PM, 365 days a year. Closed only on Holi and Election Day." } },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <FAQClient />
    </>
  );
}
