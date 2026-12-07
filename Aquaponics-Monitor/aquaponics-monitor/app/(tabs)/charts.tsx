import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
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

const C = Colors.light;
// Inside charts.tsx
// Replace the existing BASE_URL logic with your hardcoded IP for the local network:
const BASE_URL = "http://10.197.160.63:3000/api";
const SCREEN_W = Dimensions.get("window").width;
const CHART_W = SCREEN_W - 80;
const CHART_H = 140;
const BAR_COUNT = 30;

type Metric = "water_temp" | "air_humidity" | "water_level" | "ph";
type Range = "day" | "week" | "month" | "custom";

interface DataPoint { timestamp: string; value: number }

const METRICS: { key: Metric; label: string; unit: string; color: string; icon: string }[] = [
  { key: "water_temp", label: "Water Temp", unit: "°C", color: C.waterTemp, icon: "thermometer" },
  { key: "air_humidity", label: "Humidity", unit: "%", color: C.humidity, icon: "droplet" },
  { key: "water_level", label: "Water Level", unit: "%", color: C.waterLevel, icon: "bar-chart-2" },
  { key: "ph", label: "pH Value", unit: "pH", color: C.ph, icon: "activity" },
];

const RANGES: { key: Range; label: string }[] = [
  { key: "day", label: "24h" },
  { key: "week", label: "7d" },
  { key: "month", label: "30d" },
  { key: "custom", label: "Custom" },
];

function BarChart({ data, color }: { data: DataPoint[]; color: string }) {
  if (data.length === 0) {
    return (
      <View style={[styles.emptyChart, { height: CHART_H }]}>
        <Feather name="bar-chart-2" size={32} color={C.textMuted} />
        <Text style={[styles.emptyChartText, { color: C.textMuted }]}>No data yet</Text>
        <Text style={[styles.emptyChartSub, { color: C.textMuted }]}>Data will appear once ESP32 starts sending readings</Text>
      </View>
    );
  }

  const step = Math.max(1, Math.floor(data.length / BAR_COUNT));
  const sampled = data.filter((_, i) => i % step === 0).slice(-BAR_COUNT);
  const values = sampled.map((d) => d.value);
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const range = maxV - minV || 1;
  const barW = Math.max(4, (CHART_W - sampled.length * 2) / sampled.length);

  return (
    <View style={{ height: CHART_H + 24 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", height: CHART_H, gap: 2 }}>
        {sampled.map((d, i) => {
          const pct = (d.value - minV) / range;
          const barH = Math.max(4, pct * (CHART_H - 8));
          return (
            <View
              key={i}
              style={{
                width: barW,
                height: barH,
                backgroundColor: color,
                borderRadius: 3,
                opacity: 0.7 + pct * 0.3,
              }}
            />
          );
        })}
      </View>
      <View style={styles.chartAxisRow}>
        <Text style={[styles.axisLabel, { color: C.textMuted }]}>{minV.toFixed(1)}</Text>
        <Text style={[styles.axisLabel, { color: C.textMuted }]}>{((minV + maxV) / 2).toFixed(1)}</Text>
        <Text style={[styles.axisLabel, { color: C.textMuted }]}>{maxV.toFixed(1)}</Text>
      </View>
    </View>
  );
}

export default function ChartsScreen() {
  const insets = useSafeAreaInsets();
  const [selectedMetric, setSelectedMetric] = useState<Metric>("water_temp");
  const [selectedRange, setSelectedRange] = useState<Range>("day");
  const [data, setData] = useState<DataPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${BASE_URL}/sensor-data/history?metric=${selectedMetric}&range=${selectedRange}`;
      if (selectedRange === "custom" && customFrom && customTo) {
        url = `${BASE_URL}/sensor-data/history?metric=${selectedMetric}&from=${customFrom}&to=${customTo}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json() as { data: DataPoint[] };
        setData(json.data);
      }
    } catch {}
    setLoading(false);
  }, [selectedMetric, selectedRange, customFrom, customTo]);

  useEffect(() => {
    if (selectedRange !== "custom") fetchHistory();
  }, [selectedMetric, selectedRange]);

  const currentMetric = METRICS.find((m) => m.key === selectedMetric)!;
  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + 100 + (Platform.OS === "web" ? 34 : 0);

  const avg = data.length > 0 ? data.reduce((s, d) => s + d.value, 0) / data.length : null;
  const min = data.length > 0 ? Math.min(...data.map((d) => d.value)) : null;
  const max = data.length > 0 ? Math.max(...data.map((d) => d.value)) : null;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: bottomPad, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: C.text }]}>Analytics</Text>
        <Text style={[styles.subheading, { color: C.textMuted }]}>Historical sensor trends</Text>

        <Text style={[styles.sectionLabel, { color: C.textMuted }]}>METRIC</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.metricRow} contentContainerStyle={{ paddingBottom: 4 }}>
          {METRICS.map((m) => (
            <Pressable
              key={m.key}
              style={[
                styles.metricChip,
                {
                  backgroundColor: selectedMetric === m.key ? m.color : C.card,
                  borderColor: selectedMetric === m.key ? m.color : C.cardBorder,
                },
              ]}
              onPress={() => setSelectedMetric(m.key)}
            >
              <Feather
                name={m.icon as keyof typeof Feather.glyphMap}
                size={14}
                color={selectedMetric === m.key ? "#fff" : C.textSecondary}
              />
              <Text
                style={[
                  styles.metricChipText,
                  { color: selectedMetric === m.key ? "#fff" : C.textSecondary },
                ]}
              >
                {m.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={[styles.sectionLabel, { color: C.textMuted }]}>TIME RANGE</Text>
        <View style={styles.rangeRow}>
          {RANGES.map((r) => (
            <Pressable
              key={r.key}
              style={[
                styles.rangeChip,
                {
                  backgroundColor: selectedRange === r.key ? C.tint : C.card,
                  borderColor: selectedRange === r.key ? C.tint : C.cardBorder,
                  flex: 1,
                },
              ]}
              onPress={() => setSelectedRange(r.key)}
            >
              <Text
                style={[
                  styles.rangeChipText,
                  { color: selectedRange === r.key ? "#fff" : C.textSecondary },
                ]}
              >
                {r.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {selectedRange === "custom" && (
          <View style={[styles.customRow, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
            <View style={styles.customField}>
              <Text style={[styles.customLabel, { color: C.textMuted }]}>From (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.customInput, { color: C.text, borderColor: C.cardBorder }]}
                placeholder="2024-01-01"
                placeholderTextColor={C.textMuted}
                value={customFrom}
                onChangeText={setCustomFrom}
              />
            </View>
            <View style={styles.customField}>
              <Text style={[styles.customLabel, { color: C.textMuted }]}>To (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.customInput, { color: C.text, borderColor: C.cardBorder }]}
                placeholder="2024-01-31"
                placeholderTextColor={C.textMuted}
                value={customTo}
                onChangeText={setCustomTo}
              />
            </View>
            <Pressable
              style={[styles.fetchBtn, { backgroundColor: C.tint }]}
              onPress={fetchHistory}
            >
              <Feather name="search" size={16} color="#fff" />
            </Pressable>
          </View>
        )}

        <View style={[styles.chartCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
          <View style={styles.chartHeader}>
            <View style={[styles.metricIconBg, { backgroundColor: currentMetric.color + "20" }]}>
              <Feather name={currentMetric.icon as keyof typeof Feather.glyphMap} size={16} color={currentMetric.color} />
            </View>
            <View>
              <Text style={[styles.chartTitle, { color: C.text }]}>{currentMetric.label}</Text>
              <Text style={[styles.chartPoints, { color: C.textMuted }]}>{data.length} data points</Text>
            </View>
          </View>

          {loading ? (
            <View style={[styles.emptyChart, { height: CHART_H }]}>
              <ActivityIndicator color={currentMetric.color} />
            </View>
          ) : (
            <BarChart data={data} color={currentMetric.color} />
          )}
        </View>

        {data.length > 0 && (
          <View style={styles.statsRow}>
            {[
              { label: "AVG", value: avg },
              { label: "MIN", value: min },
              { label: "MAX", value: max },
            ].map((s) => (
              <View key={s.label} style={[styles.statCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
                <Text style={[styles.statLabel, { color: C.textMuted }]}>{s.label}</Text>
                <Text style={[styles.statValue, { color: C.text }]}>
                  {s.value?.toFixed(1)}
                </Text>
                <Text style={[styles.statUnit, { color: C.textMuted }]}>{currentMetric.unit}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heading: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5, marginBottom: 4 },
  subheading: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 24 },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.2, marginBottom: 10 },
  metricRow: { marginBottom: 24 },
  metricChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  metricChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  rangeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  rangeChip: {
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  rangeChipText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  customRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-end",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  customField: { flex: 1, gap: 4, minWidth: 120 },
  customLabel: { fontSize: 10, fontFamily: "Inter_500Medium" },
  customInput: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  fetchBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  chartCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },
  chartHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  metricIconBg: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  chartTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  chartPoints: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  emptyChart: { alignItems: "center", justifyContent: "center", gap: 8 },
  emptyChartText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  emptyChartSub: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center" },
  chartAxisRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  axisLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  statLabel: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1, marginBottom: 4 },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statUnit: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
});
