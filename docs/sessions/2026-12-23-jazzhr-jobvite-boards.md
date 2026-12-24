# JazzHR and Jobvite boards

- Added 74 JazzHR and 27 Jobvite company job boards, found through the public
  job lists and checked against each board's own title.
- Jobvite shows at most 20 postings of a category on the board page. The reader
  now follows the category's search pages, so a board is read whole: Nutanix
  went from 120 postings to 243.
- Some Jobvite pages carry no structured data. Their description and places
  are read from the HTML; they state no date.
- JazzHR locations are read from both live layouts.
- Left out: FirstCash (about 61 requests a run for few early-career postings),
  UKG (its robots.txt disallows the list) and Eightfold (refused by our robots
  check). `lever/wyetechllc` was a second board of Wyetech, so it is retired.
- Still open: `polite.Robots` reads `*` in a robots.txt path as a plain
  character and takes the first matching rule, not the longest.
