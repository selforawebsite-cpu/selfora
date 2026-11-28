import { expect,test } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";

const email = "customer-" + randomUUID() + "@example.com";
const password = "storefront-test-2346";
const product = "Radiant Glow Face Wash";

test("captures the homepage at desktop, tablet and mobile sizes",async({page})=>{
  await mkdir("screenshots",{recursive:true});
  for (const [name,width,height] of [["desktop",1536,1024],["tablet",768,1024],["mobile",390,844],["",1920,1080],["",1440,900],["",1366,768],["",1024,768],["",360,800]] as const) {
    await page.setViewportSize({width,height});
    await page.goto("/");
    await expect(page.getByRole("heading",{name:"LAUNCH",exact:true})).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    if (name) await page.screenshot({path:"screenshots/"+name+".png",fullPage:false,animations:"disabled"});
  }
});

test("search, wishlist, cart, guest checkout and tracking",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Search",exact:true}).click();
  await page.getByRole("textbox",{name:"Search products"}).fill("face wash");
  await page.getByRole("link",{name:product,exact:true}).first().click();
  await expect(page.getByRole("heading",{name:product})).toBeVisible();
  await page.getByRole("button",{name:"Save to wishlist"}).click();
  await page.getByRole("link",{name:"Wishlist, 1 items"}).click();
  await expect(page.getByRole("link",{name:product,exact:true}).first()).toBeVisible();
  await page.getByRole("button",{name:"Add to Cart",exact:true}).click();
  await page.getByRole("button",{name:"Cart, 1 items"}).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("link",{name:"View cart"}).click();
  await page.getByRole("link",{name:"Proceed to checkout"}).click();
  for (const [label,value] of [
    ["Email address",email],["Full name","Demo Customer"],["Mobile number","9876543210"],["Street address","123 Demo Shopping Street"],["City","Bengaluru"],["PIN code","560001"],["Coupon code","RADIANCE10"],
  ]) await page.getByRole("main").getByLabel(label,{exact:label!=="Coupon code"}).fill(value);
  await page.getByRole("button",{name:"Calculate total"}).click();
  await expect(page.getByText("Total ₹439")).toBeVisible();
  await page.getByRole("button",{name:"Place order"}).click();
  await expect(page.getByRole("heading",{name:"Order Confirmed"})).toBeVisible();
  await page.getByRole("link",{name:"Track Order",exact:true}).first().click();
  await page.getByLabel("Order email address").fill(email);
  await page.getByRole("button",{name:"Track order"}).click();
  await expect(page.getByText("Order status: Placed")).toBeVisible();
});

test("registration, customer admin denial, booking, duplicate protection and cancellation",async({page})=>{
  const customerEmail = "booking-" + randomUUID() + "@example.com";
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link",{name:"Create an account"}).click();
  await page.getByLabel("Full name").fill("Booking Customer");
  await page.getByRole("main").getByLabel("Email address",{exact:true}).fill(customerEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("main").getByLabel("Email address",{exact:true}).fill(customerEmail);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page.getByRole("heading",{name:"My Account"})).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading",{name:"Page not found"})).toBeVisible();
  const date = new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  await page.goto("/appointment?service=facial-treatments");
  await page.getByLabel("Date",{exact:true}).fill(date);
  await page.getByLabel("Time (IST)").selectOption("10:00");
  await page.getByLabel("Full name").fill("Booking Customer");
  await page.getByLabel("Mobile number").fill("9876543210");
  await page.getByRole("button",{name:"Confirm appointment"}).click();
  await expect(page.getByRole("heading",{name:"Appointment Confirmed"})).toBeVisible();
  await page.goto("/appointment?service=hair-treatments");
  await page.getByLabel("Date",{exact:true}).fill(date);
  await expect(page.getByRole("option",{name:"10:00",exact:true})).toHaveCount(0);
  await page.goto("/account/appointments");
  await page.getByRole("button",{name:"Cancel appointment"}).click();
  await expect(page.getByText("Cancelled",{exact:true})).toBeVisible();
});

test("administrator edits a product and storefront settings",async({page})=>{
  const adminEmail = "admin-" + randomUUID() + "@example.com";
  const adminPassword = randomUUID();
  await promisify(execFile)(process.execPath,["scripts/demo-admin.mjs"],{
    env:{...process.env,SELFORA_DATA_DIR:process.env.SELFORA_TEST_DATA_DIR,ADMIN_EMAIL:adminEmail,ADMIN_PASSWORD:adminPassword},
  });
  await page.goto("/login");
  const main=page.getByRole("main");
  await main.getByLabel("Email address").fill(adminEmail);
  await main.getByLabel("Password",{exact:true}).fill(adminPassword);
  await main.getByRole("button",{name:"Sign in"}).click();
  await main.getByRole("link",{name:"Administration"}).click();
  await expect(main.getByRole("heading",{name:"Administration"})).toBeVisible();
  await main.getByText(/^Radiant Glow Face Wash/).click();
  const editor=main.locator("details").filter({has:page.getByText(/^Radiant Glow Face Wash/)});
  await editor.getByLabel("Stock units").fill("13");
  await editor.getByRole("button",{name:"Save product"}).click();
  await expect(main.getByText(/^Radiant Glow Face Wash.*13 in stock$/)).toBeVisible();
  await main.getByText("Categories, services, locations, blog, coupons, banners, SEO and contact").click();
  const field=main.getByLabel("Storefront settings JSON");
  const values=JSON.parse(await field.inputValue());
  values.contactPhone="+919876543210";
  await field.fill(JSON.stringify(values,null,2));
  await main.getByRole("button",{name:"Save storefront settings"}).click();
  await expect(page.getByRole("link",{name:"+919876543210",exact:true}).first()).toBeVisible();
});

test("public navigation and SEO endpoints load",async({request})=>{
  for (const path of ["/","/shop","/skincare","/haircare","/bodycare","/wellness","/best-sellers","/new-arrivals","/beauty-services","/appointment","/contact","/about-us","/blog","/blog/simple-skincare-ritual","/search?q=serum","/wishlist","/cart","/order-tracking","/login","/register","/forgot-password","/reset-password","/privacy-policy","/terms-and-conditions","/shipping-policy","/return-and-refund-policy","/faq","/robots.txt","/sitemap.xml"]) {
    expect((await request.get(path)).status(),path).toBe(200);
  }
  expect((await request.get("/products/missing-product")).status()).toBe(404);
});
