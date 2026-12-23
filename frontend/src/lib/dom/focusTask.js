// Scrolls to a task row in Current Term Records (rows carry
// data-task-id) and highlights it briefly. Used when a point on a History
// chart, or See in the grade review, is clicked. Returns false if the row isn't on the page.
export function focusTaskRow(taskId) {
    if (!taskId || typeof document === "undefined") return false;
    const selector = `[data-task-id="${window.CSS?.escape ? window.CSS.escape(taskId) : taskId}"]`;
    const row = document.querySelector(selector);
    if (!row) return false;

    row.scrollIntoView({ behavior: "smooth", block: "center" });
    row.classList.remove("is-highlighted");
    // Restart the highlight animation if the same row is picked twice.
    void row.offsetWidth;
    row.classList.add("is-highlighted");
    window.setTimeout(() => row.classList.remove("is-highlighted"), 2400);
    // Without a box to type in (an official score), the row itself takes focus,
    // so a keyboard or screen reader goes on from there.
    const input = row.querySelector("input");
    if (!input) row.setAttribute("tabindex", "-1");
    (input ?? row).focus({ preventScroll: true });
    return true;
}
