# 2026-12-30: Clear what HireLoop filled

What changed (issue 570): the review has a Clear What HireLoop Filled button.

Decisions: a value counts as HireLoop's when its letters and digits still match, since sites reformat phone numbers. Clear stops the fill in that frame (`stopFill`) and drops the Submit for me state, so a cleared form can't be sent. Radio choices are not unset by script: React pages would keep the old answer behind an empty-looking choice. A value the site had put there and the fill replaced goes blank, not back.

Left: react-select lists (Greenhouse) and Workday's own lists are named for the person, not cleared. Not tried on a live form.
