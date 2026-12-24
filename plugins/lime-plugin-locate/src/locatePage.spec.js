/* eslint @typescript-eslint/no-var-requires: "off", react/display-name: "off" */
import "@testing-library/jest-dom";
import { act, fireEvent, screen } from "@testing-library/preact";

import { getBoardData } from "utils/api";
import queryCache from "utils/queryCache";
import { render } from "utils/test_utils";

import { changeLocation, getLocation, getNodesandlinks } from "./locateApi";
import { LocatePage } from "./locatePage";

const mockMap = {
    setView: jest.fn(),
    getCenter: () => ({ lat: -31.8, lng: -64.4 }),
    addLayer: jest.fn(),
    removeLayer: jest.fn(),
};

jest.mock("utils/api");
jest.mock("./locateApi");
jest.mock("./leafletUtils", () => ({
    loadLeafLet: jest.fn(async () => true),
    homeIcon: {},
}));
jest.mock("react-leaflet", () => {
    const { forwardRef } = require("preact/compat");
    const { useImperativeHandle } = require("preact/hooks");
    const LayersControl = () => null;
    LayersControl.BaseLayer = () => null;
    return {
        LayersControl,
        MapContainer: forwardRef(({ children }, ref) => {
            useImperativeHandle(ref, () => mockMap);
            return <div data-testid="map">{children}</div>;
        }),
        Marker: () => <div data-testid="marker" />,
        TileLayer: () => null,
    };
});

describe("Locate page", () => {
    beforeEach(() => {
        getBoardData.mockImplementation(async () => ({ hostname: "node" }));
        getNodesandlinks.mockImplementation(async () => ({}));
    });

    afterEach(() => {
        act(() => queryCache.clear());
    });

    it("shows the marker when the node is located", async () => {
        getLocation.mockImplementation(async () => ({
            location: { lat: "-31.8", lon: "-64.4" },
            default: false,
        }));
        render(<LocatePage />);
        expect(await screen.findByTestId("marker")).toBeInTheDocument();
        expect(
            await screen.findByRole("button", { name: /edit location/i })
        ).toBeInTheDocument();
    });

    it("allows to locate the node when getting its location fails", async () => {
        getLocation.mockImplementation(async () => {
            throw new Error("no location");
        });
        getNodesandlinks.mockImplementation(async () => {
            throw new Error("no nodes");
        });
        changeLocation.mockImplementation(async () => ({
            lat: "-31.80000",
            lon: "-64.40000",
        }));
        render(<LocatePage />);
        // The nodes are requested once the location request has ended
        await screen.findByTestId("map");
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 100));
        });
        expect(getNodesandlinks).toHaveBeenCalled();
        expect(screen.queryByTestId("marker")).not.toBeInTheDocument();

        fireEvent.click(
            await screen.findByRole("button", { name: /locate my node/i })
        );
        fireEvent.click(
            await screen.findByRole("button", { name: /confirm location/i })
        );
        expect(await screen.findByTestId("marker")).toBeInTheDocument();
    });
});
