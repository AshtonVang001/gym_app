import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { scanInstructionsStyles as styles } from "@/constants/scanInstructionsStyles";
import { Colors } from "@/constants/theme";

type Props = {
  onTakePhotos: () => void;
  onChooseLibrary: () => void;
};

const TIPS = [
  {
    icon: "sunny-outline" as const,
    label: "Good lighting",
    desc: "Bright and even — avoid strong shadows or backlighting",
  },
  {
    icon: "body-outline" as const,
    label: "Full body visible",
    desc: "Head to feet in frame, nothing cropped",
  },
  {
    icon: "camera-outline" as const,
    label: "Camera at chest height",
    desc: "Straight-on and level — not angled up or down",
  },
  {
    icon: "expand-outline" as const,
    label: "Appropriate distance",
    desc: "Stand back until your whole body fills the alignment guide",
  },
  {
    icon: "person-outline" as const,
    label: "Neutral stance",
    desc: "Stand straight, arms at sides, fitted clothing preferred",
  },
  {
    icon: "refresh-outline" as const,
    label: "Stay consistent",
    desc: "Same pose, distance, and lighting every session for accurate progress tracking",
  },
];

export default function ScanInstructions({ onTakePhotos, onChooseLibrary }: Props) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={Colors.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Before You Scan</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>
          Follow these tips for the most accurate results.
        </Text>
        {TIPS.map((tip) => (
          <View key={tip.label} style={styles.tipRow}>
            <View style={styles.iconWrap}>
              <Ionicons name={tip.icon} size={18} color={Colors.primary} />
            </View>
            <View style={styles.tipText}>
              <Text style={styles.tipLabel}>{tip.label}</Text>
              <Text style={styles.tipDesc}>{tip.desc}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.startButton} onPress={onTakePhotos}>
          <Text style={styles.startButtonText}>Take Photos</Text>
          <Ionicons name="camera-outline" size={18} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.libraryButton} onPress={onChooseLibrary}>
          <Text style={styles.libraryButtonText}>Choose From Library</Text>
          <Ionicons name="images-outline" size={18} color={Colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}
