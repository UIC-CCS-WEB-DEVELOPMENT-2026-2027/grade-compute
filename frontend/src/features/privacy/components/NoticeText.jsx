// A line of the Privacy Notice (lib/notice.js): its bold words, and what is still
// to be filled in, marked so nobody takes it for the notice's words.
const PARTS = /(\*\*[^*]+\*\*|\[[^\]]+\])/;

export function NoticeText({ children }) {
    return children.split(PARTS).map((part, index) => {
        if (part.startsWith("**")) {
            return (
                <strong key={index} className="font-semibold text-foreground">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        if (part.startsWith("[")) {
            return (
                <mark
                    key={index}
                    className="rounded-sm bg-highlight px-1 text-highlight-foreground"
                >
                    {part}
                </mark>
            );
        }
        return part;
    });
}
