// src/screens/SettingsScreen.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TextInput,
  Button,
  Alert,
} from "react-native";
import {
  ensureNotificationPermission,
  scheduleDailyReminder,
  cancelDailyReminder,
  getReminderSettings,
  applyReminderSettings,
  sendTestNotification, // <- correct function
} from "../notifications";

export default function SettingsScreen() {
  const [enabled, setEnabled] = useState(false);
  const [hour, setHour] = useState("19");   // 7 PM default
  const [minute, setMinute] = useState("0");

  useEffect(() => {
    (async () => {
      // Ask for permission on first open of Settings
      await ensureNotificationPermission();
      // Load stored prefs and reflect them in UI
      const s = await getReminderSettings();
      setEnabled(!!s.enabled);
      setHour(String(s.hour ?? 19));
      setMinute(String(s.minute ?? 0));
      // Re-apply (ensures schedule exists if user reinstalled)
      await applyReminderSettings(s);
    })();
  }, []);

  const save = async () => {
    const h = Math.max(0, Math.min(23, parseInt(hour || "0", 10)));
    const m = Math.max(0, Math.min(59, parseInt(minute || "0", 10)));

    try {
      if (enabled) {
        await scheduleDailyReminder(h, m);
        Alert.alert("Saved", `Daily reminder set for ${pad(h)}:${pad(m)}`);
      } else {
        await cancelDailyReminder();
        Alert.alert("Saved", "Daily reminder disabled.");
      }
    } catch (e) {
      Alert.alert("Error", e?.message ?? String(e));
    }
  };

  const pad = (n) => (n < 10 ? `0${n}` : String(n));

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Notifications</Text>

      <View style={styles.row}>
        <Text style={styles.label}>Daily reminder</Text>
        <Switch value={enabled} onValueChange={setEnabled} />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Time (24h)</Text>
        <TextInput
          style={[styles.input, { width: 60 }]}
          keyboardType="number-pad"
          value={hour}
          onChangeText={setHour}
          placeholder="HH"
          maxLength={2}
        />
        <Text style={{ marginHorizontal: 6, fontSize: 16 }}>:</Text>
        <TextInput
          style={[styles.input, { width: 60 }]}
          keyboardType="number-pad"
          value={minute}
          onChangeText={setMinute}
          placeholder="MM"
          maxLength={2}
        />
      </View>

      <View style={{ marginTop: 12 }}>
        <Button title="Save" onPress={save} />
      </View>

      <View style={{ marginTop: 12 }}>
        <Button title="Test Notification" onPress={sendTestNotification} />
      </View>

      <Text style={styles.note}>
        Tip: In Expo Go you’ll see warnings about notifications. Build a Dev
        Client or APK to test reminders reliably.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  label: { fontSize: 16, flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  note: { color: "#666", marginTop: 16 },
});
