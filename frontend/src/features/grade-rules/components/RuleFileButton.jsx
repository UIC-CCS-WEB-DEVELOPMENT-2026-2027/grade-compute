// "Make a rule from a file" on the professor's Grade Rules page
// (spec/roles/professor.md §12), with its dialog.
import { useState } from "react";
import { FileSpreadsheetIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RuleFileDialog } from "./RuleFileDialog";

// rules: the professor's rules and the templates, to find one that already fits.
export function RuleFileButton({ rules }) {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <>
            <Button variant="outline" className="bg-card" onClick={() => setIsOpen(true)}>
                <FileSpreadsheetIcon data-icon="inline-start" aria-hidden="true" />
                Make a rule from a file
            </Button>
            {isOpen && <RuleFileDialog rules={rules} onClose={() => setIsOpen(false)} />}
        </>
    );
}
