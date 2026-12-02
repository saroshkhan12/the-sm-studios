import {test,expect} from "@playwright/test";
import {randomBytes} from "node:crypto";
const ownerName="studio-os-fixture-owner";
const password=process.env.STUDIO_OS_QA_PASSWORD;
const sizes=[[440,956],[320,568],[360,640],[375,667],[390,844],[393,852],[414,896],[430,932],[844,390],[768,1024],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1080],[2560,1440],[3440,1440]];
async function login(page,username,secret) {
  await page.goto("/admin/login");
  await page.getByLabel("USERNAME",{exact:true}).fill(username);
  await page.getByLabel("PASSWORD",{exact:true}).fill(secret);
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator(".studio-os")).toBeVisible();
}
async function bounds(page,selector) {
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  const rect=await page.locator(selector).boundingBox();
  expect(rect).not.toBeNull();
  expect(rect.x).toBeGreaterThanOrEqual(-1);
  expect(rect.x+rect.width).toBeLessThanOrEqual(page.viewportSize().width+1);
}
async function picture(page,testInfo,name) {
  await testInfo.attach(name,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
}
async function theme(page,wanted) {
  if(await page.locator("html").getAttribute("data-theme")!==wanted) await page.getByRole("button",{name:"Switch to "+wanted+" mode"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme",wanted);
}
test("Studio OS authentication is responsive, accessible and preserves validation",async({page},testInfo)=>{
  await page.goto("/admin/login");
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("header[data-public-header]")).toHaveCount(0);
  for(const route of ["/admin/login","/admin/register"]){
    await page.goto(route);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await bounds(page,"#auth-username");
      await expect(page.locator("form button[type=submit]")).toBeVisible();
      if([320,390,768,1440].includes(width))for(const wanted of ["dark","light"]){await theme(page,wanted);await picture(page,testInfo,route.split("/").at(-1)+"-"+wanted+"-"+width);}
    }
  }
  await page.goto("/admin/login");
  await page.locator("#auth-password").fill("temporary-fixture");
  await page.getByRole("button",{name:"Show password"}).click();
  await expect(page.locator("#auth-password")).toHaveAttribute("type","text");
  await page.getByRole("group",{name:"Account access"}).getByRole("button",{name:"Request Access"}).click();
  await expect(page.locator("#auth-password")).toHaveValue("");
  await expect(page.locator("#auth-password")).toHaveAttribute("type","password");
  await expect(page.locator("#auth-confirm")).toBeVisible();
});
test("isolated Owner and Administrator approval, session and catalog workflows",async({page,browser},testInfo)=>{
  const administrator=await browser.newContext({baseURL:"http://127.0.0.1:3107",reducedMotion:"reduce"});
  const name="qa-"+randomBytes(5).toString("hex");
  const secret=randomBytes(24).toString("hex");
  try{
    expect((await administrator.request.get("/api/admin/accounts")).status()).toBe(401);
    const registration=await administrator.request.post("/api/admin/auth/register",{data:{username:name,fullName:"QA Administrator",email:name+"@example.invalid",password:secret}});
    expect(registration.status()).toBe(201);
    expect((await administrator.request.post("/api/admin/auth/login",{data:{username:name,password:secret}})).status()).toBe(401);
    // Synthetic catalog is intercepted in this browser only; never written to Etsy.
    await page.route("**/api/etsy/products",route=>route.fulfill({json:{configured:true,products:[{id:"qa-art",listingId:900001,slug:"qa-art",title:"Fixture Artwork",category:"Wall Art",collection:"islamic-art",type:"physical",price:25,currency:"USD",available:true,image:"/landing-pages/secret-pathways-assets/generated/kage-sanmon-preview.webp",images:[],tags:[],source:"etsy"}],status:null}}));
    await login(page,ownerName,password);
    const accounts=await page.request.get("/api/admin/accounts");
    expect(accounts.status()).toBe(200);
    expect((await accounts.json()).accounts.find(a=>a.username===name).status).toBe("Pending");
    expect((await page.request.delete("/api/admin/accounts",{data:{username:ownerName}})).status()).toBe(400);
    const approval=await page.request.patch("/api/admin/accounts",{data:{username:name,decision:"approve"}});
    expect(approval.status()).toBe(200);
    const member=await administrator.newPage();
    await login(member,name,secret);
    expect((await member.request.get("/api/admin/accounts")).status()).toBe(403);
    expect((await member.request.patch("/api/admin/accounts",{data:{username:name,decision:"approve"}})).status()).toBe(403);
    await expect(member.getByRole("navigation",{name:"Admin sections"}).getByRole("button",{name:"Admin accounts"})).toHaveCount(0);
    await expect(page.getByRole("heading",{name:"Studio Owner."})).toBeVisible();
    await expect(page.locator(".os-recent").getByText("Fixture Artwork")).toBeVisible();
    await expect(page.getByRole("article",{name:"Artwork: 1",exact:true})).toBeVisible();
    await expect(page.getByRole("img",{name:/recorded events.*recorded events/})).toBeVisible();
    await page.getByRole("searchbox",{name:"Search studio catalog"}).fill("Fixture");
    await page.getByRole("button",{name:"Search catalog",exact:true}).click();
    await expect(page.getByRole("searchbox",{name:"Search artwork"})).toHaveValue("Fixture");
    await page.getByRole("navigation",{name:"Admin sections"}).getByRole("button",{name:"Overview",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Studio Owner."})).toBeVisible();
    // Capture desktop and representative mobile evidence independently of the strict width sweep.
    for(const [width,height] of [[1440,900],[390,844],[768,1024],[320,568]]){
      await page.setViewportSize({width,height});
      for(const wanted of ["dark","light"]){await theme(page,wanted);await picture(page,testInfo,"owner-overview-fixture-"+wanted+"-"+width);}
    }
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      try {
        await bounds(page,".admin-main");
        for(const selector of [".os-actions",".os-activity",".os-action-grid",".os-activity-chart"]) await bounds(page,selector);
        await expect.poll(()=>page.evaluate(()=>{
          const panels=[...document.querySelectorAll(".os-overview-panel")];
          return panels.every(panel=>{
            const box=panel.getBoundingClientRect();
            return [...panel.querySelectorAll(".os-action-grid > *, .os-activity-chart, .os-latest-event, .os-panel-title")].every(child=>{
              const r=child.getBoundingClientRect();
              return r.left>=box.left-1 && r.right<=box.right+1 && r.top>=box.top-1 && r.bottom<=box.bottom+1;
            });
          });
        })).toBe(true);
      }
      catch(error) {
        const overflow = await page.evaluate(()=>Array.from(document.querySelectorAll("main *")).map(el=>({tag:el.tagName,className:typeof el.className==="string"?el.className:"",right:el.getBoundingClientRect().right,left:el.getBoundingClientRect().left,width:el.getBoundingClientRect().width})).filter(r=>r.right>document.documentElement.clientWidth+1||r.left< -1).slice(0,50));
        await testInfo.attach("overflow-"+width,{body:JSON.stringify(overflow,null,2),contentType:"application/json"});
        throw error;
      }
    }
    await page.setViewportSize({width:390,height:844});
    const beforeDrawer = await page.locator(".admin-main").boundingBox();
    await page.getByRole("button",{name:"Toggle workspace navigation"}).click();
    await expect(page.getByRole("dialog",{name:"Workspace navigation"})).toBeVisible();
    await expect(page.getByRole("button",{name:"Close workspace navigation"})).toBeFocused();
    await expect.poll(()=>page.evaluate(()=>document.querySelector("#admin-content").inert)).toBe(true);
    const afterDrawer = await page.locator(".admin-main").boundingBox();
    expect(Math.abs(afterDrawer.y-beforeDrawer.y)).toBeLessThanOrEqual(1);
    await bounds(page,"#os-sidebar");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button",{name:"Toggle workspace navigation"})).toBeFocused();
    await expect(page.getByRole("navigation",{name:"Admin sections"})).not.toBeVisible();
    await page.getByRole("button",{name:"Toggle workspace navigation"}).click();
    await expect(page.getByRole("navigation",{name:"Admin sections"})).toBeVisible();
    await picture(page,testInfo,"owner-mobile-navigation");
    await page.getByRole("navigation",{name:"Admin sections"}).getByRole("button",{name:"Artwork & listings"}).click();
    await expect(page.getByRole("heading",{name:"Artwork & listings."})).toBeVisible();
    await expect(page.getByRole("navigation",{name:"Admin sections"})).not.toBeVisible();
    await page.getByRole("searchbox",{name:"Search artwork"}).fill("no-match");
    await expect(page.getByText("No matching artwork.")).toBeVisible();
    await page.getByRole("searchbox",{name:"Search artwork"}).fill("Fixture");
    await expect(page.getByRole("heading",{name:"Fixture Artwork"})).toBeVisible();
    await picture(page,testInfo,"owner-catalog-fixture-mobile");
    await page.setViewportSize({width:1440,height:900});
    for(const section of ["Etsy integration","Profile","Security","Settings","Activity","Admin accounts"]){
      await page.getByRole("navigation",{name:"Admin sections"}).getByRole("button",{name:section,exact:true}).click();
      await expect(page.locator(".admin-current-section")).toHaveText(section);
      await expect(page.locator(".admin-section-content h1")).toBeVisible();
      await picture(page,testInfo,"owner-"+section.toLowerCase().replaceAll(" ","-"));
    }
    expect((await page.request.delete("/api/admin/accounts",{data:{username:name}})).status()).toBe(200);
    expect((await member.request.get("/api/admin/profile")).status()).toBe(401);
    await page.getByRole("button",{name:"SIGN OUT",exact:true}).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    expect((await page.request.get("/api/admin/profile")).status()).toBe(401);
  }finally{await administrator.close();}
});
test("normalized usernames share a bounded login attempt bucket",async({request})=>{
  const name="rate-test-"+randomBytes(5).toString("hex");
  for(let i=0;i<8;i++)expect((await request.post("/api/admin/auth/login",{data:{username:i%2?name.toUpperCase():name,password:"not-the-password"}})).status()).toBe(401);
  expect((await request.post("/api/admin/auth/login",{data:{username:" "+name+" ",password:"not-the-password"}})).status()).toBe(429);
});
