import { useQuery } from "@tanstack/react-query";

import { getInternetStatus, getNodeStatus } from "./rxApi";

const refetchInterval = 2000;

export const UNKNOWN_INTERNET_STATUS = {
    IPv4: { working: null },
    IPv6: { working: null },
    DNS: { working: null },
};

export function useNodeStatus(params) {
    return useQuery(["lime-rx", "node-status"], getNodeStatus, {
        enabled: true,
        refetchInterval,
        ...params,
    });
}

export function useInternetStatus(params) {
    return useQuery(["lime-rx", "internet-status"], getInternetStatus, {
        placeholderData: UNKNOWN_INTERNET_STATUS,
        enabled: true,
        refetchInterval,
        ...params,
    });
}
