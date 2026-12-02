import type { Metadata } from "next";
import MajorSimulator from "@/components/major/MajorSimulator";
import type { MajorData } from "@/lib/major/data";
import raw from "@/data/major/pgl-2026-singapore.json";
import pickemsRaw from "@/data/major/pickems.json";
import type { PickemsFile } from "@/lib/major/pickems";

const data = raw as unknown as MajorData;
const pickems = pickemsRaw as unknown as PickemsFile;

export const metadata: Metadata = {
  title: `${data.event.name} Pick'em Simulator — CS2 Arcade`,
  description: "Click through the Swiss stages and playoffs of the CS2 Major, with Elo-based odds and recommended Pick'em picks.",
};

export default function MajorPage() {
  return <MajorSimulator data={data} pickems={pickems} />;
}
