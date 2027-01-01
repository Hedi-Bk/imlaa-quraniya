export function calculateMemorizationScore(
  surahsStats: { number: number; versesCount: number }[] = [],
  selectedOrders: number[] = [],
) {
  const selectedSet = new Set(selectedOrders);
  const totalVerses = surahsStats.reduce(
    (sum, surah) => sum + (surah.versesCount || 0),
    0,
  );
  const memorizedVerses = surahsStats.reduce(
    (sum, surah) =>
      sum +
      (selectedSet.has(surah.number) ? surah.versesCount || 0 : 0),
    0,
  );
  if (totalVerses === 0) {
    return { memorizedVerses: 0, totalVerses: 0, scorePercentage: 0 };
  }
  return {
    memorizedVerses,
    totalVerses,
    scorePercentage: Number(((memorizedVerses / totalVerses) * 100).toFixed(2)),
  };
}
