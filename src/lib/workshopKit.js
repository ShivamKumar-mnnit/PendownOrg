import { useEffect } from "react";

// Shared by the workshop pages (/junior, /colleges, /government-exams): colours, the
// display font and small helpers. The components are in components/WorkshopKit.jsx.

/** Each colour is a hue used for a card's tint, border and sticker. */
export const C = { pink: "#ff5d8f", orange: "#ff9f1c", yellow: "#f7c600", green: "#2ec27e", teal: "#14b8c4", blue: "#3b82f6", purple: "#8b5cf6", red: "#ef4444" };
export const HUES = Object.values(C);

export const tint = (c) => ({ "--c": c });
export const scrollToForm = () => document.getElementById("book-workshop")?.scrollIntoView({ behavior: "smooth", block: "start" });

/** Loads the rounded display font for the workshop pages only. */
export function useKitFont() {
  useEffect(() => {
    const id = "jr-font";
    if (document.getElementById(id)) return;
    const l = document.createElement("link");
    l.id = id;
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap";
    document.head.appendChild(l);
  }, []);
}
