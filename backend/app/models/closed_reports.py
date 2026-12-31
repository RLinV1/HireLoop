'''
which students' batch tabs found a job closed on its hiring system, so one
student's report never closes a shared job for everyone
ex: applicant 7's tab said job 3 is closed on 2026-12-31
'''
import datetime
import uuid

from sqlalchemy import DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Closed_Report(Base):
    '''
    One row per (job, applicant) whose batch tab found the job closed
    (finish outcome "closed"). The posting closes only once
    CLOSED_REPORTS different students have reported it
    (auto_apply/queries.py, close_posting). Goes with the job and the
    applicant.
    '''
    __tablename__ = "closed_reports"
    job_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("job_postings.id", ondelete="CASCADE"), primary_key=True)
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True, index=True)
    reported_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now())
