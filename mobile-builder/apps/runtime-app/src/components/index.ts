import { register } from "../engine/registry";
import { BackupCard, ProfileCard, SectionHeader, SettingRow } from "./account/Account";
import { Badge } from "./content/Badge";
import { IconNode } from "./content/IconNode";
import { ImageNode } from "./content/ImageNode";
import { TextNode } from "./content/TextNode";
import { AreaChart } from "./chart/AreaChart";
import { BarChart } from "./chart/BarChart";
import { DonutChart } from "./chart/DonutChart";
import { StatCard } from "./chart/StatCard";
import { Card } from "./data/Card";
import { Form } from "./data/Form";
import { ListNode } from "./data/ListNode";
import { Table } from "./data/Table";
import { EmptyState, Loading } from "./feedback/Feedback";
import { Button } from "./input/Button";
import { Input } from "./input/Input";
import { Select } from "./input/Select";
import { SwitchNode } from "./input/SwitchNode";
import { Grid } from "./layout/Grid";
import { Row } from "./layout/Row";
import { Scroll } from "./layout/Scroll";
import { Divider, Spacer } from "./layout/Spacer";
import { Stack } from "./layout/Stack";
import { AudioNode } from "./embed/AudioNode";
import { VideoNode } from "./embed/VideoNode";
import { WebViewNode } from "./embed/WebViewNode";
import { ImagePickerNode } from "./media/ImagePickerNode";
import { ScanQr } from "./media/ScanQr";
import { VoiceInput } from "./media/VoiceInput";

export function registerComponents() {
  register("stack", Stack);
  register("row", Row);
  register("grid", Grid);
  register("scroll", Scroll);
  register("spacer", Spacer);
  register("divider", Divider);

  register("text", TextNode);
  register("image", ImageNode);
  register("icon", IconNode);
  register("badge", Badge);
  register("sectionHeader", SectionHeader);
  register("settingRow", SettingRow);
  register("profileCard", ProfileCard);
  register("backupCard", BackupCard);

  register("button", Button);
  register("input", Input);
  register("switch", SwitchNode);
  register("select", Select);

  register("list", ListNode);
  register("card", Card);
  register("table", Table);
  register("form", Form);

  register("statCard", StatCard);
  register("donutChart", DonutChart);
  register("areaChart", AreaChart);
  register("barChart", BarChart);

  register("video", VideoNode);
  register("audio", AudioNode);
  register("webview", WebViewNode);

  register("loading", Loading);
  register("emptyState", EmptyState);

  register("imagePicker", ImagePickerNode);
  register("scanQr", ScanQr);
  register("voiceInput", VoiceInput);
}
