import { Platform, View } from "react-native";
import type { RefObject } from "react";

export async function captureAndShare(viewRef: RefObject<View | null>): Promise<void> {
  if (!viewRef.current) return;

  try {
    if (Platform.OS === "web") {
      await handleWebShare(viewRef.current);
    } else {
      await handleNativeShare(viewRef.current);
    }
  } catch (e) {
    console.warn("Share failed:", e);
  }
}

async function handleNativeShare(viewNode: View): Promise<void> {
  const ViewShot = await import("react-native-view-shot");
  const Sharing = await import("expo-sharing");

  const uri = await ViewShot.captureRef(viewNode, {
    format: "png",
    quality: 1,
    result: "tmpfile",
  });

  const fileUri = uri.startsWith("file://") ? uri : `file://${uri}`;

  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(fileUri, {
      mimeType: "image/png",
      dialogTitle: "Share your Mirror Play score",
    });
  }
}

async function handleWebShare(viewNode: View): Promise<void> {
  const ViewShot = await import("react-native-view-shot");

  const uri = await ViewShot.captureRef(viewNode, {
    format: "png",
    quality: 1,
    result: "data-uri",
  });

  const response = await fetch(uri);
  const blob = await response.blob();

  if (
    typeof navigator !== "undefined" &&
    navigator.share &&
    typeof File !== "undefined"
  ) {
    const file = new File([blob], "mirror-play-score.png", {
      type: "image/png",
    });
    try {
      await navigator.share({
        title: "My Mirror Play Score",
        text: "Check out my conversation score!",
        files: [file],
      });
      return;
    } catch {}
  }

  const link = document.createElement("a");
  link.href = uri;
  link.download = "mirror-play-score.png";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
