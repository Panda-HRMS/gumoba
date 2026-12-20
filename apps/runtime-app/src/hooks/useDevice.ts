import { useWindowDimensions } from "react-native";

export const TABLET_BREAKPOINT_DP = 600;

export function useDevice() {
  const { width, height } = useWindowDimensions();
  const isTablet = Math.min(width, height) >= TABLET_BREAKPOINT_DP;
  return { width, height, isTablet, isLandscape: width > height };
}
