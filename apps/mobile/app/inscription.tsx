import { useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { signUp } from "@/src/lib/mobile-auth";

export default function SignUpScreen() {
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [phone,setPhone]=useState(""); const [city,setCity]=useState("");
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function submit(){setBusy(true);setError("");try{await signUp(name,email,password,phone,city);router.replace("/compte");}catch(e){setError(e instanceof Error?e.message:"Création du compte impossible.");}finally{setBusy(false);}}
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.wrap}><View style={styles.card}>
    <Link href="/" style={styles.brand}>SYNORA Mart</Link><Text style={styles.title}>Créer un compte</Text>
    <TextInput style={styles.input} placeholder="Nom complet" value={name} onChangeText={setName}/>
    <TextInput style={styles.input} placeholder="Adresse e-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <TextInput style={styles.input} placeholder="Téléphone" keyboardType="phone-pad" value={phone} onChangeText={setPhone}/>
    <TextInput style={styles.input} placeholder="Ville" value={city} onChangeText={setCity}/>
    <TextInput style={styles.input} placeholder="Mot de passe (8 caractères minimum)" secureTextEntry value={password} onChangeText={setPassword}/>
    {error?<Text style={styles.error}>{error}</Text>:null}
    <Pressable style={styles.button} disabled={busy||!name||!email||password.length<8} onPress={submit}>{busy?<ActivityIndicator color="#fff"/>:<Text style={styles.buttonText}>Créer mon compte</Text>}</Pressable>
    <Text style={styles.note}>Déjà inscrit ? <Link href="/connexion" style={styles.link}>Se connecter</Link></Text>
  </View></ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:"#f5fbff"},wrap:{flexGrow:1,justifyContent:"center",padding:22},card:{backgroundColor:"#fff",borderRadius:20,padding:24,borderWidth:1,borderColor:"#d9e2ec"},brand:{fontSize:22,fontWeight:"800",color:"#0284c7",marginBottom:28},title:{fontSize:30,fontWeight:"800",color:"#102a43",marginBottom:22},input:{borderWidth:1,borderColor:"#d9e2ec",borderRadius:10,padding:14,marginBottom:14,fontSize:16},button:{backgroundColor:"#0284c7",padding:15,borderRadius:10,alignItems:"center",marginTop:6},buttonText:{color:"#fff",fontWeight:"800"},note:{marginTop:20,color:"#627d98"},link:{color:"#0284c7",fontWeight:"800"},error:{color:"#b91c1c",marginBottom:12}});
