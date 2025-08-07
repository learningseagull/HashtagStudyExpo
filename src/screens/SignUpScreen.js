import React, { useState } from "react";
import { View, Text, TextInput, Button, StyleSheet } from "react-native";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

export default function SignUpScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const handleSignUp = async () => {
    setErr("");
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) { setErr(e.message); }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create Account</Text>
      {!!err && <Text style={styles.err}>{err}</Text>}
      <TextInput style={styles.input} placeholder="Email" autoCapitalize="none"
        keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={styles.input} placeholder="Password" secureTextEntry
        value={password} onChangeText={setPassword} />
      <Button title="Sign Up" onPress={handleSignUp} />
      <Text onPress={() => navigation.replace("Login")} style={styles.link}>
        Already have an account? Log in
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
