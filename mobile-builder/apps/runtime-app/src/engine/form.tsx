import { createContext, useContext } from "react";
import type { Row } from "../types";

type FormApi = { values: Row; set(name: string, value: unknown): void; reset(): void; busy?: boolean; setBusy?(b: boolean): void };

export const FormContext = createContext<FormApi | null>(null);

export function useField(name?: string) {
  const form = useContext(FormContext);
  return {
    value: name && form ? form.values[name] : undefined,
    set: (v: unknown) => {
      if (name) form?.set(name, v);
    },
    inForm: Boolean(form),
  };
}

export const useForm = () => useContext(FormContext);
