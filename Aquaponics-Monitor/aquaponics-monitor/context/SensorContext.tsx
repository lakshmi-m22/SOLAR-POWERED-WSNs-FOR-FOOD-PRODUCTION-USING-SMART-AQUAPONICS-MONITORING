import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { Platform } from "react-native";

const BASE_URL = "http://10.197.160.63:3000/api";
const WS_URL = "ws://10.197.160.63:3000/ws";
export interface SensorReading {
  id: number;
  device_id: string;
  water_temp: number;
  air_humidity: number;
  water_level: number;
  ammonia: number; // <--- Add this line
  time: string;
  ph: number | null;
  recorded_at: string; 
  feeder_on: boolean;
  // Keep these extra mappings to prevent dashboard errors
  temperature?: number;
  humidity?: number;
  distance?: number;
  
  
}

export interface DeviceStatus {
  device_id: string;
  online: boolean;
  last_seen: string | null;
  pump_on: boolean;
  aerator_on: boolean;
  automation_mode: boolean;
  feeder_on: boolean;
  alerts?: { type: string, message: string }[]; // <--- Add this
}

interface SensorContextType {
  latest: SensorReading | null;
  history: any[];// History is now included
  deviceStatus: DeviceStatus | null;
  isConnected: boolean;
  lastUpdate: Date | null;
  refetch: () => void;
}

const SensorContext = createContext<SensorContextType | null>(null);

export function SensorProvider({ children }: { children: React.ReactNode }) {
  const [latest, setLatest] = useState<SensorReading | null>(null);
  const [history, setHistory] = useState<any[]>([]); // Added history state
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

 const fetchData = useCallback(async () => {
    try {
      const [sensorRes, statusRes] = await Promise.all([
        fetch(`${BASE_URL}/sensor-data`),
        fetch(`${BASE_URL}/device/status`),
      ]);
      
      if (sensorRes.ok) {
  const data = await sensorRes.json();
  setLatest({
    ...data,
    temperature: data.water_temp, 
    humidity: data.air_humidity,  
    distance: data.water_level,
    ph: data.ph // Adding this ensures the UI finds the pH value
  });
  setLastUpdate(new Date());
}

      if (statusRes.ok) {
        const status = await statusRes.json() as DeviceStatus;
        setDeviceStatus(status);
      }
    } catch (err) {
      console.log("Connection lost, retrying...");
    }
  }, []); // This ends at roughly Line 64
  // NEW: Function to fetch history for analytics
  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_URL}/sensor-data/history?metric=ammonia`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data.data);
      }
    } catch (err) {
      console.log("History fetch failed");
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchHistory(); // Initial fetch for history

    if (Platform.OS !== "web") {
      const connectWS = () => {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;
        ws.onopen = () => setIsConnected(true);
        ws.onclose = () => {
          setIsConnected(false);
          setTimeout(connectWS, 3000);
        };
        ws.onerror = () => setIsConnected(false);
        ws.onmessage = (e) => {
          try {
            const msg = JSON.parse(e.data as string);
            if (msg.type === "sensor_data") {
              setLatest(msg.data);
              setLastUpdate(new Date());
            }
          } catch (err) {}
        };
      };
      connectWS();
    }

    // Refresh both real-time and history every 5 seconds
    intervalRef.current = setInterval(() => {
      fetchData();
      fetchHistory();
    }, 5000);

    return () => {
      wsRef.current?.close();
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchData, fetchHistory]);

  return (
    <SensorContext.Provider value={{ latest, history, deviceStatus, isConnected, lastUpdate, refetch: fetchData }}>
      {children}
    </SensorContext.Provider>
  );
}

export function useSensor() {
  const ctx = useContext(SensorContext);
  if (!ctx) throw new Error("useSensor must be used inside SensorProvider");
  return ctx;
}