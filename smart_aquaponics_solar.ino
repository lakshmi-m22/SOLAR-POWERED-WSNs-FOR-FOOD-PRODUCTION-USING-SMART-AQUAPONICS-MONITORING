#include <WiFi.h>
#include <WebSocketsClient.h> // Ensure "WebSockets" by Markus Sattler is installed
#include <OneWire.h>
#include <DallasTemperature.h>
#include <DHT.h>
#include <ESP32Servo.h>

// WiFi Credentials - CHANGE THESE
const char* ssid = "lakshmi"; 
const char* password = "lakshmi22";
const char* server_ip = "http://10.197.160.63:3000/sensors"; 
const int server_port = 3000;

// Pins
#define ONE_WIRE_BUS 4
#define DHTPIN 15
#define DHTTYPE DHT11
#define TRIG 5
#define ECHO 18
#define PH_PIN 34
#define RELAY_PIN 19
#define SERVO_PIN 13

// Objects
OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature waterSensor(&oneWire);
DHT dht(DHTPIN, DHTTYPE);
Servo feederServo;
WebSocketsClient webSocket;

// This handles commands from your App
void webSocketEvent(WStype_t type, uint8_t * payload, size_t length) {
  if (type == WStype_TEXT) {
    String message = String((char*)(payload));
    if (message == "FEED") {
      Serial.println("Feeding Triggered from App!");
      feederServo.write(90);
      delay(1000);
      feederServo.write(0);
    }
  }
}

void setup() {
  Serial.begin(115200);
  
  // Start Sensors
  waterSensor.begin();
  dht.begin();
  feederServo.attach(SERVO_PIN);
  feederServo.write(0);
  
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);

  // Connect WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi Connected!");

  // Connect to Laptop Server
  webSocket.begin(server_ip, server_port, "/ws");
  webSocket.onEvent(webSocketEvent);
  webSocket.setReconnectInterval(5000);
}

void loop() {
  webSocket.loop(); // Important for the "Feed" button to work

  static unsigned long lastSend = 0;
  if (millis() - lastSend > 5000) { // Every 5 seconds
    waterSensor.requestTemperatures();
    float wTemp = waterSensor.getTempCByIndex(0);
    float hum = dht.readHumidity();
    float aTemp = dht.readTemperature();
    
    // Read Water Level
    digitalWrite(TRIG, LOW); delayMicroseconds(2);
    digitalWrite(TRIG, HIGH); delayMicroseconds(10);
    digitalWrite(TRIG, LOW);
    long duration = pulseIn(ECHO, HIGH);
    float distance = duration * 0.034 / 2;

    // Send data to your Node.js server
    String json = "{\"water_temp\":" + String(wTemp) + 
                  ",\"humidity\":" + String(hum) + 
                  ",\"distance\":" + String(distance) + "}";
    webSocket.sendTXT(json);
    
    lastSend = millis();
    Serial.println("Sent: " + json);
  }
}