// @vitest-environment jsdom
// The rule page's settings (T-JM-63): each setting can be changed while
// editing, tables gain and lose rows, errors show under their setting, and a
// rule that isn't being edited shows a summary.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_RULE_SETTINGS } from "@/lib/ruleSettings";
import { RuleSettingsEditor } from "./RuleSettingsEditor";

afterEach(cleanup);

function renderEditor(settings = DEFAULT_RULE_SETTINGS, props = {}) {
    const onChange = vi.fn();
    render(<RuleSettingsEditor settings={settings} isEditing onChange={onChange} {...props} />);
    return onChange;
}

describe("RuleSettingsEditor", () => {
    it("changes the conversion, rounding, empty tasks and component totals", () => {
        const onChange = renderEditor();

        fireEvent.change(screen.getByLabelText("Score conversion"), {
            target: { value: "linear" },
        });
        fireEvent.change(screen.getByLabelText("Rounding"), { target: { value: "whole" } });
        fireEvent.change(screen.getByLabelText("Empty tasks"), { target: { value: "zero" } });
        fireEvent.click(screen.getByRole("switch", { name: "Add up each criterion's scores" }));

        expect(onChange.mock.calls).toEqual([
            ["conversion", "linear"],
            ["rounding", "whole"],
            ["emptyTasks", "zero"],
            ["componentTotals", true],
        ]);
    });

    it("asks for the base of a linear conversion, as a number", () => {
        const onChange = renderEditor({ ...DEFAULT_RULE_SETTINGS, conversion: "linear" });

        fireEvent.change(screen.getByLabelText("Base"), { target: { value: "40" } });
        fireEvent.change(screen.getByLabelText("Passing grade"), { target: { value: "8" } });

        expect(onChange).toHaveBeenCalledWith("conversionBase", 40);
        expect(onChange).toHaveBeenCalledWith("passingGrade", 8);
        expect(screen.queryByText("Conversion table")).toBeNull();
    });

    it("adds and removes a table's rows, the first one from 0", () => {
        const onChange = renderEditor({ ...DEFAULT_RULE_SETTINGS, conversion: "table" });
        fireEvent.click(screen.getAllByRole("button", { name: "Add row" })[0]);
        expect(onChange).toHaveBeenLastCalledWith("conversionTable", [{ min: 0, grade: "" }]);

        cleanup();
        const onRows = renderEditor({
            ...DEFAULT_RULE_SETTINGS,
            descriptors: [
                { min: 0, label: "No Credit" },
                { min: 85, label: "Passed" },
            ],
        });
        fireEvent.click(screen.getByRole("button", { name: "Remove row 1 of Descriptors" }));
        expect(onRows).toHaveBeenLastCalledWith("descriptors", [{ min: 85, label: "Passed" }]);
    });

    it("shows each setting's error under it", () => {
        renderEditor(
            { ...DEFAULT_RULE_SETTINGS, conversion: "linear", conversionBase: 120 },
            { errors: { "settings.conversionBase": "Enter a base from 0 to 99." } },
        );

        expect(screen.getByText("Enter a base from 0 to 99.")).toBeTruthy();
        expect(screen.getByLabelText("Base").getAttribute("aria-invalid")).toBe("true");
    });

    it("sums the settings up when the rule isn't being edited", () => {
        render(
            <RuleSettingsEditor
                settings={{
                    ...DEFAULT_RULE_SETTINGS,
                    conversion: "linear",
                    conversionBase: 40,
                    gradeScale: [
                        { min: 0, value: "2.0" },
                        { min: 99, value: "1.0" },
                    ],
                }}
                isEditing={false}
            />,
        );

        expect(screen.getByText("Linear base 40")).toBeTruthy();
        expect(screen.getByText("0+ → 2.0, 99+ → 1.0")).toBeTruthy();
        expect(screen.getByText("Passing, Below passing, No grades yet")).toBeTruthy();
        expect(screen.queryByRole("combobox")).toBeNull();
    });
});
