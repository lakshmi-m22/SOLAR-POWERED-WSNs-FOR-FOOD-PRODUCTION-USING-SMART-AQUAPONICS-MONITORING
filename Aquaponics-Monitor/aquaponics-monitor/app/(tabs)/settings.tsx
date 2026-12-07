import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const C = Colors.light;
const BASE_URL = process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api` : "/api";

interface Thresholds {
  water_level_min: number;
  water_level_max: number;
  water_temp_min: number;
  water_temp_max: number;
  air_humidity_min: number;
  air_humidity_max: number;
  ph_min: number | null;
  ph_max: number | null;
}

interface ThresholdRowProps {
  label: string;
  icon: string;
  color: string;
  unit: string;
  minKey: keyof Thresholds;
  maxKey: keyof Thresholds;
  values: Thresholds;
  onChange: (key: keyof Thresholds, val: string) => void;
}

function ThresholdRow({ label, icon, color, unit, minKey, maxKey, values, onChange }: ThresholdRowProps) {
  return (
    <View style={[styles.threshRow, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
      <View style={styles.threshHeader}>
        <View style={[styles.threshIconBg, { backgroundColor: color + "20" }]}>
          <Feather name={icon as keyof typeof Feather.glyphMap} size={16} color={color} />
        </View>
        <Text style={[styles.threshLabel, { color: C.text }]}>{label}</Text>
        <Text style={[styles.threshUnit, { color: C.textMuted }]}>{unit}</Text>
      </View>
      <View style={styles.threshInputs}>
        <View style={styles.threshField}>
          <Text style={[styles.threshFieldLabel, { color: C.textMuted }]}>MIN</Text>
          <TextInput
            style={[styles.threshInput, { color: C.text, borderColor: C.cardBorder }]}
            value={values[minKey]?.toString() ?? ""}
            onChangeText={(v) => onChange(minKey, v)}
            keyboardType="decimal-pad"
            placeholder="—"
            placeholderTextColor={C.textMuted}
          />
        </View>
        <View style={[styles.threshDivider, { backgroundColor: color + "40" }]} />
        <View style={styles.threshField}>
          <Text style={[styles.threshFieldLabel, { color: C.textMuted }]}>MAX</Text>
          <TextInput
            style={[styles.threshInput, { color: C.text, borderColor: C.cardBorder }]}
            value={values[maxKey]?.toString() ?? ""}
            onChangeText={(v) => onChange(maxKey, v)}
            keyboardType="decimal-pad"
            placeholder="—"
            placeholderTextColor={C.textMuted}
          />
        </View>
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { logout } = useAuth();
  const [thresholds, setThresholds] = useState<Thresholds>({
    water_level_min: 20,
    water_level_max: 90,
    water_temp_min: 18,
    water_temp_max: 30,
    air_humidity_min: 40,
    air_humidity_max: 80,
    ph_min: 6.5,
    ph_max: 7.5,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`${BASE_URL}/settings/thresholds`)
      .then((r) => r.json())
      .then((d: Thresholds) => { setThresholds(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handleChange = (key: keyof Thresholds, val: string) => {
    const num = parseFloat(val);
    setThresholds((prev) => ({ ...prev, [key]: isNaN(num) ? null : num }));
  };

  const save = async () => {
    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await fetch(`${BASE_URL}/settings/thresholds`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(thresholds),
      });
      if (res.ok) {
        setSaved(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch {}
    setSaving(false);
  };

  const handleLogout = () => {
    if (Platform.OS === "web") {
      logout();
      return;
    }
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: logout },
    ]);
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + 100 + (Platform.OS === "web" ? 34 : 0);

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: bottomPad, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: C.text }]}>Settings</Text>
        <Text style={[styles.subheading, { color: C.textMuted }]}>Configure alert thresholds</Text>

        {loading ? (
          <ActivityIndicator color={C.tint} style={{ marginTop: 40 }} />
        ) : (
          <>
            <Text style={[styles.sectionLabel, { color: C.textMuted }]}>THRESHOLDS</Text>
            <View style={styles.threshList}>
              <ThresholdRow
                label="Water Temperature"
                icon="thermometer"
                color={C.waterTemp}
                unit="°C"
                minKey="water_temp_min"
                maxKey="water_temp_max"
                values={thresholds}
                onChange={handleChange}
              />
              <ThresholdRow
                label="Air Humidity"
                icon="droplet"
                color={C.humidity}
                unit="%"
                minKey="air_humidity_min"
                maxKey="air_humidity_max"
                values={thresholds}
                onChange={handleChange}
              />
              <ThresholdRow
                label="Water Level"
                icon="bar-chart-2"
                color={C.waterLevel}
                unit="%"
                minKey="water_level_min"
                maxKey="water_level_max"
                values={thresholds}
                onChange={handleChange}
              />
              <ThresholdRow
                label="pH Value"
                icon="activity"
                color={C.ph}
                unit="pH"
                minKey="ph_min"
                maxKey="ph_max"
                values={thresholds}
                onChange={handleChange}
              />
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.saveBtn,
                { backgroundColor: saved ? C.tint : C.tint, opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={save}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Feather name={saved ? "check" : "save"} size={18} color="#fff" />
                  <Text style={styles.saveBtnText}>{saved ? "Saved!" : "Save Thresholds"}</Text>
                </>
              )}
            </Pressable>
          </>
        )}

        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 32 }]}>ESP32 SETUP</Text>
        <View style={[styles.infoCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
          <View style={styles.infoRow}>
            <Feather name="upload-cloud" size={18} color={C.tint} />
            <Text style={[styles.infoTitle, { color: C.text }]}>Sensor Data Endpoint</Text>
          </View>
          <Text style={[styles.infoCode, { backgroundColor: C.background, color: C.textSecondary }]}>
            POST /api/sensor-data
          </Text>
          <Text style={[styles.infoDesc, { color: C.textMuted }]}>
            Send water_temp, air_humidity, water_level, device_id every 5 seconds
          </Text>
          <View style={[styles.infoDivider, { backgroundColor: C.cardBorder }]} />
          <View style={styles.infoRow}>
            <Feather name="download-cloud" size={18} color={C.accent} />
            <Text style={[styles.infoTitle, { color: C.text }]}>Command Polling</Text>
          </View>
          <Text style={[styles.infoCode, { backgroundColor: C.background, color: C.textSecondary }]}>
            GET /api/device/commands/pending
          </Text>
          <Text style={[styles.infoDesc, { color: C.textMuted }]}>
            Poll regularly to receive pump/aerator commands
          </Text>
        </View>

        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 32 }]}>ACCOUNT</Text>
        <Pressable
          style={({ pressed }) => [styles.logoutBtn, { borderColor: C.danger + "40", backgroundColor: C.danger + "10", opacity: pressed ? 0.8 : 1 }]}
          onPress={handleLogout}
        >
          <Feather name="log-out" size={18} color={C.danger} />
          <Text style={[styles.logoutText, { color: C.danger }]}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heading: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5, marginBottom: 4 },
  subheading: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 24 },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.2, marginBottom: 12 },
  threshList: { gap: 12 },
  threshRow: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  threshHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  threshIconBg: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  threshLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_600SemiBold" },
  threshUnit: { fontSize: 12, fontFamily: "Inter_400Regular" },
  threshInputs: { flexDirection: "row", alignItems: "center", gap: 12 },
  threshField: { flex: 1, gap: 4 },
  threshFieldLabel: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  threshInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  threshDivider: { width: 1, height: 40 },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 52,
    borderRadius: 14,
    marginTop: 20,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  infoCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  infoCode: { fontFamily: "Inter_400Regular", fontSize: 12, padding: 10, borderRadius: 8 },
  infoDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  infoDivider: { height: 1 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
  },
  logoutText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
