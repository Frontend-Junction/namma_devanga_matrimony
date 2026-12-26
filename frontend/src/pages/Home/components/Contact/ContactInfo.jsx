import { Mail, Phone, MapPin, ShieldCheck, ArrowUpRight } from "lucide-react";

import { FaWhatsapp } from "react-icons/fa";

import { CONTACT_DETAILS } from "../../../../constants/contact";

const ContactInfo = () => {
  const { whatsapp, phone, email, location } = CONTACT_DETAILS;

  const contactItems = [
    {
      id: "whatsapp",
      icon: FaWhatsapp,
      title: "WhatsApp Support",
      description: "Chat with our support team.",
      value: whatsapp ? `+${whatsapp}` : "Coming soon",
      href: whatsapp ? `https://wa.me/${whatsapp}` : null,
      external: true,
      iconClass: "bg-[#25D366] text-white",
    },
    {
      id: "email",
      icon: Mail,
      title: "Email Support",
      description: "Send us your questions or feedback.",
      value: email || "Coming soon",
      href: email ? `mailto:${email}` : null,
      iconClass: "bg-primary text-white",
    },
    {
      id: "phone",
      icon: Phone,
      title: "Call Us",
      description: "Speak with our support team.",
      value: phone || "Coming soon",
      href: phone ? `tel:${phone}` : null,
      iconClass: "bg-primary-dark text-white",
    },
    {
      id: "location",
      icon: MapPin,
      title: "Serving Across India",
      description: "Connecting Devanga and Nekar families nationwide.",
      value: location,
      href: null,
      iconClass: "bg-accent text-primary-dark",
    },
  ];

  return (
    <div className="space-y-7">
      {/* Contact Heading */}

      <div>
        <h3 className="text-2xl font-bold text-primary">Connect With Us</h3>

        <p className="mt-3 leading-7 text-text-muted">
          Whether you need help creating your biodata, managing your profile, or
          understanding our services, we are here to guide you.
        </p>
      </div>

      {/* Contact Information */}

      <div className="space-y-6">
        {contactItems.map((item) => {
          const Icon = item.icon;

          return (
            <div key={item.id} className="group flex items-start gap-4">
              <div
                className={`
                  flex size-13 shrink-0
                  items-center justify-center
                  rounded-xl shadow-sm
                  transition-transform duration-300
                  group-hover:scale-105
                  motion-reduce:transform-none
                  ${item.iconClass}
                `}
              >
                <Icon size={24} aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="font-bold text-primary">{item.title}</h4>

                <p className="mt-1 text-sm leading-6 text-text-muted">
                  {item.description}
                </p>

                {item.href ? (
                  <a
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    className="
                      mt-1 inline-flex items-center
                      gap-1 break-all text-sm
                      font-semibold text-primary
                      hover:underline
                    "
                  >
                    {item.value}

                    {item.external && <ArrowUpRight size={14} />}
                  </a>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-primary">
                    {item.value}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Privacy Information */}

      <div
        className="
          rounded-2xl border border-accent/25
          bg-cream p-5
        "
      >
        <div className="flex items-center gap-3">
          <ShieldCheck
            size={25}
            className="shrink-0 text-primary"
            aria-hidden="true"
          />

          <h4 className="font-bold text-primary">Your Privacy Matters</h4>
        </div>

        <p className="mt-3 text-sm leading-7 text-text-muted">
          Please do not share passwords, OTPs, financial information, or
          sensitive personal documents through the contact form.
        </p>
      </div>
    </div>
  );
};

export default ContactInfo;
