// The small picture in each choice of "How should your screens look?" (F29,
// T-JM-183), on phones and tablets: the view's first screen, without words.
import { cn } from "@/lib/utils";

// A line of text, as a bar.
function Bar({ x, y, width, height = 4, className = "fill-foreground" }) {
    return (
        <rect
            x={x}
            y={y}
            width={width}
            height={height}
            rx={Math.min(width, height) / 2}
            className={className}
        />
    );
}

// The Student Hub: a chart, then the subjects table.
function StandardScreen() {
    return (
        <>
            {[24, 32, 40].map((y) => (
                <Bar key={y} x={6} y={y} width={18} height={3} className="fill-highlight-text" />
            ))}
            <Bar x={36} y={7} width={36} height={5} />
            <rect
                x={36}
                y={17}
                width={118}
                height={37}
                rx={3}
                className="fill-card stroke-border"
            />
            <g className="fill-none stroke-2">
                <path d="M42 42L68 33L95 36L122 26L148 22" className="stroke-criteria-1" />
                <path d="M42 47L68 45L95 40L122 42L148 37" className="stroke-criteria-4" />
                <path d="M42 34L68 39L95 30L122 32L148 29" className="stroke-criteria-3" />
            </g>
            <rect
                x={36}
                y={59}
                width={118}
                height={34}
                rx={3}
                className="fill-card stroke-border"
            />
            {["fill-success", "fill-success", "fill-destructive"].map((status, row) => (
                <g key={row}>
                    <Bar x={42} y={65 + row * 9} width={34} />
                    <Bar x={86} y={65 + row * 9} width={12} className="fill-muted-foreground" />
                    <Bar x={106} y={65 + row * 9} width={12} className="fill-muted-foreground" />
                    <Bar x={132} y={65 + row * 9} width={16} className={status} />
                </g>
            ))}
        </>
    );
}

// Home: the next step with its button, then one subject.
function SimpleScreen() {
    return (
        <>
            {[27, 38].map((y) => (
                <Bar key={y} x={6} y={y} width={18} height={5} className="fill-highlight-text" />
            ))}
            <Bar x={36} y={7} width={46} height={8} />
            <rect
                x={36}
                y={21}
                width={118}
                height={36}
                rx={4}
                className="fill-highlight-soft stroke-highlight-strong"
            />
            <Bar x={43} y={27} width={84} height={7} />
            <rect x={43} y={39} width={48} height={12} rx={3} className="fill-primary" />
            <rect
                x={36}
                y={62}
                width={118}
                height={31}
                rx={4}
                className="fill-card stroke-border"
            />
            <Bar x={42} y={67} width={3} height={21} className="fill-criteria-1" />
            <Bar x={51} y={68} width={44} height={7} />
            <Bar x={51} y={81} width={32} height={5} className="fill-success" />
            <rect x={118} y={71} width={30} height={13} rx={3} className="fill-primary" />
        </>
    );
}

// view: "standard" | "simple".
export function ViewPicture({ view, className }) {
    return (
        <svg
            viewBox="0 0 160 100"
            aria-hidden="true"
            className={cn("h-auto w-full rounded-md border border-border bg-background", className)}
        >
            <rect width={30} height={100} className="fill-sidebar" />
            <Bar x={5} y={9} width={20} height={6} />
            {view === "simple" ? <SimpleScreen /> : <StandardScreen />}
        </svg>
    );
}
