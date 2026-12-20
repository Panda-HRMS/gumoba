import type { ComponentType } from "react";
import type { NodeProps } from "../types";

const registry = new Map<string, ComponentType<NodeProps>>();

export function register(type: string, component: ComponentType<NodeProps>) {
  registry.set(type, component);
}

export const lookup = (type: string) => registry.get(type);
