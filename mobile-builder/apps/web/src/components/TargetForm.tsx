"use client";

import { useState } from "react";
import { ANDROID_VERSIONS, EXPO_SDKS, PLAY_MIN_TARGET_SDK, TargetConfig, androidLabel, type ExpoSdkId } from "@builder/models";

type Props = { value: TargetConfig; available: string[]; onSave: (t: TargetConfig) => Promise<void> };

export function TargetForm({ value, available, onSave }: Props) {
  const [t, setT] = useState<TargetConfig>(value);
  const [busy, setBusy] = useState(false);
  const parsed = TargetConfig.safeParse(t);
  const sdk = EXPO_SDKS[t.expoSdk];
  const setAndroid = (k: keyof TargetConfig["android"], v: number) => setT({ ...t, android: { ...t.android, [k]: v } });

  const apiSelect = (k: keyof TargetConfig["android"], min: number) => (
    <select value={t.android[k]} onChange={(e) => setAndroid(k, Number(e.target.value))}>
      {ANDROID_VERSIONS.filter((v) => v.api >= min).map((v) => (
        <option key={v.api} value={v.api}>
          {androidLabel(v.api)}
          {v.name ? `, ${v.name}` : ""}
        </option>
      ))}
    </select>
  );

  return (
    <div className="grid" style={{ gap: 20, maxWidth: 760 }}>
      <div className="form-grid">
        <label>
          Devices
          <select value={t.deviceType} onChange={(e) => setT({ ...t, deviceType: e.target.value as TargetConfig["deviceType"] })}>
            <option value="both">Phone and tablet</option>
            <option value="phone">Phone only, portrait</option>
            <option value="tablet">Tablet</option>
          </select>
        </label>
        <label>
          Orientation
          <select value={t.orientation} onChange={(e) => setT({ ...t, orientation: e.target.value as TargetConfig["orientation"] })}>
            <option value="default">Follow the device</option>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
        <label>
          Expo SDK
          <select value={t.expoSdk} onChange={(e) => setT({ ...t, expoSdk: e.target.value as ExpoSdkId })}>
            {Object.entries(EXPO_SDKS).map(([id, info]) => (
              <option key={id} value={id} disabled={!available.includes(id)}>
                SDK {id}, React Native {info.rn}
                {available.includes(id) ? "" : " (not enabled)"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-grid">
        <label>
          Oldest Android supported
          {apiSelect("minSdk", sdk.minAndroidApi)}
          <span className="field-help">Phones older than this cannot install the app.</span>
        </label>
        <label>
          Target Android
          {apiSelect("targetSdk", t.android.minSdk)}
          <span className="field-help">Google Play requires API {PLAY_MIN_TARGET_SDK} or higher.</span>
        </label>
        <label>
          Compile with
          {apiSelect("compileSdk", sdk.compileSdk)}
          <span className="field-help">SDK {t.expoSdk} needs API {sdk.compileSdk} or higher.</span>
        </label>
      </div>
      {!parsed.success ? (
        <div className="alert error">{parsed.error.issues.map((i) => i.message).join(". ")}</div>
      ) : t.android.targetSdk < PLAY_MIN_TARGET_SDK ? (
        <div className="alert warn">Google Play will reject this build: target Android is below API {PLAY_MIN_TARGET_SDK}. It still works for testing.</div>
      ) : null}
      <div>
        <button
          disabled={!parsed.success || busy}
          onClick={async () => {
            setBusy(true);
            await onSave(t).finally(() => setBusy(false));
          }}
        >
          Save device settings
        </button>
      </div>
    </div>
  );
}
