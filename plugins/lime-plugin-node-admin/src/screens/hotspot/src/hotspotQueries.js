import { useMutation, useQuery } from "@tanstack/react-query";

import queryCache from "utils/queryCache";

import {
    disable,
    enable,
    getClient,
    getRadios,
    getStatus,
    scan,
} from "./hotspotApi";

export const useHotspotData = (queryConfig) =>
    useQuery(["lime-utils", "hotspot_wwan_get_status"], getStatus, queryConfig);

export const useHotspotClient = (queryConfig) =>
    useQuery(
        ["lime-utils-admin", "hotspot_wwan_get_client"],
        getClient,
        queryConfig
    );

export const useScanNetworks = () => useMutation(scan);

export const useRadios = (queryConfig) =>
    useQuery(["lime-utils-admin", "hotspot_wwan_get_radios"], getRadios, {
        ...queryConfig,
        cacheTime: 0,
    });

async function toggle({ enabled, ...params }) {
    if (enabled) {
        return enable(params).then(() => true);
    }
    return disable().then(() => false);
}

export const useToggleHotspot = () =>
    useMutation(toggle, {
        onSuccess: (enabled) =>
            queryCache.setQueryData(["lime-utils", "hotspot_wwan_get_status"], {
                enabled,
                waitingForRadioReset: true,
            }),
    });
