import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/account/AuthProvider";
import { BackupProvider } from "./src/account/BackupProvider";
import { SignInGate } from "./src/account/SignInGate";
import { registerComponents } from "./src/components";
import { DataProvider } from "./src/data/DataProvider";
import { useSchema } from "./src/hooks/useSchema";
import { Navigator } from "./src/screens/Navigator";
import { ThemeProvider } from "./src/theme";
import { AppWorkflowProvider } from "./src/workflow/WorkflowProvider";

registerComponents();
SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function App() {
  const { schema, ready, slug } = useSchema();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider theme={schema.app.theme}>
        <AuthProvider schema={schema}>
          <DataProvider schema={schema} slug={slug}>
            <BackupProvider schema={schema} slug={slug}>
              <AppWorkflowProvider slug={slug}>
                <StatusBar style="auto" />
                <SignInGate schema={schema}>
                  <Navigator schema={schema} />
                </SignInGate>
              </AppWorkflowProvider>
            </BackupProvider>
          </DataProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
