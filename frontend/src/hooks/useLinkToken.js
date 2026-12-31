// The key in an emailed link, for a page that works without an account (F31,
// spec/roles/parent.md §8). It follows the #, which browsers send to no server. It
// leaves the address at once and is kept only in memory, so nobody finds it in a shared
// computer's history; after a reload the link has to be opened again.
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { readLinkToken } from "@/lib/linkToken";

// Returns the key, or null when the address held none.
export function useLinkToken() {
    const location = useLocation();
    const navigate = useNavigate();
    // hash: the address it was read from, so another link opened in this tab counts too.
    const [opened, setOpened] = useState(() => ({
        hash: location.hash,
        token: readLinkToken(location.hash),
    }));

    if (location.hash && location.hash !== opened.hash) {
        setOpened({ hash: location.hash, token: readLinkToken(location.hash) });
    }
    useEffect(() => {
        if (location.hash) navigate(location.pathname, { replace: true });
    }, [location.hash, location.pathname, navigate]);

    return opened.token;
}
