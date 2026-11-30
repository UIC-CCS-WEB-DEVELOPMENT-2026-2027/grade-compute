// @vitest-environment jsdom
// The plot loads on its own (T-JM-50). Until it arrives, a placeholder of the
// plot's height holds its place, and the legend and the table are already there.
import { lazy } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HistoryChartFrame } from "./HistoryChartFrame";

afterEach(cleanup);

function renderFrame(plot) {
    return render(
        <HistoryChartFrame
            plot={plot}
            ariaLabel="Prelim grade after each task"
            legend={<p>Legend</p>}
            table={<p>Table</p>}
            heightClass="h-75"
        />,
    );
}

describe("HistoryChartFrame", () => {
    it("holds the plot's place at its height while the plot loads", () => {
        const NeverLoads = lazy(() => new Promise(() => {}));
        const { container } = renderFrame(<NeverLoads />);

        const placeholder = container.querySelector('[data-slot="history-plot-placeholder"]');
        expect(placeholder).not.toBeNull();
        expect(placeholder.className).toContain("h-75");
        expect(screen.getByRole("img", { name: "Prelim grade after each task" })).toBeTruthy();
        expect(screen.getByText("Legend")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Show as a table" })).toBeTruthy();
    });

    it("shows the plot once it has loaded", async () => {
        const Plot = lazy(() => Promise.resolve({ default: () => <svg data-testid="plot" /> }));
        const { container } = renderFrame(<Plot />);

        expect(await screen.findByTestId("plot")).toBeTruthy();
        expect(container.querySelector('[data-slot="history-plot-placeholder"]')).toBeNull();
    });
});
