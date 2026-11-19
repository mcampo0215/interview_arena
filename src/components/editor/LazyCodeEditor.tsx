"use client";

import dynamic from "next/dynamic";
import { EditorSkeleton } from "./EditorSkeleton";

/** Monaco touches browser globals, so it is only ever loaded on the client. */
export const LazyCodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => <EditorSkeleton />,
});
