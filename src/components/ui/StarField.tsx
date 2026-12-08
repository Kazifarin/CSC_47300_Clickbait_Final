import type { CSSProperties } from "react";

const stars = [
  [5, 19, 3], [11, 78, 4], [19, 10, 2], [25, 86, 3],
  [32, 15, 6], [40, 91, 3], [47, 18, 3], [51, 65, 13],
  [54, 29, 3], [57, 82, 4], [61, 12, 7], [65, 73, 2],
  [70, 16, 3], [74, 86, 6], [80, 9, 3], [86, 88, 3],
  [91, 16, 15], [95, 58, 4], [97, 34, 2], [95, 84, 7],
] as const;

/** Decorative light points stay deterministic during server rendering. */
export function StarField() {
  return (
    <div className="star-field" aria-hidden="true">
      {stars.map(([x, y, size], index) => (
        <span
          key={`${x}-${y}`}
          className={size >= 6 ? "star-point star-flare" : "star-point"}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: size,
            height: size,
            "--star-delay": `${(index % 5) * 120}ms`,
          } as CSSProperties}
        />
      ))}
      <span className="star-comet" />
    </div>
  );
}
