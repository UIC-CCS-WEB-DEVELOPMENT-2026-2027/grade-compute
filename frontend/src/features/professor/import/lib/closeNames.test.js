import { expect, test } from "vitest";
import { getCloseness } from "@/features/professor/import/lib/closeNames";

test.each([
    ["Dela Peña, Diana", "Diana Dela Pena"],
    ["Santos, Ana M.", "Ana Santos"],
    ["Ana Santos Jr.", "Santos, Ana"],
    ["De la Cruz, Juan", "Juan Dela Cruz"],
    ["Ana Marie Santos", "Santos, Ana"],
    ["Santos, A.", "Ana Santos"],
    ["Jon Santos", "John Santos"],
    ["Bautista, Benjamin", "Bautista, Benjamyn"],
])("%s is close to %s", (a, b) => {
    expect(getCloseness(a, b)).not.toBeNull();
    expect(getCloseness(b, a)).toBe(getCloseness(a, b));
});

test.each([
    ["Ana Santos", "Ana Reyes"],
    ["Ana Santos", "Carlo Santos"],
    ["Ben Cruz", "Carla Cruz"],
    ["Santos, B.", "Ana Santos"],
    ["Santos", "Ana Santos"],
    ["", "Ana Santos"],
    ["Ana Santos", ""],
])("%j isn't close to %j", (a, b) => {
    expect(getCloseness(a, b)).toBeNull();
});

test("an accent is closer than a middle initial, and that than a wrong letter", () => {
    const levels = ["Ana Peña", "Ana M. Pena", "Ana Marie Pena", "A. Pena", "Anna Pena"].map(
        (name) => getCloseness(name, "Ana Pena"),
    );
    expect(levels).toEqual([0, 1, 2, 3, 4]);
});
