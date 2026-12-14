"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BrandProofStrip } from "@/components/brand-logos";
import { TABLE_A_PRICING, TABLE_B_WORKFLOWS, type ComparisonRow } from "@/lib/compare-data";

function RevealBlock({ children, delayMs = 0 }: { children: ReactNode; delayMs?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={visible ? "reveal-block is-visible" : "reveal-block"}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

function HomeComparisonTable({ title, rows }: { title: string; rows: ComparisonRow[] }) {
  return (
    <div className="home-compare-table">
      <h3 className="compare-table-title compare-table-title-sm">{title}</h3>
      <div className="compare-table-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th className="col-backstage-head">Backstage (softbridgelabs.in)</th>
              <th>Luma</th>
              <th>KonfHub</th>
              <th>Townscript</th>
              <th>Unstop</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.dimension}>
                <td className="col-dimension">{row.dimension}</td>
                <td className="col-backstage">{row.backstage}</td>
                <td className="col-other">{row.luma}</td>
                <td className="col-other">{row.konfhub}</td>
                <td className="col-other">{row.townscript}</td>
                <td className="col-other">{row.unstop}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function HomeComparisonSections() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    function updateProgress() {
      frame = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      const startLine = viewportH * 0.8;
      const span = Math.max(1, rect.height - viewportH * 0.3);
      const pct = Math.max(0, Math.min(1, (startLine - rect.top) / span));
      setScrollProgress(pct);
    }

    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(updateProgress);
    }

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const pathLength = 1000;
  const dashOffset = pathLength * (1 - scrollProgress);

  return (
    <div ref={containerRef} className="home-compare">
      {/* Scroll-driven SVG journey line with travelling tip */}
      <div className="journey-line" aria-hidden="true">
        <svg preserveAspectRatio="none" viewBox="0 0 16 1000">
          <path d="M 8 0 L 8 1000" fill="none" stroke="#e2e6dd" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M 8 0 L 8 1000"
            fill="none"
            stroke="#2f503c"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={pathLength}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="journey-tip" style={{ top: `${scrollProgress * 100}%` }} />
      </div>

      <RevealBlock>
        <BrandProofStrip flush />
      </RevealBlock>

      <RevealBlock delayMs={80}>
        <section aria-label="Platform comparison" className="home-compare-card">
          <div className="home-compare-head">
            <div>
              <div className="section-eyebrow">Side-by-side comparison</div>
              <h2>How Backstage compares</h2>
            </div>
            <Link className="marketing-link" href="/compare">
              Full comparison hub →
            </Link>
          </div>
          <HomeComparisonTable title="Table A: Core Platform & Pricing Comparison" rows={TABLE_A_PRICING} />
          <HomeComparisonTable title="Table B: Workflows, Ecosystem & Operations" rows={TABLE_B_WORKFLOWS} />
        </section>
      </RevealBlock>

      <RevealBlock delayMs={120}>
        <section aria-label="7-Day Feature Request SLA" className="home-cta-band">
          <div className="home-cta-band-copy">
            <div className="home-cta-band-eyebrow">7-DAY FEATURE REQUEST SLA</div>
            <h2>Need a custom workflow? Email support@softbridgelabs.in</h2>
            <p>
              Every organizer, attendee, and vendor can email us feature details — approved requests are implemented within 7 days.
            </p>
          </div>
          <a
            className="marketing-btn marketing-btn-light"
            href="mailto:support@softbridgelabs.in?subject=Backstage%20Feature%20Request"
          >
            Email support@softbridgelabs.in
          </a>
        </section>
      </RevealBlock>
    </div>
  );
}
