// A warning line in the rule dialogs, on a soft coral strip: tasks
// that will stop counting, or a save error. Other props (such as role) go on
// the paragraph.
export function RuleWarning({ children, ...props }) {
    return (
        <p
            className="m-0 rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-foreground"
            {...props}
        >
            {children}
        </p>
    );
}
