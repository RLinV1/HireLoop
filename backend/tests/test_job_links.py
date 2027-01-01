import uuid

import pytest
from sqlalchemy import text

from app.queries.applications import same_job_where
from app.services.job_links import (
    form_company,
    posting_company,
    posting_name,
    same_page,
)
from app.services.postings import LISTED

U = "04aec27e-888e-47e5-b23f-a1b3da541b02"

SAME = [
    ("https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/2405",
     "https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/fr/sites/CX_1001/job/2405/apply/email?utm_source=x"),
    ("https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/D112",
     "https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/requisitions/preview/D112/?location=x"),
    ("https://careers-acme.icims.com/jobs/13509/data-intern/job", "https://careers-acme.icims.com/jobs/13509/login?mobile=false"),
    ("https://careers.acme.com/jobs/89093?icims=1", "https://careers.acme.com/jobs/89093?lang=en-us"),
    ("https://careers.acme.com/jobs/89093?icims=1", "https://www.careers.acme.com/careers-home/jobs/89093/intern"),
    (f"https://jobs.ashbyhq.com/acme/{U}/application", f"https://jobs.ashbyhq.com/Acme/{U.upper()}"),
    (f"https://jobs.lever.co/acme/{U}", f"https://jobs.lever.co/Acme/{U}/apply?lever-source=x"),
    (f"https://ats.rippling.com/acme/jobs/{U}", f"https://ats.rippling.com/en-GB/acme/jobs/{U}/apply"),
    ("https://apply.workable.com/j/EA27D81554", "https://apply.workable.com/acme/j/EA27D81554/apply/"),
    ("https://jobs.jobvite.com/acme/job/oj2gBfwW", "https://jobs.jobvite.com/careers/acme/job/oj2gBfwW/apply"),
    ("https://jobs.smartrecruiters.com/Acme/3743990017662366-college-aide", "https://jobs.smartrecruiters.com/acme/3743990017662366"),
    ("https://acme.applytojob.com/apply/esxQCRlObT/AMR-Trainee", "https://acme.applytojob.com/apply/jobs/details/esxQCRlObT?x=1"),
    ("https://acme.bamboohr.com/careers/41", "https://acme.bamboohr.com/careers/41/detail"),
    ("https://recruiting.paylocity.com/Recruiting/Jobs/Details/2931/Acme/Intern", "https://recruiting.paylocity.com/recruiting/jobs/Apply/2931"),
    ("https://lifeattiktok.com/search/7724945808713599285", "https://lifeattiktok.com/resume/7724945808713599285/apply"),
    ("https://www.amazon.jobs/en/jobs/10638506/hr-intern", "https://www.amazon.jobs/fr/jobs/10638506"),
    ("https://careers.acme.com/job/Reading-Intern-PA/1461610200/", "https://careers.acme.com/talentcommunity/apply/1461610200/?locale=en_US"),
    ("https://jobs.acme.com/Brand/job/Reading-Intern/1461521400/", "https://jobs.acme.com/job/Reading-Intern-%28New%29/1461521400/?ats=successfactors"),
    ("https://jobs.acme.com/job/petah-tikva/ai-intern/27595/104934256032", "https://jobs.acme.com/en/job/petah-tikva/ai-intern/27595/104934256032"),
    ("https://acme.directapply.one/jobs/view/Data-Intern/Mokena-IL-US/57ebb7f8edd7f2d1b6ff39816c07d75fe15b6245b499364f58215e66/",
     "https://acme.directapply.one/jobs/apply/57ebb7f8edd7f2d1b6ff39816c07d75fe15b6245b499364f58215e66/contact-info"),
    ("https://jobs.acme.com/global/en/job/132906BR", "https://jobs.acme.com/us/en/job/132906BR/Data-Intern"),
    ("https://www.google.com/about/careers/applications/jobs/results/74757914387980998",
     "https://www.google.com/about/careers/applications/jobs/results/74757914387980998-data-intern?q=x"),
]


@pytest.mark.parametrize(("listed", "page"), SAME)
def test_two_links_to_one_posting_have_one_name(listed, page):
    assert posting_name(listed) is not None
    assert posting_name(listed) == posting_name(page)


@pytest.mark.parametrize(("listed", "page"), [
    ("https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/2405",
     "https://other.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/2405"),
    ("https://careers.acme.com/jobs/89093", "https://careers.other.com/jobs/89093"),
    ("https://careers.acme.com/jobs/89093", "https://careers.acme.com/jobs/8909"),
    ("https://jobs.jobvite.com/acme/job/oj2gBfwW", "https://jobs.jobvite.com/acme/job/oj2gBfww"),
    ("https://careers.acme.com/job/Intern/1461610200/", "https://careers.acme.com/jobs/1461610200"),
])
def test_two_postings_never_share_a_name(listed, page):
    assert posting_name(listed) != posting_name(page)


@pytest.mark.parametrize("url", [
    None, "", "https://[bad", "not a link", "https://careers.acme.com/jobs", "https://careers.acme.com/jobs/search",
    "https://jobs.lever.co/acme", "https://acme.applytojob.com/apply", "https://careers.acme.com/job/1/2",
    "https://notlever.co/acme/job", "https://careers.acme.com/blog/2027",
])
def test_a_page_that_names_no_posting_has_no_name(url):
    assert posting_name(url) is None


@pytest.mark.parametrize(("listed", "page", "same"), [
    ("https://careers.ibm.com/en_US/careers/JobDetail?jobId=129114", "https://careers.ibm.com/careers/JobDetail?jobId=129114&utm_source=x", True),
    ("https://careers.ibm.com/en_US/careers/JobDetail?jobId=129114", "https://careers.ibm.com/en_US/careers/JobDetail?jobId=129115", False),
    ("https://careers.ibm.com/en_US/careers/JobDetail?jobId=129114", "https://careers.ibm.com/en_US/careers/JobDetail", False),
    ("https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=1&siteid=2&PageType=JobDetails&jobid=3",
     "https://sjobs.brassring.com/TGnewUI/Search/Home/HomeWithPreLoad?PageType=JobDetails&partnerid=1&siteid=2&jobid=3#x", True),
    ("https://acme.com/careers/data-intern?source=feed", "http://www.acme.com/Careers/data-intern/", True),
    ("https://acme.com/careers/data-intern", "https://acme.com/careers/other-intern", False),
    ("https://acme.com/careers/intern", "https://acme.com/careers/intern?jobId=5", False),
    ("https://[bad", "https://acme.com/careers/intern", False),
])
def test_any_other_link_is_the_same_page_only_with_the_same_job_in_its_query(listed, page, same):
    assert same_page(listed, page) is same


@pytest.mark.anyio
@pytest.mark.parametrize(("listed", "form", "page", "other"), [
    ("https://{t}.example.com/jobs/89093?icims=1", None, "https://{t}.example.com/jobs/89093?lang=en-us", "https://{t}.example.com/jobs/89094"),
    ("https://{t}.example.com/jobs/7?icims=1", "https://careers-{t}.icims.com/jobs/7/login",
     "https://careers-{t}.icims.com/jobs/7/intern/job", "https://careers-{t}.icims.com/jobs/8/intern/job"),
    ("https://{t}.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/2405", None,
     "https://{t}.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/fr/sites/CX_2/job/2405/apply/email",
     "https://{t}.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/240"),
    ("https://{t}.example.com/en_US/careers/JobDetail?jobId=5", None, "https://{t}.example.com/careers/JobDetail?jobId=5&utm_source=x",
     "https://{t}.example.com/careers/JobDetail?jobId=6"),
])
async def test_a_listed_job_is_found_from_any_of_its_addresses(database, listed, form, page, other):
    t = f"t{uuid.uuid4().hex}"
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, form_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, :form, 'student') RETURNING id"
            ),
            {"url": listed.format(t=t), "form": form and form.format(t=t)},
        )
        await session.commit()
        assert await same_job_where(session, page.format(t=t), LISTED) == job
        assert await same_job_where(session, other.format(t=t), LISTED) is None


def test_a_smartrecruiters_form_and_posting_name_their_company():
    form = "https://jobs.smartrecruiters.com/oneclick-ui/company/CityofNewYork/publication/8b1f6a52-0c1d?dcr_ci=x"
    posting = "https://jobs.smartrecruiters.com/CityofNewYork/744000101234567-computer-associate"
    assert form_company(form) == posting_company(posting) == "cityofnewyork"
    assert form_company(posting) is posting_company(form) is None
    assert form_company("https://example.com/oneclick-ui/company/CityofNewYork/publication/8") is None
