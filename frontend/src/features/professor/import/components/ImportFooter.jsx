// The buttons of the import's steps, always in view under what scrolls.
export function ImportFooter({ children }) {
    return (
        <div className="flex flex-wrap items-center justify-end gap-2 border-0 border-t border-solid border-border pt-3">
            {children}
        </div>
    );
}
