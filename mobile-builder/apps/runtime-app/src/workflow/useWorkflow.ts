import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../account/AuthProvider";
import { useMutations, useStore } from "../data/DataProvider";
import { send } from "../data/http";
import { toast, useRunAction } from "../engine/actions";
import { useForm } from "../engine/form";
import { TABS_ROUTE, useAppSchema } from "../engine/schemaContext";
import type { Action, NodeCtx, Row } from "../types";
import { runWorkflow, type Host, type Outcome, type RunMode, type Workflow } from "./engine";
import { useAppFlow, useScreenFlow } from "./WorkflowProvider";

/** Runs a workflow from a button or a field, with the phone's own pop-ups, navigation and storage. */
export function useWorkflow() {
  const schema = useAppSchema();
  const nav = useNavigation<any>();
  const form = useForm();
  const store = useStore();
  const mutate = useMutations();
  const auth = useAuth();
  const app = useAppFlow();
  const screen = useScreenFlow();
  const runAction = useRunAction();
  const tabs = schema.app.navigation?.type === "tabs" ? new Set(schema.app.navigation.tabs) : null;

  return async (wf: Workflow, ctx: NodeCtx, mode: RunMode = "press", formOverride?: Row): Promise<Outcome> => {
    const scope = {
      form: { ...(form?.values ?? ctx.form ?? {}), ...(formOverride ?? {}) },
      item: ctx.item,
      params: ctx.params,
      user: auth.user,
      app: app.values,
      vars: screen.vars,
    };
    const host: Host = {
      http: (call) => send(call),
      message: async (style, title, text) => {
        if (style === "toast") return toast(text);
        await app.message(style, title, text);
      },
      confirm: (title, text, okLabel) => app.confirm(title, text, okLabel),
      setForm: (name, value) => form?.set(name, value),
      setApp: (name, value) => app.setValue(name, value),
      clearForm: () => form?.reset(),
      navigate: (s, params) => (tabs?.has(s) ? nav.navigate(TABS_ROUTE, { screen: s, params }) : nav.navigate(s, params)),
      goBack: () => (nav.canGoBack() ? nav.goBack() : undefined),
      refresh: () => store.bump(),
      runAction: (a, sc) => runAction(a as Action, { item: sc.item, params: sc.params, form: sc.form }),
      record: (op, source, id, values) => mutate(op === "delete" ? "remove" : op, source, { id, values }),
    };
    const loading = mode === "press" && wf.loading === "modal";
    if (loading) app.loading(wf.loadingText || "Please wait…");
    try {
      const out = await runWorkflow(wf, schema.api, scope, host, mode);
      if (out.fieldErrors) screen.setErrors(out.fieldErrors);
      return out;
    } finally {
      if (loading) app.loading(null);
    }
  };
}
