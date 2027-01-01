import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Primitives";

export function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <Image
          source={require("@/assets/images/mosque-hero.webp")}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={10}
        />
        <LinearGradient
          colors={[
            "rgba(45,25,14,0.28)",
            "rgba(45,25,14,0.58)",
            "rgba(45,25,14,0.78)",
          ]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.logoWrap}>
          <Image
            source={require("@/assets/images/logo_estiqama.jpeg")}
            style={styles.logo}
            contentFit="contain"
          />
        </View>
        <View style={styles.footer}>
          <Button
            label="تسجيل الدخول"
            icon="log-in"
            onPress={() => router.push("/login")}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  logoWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 220,
    height: 220,
    borderRadius: 110,
  },
  footer: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
});
