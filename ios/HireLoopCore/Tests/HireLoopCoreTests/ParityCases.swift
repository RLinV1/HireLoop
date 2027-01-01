let parityCases = #"""
{
  "saved_filters": [
    {
      "why": "every choice the list offers is kept",
      "saved": "experience=new_grad&job_site=greenhouse&job_site=simplify&job_type=internship&visa=sponsors&work_style=onsite&work_style=remote",
      "kept": "experience=new_grad&job_site=greenhouse&job_site=simplify&job_type=internship&visa=sponsors&work_style=onsite&work_style=remote"
    },
    {
      "why": "a choice the list no longer offers is dropped",
      "saved": "work_style=moon&job_type=internship&experience=student&visa=maybe&junk&=x&auto_apply=true",
      "kept": "job_type=internship"
    },
    {
      "why": "places and roles must look like the server's codes",
      "saved": "location=us-ca&location=US-CA&location=USA&location=US-&role=Software&role=data_scientist&role=1x",
      "kept": "location=US-CA&role=data_scientist"
    },
    {
      "why": "a start date is a season and a year, or a year",
      "saved": "start_term=someday&start_term=summer-1999&start_term=summer-2027&start_term=2028",
      "kept": "start_term=2028&start_term=summer-2027"
    },
    {
      "why": "a pay range keeps both ends",
      "saved": "min_pay=80000&max_pay=120000&pay_per=year",
      "kept": "max_pay=120000&min_pay=80000&pay_per=year"
    },
    {
      "why": "a pay with no unit, a zero or too much is dropped",
      "saved": "min_pay=50",
      "kept": ""
    },
    {
      "why": "a pay of zero is dropped",
      "saved": "min_pay=0&pay_per=hour",
      "kept": ""
    },
    {
      "why": "a pay past the server's limit is dropped",
      "saved": "min_pay=99999999&pay_per=year",
      "kept": ""
    },
    {
      "why": "a pay in a unit no list names is dropped",
      "saved": "min_pay=50&pay_per=week",
      "kept": ""
    },
    {
      "why": "a pay the picked job types aren't paid in is dropped",
      "saved": "job_type=full_time&min_pay=25&pay_per=hour",
      "kept": "job_type=full_time"
    },
    {
      "why": "a typed role is trimmed, and kept once",
      "saved": "custom_role=+UX+Researcher+&custom_role=ux+researcher&custom_role=a",
      "kept": "custom_role=UX+Researcher"
    }
  ],
  "salary_units": [
    {
      "job_types": [],
      "units": [
        "hour",
        "year"
      ]
    },
    {
      "job_types": [
        "internship",
        "part_time"
      ],
      "units": [
        "hour"
      ]
    },
    {
      "job_types": [
        "full_time"
      ],
      "units": [
        "year"
      ]
    },
    {
      "job_types": [
        "internship",
        "full_time"
      ],
      "units": [
        "hour",
        "year"
      ]
    },
    {
      "job_types": [
        "contract"
      ],
      "units": [
        "hour",
        "year"
      ]
    }
  ],
  "start_dates": [
    {
      "value": "summer-2027",
      "label": "Summer 2027"
    },
    {
      "value": "2028",
      "label": "2028 (Season Not Stated)"
    }
  ],
  "site_names": [
    {
      "site": "greenhouse",
      "source": null,
      "apply_url": "https://boards.greenhouse.io/acme/jobs/1",
      "label": "Company Job Board · Greenhouse"
    },
    {
      "site": "greenhouse",
      "source": "simplify",
      "apply_url": "https://boards.greenhouse.io/acme/jobs/1",
      "label": "Simplify · Greenhouse"
    },
    {
      "site": "greenhouse",
      "source": "speedyapply",
      "apply_url": "https://boards.greenhouse.io/acme/jobs/1",
      "label": "SpeedyApply · Greenhouse"
    },
    {
      "site": "workday",
      "source": "careerkernel",
      "apply_url": "https://acme.wd5.myworkdayjobs.com/jobs/job/1",
      "label": "CareerKernel · Workday"
    },
    {
      "site": "jobright",
      "source": "jobright",
      "apply_url": "https://jobright.ai/jobs/1",
      "label": "Jobright"
    },
    {
      "site": "paylocity",
      "source": null,
      "apply_url": "https://recruiting.paylocity.com/1",
      "label": "Company Job Board · Paylocity"
    },
    {
      "site": "unknown",
      "source": null,
      "apply_url": "https://careers.acme.com/1",
      "label": null
    },
    {
      "site": null,
      "source": null,
      "apply_url": "https://careers.acme.com/1",
      "label": null
    },
    {
      "site": "greenhouse",
      "source": null,
      "apply_url": "",
      "label": null
    }
  ],
  "tracker_stages": [
    {
      "stage": "saved",
      "group": "in_progress"
    },
    {
      "stage": "queued",
      "group": "in_progress"
    },
    {
      "stage": "needs_you",
      "group": "in_progress"
    },
    {
      "stage": "in_progress",
      "group": "in_progress"
    },
    {
      "stage": "applied",
      "group": "applied"
    },
    {
      "stage": "interviewing",
      "group": "interviewing"
    },
    {
      "stage": "offer",
      "group": "offer"
    },
    {
      "stage": "rejected",
      "group": "rejected"
    }
  ],
  "server_addresses": [
    {
      "why": "a home name that starts with fd is a name, not an IPv6 address",
      "typed": "http://fdnas:8000",
      "parsed": "http://fdnas:8000"
    },
    {
      "why": "a home name that starts with fc, typed with no scheme, gets http",
      "typed": "fcserver:8000",
      "parsed": "http://fcserver:8000"
    },
    {
      "why": "a home name with an underscore",
      "typed": "http://my_server:8000",
      "parsed": "http://my_server:8000"
    },
    {
      "why": "a home name with an underscore, typed with no scheme",
      "typed": "my_server:8000",
      "parsed": "http://my_server:8000"
    },
    {
      "why": "a public name with an underscore takes https",
      "typed": "https://my_server.example.com/api/",
      "parsed": "https://my_server.example.com/api"
    },
    {
      "why": "a public name that starts with fd is still public",
      "typed": "http://fd.example.com",
      "parsed": null
    },
    {
      "why": "a private IPv6 address (fc00::/7)",
      "typed": "http://[fd00::1]:8000",
      "parsed": "http://[fd00::1]:8000"
    },
    {
      "why": "a link-local IPv6 address",
      "typed": "http://[fe80::1]:8000",
      "parsed": "http://[fe80::1]:8000"
    },
    {
      "why": "this device over IPv6",
      "typed": "http://[::1]:8000",
      "parsed": "http://[::1]:8000"
    },
    {
      "why": "a public IPv6 address needs https",
      "typed": "http://[2001:db8::1]:8000",
      "parsed": null
    },
    {
      "why": "a single-word name",
      "typed": "http://nas:8000",
      "parsed": "http://nas:8000"
    },
    {
      "why": "a public address needs https",
      "typed": "http://8.8.8.8",
      "parsed": null
    },
    {
      "why": "no user name",
      "typed": "https://me@hireloop.example.com",
      "parsed": null
    }
  ]
}
"""#
