// @vitest-environment jsdom
// The import's code is loaded when it opens. Without a connection it says so, and
// can be opened again (spec/roles/professor.md §12).
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useRecordImport } from "@/features/professor/hooks/useRecordImport";

vi.mock("@/features/professor/import/components/ImportDialog", () => {
    throw new Error("offline");
});

it("says when the import can't be loaded, and gives the focus back", async () => {
    const onStatus = vi.fn();
    const onFail = vi.fn();
    const { result } = renderHook(() => useRecordImport(onStatus, onFail));
    await act(() => result.current.start(false));
    expect(onStatus.mock.calls.map(([text]) => text)).toEqual([
        "Opening the import…",
        "CompUGrade can't be reached. Check your connection and try again.",
    ]);
    expect(onFail).toHaveBeenCalledOnce();
    expect(result.current.ImportDialog).toBeNull();
});

it("has no file once it is closed, also when it hears of one a moment later", () => {
    const { result } = renderHook(() => useRecordImport(vi.fn(), vi.fn()));
    act(() => result.current.close());
    act(() => result.current.setHasFile(true));
    expect(result.current.hasFile).toBe(false);
});

it("asks first when something isn't saved", () => {
    const { result } = renderHook(() => useRecordImport(vi.fn(), vi.fn()));
    act(() => result.current.start(true));
    expect(result.current.isAsking).toBe(true);
    act(() => result.current.stopAsking());
    expect(result.current.isAsking).toBe(false);
});
