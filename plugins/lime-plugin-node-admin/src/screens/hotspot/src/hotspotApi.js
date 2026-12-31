import api from "utils/uhttpd.service";

export const enable = (params = {}) =>
    api.call("lime-utils-admin", "hotspot_wwan_enable", params, null, 25000);

export const disable = () =>
    api.call("lime-utils-admin", "hotspot_wwan_disable", {});

export const getStatus = () =>
    api.call("lime-utils", "hotspot_wwan_get_status", {});

export const scan = () =>
    api
        .call("lime-utils-admin", "hotspot_wwan_scan", {}, null, 30000)
        .then((res) => res.networks);

export const getClient = () =>
    api.call("lime-utils-admin", "hotspot_wwan_get_client", {});

export const getRadios = () =>
    api.call("lime-utils-admin", "hotspot_wwan_get_radios", {});
