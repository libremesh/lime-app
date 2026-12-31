import { Plural, Trans } from "@lingui/macro";
import { Fragment } from "preact";
import { useState } from "preact/hooks";

import { List, ListItem } from "components/list";
import Loading from "components/loading";

import { useRadios, useScanNetworks } from "../hotspotQueries";

export const BANDS = { "2g": "2.4 GHz", "5g": "5 GHz", "6g": "6 GHz" };
const MIN_PASSWORD_LENGTH = 8;

const bandName = (band) => BANDS[band] || band;

// The same network can be seen by more than one radio
const groupBySsid = (networks) => {
    const groups = new Map();
    networks.forEach((network) => {
        const group = groups.get(network.ssid) || [];
        groups.set(network.ssid, [...group, network]);
    });
    return Array.from(groups.values());
};

const totalLinks = (radios) =>
    radios.reduce((total, radio) => total + radio.mesh_links, 0);

const MeshUse = ({ radio }) => {
    if (!radio.mesh) {
        return <Trans>Not used by the mesh</Trans>;
    }
    if (radio.mesh_links === 0) {
        return <Trans>Mesh enabled, without neighbors</Trans>;
    }
    return (
        <Plural
            value={radio.mesh_links}
            one="Mesh with # neighbor"
            other="Mesh with # neighbors"
        />
    );
};

const MeshWarning = ({ radio, radios, wiredLinks }) => {
    const otherRadiosLinks = totalLinks(
        radios.filter(({ name }) => name !== radio.name)
    );
    const isOnlyLink =
        radio.mesh_links > 0 && otherRadiosLinks + wiredLinks === 0;
    return (
        <div data-testid="mesh-warning">
            <p>
                <Trans>
                    The mesh of this radio will be turned off while the node is
                    connected to this network, and turned on again when you
                    disable the connection. The other radios and the mesh over
                    cable are not changed.
                </Trans>
            </p>
            {isOnlyLink && (
                <p className="text-danger">
                    <Trans>
                        This radio has the only mesh links of this node. The
                        node will be disconnected from the mesh.
                    </Trans>
                </p>
            )}
            {radio.mesh_links > 0 && wiredLinks > 0 && (
                <p className="text-danger">
                    <Trans>
                        There are nodes connected by cable. They may be using
                        this radio to reach the rest of the mesh.
                    </Trans>
                </p>
            )}
        </div>
    );
};

const RadioOption = ({ radio, option, checked, onSelect }) => (
    <div>
        <label>
            <input
                type="radio"
                name="radio"
                value={radio.name}
                checked={checked}
                onChange={() => onSelect(radio.name)}
            />{" "}
            <b>{bandName(radio.band)}</b> ({radio.name})
            {option && <span> {option.signal} dBm</span>}
            {" · "}
            <MeshUse radio={radio} />
        </label>
    </div>
);

const ConnectForm = ({ options, onConnect, onCancel, isSubmitting }) => {
    const isHidden = !options;
    const { data, isLoading, isError } = useRadios();
    const [hiddenSsid, setHiddenSsid] = useState("");
    const [hiddenEncryption, setHiddenEncryption] = useState("psk2");
    const [password, setPassword] = useState("");
    const [chosenRadio, setChosenRadio] = useState(null);
    const [confirmedRadio, setConfirmedRadio] = useState(null);

    if (isLoading) {
        return <Loading />;
    }
    if (isError || !data) {
        return (
            <p className="text-danger">
                <Trans>Could not read the state of the radios</Trans>
            </p>
        );
    }

    const optionOf = (radio) =>
        options?.find((option) => option.radio === radio.name);
    const radios = data.radios.filter((radio) => isHidden || optionOf(radio));
    // Suggest the radio that disturbs the mesh the least
    const suggested = [...radios].sort(
        (a, b) =>
            Number(a.mesh) - Number(b.mesh) ||
            a.mesh_links - b.mesh_links ||
            (optionOf(b)?.signal || 0) - (optionOf(a)?.signal || 0)
    )[0];
    const radio = radios.find(({ name }) => name === chosenRadio) || suggested;
    if (!radio) {
        return null;
    }

    const ssid = isHidden ? hiddenSsid : options[0].ssid;
    const encryption = isHidden ? hiddenEncryption : optionOf(radio).encryption;
    const isSupported = encryption !== "unsupported";
    const needsPassword = isSupported && encryption !== "none";
    const canConnect =
        ssid.length > 0 &&
        isSupported &&
        (!needsPassword || password.length >= MIN_PASSWORD_LENGTH) &&
        (!radio.mesh || confirmedRadio === radio.name);

    function submit(event) {
        event.preventDefault();
        if (!canConnect || isSubmitting) return;
        onConnect({
            ssid,
            encryption,
            radio: radio.name,
            disable_mesh: radio.mesh,
            hidden: isHidden,
            ...(needsPassword && { password }),
        });
    }

    return (
        <form onSubmit={submit}>
            {isHidden ? (
                <Fragment>
                    <label htmlFor="hidden-ssid">
                        <Trans>Network name</Trans>
                    </label>
                    <input
                        id="hidden-ssid"
                        type="text"
                        className="w-100"
                        maxLength={32}
                        value={hiddenSsid}
                        onInput={(e) => setHiddenSsid(e.currentTarget.value)}
                    />
                    <label htmlFor="hidden-encryption">
                        <Trans>Security</Trans>
                    </label>
                    <select
                        id="hidden-encryption"
                        className="w-100"
                        value={hiddenEncryption}
                        onChange={(e) =>
                            setHiddenEncryption(e.currentTarget.value)
                        }
                    >
                        <option value="psk2">WPA2</option>
                        <option value="sae-mixed">WPA2/WPA3</option>
                        <option value="sae">WPA3</option>
                        <option value="none">
                            <Trans>Open</Trans>
                        </option>
                    </select>
                </Fragment>
            ) : (
                <h4>{ssid}</h4>
            )}
            <div className="mt-1">
                <Trans>Radio used to connect</Trans>
                {radios.map((item) => (
                    <RadioOption
                        key={item.name}
                        radio={item}
                        option={optionOf(item)}
                        checked={item.name === radio.name}
                        onSelect={setChosenRadio}
                    />
                ))}
            </div>
            {!isSupported && (
                <p className="text-danger">
                    <Trans>The security of this network is not supported</Trans>
                </p>
            )}
            {needsPassword && (
                <div className="mt-1">
                    <label htmlFor="network-password">
                        <Trans>Password</Trans>
                    </label>
                    <input
                        id="network-password"
                        type="password"
                        autoComplete="off"
                        className="w-100"
                        value={password}
                        onInput={(e) => setPassword(e.currentTarget.value)}
                    />
                </div>
            )}
            {radio.mesh && (
                <div className="mt-1">
                    <MeshWarning
                        radio={radio}
                        radios={data.radios}
                        wiredLinks={data.wired_links}
                    />
                    <label>
                        <input
                            type="checkbox"
                            checked={confirmedRadio === radio.name}
                            onChange={(e) =>
                                setConfirmedRadio(
                                    e.currentTarget.checked ? radio.name : null
                                )
                            }
                        />{" "}
                        <Trans>Turn off the mesh of this radio</Trans>
                    </label>
                </div>
            )}
            <div className="d-flex mt-1">
                <button type="button" onClick={onCancel}>
                    <Trans>Cancel</Trans>
                </button>
                <div className="ml-auto">
                    {isSubmitting ? (
                        <Loading />
                    ) : (
                        <button type="submit" disabled={!canConnect}>
                            <Trans>Connect</Trans>
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
};

const NetworkItem = ({ options, onSelect }) => (
    <ListItem onClick={onSelect}>
        <div className="d-flex flex-grow-1">
            <div className="flex-grow-1">
                <b>{options[0].ssid}</b>
                <div>
                    {options.map(({ band }) => bandName(band)).join(" + ")}
                    {options[0].encryption === "none" && (
                        <span>
                            {" · "}
                            <Trans>Open</Trans>
                        </span>
                    )}
                </div>
            </div>
            <div>{options[0].signal} dBm</div>
        </div>
    </ListItem>
);

export const WifiNetworks = ({ onConnect, isSubmitting }) => {
    const {
        mutate: scan,
        data: networks,
        isLoading,
        isError,
    } = useScanNetworks();
    // null: nothing selected, { options: null }: hidden network
    const [selected, setSelected] = useState(null);

    if (selected) {
        return (
            <ConnectForm
                options={selected.options}
                onConnect={onConnect}
                onCancel={() => setSelected(null)}
                isSubmitting={isSubmitting}
            />
        );
    }

    return (
        <div className="mt-1">
            <h4>
                <Trans>Connect to another WiFi network</Trans>
            </h4>
            {isLoading ? (
                <Loading />
            ) : (
                <div className="d-flex">
                    <button type="button" onClick={() => scan()}>
                        {networks ? (
                            <Trans>Search again</Trans>
                        ) : (
                            <Trans>Search networks</Trans>
                        )}
                    </button>
                    <button
                        type="button"
                        className="ml-auto"
                        onClick={() => setSelected({ options: null })}
                    >
                        <Trans>Hidden network</Trans>
                    </button>
                </div>
            )}
            {isError && (
                <p className="text-danger">
                    <Trans>Error scanning networks</Trans>
                </p>
            )}
            {!isLoading && networks?.length === 0 && (
                <p>
                    <Trans>No networks found</Trans>
                </p>
            )}
            {!isLoading && networks?.length > 0 && (
                <List>
                    {groupBySsid(networks).map((options) => (
                        <NetworkItem
                            key={options[0].ssid}
                            options={options}
                            onSelect={() => setSelected({ options })}
                        />
                    ))}
                </List>
            )}
        </div>
    );
};
