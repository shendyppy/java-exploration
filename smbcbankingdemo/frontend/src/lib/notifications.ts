import { api } from "./api";

export type NotificationItem = {
  id: number;
  category: string; // TRANSFER_IN | TRANSFER_OUT | ACCOUNT | SECURITY | WELCOME
  title: string;
  body: string | null;
  refId: string | null;
  read: boolean;
  createdAt: string; // ISO
};

export type NotificationList = { items: NotificationItem[]; unreadCount: number };

export function fetchNotifications(): Promise<NotificationList> {
  return api<NotificationList>("GET", "/api/notifications");
}

export function markNotificationsRead(): Promise<number> {
  return api<number>("POST", "/api/notifications/read");
}
