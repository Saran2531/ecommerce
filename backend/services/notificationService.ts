import { store, StoredNotification } from '../config/db.ts';

export function pushNotification(
  userId: string,
  title: string,
  message: string,
  type: StoredNotification['type'] = 'order'
) {
  const notification: StoredNotification = {
    _id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    user: userId,
    title,
    message,
    type,
    isRead: false,
    createdAt: new Date().toISOString()
  };

  store.db.notifications.unshift(notification);
  store.save();

  // Dispatch transactional email log (or SMTP if configured in production)
  const recipient = store.db.users.find((u) => u._id === userId);
  if (recipient) {
    console.log(`[Email Service -> ${recipient.email}] ${title}: ${message}`);
  }

  return notification;
}
