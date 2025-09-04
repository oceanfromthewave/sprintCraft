import React from "react";

export default function StatusPill({ status }: { status: "TODO" | "IN_PROGRESS" | "DONE" }) {
  const cls = status === "DONE" ? "pill pill--done" : status === "IN_PROGRESS" ? "pill pill--doing" : "pill pill--todo";
  const label = status === "IN_PROGRESS" ? "IN PROGRESS" : status;
  return <span className={cls}>{label}</span>;
}

