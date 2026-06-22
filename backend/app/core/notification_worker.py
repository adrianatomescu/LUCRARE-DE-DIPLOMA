"""Worker asyncio pornit la startup care ascultă canalul Redis `notifications`.

Când backend-ul publică un mesaj (la rezolvarea unei alerte asociate unui cont
bancar), worker-ul actualizează statusul notificării corespunzătoare în DB:
PENDING → SENT, setând `sent_at`.

Operațiile pe baza de date sunt sincrone (SQLAlchemy) — le rulăm într-un thread
separat (`asyncio.to_thread`) ca să nu blocăm event loop-ul în timp ce se
procesează un mesaj; altfel bucla `pubsub.listen()` nu mai poate prelua mesajele
următoare cât timp coroutine-ul e ocupat cu I/O sincron pe DB.
"""
import asyncio
import json
from datetime import datetime

from app.core.redis_client import get_redis_client, NOTIFICATIONS_CHANNEL
from app.db.database import SessionLocal
from app.models.notification import Notification, NotificationStatus


def _mark_sent(notification_id, alert_id):
    db = SessionLocal()
    try:
        q = db.query(Notification).filter(Notification.status == NotificationStatus.PENDING)
        if notification_id:
            q = q.filter(Notification.id == notification_id)
        elif alert_id:
            q = q.filter(Notification.alert_id == alert_id)
        else:
            return
        for notif in q.all():
            notif.status = NotificationStatus.SENT
            notif.sent_at = datetime.utcnow()
        db.commit()
    except Exception as e:
        print(f"Notification worker DB error: {e}")
        db.rollback()
    finally:
        db.close()


async def _listen_once():
    """O singură rundă de subscribe + listen. Se reapelează la deconectare."""
    redis_client = get_redis_client()
    if redis_client is None:
        return False

    pubsub = redis_client.pubsub()
    await pubsub.subscribe(NOTIFICATIONS_CHANNEL)
    print(f"✓ Notification worker subscribed to '{NOTIFICATIONS_CHANNEL}'")

    try:
        async for message in pubsub.listen():
            if message.get("type") != "message":
                continue
            try:
                data = json.loads(message["data"])
            except (ValueError, TypeError):
                continue

            await asyncio.to_thread(_mark_sent, data.get("notification_id"), data.get("alert_id"))
    finally:
        try:
            await pubsub.unsubscribe(NOTIFICATIONS_CHANNEL)
            await pubsub.aclose()
        except Exception:
            pass
    return True


async def notification_worker():
    if get_redis_client() is None:
        print("⚠ Notification worker not started (Redis unavailable)")
        return

    while True:
        try:
            await _listen_once()
        except asyncio.CancelledError:
            raise
        except Exception as e:
            print(f"⚠ Notification worker disconnected ({e}); reconectare în 3s...")
        await asyncio.sleep(3)
