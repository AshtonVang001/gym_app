import { StyleSheet } from "react-native";
import { Colors } from "./theme";

export const scanInstructionsStyles = StyleSheet.create({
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
    padding: 20,
    paddingBottom: 8,
  },
  subtitle: {
    color: Colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(45,121,243,0.1)",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  tipText: {
    flex: 1,
    gap: 2,
    paddingTop: 1,
  },
  tipLabel: {
    color: Colors.dark,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 21,
  },
  tipDesc: {
    color: Colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  startButton: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  startButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  libraryButton: {
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: "transparent",
  },
  libraryButtonText: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: "700",
  },
});
