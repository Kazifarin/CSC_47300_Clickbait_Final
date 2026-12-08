"use client";

import { Tex } from "@/components/pad/Tex";
import type { LanguageId } from "@/lib/i18n/languages";
import { DV, IBP_STORY, U, type IbpVisual } from "@/lib/lesson/stories/ibp-story";
import type { Localized } from "@/lib/lesson/story";
import styles from "./story.module.css";

/** Pictures for "The Great Integral Swap". Each shot remounts, so its entrance plays. */
const T = (en: string, es: string, fr: string): Localized => ({ en, es, fr });
const WORDS = {
  shrinks: T("gets simpler when differentiated", "se simplifica al derivar", "se simplifie en dérivant"),
  integrates: T("easy to integrate", "fácil de integrar", "facile à intégrer"),
  derivative: T("derivative machine", "máquina de derivar", "machine à dériver"),
  integral: T("integral machine", "máquina de integrar", "machine à intégrer"),
  yourTurn: T("Your turn!", "¡Te toca!", "À toi !"),
  family: T("Every curve is an answer", "Cada curva es una respuesta", "Chaque courbe est une réponse"),
  steps: [
    T("Pick u (gets simpler) and dv (easy to integrate)", "Elige u (se simplifica) y dv (fácil de integrar)", "Choisis u (se simplifie) et dv (facile à intégrer)"),
    T("Find du and v", "Halla du y v", "Trouve du et v"),
    T("Write uv − ∫ v du (keep the minus!)", "Escribe uv − ∫ v du (¡conserva el menos!)", "Écris uv − ∫ v du (garde le moins !)"),
    T("Finish, add + C, and check", "Termina, suma + C y comprueba", "Termine, ajoute + C, et vérifie"),
  ],
};

export function Critter({ color, size = 96, mood = "happy", className = "" }: { color: string; size?: number; mood?: "happy" | "wow"; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <ellipse cx="50" cy="94" rx="26" ry="4" fill="#00000040" />
      <path d="M18 62 C18 30 34 14 50 14 C66 14 82 30 82 62 C82 82 68 90 50 90 C32 90 18 82 18 62 Z" fill={color} />
      <ellipse cx="38" cy="50" rx="9" ry="10" fill="#fff" />
      <ellipse cx="62" cy="50" rx="9" ry="10" fill="#fff" />
      <circle cx="40" cy="52" r="4.5" fill="#132018" />
      <circle cx="64" cy="52" r="4.5" fill="#132018" />
      {mood === "happy" ? (
        <path d="M38 70 Q50 80 62 70" stroke="#132018" strokeWidth="4" fill="none" strokeLinecap="round" />
      ) : (
        <ellipse cx="50" cy="72" rx="6" ry="7" fill="#132018" />
      )}
      <circle cx="28" cy="64" r="5" fill="#ffffff40" />
      <circle cx="72" cy="64" r="5" fill="#ffffff40" />
    </svg>
  );
}

function Hero({ who, language, dim, latex }: { who: "blu" | "ora"; language: LanguageId; dim?: boolean; latex: string }) {
  const blu = who === "blu";
  return (
    <div className={`${styles.critter} ${dim ? styles.dim : ""}`}>
      <span className={styles.card}>
        <Tex latex={latex} />
      </span>
      <Critter color={blu ? U : DV} className={styles.bob} />
      <strong>
        {blu ? "Blu" : "Ora"} · {blu ? "u" : "dv"}
      </strong>
      <span className="text-xs opacity-80">{blu ? WORDS.shrinks[language] : WORDS.integrates[language]}</span>
    </div>
  );
}

function FamilyOfCurves({ language }: { language: LanguageId }) {
  // y = ½ x e^{2x} − ¼ e^{2x} + C on −2 ≤ x ≤ 1.1, for five values of C.
  const f = (x: number) => 0.5 * x * Math.exp(2 * x) - 0.25 * Math.exp(2 * x);
  const W = 520;
  const H = 260;
  const sx = (x: number) => ((x + 2) / 3.1) * W;
  const sy = (y: number) => H / 2 + 40 - y * 30;
  const path = (c: number) =>
    Array.from({ length: 63 }, (_, i) => -2 + (i * 3.1) / 62)
      .map((x, i) => `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(f(x) + c).toFixed(1)}`)
      .join(" ");
  return (
    <div className={styles.scene}>
      <span className={styles.label}>{WORDS.family[language]}</span>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl" aria-hidden="true">
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="#ffffff33" />
        <line x1={sx(0)} y1="0" x2={sx(0)} y2={H} stroke="#ffffff33" />
        {[-2, -1, 0, 1, 2].map((c, i) => (
          <g key={c} className={styles.rise} style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
            <path d={path(c)} fill="none" stroke={c === 0 ? "#d9ef9b" : "#9fc7b4"} strokeWidth={c === 0 ? 4 : 2.5} strokeOpacity={c === 0 ? 1 : 0.7} />
            <text x={6} y={sy(f(-2) + c) - 6} fill="#d6e2d6" fontSize="14">
              C = {c}
            </text>
          </g>
        ))}
      </svg>
      <span className={styles.card}>
        <Tex latex="\tfrac12 x e^{2x} - \tfrac14 e^{2x} + C" />
      </span>
    </div>
  );
}

export function IbpStage({ visual, language }: { visual: IbpVisual; language: LanguageId; reduced: boolean }) {
  const key = JSON.stringify(visual);
  switch (visual.kind) {
    case "title":
      return (
        <div key={key} className={styles.scene}>
          <div className={styles.cast}>
            <Critter color={U} className={styles.bob} />
            <span className={`${styles.parchment} ${visual.end ? "" : styles.glow}`}>
              <Tex latex="\int x\,e^{2x}\,dx" />
            </span>
            <Critter color={DV} className={styles.bob} mood={visual.end ? "happy" : "wow"} />
          </div>
          <p className={styles.bigTitle}>{visual.end ? WORDS.yourTurn[language] : IBP_STORY.title[language]}</p>
        </div>
      );
    case "locked":
      return (
        <div key={key} className={styles.scene}>
          <svg viewBox="0 0 220 170" className="w-56 max-w-[60%]" aria-hidden="true">
            <rect x="20" y="60" width="180" height="100" rx="12" fill="#7c4a1e" stroke="#d9a35c" strokeWidth="5" />
            <path d="M20 72 Q110 10 200 72 L200 80 L20 80 Z" fill="#94592a" stroke="#d9a35c" strokeWidth="5" />
            <g className={styles.shake}>
              <path d="M96 92 v-14 a14 14 0 0 1 28 0 v14" stroke="#e5e7eb" strokeWidth="7" fill="none" />
              <rect x="88" y="90" width="44" height="36" rx="6" fill="#facc15" />
              <circle cx="110" cy="106" r="5" fill="#713f12" />
            </g>
          </svg>
          <span className={styles.parchment}>
            <Tex latex="\int x\,e^{2x}\,dx\;=\;?" />
          </span>
        </div>
      );
    case "math":
      return (
        <div key={key} className={styles.scene}>
          {visual.label && <span className={styles.label}>{visual.label[language]}</span>}
          <div className="flex items-center gap-4">
            <span className={`${styles.parchment} ${visual.glow ? styles.glow : ""}`}>
              <Tex latex={visual.latex} display />
            </span>
            {visual.check && <span className={`${styles.checkBadge} ${styles.popOut}`}>✓</span>}
          </div>
        </div>
      );
    case "meet":
      return (
        <div key={key} className={styles.scene}>
          <div className={styles.cast}>
            <Hero who="blu" language={language} dim={visual.focus === "ora"} latex="x" />
            <Hero who="ora" language={language} dim={visual.focus === "blu"} latex="e^{2x}\,dx" />
          </div>
        </div>
      );
    case "machine": {
      const blu = visual.who === "blu";
      return (
        <div key={key} className={styles.scene}>
          <div className={styles.machineRow}>
            <div className={`${styles.critter} ${styles.slideIn}`}>
              <span className={styles.card}>
                <Tex latex={blu ? "u = x" : "dv = e^{2x}\\,dx"} />
              </span>
              <Critter color={blu ? U : DV} size={80} />
            </div>
            <span className={styles.arrow}>→</span>
            <div className={styles.machine}>
              <svg viewBox="0 0 40 40" className={`${styles.spin} absolute -top-4 -right-4 size-9`} aria-hidden="true">
                <path
                  d="M20 4 l3 5 6-2 1 6 6 1-2 6 5 3-5 3 2 6-6 1-1 6-6-2-3 5-3-5-6 2-1-6-6-1 2-6-5-3 5-3-2-6 6-1 1-6 6 2z"
                  fill="#d9ef9b"
                />
                <circle cx="20" cy="20" r="6" fill="#1e3a2d" />
              </svg>
              <Tex latex={blu ? "\\tfrac{d}{dx}" : "\\int\\,dx"} />
              <span className="mt-1 text-xs font-normal opacity-80">{blu ? WORDS.derivative[language] : WORDS.integral[language]}</span>
            </div>
            <span className={styles.arrow}>→</span>
            <div className={`${styles.critter} ${styles.popOut}`}>
              <span className={styles.card}>
                <Tex latex={blu ? `\\color{${U}}{du = dx}` : `\\color{${DV}}{v = \\tfrac12 e^{2x}}`} />
              </span>
              <Critter color={blu ? U : DV} size={blu ? 56 : 100} />
            </div>
          </div>
        </div>
      );
    }
    case "family":
      return <FamilyOfCurves key={key} language={language} />;
    case "recap":
      return (
        <div key={key} className={styles.scene}>
          <div className={styles.recapGrid}>
            {WORDS.steps.map((step, i) => (
              <div key={i} className={`${styles.recapCard} ${styles.rise}`} style={{ animationDelay: `${0.2 + i * 0.5}s` }}>
                <span className={styles.recapNum}>{i + 1}</span>
                {step[language]}
              </div>
            ))}
          </div>
          <span className={`${styles.parchment} ${styles.glow}`}>
            <Tex latex="\int u\,dv = uv - \int v\,du" />
          </span>
        </div>
      );
  }
}
