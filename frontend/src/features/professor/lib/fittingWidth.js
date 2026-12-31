// How wide a column of the class record has to be to show texts whole
// (T-JM-203). They're measured, not read from the page, because most of the
// sheet's cells aren't drawn.

// cell: the column's heading, whose font and padding count.
export function getFittingWidth(cell, texts) {
    const style = getComputedStyle(cell);
    const context = document.createElement("canvas").getContext("2d");
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    // Every digit of a score is as wide as a zero (tabular-nums).
    const widest = Math.max(
        ...texts.map((text) => context.measureText(String(text).replace(/\d/g, "0")).width),
    );
    const around = [style.paddingLeft, style.paddingRight, style.borderRightWidth]
        .map((size) => parseFloat(size) || 0)
        .reduce((sum, size) => sum + size, 0);
    // One more, so rounding never cuts the last letter.
    return Math.ceil(widest + around) + 1;
}
