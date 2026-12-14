import type { CompetitorSlug } from "@/lib/compare-data";

export const TRUSTED_BRAND_LOGOS = [
  { name: "Google",         src: "https://img.icons8.com/fluency/48/google-logo.png" },
  { name: "GeeksforGeeks",  src: "https://img.icons8.com/color/48/GeeksforGeeks.png" },
  { name: "AWS",            src: "https://img.icons8.com/color/48/amazon-web-services.png" },
  { name: "NVIDIA",         src: "https://img.icons8.com/fluency/48/nvidia.png" },
  { name: "Microsoft",      src: "https://img.icons8.com/fluency/48/microsoft.png" },
  { name: "Meta",           src: "https://img.icons8.com/fluency/48/meta.png" },
] as const;

export const COMPETITOR_BRAND_LOGOS: Record<CompetitorSlug, { name: string; src: string }> = {
  luma: { name: "Luma", src: "https://www.google.com/s2/favicons?domain=lu.ma&sz=128" },
  konfhub: { name: "KonfHub", src: "https://www.google.com/s2/favicons?domain=konfhub.com&sz=128" },
  townscript: { name: "Townscript", src: "https://www.google.com/s2/favicons?domain=townscript.com&sz=128" },
  unstop: { name: "Unstop", src: "https://cdn.simpleicons.org/unstop" },
  meetup: { name: "Meetup", src: "https://cdn.simpleicons.org/meetup" },
};

export function BrandProofStrip({ flush = false }: { flush?: boolean }) {
  return (
    <section
      aria-label="Trusted by community leaders"
      className={flush ? "brand-proof-strip brand-proof-strip-flush" : "brand-proof-strip"}
    >
      <span className="brand-proof-label">TRUSTED BY COMMUNITY LEADERS FROM</span>
      <div className="brand-proof-logos">
        {TRUSTED_BRAND_LOGOS.map((brand) => (
          <span className="brand-proof-item" key={brand.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.src} alt={`${brand.name} logo`} width={26} height={26} loading="lazy" />
            {brand.name}
          </span>
        ))}
      </div>
    </section>
  );
}
