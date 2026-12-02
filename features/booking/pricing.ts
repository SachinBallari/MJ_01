export function pricing(
  subtotalInPaise: number,
  commissionPercent: number,
  taxPercent: number,
) {
  if (
    !Number.isSafeInteger(subtotalInPaise) ||
    subtotalInPaise < 0 ||
    [commissionPercent, taxPercent].some(
      (n) => !Number.isFinite(n) || n < 0 || n > 100,
    )
  )
    throw new Error("Invalid pricing inputs");
  const platformFeeInPaise = Math.round(
    (subtotalInPaise * commissionPercent) / 100,
  );
  const taxInPaise = Math.round((platformFeeInPaise * taxPercent) / 100);
  return {
    subtotalInPaise,
    platformFeeInPaise,
    taxInPaise,
    totalInPaise: subtotalInPaise + platformFeeInPaise + taxInPaise,
  };
}
