// @vitest-environment jsdom
// useApiData: a screen's read from the API, with loading, errors, cancelling,
// the slow notice and live reloads after a write.
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notifyDataChanged } from "@/services/api";
import { clearCache, finishWrite, forgetCache, startWrite } from "@/services/apiCache";
import { useApiData } from "./useApiData.js";
import { useStaleReads } from "./useStaleReads.js";

function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((done, fail) => {
        resolve = done;
        reject = fail;
    });
    return { promise, resolve, reject };
}

beforeEach(() => {
    forgetCache();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("useApiData", () => {
    it("is loading until the answer arrives, then has the data", async () => {
        const answer = deferred();
        const { result } = renderHook(() => useApiData(["rules"], () => answer.promise));
        expect(result.current).toMatchObject({ isLoading: true, data: undefined, error: null });

        await act(async () => answer.resolve([1, 2]));
        expect(result.current).toMatchObject({ isLoading: false, data: [1, 2], error: null });
    });

    it("passes an abort signal, aborted when the screen closes", async () => {
        const load = vi.fn(() => new Promise(() => {}));
        const { unmount } = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
        const [signal] = load.mock.calls[0];

        unmount();
        // A tick later, so a screen that mounts again at once can rejoin it.
        await waitFor(() => expect(signal.aborted).toBe(true));
    });

    it("shares one request between screens reading the same key", async () => {
        const load = vi.fn().mockResolvedValue(["shared"]);
        const first = renderHook(() => useApiData(["rules"], load));
        const second = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(first.result.current.data).toEqual(["shared"]));
        await waitFor(() => expect(second.result.current.data).toEqual(["shared"]));
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("reuses a fresh answer when a screen opens again, without a request", async () => {
        const load = vi.fn().mockResolvedValue(["cached"]);
        const first = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(first.result.current.data).toEqual(["cached"]));
        first.unmount();

        const again = renderHook(() => useApiData(["rules"], load));
        expect(again.result.current).toMatchObject({ isLoading: false, data: ["cached"] });
        await act(async () => {});
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("asks the API again on reload, even with a fresh answer", async () => {
        const load = vi.fn().mockResolvedValueOnce(["old"]).mockResolvedValueOnce(["new"]);
        const { result } = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(result.current.data).toEqual(["old"]));

        act(() => result.current.reload());
        await waitFor(() => expect(result.current.data).toEqual(["new"]));
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("keeps the error and reads again on reload", async () => {
        const load = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(["ok"]);
        const { result } = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
        expect(result.current.isLoading).toBe(false);

        act(() => result.current.reload());
        expect(result.current).toMatchObject({ isLoading: true, error: null });
        await waitFor(() => expect(result.current.data).toEqual(["ok"]));
    });

    it("ignores a cancelled read", async () => {
        const load = vi.fn().mockRejectedValue(new axios.CanceledError());
        const { result } = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(load).toHaveBeenCalled());
        await act(async () => {});
        expect(result.current).toMatchObject({ isLoading: true, error: null });
    });

    it("reads nothing while the key is null", () => {
        const load = vi.fn();
        const { result } = renderHook(() => useApiData(null, load));
        expect(load).not.toHaveBeenCalled();
        expect(result.current.isLoading).toBe(false);
    });

    it("drops the old data when the key changes", async () => {
        const second = deferred();
        const load = vi.fn().mockResolvedValueOnce("first").mockReturnValueOnce(second.promise);
        const { result, rerender } = renderHook(({ id }) => useApiData(["rule", id], load), {
            initialProps: { id: 1 },
        });
        await waitFor(() => expect(result.current.data).toBe("first"));

        rerender({ id: 2 });
        expect(result.current).toMatchObject({ isLoading: true, data: undefined });
        await act(async () => second.resolve("second"));
        expect(result.current.data).toBe("second");
    });

    it("reads again after a write, keeping the data on screen meanwhile", async () => {
        const next = deferred();
        const load = vi.fn().mockResolvedValueOnce("old").mockReturnValueOnce(next.promise);
        const { result } = renderHook(() => useApiData(["enrolments"], load));
        await waitFor(() => expect(result.current.data).toBe("old"));

        act(() => notifyDataChanged());
        await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
        expect(result.current).toMatchObject({ isLoading: false, data: "old" });
        await act(async () => next.resolve("new"));
        expect(result.current.data).toBe("new");
    });

    it("doesn't read again after a write when live is false", async () => {
        const load = vi.fn().mockResolvedValue("data");
        renderHook(() => useApiData(["enrolment", 1], load, { live: false }));
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

        act(() => notifyDataChanged());
        await act(async () => {});
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("waits for a save on its way, and shows nothing older, for a snapshot", async () => {
        const load = vi.fn().mockResolvedValueOnce("old").mockResolvedValue("new");
        const other = renderHook(() => useApiData(["enrolment", 1], load, { live: false }));
        await waitFor(() => expect(other.result.current.data).toBe("old"));

        startWrite();
        const { result } = renderHook(() => useApiData(["enrolment", 1], load, { snapshot: true }));
        await act(async () => {});
        expect(result.current).toMatchObject({ isLoading: true, data: undefined });
        expect(load).toHaveBeenCalledTimes(1);

        // As a service does: the save's answer, then what it changed.
        finishWrite();
        notifyDataChanged([["enrolment", 1]]);
        await waitFor(() => expect(result.current.data).toBe("new"));
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("shows no older answer while a snapshot is read again", async () => {
        const next = deferred();
        const load = vi.fn().mockResolvedValueOnce("old").mockReturnValueOnce(next.promise);
        const first = renderHook(() => useApiData(["enrolment", 1], load, { live: false }));
        await waitFor(() => expect(first.result.current.data).toBe("old"));
        notifyDataChanged([["enrolment", 1]]);

        const { result } = renderHook(() => useApiData(["enrolment", 1], load, { snapshot: true }));
        await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
        expect(result.current).toMatchObject({ isLoading: true, data: undefined });
        await act(async () => next.resolve("new"));
        expect(result.current).toMatchObject({ isLoading: false, data: "new" });
    });

    it("shows the last answer, with the error, when a snapshot can't be read", async () => {
        const load = vi.fn().mockResolvedValueOnce("old").mockRejectedValue(new Error("offline"));
        const first = renderHook(() => useApiData(["enrolment", 1], load, { live: false }));
        await waitFor(() => expect(first.result.current.data).toBe("old"));
        notifyDataChanged([["enrolment", 1]]);

        const { result } = renderHook(() => useApiData(["enrolment", 1], load, { snapshot: true }));
        await waitFor(() => expect(result.current.error?.message).toBe("offline"));
        expect(result.current).toMatchObject({ isLoading: false, data: "old" });
    });

    it("doesn't read a snapshot again after a write", async () => {
        const load = vi.fn().mockResolvedValue("data");
        renderHook(() => useApiData(["enrolment", 1], load, { snapshot: true }));
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

        act(() => notifyDataChanged());
        await act(async () => {});
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("replaces the data with setData", async () => {
        const { result } = renderHook(() => useApiData(["rules"], async () => [1]));
        await waitFor(() => expect(result.current.data).toEqual([1]));

        act(() => result.current.setData((rules) => [...rules, 2]));
        expect(result.current.data).toEqual([1, 2]);
    });

    it("updates the kept answer while a newer one is on its way", async () => {
        const first = renderHook(() => useApiData(["enrolment", 1], async () => ["saved"]));
        await waitFor(() => expect(first.result.current.data).toEqual(["saved"]));
        first.unmount();
        clearCache();

        const answer = deferred();
        const { result } = renderHook(() => useApiData(["enrolment", 1], () => answer.promise));
        expect(result.current.data).toEqual(["saved"]);
        act(() => {
            result.current.setData((scores) => [...scores, "typed"]);
            result.current.setData((scores) => [...scores, "typed next"]);
        });
        expect(result.current.data).toEqual(["saved", "typed", "typed next"]);

        await act(async () => answer.resolve(["saved", "typed", "typed next", "newer"]));
        expect(result.current.data).toEqual(["saved", "typed", "typed next", "newer"]);
    });

    it("leaves the next subject alone when an update for the last one comes late", async () => {
        const answer = deferred();
        const { result, rerender } = renderHook(
            ({ id }) =>
                useApiData(["enrolment", id], () => (id === 1 ? ["first"] : answer.promise)),
            { initialProps: { id: 1 } },
        );
        await waitFor(() => expect(result.current.data).toEqual(["first"]));
        const { setData } = result.current;

        rerender({ id: 2 });
        act(() => setData((scores) => [...scores, "late"]));
        expect(result.current).toMatchObject({ data: undefined, isLoading: true });
        act(() => setData(["first, as saved"]));
        expect(result.current).toMatchObject({ data: undefined, isLoading: true });

        await act(async () => answer.resolve(["second"]));
        act(() => setData(["first, as saved"]));
        expect(result.current.data).toEqual(["second"]);
    });

    it("is slow after 5 seconds without an answer", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
        const answer = deferred();
        const { result } = renderHook(() => useApiData(["rules"], () => answer.promise));
        expect(result.current.isSlow).toBe(false);

        await act(async () => vi.advanceTimersByTime(5000));
        expect(result.current.isSlow).toBe(true);
        await act(async () => answer.resolve([]));
        expect(result.current.isSlow).toBe(false);
    });
});

// spec/api.md §6: a save reads again only what it changed.
describe("useApiData after a write that names what it changed", () => {
    const flush = () => act(async () => {});
    const wait = (ms) => act(async () => vi.advanceTimersByTime(ms));
    const change = (...changed) => act(async () => notifyDataChanged(changed));

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    });

    it("reads again only on the screens that show it", async () => {
        const mine = vi.fn().mockResolvedValue("mine");
        const other = vi.fn().mockResolvedValue("other");
        const profile = vi.fn().mockResolvedValue("profile");
        renderHook(() => useApiData(["enrolment", 1], mine));
        renderHook(() => useApiData(["enrolment", 2], other));
        renderHook(() => useApiData(["profile"], profile));
        await flush();

        await change(["enrolment", 1]);
        expect(mine).toHaveBeenCalledTimes(2);
        expect(other).toHaveBeenCalledTimes(1);
        expect(profile).toHaveBeenCalledTimes(1);
    });

    it("reads at once, then at most every 5 seconds, and once more after the last", async () => {
        const load = vi.fn().mockResolvedValue("data");
        renderHook(() => useApiData(["enrolments", "current"], load));
        await flush();

        await change(["enrolments"]);
        expect(load).toHaveBeenCalledTimes(2);
        for (let second = 1; second <= 4; second += 1) {
            await wait(1000);
            await change(["enrolments"]);
        }
        expect(load).toHaveBeenCalledTimes(2);

        await wait(1000);
        expect(load).toHaveBeenCalledTimes(3);
        await wait(20_000);
        expect(load).toHaveBeenCalledTimes(3);

        await change(["enrolments"]);
        expect(load).toHaveBeenCalledTimes(4);
    });

    it("reads at once after a write that names nothing", async () => {
        const load = vi.fn().mockResolvedValue("data");
        renderHook(() => useApiData(["enrolments"], load));
        await flush();
        await change(["enrolments"]);

        await act(async () => notifyDataChanged());
        expect(load).toHaveBeenCalledTimes(3);
        await wait(20_000);
        expect(load).toHaveBeenCalledTimes(3);
    });

    it("doesn't let an older answer undo a later save", async () => {
        const older = deferred();
        const load = vi
            .fn()
            .mockResolvedValueOnce("first")
            .mockReturnValueOnce(older.promise)
            .mockResolvedValueOnce("both saves");
        const { result } = renderHook(() => useApiData(["enrolment", 1], load));
        await flush();

        await change(["enrolment", 1]);
        act(() => result.current.setData("second save on screen"));
        await change(["enrolment", 1]);
        await act(async () => older.resolve("only the first save"));
        expect(result.current.data).toBe("second save on screen");

        await wait(5000);
        expect(result.current.data).toBe("both saves");
    });

    it("shows a later save after opening another subject and coming back", async () => {
        const saved = { 1: "first", 2: "other subject" };
        const load = (id) => () => Promise.resolve(saved[id]);
        const { result, rerender } = renderHook(
            ({ id }) => useApiData(["enrolment", id], load(id)),
            {
                initialProps: { id: 1 },
            },
        );
        await flush();
        await change(["enrolment", 1]);
        saved[1] = "both saves";
        await change(["enrolment", 1]);

        rerender({ id: 2 });
        await flush();
        expect(result.current.data).toBe("other subject");
        rerender({ id: 1 });
        await flush();
        expect(result.current).toMatchObject({ data: "both saves", isSlow: false });
        await wait(6000);
        expect(result.current).toMatchObject({ data: "both saves", isSlow: false });
    });
});

describe("useApiData when a screen can't refresh", () => {
    it("keeps the data and offers the page a retry, until a read works", async () => {
        const load = vi
            .fn()
            .mockResolvedValueOnce("old")
            .mockRejectedValueOnce(new Error("down"))
            .mockResolvedValueOnce("new");
        const stale = renderHook(() => useStaleReads());
        const { result } = renderHook(() => useApiData(["enrolments"], load));
        await waitFor(() => expect(result.current.data).toBe("old"));
        expect(stale.result.current.isStale).toBe(false);

        act(() => notifyDataChanged());
        await waitFor(() => expect(stale.result.current.isStale).toBe(true));
        expect(result.current.data).toBe("old");

        act(() => stale.result.current.retry());
        await waitFor(() => expect(result.current.data).toBe("new"));
        expect(stale.result.current.isStale).toBe(false);
    });

    it("says nothing once the screen has closed, or when it never had data", async () => {
        const load = vi.fn().mockResolvedValueOnce("old").mockRejectedValue(new Error("down"));
        const stale = renderHook(() => useStaleReads());
        const { result, unmount } = renderHook(() => useApiData(["enrolments"], load));
        await waitFor(() => expect(result.current.data).toBe("old"));
        act(() => notifyDataChanged());
        await waitFor(() => expect(stale.result.current.isStale).toBe(true));
        act(() => unmount());
        expect(stale.result.current.isStale).toBe(false);

        const empty = renderHook(() => useApiData(["rules"], load));
        await waitFor(() => expect(empty.result.current.error).toBeInstanceOf(Error));
        expect(stale.result.current.isStale).toBe(false);
    });
});
