"""Daily schedules follow the agent's chosen time zone."""
from datetime import datetime, time, timezone
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, Field, model_validator


class Schedule(BaseModel):
    mode: Literal["manual", "daily"] = "manual"
    time: str = Field(default="10:00", pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")
    zone: str = Field(default="UTC", min_length=1, max_length=100)
    task: str = Field(default="", max_length=24000)

    @model_validator(mode="after")
    def valid_daily(self):
        if self.mode == "daily":
            try:
                ZoneInfo(self.zone)
            except (ValueError, ZoneInfoNotFoundError):
                raise ValueError("Choose a valid IANA time zone, such as Asia/Kolkata.") from None
            if not self.task.strip():
                raise ValueError("Enter the task to run on this schedule.")
        return self

    def saved(self):
        return {**self.model_dump(), "saved_at": datetime.now(timezone.utc).isoformat()}


def due_date(schedule, now):
    if not schedule or schedule.get("mode") != "daily":
        return None
    zone = ZoneInfo(schedule["zone"])
    local_date = now.astimezone(zone).date()
    due = datetime.combine(local_date, time.fromisoformat(schedule["time"]), zone)
    if datetime.fromisoformat(schedule["saved_at"]) <= due <= now:
        return local_date.isoformat()
    return None
