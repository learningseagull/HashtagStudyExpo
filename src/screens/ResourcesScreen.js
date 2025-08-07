// src/screens/ResourcesScreen.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, Image, Button, StyleSheet, Linking,
  ActivityIndicator, FlatList, RefreshControl
} from "react-native";
import { auth, db } from "../firebase";
import {
  collection, query, where, orderBy, getDocs, addDoc, serverTimestamp
} from "firebase/firestore";
import {
  createInitialCursorsForTags,
  fetchNextSliceForTag,
} from "../services/resources";

// How many slices to load per "page" across all tags
const SLICES_PER_PAGE = 6;

export default function ResourcesScreen() {
  const [tags, setTags] = useState([]);
  const [items, setItems] = useState([]); // unified feed
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // cursorMap: Map<tag, cursors>
  const cursorMapRef = useRef(new Map());
  const seenIdsRef = useRef(new Set());

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        // fetch current user's hashtags newest first
        const q = query(
          collection(db, "hashtags"),
          where("userId", "==", auth.currentUser.uid),
          orderBy("createdAt", "desc")
        );
        const snap = await getDocs(q);
        const myTags = snap.docs.map((d) => d.data().text);
        setTags(myTags);
        cursorMapRef.current = createInitialCursorsForTags(myTags);
        seenIdsRef.current = new Set();
        setItems([]);
        setHasMore(true);

        // initial page
        await loadMoreInternal(true);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadMoreInternal = async (initial = false) => {
    if (loadingMore) return;
    if (!hasMore && !initial) return;

    setLoadingMore(true);
    try {
      const cursors = cursorMapRef.current;
      if (!cursors || cursors.size === 0) {
        setHasMore(false);
        return;
      }

      // Round-robin across tags to fetch small slices
      const tagList = Array.from(cursors.keys());
      let batch = [];
      let gotAny = false;

      for (let i = 0; i < SLICES_PER_PAGE; i++) {
        const tag = tagList[i % tagList.length];
        const cur = cursors.get(tag);
        const { items: newItems, nextCursors, hadData } = await fetchNextSliceForTag(tag, cur);
        cursors.set(tag, nextCursors);
        if (newItems.length) {
          gotAny = true;
          batch = batch.concat(
            newItems.filter((x) => {
              if (seenIdsRef.current.has(x.id)) return false;
              seenIdsRef.current.add(x.id);
              return true;
            }).map((x) => ({ ...x, _tag: tag }))
          );
        }
      }

      if (!gotAny) {
        setHasMore(false);
      }

      if (batch.length) {
        setItems((prev) => prev.concat(batch));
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
      // reset cursors + items
      cursorMapRef.current = createInitialCursorsForTags(tags);
      seenIdsRef.current = new Set();
      setItems([]);
      setHasMore(true);
      await loadMoreInternal(true);
    } finally {
      setRefreshing(false);
    }
  };

  const open = (url) => Linking.openURL(url);

  const save = async (item) => {
    try {
      await addDoc(collection(db, "savedResources"), {
        userId: auth.currentUser.uid,
        tag: item._tag,
        title: item.title,
        url: item.url,
        thumb: item.thumb,
        source: item.source,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      console.log("SAVE ERROR", e);
    }
  };

  const renderItem = ({ item }) => (
    <View style={styles.itemRow}>
      {item.thumb ? <Image source={{ uri: item.thumb }} style={styles.thumb} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.meta}>{item.source} • {item._tag}</Text>
        <View style={styles.row}>
          <Button title="Open" onPress={() => open(item.url)} />
          <View style={{ width: 8 }} />
          <Button title="Save" onPress={() => save(item)} />
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={{ marginTop: 8 }}>Loading resources…</Text>
      </View>
    );
  }

  if (!tags.length) {
    return (
      <View style={styles.center}>
        <Text style={{ textAlign: "center", paddingHorizontal: 16 }}>
          Add a few hashtags first on the Feed screen (e.g. #python, #calculus),
          then come back here to see a scrolling feed of resources.
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(it) => it.id}
      renderItem={renderItem}
      contentContainerStyle={{ padding: 12 }}
      onEndReachedThreshold={0.4}
      onEndReached={() => loadMoreInternal(false)}
      ListFooterComponent={
        loadingMore ? (
          <View style={{ paddingVertical: 16 }}>
            <ActivityIndicator />
          </View>
        ) : !hasMore ? (
          <View style={{ paddingVertical: 16 }}>
            <Text style={{ textAlign: "center", color: "#666" }}>
              No more results for your tags.
            </Text>
          </View>
        ) : null
      }
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  itemRow: { flexDirection: "row", marginBottom: 12 },
  thumb: { width: 120, height: 68, borderRadius: 6, marginRight: 10, backgroundColor: "#eee" },
  title: { fontSize: 15, fontWeight: "600" },
  meta: { color: "#666", marginTop: 2, marginBottom: 6 },
  row: { flexDirection: "row" },
});
