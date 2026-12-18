// @vitest-environment happy-dom
import { parseAssetId } from "@oi/contracts";
import type { MdImageRef } from "@oi/contracts";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { MdImage } from "../src/markdown/md-image.js";

afterEach(() => {
  cleanup();
});

it("shows an oi-asset image when assetId is present", () => {
  const { container } = render(
    <MdImage image={imageWithAsset("图", "img-1")} />,
  );
  const img = container.querySelector("img");
  expect(img).not.toBeNull();
  expect(img?.getAttribute("src")).toBe("oi-asset://asset/img-1");
  expect(img?.getAttribute("alt")).toBe("图");
  expect(img?.getAttribute("data-md-image")).toBe("");
  expect(container.querySelector("[data-md-image-placeholder]")).toBeNull();
  expect(container.innerHTML.includes("file://")).toBe(false);
  expect(container.innerHTML.includes("/tmp/a.png")).toBe(false);
});

it("shows alt placeholder when a loaded image fires error", () => {
  const { container } = render(
    <MdImage image={imageWithAsset("图", "img-1")} />,
  );
  const img = container.querySelector("img");
  expect(img).not.toBeNull();
  fireEvent.error(img as Element);
  expect(container.querySelector("img")).toBeNull();
  const placeholder = container.querySelector("[data-md-image-placeholder]");
  expect(placeholder).not.toBeNull();
  expect(placeholder?.getAttribute("data-md-image")).toBe("");
  expect(placeholder?.textContent).toBe("图");
});

it("shows alt placeholder and no img when assetId is null", () => {
  const image: MdImageRef = {
    alt: "图",
    destination: "file:///tmp/a.png",
    assetId: null,
  };
  const { container } = render(<MdImage image={image} />);
  expect(container.querySelector("img")).toBeNull();
  const placeholder = container.querySelector("[data-md-image-placeholder]");
  expect(placeholder?.textContent).toBe("图");
  expect(placeholder?.getAttribute("data-md-image")).toBe("");
  expect(container.innerHTML.includes("file://")).toBe(false);
  expect(container.innerHTML.includes("https://")).toBe(false);
  expect(container.innerHTML.includes("example.com")).toBe(false);
});

it("does not put a remote destination into the DOM when assetId is null", () => {
  const image: MdImageRef = {
    alt: "远程",
    destination: "https://example.com/a.png",
    assetId: null,
  };
  const { container } = render(<MdImage image={image} />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("远程");
  expect(container.innerHTML.includes("file://")).toBe(false);
  expect(container.innerHTML.includes("https://")).toBe(false);
  expect(container.innerHTML.includes("example.com")).toBe(false);
});

it("leaves the placeholder empty when alt is empty", () => {
  const image: MdImageRef = {
    alt: "",
    destination: "file:///tmp/a.png",
    assetId: null,
  };
  const { container } = render(<MdImage image={image} />);
  const placeholder = container.querySelector("[data-md-image-placeholder]");
  expect(placeholder).not.toBeNull();
  expect(placeholder?.textContent).toBe("");
  expect(container.querySelector("img")).toBeNull();
});

function imageWithAsset(alt: string, id: string): MdImageRef {
  const parsed = parseAssetId(id);
  if (!parsed.ok) {
    throw new Error("asset id");
  }
  return {
    alt,
    destination: "file:///tmp/a.png",
    assetId: parsed.value,
  };
}
