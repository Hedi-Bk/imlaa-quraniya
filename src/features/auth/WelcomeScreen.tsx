import { useState, useEffect, useMemo } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Copy, Button } from "@/components/ui/Primitives";
import { theme as t } from "@/constants/theme";
import { useViewport } from "@/hooks/useViewport";
const captions = [
  {
    title: "هنا تنمو بذور الحفظ",
    text: "علمٌ نافع، وصحبة طيبة، وخطوة أقرب إلى القرآن.",
  },
  {
    title: "رحلة القرآن تبدأ بخطوة",
    text: "حلقات السبت والأحد بين المغرب والعشاء.",
  },
  {
    title: "معًا نتابع كل إنجاز",
    text: "حضور أبنائكم وبرنامج حفظهم في مكان واحد.",
  },
];
export function WelcomeScreen() {
  const router = useRouter();
  const { wide } = useViewport();
  const [slide, setSlide] = useState(0);
  const fade = useMemo(() => new Animated.Value(1), []);
  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        setSlide((s) => (s + 1) % captions.length);
        Animated.timing(fade, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }).start();
      });
    }, 5500);
    return () => {
      clearInterval(timer);
      fade.stopAnimation();
    };
  }, [fade]);
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.brand}>
          <View style={styles.mark}>
            <Feather name="book-open" size={28} color={t.colors.primary} />
          </View>
          <View style={styles.flex}>
            <Copy bold size={22}>
              الإملاء القرآنية
            </Copy>
            <Copy size={14} color={t.colors.subtle}>
              جامع الاستقامة بمساكن
            </Copy>
          </View>
          <View style={styles.location}>
            <Copy size={12} color={t.colors.brown}>
              مساكن · تونس
            </Copy>
          </View>
        </View>
        <View style={[styles.hero, { height: wide ? 400 : 340 }]}>
          <Image
            source={require("@/assets/images/mosque-hero.webp")}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
          />
          <LinearGradient
            colors={["rgba(45,25,14,0.05)", t.colors.overlay, t.colors.brown]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroBody}>
            <View style={styles.tag}>
              <Feather name="sun" color={t.colors.gold} size={15} />
              <Copy color={t.colors.surface} size={13}>
                أهلًا بكم في رحاب القرآن
              </Copy>
            </View>
            <Animated.View style={{ opacity: fade }}>
              <Copy
                size={wide ? 40 : 32}
                bold
                color={t.colors.surface}
                style={styles.heroTitle}
              >
                {captions[slide].title}
              </Copy>
              <Copy color={t.colors.surface} style={styles.heroText}>
                {captions[slide].text}
              </Copy>
            </Animated.View>
            <View style={styles.dots}>
              {captions.map((_, i) => (
                <Pressable
                  key={i}
                  accessibilityLabel={`الشريحة ${i + 1}`}
                  onPress={() => setSlide(i)}
                  style={({ pressed }) => [
                    styles.dotTouch,
                    { opacity: pressed ? 0.5 : 1 },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor:
                          slide === i ? t.colors.gold : t.colors.brownSoft,
                        width: slide === i ? 24 : 7,
                      },
                    ]}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
        <View>
          <Copy bold size={24}>
            لكل خطوة أثر طيب
          </Copy>
          <Copy color={t.colors.subtle}>متابعة تربوية تجمع الحلقة والبيت.</Copy>
        </View>
        <View style={[styles.tiles, wide ? styles.row : null]}>
          <Pressable
            onPress={() => router.push("/login")}
            style={({ pressed }) => [
              styles.tile,
              styles.primaryTile,
              { opacity: pressed ? 0.82 : 1 },
            ]}
          >
            <View style={styles.tileTop}>
              <Feather name="book-open" size={26} color={t.colors.primary} />
              <Feather name="arrow-up-left" size={21} color={t.colors.brown} />
            </View>
            <Copy bold size={23}>
              الإملاء القرآنية
            </Copy>
            <Copy color={t.colors.subtle}>
              الحضور، برنامج الحفظ ومتابعة الأبناء
            </Copy>
            <View style={styles.tileFoot}>
              <Copy color={t.colors.primary} size={14} bold>
                متابعة الحلقة
              </Copy>
              <Feather name="arrow-left" size={17} color={t.colors.primary} />
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push("/login")}
            style={({ pressed }) => [
              styles.tile,
              { opacity: pressed ? 0.82 : 1 },
            ]}
          >
            <View style={styles.tileTop}>
              <Feather name="award" size={26} color={t.colors.brown} />
              <Feather name="arrow-up-left" size={21} color={t.colors.brown} />
            </View>
            <Copy bold size={23}>
              المسابقات القرآنية
            </Copy>
            <Copy color={t.colors.subtle}>
              مواعيد المسابقات الصيفية والشتوية
            </Copy>
            <View style={styles.tileFoot}>
              <Copy color={t.colors.brown} size={14} bold>
                استكشاف المسابقات
              </Copy>
              <Feather name="arrow-left" size={17} color={t.colors.brown} />
            </View>
          </Pressable>
        </View>
        <Button
          label="تسجيل الدخول"
          icon="log-in"
          onPress={() => router.push("/login")}
        />
        <View style={styles.footer}>
          <Feather name="shield" size={15} color={t.colors.subtle} />
          <Copy size={13} color={t.colors.subtle}>
            مساحة آمنة لمتابعة أبنائكم
          </Copy>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.colors.background },
  content: {
    padding: 24,
    paddingBottom: 32,
    gap: 24,
    width: "100%",
    maxWidth: 960,
    alignSelf: "center",
  },
  brand: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: t.colors.primarySoft,
    borderWidth: 1,
    borderColor: t.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  flex: { flex: 1 },
  location: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: t.colors.muted,
    borderRadius: 16,
  },
  hero: {
    borderRadius: t.radius.lg,
    overflow: "hidden",
    backgroundColor: t.colors.brown,
  },
  heroBody: { flex: 1, justifyContent: "flex-end", padding: 24, gap: 16 },
  tag: {
    alignSelf: "flex-end",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: t.colors.overlay,
  },
  heroTitle: { lineHeight: 46 },
  heroText: { lineHeight: 27, marginTop: 8 },
  dots: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
  },
  dotTouch: {
    width: 36,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  dot: { height: 7, borderRadius: 10 },
  tiles: { gap: 16 },
  row: { flexDirection: "row-reverse" },
  tile: {
    flex: 1,
    padding: 20,
    borderRadius: 22,
    gap: 10,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  primaryTile: { backgroundColor: t.colors.primarySoft },
  tileTop: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  tileFoot: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  footer: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    gap: 8,
    alignItems: "center",
  },
});
