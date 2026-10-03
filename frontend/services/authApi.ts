import { apiClient } from "./apiClient";
import type { PhysiqueScan } from "@/types/types";
import { createPerfTimer } from "@/utils/perfTimer";

interface RefreshResponse {
  success: boolean;
  message: string;
  user: {
    id: number;
    username: string;
  };
  accessToken: string;
  refreshToken: string;
}

interface AccountResponse {
  success: boolean;
  message: string;
  user: {
    id: number;
    username: string;
    email: string;
  };
  accessToken: string;
  refreshToken: string;
}

interface UploadResponse {
  success: boolean;
  message: string;
  image?: {
    name: string;
    size: number;
    type: string;
  };
}

type DeviceInfo = {
  brand: string | null;
  modelName: string | null;
  osName: string | null;
  osVersion: string | null;
};

export const createAccountRequest = (
  username: string,
  email: string,
  password: string,
  deviceInfo: DeviceInfo,
): Promise<AccountResponse> =>
  apiClient.post("/auth/register", { username, email, password, deviceInfo });

export const loginRequest = (
  email: string,
  password: string,
  deviceInfo: DeviceInfo,
): Promise<AccountResponse> =>
  apiClient.post("/auth/login", { email, password, deviceInfo });

export const logoutRequest = (refreshToken: string) =>
  apiClient.post("/auth/logout", { refreshToken });

export const refreshTokenRequest = (
  refreshToken: string,
  deviceInfo: DeviceInfo,
): Promise<RefreshResponse> =>
  apiClient.post("/auth/refresh", { refreshToken, deviceInfo });

export const uploadImage = async (
  uri: string,
): Promise<{ status: number } & UploadResponse> => {
  const localResponse = await fetch(uri);
  const blob = await localResponse.blob();
  const imageBlob = blob.type ? blob : new Blob([blob], { type: "image/jpeg" });

  const formData = new FormData();
  formData.append("image", imageBlob, "photo.jpg");

  return apiClient.upload("/scan/upload", formData);
};

interface ScanResponse {
  success: boolean;
  message?: string;
  data?: PhysiqueScan;
  issues?: string[];
}

interface ScanImages {
  front: string;
  rightSide: string;
  leftSide: string;
  back: string;
}

async function uriToBlob(uri: string): Promise<Blob> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return blob.type ? blob : new Blob([blob], { type: "image/jpeg" });
}

export const scanPhysique = async (
  images: ScanImages,
): Promise<{ status: number } & ScanResponse> => {
  const scanId = Math.random().toString(36).slice(2, 9);
  const timer = createPerfTimer(scanId);

  const [frontBlob, rightSideBlob, leftSideBlob, backBlob] = await Promise.all([
    uriToBlob(images.front),
    uriToBlob(images.rightSide),
    uriToBlob(images.leftSide),
    uriToBlob(images.back),
  ]);

  const totalBytes =
    frontBlob.size + rightSideBlob.size + leftSideBlob.size + backBlob.size;
  timer.mark("blob prep", {
    frontKB: Math.round(frontBlob.size / 1024),
    rightSideKB: Math.round(rightSideBlob.size / 1024),
    leftSideKB: Math.round(leftSideBlob.size / 1024),
    backKB: Math.round(backBlob.size / 1024),
    totalKB: Math.round(totalBytes / 1024),
  });

  const formData = new FormData();
  formData.append("scan_id", scanId);
  formData.append("image_front", frontBlob, "front.jpg");
  formData.append("image_right_side", rightSideBlob, "right_side.jpg");
  formData.append("image_left_side", leftSideBlob, "left_side.jpg");
  formData.append("image_back", backBlob, "back.jpg");
  timer.mark("formdata build");

  const result = await apiClient.upload<ScanResponse>(
    "/scan/physique",
    formData,
  );
  timer.mark("network + backend");
  timer.done();

  return result;
};
