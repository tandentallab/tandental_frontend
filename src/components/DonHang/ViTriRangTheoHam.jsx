const JAWS = [
  [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
  [38, 37, 36, 35, 34, 33, 32, 31, 41, 42, 43, 44, 45, 46, 47, 48],
];

const PRINT_JAWS = [JAWS[0], [...JAWS[1]].reverse()];

const formatBridge = (teeth) => `${teeth[0]}->${teeth.at(-1)}`;

export default function ViTriRangTheoHam({ viTri, viTriText, printOrder = false }) {
  if (viTriText) return viTriText;
  const groups = Array.isArray(viTri) ? viTri : [];

  const jaws = printOrder ? PRINT_JAWS : JAWS;
  const lines = jaws.map((teeth) => {
    const rank = new Map(teeth.map((tooth, index) => [tooth, index]));
    const positions = groups.flatMap(({ kieu, soRang }) => {
      const sorted = (soRang || []).map(Number)
        .filter((tooth) => rank.has(tooth))
        .sort((a, b) => rank.get(a) - rank.get(b));
      if (kieu === "Cầu" && sorted.length > 1) {
        return [{ tooth: sorted[0], text: formatBridge(sorted) }];
      }
      return sorted.map((tooth) => ({ tooth, text: tooth }));
    }).sort((a, b) => rank.get(a.tooth) - rank.get(b.tooth));
    return positions.map(({ text }) => text).join(", ");
  });

  const other = groups.flatMap(({ kieu, soRang }) => {
    const teeth = (soRang || []).filter((tooth) => !JAWS.some((jaw) => jaw.includes(Number(tooth))));
    return kieu === "Cầu" && teeth.length > 1 ? [formatBridge(teeth)] : teeth;
  });

  return (
    <span style={{ display: "inline-block", verticalAlign: "top" }}>
      {lines.map((text, index) => text && (
        <span key={jaws[index][0]} style={{ display: "block", whiteSpace: "nowrap" }}>{text}</span>
      ))}
      {other.length > 0 && <span style={{ display: "block" }}>{other.join(", ")}</span>}
    </span>
  );
}
