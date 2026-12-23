import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth";
import { BY_ID } from "@/lib/bank";
import { getClass } from "@/lib/classroom";
import { isClassCode } from "@/lib/classroom-core";
import { ClassJoin } from "@/components/ClassJoin";

export const metadata: Metadata = { title: "Class practice", robots: { index: false, follow: false } };

export default async function ClassPage({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const cls = isClassCode(code) ? getClass(code) : null;
  if (!cls) notFound();
  const user = await getUser();
  const items = cls.ids.filter((id) => BY_ID.has(id)).map((id) => ({ id, difficulty: BY_ID.get(id)!.difficulty, section: BY_ID.get(id)!.section }));
  if (!items.length) notFound();
  return <ClassJoin code={code} title={cls.title} items={items} signedIn={!!user} defaultName={user ? user.name.split(" ")[0] : ""} />;
}
