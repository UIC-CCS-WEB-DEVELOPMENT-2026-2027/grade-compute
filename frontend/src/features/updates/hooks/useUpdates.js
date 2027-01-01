// The student's Recent Updates (F2a): the Dashboard's card and the header's bell
// share one read. isOn: false for who has none (a professor or a parent).
import { useApiData } from "@/hooks/useApiData";
import { fetchUpdates } from "@/services/updates";

export function useUpdates(isOn = true) {
    return useApiData(isOn ? ["updates"] : null, (signal) => fetchUpdates({ signal }));
}
