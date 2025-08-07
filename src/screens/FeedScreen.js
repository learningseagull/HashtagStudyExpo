// src/screens/FeedScreen.js
import React, { useEffect, useState, useRef } from "react";
import {
  View, Text, TextInput, Button, FlatList, StyleSheet,
  Alert, Pressable, Switch, ActivityIndicator, RefreshControl
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth, db } from "../firebase";
import {
  collection, addDoc, serverTimestamp, query, orderBy, where, getDocs,
  startAfter, limit, doc, deleteDoc
} from "firebase/firestore";

const PAGE_SIZE = 20;

export default function FeedScreen({ navigation }) {
  const [tag, setTag] = useState("");
  const [items, setItems] = useState([]);
  const [onlyMine, setOnlyMine] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const lastDocRef = useRef(null);

  // Load toggle preference and first page
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem("onlyMine");
      const val = saved === null ? true : saved === "true";
      setOnlyMine(val);
      await loadInitial(val);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildQuery = (useOnlyMine) => {
    const base = collection(db, "hashtags");
    if (useOnlyMine) {
      return query(
        base,
        where("userId", "==", auth.currentUser.uid),
        orderBy("createdAt", "desc"),
        limit(PAGE_SIZE)
      );
    }
    return query(base, orderBy("createdAt", "desc"), limit(PAGE_SIZE));
  };

  const loadInitial = async (overrideOnlyMine) => {
    const flag = overrideOnlyMine ?? onlyMine;
    setLoading(true);
    setHasMore(true);
    lastDocRef.current = null;
    try {
      const q = buildQuery(flag);
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setItems(list);
      lastDocRef.current = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch (e) {
      console.log("LOAD INITIAL ERROR", e);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const baseQ = buildQuery(onlyMine);
      const q = lastDocRef.current
        ? query(baseQ, startAfter(lastDocRef.current))
        : baseQ;
      const snap = await getDocs(q);
      if (!snap.docs.length) {
        setHasMore(false);
      } else {
        const more = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setItems((prev) => prev.concat(more));
        lastDocRef.current = snap.docs[snap.docs.length - 1];
        if (snap.docs.length < PAGE_SIZE) setHasMore(false);
      }
    } catch (e) {
      console.log("LOAD MORE ERROR", e);
    } finally {
      setLoadingMore(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadInitial();
    } finally {
      setRefreshing(false);
    }
  };

  const onToggleOnlyMine = async (val) => {
    setOnlyMine(val);
    await AsyncStorage.setItem("onlyMine", String(val));
    await loadInitial(val);
  };

  const normalizeTag = (input) => {
    let t = (input || "").trim();
    if (!t) return "";
    if (!t.startsWith("#")) t = `#${t}`;
    return t;
  };

  const addHashtag = async () => {
    const raw = normalizeTag(tag);
    if (!raw) return;
    const textLower = raw.toLowerCase();

    // prevent duplicates for this user
    const dupQ = query(
      collection(db, "hashtags"),
      where("userId", "==", auth.currentUser.uid),
      where("textLower", "==", textLower)
    );
    const dupSnap = await getDocs(dupQ);
    if (!dupSnap.empty) {
      Alert.alert("Already added", "You already have this hashtag.");
      return;
    }

    await addDoc(collection(db, "hashtags"), {
      text: raw,
      textLower,
      userId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
    setTag("");

    // Refresh first page to show newest at top
    await loadInitial();
  };

  const deleteHashtag = async (id) => {
    try {
      await deleteDoc(doc(db, "hashtags", id));
      // Optimistic removal
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (e) {
      Alert.alert("Delete failed", e.message);
    }
  };

  const renderItem = ({ item }) => {
    const mine = item.userId === auth.currentUser?.uid;
    return (
      <View style={styles.itemRow}>
        <Text style={styles.item}>• {item.text}</Text>
        {mine && (
          <Pressable onPress={() => deleteHashtag(item.id)} style={styles.delBtn}>
            <Text style={{ color: "white", fontWeight: "bold" }}>Delete</Text>
          </Pressable>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={{ marginTop: 8 }}>Loading hashtags…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Toggle row */}
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Only my hashtags</Text>
        <Switch value={onlyMine} onValueChange={onToggleOnlyMine} />
      </View>

      {/* Add row */}
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          placeholder="# add a topic"
          value={tag}
          onChangeText={setTag}
          autoCapitalize="none"
        />
        <Button title="Add" onPress={addHashtag} />
      </View>

      {/* List with endless scroll */}
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        onEndReachedThreshold={0.4}
        onEndReached={loadMore}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 16 }}>
              <ActivityIndicator />
            </View>
          ) : !hasMore ? (
            <View style={{ paddingVertical: 16 }}>
              <Text style={{ textAlign: "center", color: "#666" }}>
                No more hashtags.
              </Text>
            </View>
          ) : null
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />

      {/* Nav buttons */}
      <View style={{ marginTop: 12 }}>
        <Button title="Resources" onPress={() => navigation.navigate("Resources")} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Button title="Profile" onPress={() => navigation.navigate("Profile")} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Button title="Settings" onPress={() => navigation.navigate("Settings")} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  toggleLabel: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", marginBottom: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10, marginRight: 8 },
  itemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  item: { fontSize: 16 },
  delBtn: { backgroundColor: "#d33", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
});
