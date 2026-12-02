import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Life Hub — suas metas no seu tempo" },
      {
        name: "description",
        content: "Metas por área da vida, hábitos com sequência, diário e lembretes.",
      },
      { property: "og:title", content: "Life Hub — suas metas no seu tempo" },
      {
        property: "og:description",
        content: "Divida cada meta em etapas, marque o que já fez e veja quanto falta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/planner", replace: true });
  },
});
