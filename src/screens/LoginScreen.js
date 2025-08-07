import React, { useState } from "react";
import { View, Text, TextInput, Button, StyleSheet } from "react-native";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const handleLogin = async () => {
    setErr("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) { setErr(e.message); }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Log In</Text>
      {!!err && <Text style={styles.err}>{err}</Text>}
      <TextInput style={styles.input} placeholder="Email" autoCapitalize="none"
        keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={styles.input} placeholder="Password" secureTextEntry
        value={password} onChangeText={setPassword} />
      <Button title="Log In" onPress={handleLogin} />
      <Text onPress={() => navigation.replace("SignUp")} style={styles.link}>
        Don’t have an account? Sign up
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container:{flex:1, padding:20, justifyContent:"center"},
  title:{fontSize:24, textAlign:"center", marginBottom:16},
  input:{borderWidth:1,borderColor:"#ccc",borderRadius:6,padding:10,marginBottom:10},
  err:{color:"red", marginBottom:10},
  link:{color:"blue", marginTop:14, textAlign:"center"},
});
