import { useApp } from "../context/AppContext";
import SectionHead, { sectionStyle, containerStyle } from "./SectionHead";

export default function About() {
  const { t } = useApp();
  return (
    <section id="about" style={sectionStyle}>
      <div style={containerStyle} className="about-layout">
        <div>
          <SectionHead num="01" tag={t.about.tag} title={t.about.title} />
          <div data-reveal>
            <p style={{ color: "#9aa3ba", fontSize: "1.08rem", marginBottom: 18 }}>{t.about.p1}</p>
            <p style={{ color: "#9aa3ba", fontSize: "1.08rem" }}>{t.about.p2}</p>
          </div>
        </div>
        <div data-reveal className="about-profile">
          <img className="about-portrait" src="/gabriel-portrait.jpg" alt="Gabriel Gordon Salas" width={1003} height={1600} loading="lazy" decoding="async" />
          {t.about.facts.map((f) => (
            <div key={f.k} style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "16px 0", borderBottom: "1px solid rgba(255,255,255,.08)", fontSize: ".95rem" }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", color: "#5b6480", fontSize: ".78rem", textTransform: "uppercase", letterSpacing: 1 }}>{f.k}</span>
              <span style={{ color: "#eef2fb", textAlign: "right", fontWeight: 500 }}>{f.v}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
