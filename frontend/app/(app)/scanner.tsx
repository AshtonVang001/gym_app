import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { useState, useRef, useCallback, useEffect } from "react";
import {
  Alert,
  Button,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { scannerStyles as styles } from "@/constants/scannerStyles";
import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";
import { scanPhysique } from "@/services/authApi";
import type { PhysiqueScan } from "@/types/types";
import ScanResults from "@/components/scanner/ScanResults";
import ScanInstructions from "@/components/scanner/ScanInstructions";
import BodyOverlay from "@/components/scanner/BodyOverlay";
import ScanReview, {
  type AngleKey,
  type Capture,
} from "@/components/scanner/ScanReview";
import GallerySelector from "@/components/scanner/GallerySelector";

// ─── step machine types ────────────────────────────────────────────────────────

type ScanStep =
  | "instructions"
  | "front_camera"
  | "front_preview"
  | "right_side_camera"
  | "right_side_preview"
  | "left_side_camera"
  | "left_side_preview"
  | "back_camera"
  | "back_preview"
  | "gallery_select"
  | "review"
  | "results";

type Captures = Record<AngleKey, Capture | null>;

// ─── per-angle config ──────────────────────────────────────────────────────────

const ANGLE_ORDER: AngleKey[] = ["front", "right_side", "left_side", "back"];

const ANGLE_META: Record<
  AngleKey,
  { label: string; stepNum: number; nextStep: ScanStep }
> = {
  front: { label: "Front View", stepNum: 1, nextStep: "right_side_camera" },
  right_side: { label: "Right Side", stepNum: 2, nextStep: "left_side_camera" },
  left_side: { label: "Left Side", stepNum: 3, nextStep: "back_camera" },
  back: { label: "Back View", stepNum: 4, nextStep: "review" },
};

const TIMER_OPTIONS = [0, 3, 5, 10] as const;
type TimerOption = (typeof TIMER_OPTIONS)[number];

// ─── helpers ───────────────────────────────────────────────────────────────────

function stepToAngle(step: ScanStep): AngleKey | null {
  if (step === "front_camera" || step === "front_preview") return "front";
  if (step === "right_side_camera" || step === "right_side_preview")
    return "right_side";
  if (step === "left_side_camera" || step === "left_side_preview")
    return "left_side";
  if (step === "back_camera" || step === "back_preview") return "back";
  return null;
}

// ─── component ─────────────────────────────────────────────────────────────────

const ScannerPage = () => {
  // All hooks before any early returns
  const [step, setStep] = useState<ScanStep>("instructions");
  const [sourceMode, setSourceMode] = useState<"camera" | "library">("camera");
  const [captures, setCaptures] = useState<Captures>({
    front: null,
    right_side: null,
    left_side: null,
    back: null,
  });
  const [isRetaking, setIsRetaking] = useState(false);

  const [facing, setFacing] = useState<CameraType>("back");
  const ref = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const lastTap = useRef<number>(0);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<PhysiqueScan | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [qualityIssues, setQualityIssues] = useState<string[] | null>(null);

  const [timerDuration, setTimerDuration] = useState<TimerOption>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const toggleCameraFacing = useCallback(() => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  }, []);

  const handleDoubleTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTap.current < 300) toggleCameraFacing();
    lastTap.current = now;
  }, [toggleCameraFacing]);

  const cancelCountdown = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setCountdown(null);
  }, []);

  const savePhotoToCameraRoll = useCallback(async (uri: string) => {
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
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert("Saved", "Photo saved to your camera roll.");
    } catch {
      Alert.alert("Error", "Could not save photo. Please try again.");
    }
  }, []);

  const resetScan = useCallback(() => {
    setCaptures({ front: null, right_side: null, left_side: null, back: null });
    setScanResult(null);
    setScanError(null);
    setQualityIssues(null);
    setScanning(false);
    setIsRetaking(false);
    setSourceMode("camera");
    setStep("instructions");
  }, []);

  // ─── open library picker for a single angle (used in review Replace flow) ───
  const pickLibraryForAngle = useCallback(async (angle: AngleKey) => {
    const { granted, canAskAgain } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted) {
      if (!canAskAgain) {
        Alert.alert(
          "Photo Access Required",
          "Enable photo library access in Settings to replace this photo.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ],
        );
      }
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled && result.assets[0]) {
      setCaptures((prev) => ({
        ...prev,
        [angle]: { uri: result.assets[0].uri, facing: "back" as CameraType },
      }));
    }
  }, []);

  // ─── submit all four captures ───────────────────────────────────────────────
  const submitScan = useCallback(async () => {
    if (
      !captures.front ||
      !captures.right_side ||
      !captures.left_side ||
      !captures.back
    )
      return;
    setScanning(true);
    setScanError(null);
    setQualityIssues(null);
    const submitStart = Date.now();
    try {
      const result = await scanPhysique({
        front: captures.front.uri,
        rightSide: captures.right_side.uri,
        leftSide: captures.left_side.uri,
        back: captures.back.uri,
      });
      const totalMs = Date.now() - submitStart;
      if (result.success && result.data) {
        console.log(`[scan] submit → results: ${totalMs}ms (success)`);
        setScanResult(result.data);
        setStep("results");
      } else if (result.issues && result.issues.length > 0) {
        console.log(`[scan] submit → quality failure: ${totalMs}ms`);
        setQualityIssues(result.issues);
      } else {
        console.log(`[scan] submit → error: ${totalMs}ms — ${result.message}`);
        setScanError(result.message ?? "Analysis failed. Please try again.");
      }
    } catch (err) {
      const totalMs = Date.now() - submitStart;
      const msg = err instanceof Error ? err.message : "";
      console.log(`[scan] submit → exception: ${totalMs}ms — ${msg}`);
      const isAuthError =
        msg.includes("refresh") ||
        msg.includes("token") ||
        msg.includes("Unauthorized");
      setScanError(
        isAuthError
          ? "Session expired. Please log in again."
          : "Network error. Please check your connection and try again.",
      );
    } finally {
      setScanning(false);
    }
  }, [captures]);

  // ─── steps that don't need camera permission ────────────────────────────────

  if (step === "instructions") {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <ScanInstructions
          onTakePhotos={() => {
            setSourceMode("camera");
            setStep("front_camera");
          }}
          onChooseLibrary={() => {
            setSourceMode("library");
            setStep("gallery_select");
          }}
        />
      </>
    );
  }

  if (step === "gallery_select") {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <GallerySelector
          onComplete={(newCaptures) => {
            setCaptures(newCaptures);
            setStep("review");
          }}
          onBack={() => {
            setSourceMode("camera");
            setStep("instructions");
          }}
        />
      </>
    );
  }

  if (step === "results" && scanResult) {
    return <ScanResults result={scanResult} onNewScan={resetScan} />;
  }

  if (
    step === "review" &&
    captures.front &&
    captures.right_side &&
    captures.left_side &&
    captures.back
  ) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <ScanReview
          captures={{
            front: captures.front,
            right_side: captures.right_side,
            left_side: captures.left_side,
            back: captures.back,
          }}
          onRetake={(angle) => {
            setQualityIssues(null);
            setScanError(null);
            if (sourceMode === "library") {
              void pickLibraryForAngle(angle);
            } else {
              setIsRetaking(true);
              setCaptures((prev) => ({ ...prev, [angle]: null }));
              setStep(`${angle}_camera`);
            }
          }}
          retakeLabel={sourceMode === "library" ? "Replace" : "Retake"}
          onBack={() => router.back()}
          onSubmit={submitScan}
          scanning={scanning}
          error={scanError}
          qualityIssues={qualityIssues}
        />
      </>
    );
  }

  // ─── camera permission gate (only needed for camera steps) ─────────────────

  if (!permission) {
    return <View />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>
          We need your permission to show the camera
        </Text>
        <Button onPress={requestPermission} title="grant permission" />
      </View>
    );
  }

  // ─── determine current angle ────────────────────────────────────────────────

  const angle = stepToAngle(step)!;
  const meta = ANGLE_META[angle];

  // ─── preview step ───────────────────────────────────────────────────────────

  if (step === `${angle}_preview`) {
    const capture = captures[angle]!;

    return (
      <View style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image
          source={{ uri: capture.uri }}
          style={[
            StyleSheet.absoluteFill,
            capture.facing === "front" && { transform: [{ scaleX: -1 }] },
          ]}
          resizeMode="cover"
        />

        {/* Angle label badge */}
        <View style={styles.anglePill}>
          <View style={styles.anglePillInner}>
            <Text style={styles.anglePillStep}>Photo {meta.stepNum} of 4</Text>
            <Text style={styles.anglePillLabel}>{meta.label}</Text>
          </View>
        </View>

        <View style={styles.photoActions}>
          <TouchableOpacity
            style={styles.retakeButton}
            onPress={() => {
              setCaptures((prev) => ({ ...prev, [angle]: null }));
              setStep(`${angle}_camera`);
            }}
          >
            <Text style={styles.retakeText}>Retake</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={() => savePhotoToCameraRoll(capture.uri)}
          >
            <Ionicons name="download-outline" size={20} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.submitButton}
            onPress={() => {
              if (isRetaking) {
                setIsRetaking(false);
                setStep("review");
              } else {
                setStep(meta.nextStep);
              }
            }}
          >
            <Text style={styles.submitText}>Use Photo</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── camera step ────────────────────────────────────────────────────────────

  const takePicture = async () => {
    const photo = await ref.current?.takePictureAsync();
    if (!photo?.uri) return;
    setCaptures((prev) => ({ ...prev, [angle]: { uri: photo.uri, facing } }));
    setStep(`${angle}_preview`);
  };

  const handleShutter = () => {
    if (timerDuration === 0) {
      takePicture();
      return;
    }

    setCountdown(timerDuration);
    let remaining = timerDuration;

    intervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(intervalRef.current!);
        intervalRef.current = null;
        setCountdown(null);
        takePicture();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <CameraView style={StyleSheet.absoluteFill} facing={facing} ref={ref} />
      <BodyOverlay />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={countdown === null ? handleDoubleTap : undefined}
      />

      {/* Countdown overlay */}
      {countdown !== null && (
        <View style={styles.countdownOverlay}>
          <Text style={styles.countdownNumber}>{countdown}</Text>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={cancelCountdown}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Angle label pill — hidden during countdown */}
      {countdown === null && (
        <View style={styles.anglePill}>
          <View style={styles.anglePillInner}>
            <Text style={styles.anglePillStep}>Photo {meta.stepNum} of 4</Text>
            <Text style={styles.anglePillLabel}>{meta.label}</Text>
          </View>
        </View>
      )}

      {/* Top controls — hidden during countdown */}
      {countdown === null && (
        <>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              const prevAngle = ANGLE_ORDER[ANGLE_ORDER.indexOf(angle) - 1];
              if (prevAngle) {
                setStep(`${prevAngle}_preview`);
              } else {
                router.back();
              }
            }}
          >
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.flipButton}
            onPress={toggleCameraFacing}
          >
            <Ionicons name="camera-reverse-outline" size={28} color="#fff" />
          </TouchableOpacity>
        </>
      )}

      {/* Bottom bar — hidden during countdown */}
      {countdown === null && (
        <View style={styles.bottomBar}>
          <View style={styles.timerRow}>
            {TIMER_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.timerOption,
                  timerDuration === option && styles.timerOptionActive,
                ]}
                onPress={() => setTimerDuration(option)}
              >
                {option === 0 ? (
                  <Ionicons
                    name="timer-outline"
                    size={16}
                    color={
                      timerDuration === 0 ? "#fff" : "rgba(255,255,255,0.5)"
                    }
                  />
                ) : (
                  <Text
                    style={[
                      styles.timerOptionText,
                      timerDuration === option && styles.timerOptionTextActive,
                    ]}
                  >
                    {option}s
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.shutterOuter} onPress={handleShutter}>
            <View style={styles.shutterInner} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default ScannerPage;
