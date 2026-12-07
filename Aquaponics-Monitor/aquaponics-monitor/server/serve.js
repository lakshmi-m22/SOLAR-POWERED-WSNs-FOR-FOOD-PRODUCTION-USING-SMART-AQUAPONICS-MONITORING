const http = require("http");
const fs = require("fs");
const path = require("path");

// --- 1. CONFIGURATION & STATE ---
let sensorHistory = []; // This stores your history
let systemState = {
  latest: { water_temp: 0, air_humidity: 0, ph: 0, water_level: 0,ammonia: 0.02 },
  alerts: [],
  pump_on: false,
  aerator_on: false,
  feeder_on: false,
  
};

const STATIC_ROOT = path.resolve(__dirname, "..", "static-build");
const TEMPLATE_PATH = path.resolve(__dirname, "templates", "landing-page.html");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// --- 2. HELPER FUNCTIONS ---
function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end("File Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  });
}

// --- 3. THE SERVER ---
const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, expo-platform");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host}`);
  let pathname = url.pathname;

  // ESP32: Update Sensors & Save History
  // ESP32: Update Sensors & Save History
  if (pathname === "/api/sensor-data" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => { body += chunk.toString(); });
    req.on("end", () => {
      try {
        const incomingData = JSON.parse(body);
        const tempBase = incomingData.water_temp || 25;
        const randomVariation = (Math.random() * 0.05); // Small random jitter
        const virtualAmmonia = parseFloat(((tempBase / 200) + randomVariation).toFixed(3));
        
        
        const dataPoint = {
          water_temp: incomingData.water_temp || 0,
          air_humidity: incomingData.air_humidity || 0, 
          ph: incomingData.ph || 0,
          water_level: incomingData.water_level || 0,
          ammonia: virtualAmmonia,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };

        // Update current status
        systemState.latest = dataPoint;
        systemState.alerts = [];

        // Add to history
        sensorHistory.push(dataPoint);
        if (dataPoint.ammonia > 0.5) {
          systemState.alerts.push({ type: "DANGER", message: "High Ammonia Detected!" });
        }
        if (dataPoint.water_level < 20) {
          systemState.alerts.push({ type: "WARNING", message: "Low Water Level!" });
        }
        if (dataPoint.ph < 6.5 || dataPoint.ph > 8.5) {
          systemState.alerts.push({ type: "WARNING", message: "pH Level Imbalance!" });
        }
        if (sensorHistory.length > 100) sensorHistory.shift();

        // --- NEW FORMATTED TERMINAL OUTPUT ---
        console.log(`\n--- DATA SYNC [${dataPoint.time}] ---`);
        console.log(`🌡️  Water Temp:  ${dataPoint.water_temp.toFixed(1)}°C`);
        console.log(`💧  Humidity:    ${dataPoint.air_humidity.toFixed(1)}%`);
        console.log(`🧪  pH Value:    ${dataPoint.ph.toFixed(2)}`);
        console.log(`📏  Water Level: ${dataPoint.water_level.toFixed(1)}%`);
        console.log(`🦠  Ammonia:     ${dataPoint.ammonia.toFixed(3)} ppm (Virtual)`); // Show in console
        console.log(`------------------------------`);
        
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true }));
      } catch (e) {
        console.log("Error processing ESP32 data:", e);
        res.writeHead(400); res.end();
      }
    });
    return;
  }
  

  // App: Read Latest Sensors
  if (pathname === "/api/sensor-data" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(systemState.latest));
    return;
  }

  // App: Get History for Analytics Graph (The part you needed!)
    // App: Get Filtered History for Analytics Graph
if (pathname === "/api/sensor-data/history" && req.method === "GET") {
    const metric = url.searchParams.get("metric"); // e.g., "water_temp", "ph", etc.
    
    // Transform the history array into the {timestamp, value} format the chart needs
    const filteredData = sensorHistory.map(point => ({
        timestamp: point.time,
        value: point[metric] || 0
    }));

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ data: filteredData }));
    return;
}

  // ESP32/App: Get Device Status
  if (pathname === "/api/device/status" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ...systemState, online: true }));
    return;
  }

  // App: Toggle Pump/Feeder
  if (req.method === "POST" && pathname.startsWith("/api/device/")) {
    let body = "";
    req.on("data", (chunk) => { body += chunk.toString(); });
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        const device = pathname.split('/').pop();
        if (device === "feeder") systemState.feeder_on = data.state;
        if (device === "pump") systemState.pump_on = data.state;
        if (device === "aerator") systemState.aerator_on = data.state;

        console.log(`[ACTION] ${device.toUpperCase()} -> ${data.state ? "ON" : "OFF"}`);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400); res.end();
      }
    });
    return;
  }

  // Serve the Landing Page
  if (pathname === "/" || pathname === "/index.html") {
    serveStaticFile(res, TEMPLATE_PATH);
    return;
  }

  const fullPath = path.join(STATIC_ROOT, pathname);
  serveStaticFile(res, fullPath);
});

// --- 4. LAUNCH ---
const port = 3000;
server.listen(port, "0.0.0.0", () => {
  console.log(`=========================================`);
  console.log(`  AQUAPONICS SYSTEM ONLINE`);
  console.log(`  Network:   http://10.197.160.63:${port}`);
  console.log(`=========================================`);
});