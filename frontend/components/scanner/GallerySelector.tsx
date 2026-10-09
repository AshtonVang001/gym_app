import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useState, useRef, useCallback, useEffect } from "react";
import type { AngleKey, Capture } from "./ScanReview";
import { gallerySelectorStyles as styles } from "@/constants/gallerySelectorStyles";
import { Colors } from "@/constants/theme";

type Props = {
  onComplete: (captures: Record<AngleKey, Capture>) => void;
  onBack: () => void;
};

const ANGLE_SLOTS: { key: AngleKey; label: string }[] = [
  { key: "front",      label: "Front" },
  { key: "right_side", label: "Right Side" },
  { key: "left_side",  label: "Left Side" },
  { key: "back",       label: "Back" },
];

export default function GallerySelector({ onComplete, onBack }: Props) {
  const [captures, setCaptures] = useState<Partial<Record<AngleKey, Capture>>>({});
  const [permissionDenied, setPermissionDenied] = useState(false);

  const capturesRef = useRef<Partial<Record<AngleKey, Capture>>>({});
  const isPicking = useRef(false);
  const didAutoLaunch = useRef(false);
  const openPickerRef = useRef<((angle: AngleKey) => Promise<void>) | null>(null);

  const openPickerForAngle = useCallback(async (angle: AngleKey) => {
    if (isPicking.current) return;
    isPicking.current = true;

    const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permResult.granted) {
      isPicking.current = false;
      setPermissionDenied(true);
      if (!permResult.canAskAgain) {
        Alert.alert(
          "Photo Access Required",
          "Enable photo library access in Settings to select physique scan images.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ],
        );
      }
      return;
    }

    setPermissionDenied(false);

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: false,
      quality: 1,
    });

    isPicking.current = false;

    if (result.canceled || !result.assets[0]) return;

    const newCapture: Capture = { uri: result.assets[0].uri, facing: "back" };
    const updated = { ...capturesRef.current, [angle]: newCapture };
    capturesRef.current = updated;
    setCaptures(updated);

    const nextEmpty = ANGLE_SLOTS.find(({ key }) => !updated[key]);
    if (nextEmpty) {
      void openPickerRef.current?.(nextEmpty.key);
    }
  }, []);

  useEffect(() => {
    openPickerRef.current = openPickerForAngle;
  }, [openPickerForAngle]);

  useEffect(() => {
    if (didAutoLaunch.current) return;
    didAutoLaunch.current = true;
    void openPickerForAngle("front");
  }, [openPickerForAngle]);

  const allSelected =
    !!captures.front &&
    !!captures.right_side &&
    !!captures.left_side &&
    !!captures.back;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="chevron-back" size={24} color={Colors.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Choose From Library</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Select one photo for each view.</Text>

        {ANGLE_SLOTS.map(({ key, label }) => {
          const capture = captures[key];
          return (
            <View key={key} style={styles.slotRow}>
              {capture ? (
                <Image
                  source={{ uri: capture.uri }}
                  style={styles.thumbnail}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.thumbnailEmpty}>
                  <Ionicons name="image-outline" size={28} color={Colors.mutedLight} />
                </View>
              )}
              <View style={styles.slotInfo}>
                <Text style={styles.slotLabel}>{label}</Text>
                {capture ? (
                  <View style={styles.readyBadge}>
                    <View style={styles.readyDot} />
                    <Text style={styles.readyText}>Ready</Text>
                  </View>
                ) : (
                  <View style={styles.pendingBadge}>
                    <View style={styles.pendingDot} />
                    <Text style={styles.pendingText}>Not selected</Text>
                  </View>
                )}
                <TouchableOpacity
                  style={capture ? styles.changeBtn : styles.selectBtn}
                  onPress={() => void openPickerForAngle(key)}
                >
                  <Text style={capture ? styles.changeBtnText : styles.selectBtnText}>
                    {capture ? "Change" : "Select"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        {permissionDenied && (
          <View style={styles.permissionBanner}>
            <Text style={styles.permissionText}>
              Photo library access was denied. Enable it in Settings to select photos.
            </Text>
          </View>
        )}
        <TouchableOpacity
          style={[
            styles.continueButton,
            !allSelected && styles.continueButtonDisabled,
          ]}
          onPress={() => {
            if (!allSelected) return;
            onComplete({
              front: captures.front!,
              right_side: captures.right_side!,
              left_side: captures.left_side!,
              back: captures.back!,
            });
          }}
          disabled={!allSelected}
        >
          <Text style={styles.continueButtonText}>Continue</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}
