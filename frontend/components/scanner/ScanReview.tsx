import { View, Text, Image, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraType } from "expo-camera";
import * as MediaLibrary from "expo-media-library";
import { scanReviewStyles as styles } from "@/constants/scanReviewStyles";
import { Colors } from "@/constants/theme";

export type AngleKey = "front" | "right_side" | "left_side" | "back";

export type Capture = {
  uri: string;
  facing: CameraType;
};

type Props = {
  captures: Record<AngleKey, Capture>;
  onRetake: (angle: AngleKey) => void;
  onSubmit: () => void;
  onBack: () => void;
  scanning: boolean;
  error: string | null;
  qualityIssues: string[] | null;
  retakeLabel?: string;
};

const ANGLES: { key: AngleKey; label: string }[] = [
  { key: "front",      label: "Front" },
  { key: "right_side", label: "Right Side" },
  { key: "left_side",  label: "Left Side" },
  { key: "back",       label: "Back" },
];

async function saveAllPhotos(captures: Record<AngleKey, Capture>) {
  const { status, canAskAgain } = await MediaLibrary.requestPermissionsAsync();
  if (status !== "granted") {
    if (!canAskAgain) {
      Alert.alert(
        "Camera Roll Access Required",
        "Enable photo library access in Settings to save photos.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ],
      );
    }
    return;
  }
  try {
    await Promise.all(
      Object.values(captures).map((c) => MediaLibrary.saveToLibraryAsync(c.uri)),
    );
    Alert.alert("Saved", "All 4 photos saved to your camera roll.");
  } catch {
    Alert.alert("Error", "Could not save photos. Please try again.");
  }
}

export default function ScanReview({ captures, onRetake, onSubmit, onBack, scanning, error, qualityIssues, retakeLabel = "Retake" }: Props) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} disabled={scanning}>
          <Ionicons name="chevron-back" size={24} color={Colors.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Review Photos</Text>
        <TouchableOpacity
          style={styles.saveAllBtn}
          onPress={() => saveAllPhotos(captures)}
          disabled={scanning}
        >
          <Ionicons name="download-outline" size={22} color={Colors.dark} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {ANGLES.map(({ key, label }) => {
          const capture = captures[key];
          return (
            <View key={key} style={styles.photoRow}>
              <Image
                source={{ uri: capture.uri }}
                style={[
                  styles.thumbnail,
                  capture.facing === "front" && { transform: [{ scaleX: -1 }] },
                ]}
                resizeMode="cover"
              />
              <View style={styles.photoInfo}>
                <Text style={styles.angleLabel}>{label}</Text>
                <View style={styles.readyBadge}>
                  <View style={styles.readyDot} />
                  <Text style={styles.readyText}>Ready</Text>
                </View>
                <TouchableOpacity
                  style={styles.retakeBtn}
                  onPress={() => onRetake(key)}
                  disabled={scanning}
                >
                  <Text style={styles.retakeBtnText}>{retakeLabel}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        {qualityIssues && qualityIssues.length > 0 && (
          <View style={styles.qualityBanner}>
            <View style={styles.qualityBannerHeader}>
              <Ionicons name="warning-outline" size={15} color={Colors.orange} />
              <Text style={styles.qualityBannerTitle}>Image quality issues found</Text>
            </View>
            {qualityIssues.map((issue, i) => (
              <View key={i} style={styles.qualityIssueRow}>
                <Text style={styles.qualityIssueBullet}>•</Text>
                <Text style={styles.qualityIssueText}>{issue}</Text>
              </View>
            ))}
            <Text style={styles.qualityBannerHint}>
              Retake the affected photos and try again.
            </Text>
          </View>
        )}

        {error && !qualityIssues && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.submitButton, scanning && styles.submitButtonDisabled]}
          onPress={onSubmit}
          disabled={scanning}
        >
          {scanning ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={styles.submitButtonText}>
                {(error || qualityIssues) ? "Try Again" : "Analyze Physique"}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}
