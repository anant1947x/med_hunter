// End-to-end test: step 1 + step 2 with a real image upload to Cloudinary
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function jsonPost(urlPath, body, token) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const headers = { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const req = http.request({ hostname: "localhost", port: 8080, path: urlPath, method: "POST", headers }, (res) => {
      let buf = ""; res.on("data", (d) => (buf += d)); res.on("end", () => { try { resolve(JSON.parse(buf)); } catch { resolve(buf); } });
    });
    req.on("error", reject); req.write(data); req.end();
  });
}

function multipartPost(urlPath, fields, files, token) {
  return new Promise((resolve, reject) => {
    const boundary = "----boundary" + crypto.randomBytes(8).toString("hex");
    let body = "";
    for (const [k, v] of Object.entries(fields)) {
      body += `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`;
    }
    const buffers = [Buffer.from(body)];
    for (const [fieldName, filePath] of Object.entries(files)) {
      const fileData = fs.readFileSync(filePath);
      const header = `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${path.basename(filePath)}"\r\nContent-Type: image/png\r\n\r\n`;
      buffers.push(Buffer.from(header), fileData, Buffer.from("\r\n"));
    }
    buffers.push(Buffer.from(`--${boundary}--\r\n`));
    const payload = Buffer.concat(buffers);

    const headers = { "Content-Type": `multipart/form-data; boundary=${boundary}`, "Content-Length": payload.length };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const req = http.request({ hostname: "localhost", port: 8080, path: urlPath, method: "POST", headers }, (res) => {
      let buf = ""; res.on("data", (d) => (buf += d)); res.on("end", () => { try { resolve(JSON.parse(buf)); } catch { resolve(buf); } });
    });
    req.on("error", reject); req.write(payload); req.end();
  });
}

(async () => {
  // Create a tiny valid PNG (1x1 pixel red)
  const pngHeader = Buffer.from([
    0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00,0x00,0x00,0x0d,0x49,0x48,0x44,0x52,
    0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x01,0x08,0x02,0x00,0x00,0x00,0x90,0x77,0x53,
    0xde,0x00,0x00,0x00,0x0c,0x49,0x44,0x41,0x54,0x08,0xd7,0x63,0xf8,0xcf,0xc0,0x00,
    0x00,0x00,0x02,0x00,0x01,0xe2,0x21,0xbc,0x33,0x00,0x00,0x00,0x00,0x49,0x45,0x4e,
    0x44,0xae,0x42,0x60,0x82
  ]);
  const tmpLicense = "/tmp/test_license.png";
  const tmpPhoto = "/tmp/test_photo.png";
  fs.writeFileSync(tmpLicense, pngHeader);
  fs.writeFileSync(tmpPhoto, pngHeader);

  console.log("=== STEP 1: Create Shop Account ===");
  const uid = Date.now();
  const s1 = await jsonPost("/api/auth/shop/signup", { name: "E2E Test", email: `e2e${uid}@test.com`, password: "test123" });
  console.log("Result:", s1.message || JSON.stringify(s1));
  if (!s1.token) { console.log("❌ Step 1 FAILED"); process.exit(1); }
  console.log("✅ Step 1 OK — token received\n");

  console.log("=== STEP 2: Register Shop (upload to Cloudinary) ===");
  const s2 = await multipartPost("/api/auth/shop/register",
    { shopName: "E2E Pharmacy", gstNumber: `${22 + (uid % 10)}ABCDE${String(uid).slice(-4)}A1Z${uid % 10}`, pharmacyLicenseNumber: "DL-E2E-" + uid, longitude: "77.5946", latitude: "12.9716" },
    { pharmacyLicenseDocument: tmpLicense, shopPhoto: tmpPhoto },
    s1.token
  );
  console.log("Result:", s2.message || JSON.stringify(s2));
  if (s2.shop) {
    console.log("✅ Step 2 OK — shop created! Status:", s2.shop.status);
    console.log("   License URL:", s2.shop.pharmacyLicenseDocument?.substring(0, 60) + "...");
    console.log("   Shop Photo:", s2.shop.shopPhoto?.substring(0, 60) + "...");
  } else {
    console.log("❌ Step 2 FAILED:", s2.error || s2.message);
  }
})();
