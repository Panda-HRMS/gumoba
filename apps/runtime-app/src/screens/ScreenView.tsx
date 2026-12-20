import { ScrollView } from "react-native";
import { RenderNode } from "../engine/Render";
import { useDevice } from "../hooks/useDevice";
import { useTheme } from "../theme";
import type { Screen } from "../types";
import { ScreenWorkflowProvider } from "../workflow/WorkflowProvider";

export function ScreenView({ screen, params }: { screen: Screen; params?: Record<string, unknown> }) {
  const t = useTheme();
  const { isTablet } = useDevice();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.background }}
      contentContainerStyle={{ padding: isTablet ? 24 : 16, paddingBottom: 40, width: "100%", maxWidth: isTablet ? 1100 : undefined, alignSelf: "center" }}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenWorkflowProvider>
        <RenderNode node={screen.root} ctx={{ params: params ?? {} }} />
      </ScreenWorkflowProvider>
    </ScrollView>
  );
}
