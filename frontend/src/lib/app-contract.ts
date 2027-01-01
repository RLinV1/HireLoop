const contract = {
  "version": 1,
  "filters": [
    {
      "id": "date_posted",
      "param": "posted_within",
      "title": "Date Posted",
      "kind": "one",
      "options": [
        {
          "value": "1",
          "label": "Past 24 Hours"
        },
        {
          "value": "3",
          "label": "Past 3 Days"
        },
        {
          "value": "7",
          "label": "Past Week"
        },
        {
          "value": "14",
          "label": "Past 2 Weeks"
        }
      ]
    },
    {
      "id": "location",
      "param": "location",
      "title": "Location",
      "kind": "many",
      "options_from": "/jobs/locations",
      "max": 60
    },
    {
      "id": "role",
      "param": "role",
      "title": "Role",
      "kind": "many",
      "options_from": "/jobs/facets#role",
      "max": 100
    },
    {
      "id": "custom_role",
      "param": "custom_role",
      "title": "Other Roles",
      "kind": "typed",
      "min_length": 2,
      "max_length": 60,
      "max": 5
    },
    {
      "id": "job_type",
      "param": "job_type",
      "title": "Job Type",
      "kind": "many",
      "options": [
        {
          "value": "internship",
          "label": "Internship"
        },
        {
          "value": "full_time",
          "label": "Full-Time"
        },
        {
          "value": "part_time",
          "label": "Part-Time"
        },
        {
          "value": "contract",
          "label": "Contract"
        }
      ]
    },
    {
      "id": "work_style",
      "param": "work_style",
      "title": "Workplace",
      "kind": "many",
      "options": [
        {
          "value": "onsite",
          "label": "On-Site"
        },
        {
          "value": "hybrid",
          "label": "Hybrid"
        },
        {
          "value": "remote",
          "label": "Remote"
        }
      ]
    },
    {
      "id": "experience",
      "param": "experience",
      "title": "Experience Level",
      "kind": "many",
      "options": [
        {
          "value": "new_grad",
          "label": "Entry Level / New Grad"
        },
        {
          "value": "experienced",
          "label": "Experienced"
        }
      ]
    },
    {
      "id": "job_site",
      "param": "job_site",
      "title": "Job Site",
      "kind": "many",
      "options": [
        {
          "value": "simplify",
          "label": "Simplify"
        },
        {
          "value": "speedyapply",
          "label": "SpeedyApply"
        },
        {
          "value": "coawp",
          "label": "coawp"
        },
        {
          "value": "careerkernel",
          "label": "CareerKernel"
        },
        {
          "value": "jobright",
          "label": "Jobright"
        },
        {
          "value": "usajobs",
          "label": "USAJOBS"
        },
        {
          "value": "ashby",
          "label": "Ashby"
        },
        {
          "value": "bamboohr",
          "label": "BambooHR"
        },
        {
          "value": "brassring",
          "label": "BrassRing"
        },
        {
          "value": "dayforce",
          "label": "Dayforce"
        },
        {
          "value": "eightfold",
          "label": "Eightfold"
        },
        {
          "value": "greenhouse",
          "label": "Greenhouse"
        },
        {
          "value": "icims",
          "label": "iCIMS"
        },
        {
          "value": "jazzhr",
          "label": "JazzHR"
        },
        {
          "value": "jobvite",
          "label": "Jobvite"
        },
        {
          "value": "lever",
          "label": "Lever"
        },
        {
          "value": "oracle",
          "label": "Oracle"
        },
        {
          "value": "paylocity",
          "label": "Paylocity"
        },
        {
          "value": "phenom",
          "label": "Phenom"
        },
        {
          "value": "pinpoint",
          "label": "Pinpoint"
        },
        {
          "value": "recruitee",
          "label": "Recruitee"
        },
        {
          "value": "rippling",
          "label": "Rippling"
        },
        {
          "value": "smartrecruiters",
          "label": "SmartRecruiters"
        },
        {
          "value": "successfactors",
          "label": "SuccessFactors"
        },
        {
          "value": "tiktok",
          "label": "TikTok"
        },
        {
          "value": "ukg",
          "label": "UKG"
        },
        {
          "value": "workable",
          "label": "Workable"
        },
        {
          "value": "workday",
          "label": "Workday"
        },
        {
          "value": "company",
          "label": "Company Site"
        }
      ]
    },
    {
      "id": "salary",
      "param": "min_pay",
      "title": "Salary",
      "kind": "pay",
      "max_param": "max_pay",
      "unit_param": "pay_per",
      "max_amount": 10000000,
      "units": [
        {
          "value": "hour",
          "label": "Hourly",
          "options": [
            {
              "value": "25",
              "label": "$25+/hr"
            },
            {
              "value": "35",
              "label": "$35+/hr"
            },
            {
              "value": "45",
              "label": "$45+/hr"
            },
            {
              "value": "60",
              "label": "$60+/hr"
            }
          ]
        },
        {
          "value": "year",
          "label": "Yearly",
          "options": [
            {
              "value": "80000",
              "label": "$80k+/yr"
            },
            {
              "value": "100000",
              "label": "$100k+/yr"
            },
            {
              "value": "120000",
              "label": "$120k+/yr"
            },
            {
              "value": "150000",
              "label": "$150k+/yr"
            }
          ]
        }
      ],
      "units_by": {
        "param": "job_type",
        "values": {
          "internship": [
            "hour"
          ],
          "part_time": [
            "hour"
          ],
          "contract": [
            "hour",
            "year"
          ],
          "full_time": [
            "year"
          ]
        }
      }
    },
    {
      "id": "start_date",
      "param": "start_term",
      "title": "Start Date",
      "kind": "many",
      "options_from": "/jobs/facets#start_term",
      "max": 12
    },
    {
      "id": "visa",
      "param": "visa",
      "title": "Visa",
      "kind": "one",
      "options": [
        {
          "value": "sponsors",
          "label": "Sponsors Visas"
        }
      ]
    },
    {
      "id": "ai_training",
      "param": "ai_training",
      "title": "AI Training Gigs",
      "kind": "one",
      "options": [
        {
          "value": "true",
          "label": "Show AI Training Gigs"
        }
      ]
    }
  ]
} as const;

export default contract;
