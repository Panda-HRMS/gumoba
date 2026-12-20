import type { ApiLibrary, Workflow } from "./workflow/engine";

export type Row = Record<string, any>;

export type Action =
  | { action: "navigate"; screen: string; params?: Row }
  | { action: "goBack" }
  | { action: "createRecord"; source: string; values?: Row; goBackAfter?: boolean }
  | { action: "updateRecord"; source: string; id: string; values?: Row }
  | { action: "deleteRecord"; source: string; id: string; confirm?: boolean }
  | {
      action: "request";
      source: string;
      method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
      path?: string;
      values?: Row;
      successMessage?: string;
      refresh?: boolean;
      goBackAfter?: boolean;
    }
  | { action: "signIn"; provider?: "google" }
  | { action: "signOut" }
  | { action: "backupNow" }
  | { action: "restoreBackup" }
  | { action: "showToast"; message: string }
  | { action: "openUrl"; url: string }
  | { action: "notify"; title: string; body: string };

export type Node = {
  type: string;
  id?: string;
  props?: Row;
  style?: Row;
  children?: Node[];
  item?: Node;
  source?: string;
  onPress?: Action;
  workflow?: Workflow;
  onCheck?: Workflow;
};

export type Field = { name: string; type: "text" | "number" | "boolean" | "date" | "image"; required?: boolean };

export type DataSource = {
  id: string;
  provider: "sqlite" | "rest" | "supabase" | "firebase" | "platform";
  collection?: string;
  fields?: Field[];
  url?: string;
  responsePath?: string;
  api?: ApiConfig;
  seed?: Row[];
};

export type Endpoint = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; path?: string; responsePath?: string; bodyWrap?: string };

export type ApiConfig = {
  headers?: Record<string, string>;
  query?: Record<string, string>;
  idField?: string;
  timeoutSeconds?: number;
  retries?: number;
  list?: Endpoint;
  create?: Endpoint;
  update?: Endpoint;
  remove?: Endpoint;
};

export type Theme = {
  primary?: string;
  background?: string;
  surface?: string;
  text?: string;
  muted?: string;
  radius?: number;
  mode?: "light" | "dark" | "auto";
};

export type Screen = { id: string; title: string; icon?: string; root: Node };

export type AppSchema = {
  schemaVersion: 2;
  app: {
    name: string;
    initialScreen: string;
    theme?: Theme;
    navigation?: { type: "stack" | "tabs"; tabs?: string[]; centerButton?: { icon: string; label?: string; onPress: Action } };
    auth?: { google?: { enabled: boolean; webClientId: string; iosClientId?: string }; required?: boolean };
    backup?: { googleDrive?: boolean; daily?: boolean };
  };
  api?: ApiLibrary;
  dataSources: DataSource[];
  screens: Screen[];
};

export type NodeCtx = { item?: Row; params: Row; form?: Row };
export type NodeProps = { node: Node; ctx: NodeCtx };
