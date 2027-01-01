// @vitest-environment jsdom
// Asking about a score from Current Term Records (F28, T-JM-123): the More
// menu and where it is, the form with its evidence, a failed send, the status
// on the task's row, and the question with its reply.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments, withGradeStatus } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { shrinkEvidence } from "../lib/shrinkEvidence";
import { CurrentTermRecords } from "./CurrentTermRecords";

vi.mock("../lib/shrinkEvidence", () => ({ shrinkEvidence: vi.fn() }));
setupBrowserTests();

const AT_1 = "AT 1 - Chapter 4 Quiz";
const TLA_1 = "TLA 1 - Lab Exercise 1";
const ASK = "/enrolments/101/tasks/AT-1/questions";
const ROUTE = "POST /enrolments/:id/tasks/:taskId/questions";
const QUESTION = {
    id: 5,
    taskId: "AT-1",
    enrolmentId: 101,
    details: "Item 4 is right.",
    includedScore: 19,
    status: "sent",
    reply: null,
    repliedAt: null,
    createdAt: "2026-11-10T02:00:00.000000Z",
    files: [],
};

beforeEach(() => {
    vi.mocked(shrinkEvidence).mockImplementation(async (file) => ({
        ok: true,
        name: file.name,
        type: file.type,
        size: 4,
        dataUrl: `data:${file.type};base64,AAAA`,
    }));
});

// AT 1 has an official score, and the student's own beside it.
function makeEnrolment(change = (enrolment) => enrolment) {
    const [enrolment] = makeApiEnrolments();
    enrolment.grades.prelim.AT.find(({ id }) => id === "AT-1").studentReportedScore = 19;
    return change(enrolment);
}

async function renderRecords({ enrolment = makeEnrolment(), questions = [], routes = {} } = {}) {
    let current = questions;
    const onRefused = vi.fn();
    const server = fakeApi({
        "GET /enrolments/:id/questions": () => ({ data: current }),
        [ROUTE]: ({ body }) => {
            const question = { ...QUESTION, details: body.details };
            current = [question, ...current];
            return { status: 201, data: { data: question } };
        },
        ...routes,
    });
    render(
        <MemoryRouter>
            <CurrentTermRecords
                enrolment={enrolment}
                onEnrolmentChange={() => {}}
                onRefused={onRefused}
                termKey="prelim"
                term="Prelim"
                termLabel="Prelim"
            />
        </MemoryRouter>,
    );
    await act(async () => {});
    return { server, onRefused };
}

const more = (name) => screen.queryByRole("button", { name: `More for ${name}` });
async function choose(name, item) {
    await act(async () => {
        fireEvent.click(more(name));
    });
    await act(async () => {
        fireEvent.click(await screen.findByRole("menuitem", { name: item }));
    });
    return screen.findByRole("dialog");
}
async function menuItems(name) {
    await act(async () => {
        fireEvent.click(more(name));
    });
    return (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
}
const details = () => screen.getByLabelText("Details");
const fill = (text) => fireEvent.change(details(), { target: { value: text } });
const send = () =>
    act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    });
const addFiles = (...files) =>
    act(async () => {
        fireEvent.change(screen.getByLabelText("Add a photo or PDF"), { target: { files } });
    });
const fileOf = (name, type = "image/png") => new File(["x"], name, { type });

describe("the More menu", () => {
    it("is on the professor's tasks only", async () => {
        await renderRecords();
        expect(more(AT_1)).toBeTruthy();
        expect(more(TLA_1)).toBeTruthy();
        expect(more("AT 2 - Pop Quiz")).toBeNull();
        expect(await menuItems(AT_1)).toEqual(["Ask about this score"]);
    });

    it("isn't on the student's own subject, which asks the API nothing", async () => {
        const { server } = await renderRecords({
            enrolment: makeEnrolment((item) => ({
                ...item,
                class: { ...item.class, isProfessorsClass: false },
            })),
        });
        expect(screen.queryByRole("button", { name: /^More for/ })).toBeNull();
        expect(server.callsTo("GET", "/enrolments/101/questions")).toHaveLength(0);
    });

    it("is on the official row under review, also after the semester", async () => {
        await renderRecords({
            enrolment: withGradeStatus(makeEnrolment(), "under_review", { canEdit: false }),
        });
        const official = screen.getByRole("region", { name: "Official grade" });
        expect(within(official).getByRole("button", { name: `More for ${AT_1}` })).toBeTruthy();
        expect(screen.getAllByRole("button", { name: `More for ${AT_1}` })).toHaveLength(1);
    });

    it("is gone once the grades are final, unless there is a question", async () => {
        await renderRecords({
            enrolment: withGradeStatus(makeEnrolment(), "finalized"),
            questions: [{ ...QUESTION, status: "closed" }],
        });
        expect(more(TLA_1)).toBeNull();
        expect(await menuItems(AT_1)).toEqual(["See your question"]);
        expect(screen.getByText("Closed when grades were finalized")).toBeTruthy();
    });

    it("says so when the questions can't be loaded", async () => {
        await renderRecords({
            routes: { "GET /enrolments/:id/questions": () => ({ status: 500, data: {} }) },
        });
        expect(screen.getByText(/Your questions about scores couldn't be loaded/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });
});

describe("asking", () => {
    it("sends the details, the score and the files, then shows it was sent", async () => {
        const { server } = await renderRecords();
        const dialog = await choose(AT_1, "Ask about this score");
        expect(within(dialog).getByText(`Ask about ${AT_1}`)).toBeTruthy();
        expect(
            within(dialog).getByRole("switch", { name: "Include my score (19/20)" }),
        ).toBeTruthy();
        expect(
            within(dialog).getByText(
                "Check that the photo shows only your own work. Cover other students' names or scores.",
            ),
        ).toBeTruthy();

        fill("  Item 4 is right.  ");
        await addFiles(fileOf("quiz.png"), fileOf("key.pdf", "application/pdf"));
        await send();

        expect(server.callsTo("POST", ASK)[0].body).toEqual({
            details: "Item 4 is right.",
            includeScore: true,
            files: [
                { name: "quiz.png", dataUrl: "data:image/png;base64,AAAA" },
                { name: "key.pdf", dataUrl: "data:application/pdf;base64,AAAA" },
            ],
        });
        await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(await screen.findByText("Sent")).toBeTruthy();
        expect(await menuItems(AT_1)).toEqual(["See your question"]);
    });

    it("leaves the score out when the student turns it off", async () => {
        const { server } = await renderRecords();
        await choose(AT_1, "Ask about this score");
        fireEvent.click(screen.getByRole("switch"));
        fill("Item 4.");
        await send();
        expect(server.callsTo("POST", ASK)[0].body.includeScore).toBe(false);
    });

    it("has none to include either when it's above a lowered maximum (T-JM-165)", async () => {
        const { server } = await renderRecords({
            enrolment: makeEnrolment((enrolment) => {
                enrolment.grades.prelim.AT.find(({ id }) => id === "AT-1").studentReportedScore =
                    21;
                return enrolment;
            }),
        });
        await choose(AT_1, "Ask about this score");
        expect(screen.queryByRole("switch")).toBeNull();
        fill("Item 4.");
        await send();
        expect(server.callsTo("POST", ASK)[0].body.includeScore).toBe(false);
    });

    it("says why when the maximum was lowered while the form was open", async () => {
        const message = "Your score is above the new maximum of 15. Check it.";
        await renderRecords({
            routes: {
                [ROUTE]: () => ({ status: 422, data: { errors: { includeScore: [message] } } }),
            },
        });
        await choose(AT_1, "Ask about this score");
        fill("Item 4.");
        await send();
        expect(screen.getByRole("alert").textContent).toBe(message);
        expect(details().value).toBe("Item 4.");
    });

    it("has no score to include when the student entered none", async () => {
        const { server } = await renderRecords();
        await choose(TLA_1, "Ask about this score");
        expect(screen.queryByRole("switch")).toBeNull();
        fill("Was this recorded?");
        await send();
        const [call] = server.callsTo("POST", "/enrolments/101/tasks/TLA-1/questions");
        expect(call.body.includeScore).toBe(false);
    });

    it("needs details", async () => {
        const { server } = await renderRecords();
        await choose(AT_1, "Ask about this score");
        fill("   ");
        await send();
        expect(screen.getByText("Tell your professor what to check.")).toBeTruthy();
        expect(details().getAttribute("aria-invalid")).toBe("true");
        expect(server.callsTo("POST", ASK)).toHaveLength(0);
    });

    it("says why a file can't be added, and keeps the others", async () => {
        await renderRecords();
        await choose(AT_1, "Ask about this score");
        vi.mocked(shrinkEvidence).mockResolvedValueOnce({ ok: false, reason: "unreadable" });
        await addFiles(fileOf("photo.heic", "image/heic"), fileOf("quiz.png"));
        expect(
            screen.getByText("This photo can't be opened. Save it as a JPG or PNG and try again."),
        ).toBeTruthy();
        expect(screen.getByText("quiz.png")).toBeTruthy();
        expect(screen.queryByText("photo.heic")).toBeNull();

        vi.mocked(shrinkEvidence).mockResolvedValueOnce({ ok: false, reason: "not-allowed" });
        await addFiles(fileOf("notes.docx", "application/msword"));
        expect(screen.getByText("Use a JPG, PNG or PDF of up to 1 MB.")).toBeTruthy();
    });

    it("takes three files, and one can be removed", async () => {
        await renderRecords();
        await choose(AT_1, "Ask about this score");
        await addFiles(...["a.png", "b.png", "c.png", "d.png"].map((name) => fileOf(name)));
        expect(screen.getByText("You can add up to 3 files.")).toBeTruthy();
        expect(screen.queryByText("d.png")).toBeNull();
        expect(screen.queryByLabelText("Add a photo or PDF")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Remove b.png" }));
        expect(screen.queryByText("b.png")).toBeNull();
        expect(screen.queryByText("You can add up to 3 files.")).toBeNull();
        expect(screen.getByLabelText("Add a photo or PDF")).toBeTruthy();
    });

    it("keeps the details and the files when sending fails", async () => {
        let answers = 0;
        await renderRecords({
            routes: {
                [ROUTE]: () => {
                    answers += 1;
                    return answers === 1
                        ? NETWORK_ERROR
                        : { status: 201, data: { data: QUESTION } };
                },
            },
        });
        await choose(AT_1, "Ask about this score");
        fill("Item 4.");
        await addFiles(fileOf("quiz.png"));
        await send();
        expect(screen.getByRole("alert").textContent).toMatch(/can't be reached/);
        expect(details().value).toBe("Item 4.");
        expect(screen.getByText("quiz.png")).toBeTruthy();

        await send();
        await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it.each([
        [409, "You already have a question about this score.", 0],
        [403, "The grades of this subject are finalized, so it can't be changed.", 1],
    ])("says why the API refused it (%i)", async (status, message, refusals) => {
        const { onRefused } = await renderRecords({
            routes: { [ROUTE]: () => ({ status, data: { message } }) },
        });
        await choose(AT_1, "Ask about this score");
        fill("Item 4.");
        await send();
        expect(screen.getByText(message)).toBeTruthy();
        expect(onRefused).toHaveBeenCalledTimes(refusals);
    });
});

describe("the student's question", () => {
    it("shows what was sent, where it is and the reply, and allows another", async () => {
        const answered = {
            ...QUESTION,
            id: 4,
            status: "answered",
            details: "First one.",
            reply: "I fixed it.",
            repliedAt: "2026-11-11T02:00:00.000000Z",
        };
        await renderRecords({ questions: [answered] });
        expect(screen.getByText("Answered")).toBeTruthy();
        expect(await menuItems(AT_1)).toEqual(["See your question", "Ask about this score"]);
        await act(async () => {
            fireEvent.click(screen.getByRole("menuitem", { name: "See your question" }));
        });
        const dialog = await screen.findByRole("dialog");
        for (const text of ["First one.", "19 / 20", "I fixed it.", "Answered"]) {
            expect(within(dialog).getByText(text)).toBeTruthy();
        }
    });

    it("opens a photo in a viewer, read only then", async () => {
        const files = [{ id: 9, name: "quiz.jpg", type: "image/jpeg", size: 4 }];
        const { server } = await renderRecords({
            questions: [{ ...QUESTION, status: "seen", includedScore: null, files }],
            routes: {
                "GET /score-question-files/:id": () => ({
                    data: { name: "quiz.jpg", dataUrl: "data:image/jpeg;base64,AAAA" },
                }),
            },
        });
        expect(screen.getByText("Seen by your professor")).toBeTruthy();
        const dialog = await choose(AT_1, "See your question");
        expect(within(dialog).queryByText("Your score, as you sent it")).toBeNull();
        expect(server.callsTo("GET", "/score-question-files/9")).toHaveLength(0);

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Open quiz.jpg" }));
        });
        expect((await screen.findByAltText("Evidence: quiz.jpg")).src).toBe(
            "data:image/jpeg;base64,AAAA",
        );
    });

    it("downloads a PDF, always named as one", async () => {
        URL.createObjectURL = vi.fn(() => "blob:key");
        URL.revokeObjectURL = vi.fn();
        const click = vi
            .spyOn(HTMLAnchorElement.prototype, "click")
            .mockImplementation(function () {
                click.names = [...(click.names ?? []), this.download];
            });
        await renderRecords({
            questions: [
                {
                    ...QUESTION,
                    files: [{ id: 9, name: "key.exe", type: "application/pdf", size: 4 }],
                },
            ],
            routes: {
                "GET /score-question-files/:id": () => ({
                    data: {
                        name: "key.exe",
                        dataUrl: `data:application/pdf;base64,${btoa("%PDF-")}`,
                    },
                }),
            },
        });
        const dialog = await choose(AT_1, "See your question");
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Download key.exe" }));
        });
        expect(click.names).toEqual(["key.exe.pdf"]);
        expect(URL.createObjectURL.mock.calls[0][0].type).toBe("application/pdf");
        click.mockRestore();
    });
});
