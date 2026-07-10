// Notifikasi: daftar (REST) + stream real-time (SSE) dengan header Bearer.
// Memakai react-native-sse (EventSource yang mendukung custom header — beda dari
// EventSource browser). Event bernama "notification" (lihat NotificationBus BE).
// onOpen → re-fetch daftar (reconcile event yang lewat saat disconnect).
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import EventSource from "react-native-sse";
import { api, API_BASE, getAuthToken } from "./api";
import { useSession } from "./session";

export type NotificationItem = {
  id: number;
  category: string; // TRANSFER_IN | TRANSFER_OUT | ACCOUNT | SECURITY | WELCOME
  title: string;
  body: string | null;
  refId: string | null;
  read: boolean;
  createdAt: string;
};

type NotificationList = { items: NotificationItem[]; unreadCount: number };

type Ctx = {
  items: NotificationItem[];
  unreadCount: number;
  refresh: () => Promise<void>;
  markAllRead: () => Promise<void>;
};

const NotificationsContext = createContext<Ctx | undefined>(undefined);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { token } = useSession();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const esRef = useRef<EventSource<"notification"> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await api<NotificationList>("GET", "/api/notifications");
      setItems(list.items);
      setUnreadCount(list.unreadCount);
    } catch {
      /* diamkan; badge tetap nilai terakhir */
    }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await api<number>("POST", "/api/notifications/read");
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      /* abaikan */
    }
  }, []);

  // Buka/tutup stream mengikuti keberadaan token (login/logout).
  useEffect(() => {
    if (!token) {
      setItems([]);
      setUnreadCount(0);
      esRef.current?.close();
      esRef.current = null;
      return;
    }

    refresh();

    const es = new EventSource<"notification">(`${API_BASE}/api/notifications/stream`, {
      headers: { Authorization: `Bearer ${getAuthToken()}` },
      // react-native-sse: pooling interval reconnect default sudah ada.
    });
    esRef.current = es;

    es.addEventListener("open", () => {
      // Reconcile: event yang lewat selama disconnect ikut ke-load.
      refresh();
    });

    es.addEventListener("notification", (event: any) => {
      if (!event?.data) return;
      try {
        const n = JSON.parse(event.data) as NotificationItem;
        setItems((prev) => (prev.some((p) => p.id === n.id) ? prev : [n, ...prev]));
        if (!n.read) setUnreadCount((c) => c + 1);
      } catch {
        /* skip frame rusak */
      }
    });

    return () => {
      es.removeAllEventListeners();
      es.close();
      esRef.current = null;
    };
  }, [token, refresh]);

  return (
    <NotificationsContext.Provider value={{ items, unreadCount, refresh, markAllRead }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications(): Ctx {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications harus dipakai di dalam <NotificationsProvider>");
  return ctx;
}
