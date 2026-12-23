// The Add Subject form's fields, checks and sending (POST /api/enrolments,
// spec/features.md F4), for the form in either view. The API's messages come
// back as field errors, and nothing is sent twice.
import { useState } from "react";
import { getInitialRuleId } from "@/lib/subjects";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { addSubject } from "@/services/enrolments";
import { fetchRules } from "@/services/rules";

const FIELD_LABELS = {
    subjectCode: "subject code",
    subjectName: "subject name",
    professorName: "professor",
    section: "program / section",
};

// The API's field names and the form's.
const FORM_FIELDS = { programSection: "section" };

function missingFieldMessage(field) {
    return field === "computationRuleId"
        ? "Please choose a grading rule."
        : `Please enter your ${FIELD_LABELS[field]}.`;
}

// enrolments: the student's current ones, for the rule the form starts on.
// initialSection: prefilled program / section (usually the student's own).
// onAdded(enrolment): called after the subject is saved.
export function useAddSubjectForm({ enrolments, initialSection = "", onAdded }) {
    // Rules are read when the form opens. The form starts on the rule of the
    // student's most recently added subject (see getInitialRuleId).
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }), { live: false });
    const rules = rulesRead.data ?? [];
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");
    const [professorName, setProfessorName] = useState("");
    // The student's own section once their profile has loaded, until they type.
    const [typedSection, setSection] = useState(null);
    const section = typedSection ?? initialSection;
    const [chosenRuleId, setComputationRuleId] = useState(null);
    const computationRuleId = chosenRuleId ?? getInitialRuleId(enrolments, rules) ?? "";
    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState("");
    const submit = useApiAction(addSubject);

    const selectedRule = rules.find((rule) => rule.id === computationRuleId);

    async function handleSubmit(event) {
        event.preventDefault();
        if (submit.pending) return;
        const form = event.currentTarget;
        setFormError("");

        const values = {
            subjectCode: subjectCode.trim().toUpperCase(),
            subjectName: subjectName.trim(),
            professorName: professorName.trim(),
            section: section.trim(),
            computationRuleId,
        };
        const missingFields = Object.entries(values).filter(([, value]) => !value);

        if (missingFields.length > 0) {
            const errors = Object.fromEntries(
                missingFields.map(([field]) => [field, missingFieldMessage(field)]),
            );
            setFieldErrors(errors);
            form.elements.namedItem(missingFields[0][0])?.focus();
            return;
        }

        setFieldErrors({});
        const result = await submit.run({
            subjectCode: values.subjectCode,
            subjectName: values.subjectName,
            professorName: values.professorName,
            programSection: values.section,
            computationRuleId: values.computationRuleId,
        });
        if (result.ok) {
            onAdded?.(result.data);
            return;
        }
        if (!result.error) return;
        const errors = Object.fromEntries(
            Object.entries(result.error.fieldErrors).map(([field, message]) => [
                FORM_FIELDS[field] ?? field,
                message,
            ]),
        );
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            form.elements.namedItem(Object.keys(errors)[0])?.focus();
        } else {
            setFormError(result.error.message);
        }
    }

    function updateField(field, value, setter) {
        setter(value);
        setFieldErrors((errors) => ({ ...errors, [field]: "" }));
        setFormError("");
    }

    const field = (name, value, setValue) => ({
        value,
        set: (text) => updateField(name, text, setValue),
    });

    return {
        // The text fields: each { value, set(text) }.
        fields: {
            subjectCode: field("subjectCode", subjectCode, setSubjectCode),
            subjectName: field("subjectName", subjectName, setSubjectName),
            professorName: field("professorName", professorName, setProfessorName),
            section: field("section", section, setSection),
        },
        rulesRead,
        rules,
        computationRuleId,
        selectedRule,
        chooseRule: (id) => updateField("computationRuleId", id, setComputationRuleId),
        fieldErrors,
        formError,
        submit,
        handleSubmit,
    };
}
