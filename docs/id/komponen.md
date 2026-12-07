# Menambah komponen

Ada lima file yang perlu disentuh: tiga untuk aplikasi, dua untuk builder visual di web.

## 1. Katalog — `packages/schema/src/catalog.ts`

```ts
rating: { category: "input", label: "Rating" },
// needsSource: true  → wajib punya "source"
// container: true    → boleh punya "children"
// permissions: ["CAMERA"] → izin Android otomatis
```

Katalog dipakai oleh validator, perhitungan izin, dan palet di web.

## 2. Komponen RN — `apps/runtime-app/src/components/<kategori>/Rating.tsx`

```tsx
import { Pressable, Text, View } from "react-native";
import { useField } from "../../engine/form";
import { useTheme } from "../../theme";
import type { NodeProps } from "../../types";

export function Rating({ node }: NodeProps) {
  const t = useTheme();
  const field = useField(node.props?.name);
  const value = Number(field.value ?? 0);
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => field.set(n)}>
          <Text style={{ fontSize: 24, color: n <= value ? t.primary : t.muted }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}
```

## 3. Daftarkan — `apps/runtime-app/src/components/index.ts`

```ts
register("rating", Rating);
```

## 4. Builder web — `apps/web/src/builder/meta.ts`

Tambahkan entri di `META`: ikon palet, deskripsi singkat, isian di panel Properti, dan bentuk awal saat ditarik ke preview.

```ts
rating: {
  icon: "icon",
  desc: "Bintang 1–5",
  fields: [txt("name", "Nama field"), txt("label", "Label")],
  make: () => ({ type: "rating", props: { name: "nilai" } }),
},
```

## 5. Tampilan preview — `apps/web/src/builder/Preview.tsx`

Tambahkan `case "rating":` di fungsi `Body`. Isinya HTML yang meniru tampilan komponen di HP. Tanpa langkah ini komponen tetap bisa dipakai, hanya tidak tampil di preview.

## Alat bantu yang tersedia

| Import | Fungsi |
|---|---|
| `Children`, `RenderNode` (`engine/Render`) | Render anak atau node lain |
| `useSource(id)` (`data/DataProvider`) | Baris data `{ rows, loading, error }` |
| `useRunAction()` (`engine/actions`) | Jalankan `node.onPress` |
| `useField(name)` (`engine/form`) | Nilai field di dalam `form` |
| `bind(value, ctx)` (`engine/bind`) | Resolusi `$item.x`, `$params.x`, `$form.x` |
| `aggregate`, `groupBy`, `filterRows` | Olah data untuk grafik |
| `useTheme()`, `useDevice()` | Warna tema, deteksi tablet |

Butuh paket native baru? Pasang dengan `npx expo install <paket>` di `apps/runtime-app` agar versinya cocok dengan SDK 58. Setelah itu jalankan `npx expo-doctor`.

## Komponen bawaan

| Kategori | Tipe |
|---|---|
| layout | stack, row, grid, scroll, spacer, divider |
| content | text, image, icon, badge |
| input | button, input, switch, select |
| data | list, card, table, form |
| chart | statCard, donutChart, areaChart, barChart |
| feedback | loading, emptyState |
| media | imagePicker, scanQr, voiceInput |

Prop grafik (semua mendukung `where: { field: nilai }`):

| Tipe | Prop |
|---|---|
| statCard | `field`, `aggregate` (sum/count/avg/max/min), `format` (currency/percent), `gradient` |
| donutChart | `labelField`, `valueField`, `centerLabel` |
| areaChart | `xField`, `yField`, `cumulative`, `lastDays`, `signField` + `negativeWhen`, `dateBucket` |
| barChart | `labelField`, `valueField`, `seriesField`, `seriesColors`, `dateBucket` (day/month) |

## Ukuran, jarak, dan tampilan

Panel **Size**, **Spacing**, dan **Appearance** di inspector menulis ke `node.style` dengan nama properti React Native (`width`, `height`, `minHeight`, `flex`, `alignSelf`, `paddingHorizontal`, `paddingVertical`, `marginTop`, `marginBottom`, `backgroundColor`, `borderRadius`, `borderWidth`, `borderColor`, `opacity`). Komponen baru cukup meneruskan `node.style` ke elemen terluarnya. Lebar kolom di dalam **Columns** diatur lewat `props.span`.
