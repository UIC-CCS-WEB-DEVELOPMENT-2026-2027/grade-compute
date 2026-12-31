// The QR code of a student's link for a parent (T-JM-195). ParentLinkCode loads
// it only once a link is made, so nothing else downloads the package.
import { QRCodeSVG } from "qrcode.react";

// marginSize: the empty border of four squares that scanners need.
export function LinkQrCode({ link }) {
    return (
        <QRCodeSVG
            value={link}
            level="M"
            marginSize={4}
            fgColor="currentColor"
            bgColor="transparent"
            title="QR code of the link"
            className="size-48 max-w-full rounded-lg border border-solid border-border bg-card text-foreground"
        />
    );
}
