import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useSensor } from "@/context/SensorContext";

const C = Colors.light;
const BASE_URL = process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api` : "/api";
const DEFAULT_DEVICE_ID = "esp32-default";

interface ControlButtonProps {
  label: string;
  icon: string;
  isOn: boolean;
  color: string;
  loading: boolean;
  onPress: () => void;
}

function ControlButton({ label, icon, isOn, color, loading, onPress }: ControlButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.controlBtn,
        {
          backgroundColor: isOn ? color : C.card,
          borderColor: isOn ? color : C.cardBorder,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color={isOn ? "#fff" : color} />
      ) : (
        <Feather name={icon as keyof typeof Feather.glyphMap} size={28} color={isOn ? "#fff" : color} />
      )}
      <Text style={[styles.controlBtnLabel, { color: isOn ? "#fff" : C.text }]}>{label}</Text>
      <View style={[styles.controlBtnState, { backgroundColor: isOn ? "rgba(255,255,255,0.25)" : C.background }]}>
        <Text style={[styles.controlBtnStateText, { color: isOn ? "#fff" : C.textMuted }]}>
          {isOn ? "ON" : "OFF"}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ControlScreen() {
  const { deviceStatus, refetch } = useSensor();
  const insets = useSafeAreaInsets();
  const [pumpLoading, setPumpLoading] = useState(false);
  const [aeratorLoading, setAeratorLoading] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [feederLoading, setFeederLoading] = useState(false);

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + 100 + (Platform.OS === "web" ? 34 : 0);

  const sendCommand = async (endpoint: string, body: object) => {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: DEFAULT_DEVICE_ID, ...body }),
    });
    return res.ok;
  };

  const togglePump = async () => {
    const newValue = !deviceStatus?.pump_on;
    setPumpLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const response = await fetch("http://10.197.160.63:3000/api/device/pump", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: newValue }), 
      });
      if (response.ok) await refetch();
    } catch (error) {
      console.error("Failed to toggle pump:", error);
    } finally {
      setPumpLoading(false);
    }
  };

  const toggleAerator = async () => {
    const newValue = !deviceStatus?.aerator_on;
    setAeratorLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const response = await fetch("http://10.197.160.63:3000/api/device/aerator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: newValue }), 
      });
      if (response.ok) await refetch();
    } catch (error) {
      console.error("Failed to toggle aerator:", error);
    } finally {
      setAeratorLoading(false);
    }
  };
  const toggleAutomation = async (val: boolean) => {
    setAutoLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await sendCommand("/device/automation", { enabled: val });
    await refetch();
    setAutoLoading(false);
  };
  const toggleFeeder = async () => {
    const newValue = !deviceStatus?.feeder_on;
    setFeederLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const response = await fetch("http://10.197.160.63:3000/api/device/feeder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: newValue }), 
      });
      if (response.ok) await refetch();
    } catch (error) {
      console.error("Failed to toggle feeder:", error);
    } finally {
      setFeederLoading(false);
    }
  };
  const isOnline = deviceStatus?.online ?? false;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: bottomPad, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: C.text }]}>Control</Text>
        <Text style={[styles.subheading, { color: C.textMuted }]}>Manage your aquaponics system</Text>

        <View style={[styles.statusBanner, { backgroundColor: isOnline ? C.tint + "15" : C.offline + "15", borderColor: isOnline ? C.tint + "40" : C.offline + "40" }]}>
          <View style={[styles.statusDot, { backgroundColor: isOnline ? C.online : C.offline }]} />
          <Text style={[styles.statusText, { color: isOnline ? C.tint : C.offline }]}>
            {isOnline ? "Device is online — commands will execute immediately" : "Device is offline — commands will queue for next connection"}
          </Text>
        </View>

        <Text style={[styles.sectionLabel, { color: C.textMuted }]}>ACTUATORS</Text>
        <View style={styles.buttonsRow}>
          <ControlButton
            label="Water Pump"
            icon="zap"
            isOn={!!deviceStatus?.pump_on}
            color={C.tint}
            loading={pumpLoading}
            onPress={togglePump}
          />
          <ControlButton
            label="Aerator"
            icon="wind"
            isOn={!!deviceStatus?.aerator_on}
            color={C.accent}
            loading={aeratorLoading}
            onPress={toggleAerator}
          />
          <ControlButton
            label="Smart Feeder"
            icon="box" // Using 'box' as a container for fish food
            isOn={!!deviceStatus?.feeder_on}
            color="#FF9F43" // Using orange to match the "Automation" theme
            loading={feederLoading}
            onPress={toggleFeeder}
          />
        </View>

        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 28 }]}>AUTOMATION</Text>
        <View style={[styles.automationCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
          <View style={styles.automationLeft}>
            <View style={[styles.autoIconBg, { backgroundColor: deviceStatus?.automation_mode ? "#A29BFE20" : C.background }]}>
              <Feather name="cpu" size={22} color={deviceStatus?.automation_mode ? "#A29BFE" : C.textMuted} />
            </View>
            <View>
              <Text style={[styles.automationTitle, { color: C.text }]}>Automation Mode</Text>
              <Text style={[styles.automationDesc, { color: C.textMuted }]}>
                {deviceStatus?.automation_mode ? "System is self-managing" : "Manual control active"}
              </Text>
            </View>
          </View>
          {autoLoading ? (
            <ActivityIndicator color="#A29BFE" />
          ) : (
            <Switch
              value={!!deviceStatus?.automation_mode}
              onValueChange={toggleAutomation}
              trackColor={{ false: C.cardBorder, true: "#A29BFE" }}
              thumbColor="#fff"
            />
          )}
        </View>

        {deviceStatus?.automation_mode && (
          <View style={[styles.autoInfoCard, { backgroundColor: "#A29BFE15", borderColor: "#A29BFE30" }]}>
            <Feather name="info" size={16} color="#A29BFE" />
            <Text style={[styles.autoInfoText, { color: "#7B6FD4" }]}>
              In automation mode, the ESP32 will manage pump and aerator based on configured thresholds automatically.
            </Text>
          </View>
        )}

        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 28 }]}>QUICK ACTIONS</Text>
        <View style={styles.quickRow}>
          <Pressable
            style={({ pressed }) => [styles.quickBtn, { backgroundColor: C.card, borderColor: C.cardBorder, opacity: pressed ? 0.8 : 1 }]}
            onPress={() => { togglePump(); toggleAerator(); }}
          >
            <Feather name="power" size={20} color={C.tint} />
            <Text style={[styles.quickBtnText, { color: C.text }]}>All ON</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.quickBtn, { backgroundColor: C.card, borderColor: C.cardBorder, opacity: pressed ? 0.8 : 1 }]}
            onPress={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              setPumpLoading(true);
              setAeratorLoading(true);
              await Promise.all([
                sendCommand("/device/pump", { state: false }),
                sendCommand("/device/aerator", { state: false }),
              ]);
              await refetch();
              setPumpLoading(false);
              setAeratorLoading(false);
            }}
          >
            <Feather name="power" size={20} color={C.danger} />
            <Text style={[styles.quickBtnText, { color: C.text }]}>All OFF</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heading: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5, marginBottom: 4 },
  subheading: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 20 },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 28,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  statusText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.2, marginBottom: 12 },
  buttonsRow: { flexDirection: "row", gap: 14 },
  controlBtn: {
    flex: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    minHeight: 150,
    justifyContent: "center",
  },
  controlBtnLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  controlBtnState: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  controlBtnStateText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  automationCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  automationLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  autoIconBg: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  automationTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  automationDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  autoInfoCard: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
  },
  autoInfoText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 20 },
  quickRow: { flexDirection: "row", gap: 12 },
  quickBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  quickBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
