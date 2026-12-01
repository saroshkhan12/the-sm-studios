import { test, expect } from "@playwright/test";
import { request as httpRequest } from "node:http";
import { inflateSync } from "node:zlib";

function samplePngBrightness(png) {
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const compressed = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "IDAT") {
      compressed.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += length + 12;
  }

  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!width || !height || bitDepth !== 8 || !channels) {
    throw new Error(`Unsupported screenshot PNG format: ${width}x${height}, depth ${bitDepth}, type ${colorType}`);
  }

  const raw = inflateSync(Buffer.concat(compressed));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);
  let source = 0;
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y += 1) {
    const filter = raw[source++];
    const row = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[source++];
      const left = x >= channels ? pixels[row + x - channels] : 0;
      const above = y > 0 ? pixels[row - stride + x] : 0;
      const upperLeft = y > 0 && x >= channels ? pixels[row - stride + x - channels] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) predictor = paeth(left, above, upperLeft);
      else if (filter !== 0) throw new Error(`Unsupported PNG filter: ${filter}`);
      pixels[row + x] = (value + predictor) & 255;
    }
  }

  const samples = [];
  for (const yRatio of [0.2, 0.5, 0.8]) {
    for (const xRatio of [0.2, 0.5, 0.8]) {
      const x = Math.min(width - 1, Math.floor(width * xRatio));
      const y = Math.min(height - 1, Math.floor(height * yRatio));
      const index = y * stride + x * channels;
      samples.push((pixels[index] * 0.2126) + (pixels[index + 1] * 0.7152) + (pixels[index + 2] * 0.0722));
    }
  }
  return { average: samples.reduce((sum, value) => sum + value, 0) / samples.length, litSamples: samples.filter((value) => value > 8).length };
}

async function centerChapter(page, chapter) {
  await chapter.evaluate((element) => {
    document.documentElement.style.scrollBehavior = "auto";
    const rect = element.getBoundingClientRect();
    const top = window.scrollY + rect.top + rect.height / 2 - window.innerHeight / 2;
    window.scrollTo(0, top);
  });
}

test("native experience shares the storefront shell and renders all five chapters", async ({ page }, testInfo) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/experience");
  await expect(page.locator(".wordmark")).toBeVisible();
  await expect(page.getByRole("heading", { name: /A quiet place between worlds/i })).toBeVisible();
  await expect(page.locator(".sm-experience .chapter")).toHaveCount(5);
  await expect(page.locator(".sm-experience .chapter-nav a")).toHaveCount(5);
  await expect(page.locator("#motion-toggle")).toBeVisible();
  await expect(page.locator(".sm-experience iframe")).toHaveCount(0);
  await expect(page.locator(".sm-experience canvas")).toHaveCount(1, { timeout: 30000 });
  const overflow = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.width + 1);
  const immersiveScreenshot = await page.screenshot({ animations: "disabled" });
  await testInfo.attach("immersive-experience", { body: immersiveScreenshot, contentType: "image/png" });
  expect(errors).toEqual([]);
});

test("chapter navigation scrolls within the immersive route", async ({ page }) => {
  await page.goto("/experience");
  await page.locator('.sm-experience .chapter-nav a[aria-label="Still water"]').click();
  await expect(page).toHaveURL(/#water$/);
  await expect(page.locator("#water")).toBeVisible();
});

test("the shared site navigation remains available and the final chapter returns to the store", async ({ page }, testInfo) => {
  await page.goto("/experience");
  await expect(page.locator(".header")).toBeVisible();
  await page.locator("#return").scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: /RETURN TO THE STUDIO/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator(".hero")).toBeVisible();
  const publicHeader = page.locator("header[data-public-header]");
  await expect(publicHeader).toBeVisible();
  const glassStyle = await publicHeader.evaluate((element) => ({
    backdropFilter: getComputedStyle(element).backdropFilter,
    borderRadius: getComputedStyle(element).borderRadius,
  }));
  expect(glassStyle.backdropFilter).toContain("blur");
  expect(glassStyle.borderRadius).not.toBe("0px");

  await page.evaluate(() => window.scrollTo(0, 180));
  await expect(publicHeader).toHaveClass(/is-scrolled/);

  const initialTheme = await page.locator("html").getAttribute("data-theme");
  const storefrontScreenshot = await page.screenshot({ animations: "disabled" });
  await testInfo.attach(`storefront-home-${initialTheme}`, { body: storefrontScreenshot, contentType: "image/png" });

  const themeButton = page.locator(".theme-toggle");
  await themeButton.click();
  await expect.poll(() => page.locator("html").getAttribute("data-theme")).not.toBe(initialTheme);
  const alternateTheme = await page.locator("html").getAttribute("data-theme");
  const alternateScreenshot = await page.screenshot({ animations: "disabled" });
  await testInfo.attach(`storefront-home-${alternateTheme}`, { body: alternateScreenshot, contentType: "image/png" });
});

test("motion control and shared theme toggle remain interactive", async ({ page }) => {
  await page.goto("/experience");
  const motion = page.locator("#motion-toggle");
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "true");
  const themeButton = page.locator(".theme-toggle");
  await expect.poll(async () => {
    const theme = await page.locator("html").getAttribute("data-theme");
    const label = await themeButton.getAttribute("aria-label");
    return theme === "light"
      ? label === "Switch to dark mode"
      : label === "Switch to light mode";
  }).toBe(true);
  const initialTheme = await page.locator("html").getAttribute("data-theme");
  await themeButton.click();
  await expect.poll(() => page.locator("html").getAttribute("data-theme"), { timeout: 15000 }).not.toBe(initialTheme);
});

test("document scrolling advances the experience on small mobile screens without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/experience");
  const root = page.locator(".sm-experience");
  const scene = page.locator("#scene");
  await expect(scene).toBeVisible();
  const initial = await page.evaluate(() => window.scrollY);
  const metrics = await page.evaluate(() => ({
    pageWidth: document.documentElement.clientWidth,
    pageScrollWidth: document.documentElement.scrollWidth,
    rootHeight: document.querySelector(".sm-experience").offsetHeight,
    viewportHeight: window.innerHeight,
    sceneHeight: document.querySelector("#scene").getBoundingClientRect().height,
    sceneOverflow: getComputedStyle(document.querySelector("#scene")).overflowY
  }));
  expect(metrics.pageScrollWidth).toBeLessThanOrEqual(metrics.pageWidth + 1);
  expect(metrics.rootHeight).toBeGreaterThan(metrics.viewportHeight * 3);
  expect(metrics.sceneHeight).toBeLessThanOrEqual(metrics.viewportHeight + 1);
  expect(metrics.sceneOverflow).not.toBe("auto");
  await page.evaluate(() => window.scrollTo(0, document.querySelector(".sm-experience").offsetTop + document.querySelector(".sm-experience").offsetHeight * .88));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(initial + 100);
  await expect(page.locator('.sm-experience .chapter-nav a[aria-label="The return"]')).toHaveAttribute("aria-current", "location");
});

test("the WebGL scene stays visible and renders through all five chapters on every target viewport", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "native-mobile", "Run the full six-size viewport matrix once to avoid duplicate GPU-heavy runs.");
  test.setTimeout(180000);
  const viewports = [
    { width: 320, height: 640 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 }
  ];
  const chapterIds = ["arrival", "threshold", "water", "lantern", "return"];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/experience");
    const root = page.locator(".sm-experience");
    const canvas = page.locator("#scene canvas");
    await expect(canvas).toBeVisible({ timeout: 30000 });
    await expect(root).toHaveClass(/is-scene-active/);
    await expect.poll(async () => Number(await canvas.evaluate((element) => getComputedStyle(element).opacity)), { timeout: 5000 }).toBeGreaterThan(0.99);
    await expect.poll(() => root.getAttribute("data-webgl-context"), { timeout: 30000 }).toBe("ready");

    // Confirm the render loop advances once per viewport. Chapter progress below is
    // itself published by the render loop, so repeating this timing-sensitive poll
    // after every chapter would duplicate the same signal and make software WebGL flaky.
    const initialFrameCount = Number(await root.getAttribute("data-experience-frames"));
    await expect.poll(
      async () => Number(await root.getAttribute("data-experience-frames")),
      {
        timeout: 12000,
        message: `WebGL frame counter should advance at ${viewport.width}x${viewport.height}`
      }
    ).toBeGreaterThan(initialFrameCount);

    for (let index = 0; index < chapterIds.length; index += 1) {
      const chapter = page.locator(`#${chapterIds[index]}`);
      await centerChapter(page, chapter);
      const expectedProgress = index / (chapterIds.length - 1);

      await expect.poll(async () => {
        const value = Number(await root.getAttribute("data-experience-target-progress"));
        return Number.isFinite(value) && Math.abs(value - expectedProgress) <= 0.09;
      }, { timeout: 15000 }).toBe(true);

      await expect.poll(async () => {
        const value = Number(await root.getAttribute("data-experience-progress"));
        return Number.isFinite(value) && Math.abs(value - expectedProgress) <= 0.12;
      }, { timeout: 15000 }).toBe(true);

      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThanOrEqual(viewport.width - 1);
      expect(box.height).toBeGreaterThanOrEqual(viewport.height - 1);
      expect(box.y).toBeLessThanOrEqual(1);
      expect(await root.getAttribute("data-experience-draw-calls")).not.toBe("0");
      expect(await root.getAttribute("data-webgl-context")).toBe("ready");
      // Capture the live canvas through the page compositor. Locator screenshots wait
      // for a continuously animated canvas to become "stable", which never happens.
      await page.addStyleTag({
        content: `body * { visibility: hidden !important; }
          .sm-experience, .sm-experience #scene, .sm-experience #scene canvas {
            visibility: visible !important;
            opacity: 1 !important;
          }
          .sm-experience::before { visibility: hidden !important; }`
      });
      const renderedCanvas = await page.screenshot({
        clip: { x: box.x, y: box.y, width: box.width, height: box.height },
        animations: "disabled",
        timeout: 15000
      });
      const brightness = samplePngBrightness(renderedCanvas);
      expect(brightness.average, `Expected a visible rendered scene in chapter ${chapterIds[index]} at ${viewport.width}x${viewport.height}`).toBeGreaterThan(8);
      expect(brightness.litSamples).toBeGreaterThanOrEqual(7);
    }

    // Reverse through each chapter using immediate document scrolling, independent of CSS smooth-scroll preferences.
    for (let index = chapterIds.length - 2; index >= 0; index -= 1) {
      const chapter = page.locator(`#${chapterIds[index]}`);
      await centerChapter(page, chapter);
      const expectedProgress = index / (chapterIds.length - 1);
      await expect.poll(async () => {
        const value = Number(await root.getAttribute("data-experience-target-progress"));
        return Number.isFinite(value) && Math.abs(value - expectedProgress) <= 0.09;
      }, { timeout: 15000 }).toBe(true);
      await expect.poll(async () => {
        const value = Number(await root.getAttribute("data-experience-progress"));
        return Number.isFinite(value) && Math.abs(value - expectedProgress) <= 0.12;
      }, { timeout: 15000 }).toBe(true);
    }
  }
});


test("public storefront routes retain the Liquid Glass shell across responsive viewports", async ({ page }, testInfo) => {
  const routes = [
    { path: "/", name: "home", selector: ".hero" },
    { path: "/collections", name: "collections", selector: ".collection-grid-page" },
    { path: "/collections/palestine-identity", name: "collection-palestine", selector: ".page-hero" },
    { path: "/collections/islamic-art", name: "collection-islamic", selector: ".page-hero" },
    { path: "/collections/arabic-calligraphy", name: "collection-calligraphy", selector: ".page-hero" },
    { path: "/collections/digital-artwork", name: "collection-digital", selector: ".page-hero" },
    { path: "/collections/posters-prints", name: "collection-prints", selector: ".page-hero" },
    { path: "/collections/apparel", name: "collection-apparel", selector: ".page-hero" },
    { path: "/shop", name: "shop", selector: ".shop-toolbar" },
    { path: "/about", name: "story", selector: ".our-story-page" },
    { path: "/contact", name: "contact", selector: ".contact-form-premium" },
    { path: "/cart", name: "cart", selector: ".cart-panel" },
    { path: "/wishlist", name: "wishlist", selector: ".page-hero" }
  ];

  for (const route of routes) {
    const response = await page.goto(route.path);
    expect(response?.status(), `Unexpected response for ${route.path}`).toBeLessThan(400);
    const header = page.locator("header[data-public-header]");
    await expect(header).toBeVisible();
    await expect(page.locator("main[data-public-main]")).toBeVisible();
    await expect(page.locator(route.selector)).toBeVisible();

    const metrics = await page.evaluate(() => {
      const header = document.querySelector("header[data-public-header]");
      const wordmark = header?.querySelector(".glass-wordmark");
      const actions = header?.querySelector(".header-actions");
      return {
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        headerWidth: header?.clientWidth ?? 0,
        headerScrollWidth: header?.scrollWidth ?? 0,
        wordmarkRight: wordmark?.getBoundingClientRect().right ?? 0,
        actionsLeft: actions?.getBoundingClientRect().left ?? 0
      };
    });
    expect(metrics.documentWidth, `Horizontal overflow on ${route.path}`).toBeLessThanOrEqual(metrics.viewportWidth + 1);
    expect(metrics.headerScrollWidth, `Header content overflows on ${route.path}`).toBeLessThanOrEqual(metrics.headerWidth + 1);
    expect(metrics.wordmarkRight, `Header wordmark overlaps actions on ${route.path}`).toBeLessThanOrEqual(metrics.actionsLeft + 1);

    const screenshot = await page.screenshot({ animations: "disabled" });
    await testInfo.attach(`public-${route.name}-${testInfo.project.name}`, {
      body: screenshot,
      contentType: "image/png"
    });
  }
});

test("public storefront key pages remain readable and overflow-free in both themes at phone, tablet and laptop widths", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "native-mobile", "Run the storefront theme and viewport matrix once to avoid duplicate route loads.");

  const routes = [
    { path: "/", name: "home", selector: ".hero" },
    { path: "/collections", name: "collections", selector: ".collection-grid-page" },
    { path: "/shop", name: "shop", selector: ".shop-toolbar" },
    { path: "/about", name: "story", selector: ".our-story-page" },
    { path: "/contact", name: "contact", selector: ".contact-form-premium" },
    { path: "/cart", name: "cart", selector: ".cart-panel" },
    { path: "/wishlist", name: "wishlist", selector: ".page-hero" }
  ];
  const viewports = [
    { width: 360, height: 780, label: "phone" },
    { width: 768, height: 1024, label: "tablet" },
    { width: 1024, height: 768, label: "tablet-landscape" },
    { width: 1280, height: 800, label: "laptop" }
  ];

  await page.addInitScript(() => {
    const requestedTheme = new URL(window.location.href).searchParams.get("__auditTheme");
    if (requestedTheme === "light" || requestedTheme === "dark") {
      window.localStorage.setItem("sm-studios-theme", requestedTheme);
    }
  });

  test.setTimeout(240000);
  for (const theme of ["dark", "light"]) {
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const route of routes) {
        await page.goto(`${route.path}?__auditTheme=${theme}`);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.locator("header[data-public-header]")).toBeVisible();
        await expect(page.locator("main[data-public-main]")).toBeVisible();
        await expect(page.locator(route.selector)).toBeVisible();

        const metrics = await page.evaluate(() => {
          const header = document.querySelector("header[data-public-header]");
          const wordmark = header?.querySelector(".glass-wordmark");
          const actions = header?.querySelector(".header-actions");
          return {
            viewportWidth: document.documentElement.clientWidth,
            documentWidth: document.documentElement.scrollWidth,
            headerWidth: header?.clientWidth ?? 0,
            headerScrollWidth: header?.scrollWidth ?? 0,
            wordmarkRight: wordmark?.getBoundingClientRect().right ?? 0,
            actionsLeft: actions?.getBoundingClientRect().left ?? 0
          };
        });
        expect(
          metrics.documentWidth,
          `Horizontal overflow on ${route.path} at ${viewport.width}px in ${theme} theme`
        ).toBeLessThanOrEqual(metrics.viewportWidth + 1);
        expect(
          metrics.headerScrollWidth,
          `Header content overflows on ${route.path} at ${viewport.width}px in ${theme} theme`
        ).toBeLessThanOrEqual(metrics.headerWidth + 1);
        expect(
          metrics.wordmarkRight,
          `Header wordmark overlaps actions on ${route.path} at ${viewport.width}px in ${theme} theme`
        ).toBeLessThanOrEqual(metrics.actionsLeft + 1);

        if (
          [360, 768, 1280].includes(viewport.width) &&
          ["/", "/contact"].includes(route.path)
        ) {
          const screenshot = await page.screenshot({ animations: "disabled" });
          await testInfo.attach(`storefront-${route.name}-${theme}-${viewport.label}`, {
            body: screenshot,
            contentType: "image/png"
          });
        }
      }
    }
  }
});

test("homepage hero pauses on hover and resumes when the pointer leaves", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".hero");
  await expect(hero).toHaveAttribute("data-autoplay-paused", "false");

  await hero.hover();
  await expect(hero).toHaveAttribute("data-autoplay-paused", "true");

  await page.mouse.move(0, 0);
  await expect(hero).toHaveAttribute("data-autoplay-paused", "false");
});

test("admin authentication and account redirects remain outside the public glass layer", async ({ page }) => {
  for (const route of ["/admin/login", "/admin/register"]) {
    const response = await page.goto(route);
    expect(response?.status(), `Unexpected response for ${route}`).toBeLessThan(400);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("header[data-public-header]")).toHaveCount(0);
    await expect(page.locator("main[data-public-main]")).toHaveCount(0);
    await expect(page.locator("input").first()).toBeVisible();
  }

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);

  await page.goto("/account");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".hero")).toBeVisible();
});

test("public navigation and product search overlays are keyboard operable", async ({ page }) => {
  await page.goto("/");

  const menuButton = page.getByRole("button", { name: "Open menu" });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const navigationDialog = page.getByRole("dialog", { name: "Site navigation" });
    await expect(navigationDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(navigationDialog).toHaveCount(0);
    await expect(menuButton).toBeFocused();
  } else {
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  }

  const searchButton = page.getByRole("button", { name: "Search products" });
  await searchButton.click();
  const searchDialog = page.getByRole("dialog", { name: /Find a piece that speaks/i });
  await expect(searchDialog).toBeVisible();

  const searchInput = page.getByRole("combobox", { name: "Search Etsy products" });
  await expect(searchInput).toBeFocused();
  await searchInput.fill("Palestine");
  await page.keyboard.press("Escape");
  await expect(searchDialog).toHaveCount(0);
  await expect(searchButton).toBeFocused();
});

test("contact form fields expose accessible names and required validation", async ({ page }) => {
  await page.goto("/contact");
  const form = page.locator("form.contact-form-premium");
  await expect(form).toBeVisible();

  const name = form.getByLabel("YOUR NAME");
  const email = form.getByLabel("EMAIL ADDRESS");
  const subject = form.getByLabel("SUBJECT");
  const message = form.getByLabel("YOUR MESSAGE");

  for (const field of [name, email, subject, message]) {
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute("required", "");
  }
  await expect(email).toHaveAttribute("type", "email");
});

test("contact API rejects oversized chunked JSON bodies without Content-Length", async ({}, testInfo) => {
  test.skip(testInfo.project.name !== "native-mobile", "Run the raw HTTP payload-limit regression once.");

  const payload = JSON.stringify({
    name: "Audit Test",
    email: "audit@example.com",
    subject: "Payload limit regression",
    message: "x".repeat(12_000)
  });

  const response = await new Promise((resolve, reject) => {
    const request = httpRequest({
      hostname: "127.0.0.1",
      port: 3000,
      path: "/api/contact",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Transfer-Encoding": "chunked"
      }
    }, (incoming) => {
      let responseBody = "";
      incoming.setEncoding("utf8");
      incoming.on("data", (chunk) => { responseBody += chunk; });
      incoming.on("end", () => resolve({ status: incoming.statusCode, body: responseBody }));
    });

    request.on("error", reject);
    request.write(payload.slice(0, 6_000));
    request.end(payload.slice(6_000));
  });

  expect(response.status).toBe(413);
});
