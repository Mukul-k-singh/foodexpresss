import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FiZap,
  FiInstagram,
  FiFacebook,
  FiLinkedin,
  FiYoutube,
  FiArrowRight,
} from "react-icons/fi";
import { FaXTwitter } from "react-icons/fa6";

const quick = [
  ["Home", "/"],
  ["Restaurants", "/restaurants"],
  ["Explore Menu", "/menu"],
  ["My Orders", "/orders"],
  ["About Us", "/about"],
  ["Contact Us", "/contact"],
];
const help = [
  ["Help Center", "/help"],
  ["Frequently Asked Questions", "/faq"],
  ["Order Tracking", "/orders"],
  ["Cancellation Policy", "/cancellation"],
  ["Refund Policy", "/refund"],
  ["Terms and Conditions", "/terms"],
  ["Privacy Policy", "/privacy"],
];
function ContactDetails() {
  return (
    <div className="contact-lines">
      <span>support@foodexpress.example</span>
      <span>+91 XXXXX XXXXX (Demo)</span>
      <span>
        FoodExpress Tower, Sector 62, Noida, Uttar Pradesh, India
        <br />
        (Fictional demo address)
      </span>
      <span>Monday to Sunday, 9 AM to 10 PM</span>
    </div>
  );
}
export function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
export function Footer() {
  return (
    <footer>
      <div className="foot-wrap">
        <div className="foot-cols">
          <div>
            <Link className="logo" to="/">
              <i>
                <FiZap />
              </i>
              Food<span>Express</span>
            </Link>
            <h4>About FoodExpress</h4>
            <p>
              Explore neighbourhood kitchens, build a meal and follow its
              journey from the kitchen to your door.
            </p>
            <strong>Your favourite food, delivered fresh.</strong>
            <div className="socials">
              {[
                [FiInstagram, "Instagram"],
                [FiFacebook, "Facebook"],
                [FaXTwitter, "X"],
                [FiLinkedin, "LinkedIn"],
                [FiYoutube, "YouTube"],
              ].map(([Icon, label]) => (
                <span
                  role="img"
                  key={label}
                  aria-label={label + " unavailable"}
                  title={label + " · unavailable in demo"}
                >
                  <Icon />
                </span>
              ))}
            </div>
            <span className="fine">Social links unavailable in this demo</span>
          </div>
          {[
            [quick, "Quick Links"],
            [help, "Help & Support"],
          ].map(([links, title]) => (
            <div key={title}>
              <h4>{title}</h4>
              {links.map(([name, path]) => (
                <Link key={path} to={path}>
                  {name}
                </Link>
              ))}
            </div>
          ))}
          <div>
            <h4>Contact Information</h4>
            <ContactDetails />
          </div>
        </div>
        <div className="foot-end">
          <span>
            © {new Date().getFullYear()} FoodExpress. All rights reserved.
          </span>
          <span>Made with ❤️ in India.</span>
        </div>
        <div className="fine">
          FoodExpress is a demonstration project. Business and contact details
          are fictional.
        </div>
      </div>
    </footer>
  );
}
const faqs = [
  [
    "How do I place an order?",
    "Sign in as a customer, choose a dish and open your bag. Add or select an address, choose a payment simulation and confirm the total.",
  ],
  [
    "Can I order from two restaurants?",
    "Each cart belongs to one kitchen. Adding a dish from a different kitchen asks you to replace the current cart.",
  ],
  [
    "Where can I track my delivery?",
    "Open My Orders to follow the timeline. If your partner shares a location, you’ll see the last coordinates and update time. Share your delivery OTP only at handover.",
  ],
  [
    "How do offers work?",
    "The price beside a crossed-out price already includes the menu discount. Apply a valid coupon in the cart to see the recalculated total.",
  ],
  [
    "How do I cancel or request a refund?",
    "Cancel a placed order before acceptance. For a paid, delivered order, open Help & reviews in My Orders and give a reason for your refund request.",
  ],
  [
    "Can I contact a real support agent?",
    "No. This is a fictional service. The contact form creates a local draft only. For an order-specific demo complaint, use Help & reviews in My Orders.",
  ],
  [
    "What does the delivery time mean?",
    "Times are illustrative menu estimates. They do not incorporate current traffic or your location.",
  ],
];
const content = {
  about: [
    "About Us",
    "Your favourite food, delivered fresh.",
    "FoodExpress is a fictional food delivery marketplace. Explore Bengaluru-inspired menus, from a quick dosa at Tiffin Junction to a family meal from Mirchi House.",
    "The demo connects customers, restaurant owners, delivery partners and administrators. Try a simulated checkout and follow your order as each role updates it.",
  ],
  help: [
    "Help Center",
    "What can we help you with?",
    "For an existing order, open My Orders and expand Help & reviews. You can record a demo complaint there.",
  ],
  faq: ["Frequently Asked Questions", "Ordering, payments and delivery"],
  cancellation: [
    "Cancellation Policy",
    "Before the kitchen accepts",
    "Customers can cancel while the order is marked PLACED. Open My Orders and confirm the cancellation. After acceptance, a demo administrator can cancel before pickup.",
    "Cancelled cash-on-delivery payments are voided. A paid cancellation creates a pending refund request.",
  ],
  refund: [
    "Refund Policy",
    "How simulated refunds work",
    "Paid orders that are cancelled or rejected generate a pending request. For a delivered, paid order, use Help & reviews to request a refund once.",
    "An administrator approves or rejects the request. Approval marks the payment as refunded. Check Refunds under Profile for the decision. No money moves.",
  ],
  privacy: [
    "Privacy Policy",
    "What this demo stores",
    "The application stores account details, hashed passwords, addresses, favourites, orders, reviews and support records in MongoDB. A refresh cookie keeps you signed in.",
    "Use Current Location requests one browser position. Area searches and pins rounded to three decimals go to Photon. OpenStreetMap receives requests for the map tiles in view. Saving an address stores its exact pin. Each order retains a private snapshot even after you edit your address.",
    "Partners can choose to share a location with an order. Participants can see the latest shared coordinates. The contact draft stays on your device.",
    "Use fictional information. Demo records persist until removed by the database operator. Signing out ends your session and leaves stored records intact.",
  ],
  terms: [
    "Terms and Conditions",
    "Using the demonstration",
    "Use fictional details and only accounts you are permitted to access. Menu images are illustrative. Ratings, prices and delivery estimates represent demo data.",
    "There is no real restaurant contract, delivery, payment, refund or customer support. Account approval and order status rules are simulated by the application.",
  ],
  contact: [
    "Contact Us",
    "Prepare a demo enquiry",
    "This form checks your details and downloads a text file on your device. Nothing is submitted to FoodExpress or sent by email. Please use fictional details.",
  ],
};
function Enquiry() {
  const [message, M] = useState("");
  return (
    <form
      className="enquiry"
      onChange={() => M("")}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const [name, email, note] = ["name", "email", "message"].map((k) =>
          data.get(k).trim(),
        );
        if (
          name.length < 2 ||
          note.length < 10 ||
          !/^\S+@[^@\s]+\.[^@\s]+$/.test(email)
        )
          return M(
            "Enter a name of at least 2 characters, a valid email and at least 10 characters of message text.",
          );
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([[name, email, note].join("\n\n")], { type: "text/plain" }),
        );
        a.download = "foodexpress-demo-enquiry.txt";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        M("Demo draft prepared. No email was sent.");
      }}
    >
      <label>
        Name
        <input required name="name" minLength="2" maxLength="80" />
      </label>
      <label>
        Email
        <input required type="email" name="email" maxLength="254" />
      </label>
      <label>
        Message
        <textarea
          name="message"
          required
          minLength="10"
          maxLength="1200"
          rows="5"
        />
      </label>
      <button className="primary">Download demo draft</button>
      <div aria-live="polite">{message}</div>
    </form>
  );
}
export function Info({ page }) {
  const [title, subtitle, ...paragraphs] = content[page];
  return (
    <section className="info-page">
      <small>FoodExpress · Demonstration content</small>
      <h1 className="page-title">{title}</h1>
      <h2>{subtitle}</h2>
      {paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {page === "contact" && (
        <>
          <ContactDetails />
          <Enquiry />
        </>
      )}
      {page === "help" && (
        <div className="help-grid">
          {[help[2], help[1], help[3], help[4], quick[5]].map(
            ([name, path]) => (
              <Link key={path} to={path}>
                {name}
                <FiArrowRight />
              </Link>
            ),
          )}
        </div>
      )}
      {page === "faq" &&
        faqs.map(([title, text]) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{text}</p>
          </details>
        ))}
      {["cancellation", "refund"].includes(page) && (
        <div className="row">
          <Link to="/orders">My Orders →</Link>
          <Link to={page === "refund" ? "/cancellation" : "/refund"}>
            {page === "refund" ? "Cancellation Policy" : "Refund Policy"} →
          </Link>
        </div>
      )}
      {page === "about" && <Link to="/menu">Explore menu →</Link>}
    </section>
  );
}
export const infoPages = Object.keys(content);
