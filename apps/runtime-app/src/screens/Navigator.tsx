import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DarkTheme, DefaultTheme, NavigationContainer, useRoute } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useRunAction } from "../engine/actions";
import { SchemaContext, TABS_ROUTE, useAppSchema } from "../engine/schemaContext";
import { useTheme } from "../theme";
import type { AppSchema } from "../types";
import { ScreenView } from "./ScreenView";

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function SchemaScreen() {
  const route = useRoute();
  const schema = useAppSchema();
  const screen = schema.screens.find((s) => s.id === route.name);
  if (!screen) return null;
  return <ScreenView screen={screen} params={route.params as Record<string, unknown> | undefined} />;
}

const CENTER = "__center";
const Empty = () => null;

/** The raised round button in the middle of the tab bar. */
function CenterButton() {
  const t = useTheme();
  const schema = useAppSchema();
  const run = useRunAction();
  const cb = schema.app.navigation!.centerButton!;
  return (
    <View style={{ flex: 1, alignItems: "center" }} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={cb.label ?? "Add"}
        onPress={() => run(cb.onPress, { params: {} })}
        style={({ pressed }) => ({
          width: 64,
          height: 64,
          borderRadius: 32,
          marginTop: -26,
          backgroundColor: t.primary,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 4,
          borderColor: t.surface,
          elevation: 6,
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          transform: [{ scale: pressed ? 0.95 : 1 }],
        })}
      >
        <Ionicons name={cb.icon as keyof typeof Ionicons.glyphMap} size={30} color="#fff" />
      </Pressable>
      {cb.label ? <Text style={{ color: t.muted, fontSize: 11, marginTop: 2 }}>{cb.label}</Text> : null}
    </View>
  );
}

function TabsHost() {
  const t = useTheme();
  const schema = useAppSchema();
  const tabs = (schema.app.navigation?.tabs ?? []).map((id) => schema.screens.find((s) => s.id === id)).filter((s) => s !== undefined);
  const initial = tabs.some((s) => s.id === schema.app.initialScreen) ? schema.app.initialScreen : tabs[0]?.id;
  const center = schema.app.navigation?.centerButton;
  const half = Math.ceil(tabs.length / 2);
  const tab = (s: (typeof tabs)[number]) => (
    <Tabs.Screen
      key={s.id}
      name={s.id}
      component={SchemaScreen}
      options={{
        title: s.title,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={(s.icon ?? "ellipse-outline") as keyof typeof Ionicons.glyphMap} color={color} size={size} />
        ),
      }}
    />
  );
  return (
    <Tabs.Navigator
      initialRouteName={initial}
      screenOptions={{ tabBarActiveTintColor: t.primary, headerStyle: { backgroundColor: t.surface }, headerTintColor: t.text }}
    >
      {center ? tabs.slice(0, half).map(tab) : tabs.map(tab)}
      {center ? (
        <Tabs.Screen
          name={CENTER}
          component={Empty}
          options={{ title: "", tabBarButton: () => <CenterButton /> }}
          listeners={{ tabPress: (e) => e.preventDefault() }}
        />
      ) : null}
      {center ? tabs.slice(half).map(tab) : null}
    </Tabs.Navigator>
  );
}

export function Navigator({ schema }: { schema: AppSchema }) {
  const t = useTheme();
  const dark = useColorScheme() === "dark" && schema.app.theme?.mode !== "light";
  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: t.primary, background: t.background, card: t.surface, text: t.text, border: t.border },
  };
  const tabs = schema.app.navigation?.type === "tabs" ? new Set(schema.app.navigation.tabs) : null;
  const rest = schema.screens.filter((s) => !tabs?.has(s.id));

  return (
    <SchemaContext.Provider value={schema}>
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          initialRouteName={tabs ? TABS_ROUTE : schema.app.initialScreen}
          screenOptions={{ headerStyle: { backgroundColor: t.surface }, headerTintColor: t.text }}
        >
          {tabs ? <Stack.Screen name={TABS_ROUTE} component={TabsHost} options={{ headerShown: false }} /> : null}
          {rest.map((s) => (
            <Stack.Screen key={s.id} name={s.id} component={SchemaScreen} options={{ title: s.title }} />
          ))}
        </Stack.Navigator>
      </NavigationContainer>
    </SchemaContext.Provider>
  );
}
