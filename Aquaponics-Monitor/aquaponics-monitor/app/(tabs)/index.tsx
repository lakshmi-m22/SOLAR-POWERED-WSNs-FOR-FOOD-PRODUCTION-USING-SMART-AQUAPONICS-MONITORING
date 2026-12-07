import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useSensor } from "@/context/SensorContext";

const C = Colors.light;

function PulsingDot({ online }: { online: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!online) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.4, duration: 800, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [online, scale]);

  return (
    <View style={styles.dotContainer}>
      {online && (
        <Animated.View
          style={[
            styles.dotRing,
            { transform: [{ scale }], borderColor: C.online },
          ]}
        />
      )}
      <View style={[styles.dot, { backgroundColor: online ? C.online : C.offline }]} />
    </View>
  );
}

interface SensorCardProps {
  label: string;
  value: number | null;
  unit: string;
  icon: string;
  color: string;
  decimals?: number;
}

function SensorCard({ label, value, unit, icon, color, decimals = 1 }: SensorCardProps) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 80,
      friction: 8,
    }).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.sensorCard,
        {
          transform: [{ scale: anim }],
          opacity: anim,
          backgroundColor: C.card,
          borderColor: C.cardBorder,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.cardIconBg, { backgroundColor: color + "20" }]}>
          <Feather name={icon as keyof typeof Feather.glyphMap} size={22} color={color} />
        </View>
        <Text style={[styles.cardLabel, { color: C.textSecondary }]}>{label}</Text>
      </View>
      
      {value !== null ? (
        <View style={styles.cardValueRow}>
          <Text style={[styles.cardValue, { color: C.text }]}>
            {value.toFixed(decimals)}
          </Text>
          <Text style={[styles.cardUnit, { color: C.textMuted }]}>{unit}</Text>
        </View>
      ) : (
        <Text style={[styles.cardNA, { color: C.textMuted }]}>—</Text>
      )}
      <View style={[styles.cardAccent, { backgroundColor: color }]} />
    </Animated.View>
  );
}

function GaugeBar({ value, min, max, color }: { value: number; min: number; max: number; color: string }) {
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const animWidth = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(animWidth, { toValue: pct, duration: 900, useNativeDriver: false }).start();
  }, [pct]);
  return (
    <View style={[styles.gaugeTrack, { backgroundColor: color + "20" }]}>
      <Animated.View
        style={[
          styles.gaugeFill,
          {
            backgroundColor: color,
            width: animWidth.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          },
        ]}
      />
    </View>
  );
}

export default function DashboardScreen() {
  
  const { latest, deviceStatus, lastUpdate, refetch } = useSensor();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = React.useState(false);
  
  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };
  
  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + 100 + (Platform.OS === "web" ? 34 : 0);

  const timeStr = lastUpdate
    ? lastUpdate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "—";
  // Check for alerts (Ammonia > 0.5 is a common danger threshold)
  const hasAlert = latest?.ammonia && latest.ammonia > 0.5;
  return (
    
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: bottomPad, paddingHorizontal: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.tint} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greeting, { color: C.textMuted }]}>Welcome back</Text>
            <Text style={[styles.heading, { color: C.text }]}>AquaMonitor</Text>
          </View>
          <View style={[styles.deviceBadge, { backgroundColor: deviceStatus?.online ? C.online + "15" : C.offline + "15", borderColor: deviceStatus?.online ? C.online + "40" : C.offline + "40" }]}>
            <PulsingDot online={!!deviceStatus?.online} />
            <Text style={[styles.deviceText, { color: deviceStatus?.online ? C.online : C.offline }]}>
              {deviceStatus?.online ? "Online" : "Offline"}
              
            </Text>
          </View>
        </View>
        {/* --- 1. ALERT BANNER --- */}
        {hasAlert && (
          <View style={styles.alertBanner}>
            <Feather name="alert-triangle" size={20} color="white" />
            <Text style={styles.alertText}>CRITICAL: High Ammonia Levels detected!</Text>
  </View>
)}


        <Text style={[styles.sectionLabel, { color: C.textMuted }]}>LIVE READINGS · {timeStr}</Text>

        <View style={styles.cardsGrid}>
          <SensorCard
            label="Water Temp"
            value={latest?.water_temp ?? null}
            unit="°C"
            icon="thermometer"
            color={C.waterTemp}
          />
          <SensorCard
            label="Air Humidity"
            value={latest?.air_humidity ?? null}
            unit="%"
            icon="droplet"
            color={C.humidity}
          />
          <SensorCard
            label="Water Level"
            value={latest?.water_level ?? null}
            unit="%"
            icon="bar-chart-2"
            color={C.waterLevel}
          />
          <SensorCard
            label="pH Value"
            value={latest?.ph ?? null}
            unit="pH"
            icon="activity"
            color={C.ph}
            decimals={2}
          />
          <SensorCard
            label="Ammonia"
            value={latest?.ammonia ?? null}
            unit="ppm"
            icon="wind" // You can also use "filter" or "thermometer"
            color="#FF9F43" // A nice orange color for chemical levels
            decimals={3}
          />
        </View>
        {/* --- 2. AMMONIA HEALTH GAUGE --- */}
        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 24 }]}>AMMONIA HEALTH</Text>
        <View style={[styles.levelCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
          <View style={styles.levelRow}>
            <Feather name="shield" size={18} color="#FF9F43" />
            <Text style={[styles.levelPct, { color: C.text }]}>
              {latest?.ammonia?.toFixed(3) ?? "—"} ppm
            </Text>
            <Text style={[styles.healthStatus, { color: hasAlert ? C.offline : C.online }]}>
              {hasAlert ? "DANGEROUS" : "HEALTHY"}
            </Text>
          </View>
          <GaugeBar value={latest?.ammonia ?? 0} min={0} max={1} color="#FF9F43" />
          <View style={styles.levelLabels}>
            <Text style={[styles.levelLabel, { color: C.textMuted }]}>0.0 ppm</Text>
            <Text style={[styles.levelLabel, { color: C.textMuted }]}>1.0 ppm</Text>
          </View>
        </View>
        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 24 }]}>WATER LEVEL</Text>
        <View style={[styles.levelCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
          <View style={styles.levelRow}>
            <Feather name="bar-chart-2" size={18} color={C.waterLevel} />
            <Text style={[styles.levelPct, { color: C.text }]}>
              {latest?.water_level?.toFixed(1) ?? "—"}%
            </Text>
          </View>
          <GaugeBar value={latest?.water_level ?? 0} min={0} max={100} color={C.waterLevel} />
          <View style={styles.levelLabels}>
            <Text style={[styles.levelLabel, { color: C.textMuted }]}>0%</Text>
            <Text style={[styles.levelLabel, { color: C.textMuted }]}>100%</Text>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: C.textMuted, marginTop: 24 }]}>ACTUATORS</Text>
        <View style={[styles.actuatorCard, { backgroundColor: C.card, borderColor: C.cardBorder }]}>
          <View style={styles.actuatorRow}>
            <View style={styles.actuatorLeft}>
              <Feather name="zap" size={20} color={deviceStatus?.pump_on ? C.tint : C.textMuted} />
              <View>
                <Text style={[styles.actuatorName, { color: C.text }]}>Pump</Text>
                <Text style={[styles.actuatorState, { color: deviceStatus?.pump_on ? C.tint : C.textMuted }]}>
                  {deviceStatus?.pump_on ? "Running" : "Stopped"}
                </Text>
              </View>
            </View>
            <View style={[styles.statePill, { backgroundColor: deviceStatus?.pump_on ? C.tint + "20" : C.textMuted + "15" }]}>
              <View style={[styles.stateDot, { backgroundColor: deviceStatus?.pump_on ? C.tint : C.textMuted }]} />
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: C.cardBorder }]} />
          <View style={styles.actuatorRow}>
            <View style={styles.actuatorLeft}>
              <Feather name="wind" size={20} color={deviceStatus?.aerator_on ? C.accent : C.textMuted} />
              <View>
                <Text style={[styles.actuatorName, { color: C.text }]}>Aerator</Text>
                <Text style={[styles.actuatorState, { color: deviceStatus?.aerator_on ? C.accent : C.textMuted }]}>
                  {deviceStatus?.aerator_on ? "Running" : "Stopped"}
                </Text>
              </View>
            </View>
            <View style={[styles.statePill, { backgroundColor: deviceStatus?.aerator_on ? C.accent + "20" : C.textMuted + "15" }]}>
              <View style={[styles.stateDot, { backgroundColor: deviceStatus?.aerator_on ? C.accent : C.textMuted }]} />
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: C.cardBorder }]} />
          <View style={styles.actuatorRow}>
            <View style={styles.actuatorLeft}>
              <Feather name="cpu" size={20} color={deviceStatus?.automation_mode ? "#A29BFE" : C.textMuted} />
              <View>
                <Text style={[styles.actuatorName, { color: C.text }]}>Automation</Text>
                <Text style={[styles.actuatorState, { color: deviceStatus?.automation_mode ? "#A29BFE" : C.textMuted }]}>
                  {deviceStatus?.automation_mode ? "Active" : "Manual"}
                </Text>
              </View>
            </View>
            <View style={[styles.statePill, { backgroundColor: deviceStatus?.automation_mode ? "#A29BFE20" : C.textMuted + "15" }]}>
              <View style={[styles.stateDot, { backgroundColor: deviceStatus?.automation_mode ? "#A29BFE" : C.textMuted }]} />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  greeting: { fontSize: 13, fontFamily: "Inter_400Regular" },
  heading: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  deviceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  deviceText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  dotContainer: { width: 10, height: 10, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, position: "absolute" },
  dotRing: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, position: "absolute" },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.2, marginBottom: 12 },
  cardsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 , justifyContent: "space-between" },
  sensorCard: {
    width: "47%",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    alignItems: "center",
    marginBottom: 8,
  },
  cardIconBg: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  cardLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textAlign: "center" },
  cardValueRow: { flexDirection: "row", alignItems: "baseline", gap: 3, justifyContent: "center" },
  cardValue: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -1 },
  cardUnit: { fontSize: 13, fontFamily: "Inter_400Regular" },
  cardNA: { fontSize: 28, fontFamily: "Inter_700Bold", textAlign: "center" },
  cardAccent: { position: "absolute", bottom: 0, left: 0, right: 0, height: 3 },
  levelCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  levelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  levelPct: { fontSize: 24, fontFamily: "Inter_700Bold" },
  gaugeTrack: { height: 10, borderRadius: 5, overflow: "hidden" },
  gaugeFill: { height: 10, borderRadius: 5 },
  levelLabels: { flexDirection: "row", justifyContent: "space-between" },
  levelLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  actuatorCard: {
    borderRadius: 20,
    padding: 4,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  alertBanner: {
    backgroundColor: "#FF4757", // Bright red for danger
    flexDirection: "row",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  alertText: {
    color: "white",
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    flex: 1,
  },
  healthStatus: {
    marginLeft: 'auto',
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  actuatorRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  actuatorLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  actuatorName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  actuatorState: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  statePill: { width: 32, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  stateDot: { width: 10, height: 10, borderRadius: 5 },
  divider: { height: 1, marginHorizontal: 16 },
});