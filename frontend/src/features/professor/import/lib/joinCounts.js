// "3 new, 8 renamed", from [[3, "new"], [8, "renamed"], [0, "left out"]].
export const joinCounts = (counts) =>
    counts
        .filter(([count]) => count > 0)
        .map(([count, text]) => `${count} ${text}`)
        .join(", ");
