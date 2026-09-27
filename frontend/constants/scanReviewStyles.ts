import { StyleSheet } from "react-native";
import { Colors, Shadows } from "./theme";

export const scanReviewStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 56,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    color: Colors.dark,
    fontSize: 17,
    fontWeight: "700",
  },
  headerSpacer: {
    width: 36,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 10,
    paddingBottom: 24,
  },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 12,
    ...Shadows.card,
  },
  thumbnail: {
    width: 80,
    height: 120,
    borderRadius: 8,
    backgroundColor: Colors.gray,
  },
  photoInfo: {
    flex: 1,
    gap: 6,
  },
  angleLabel: {
    color: Colors.dark,
    fontSize: 15,
    fontWeight: "700",
  },
  readyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  readyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.green,
  },
  readyText: {
    color: Colors.green,
    fontSize: 12,
    fontWeight: "600",
  },
  retakeBtn: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.borderAlt,
    marginTop: 2,
  },
  retakeBtnText: {
    color: Colors.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  footer: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 12,
  },
  errorBanner: {
    backgroundColor: "rgba(229,57,53,0.1)",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(229,57,53,0.25)",
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
    borderRadius: 0,
  },
  loadingText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "600",
  },
  loadingSubtext: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 13,
  },
});
