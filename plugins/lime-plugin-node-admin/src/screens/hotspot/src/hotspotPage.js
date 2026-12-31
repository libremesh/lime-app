import { Trans } from "@lingui/macro";
import { Fragment } from "preact";
import { useEffect } from "preact/hooks";
import { useForm } from "react-hook-form";

import { Collapsible } from "components/collapsible";
import Loading from "components/loading";
import switchStyle from "components/switch";

import ConfigPageLayout from "../../../layouts/configPageLayout";
import {
    ConnectionToTheInternet,
    ConnectionToTheNetwork,
} from "./components/testBoxes";
import { BANDS, WifiNetworks } from "./components/wifiNetworks";
import {
    useHotspotClient,
    useHotspotData,
    useToggleHotspot,
} from "./hotspotQueries";

const HotspotPageForm = ({ hotspotData, onSubmit, isSubmitting }) => {
    const { enabled } = hotspotData;
    const { register, handleSubmit } = useForm({
        defaultValues: { enabled },
    });
    return (
        <Fragment>
            <form className="flex-grow-1">
                <div className={switchStyle.toggles}>
                    <input
                        type="checkbox"
                        id="enabled"
                        {...register("enabled")}
                    />
                    <label htmlFor="enabled">
                        <Trans>Connect to a Mobile Hotspot</Trans>
                    </label>
                </div>
            </form>
            <div className="d-flex">
                <div className="ml-auto">
                    {!isSubmitting && (
                        <button
                            // @ts-ignore
                            onClick={handleSubmit(onSubmit)}
                            className="ml-auto"
                        >
                            <Trans>Save</Trans>
                        </button>
                    )}
                    {isSubmitting && <Loading />}
                </div>
            </div>
        </Fragment>
    );
};

const CellPhoneInstructions = () => {
    const ssid = "internet";
    const password = "internet";
    const encryptionMethod = "WPA2 PSK";
    return (
        <div>
            <ol>
                <li>
                    <Trans>
                        Get an additional cell phone to the one you are
                        currently using that has a mobile data connection
                    </Trans>
                </li>
                <li>
                    <Trans>
                        With this second cell phone create an access point or
                        hotspot with this data:
                    </Trans>
                </li>
            </ol>
            <div className="container-center">
                <div>
                    <b>
                        <Trans>Network Name: {ssid}</Trans>
                    </b>
                </div>
                <div>
                    <b>
                        <Trans>Password: {password}</Trans>
                    </b>
                </div>
                <div>
                    <b>
                        <Trans>Encryption: {encryptionMethod}</Trans>
                    </b>
                </div>
            </div>
        </div>
    );
};

const WaitingRadioResetMessage = () => (
    <div className="d-flex flex-column text-right">
        <div>
            <Trans>The radio needs to be restarted...</Trans>
        </div>
        <div>
            <Trans>Please stay connected to the wifi network</Trans>
        </div>
    </div>
);

const SubmitError = ({ error }) => (
    <div>
        {error && error === "hotspot ap not found" && (
            <span className="text-danger">
                <Trans>
                    The hotspot couldn’t be found, please review the
                    instructions above.
                </Trans>
            </span>
        )}
        {error && error === "radio has mesh ifaces" && (
            <span className="text-danger">
                <Trans>
                    Radio 0 is being used for mesh links. Search for the network
                    below to choose which radio to use.
                </Trans>
            </span>
        )}
        {error && error === "invalid password" && (
            <span className="text-danger">
                <Trans>The password should have at least 8 characters</Trans>
            </span>
        )}
    </div>
);

const ConnectionFailed = () => (
    <p className="text-danger">
        <Trans>
            The node could not connect to the network, so the previous
            configuration was restored. Check the password and the signal.
        </Trans>
    </p>
);

const CurrentNetwork = ({ onDisconnect, isSubmitting }) => {
    const { data: client } = useHotspotClient();
    return (
        <Fragment>
            {client?.ssid && (
                <div data-testid="current-network">
                    <Trans>Network in use</Trans>
                    <h4>{client.ssid}</h4>
                    <div>
                        {BANDS[client.band] || client.band} ({client.radio})
                    </div>
                </div>
            )}
            <div className="mt-1">
                <ConnectionToTheNetwork />
            </div>
            <div className="mt-1">
                <ConnectionToTheInternet />
            </div>
            <div className="d-flex mt-1">
                <div className="ml-auto">
                    {isSubmitting ? (
                        <Loading />
                    ) : (
                        <button type="button" onClick={onDisconnect}>
                            <Trans>Disconnect</Trans>
                        </button>
                    )}
                </div>
            </div>
        </Fragment>
    );
};

const HotspotPage_ = ({
    submitError,
    hotspotData,
    onSubmit,
    onConnect,
    onDisconnect,
    isSubmitting,
    waitingRadioReset,
}) => {
    if (waitingRadioReset) {
        return (
            <div className="d-flex flex-column container container-padded">
                <Loading />
                <WaitingRadioResetMessage />
            </div>
        );
    }
    if (hotspotData?.enabled) {
        return (
            <div className="d-flex flex-column container container-padded">
                <CurrentNetwork {...{ onDisconnect, isSubmitting }} />
            </div>
        );
    }
    return (
        <div className="d-flex flex-column container container-padded">
            <p>
                <Trans>
                    Get internet from a mobile hotspot or from another WiFi
                    network, and share it with the mesh
                </Trans>
            </p>
            {submitError && <SubmitError error={submitError} />}
            {hotspotData?.error && !isSubmitting && <ConnectionFailed />}
            <WifiNetworks onConnect={onConnect} isSubmitting={isSubmitting} />
            <div className="mt-1">
                <Collapsible
                    initCollapsed={true}
                    title={<Trans>Cellphone Instructions</Trans>}
                >
                    <CellPhoneInstructions />
                </Collapsible>
            </div>
            <div className="mt-1">
                <HotspotPageForm {...{ hotspotData, onSubmit, isSubmitting }} />
            </div>
        </div>
    );
};

const HotspotPage = () => {
    const {
        data: hotspotData,
        isLoading,
        refetch,
    } = useHotspotData({
        // The node goes back to the previous config if it can not connect
        refetchInterval: (data) =>
            data?.enabled && data.connected === false ? 10000 : false,
    });
    const {
        mutate: toggle,
        error: submitError,
        isError,
        isLoading: isSubmitting,
        isSuccess,
    } = useToggleHotspot();
    const waitingRadioReset = hotspotData?.waitingForRadioReset;

    useEffect(() => {
        if (waitingRadioReset) {
            setTimeout(() => {
                refetch();
            }, 10000);
        }
    }, [waitingRadioReset, refetch]);

    function onSubmit({ enabled }) {
        return toggle({ enabled });
    }

    function onDisconnect() {
        return toggle({ enabled: false });
    }

    function onConnect(network) {
        return toggle({ enabled: true, ...network });
    }

    return (
        <ConfigPageLayout
            {...{
                isLoading,
                isSuccess,
                isError,
                title: <Trans>Internet over WiFi</Trans>,
            }}
        >
            <HotspotPage_
                {...{
                    submitError,
                    hotspotData,
                    onSubmit,
                    onConnect,
                    onDisconnect,
                    isSubmitting,
                    waitingRadioReset,
                }}
            />
        </ConfigPageLayout>
    );
};
export default HotspotPage;
