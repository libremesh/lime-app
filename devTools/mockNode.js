/* eslint @typescript-eslint/no-var-requires: "off" */

/**
 * Simulated LibreMesh node, to develop LimeApp without a router.
 *
 * It answers the ubus calls of the app with fake data, kept in memory:
 *
 *     npm run mock-node
 *     NODE_HOST=127.0.0.1:8000 npm run dev
 *
 * It has no shared password, so the protected pages open directly. Calls that are not simulated get the same
 * "Object not found" error as in a node without that package, and are logged.
 */
const crypto = require("crypto");
const http = require("http");

const PORT = Number(process.env.MOCK_NODE_PORT) || 8000;

const startedAt = Date.now();
const node = {
    hostname: "ql-mock",
    mac: "52:00:00:ab:cd:ff",
    location: { lat: "-31.81300", lon: "-64.42695" },
    notes: "This is a simulated node",
    supportSession: null,
};
const neighbors = [
    {
        hostname: "ql-rocio",
        ip: "10.5.0.1",
        mac: "52:00:00:ab:cd:a0",
        signal: -60,
        location: { lat: "-31.81424", lon: "-64.42398" },
    },
    {
        hostname: "ql-martinez",
        ip: "10.5.0.2",
        mac: "52:00:00:ab:cd:a1",
        signal: -72,
        location: { lat: "-31.80853", lon: "-64.43105" },
    },
    {
        hostname: "ql-jorge",
        ip: "10.5.0.3",
        mac: "52:00:00:ab:cd:a2",
        signal: -81,
        location: { lat: "-31.80311", lon: "-64.40905" },
    },
];
const pathToInternet = neighbors
    .slice(0, 2)
    .map(({ hostname, ip }) => ({ hostname, ip }));

// Access group of each session id
const sessions = {};

const locatedNode = ({ hostname, location, mac }, links) => ({
    bleachTTL: 30,
    author: hostname,
    data: { hostname, coordinates: location, macs: [mac], links },
});

const getAccessPoints = () => ({
    node_ap: { has_password: false, ssid: node.hostname },
    community_ap: {
        community: { enabled: true },
        enabled: true,
        ssid: "mock-network",
    },
});

const handlers = {
    session: {
        access: (_, sid) => ({
            "access-group": sessions[sid]
                ? { [sessions[sid]]: ["read", "write"] }
                : {},
        }),
        login: ({ username }) => {
            const sid = crypto.randomBytes(16).toString("hex");
            sessions[sid] = username === "root" ? "root" : "lime-app";
            return { ubus_rpc_session: sid, data: { username } };
        },
    },
    system: {
        board: () => ({
            hostname: node.hostname,
            model: "Simulated node",
            board_name: "mock-node",
            release: { description: "LibreMesh (simulated)" },
        }),
    },
    "lime-utils": {
        get_node_status: () => ({
            hostname: node.hostname,
            status: "ok",
            uptime: String(93055 + (Date.now() - startedAt) / 1000),
            ips: [
                { version: "4", address: "10.5.0.36/21" },
                { version: "6", address: "2001:db8::1/64" },
            ],
            most_active: {
                station_mac: neighbors[0].mac,
                iface: "wlan1-mesh",
                signal: String(neighbors[0].signal),
                rx_bytes: 82509781,
                tx_bytes: 12806307,
            },
        }),
        get_community_settings: () => ({
            bad_signal: "-82",
            acceptable_loss: "20",
            bad_bandwidth: "1",
            good_signal: "-65",
            good_bandwidth: "5",
        }),
        get_upgrade_info: () => ({
            is_upgrade_confirm_supported: true,
            safe_upgrade_confirm_remaining_s: -1,
        }),
        get_mesh_ifaces: () => ({ ifaces: ["wlan1-mesh"] }),
        get_cloud_nodes: () => ({
            nodes: {
                mock: [node, ...neighbors].map(({ hostname }) => hostname),
            },
        }),
        get_notes: () => ({ notes: node.notes }),
        set_notes: ({ text }) => {
            node.notes = text;
            return { notes: node.notes };
        },
        hotspot_wwan_get_status: () => ({ enabled: false, connected: false }),
    },
    "lime-metrics": {
        get_internet_status: () => ({
            IPv4: { working: true },
            IPv6: { working: false },
            DNS: { working: true },
        }),
        get_gateway: () => ({
            gateway: pathToInternet[pathToInternet.length - 1],
        }),
        get_path: () => ({ path: pathToInternet }),
        get_metrics: () => ({
            loss: "0",
            bandwidth: (10 + Math.random() * 20).toFixed(1),
        }),
    },
    "lime-location": {
        get: () => ({ location: node.location, default: false }),
        set: ({ lat, lon }) => {
            node.location = { lat, lon };
            return node.location;
        },
        all_nodes_and_links: () => {
            const nodes = {
                [node.hostname]: locatedNode(
                    node,
                    neighbors.map(({ mac }) => mac)
                ),
            };
            neighbors.forEach((neighbor) => {
                nodes[neighbor.hostname] = locatedNode(neighbor, [node.mac]);
            });
            return nodes;
        },
    },
    iwinfo: {
        assoclist: () => ({
            results: neighbors.map(({ mac, signal }) => ({
                mac,
                signal: signal + Math.round(Math.random() * 4 - 2),
                inactive: 10,
            })),
        }),
    },
    "bat-hosts": {
        get_bathost: ({ mac }) => {
            const neighbor = neighbors.find(
                (item) => item.mac === String(mac).toLowerCase()
            );
            return neighbor
                ? {
                      status: "ok",
                      bathost: {
                          hostname: neighbor.hostname,
                          iface: "wlan1-mesh",
                      },
                  }
                : { status: "error", message: "bathost not found" };
        },
    },
    eupgrade: {
        is_new_version_available: () => ({}),
        download_status: () => ({ download_status: "not-initiated" }),
    },
    "check-internet": {
        is_connected: () => ({ connected: true }),
    },
    "wireless-service": { get_access_points_data: getAccessPoints },
    "wireless-service-admin": { get_access_points_data: getAccessPoints },
    tmate: {
        get_session: () => ({ session: node.supportSession || "no session" }),
        open_session: () => {
            node.supportSession = {
                rw_ssh: "ssh mock@example.invalid",
                clients: "0",
            };
            return { status: "ok" };
        },
        close_session: () => {
            node.supportSession = null;
            return { status: "ok" };
        },
    },
    pirania: {
        get_portal_config: () => ({ activated: false, with_vouchers: false }),
        list_vouchers: () => ({ vouchers: [] }),
    },
};

function answer(body) {
    let request;
    try {
        request = JSON.parse(body);
    } catch (e) {
        return { id: null, error: { code: -32700, message: "Parse error" } };
    }
    const [sid, object, method, data] = request.params || [];
    const handler = handlers[object]?.[method];
    if (!handler) {
        console.log(`Not simulated: ${object} ${method}`);
        return {
            id: request.id,
            error: { code: -32000, message: "Object not found" },
        };
    }
    return { id: request.id, result: [0, handler(data || {}, sid)] };
}

http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
        const body = Buffer.concat(chunks).toString();
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ jsonrpc: "2.0", ...answer(body) }));
    });
}).listen(PORT, "127.0.0.1", () => {
    console.log(`Simulated node listening on 127.0.0.1:${PORT}`);
    console.log(`Use it with: NODE_HOST=127.0.0.1:${PORT} npm run dev`);
});
