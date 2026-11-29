import { ArrowUpRight, Github, Linkedin, Mail } from "lucide-react";
import { useApp } from "../context/AppContext";
import { CONFIG } from "../data/content";
import ContactBrain from "./ContactBrain";
import SectionHead, { containerStyle } from "./SectionHead";

const strip = (url: string) => url.replace(/^https?:\/\//, "");

export default function Contact() {
  const { t } = useApp();

  const links = [
    { icon: <Github size={20} />, label: "GitHub", value: strip(CONFIG.github), href: CONFIG.github, ext: true },
    { icon: <Mail size={20} />, label: "Email", value: CONFIG.email, href: `mailto:${CONFIG.email}`, ext: false },
    { icon: <Linkedin size={20} />, label: "LinkedIn", value: strip(CONFIG.linkedin), href: CONFIG.linkedin, ext: true },
  ];

  return (
    <section id="contact" className="contact-section">
      <div className="contact-ambient" aria-hidden="true" />

      <div className="contact-layout" style={containerStyle}>
        <div>
          <SectionHead num="05" tag={t.contact.tag} title={t.contact.title} reveal={false} />

          <div>
            <p className="contact-intro">{t.contact.intro}</p>
            <div className="contact-links">
              {links.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  {...(link.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="contact-link"
                >
                  <span className="contact-link-icon">{link.icon}</span>
                  <span className="contact-link-copy">
                    <span className="contact-link-label">{link.label}</span>
                    <span className="contact-link-value">{link.value}</span>
                  </span>
                  <ArrowUpRight className="contact-link-arrow" size={18} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
        <ContactBrain />
      </div>
    </section>
  );
}
