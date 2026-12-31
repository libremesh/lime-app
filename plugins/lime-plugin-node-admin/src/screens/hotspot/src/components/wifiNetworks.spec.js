import "@testing-library/jest-dom";
import { act, cleanup, fireEvent, screen } from "@testing-library/preact";
import waitForExpect from "wait-for-expect";

import queryCache from "utils/queryCache";
import { render } from "utils/test_utils";

import { enable, getRadios, getStatus, scan } from "../hotspotApi";
import Hotspot from "../hotspotPage";

jest.mock("../hotspotApi");
jest.mock("utils/api");

const network = (ssid, radio, signal, encryption = "psk2") => ({
    ssid,
    radio,
    band: radio === "radio0" ? "2g" : "5g",
    channel: 1,
    signal,
    encryption,
});

const radios = (links0, links1, wired_links = 0) => ({
    radios: [
        { name: "radio0", band: "2g", mesh: true, mesh_links: links0 },
        { name: "radio1", band: "5g", mesh: true, mesh_links: links1 },
    ],
    wired_links,
});

const findConnect = () => screen.findByRole("button", { name: "Connect" });
const confirmMesh = async () =>
    fireEvent.click(
        await screen.findByLabelText("Turn off the mesh of this radio")
    );
const typePassword = async (value) =>
    fireEvent.input(await screen.findByLabelText("Password"), {
        target: { value },
    });
const openNetwork = async (ssid) => {
    render(<Hotspot />);
    fireEvent.click(
        await screen.findByRole("button", { name: "Search networks" })
    );
    fireEvent.click(await screen.findByText(ssid));
};

describe("wifi networks", () => {
    beforeEach(() => {
        enable.mockImplementation(async () => null);
        getStatus.mockImplementation(async () => ({
            enabled: false,
            connected: false,
        }));
        getRadios.mockImplementation(async () => radios(2, 0));
        scan.mockImplementation(async () => [
            network("neighbor", "radio0", -50),
            network("neighbor", "radio1", -60, "sae-mixed"),
            network("cafe", "radio1", -70, "none"),
            network("office", "radio0", -80, "unsupported"),
        ]);
    });

    afterEach(() => {
        cleanup();
        jest.clearAllMocks();
        act(() => queryCache.clear());
    });

    it("lists each network once with its bands", async () => {
        render(<Hotspot />);
        fireEvent.click(
            await screen.findByRole("button", { name: "Search networks" })
        );
        expect(await screen.findAllByText("neighbor")).toHaveLength(1);
        expect(screen.getByText("2.4 GHz + 5 GHz")).toBeInTheDocument();
        expect(screen.getByText("cafe")).toBeInTheDocument();
    });

    it("suggests the radio with fewer mesh links and connects with it", async () => {
        await openNetwork("neighbor");
        expect(await screen.findByLabelText(/5 GHz/)).toBeChecked();
        await typePassword("secret123");
        expect(await findConnect()).toBeDisabled();
        await confirmMesh();
        expect(await findConnect()).toBeEnabled();
        fireEvent.click(await findConnect());
        await waitForExpect(() => {
            expect(enable).toHaveBeenCalledWith({
                ssid: "neighbor",
                encryption: "sae-mixed",
                radio: "radio1",
                disable_mesh: true,
                hidden: false,
                password: "secret123",
            });
        });
    });

    it("asks for confirmation again when the radio changes", async () => {
        await openNetwork("neighbor");
        await typePassword("secret123");
        await confirmMesh();
        fireEvent.click(await screen.findByLabelText(/2.4 GHz/));
        expect(await findConnect()).toBeDisabled();
        await confirmMesh();
        fireEvent.click(await findConnect());
        await waitForExpect(() => {
            expect(enable).toHaveBeenCalledWith(
                expect.objectContaining({
                    radio: "radio0",
                    encryption: "psk2",
                })
            );
        });
    });

    it("warns when the radio has the only mesh links", async () => {
        await openNetwork("neighbor");
        expect(await screen.findByTestId("mesh-warning")).toBeInTheDocument();
        expect(screen.queryByText(/only mesh links/)).toBeNull();
        fireEvent.click(await screen.findByLabelText(/2.4 GHz/));
        expect(await screen.findByText(/only mesh links/)).toBeInTheDocument();
        expect(screen.queryByText(/connected by cable/)).toBeNull();
    });

    it("warns about the nodes connected by cable", async () => {
        getRadios.mockImplementation(async () => radios(2, 0, 1));
        await openNetwork("neighbor");
        fireEvent.click(await screen.findByLabelText(/2.4 GHz/));
        expect(
            await screen.findByText(/connected by cable/)
        ).toBeInTheDocument();
        expect(screen.queryByText(/only mesh links/)).toBeNull();
    });

    it("does not ask for confirmation when the radio is not in the mesh", async () => {
        getRadios.mockImplementation(async () => ({
            radios: [
                { name: "radio1", band: "5g", mesh: false, mesh_links: 0 },
            ],
            wired_links: 0,
        }));
        await openNetwork("cafe");
        expect(await findConnect()).toBeEnabled();
        expect(screen.queryByTestId("mesh-warning")).toBeNull();
        expect(screen.queryByLabelText("Password")).toBeNull();
        fireEvent.click(await findConnect());
        await waitForExpect(() => {
            expect(enable).toHaveBeenCalledWith({
                ssid: "cafe",
                encryption: "none",
                radio: "radio1",
                disable_mesh: false,
                hidden: false,
            });
        });
    });

    it("does not connect to unsupported networks", async () => {
        await openNetwork("office");
        await confirmMesh();
        expect(await screen.findByText(/not supported/)).toBeInTheDocument();
        expect(await findConnect()).toBeDisabled();
    });

    it("connects to a hidden network", async () => {
        render(<Hotspot />);
        fireEvent.click(
            await screen.findByRole("button", { name: "Hidden network" })
        );
        fireEvent.input(await screen.findByLabelText("Network name"), {
            target: { value: "secret" },
        });
        await typePassword("secret123");
        await confirmMesh();
        fireEvent.click(await findConnect());
        await waitForExpect(() => {
            expect(enable).toHaveBeenCalledWith(
                expect.objectContaining({ ssid: "secret", hidden: true })
            );
        });
    });

    it("shows an error when the scan fails", async () => {
        scan.mockImplementation(async () => {
            throw "error";
        });
        render(<Hotspot />);
        fireEvent.click(
            await screen.findByRole("button", { name: "Search networks" })
        );
        expect(
            await screen.findByText("Error scanning networks")
        ).toBeInTheDocument();
    });

    it("tells when the previous configuration was restored", async () => {
        getStatus.mockImplementation(async () => ({
            enabled: false,
            connected: false,
            error: "connection failed",
        }));
        render(<Hotspot />);
        expect(
            await screen.findByText(/previous configuration was restored/)
        ).toBeInTheDocument();
    });
});
