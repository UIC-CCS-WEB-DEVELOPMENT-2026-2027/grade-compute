// @vitest-environment jsdom
// useApiAction: one write at a time, its pending state and its error.
import { act, renderHook } from "@testing-library/react";
import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useApiAction } from "./useApiAction.js";

function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((done, fail) => {
        resolve = done;
        reject = fail;
    });
    return { promise, resolve, reject };
}

afterEach(() => {
    vi.useRealTimers();
});

describe("useApiAction", () => {
    it("is pending while the write is on its way", async () => {
        const answer = deferred();
        const { result } = renderHook(() => useApiAction(() => answer.promise));

        let outcome;
        act(() => {
            outcome = result.current.run();
        });
        expect(result.current.pending).toBe(true);

        await act(async () => answer.resolve({ id: 1 }));
        expect(result.current.pending).toBe(false);
        await expect(outcome).resolves.toEqual({ ok: true, data: { id: 1 } });
    });

    it("can't send the same write twice", async () => {
        const answer = deferred();
        const action = vi.fn(() => answer.promise);
        const { result } = renderHook(() => useApiAction(action));

        let second;
        act(() => {
            result.current.run("a");
            second = result.current.run("b");
        });
        await expect(second).resolves.toEqual({ ok: false, error: null });
        await act(async () => answer.resolve());
        expect(action).toHaveBeenCalledTimes(1);
        expect(action).toHaveBeenCalledWith("a");
    });

    it("describes a failed write and keeps it until cleared", async () => {
        const failure = new axios.AxiosError("Bad", "ERR_BAD_REQUEST", {}, null, {
            status: 422,
            data: { message: "Bad", errors: { title: ["Enter a title."] } },
        });
        const { result } = renderHook(() => useApiAction(() => Promise.reject(failure)));

        let outcome;
        await act(async () => {
            outcome = await result.current.run();
        });
        expect(outcome.ok).toBe(false);
        expect(result.current.error).toMatchObject({ fieldErrors: { title: "Enter a title." } });

        act(() => result.current.clearError());
        expect(result.current.error).toBeNull();
    });

    it("calls the newest action", async () => {
        const first = vi.fn(async () => "first");
        const second = vi.fn(async () => "second");
        const { result, rerender } = renderHook(({ action }) => useApiAction(action), {
            initialProps: { action: first },
        });
        rerender({ action: second });

        let outcome;
        await act(async () => {
            outcome = await result.current.run();
        });
        expect(outcome).toEqual({ ok: true, data: "second" });
        expect(first).not.toHaveBeenCalled();
    });

    it("is slow after 5 seconds without an answer", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
        const answer = deferred();
        const { result } = renderHook(() => useApiAction(() => answer.promise));
        act(() => {
            result.current.run();
        });

        await act(async () => vi.advanceTimersByTime(5000));
        expect(result.current.isSlow).toBe(true);
        await act(async () => answer.resolve());
        expect(result.current).toMatchObject({ pending: false, isSlow: false });
    });
});
