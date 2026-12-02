import { test, expect } from "@playwright/test";
import { request as httpRequest } from "node:http";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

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
  await page.goto("/experience/quiet-garden");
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
  await page.goto("/experience/quiet-garden");
  await page.locator('.sm-experience .chapter-nav a[aria-label="Still water"]').click();
  await expect(page).toHaveURL(/#water$/);
  await expect(page.locator("#water")).toBeVisible();
});

test("the shared site navigation remains available and the final chapter returns to the store", async ({ page }, testInfo) => {
  await page.goto("/experience/quiet-garden");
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
  await page.goto("/experience/quiet-garden");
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
  await page.goto("/experience/quiet-garden");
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

test("the integrated WebGL scene advances through all five chapters", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "native-mobile",
    "Standalone KAGE QA covers the full six-size rendering matrix; this test verifies the Next.js integration."
  );
  test.setTimeout(90000);

  await page.goto("/experience/quiet-garden");
  const root = page.locator(".sm-experience");
  const canvas = page.locator("#scene canvas");
  await expect(canvas).toBeVisible({ timeout: 30000 });
  await expect(root).toHaveClass(/is-scene-active/);
  await expect.poll(() => root.getAttribute("data-webgl-context"), { timeout: 30000 }).toBe("ready");

  const chapterIds = ["arrival", "threshold", "water", "lantern", "return"];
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

    expect(await root.getAttribute("data-experience-draw-calls")).not.toBe("0");
    expect(await root.getAttribute("data-webgl-context")).toBe("ready");
  }
});

test("public storefront routes retain the Liquid Glass shell across responsive viewports", async ({ page }, testInfo) => {
  const routes = [
    { path: "/", name: "home", selector: ".hero" },
    { path: "/shop?collection=palestine-identity", name: "collection-palestine", selector: ".shop-toolbar" },
    { path: "/shop?collection=islamic-art", name: "collection-islamic", selector: ".shop-toolbar" },
    { path: "/shop?collection=arabic-calligraphy", name: "collection-calligraphy", selector: ".shop-toolbar" },
    { path: "/shop?collection=digital-artwork", name: "collection-digital", selector: ".shop-toolbar" },
    { path: "/shop?collection=posters-prints", name: "collection-prints", selector: ".shop-toolbar" },
    { path: "/shop?collection=apparel", name: "collection-apparel", selector: ".shop-toolbar" },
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
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(1, 1);

  const hero = page.locator(".hero");
  await expect(hero).toHaveAttribute("data-autoplay-paused", "false");

  await hero.hover();
  await expect(hero).toHaveAttribute("data-autoplay-paused", "true");

  // The sticky header can be transparent to pointer events outside its controls.
  // Move to an actual interactive header control, not an arbitrary viewport pixel.
  await page.locator(".theme-toggle").hover();
  await expect.poll(() => hero.evaluate(el => el.matches(":hover"))).toBe(false);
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
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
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
  await expect(searchButton).toHaveAttribute("aria-expanded", "false");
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


test("canonical Kage renders live and advances through all five authored chapters", async ({ page }, testInfo) => {
  // Software WebGL at desktop resolution is slower than the mobile profiles.
  // Keep all nine camera assertions and capture all nine screenshots.
  test.setTimeout(360000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/experience");
  await expect(page.getByRole("heading", { name: "THE SM STUDIOS EXPERIENCE", exact: true })).toBeVisible();
  await expect(page.locator("header[data-public-header]")).toBeVisible();
  const frame = page.frameLocator(".sm-kage iframe");
  await expect(frame.locator("#pre")).toHaveClass(/done/, { timeout: 90000 });
  const canvas = frame.locator("#gl");
  await expect(canvas).toBeVisible();
  await expect(frame.locator("section[data-cam]")).toHaveCount(5);
  // Bring the outer frame into view once. Page screenshots avoid the element
  // stability/auto-scroll action that timed out in the desktop CI capture.
  await page.locator(".sm-kage-stage").evaluate(el => {
    const top = window.scrollY + el.getBoundingClientRect().top - 100;
    window.scrollTo({ top, behavior: "instant" });
  });
  for (const [step, id] of ["hero", "gate", "pathways", "lessons", "eternity", "lessons", "pathways", "gate", "hero"].entries()) {
    const section = frame.locator("#" + id);
    const index = Number(await section.getAttribute("data-cam"));
    await canvas.evaluate((el, target) => window.scrollTo({ top: window.__kage.anchors()[target], behavior: "instant" }), index);
    await expect.poll(() => canvas.evaluate((el, target) => {
      const k = window.__kage;
      return !!k && !k.fallback && !k.renderer.getContext().isContextLost() &&
        Math.abs(k.RIG.prog - target) < .12 &&
        Math.abs(k.RIG.smooth - target) < .15 && k.renderer.info.render.calls > 0;
    }, index), { timeout: 30000 }).toBe(true);
    const bounds = await canvas.boundingBox();
    expect(bounds, "Kage canvas must have visible bounds").not.toBeNull();
    const viewport = page.viewportSize();
    const x = Math.max(0, Math.ceil(bounds.x));
    const y = Math.max(0, Math.ceil(bounds.y));
    const width = Math.floor(Math.min(viewport.width, bounds.x + bounds.width)) - x;
    const height = Math.floor(Math.min(viewport.height, bounds.y + bounds.height)) - y;
    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
    await testInfo.attach(`kage-${step}-${id}`, {
      body: await page.screenshot({ clip: { x, y, width, height }, timeout: 60000 }),
      contentType: "image/png",
    });
  }
  const originalTheme = await page.locator("html").getAttribute("data-theme");
  await page.locator(".theme-toggle").click();
  await expect.poll(() => page.locator("html").getAttribute("data-theme")).not.toBe(originalTheme);
  await expect(canvas).toBeVisible();
  expect(errors).toEqual([]);
});

test("Kage canonical runtime and original assets retain their registered SHA-256", async () => {
  const manifest = [
  ["public/landing-pages/kage.html", "c8e06b90397ac246baf0ab6f32f5f6b570acc6fe03c7009f711b579fb72d9f49"],
  ["public/landing-pages/secret-pathways-assets/fonts.css", "985f85a904a4096f92c06552b06f42a45973ac004af4780d68f18af65ddcc1b0"],
  ["public/landing-pages/secret-pathways-assets/three.min.js", "8a5f7249903b54d30f79f708699d2fed2d6a1d0741a4cd41377d1f01bb5a2271"],
  ["public/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp", "23937f8c8350c55730c3bd17066a250548b2d29aad0e6ffb96218c1354b6db43"],
  ["public/landing-pages/secret-pathways-assets/generated/kage-approach.webp", "39ff338936097e1bde0c4eadcf09805b9890862703186e67314942de7e0bc36c"],
  ["public/landing-pages/secret-pathways-assets/generated/kage-lantern-court.webp", "c0a6ff7da1cd6909d66e2f3f690b0d524a693e01d2222ab846d0074a90f47471"],
  ["public/landing-pages/secret-pathways-assets/generated/kage-moonwater.webp", "b8c8060c51c87a103bae619b3a4cc8b8b80632649d83f1f2c2299051e7f9b400"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/temple-wall.webp", "41c00f017e4ecf2147ee468d74da955bb4e2dad773f75a575022842eaf7609ce"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/pine-tree.webp", "79b233716d067bbc64c1507f79e4a30ba5f445995158c78562cc5b81f607ede7"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/tall-grass.webp", "8db0b5fbd160a7225391a6283a99681e346e205f24191031657285ef85ef12d2"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/sakura-branch.webp", "48564194d40496090dbf3bba2a68785cf91fafb655dc8d43ac16f6678aff196d"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/maple-leaves.webp", "35a90fec62c1a6bbfbbe73cd5d7b1acb889e80546d404182ef9a45fe417b531f"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/stone-lantern.webp", "d5f3c881bc9d92b72eaaff2b709614d66e21a19e14025d2b9b16a15ab52df3bc"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/garden-bush.webp", "707e2516ebc0108041fe0ddc26d8bff0a69dc9700641f837765018b64e9ff15e"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/basalt-stones.webp", "150f1c87e181d651c318168c271bb65c9c8abac6dea6f2421fdd081c5b740471"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/hill.webp", "ffba816244bcba98e4e33c6ee56165edfe4048db4af122ef3f5822180a85edbc"],
  ["public/landing-pages/secret-pathways-assets/foreground/png/shrine-ruins.webp", "77006e58f2066e6fa9bfc504df396db49b1c7977858fa52d34dd2dad5feced77"],
  ["src/components/experience/threeui/LandingPageFrame.tsx", "61de2cc50888aac4ac5557420b07fa47ed3543bb57c1e0055fafdefa53dbaa78"],
  ["src/components/experience/threeui/pageTypography.ts", "809cc65797d531cd3b3ca5a56815d55d24b3ee8d293e4e4bad6fdfe6c83244cc"],
  ];
  for (const [path, expected] of manifest) {
    const file = await readFile(new URL("../../../" + path, import.meta.url));
    expect(createHash("sha256").update(file).digest("hex"), path).toBe(expected);
  }
});

test("private account pages expose noindex and public pages have distinct canonical URLs", async ({ page, request }) => {
  for (const route of ["/admin/login", "/admin/register", "/cart", "/wishlist"]) {
    await page.goto(route);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
  for (const route of ["/", "/shop", "/contact", "/about", "/experience", "/experience/quiet-garden"]) {
    // Read server-rendered metadata without initializing two expensive WebGL routes just to inspect <head>.
    const response = await request.get(route);
    expect(response.ok(), route).toBe(true);
    const html = await response.text();
    const tag = html.match(/<link\b[^>]*\brel="canonical"[^>]*>/i)?.[0];
    const href = tag?.match(/\bhref="([^"]+)"/i)?.[1];
    expect(href, `Canonical missing for ${route}`).toBeTruthy();
    expect(new URL(href).href, route).toBe(new URL(route, "https://smstudios.khansproduction.pk").href);
  }
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain("Sitemap: https://smstudios.khansproduction.pk/sitemap.xml");
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const xml = await sitemap.text();
  expect(xml).toContain("<loc>https://smstudios.khansproduction.pk/experience</loc>");
  expect(xml).not.toContain("/admin");
  expect(xml).not.toContain("/cart");
  const raw = await request.get("/landing-pages/kage.html");
  expect(raw.headers()["x-robots-tag"]).toContain("noindex");
});

test("admin access controls use native buttons and clear password visibility when switching forms", async ({ page }) => {
  await page.goto("/admin/login");
  const access = page.getByRole("group", { name: "Account access" });
  await expect(access.getByRole("button", { name: "Sign In", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("PASSWORD", { exact: true }).fill("temporary-test-value");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("#auth-password")).toHaveAttribute("type", "text");
  await access.getByRole("button", { name: "Request Access" }).click();
  await expect(page.locator("#auth-confirm")).toBeVisible();
  await expect(page.locator("#auth-password")).toHaveAttribute("type", "password");
  await expect(page.locator("#auth-password")).toHaveValue("");
  await expect(access.getByRole("button", { name: "Request Access" })).toHaveAttribute("aria-pressed", "true");
});

test("shop supports multiword searches regardless of word order and filters by type", async ({ page }) => {
  // Synthetic catalog for UI testing only: no production Etsy records are written.
  const fixture = [
    { id: "test-art-1", slug: "test-art-1", title: "Olive Branch Print", category: "Wall Art", collection: "posters-prints", type: "physical", price: 24, currency: "USD", description: "botanical artwork", available: true, tags: ["olive"], images: [] },
    { id: "test-art-2", slug: "test-art-2", title: "Olive Branch Digital", category: "Digital Prints", collection: "digital-artwork", type: "digital", price: 12, currency: "USD", description: "botanical artwork", available: true, tags: ["olive"], images: [] },
  ];
  await page.route("**/api/etsy/products", route => route.fulfill({ json: { products: fixture, configured: true } }));
  await page.goto("/shop");
  const search = page.getByRole("searchbox", { name: /Search products by name/ });
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await search.fill("print olive");
  await expect(page.locator(".results-count")).toContainText("2 of 2");
  const compactFilters = page.getByRole("button", { name: "Filters", exact: true });
  if (await compactFilters.isVisible()) {
    await compactFilters.click();
    const sheet = page.getByRole("dialog", { name: "Refine your gallery" });
    await sheet.getByRole("button", { name: "Physical", exact: true }).click();
    await sheet.getByRole("button", { name: "Show 1 piece", exact: true }).click();
  } else await page.getByRole("button", { name: "Physical", exact: true }).click();
  await expect(page.locator(".results-count")).toContainText("1 of 2");
  await expect(page.getByRole("heading", { name: "Olive Branch Print" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Olive Branch Digital" })).toHaveCount(0);
});


// These browser-only fixtures exercise the UI without writing any Etsy data.
function studioFixture(count = 3) {
  return Array.from({ length: count }, (_, index) => ({
    id: "gallery-test-" + index, slug: "gallery-test-" + index,
    listingId: 900000 + index, title: "Fixture artwork " + (index + 1),
    category: "Wall Art", collection: index % 2 === 0 ? "islamic-art" : "posters-prints",
    type: "physical", price: 20 + index, currency: "USD", description: "Synthetic browser test artwork",
    available: index !== 2, tags: ["fixture"], images: [], source: "etsy",
    url: "https://www.etsy.com/listing/" + (900000 + index),
    image: "/landing-pages/secret-pathways-assets/generated/" + ["kage-sanmon-preview.webp", "kage-lantern-court.webp", "kage-moonwater.webp"][index % 3],
  }));
}

test("Studio Gallery preserves navigation, filters, wishlist, bag, view and theme", async ({ page }, testInfo) => {
  await page.route("**/api/etsy/products", route => route.fulfill({ json: { products: studioFixture(), configured: true } }));
  await page.goto("/shop");
  const stage = page.getByRole("region", { name: "Product gallery" });
  const active = stage.locator(".artwork-stack-card.is-active");
  const gallery = page.getByRole("button", { name: "Gallery", exact: true });
  const grid = page.getByRole("button", { name: "Grid", exact: true });
  await expect(gallery).toHaveAttribute("aria-pressed", "true");
  await expect(active.getByRole("heading", { name: "Fixture artwork 1" })).toBeVisible();
  await expect(stage.locator(".artwork-stack-card")).toHaveCount(3);
  await expect(active.getByRole("link", { name: "VIEW ARTWORK" })).toHaveAttribute("href", "/shop/gallery-test-0");
  await active.getByRole("button", { name: /Add Fixture artwork 1 to wishlist/ }).click();
  await expect(active.getByRole("button", { name: /Remove Fixture artwork 1 from wishlist/ })).toHaveAttribute("aria-pressed", "true");
  await active.getByRole("button", { name: "ADD TO BAG" }).click();
  await expect(active.getByRole("button", { name: "IN YOUR BAG" })).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sm-cart") || "[]").filter(item => item.id === "gallery-test-0").length)).toBe(1);
  await active.getByRole("button", { name: "Enlarge artwork image" }).click();
  await expect(page.getByRole("dialog", { name: "Enlarged artwork" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Enlarged artwork" })).not.toBeVisible();
  await expect(active.getByRole("button", { name: "Enlarge artwork image" })).toBeFocused();
  await page.getByRole("button", { name: "Next artwork" }).click();
  await expect(active.getByRole("heading", { name: "Fixture artwork 2" })).toBeVisible();
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  await expect(active.getByRole("heading", { name: "Fixture artwork 3" })).toBeVisible();
  await expect(active.getByRole("button", { name: "ADD TO BAG" })).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(active.getByRole("heading", { name: "Fixture artwork 2" })).toBeVisible();
  await grid.click();
  await expect(page.locator(".product-grid .product-card")).toHaveCount(3);
  await page.reload();
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await gallery.click();
  await expect(active.getByRole("heading", { name: "Fixture artwork 2" })).toBeVisible();
  await page.getByRole("button", { name: "Islamic Art", exact: true }).click();
  await expect(page.locator(".results-count")).toContainText("2 of 3");
  await expect(stage.locator(".artwork-stack-card")).toHaveCount(2);
  await expect(active.getByRole("heading", { name: "Fixture artwork 1" })).toBeVisible();
  await page.goBack();
  await expect(page.locator(".results-count")).toContainText("3 of 3");
  await expect(active.getByRole("heading", { name: "Fixture artwork 2" })).toBeVisible();
  await page.goForward();
  await expect(page.locator(".results-count")).toContainText("2 of 3");
  const initial = await page.locator("html").getAttribute("data-theme");
  await testInfo.attach("studio-gallery-fixture-" + initial, { body: await page.screenshot({ animations: "disabled", fullPage: true }), contentType: "image/png" });
  await page.locator(".theme-toggle").click();
  await expect.poll(() => page.locator("html").getAttribute("data-theme")).not.toBe(initial);
  await expect(active.getByRole("heading", { name: "Fixture artwork 1" })).toBeVisible();
  await testInfo.attach("studio-gallery-fixture-" + await page.locator("html").getAttribute("data-theme"), { body: await page.screenshot({ animations: "disabled", fullPage: true }), contentType: "image/png" });
  await grid.click();
  await expect(page.locator(".product-grid .product-card")).toHaveCount(2);
  await testInfo.attach("studio-grid-fixture", { body: await page.screenshot({ animations: "disabled", fullPage: true }), contentType: "image/png" });
});

test("Studio Gallery redirects every legacy category and retains exact filters", async ({ page, request }) => {
  await page.route("**/api/etsy/products", route => route.fulfill({ json: { products: studioFixture(), configured: true } }));
  const redirects = [["/collections", "/shop"], ...["palestine-identity", "islamic-art", "arabic-calligraphy", "digital-artwork", "posters-prints", "apparel"].map(slug => ["/collections/" + slug, "/shop?collection=" + slug])];
  for (const [source, destination] of redirects) {
    const response = await request.get(source, { maxRedirects: 0 });
    expect(response.status(), source).toBe(308);
    const location = new URL(response.headers().location, "http://127.0.0.1:3000");
    expect(location.pathname + location.search).toBe(destination);
  }
  await page.goto("/collections/islamic-art");
  await expect(page.getByRole("button", { name: "Islamic Art", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".results-count")).toContainText("2 of 3");
  expect((await request.get("/collections/unknown-category")).status()).toBe(404);
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain("/collections");
  await expect(page.locator("header").getByRole("link", { name: "Collections", exact: true })).toHaveCount(0);
});

test("Studio Gallery remains usable with one, two and many products, drag and empty results", async ({ page }, testInfo) => {
  let count = 1;
  await page.route("**/api/etsy/products", route => route.fulfill({ json: { products: studioFixture(count), configured: true } }));
  await page.goto("/shop");
  const stage = page.getByRole("region", { name: "Product gallery" });
  await expect(stage.locator(".artwork-stack-card")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Next artwork" })).toBeDisabled();
  count = 2;
  await page.reload();
  await expect(stage.locator(".artwork-stack-card")).toHaveCount(2);
  await page.getByRole("button", { name: "Next artwork" }).click();
  await expect(stage.locator(".is-active h3")).toHaveText("Fixture artwork 2");
  count = 24;
  await page.goto("/shop?view=gallery");
  await expect(stage.locator(".artwork-stack-card")).toHaveCount(5);
  const image = stage.locator(".is-active .artwork-stack-image");
  await image.scrollIntoViewIfNeeded();
  const bounds = await image.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds.x + bounds.width * .75, bounds.y + bounds.height * .35);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .25, bounds.y + bounds.height * .35, { steps: 8 });
  await page.mouse.up();
  await expect(stage.locator(".is-active h3")).toHaveText("Fixture artwork 2");
  await expect(page).toHaveURL(/\/shop\?/);
  await page.getByRole("searchbox").fill("nonexistent-phrase");
  await expect(page.getByRole("heading", { name: /No pieces found this time/ })).toBeVisible();
  await page.getByRole("button", { name: "CLEAR SEARCH & FILTERS" }).click();
  await expect(stage.locator(".artwork-stack-card")).toHaveCount(5);
  const sizes = testInfo.project.name === "native-mobile" ? [[320,568],[360,640],[375,667],[390,844],[430,932],[844,390],[768,1024],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1080]] : [[page.viewportSize().width,page.viewportSize().height]];
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const card = await stage.locator(".is-active").boundingBox();
    expect(card.x).toBeGreaterThanOrEqual(-1);
    expect(card.x + card.width).toBeLessThanOrEqual(width+1);
    if ([320,768,1440].includes(width)) await testInfo.attach("studio-gallery-fixture-" + width + "x" + height, {body:await page.screenshot({animations:"disabled",fullPage:true}),contentType:"image/png"});
  }
  count = 0;
  await page.reload();
  await expect(page.getByRole("heading", { name: /The collection is being curated/ })).toBeVisible();
  await expect(stage).toHaveCount(0);
});


test("architectural homepage keeps artwork and theme controls accessible at every device width", async ({ page }, testInfo) => {
  test.setTimeout(180000);
  await page.goto("/");
  await expect(page.locator(".architectural-home .hero")).toBeVisible();
  await expect(page.getByRole("link", { name: "Enter the Experience", exact: true })).toHaveAttribute("href", "/experience");
  await expect(page.getByText("NEWSLETTER SIGN-UP IS NOT LIVE YET")).toHaveCount(0);
  const worlds = page.getByRole("region", { name: "Creative worlds" });
  await expect(worlds.locator(".worlds-card.is-active h3")).toHaveText("Palestine & Identity");
  await page.getByRole("button", { name: "Next creative world" }).click();
  await expect(worlds.locator(".worlds-card.is-active h3")).toHaveText("Islamic Art");
  await expect(page.getByRole("link", { name: "Explore Islamic Art" })).toHaveAttribute("href", "/shop?collection=islamic-art");
  await worlds.focus();
  await page.keyboard.press("ArrowRight");
  await expect(worlds.locator(".worlds-card.is-active h3")).toHaveText("Arabic Calligraphy");
  const sizes = testInfo.project.name === "native-mobile" ? [[320,568],[360,640],[375,667],[390,844],[393,852],[414,896],[430,932],[844,390],[768,1024],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1080],[2560,1440],[3440,1440]] : [[page.viewportSize().width,page.viewportSize().height]];
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const theme = page.locator("header[data-public-header] .theme-toggle");
    await expect(theme).toBeVisible();
    const metrics = await page.evaluate(() => {
      const header = document.querySelector("header[data-public-header]");
      const wordmark = header.querySelector(".glass-wordmark").getBoundingClientRect();
      const actions = header.querySelector(".header-actions").getBoundingClientRect();
      const art = document.querySelector(".hero-art").getBoundingClientRect();
      return { left:art.left,right:art.right,viewport:document.documentElement.clientWidth,wordmarkRight:wordmark.right,actionsLeft:actions.left };
    });
    expect(metrics.wordmarkRight, width+"px wordmark").toBeLessThanOrEqual(metrics.actionsLeft+1);
    expect(metrics.left, width+"px artwork left").toBeGreaterThanOrEqual(-1);
    expect(metrics.right, width+"px artwork right").toBeLessThanOrEqual(metrics.viewport+1);
    if ([320,390,768,1440].includes(width)) {
      for (const wanted of ["dark","light"]) {
        if (await page.locator("html").getAttribute("data-theme") !== wanted) await theme.click();
        await expect(page.locator("html")).toHaveAttribute("data-theme",wanted);
        await expect(worlds.locator(".worlds-card.is-active h3")).toHaveText("Arabic Calligraphy");
        await testInfo.attach("architectural-home-"+wanted+"-"+width,{body:await page.screenshot({animations:"disabled",fullPage:true}),contentType:"image/png"});
      }
    }
  }
  await page.getByRole("link", { name: "Explore Arabic Calligraphy" }).click();
  await expect(page).toHaveURL(/collection=arabic-calligraphy/);
  await expect(page.getByRole("button",{name:"Arabic Calligraphy",exact:true})).toHaveAttribute("aria-pressed","true");
});

test("mobile single-artwork exhibition and compact filter sheet",async({page},testInfo)=>{
  await page.setViewportSize({width:390,height:844});
  await page.route("**/api/etsy/products",route=>route.fulfill({json:{products:studioFixture(24),configured:true}}));
  await page.goto("/shop?view=gallery");
  const stage=page.getByRole("region",{name:"Product gallery"});
  const card=stage.locator(".is-active");
  await expect(card).toBeVisible();
  await expect(stage.locator(".artwork-stack-card:visible")).toHaveCount(1);
  const art=await card.locator(".artwork-stack-image").boundingBox();
  expect(art.width).toBeGreaterThanOrEqual(340);
  expect(art.y).toBeLessThan(500);
  const filter=page.getByRole("button",{name:"Filters",exact:true});
  await filter.click();
  const sheet=page.getByRole("dialog",{name:"Refine your gallery"});
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("Collection",{exact:true}).selectOption("islamic-art");
  await expect(sheet.getByRole("button",{name:"Show 12 pieces"})).toBeVisible();
  await testInfo.attach("mobile-filter-sheet-fixture",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  await page.keyboard.press("Escape");
  await expect(filter).toBeFocused();
  await expect(page.locator(".results-count")).toContainText("24 of 24");
  await filter.click();
  await sheet.getByLabel("Collection",{exact:true}).selectOption("islamic-art");
  await sheet.getByRole("button",{name:"Show 12 pieces"}).click();
  await expect(page.locator(".results-count")).toContainText("12 of 24");
  await expect(page).toHaveURL(/collection=islamic-art/);
  for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[393,852],[414,896],[430,932],[844,390],[768,1024],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440],[3440,1440]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await expect(card.getByRole("link",{name:"VIEW ARTWORK"})).toBeVisible();
    if(width<=700)await expect(stage.locator(".artwork-stack-card:visible")).toHaveCount(1);
    if([390,768,1440].includes(width)){
      for(const wanted of ["dark","light"]){
        if(await page.locator("html").getAttribute("data-theme")!==wanted)await page.locator(".theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme",wanted);
        await testInfo.attach("studio-gallery-fixture-"+wanted+"-"+width,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
      }
    }
  }
});
