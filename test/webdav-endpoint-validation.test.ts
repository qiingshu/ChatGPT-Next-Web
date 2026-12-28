/** @jest-environment node */

import { jest } from "@jest/globals";
import { NextRequest } from "next/server";
import { STORAGE_KEY, internalAllowedWebDavEndpoints } from "../app/constant";

jest.unstable_mockModule("@/app/config/server", () => ({
  getServerSideConfig: () => ({
    allowedWebDavEndpoints: [
      "not a URL",
      "https://dav.example.invalid/dav/",
      "https://custom.example.invalid:8443/dav/",
      "http://legacy.example.invalid:8080/dav/",
    ],
  }),
}));

describe("WebDAV endpoint validation", () => {
  let route: typeof import("../app/api/webdav/[...path]/route");
  const fetchMock = jest.fn<typeof fetch>();

  beforeAll(async () => {
    route = await import("../app/api/webdav/[...path]/route");
  });

  beforeEach(() => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    jest.spyOn(global, "fetch").mockImplementation(fetchMock);
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fetchMock.mockReset();
  });

  function request(endpoint?: string, method = "GET") {
    const url = new URL("https://nextchat.example.invalid/api/webdav/backup");
    if (endpoint !== undefined) {
      url.searchParams.set("endpoint", endpoint);
    }
    return new NextRequest(url, { method });
  }

  const params = Promise.resolve({ path: [STORAGE_KEY, "backup.json"] });

  test.each(internalAllowedWebDavEndpoints)(
    "accepts the built-in endpoint %s",
    async (endpoint) => {
      const response = await route.GET(request(endpoint), { params });

      expect(response.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  test.each([
    "https://dav.example.invalid/dav/",
    "https://dav.example.invalid:443/dav/",
    "https://dav.example.invalid/dav/nested/",
    "https://custom.example.invalid:8443/dav/",
    "http://legacy.example.invalid:8080/dav/",
  ])("accepts the configured endpoint %s", async (endpoint) => {
    const response = await route.GET(request(endpoint), { params });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test.each([
    undefined,
    "",
    "not a URL",
    "http://dav.example.invalid/dav/",
    "https://dav.example.invalid:8443/dav/",
    "gopher://dav.example.invalid/dav/",
    "file://dav.example.invalid/dav/",
    "https://other.example.invalid/dav/",
    "https://dav.example.invalid/other/",
    "https://custom.example.invalid/dav/",
    "http://custom.example.invalid:8443/dav/",
    "https://legacy.example.invalid:8080/dav/",
  ])("rejects an unapproved endpoint %s before fetching", async (endpoint) => {
    const response = await route.GET(request(endpoint), { params });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: true,
      msg: "Invalid endpoint",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("reads the backup through the proxy", async () => {
    const endpoint = "https://dav.example.invalid/dav/";
    const response = await route.GET(request(endpoint), { params });
    expect(await response.text()).toBe("{}");
    expect(fetchMock).toHaveBeenCalledWith(
      endpoint + STORAGE_KEY + "/backup.json",
      expect.objectContaining({ method: "GET", body: null }),
    );
  });

  test("writes the backup to the configured port", async () => {
    const endpoint = "https://custom.example.invalid:8443/dav/";
    const req = new NextRequest(request(endpoint).url, {
      method: "PUT",
      body: '{"version":1}',
    });
    const response = await route.PUT(req, { params });
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      endpoint + STORAGE_KEY + "/backup.json",
      expect.objectContaining({ method: "PUT", body: req.body }),
    );
    expect(await new Response(fetchMock.mock.calls[0][1]?.body).text()).toBe(
      '{"version":1}',
    );
  });

  test("creates the sync directory via MKCOL", async () => {
    const endpoint = "https://dav.example.invalid/dav/";
    const url = new URL(request(endpoint).url);
    url.searchParams.set("proxy_method", "MKCOL");
    const response = await route.GET(new NextRequest(url), {
      params: Promise.resolve({ path: [STORAGE_KEY] }),
    });
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      endpoint + STORAGE_KEY,
      expect.objectContaining({ method: "MKCOL" }),
    );
  });

  test("also validates endpoints for PUT requests", async () => {
    const response = await route.PUT(
      request("https://dav.example.invalid:8443/dav/", "PUT"),
      { params },
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("preserves OPTIONS handling without an endpoint", async () => {
    const response = await route.OPTIONS(request(undefined, "OPTIONS"), {
      params,
    });

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
