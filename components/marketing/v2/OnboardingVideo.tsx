import type { Locale } from "@/i18n/config";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";

const tour = {
  pt: { title: "Conheça o Mangora em 1 minuto e 48 segundos", label: "Apresentação do Mangora com narração em português" },
  en: { title: "Explore Mangora in 1 minute and 48 seconds", label: "Mangora product tour narrated in Portuguese" },
  es: { title: "Conoce Mangora en 1 minuto y 48 segundos", label: "Presentación de Mangora con narración en portugués" },
};

export default function OnboardingVideo({ locale }: { locale: Locale }) {
  const text = locale === "en-US" ? tour.en : locale === "es-ES" ? tour.es : tour.pt;
  const copy = landingExperienceCopy(locale);
  return (
    <section id="video" className="lp2-video lp2-video--compact" aria-labelledby="lp2-video-title">
      <div className="lp2-container">
        <h2 id="lp2-video-title">{text.title}</h2>
        <p>{copy.videoSummary}</p>
        <details>
          <summary>{copy.videoDetails}</summary>
          <video className="lp2-video__player" controls playsInline preload="none"
            poster="/videos/mangora-onboarding-v4-poster.jpg" width={1920} height={1080} aria-label={text.label}>
            <source src="/videos/mangora-onboarding-v4.mp4" type="video/mp4" />
          </video>
        </details>
      </div>
    </section>
  );
}
