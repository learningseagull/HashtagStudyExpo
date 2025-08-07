// src/notifications.js
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Show notifications visibly on Android 13+ lists/banners
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const STORAGE_KEY = "reminderSettings";

export async function ensureNotificationPermission() {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      return false; // user denied
    }
  }

  // Android notification channel (required for scheduled/local on Android)
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("daily", {
      name: "Daily Study Reminder",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FFFFFF",
    });
  }
  return true;
}

export async function scheduleDailyReminder(hour = 19, minute = 0) {
  await cancelDailyReminder(); // avoid duplicates
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Study time",
      body: "Open HashtagStudy and review a quick resource 📚",
      data: { type: "daily" },
    },
    trigger: {
      channelId: "daily",
      hour,
      minute,
      repeats: true,
    },
  });
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ enabled: true, hour, minute })
  );
}

export async function cancelDailyReminder() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.map((n) =>
      Notifications.cancelScheduledNotificationAsync(n.identifier)
    )
  );
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ enabled: false })
  );
}

export async function getReminderSettings() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { enabled: false, hour: 19, minute: 0 };
  } catch {
    return { enabled: false, hour: 19, minute: 0 };
  }
}

export async function applyReminderSettings(settings) {
  if (!settings) return;
  if (settings.enabled) {
    await scheduleDailyReminder(settings.hour, settings.minute);
  } else {
    await cancelDailyReminder();
  }
}

// *** The function name your Settings screen should call ***
export async function sendTestNotification() {
  await Notifications.scheduleNotificationAsync({
    content: { title: "Test notification", body: "This is only a test." },
    trigger: null, // immediate
  });
}
