import {test,expect} from "@playwright/test";
test("all twenty variants, measured progress, themes and reduced motion",async({page},info)=>{
 await page.goto("/internal/motion");
 await expect(page.locator(".sm-motion-preview-tile")).toHaveCount(20);
 await expect(page.getByRole("progressbar")).toHaveCount(3);
 await expect(page.getByRole("progressbar",{name:"percent-bar"})).toHaveAttribute("aria-valuenow","68");
 await page.getByRole("slider").fill("25");
 await expect(page.getByRole("progressbar",{name:"liquid-fill"})).toHaveAttribute("aria-valuenow","25");
 for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,900],[3440,1440]]){
  await page.setViewportSize({width,height});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  for(const theme of ["dark","light"]){
   if(await page.locator("html").getAttribute("data-theme")!==theme) await page.locator(".sm-motion-preview").getByRole("button",{name:"Switch to "+theme+" mode"}).click();
   await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
   await info.attach("motion-"+theme+"-"+width,{body:await page.screenshot({fullPage:true}),contentType:"image/png"});
  }
 }
 await page.emulateMedia({reducedMotion:"reduce"});
 await expect.poll(()=>page.locator("[data-sm-motion=spinner-arc] .sm-motion-art").evaluate(el=>getComputedStyle(el).animationName)).toBe("none");
 await page.goto("/shop");
 await expect(page.locator(".sm-motion-preview")).toHaveCount(0);
});
test("shop loader exists only during a pending request",async({page})=>{
 let release;const gate=new Promise(resolve=>{release=resolve});
 await page.route("**/api/etsy/products",async route=>{await gate;await route.fulfill({json:{products:[],configured:true}})});
 try{await page.goto("/shop");await expect(page.locator(".sm-shop-skeleton").first()).toBeVisible();release();await expect(page.locator(".sm-shop-skeleton")).toHaveCount(0);}finally{release();}
});
