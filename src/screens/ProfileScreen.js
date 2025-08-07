import React, { useEffect, useState } from "react";
import { View, Text, Button, FlatList, StyleSheet } from "react-native";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase";
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore";

export default function ProfileScreen() {
  const [myTags, setMyTags] = useState([]);

  useEffect(() => {
    const q = query(
      collection(db, "hashtags"),
      where("userId", "==", auth.currentUser.uid),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, snap => setMyTags(snap.docs.map(d => ({ id:d.id, ...d.data() }))));
    return unsub;
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Your Topics</Text>
      <FlatList data={myTags} keyExtractor={i=>i.id}
        renderItem={({item}) => <Text style={styles.item}>• {item.text}</Text>}
      />
      <Button title="Log Out" onPress={() => signOut(auth)} />
    </View>
  );
}
const styles = StyleSheet.create({
  container:{flex:1,padding:16},
  title:{fontSize:20,fontWeight:"bold",marginBottom:12},
  item:{fontSize:16,paddingVertical:6},
});
