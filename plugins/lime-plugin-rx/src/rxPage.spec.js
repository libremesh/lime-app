import "@testing-library/jest-dom";
import { act, screen } from "@testing-library/preact";

import { getBoardData } from "utils/api";
import queryCache from "utils/queryCache";
import { render } from "utils/test_utils";

import { getInternetStatus, getNodeStatus } from "./rxApi";
import RxPage from "./rxPage";

jest.mock("utils/api");
jest.mock("./rxApi");

const nodeStatus = {
    hostname: "ql-node",
    uptime: "60",
    ips: [{ version: "4", address: "10.5.0.36/21" }],
};

const fail = async () => {
    throw new Error("request failed");
};

describe("Rx page", () => {
    beforeEach(() => {
        getBoardData.mockImplementation(async () => ({
            hostname: "ql-node",
            model: "LibreRouter v1",
            release: { description: "LibreRouterOs 1.4" },
        }));
        getNodeStatus.mockImplementation(async () => nodeStatus);
        getInternetStatus.mockImplementation(async () => ({
            IPv4: { working: true },
            IPv6: { working: true },
            DNS: { working: true },
        }));
    });

    afterEach(() => {
        act(() => queryCache.clear());
    });

    it("shows the node status", async () => {
        render(<RxPage />);
        expect(await screen.findByText("10.5.0.36/21")).toBeInTheDocument();
        expect(await screen.findAllByText("✔")).toHaveLength(3);
    });

    it("recovers when the first node status request fails", async () => {
        getNodeStatus.mockImplementationOnce(fail);
        render(<RxPage />);
        expect(
            await screen.findByText("Loading node status...")
        ).toBeInTheDocument();
        expect(
            await screen.findByText("10.5.0.36/21", {}, { timeout: 4000 })
        ).toBeInTheDocument();
    });

    it("shows the node status when the internet status request fails", async () => {
        getInternetStatus.mockImplementation(fail);
        render(<RxPage />);
        expect(await screen.findByText("10.5.0.36/21")).toBeInTheDocument();
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 100));
        });
        expect(screen.getByText("10.5.0.36/21")).toBeInTheDocument();
        expect(screen.getAllByText("✘")).toHaveLength(3);
    });
});
