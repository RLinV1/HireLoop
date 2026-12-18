import datetime
import time

MIDNIGHT_MARGIN = datetime.timedelta(minutes=2)


def day_safe_now(clock=lambda: datetime.datetime.now(datetime.UTC), sleep=time.sleep) -> datetime.datetime:
    now = clock()
    midnight = datetime.datetime.combine(now.date() + datetime.timedelta(days=1), datetime.time.min, tzinfo=datetime.UTC)
    if midnight - now < MIDNIGHT_MARGIN:
        sleep((midnight - now).total_seconds() + 1)
        now = clock()
    return now.replace(microsecond=0)
