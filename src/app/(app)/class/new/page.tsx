import type { Metadata } from "next";
import { ClassCreate } from "@/components/ClassCreate";
import { PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Classroom" };

export default function NewClass() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Classroom" sub="Give your students a set of questions and see how they do. They do not need accounts." />
      <ClassCreate />
    </div>
  );
}
